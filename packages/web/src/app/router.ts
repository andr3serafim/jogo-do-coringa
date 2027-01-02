// Roteamento por `history`, sem biblioteca (spec §2.1). O código da sala vai na URL; o token nunca.
import { normalizeCode } from '@coringa/protocol';
import { useMemo, useSyncExternalStore } from 'react';
import { normalizeFriendCode } from '../model/friend-code.ts';

export type Route =
  | { name: 'home' }
  /** As entradas do menu do Início (decisoes.md 2026-11-18 (2) e (5)): `/jogar`, `/treinar` e `/opcoes`. */
  | { name: 'play' }
  /** `/buscar`: a espera por um oponente (spec 2026-12-22-busca-casual §2.2). */
  | { name: 'search' }
  | { name: 'practice' }
  | { name: 'options' }
  | { name: 'room'; code: string | null }
  | { name: 'training' }
  /** `/tutorial`: uma partida de treino guiada, com dicas por situação (spec do polimento, fatia 4). */
  | { name: 'tutorial' }
  /** `/jornada`: o nível, as patentes e o XP das últimas partidas (progressão, §3.6). */
  | { name: 'journey' }
  /** `/conquistas`: as medalhas, com as metas e os prêmios (progressão, §6). */
  | { name: 'achievements' }
  /** `/colecao`: a moldura, o título, o deck e o Coringa de quem está na conta (progressão, §6.5). */
  | { name: 'collection' }
  /** `/loja`: as molduras e os títulos à venda por guizos (progressão, §4). */
  | { name: 'shop' }
  /** `/amigos`: os pedidos, a lista e quem pode achar a pessoa (progressão, §7). */
  | { name: 'friends' }
  | { name: 'addFriend' }
  /** `/amigos/<amizade>`: o perfil de um amigo; `/amigos/eu`, `id: null`: o próprio, como eles o veem. */
  | { name: 'friend'; id: string | null }
  /** `/amigo/<CÓDIGO>`: o link que se manda. `code: null`: não dá para ler um código dele. */
  | { name: 'friendLink'; code: string | null }
  /** `/correio`: as cartas do jogo, com os presentes (painel, §4.1). */
  | { name: 'mail' }
  /** `/painel`: de quem administra (painel, §3). Para qualquer outra pessoa, a tela é a do endereço que não existe. */
  | { name: 'panel' }
  | { name: 'pastGames' }
  /** `/partidas/<id>`: o replay de uma partida da lista local. O id é só o formato; se a partida existe, quem diz é a tela. */
  | { name: 'pastGame'; id: string }
  /** `/entrar`: a volta do Google (desenho das contas, 2026-12-23). O código vem na busca, que a tela lê e apaga. */
  | { name: 'signIn' }
  | { name: 'privacy' }
  /** A despedida do "Sair do jogo". Não tem endereço: mora na memória, sobre o do Início, e recarregar abre o jogo. */
  | { name: 'farewell' }
  | { name: 'notFound' };

/** O id de uma partida guardada (`recordPastGame`): o instante em base 36 e, no mesmo milissegundo, um sufixo `-n`. Sem `%`, sem maiúsculas. */
const PAST_GAME_PATH = /^\/partidas\/([0-9a-z]+(?:-[0-9a-z]+)*)$/;

/** O pedaço do endereço como foi escrito. Com o percent-encoding quebrado, fica o texto cru, que também não vira um código válido. */
function decoded(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** `/s/<código>` com o código já normalizado; `code: null` para um código fora do formato. */
export function parseRoute(pathname: string): Route {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === '/' || path === '') return { name: 'home' };
  if (path === '/jogar') return { name: 'play' };
  if (path === '/buscar') return { name: 'search' };
  if (path === '/treinar') return { name: 'practice' };
  if (path === '/opcoes') return { name: 'options' };
  if (path === '/treino') return { name: 'training' };
  if (path === '/tutorial') return { name: 'tutorial' };
  if (path === '/entrar') return { name: 'signIn' };
  if (path === '/privacidade') return { name: 'privacy' };
  if (path === '/jornada') return { name: 'journey' };
  if (path === '/conquistas') return { name: 'achievements' };
  if (path === '/colecao') return { name: 'collection' };
  if (path === '/loja') return { name: 'shop' };
  if (path === '/amigos') return { name: 'friends' };
  if (path === '/amigos/adicionar') return { name: 'addFriend' };
  if (path === '/amigos/eu') return { name: 'friend', id: null };
  const friend = /^\/amigos\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.exec(path);
  if (friend) return { name: 'friend', id: friend[1]! };
  const friendLink = /^\/amigo\/([^/]+)$/.exec(path);
  if (friendLink) return { name: 'friendLink', code: normalizeFriendCode(decoded(friendLink[1]!)) };
  if (path === '/correio') return { name: 'mail' };
  if (path === '/painel') return { name: 'panel' };
  if (path === '/partidas') return { name: 'pastGames' };
  const pastGame = PAST_GAME_PATH.exec(path);
  if (pastGame) return { name: 'pastGame', id: pastGame[1]! };
  const room = /^\/s\/([^/]+)$/.exec(path);
  if (room) return { name: 'room', code: normalizeCode(decoded(room[1]!)) };
  return { name: 'notFound' };
}

const NAVIGATE_EVENT = 'coringa:navigate';
/** A despedida está na tela. Qualquer outra navegação a tira. */
let farewell = false;

/**
 * `pushState` não dispara `popstate`: o evento próprio avisa quem usa `useRoute`. Com `replace`, a página troca a entrada de
 * agora do histórico em vez de empilhar outra (o Voltar não passa por ela): para a tela que a pessoa não quer rever voltando.
 */
export function navigate(path: string, options: { replace?: boolean } = {}): void {
  farewell = false;
  go(path, options);
}

/** Troca a tela de agora pela despedida. O Voltar do navegador não traz de volta a partida que se largou. */
export function showFarewell(): void {
  farewell = true;
  go('/', { replace: true });
}

function go(path: string, options: { replace?: boolean }): void {
  if (options.replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
  window.scrollTo?.(0, 0);
}

function subscribe(onChange: () => void): () => void {
  const onPop = () => {
    farewell = false;
    onChange();
  };
  window.addEventListener('popstate', onPop);
  window.addEventListener(NAVIGATE_EVENT, onChange);
  return () => {
    window.removeEventListener('popstate', onPop);
    window.removeEventListener(NAVIGATE_EVENT, onChange);
  };
}

/** `null`: a despedida. */
const currentPath = (): string | null => (farewell ? null : window.location.pathname);

export function useRoute(): Route {
  // O snapshot é a string do caminho: um objeto novo a cada leitura faria o React girar sem parar.
  const pathname = useSyncExternalStore(subscribe, currentPath);
  return useMemo(() => (pathname === null ? { name: 'farewell' } : parseRoute(pathname)), [pathname]);
}
