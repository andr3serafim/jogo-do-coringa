// O protótipo dos amigos (E6 da progressão): os componentes do jogo, com as telas novas por cima. Só o que é novo mora aqui; o resto vem de
// `packages/web/src`. As pessoas são inventadas (`gente.ts`), e nada sai desta página. A casca (`fonte.html`) escolhe a cena.
import '@fontsource/alfa-slab-one/latin.css';
import '@web/fonts.css';
import '@web/styles.css';
import '@web/ui/menu/account.css';
import '@web/ui/collection/stage.css';
import '@web/ui/collection/collection.css';
import '@web/ui/achievements/panel.css';
import '@web/ui/achievements/screen.css';
import '@web/ui/coins/backpack.css';
import { useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { AccountController } from '@web/app/account.ts';
import { DECK_LABEL, DECK_RACE, RACE_LABEL } from '@web/looks/catalog.ts';
import { ACCOUNT_KEY } from '@web/model/account.ts';
import { GROUPS, medalText } from '@web/model/achievements-copy.ts';
import { CLOSED_TITLE } from '@web/model/invite-copy.ts';
import { ownedItems } from '@web/model/items.ts';
import { rankLevelText } from '@web/model/progress-copy.ts';
import { rankOf } from '@web/model/ranks.ts';
import { safeStore } from '@web/model/storage.ts';
import { AccountContext } from '@web/ui/account-context.ts';
import { Medal } from '@web/ui/achievements/Medal.tsx';
import { AnimContext, IDLE_ANIM } from '@web/ui/anim/context.ts';
import { Who } from '@web/ui/collection/Who.tsx';
import { HpChoice } from '@web/ui/HpChoice.tsx';
import { LookEmblem } from '@web/ui/LookEmblem.tsx';
import { pieceUrl } from '@web/ui/level/frames.ts';
import { LevelBar } from '@web/ui/level/LevelBar.tsx';
import { LevelFrame, type LevelFrameProps } from '@web/ui/level/LevelFrame.tsx';
import { TitleRibbon } from '@web/ui/level/TitleRibbon.tsx';
import { BlockedPanel } from '@web/ui/menu/BlockedNotice.tsx';
import { MenuScreen } from '@web/ui/menu/MenuScreen.tsx';
import { MenuThemeProvider } from '@web/ui/menu/menu-theme.tsx';
import { BackHome, BackLink, MenuField, MenuPanel, MenuSwitch, MenuTitle, StampButton, StampLink } from '@web/ui/menu/parts.tsx';
import { RetryPanel } from '@web/ui/menu/RetryPanel.tsx';
import { SignInButton } from '@web/ui/menu/SignInButton.tsx';
import { Button, Panel, Screen, Title } from '@web/ui/parts.tsx';
import { Home } from '@web/ui/screens/Home.tsx';
import { Lobby } from '@web/ui/screens/Lobby.tsx';
import { PlayOnline } from '@web/ui/screens/PlayOnline.tsx';
import { EndPanel } from '@web/ui/table/EndPanel.tsx';
import { ConfirmDialog } from '@web/ui/table/ConfirmDialog.tsx';
import { Modal } from '@web/ui/table/Modal.tsx';
import { XpResult } from '@web/ui/table/XpResult.tsx';
import { NameStamp } from '@web/ui/versus/NameStamp.tsx';
import { CEM, chave, codigoTexto, de, EU, FAMILIAS, GENTE, SETE, type Pessoa } from './gente.ts';

/** Do `montar.mjs`: os medalhões e as cores das metas de cada conquista. */
declare const __MEDALHOES__: Record<string, string>;
declare const __CORES__: [string, string[]][];
const RETRATOS = import.meta.glob<string>('@web/looks/*/retrato-*.webp', { query: '?url', import: 'default', eager: true });
const retratoDe = (raca: string): string | undefined => Object.entries(RETRATOS).find(([caminho]) => caminho.includes(`/${raca}/`))?.[1];

// ----- O mundo -----

type Tela = 'amigos' | 'adicionar' | 'perfil' | 'inicio' | 'sala' | 'fechado' | 'fim' | 'jogar' | 'privacidade' | 'desenhos';
type Amizade = 'pedir' | 'enviado' | 'aceitar' | 'amigos' | 'nada' | 'falhou';
interface Pedido { id: string; nota: string }
/** `aceitou`: é o que você mandou, e o amigo já está na sala. */
interface Convite { id: string; vida: number; nota: string; aceitou?: boolean }
interface Mundo {
  tela: Tela;
  conta: 'ok' | 'sem' | 'bloqueada';
  estado: 'pronto' | 'carregando' | 'falhou';
  amigos: string[];
  recebidos: Pedido[];
  enviados: Pedido[];
  bloqueados: string[];
  convites: Convite[];
  /** Os que você mandou, com a sala ainda aberta. */
  mandados: Convite[];
  /** Quem já tem cem amigos do lado de lá. */
  cheios: string[];
  /** Os decks abrem por nível (spec §10), numa etapa que ainda vem. Até lá, todos são de todo mundo. */
  trava: boolean;
  /** A alternativa: uma chave que desliga tudo. `null`: não existe. */
  geral: boolean | null;
  /** As duas chaves: ser achado pelo apelido e receber pedido de quem veio da Busca. */
  apelido: boolean;
  busca: boolean;
  perguntar: boolean;
  codigo: string;
  campo: string;
  procurou: string | null;
  /** Os 20 pedidos do dia já foram. */
  gasto: boolean;
  quem: string;
  janela: { tipo: 'desafiar' | 'remover' | 'bloquear' | 'codigo'; id?: string } | null;
  recado: { texto: string; bloquear?: string } | null;
  sala: { id: string; vida: number; dentro: boolean; minha?: boolean; fora?: boolean };
  fim: { com: 'curto' | 'longo'; amizade: Amizade; cheio?: boolean; perdeu?: boolean; wo?: boolean; lugar?: 'placar' | 'botoes' };
  entrada: 'medalhao' | 'foto';
  menu: boolean;
  rola: string | null;
}
const BASE: Mundo = {
  tela: 'amigos', conta: 'ok', estado: 'pronto', amigos: SETE, recebidos: [], enviados: [], bloqueados: [], convites: [], mandados: [], cheios: [], trava: false, geral: null, apelido: false, busca: false, perguntar: false, codigo: EU.codigo,
  campo: '', procurou: null, gasto: false, quem: 'caio', janela: null, recado: null, sala: { id: 'caio', vida: 300, dentro: false }, fim: { com: 'curto', amizade: 'pedir' }, entrada: 'medalhao', menu: false, rola: null,
};
const CHEIO = (nome: string): string => `${nome} já tem 100 amigos. O pedido fica aqui: tente de novo outro dia.`;
const PEDIDOS: Pedido[] = [{ id: 'nina', nota: 'Pelo seu código, hoje' }, { id: 'aparecida', nota: 'Vocês jogaram ontem' }];
const ENVIADO: Pedido[] = [{ id: 'zeca', nota: 'Enviado ontem' }];
const CONVITE: Convite = { id: 'caio', vida: 300, nota: 'agora há pouco' };
const CHEIA: Partial<Mundo> = { recebidos: PEDIDOS, enviados: ENVIADO, bloqueados: ['rafa'] };

const CENAS: Record<string, Record<string, Partial<Mundo>>> = {
  Amigos: {
    'Com pedidos': CHEIA, 'Sem pedidos': {}, 'Primeira visita': { amigos: [], perguntar: true }, 'Ninguém ainda': { amigos: [] }, 'Com convites': { convites: [CONVITE], mandados: [{ id: 'teo', vida: 500, nota: 'enviado há 2 h' }], recebidos: PEDIDOS.slice(0, 1) },
    'Quem pode te achar': { bloqueados: ['rafa'], rola: 'chaves' }, 'Alternativa: chave geral': { geral: true, rola: 'chaves' }, 'O outro está cheio': { recebidos: PEDIDOS, cheios: ['nina'], recado: { texto: CHEIO('Nina') } }, 'Cem amigos': { amigos: CEM, recebidos: PEDIDOS.slice(0, 1) }, Carregando: { estado: 'carregando' }, 'Sem conexão': { estado: 'falhou' }, 'Sem conta': { conta: 'sem' }, 'Conta bloqueada': { conta: 'bloqueada' },
  },
  Adicionar: {
    'O seu código': {}, 'Achou pelo apelido': { campo: 'zeca', procurou: 'zeca' }, 'Achou pelo código': { campo: '7HTR 4WPN', procurou: '7HTR 4WPN' }, 'Pedido enviado': { campo: 'zeca', procurou: 'zeca', enviados: ENVIADO },
    'Não achou': { campo: 'Rafa', procurou: 'Rafa' }, 'Já é amigo': { campo: 'Caio', procurou: 'Caio' }, 'Já te pediu': { campo: 'Nina', procurou: 'Nina', recebidos: PEDIDOS }, 'Pedidos do dia': { campo: 'zeca', procurou: 'zeca', gasto: true },
    'Lista cheia': { amigos: CEM, campo: 'zeca', procurou: 'zeca' }, 'Código de sala': { campo: 'H7K2QP', procurou: 'H7K2QP' }, 'Gerar outro código': { janela: { tipo: 'codigo' } },
  },
  Perfil: {
    'Com tudo': {}, 'Conta nova': { quem: 'ivo' }, 'Apelido no limite': { quem: 'bartolomeu' }, 'Decks e coleção': { rola: 'colecao' }, 'Quando os decks abrirem por nível': { quem: 'duda', trava: true, rola: 'colecao' }, 'Como te veem': { quem: 'bia' }, Remover: { janela: { tipo: 'remover', id: 'caio' } }, Bloquear: { janela: { tipo: 'bloquear', id: 'caio' } },
  },
  Convite: {
    'Desafiar um amigo': { janela: { tipo: 'desafiar', id: 'caio' } }, 'Convite enviado': { tela: 'sala' }, 'Chegou no Início': { tela: 'inicio', convites: [CONVITE] }, 'Chegaram dois': { tela: 'inicio', convites: [CONVITE, { id: 'bartolomeu', vida: 500, nota: 'há 6 min' }] },
    'Você aceitou': { tela: 'sala', sala: { id: 'caio', vida: 300, dentro: true } }, 'Quem convidou saiu': { tela: 'sala', sala: { id: 'caio', vida: 300, dentro: true, fora: true } }, 'O amigo aceitou o seu': { tela: 'inicio', convites: [{ ...CONVITE, aceitou: true }] }, 'A sala já fechou': { tela: 'fechado' }, 'Chegou noutra tela': { tela: 'adicionar', convites: [CONVITE] }, 'Em Jogar online': { tela: 'jogar', rola: 'amigo' },
  },
  'Fim da partida': {
    'Pedir amizade': {}, 'Pedido enviado': { fim: { com: 'curto', amizade: 'enviado' } }, 'Já te pediu': { fim: { com: 'curto', amizade: 'aceitar' } }, 'Aceitou agora': { fim: { com: 'curto', amizade: 'amigos' } }, 'Sem o botão': { fim: { com: 'curto', amizade: 'nada' } },
    'Não deu para pedir': { fim: { com: 'curto', amizade: 'falhou' } }, 'Painel mais cheio': { fim: { com: 'longo', amizade: 'pedir', cheio: true } }, 'Vitória por W.O.': { fim: { com: 'longo', amizade: 'pedir', wo: true } }, Derrota: { fim: { com: 'curto', amizade: 'pedir', perdeu: true } },
  },
  Início: {
    'Medalhão com pedidos': { recebidos: PEDIDOS }, 'Medalhão sem novidade': {}, 'Alternativa: no menu da foto': { entrada: 'foto', menu: true, recebidos: PEDIDOS }, 'Alternativa, fechada': { entrada: 'foto', recebidos: PEDIDOS },
  },
  Privacidade: { 'O texto novo': {} },
  Desenhos: { 'O medalhão': {} },
};
const TELA_DE: Record<string, Tela> = { Amigos: 'amigos', Adicionar: 'adicionar', Perfil: 'perfil', Convite: 'amigos', 'Fim da partida': 'fim', Início: 'inicio', Privacidade: 'privacidade', Desenhos: 'desenhos' };

interface Props { m: Mundo; muda: (patch: Partial<Mundo>) => void }
const sem = <T extends { id: string } | string>(lista: T[], id: string): T[] => lista.filter((x) => (typeof x === 'string' ? x : x.id) !== id);

/** O que cada gesto faz no mundo. */
const FAZ = {
  aceitar: (m: Mundo, id: string): Partial<Mundo> => (m.cheios.includes(id) ? { recado: { texto: CHEIO(de(id).nome) } } : m.amigos.length >= 100
    ? { recado: { texto: `Você já tem 100 amigos. Para aceitar ${de(id).nome}, remova alguém antes.` } }
    : { amigos: [...m.amigos, id].sort((a, b) => de(a).nome.localeCompare(de(b).nome)), recebidos: sem(m.recebidos, id), recado: { texto: `Você e ${de(id).nome} agora são amigos.` } }),
  recusar: (m: Mundo, id: string): Partial<Mundo> => ({ recebidos: sem(m.recebidos, id), recado: { texto: `Pedido recusado. ${de(id).nome} não recebe aviso.`, bloquear: id } }),
  pedir: (m: Mundo, id: string): Partial<Mundo> => ({ enviados: [...sem(m.enviados, id), { id, nota: 'Enviado agora' }] }),
  cancelar: (m: Mundo, id: string): Partial<Mundo> => ({ enviados: sem(m.enviados, id), recado: { texto: 'Pedido cancelado.' } }),
  remover: (m: Mundo, id: string): Partial<Mundo> => ({ tela: 'amigos', amigos: sem(m.amigos, id), convites: sem(m.convites, id), janela: null, recado: { texto: `Você e ${de(id).nome} não são mais amigos.` } }),
  bloquear: (m: Mundo, id: string): Partial<Mundo> => ({ tela: 'amigos', amigos: sem(m.amigos, id), recebidos: sem(m.recebidos, id), enviados: sem(m.enviados, id), convites: sem(m.convites, id), bloqueados: [...sem(m.bloqueados, id), id], janela: null, recado: { texto: `Você bloqueou ${de(id).nome}.` } }),
  desbloquear: (m: Mundo, id: string): Partial<Mundo> => ({ bloqueados: sem(m.bloqueados, id), recado: { texto: `${de(id).nome} pode te pedir amizade de novo.` } }),
};

// ----- As peças -----

function Foto({ p, size, insignia = false, plate = true }: { p: Pessoa; size: LevelFrameProps['size']; insignia?: boolean; plate?: boolean }) {
  return (
    <LevelFrame level={p.nivel} size={size} plate={plate} frame={insignia ? null : p.moldura}>
      {p.nome[0]}
    </LevelFrame>
  );
}

/** Uma pessoa numa lista. Com `abrir`, ela é o caminho para o perfil. `insignia`: quem ainda não é amigo não mostra a moldura. */
function Linha({ p, nota, abrir, insignia, children }: { p: Pessoa; nota?: string; abrir?: () => void; insignia?: boolean; children?: ReactNode }) {
  const quem = (
    <>
      <Foto p={p} size="sample" insignia={insignia} />
      <span className="am-nome">
        <b>{p.nome}</b>
        <small>{rankLevelText(p.nivel).replace('nível ', 'nível\u00a0')}</small>
        {nota === undefined ? null : <small className="am-nota">{nota}</small>}
      </span>
    </>
  );
  return (
    <li className="am-linha">
      {abrir ? (
        <a href="/amigos/perfil" className="am-quem" onClick={(event) => { event.preventDefault(); abrir(); }} aria-label={`Ver o perfil de ${p.nome}`}>
          {quem}
        </a>
      ) : (
        <div className="am-quem">{quem}</div>
      )}
      {children === undefined ? null : <div className="am-acoes">{children}</div>}
    </li>
  );
}

const Topo = ({ children, linha, volta }: { children: ReactNode; linha: string; volta?: string }) => (
  <>
    {volta === undefined ? <BackHome /> : <BackLink to={volta}>Amigos</BackLink>}
    <MenuTitle line={linha}>{children}</MenuTitle>
  </>
);

function Recado({ m, muda }: Props) {
  return (
    <div role="status" className="am-regiao">
      {m.recado === null ? null : (
        <p className="lj-aviso am-recado">
          <span>{m.recado.texto}</span>
          {m.recado.bloquear === undefined ? null : (
            <button type="button" className="menu-link" onClick={() => muda({ janela: { tipo: 'bloquear', id: m.recado!.bloquear! } })}>
              Bloquear {de(m.recado.bloquear).nome}
            </button>
          )}
        </p>
      )}
    </div>
  );
}

// ----- Amigos -----

function Chaves({ m, muda }: Props) {
  return (
    <>
      {m.geral === null ? null : <MenuSwitch label="Receber pedidos de amizade" checked={m.geral} onChange={(geral) => muda({ geral })} hint={m.geral ? 'Desligada, ninguém consegue te pedir amizade, nem com o seu código.' : 'Ninguém consegue te pedir amizade, nem com o seu código. Você ainda pode pedir.'} />}
      {m.geral === false ? null : <>
      <MenuSwitch label="Achar pelo apelido" checked={m.apelido} onChange={(apelido) => muda({ apelido })} hint="Quem digitar o seu apelido inteiro vê o seu nível e a sua patente, e pode pedir amizade." />
      <MenuSwitch label="Pedidos de quem veio da Busca" checked={m.busca} onChange={(busca) => muda({ busca })} hint="Quem jogar com você em “Buscar oponente” pode pedir amizade no fim da partida." />
      </>}
    </>
  );
}

function PainelConvites({ m, muda }: Props) {
  return (
    <MenuPanel title={m.convites.length === 1 ? 'Convite para jogar' : 'Convites para jogar'}>
      <ul className="am-lista">
        {m.convites.map((convite) => (
          <Linha key={convite.id} p={de(convite.id)} nota={`${convite.vida} de vida, ${convite.nota}`}>
            <StampButton size="small" tone="gold" onClick={() => muda(aceitaConvite(m, convite))}>Aceitar</StampButton>
            <StampButton size="small" onClick={() => muda({ convites: sem(m.convites, convite.id) })}>Agora não</StampButton>
          </Linha>
        ))}
      </ul>
    </MenuPanel>
  );
}
const aceitaConvite = (m: Mundo, { id, vida, aceitou }: Convite): Partial<Mundo> => ({ convites: sem(m.convites, id), tela: 'sala', sala: { id, vida, dentro: true, minha: aceitou } });

function PainelMandados({ m, muda }: Props) {
  return (
    <MenuPanel title="Convite que você mandou">
      <ul className="am-lista">
        {m.mandados.map(({ id, vida, nota }) => (
          <Linha key={id} p={de(id)} nota={`${vida} de vida, ${nota}`}>
            <StampButton size="small" tone="gold" onClick={() => muda({ tela: 'sala', sala: { id, vida, dentro: false } })}>Abrir a sala</StampButton>
            <StampButton size="small" onClick={() => muda({ mandados: sem(m.mandados, id), recado: { texto: 'Convite desfeito, e a sala, fechada.' } })}>Desfazer</StampButton>
          </Linha>
        ))}
      </ul>
    </MenuPanel>
  );
}

function Amigos({ m, muda }: Props) {
  const [todos, setTodos] = useState(false);
  const topo = <Topo linha="Jogue com quem você conhece">Amigos</Topo>;
  if (m.conta === 'sem') return <MenuScreen>{topo}<p>Entre com a sua conta para ter amigos, ver o perfil deles e chamar para uma partida num toque. Sem conta, você segue chamando quem quiser pelo link da sala.</p><SignInButton /></MenuScreen>;
  if (m.conta === 'bloqueada') return <MenuScreen>{topo}<BlockedPanel /></MenuScreen>;
  if (m.estado === 'carregando') return <MenuScreen>{topo}<p role="status">Buscando os seus amigos…</p></MenuScreen>;
  if (m.estado === 'falhou') return <MenuScreen>{topo}<RetryPanel title="Sem resposta" text="Não deu para buscar os seus amigos agora. Ninguém saiu da lista." ask={async () => muda({ estado: 'pronto' })} order={0} /></MenuScreen>;
  const cheia = m.amigos.length >= 100;
  const aVista = todos || m.amigos.length <= 12 ? m.amigos : m.amigos.slice(0, 10);
  return (
    <MenuScreen>
      {topo}
      <Recado m={m} muda={muda} />
      {m.perguntar ? (
        <MenuPanel title="Quem pode te achar?">
          <p>Por enquanto, só quem tem o seu código ou jogou com você numa sala por link. Quer abrir mais?</p>
          <Chaves m={m} muda={muda} />
          <StampButton tone="gold" onClick={() => muda({ perguntar: false })}>Pronto</StampButton>
          <p className="menu-dica">Você sempre decide se aceita. Dá para mudar isto depois, aqui embaixo.</p>
        </MenuPanel>
      ) : null}
      {m.convites.length === 0 ? null : <PainelConvites m={m} muda={muda} />}
      {m.mandados.length === 0 ? null : <PainelMandados m={m} muda={muda} />}
      {m.recebidos.length === 0 ? null : (
        <MenuPanel title={m.recebidos.length === 1 ? 'Pedido de amizade' : 'Pedidos de amizade'}>
          <ul className="am-lista">
            {m.recebidos.map(({ id, nota }) => (
              <Linha key={id} p={de(id)} nota={nota} insignia>
                <StampButton size="small" tone="gold" aria-label={`Aceitar ${de(id).nome}`} onClick={() => muda(FAZ.aceitar(m, id))}>Aceitar</StampButton>
                <StampButton size="small" aria-label={`Recusar ${de(id).nome}`} onClick={() => muda(FAZ.recusar(m, id))}>Recusar</StampButton>
              </Linha>
            ))}
          </ul>
        </MenuPanel>
      )}
      <MenuPanel title="Seus amigos" order={1}>
        {m.amigos.length === 0 ? <p>Ninguém por aqui ainda. Mande o seu código a quem você conhece: quem pedir aparece nesta tela, e você decide se aceita.</p> : null}
        {cheia ? <p className="lj-aviso">Você já tem 100 amigos. Para adicionar outro, remova alguém.</p> : <StampLink to="/amigos/adicionar" tone={m.amigos.length === 0 ? 'gold' : undefined}>Adicionar amigo</StampLink>}
        {m.amigos.length === 0 ? null : (
          <ul className="am-lista">
            {aVista.map((id) => (
              <Linha key={id} p={de(id)} abrir={() => muda({ tela: 'perfil', quem: id, recado: null })}>
                <StampButton size="small" tone="gold" aria-label={`Desafiar ${de(id).nome}`} onClick={() => muda({ janela: { tipo: 'desafiar', id } })}>Desafiar</StampButton>
              </Linha>
            ))}
          </ul>
        )}
        {aVista.length === m.amigos.length ? null : <StampButton onClick={() => setTodos(true)}>Ver todos</StampButton>}
        {m.amigos.length === 0 || cheia ? null : <p className="menu-dica am-conta">{m.amigos.length} de 100</p>}
      </MenuPanel>
      {m.enviados.length === 0 ? null : (
        <MenuPanel title="Esperando resposta" order={2}>
          <ul className="am-lista">
            {m.enviados.map(({ id, nota }) => (
              <Linha key={id} p={de(id)} nota={nota} insignia>
                <StampButton size="small" aria-label={`Cancelar o pedido a ${de(id).nome}`} onClick={() => muda(FAZ.cancelar(m, id))}>Cancelar</StampButton>
              </Linha>
            ))}
          </ul>
          <p className="menu-dica">Sem resposta, o pedido some em 30 dias.</p>
        </MenuPanel>
      )}
      {m.perguntar ? null : (
        <div data-rola={m.rola === 'chaves' ? '' : undefined}>
          <MenuPanel title="Quem pode te achar" order={3}>
            {m.geral === false ? null : <p>Quem tem o seu código, ou jogou com você numa sala por link, {m.geral === null ? 'sempre pode' : 'pode'} pedir. Você decide se aceita.</p>}
            <Chaves m={m} muda={muda} />
            {m.bloqueados.length === 0 ? null : (
              <details className="mo-extrato" open={m.rola === 'chaves'}>
                <summary>{m.bloqueados.length === 1 ? '1 pessoa bloqueada' : `${m.bloqueados.length} pessoas bloqueadas`}</summary>
                <ul className="am-lista">
                  {m.bloqueados.map((id) => (
                    <Linha key={id} p={de(id)} insignia>
                      <StampButton size="small" aria-label={`Desbloquear ${de(id).nome}`} onClick={() => muda(FAZ.desbloquear(m, id))}>Desbloquear</StampButton>
                    </Linha>
                  ))}
                </ul>
              </details>
            )}
          </MenuPanel>
        </div>
      )}
      <StampButton onClick={() => muda({ tela: 'perfil', quem: 'bia', recado: null })}>Ver o seu perfil</StampButton>
    </MenuScreen>
  );
}

// ----- Adicionar -----

function Achado({ m, muda }: Props) {
  const texto = m.procurou!;
  const limpo = chave(texto);
  if (limpo === chave(m.codigo) || limpo === chave(EU.nome)) return <p className="am-resposta">Este é você. Mande o código a um amigo e espere o pedido chegar.</p>;
  const p = [...GENTE.values()].find((cada) => chave(cada.codigo) === limpo || (chave(cada.nome) === limpo && (cada.aberta || m.amigos.includes(cada.id) || m.recebidos.some(({ id }) => id === cada.id))));
  // Um apelido pode parecer um código de sala: primeiro as pessoas.
  if (p === undefined && /^[a-z0-9]{6}$/.test(limpo) && /\d/.test(limpo)) {
    return (
      <div className="am-resposta">
        <p>Este código é de uma sala, não de um amigo.</p>
        <StampButton tone="gold" onClick={() => muda({ tela: 'sala', sala: { id: 'caio', vida: 300, dentro: true } })}>Entrar na sala</StampButton>
      </div>
    );
  }
  if (p === undefined || m.bloqueados.includes(p.id)) {
    return (
      <div className="am-resposta">
        <p><b>Ninguém apareceu.</b> Confira as letras. Pelo apelido, só aparece quem deixou: se for o caso, peça o código.</p>
      </div>
    );
  }
  const amigo = m.amigos.includes(p.id), enviado = m.enviados.some(({ id }) => id === p.id), pediu = m.recebidos.some(({ id }) => id === p.id);
  return (
    <div className="am-resposta">
      <ul className="am-lista"><Linha p={p} insignia={!amigo} nota={amigo ? 'Vocês já são amigos' : pediu ? 'Já te pediu amizade' : undefined} /></ul>
      {amigo ? (
        <StampButton onClick={() => muda({ tela: 'perfil', quem: p.id })}>Ver o perfil</StampButton>
      ) : enviado ? (
        <p role="status" className="am-feito"><Certo />Pedido enviado. Quando {p.nome} aceitar, vocês aparecem na lista um do outro.</p>
      ) : m.amigos.length >= 100 ? (
        <p role="alert" className="lj-aviso">Você já tem 100 amigos. Para adicionar {p.nome}, remova alguém.</p>
      ) : pediu ? (
        <StampButton tone="gold" onClick={() => muda({ ...FAZ.aceitar(m, p.id), tela: 'amigos' })}>Aceitar</StampButton>
      ) : m.gasto ? (
        <p role="alert" className="lj-aviso">Você já fez 20 pedidos hoje. Amanhã dá para pedir de novo.</p>
      ) : (
        <StampButton tone="gold" onClick={() => muda(FAZ.pedir(m, p.id))}>Pedir amizade</StampButton>
      )}
    </div>
  );
}
const Certo = () => <svg viewBox="0 0 24 24" aria-hidden="true" className="am-certo"><path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" strokeWidth="4" /></svg>;

function Adicionar({ m, muda }: Props) {
  const [mandou, setMandou] = useState<string | null>(null);
  const achado = useRef<HTMLDivElement>(null);
  useEffect(() => { if (m.procurou !== null) void document.fonts.ready.then(() => achado.current?.scrollIntoView({ block: 'end' })); }, [m.procurou]);
  return (
    <MenuScreen>
      <Topo linha="Pelo código ou pelo apelido" volta="/amigos">Adicionar</Topo>
      <MenuPanel title="O seu código">
        <p className="am-codigo" aria-label={`O seu código: ${[...m.codigo].join(' ')}`}>{codigoTexto(m.codigo)}</p>
        <StampButton tone="gold" onClick={() => setMandou('No celular, abre a folha de compartilhar com: “Quer jogar o Jogo do Coringa comigo? Me adicione:” e o seu link.')}>Mandar o código</StampButton>
        <StampButton onClick={() => setMandou('Link copiado.')}>Copiar o link</StampButton>
        <div aria-live="polite" className="empty:hidden">{mandou === null ? null : <p className="font-bold">{mandou}</p>}</div>
        <p className="menu-dica">Quem abrir o link, ou digitar o código, pode te pedir amizade.</p>
        <button type="button" className="menu-link" onClick={() => muda({ janela: { tipo: 'codigo' } })}>Gerar outro código</button>
      </MenuPanel>
      <MenuPanel title="Achar um amigo" order={1}>
        <form className="flex flex-col gap-4" noValidate onSubmit={(event) => { event.preventDefault(); muda({ procurou: chave(m.campo) === '' ? null : m.campo }); }}>
          <MenuField label="Código ou apelido" value={m.campo} onChange={(event) => muda({ campo: event.target.value, procurou: null })} autoComplete="off" spellCheck={false} enterKeyHint="search" hint="O apelido vai inteiro. Maiúsculas, acentos e espaços não importam." />
          <StampButton type="submit" tone={m.procurou === null ? 'gold' : undefined}>Procurar</StampButton>
        </form>
        <div ref={achado} aria-live="polite" className="am-achado empty:hidden">{m.procurou === null ? null : <Achado m={m} muda={muda} />}</div>
      </MenuPanel>
    </MenuScreen>
  );
}

// ----- O perfil -----

const CORES = new Map(__CORES__);
/** Que medalha cada conquista tem, para somar as que a pessoa ganhou. */
function ganhas(total: number): Map<string, string> {
  const achou = new Map<string, string>();
  let falta = total;
  for (const grau of [0, 1, 2]) for (const [id, cores] of CORES) if (cores[grau] !== undefined && falta-- > 0) achou.set(id, cores[grau]);
  return achou;
}

function Conquistas({ p }: { p: Pessoa }) {
  const [todas, setTodas] = useState(false);
  const minhas = ganhas(p.medalhas);
  const quais = GROUPS.flatMap(({ list, secret }) => (secret ? [] : list)).filter(({ id }) => minhas.has(id));
  const ultimas = quais.slice(-3).reverse();
  return (
    <MenuPanel title="Conquistas" order={2}>
      {ultimas.length === 0 ? <p>Nenhuma medalha ainda.</p> : (
        <ul className="cq-ultimas" data-quantas={ultimas.length}>
          {ultimas.map(({ id, name }, i) => <li key={id}><Medal medal={minhas.get(id) as 'ouro'} id={id} /><b>{name}</b><span>{['Ontem', '27/12', '26/12'][i]}</span></li>)}
        </ul>
      )}
      <div className="cq-conta"><LevelBar have={p.medalhas} need={54} /><span><b>{p.medalhas}</b> de 54</span></div>
      {ultimas.length === 0 ? null : <StampButton aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? 'Só as últimas' : 'Ver todas'}</StampButton>}
      {!todas ? null : GROUPS.map(({ name, secret, list }) => (
        <section key={name} className="am-grupo" aria-label={name}>
          <h3>{name}</h3>
          <ul>
            {list.map(({ id, name: nome }) => (
              <li key={id} data-falta={!secret && minhas.has(id) ? undefined : ''}>
                <Medal medal={secret ? 'prata' : ((minhas.get(id) ?? CORES.get(id)![0]) as 'ouro')} id={secret ? 'secreta' : id} dim={secret || !minhas.has(id)} />
                <span>{secret ? '???' : nome}</span>
                {!secret && minhas.has(id) ? <span className="sr-only">{medalText(minhas.get(id) as 'ouro')}</span> : null}
              </li>
            ))}
          </ul>
          {secret ? <p className="menu-dica">As secretas só aparecem quando você também ganhar.</p> : null}
        </section>
      ))}
    </MenuPanel>
  );
}

/** O nível em que cada deck abre, com o Coringa dele, quando a trava entrar (spec §10). */
const ABRE = { cordel: 1, bestiario: 3, celestial: 6, humano: 10, egito: 12 };
type Deck = keyof typeof ABRE;

/** Os decks e os Coringas que a pessoa tem, com os em uso marcados. */
function Aparencias({ p, trava }: { p: Pessoa; trava: boolean }) {
  const decks = (Object.keys(ABRE) as Deck[]).filter((deck) => !trava || ABRE[deck] <= p.nivel);
  return (
    <>
      <ul className="am-looks" aria-label="Decks">
        {decks.map((deck) => (
          <li key={deck} data-usa={deck === p.look.deck ? '' : undefined}>
            <span className="am-deck" data-deck={deck}><LookEmblem deck={deck} /></span>
            <b>{DECK_LABEL[deck]}</b>
            {deck === p.look.deck ? <small>Em uso</small> : null}
          </li>
        ))}
      </ul>
      <ul className="am-looks" aria-label="Coringas">
        {decks.map((deck) => {
          const raca = DECK_RACE[deck], retrato = retratoDe(raca);
          return (
            <li key={raca} data-usa={raca === p.look.race ? '' : undefined}>
              <span className="am-coringa">{retrato === undefined ? <LookEmblem deck="cordel" /> : <img src={retrato} alt="" draggable={false} />}</span>
              <b>{RACE_LABEL[raca]}</b>
              {raca === p.look.race ? <small>Em uso</small> : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Perfil({ m, muda }: Props) {
  const p = de(m.quem);
  const eu = p.id === EU.id;
  const itens = ownedItems(p.itens).map(({ item }) => item);
  const molduras = itens.filter(({ kind }) => kind === 'frame'), titulos = itens.filter(({ kind }) => kind === 'title');
  return (
    <MenuScreen>
      <BackLink to="/amigos">Amigos</BackLink>
      <h1 className="sr-only">{eu ? 'O seu perfil' : `Perfil de ${p.nome}`}</h1>
      {eu ? <p>É assim que os seus amigos veem você. Quem não é seu amigo não abre esta tela.</p> : null}
      <section aria-label="Como aparece na abertura" className="lj-palco co-palco am-palco">
        <div className="co-nome"><NameStamp nickname={p.nome} side={eu ? 'me' : 'opponent'} maxPx={44} /></div>
        <Who level={p.nivel} worn={{ frame: p.moldura, title: p.titulo }} look={p.look as never} />
      </section>
      {eu ? null : <StampButton tone="gold" onClick={() => muda({ janela: { tipo: 'desafiar', id: p.id } })}>Desafiar</StampButton>}
      <section aria-label="Vitórias" className="menu-painel am-vitorias"><p className="cq-total"><b>{p.vitorias.toLocaleString('pt-BR')}</b><span> {p.vitorias === 1 ? 'vitória online' : 'vitórias online'}</span></p></section>
      <Conquistas p={p} />
      <div data-rola={m.rola === 'colecao' ? '' : undefined}>
        <MenuPanel title="Decks e Coringas" order={3}>
          <Aparencias p={p} trava={m.trava} />
        </MenuPanel>
      </div>
      <MenuPanel title="Coleção" order={4}>
        <ul className="am-molduras">
          <li><LevelFrame level={p.nivel} size="sample" frame={null}>{null}</LevelFrame><b>{rankOf(p.nivel).name}</b><span>{p.moldura === null ? 'Em uso' : 'Insígnia'}</span></li>
          {molduras.map(({ id, label }) => <li key={id}><LevelFrame level={p.nivel} size="sample" frame={id}>{null}</LevelFrame><b>{label}</b>{id === p.moldura ? <span>Em uso</span> : null}</li>)}
        </ul>
        {itens.length === 0 ? <p>Nenhuma moldura nem título ainda.</p> : null}
        {titulos.length === 0 ? null : <ul className="am-titulos">{titulos.map(({ id }) => <li key={id}><TitleRibbon title={id} />{id === p.titulo ? <span>Em uso</span> : null}</li>)}</ul>}
      </MenuPanel>
      {eu ? null : (
        <div className="am-sair">
          <StampButton size="small" onClick={() => muda({ janela: { tipo: 'remover', id: p.id } })}>Remover</StampButton>
          <StampButton size="small" onClick={() => muda({ janela: { tipo: 'bloquear', id: p.id } })}>Bloquear</StampButton>
        </div>
      )}
    </MenuScreen>
  );
}

// ----- As janelas -----

function Desafiar({ muda, p }: { muda: Props['muda']; p: Pessoa }) {
  const [vida, setVida] = useState(300);
  return (
    <Modal open onClose={() => muda({ janela: null })} labelledBy="am-tit" className="w-[min(92vw,26rem)]" closeOnBackdrop>
      <div className="flex flex-col gap-4">
      <h2 id="am-tit" className="textura font-madeira text-2xl uppercase leading-tight wrap-anywhere">Desafiar {p.nome}</h2>
      <HpChoice value={vida} onChange={setVida} standard={300} skin="menu" />
      <StampButton tone="gold" onClick={() => muda({ janela: null, tela: 'sala', sala: { id: p.id, vida, dentro: false } })}>Mandar o convite</StampButton>
      <StampButton onClick={() => muda({ janela: null })}>Cancelar</StampButton>
      <p className="menu-dica">{p.nome} vê o convite ao abrir o jogo. A sala espera por 24 horas.</p>
      </div>
    </Modal>
  );
}

function Janela({ m, muda }: Props) {
  if (m.janela === null) return null;
  const { tipo, id } = m.janela, fecha = () => muda({ janela: null });
  if (tipo === 'desafiar') return <Desafiar muda={muda} p={de(id!)} />;
  if (tipo === 'codigo') {
    return <ConfirmDialog open title="Gerar outro código?" text="O de agora para de valer, e os links que você já mandou também. Os seus amigos e os pedidos continuam." confirmLabel="Gerar outro" tone="gold" onCancel={fecha} onConfirm={() => muda({ janela: null, codigo: m.codigo === EU.codigo ? 'T4WN8RCZ' : EU.codigo })} />;
  }
  const { nome } = de(id!);
  if (tipo === 'remover') {
    return <ConfirmDialog open title={`Remover ${nome}?`} text={`Vocês saem da lista um do outro. ${nome} não recebe aviso. Para voltar, é só pedir de novo.`} confirmLabel="Remover" onCancel={fecha} onConfirm={() => muda(FAZ.remover(m, id!))} />;
  }
  return (
    <ConfirmDialog open title={`Bloquear ${nome}?`} confirmLabel="Bloquear" onCancel={fecha} onConfirm={() => muda(FAZ.bloquear(m, id!))}
      text={`${nome} não vai mais te achar, pedir amizade nem te convidar, e não fica sabendo. ${m.amigos.includes(id!) ? 'Vocês deixam de ser amigos. ' : ''}A Busca ainda pode juntar vocês numa partida.`} />
  );
}

// ----- O convite -----

/** Põe um pedaço novo dentro de um componente do jogo, sem mexer nele: só o protótipo faz isto. */
function Enxerto({ alvo, onde = 'afterend', children }: { alvo: string; onde?: InsertPosition; children: ReactNode }) {
  const [casa] = useState(() => Object.assign(document.createElement('div'), { style: 'display: contents' }));
  useLayoutEffect(() => {
    const achado = document.querySelector(alvo);
    if (achado === null) throw new Error(`o jogo mudou: não achei ${alvo}`);
    achado.insertAdjacentElement(onde, casa);
    return () => casa.remove();
  }, [alvo, onde, casa]);
  return createPortal(children, casa);
}

/** O aviso de um convite, no pé de qualquer tela de menu. */
function Aviso({ m, muda }: Props) {
  const convite = m.convites[0];
  if (convite === undefined || ['amigos', 'sala', 'fechado', 'fim', 'desenhos'].includes(m.tela)) return null;
  const p = de(convite.id), mais = m.convites.length - 1;
  return (
    <section aria-label="Convite para jogar" className="am-aviso">
      <div className="am-aviso-quem" role="status">
        <Foto p={p} size="medal" plate={false} />
        {convite.aceitou ? <p><b>{p.nome} aceitou o desafio!</b><small>{convite.vida} de vida. A sala está aberta.</small></p> : <p><b>{p.nome} te desafiou!</b><small>{convite.vida} de vida, {convite.nota}</small></p>}
      </div>
      <div className="am-aviso-pe">
        <StampButton size="small" tone="gold" onClick={() => muda(aceitaConvite(m, convite))}>{convite.aceitou ? 'Entrar na sala' : 'Aceitar'}</StampButton>
        <StampButton size="small" onClick={() => muda({ convites: sem(m.convites, convite.id) })}>Agora não</StampButton>
      </div>
      {mais === 0 ? null : <a href="/amigos" className="am-aviso-mais">{mais === 1 ? 'E mais 1 convite' : `E mais ${mais} convites`}</a>}
    </section>
  );
}

/** A sala de espera, do jeito que a sessão do jogo a mostra. */
function novaSala({ sala: { dentro, id, vida, minha = !dentro, fora = false } }: Mundo, sai: () => void) {
  const ouve = new Set<() => void>();
  const seat = (playerId: 'p1' | 'p2', nickname: string, ready: boolean, connected = true) => ({ playerId, nickname, connected, ready, wantsRematch: false });
  const foto = (pronto: boolean) => ({
    status: 'open', me: minha ? 'p1' : 'p2',
    room: { t: 'room', code: 'H7K2QP', status: 'LOBBY', seats: !dentro ? [seat('p1', EU.nome, false)] : minha ? [seat('p1', EU.nome, pronto), seat('p2', de(id).nome, true)] : [seat('p1', de(id).nome, false, !fora), seat('p2', EU.nome, pronto)], score: { p1: 0, p2: 0 }, gameNo: 1, expiresAt: 0, hp: vida },
  });
  let agora = foto(dentro && !minha);
  return { subscribe: (f: () => void) => { ouve.add(f); return () => void ouve.delete(f); }, snapshot: () => agora, ready: (pronto: boolean) => { agora = foto(pronto); ouve.forEach((avisa) => avisa()); }, leave: sai };
}

function Sala({ m, muda }: Props) {
  const p = de(m.sala.id);
  const [presa] = useState(() => novaSala(m, () => muda({ tela: 'inicio' })));
  return (
    <Screen>
      <Lobby session={presa as never} accepted={m.sala.dentro && !m.sala.minha} />
      {m.sala.dentro ? null : (
        <Enxerto alvo="section[aria-label=Sala] > div">
          <Panel>
            <div className="am-enviado"><Foto p={p} size="medal" plate={false} /><p><b>Convite enviado a {p.nome}</b><small>{m.sala.vida} de vida. O aviso aparece quando {p.nome} abrir o jogo. Com pressa? Mande o link também.</small></p></div>
          </Panel>
        </Enxerto>
      )}
    </Screen>
  );
}

function Fechado({ m, muda }: Props) {
  const p = de(m.sala.id);
  return (
    <Screen>
      <Title>{CLOSED_TITLE}</Title>
      <Panel>
        <p>{p.nome} saiu, ou a partida já começou. O convite vale por 24 horas, enquanto a sala estiver aberta.</p>
        <Button onClick={() => muda({ tela: 'amigos', janela: { tipo: 'desafiar', id: p.id } })}>Desafiar {p.nome} de volta</Button>
        <Button variant="secondary" onClick={() => muda({ tela: 'inicio' })}>Voltar ao início</Button>
      </Panel>
    </Screen>
  );
}

// ----- O Início -----

function Medalhao({ quantos }: { quantos: number }) {
  const nome = quantos === 0 ? 'Amigos' : `Amigos, ${quantos} ${quantos === 1 ? 'novidade' : 'novidades'}`;
  return (
    <a href="/amigos" className="conta-correio am-medalhao" aria-label={nome} title={nome}>
      <img src={__MEDALHOES__[EU.moldura!]} alt="" draggable={false} />
      {quantos === 0 ? null : <span className="conta-correio-numero" style={{ backgroundImage: `url(${pieceUrl('conta', EU.nivel, EU.moldura)})` }}>{quantos}</span>}
    </a>
  );
}

function Inicio({ m, store }: { m: Mundo; store: never }) {
  const quantos = m.recebidos.length + m.convites.length;
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    const espera = setInterval(() => { if (document.querySelector('.conta-insignia') !== null) { clearInterval(espera); setPronto(true); } }, 15);
    return () => clearInterval(espera);
  }, []);
  return (
    <>
      <Home store={store} covered />
      {m.entrada === 'medalhao' ? <Medalhao quantos={quantos} /> : null}
      {m.entrada === 'foto' && pronto ? (
        <>
          {quantos === 0 ? null : <Enxerto alvo=".conta-insignia" onde="beforeend"><span className="conta-correio-numero am-na-foto" style={{ backgroundImage: `url(${pieceUrl('conta', EU.nivel, EU.moldura)})` }}>{quantos}</span></Enxerto>}
          {m.menu ? <AbreMenu /> : null}
        </>
      ) : null}
    </>
  );
}
/** O menu da foto, aberto pelo botão de verdade, com a linha nova no alto. */
function AbreMenu() {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    document.querySelector<HTMLButtonElement>('.conta-insignia')!.click();
    const espera = setInterval(() => { if (document.querySelector('.conta-quem') !== null) { clearInterval(espera); setAberto(true); } }, 15);
    return () => clearInterval(espera);
  }, []);
  return !aberto ? null : (
    <Enxerto alvo=".conta-quem">
      <a href="/amigos" className="conta-linha am-linha-menu">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.6" /><path d="M2.5 20c.6-4 3-6 6.500-6s5.900 2 6.500 6M15.500 4.800a3.600 3.600 0 0 1 0 6.400M18 14.600c1.900.9 3.100 2.700 3.500 5.400" /></svg>
        Amigos
        <b className="am-selo">2</b>
      </a>
    </Enxerto>
  );
}

// ----- Jogar online: o caminho para a lista -----

function Jogar({ store }: { store: never }) {
  return (
    <>
      <PlayOnline api={{} as never} store={store} />
      <Enxerto alvo="section[aria-label='Desafiar um amigo'] .menu-carimbo, section[aria-label='Jogar com um amigo'] .menu-carimbo">
        <a href="/amigos" className="menu-link" data-rola="">Escolher na sua lista de amigos</a>
      </Enxerto>
    </>
  );
}

// ----- O fim da partida -----

const HISTORIA = { turn: { title: 'A virada', text: 'Na rodada 7, você passou à frente com 212 a 180.' }, biggest: { value: 148, text: 'seu, na rodada 9' }, damage: [512, 420] };
const LINHA = { code: 'H7K2QP', gameNo: 3, endedAt: '2026-12-31T12:00:00Z', appliedAt: '2026-12-31T12:00:00Z', reason: 'WIN', pool: 'ACCOUNT', fullXp: 100, xp: 100, levelBefore: 11, levelAfter: 11, coins: 12, prize: null, achievements: [] };

function PedidoNoFim({ amizade, nome, muda }: { amizade: Amizade; nome: string; muda: (a: Amizade) => void }) {
  if (amizade === 'nada') return null;
  if (amizade === 'amigos') return <p className="am-fim am-fim-dito"><Certo />Agora vocês são amigos</p>;
  if (amizade === 'enviado') return <p className="am-fim am-fim-dito"><Certo />Pedido de amizade enviado</p>;
  const Rosto = <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="9.500" cy="8" r="4" /><path d="M2.500 20.500c.7-4.300 3.300-6.500 7-6.500s6.300 2.200 7 6.500M19 6.500v6.500M15.800 9.800h6.400" /></svg>;
  return (
    <p className="am-fim">
      <button type="button" onClick={() => muda(amizade === 'aceitar' ? 'amigos' : 'enviado')}>
        {Rosto}
        <span>{amizade === 'falhou' ? 'Não foi. Tentar de novo' : amizade === 'aceitar' ? <>Aceitar a amizade<span className="sr-only"> de {nome}</span></> : <>Pedir amizade<span className="sr-only"> a {nome}</span></>}</span>
      </button>
    </p>
  );
}

function Fim({ m, muda }: Props) {
  const { com, amizade, cheio = false, perdeu = false, wo = false } = m.fim;
  const nomes = com === 'longo' ? { self: 'Maria Aparecida Lima', opponent: 'Bartolomeu Cavalcant' } : { self: 'Bia', opponent: 'Caio' };
  const [quer, setQuer] = useState(false);
  // O foco ao abrir segue na Revanche: no pedido, um Enter apressado pediria amizade.
  useEffect(() => { document.querySelector<HTMLElement>('[data-faixa] .xp-nota button, [data-faixa] .cq-fim button, [data-faixa] button[aria-pressed]')?.focus(); }, []);
  const outcome = { gameNo: 3, result: { kind: 'WIN', winner: perdeu ? 'p2' : 'p1', reason: wo ? 'FORFEIT' : 'HP' }, cause: wo ? 'RECONNECT_TIMEOUT' : 'NORMAL', durationMs: 564_000 } as never;
  const line = cheio
    ? { ...LINHA, levelBefore: 11, levelAfter: 12, xp: 300, prize: { coins: 120, items: {} }, achievements: [{ id: 'ultima-gargalhada', step: 1, medal: 'ouro', coins: 100, items: {} }, { id: 'por-um-fio', step: 1, medal: 'prata', coins: 30, items: {} }] }
    : perdeu ? { ...LINHA, reason: 'LOSS', xp: 25, coins: 2 } : LINHA;
  const xp = wo ? { ...LINHA, reason: 'OPPONENT_LEFT', fullXp: 0, xp: 0, coins: 0 } : line;
  return (
    <main className="px-partida">
      <div className="px-mesa" aria-hidden="true"><i /><i /></div>
      <AnimContext value={{ ...IDLE_ANIM, reduced: true }}>
        <EndPanel outcome={outcome} score={{ p1: 2, p2: 1 }} me="p1" names={nomes} mineWants={quer} theirsWants={cheio} away={false} disabled={false} onRematch={setQuer} onNewRoom={() => undefined} onHome={() => muda({ tela: 'inicio' })} onReview={() => undefined}
          saveNote={cheio ? 'Não deu para guardar esta partida.' : undefined} story={(wo ? { ...HISTORIA, turn: null } : HISTORIA) as never}
          xp={<XpResult xp={{ kind: 'line', line: xp, level: cheio ? 12 : 11, have: cheio ? 100 : 300, need: 600, before: null } as never} outcome={outcome} opponent={nomes.opponent} onMedals={() => undefined} />} />
      </AnimContext>
      <Enxerto alvo="[data-faixa] div:has(> p > [data-numero])" onde="beforeend"><PedidoNoFim amizade={amizade} nome={nomes.opponent} muda={(nova) => muda({ fim: { ...m.fim, amizade: nova } })} /></Enxerto>
    </main>
  );
}
// ----- O texto novo da privacidade -----

const Novo = ({ children }: { children: ReactNode }) => <mark className="am-novo">{children}</mark>;
const Privacidade = () => (
  <MenuScreen>
    <BackHome />
    <MenuTitle line="Só os trechos que mudam. O que é novo está marcado.">Privacidade</MenuTitle>
    <MenuPanel title="O que guardamos">
      <p><Novo>Os seus amigos, os pedidos de amizade que você fez e recebeu, quem você bloqueou, os convites para jogar e o seu código de amigo. O pedido sem resposta some em 30&nbsp;dias.</Novo></p>
      <p><Novo>Também quem pode te achar: pelo apelido, e depois de uma partida da Busca. As duas chaves começam desligadas.</Novo></p>
    </MenuPanel>
    <MenuPanel title="Para quê" order={1}>
      <p>… O registro das partidas serve para o seu XP, o seu nível, os seus guizos e as suas conquistas. <Novo>Serve também para saber com quem você jogou, quando alguém pede amizade no fim da partida, e para contar as suas vitórias.</Novo></p>
    </MenuPanel>
    <MenuPanel title="Quem vê" order={2}>
      <p><Novo>Quem você aceita como amigo vê, no seu perfil, o apelido, o nível, a patente, os decks, os Coringas, as molduras e os títulos que você tem e os que usa, as conquistas e quantas vitórias online você soma. Não vê a sua foto, o seu e-mail, as suas derrotas nem os seus guizos.</Novo></p>
      <p><Novo>Quem tem o seu código, ou acha o seu apelido, se você deixar, vê só o apelido, o nível e a patente. Quem você bloqueia não te acha, e não fica sabendo.</Novo></p>
      <p>Os seus guizos, prêmios e compras, só você e quem administra o jogo veem. <Novo>As conquistas, também os seus amigos.</Novo></p>
      <p>O registro das partidas, por enquanto, só quem administra o jogo vê<Novo>; aos amigos vai só o total de vitórias</Novo>; você vê, na Jornada, quanto XP cada uma das 10 últimas valeu.</p>
    </MenuPanel>
    <MenuPanel title="Como apagar" order={3}>
      <p>… Tudo de uma vez: no Início, toque na sua foto e em “Excluir conta”. <Novo>Você também sai da lista dos seus amigos, e os pedidos e convites somem dos dois lados.</Novo></p>
    </MenuPanel>
  </MenuScreen>
);

const Desenhos = () => (
  <MenuScreen>
    <MenuTitle line="No metal da insígnia ou da moldura em uso">O medalhão</MenuTitle>
    <ul className="de-medalhoes">
      {FAMILIAS.map(([id, nome]) => <li key={id}><img src={__MEDALHOES__[id]} alt="" /><b>{nome}</b></li>)}
    </ul>
  </MenuScreen>
);

// ----- A casca -----

const PROGRESSO = { on: true, xp: 3200, level: EU.nivel, have: 200, need: 600, nextLoss: 25, nickname: EU.nome, nicknameFreeAt: null, games: [], losses: [], coins: 987, card: { open: false, turned: 41 }, achievements: true, worn: { frame: EU.moldura, title: EU.titulo }, shop: true };
function novaConta(tema: string, reduzido: boolean, conta: Mundo['conta']) {
  const { store } = safeStore(undefined);
  const data = { apelido: EU.nome, coringa_menuTheme: tema, coringa_reduceMotion: reduzido, coringa_look: EU.look, coringa_tutorial: 'done' };
  if (conta === 'sem') store.set('coringa:prefs', JSON.stringify({ menuTheme: tema, reduceMotion: reduzido }));
  else store.set(ACCOUNT_KEY, JSON.stringify({ access_token: 't', user: { id: 'u1', user_metadata: data } }));
  const quieto = () => Promise.resolve();
  const auth = { signIn: () => new Promise(() => undefined), signOut: quieto, refresh: quieto, updateData: quieto, progress: async () => PROGRESSO, mail: async () => 1, letters: async () => [], dismissLosses: quieto };
  return { store, controller: new AccountController({ store, loadAuth: async () => auth, origin: 'https://exemplo' } as never) };
}

interface Pedida { cena: [string, string]; tema: string; reduzido: boolean; vez: number }
function App() {
  const [pedida, setPedida] = useState<Pedida | null>(null);
  useEffect(() => {
    const ouve = ({ data }: MessageEvent) => { if (data?.cena) setPedida((antes) => ({ ...data, vez: (antes?.vez ?? 0) + 1 })); };
    addEventListener('message', ouve);
    parent.postMessage({ pronto: true, cenas: Object.fromEntries(Object.entries(CENAS).map(([tela, momentos]) => [tela, Object.keys(momentos)])) }, '*');
    return () => removeEventListener('message', ouve);
  }, []);
  return pedida === null ? null : <Cena key={pedida.vez} {...pedida} />;
}

const CAMINHOS: Record<string, Tela> = { '/': 'inicio', '/amigos': 'amigos', '/amigos/adicionar': 'adicionar', '/jogar': 'jogar', '/privacidade': 'privacidade' };
function Cena({ cena: [grupo, momento], tema, reduzido }: Pedida) {
  const [m, muda] = useReducer((antes: Mundo, patch: Partial<Mundo>) => ({ ...antes, ...patch }), { ...BASE, tela: TELA_DE[grupo]!, ...CENAS[grupo]![momento] });
  const [{ store, controller }] = useState(() => novaConta(tema, reduzido, m.conta));
  const [vivo] = useState(() => Date.now());
  useEffect(() => {
    // Um link do site troca a tela do protótipo, sem sair dele.
    const clique = (event: MouseEvent) => {
      const link = (event.target as Element).closest('a[href^="/"]');
      if (link === null || link.classList.contains('am-quem')) return;
      event.preventDefault(); event.stopPropagation();
      const tela = CAMINHOS[link.getAttribute('href')!];
      if (tela !== undefined) muda({ tela, recado: null, rola: null });
    };
    document.addEventListener('click', clique, true);
    return () => document.removeEventListener('click', clique, true);
  }, []);
  useEffect(() => {
    scrollTo(0, 0);
    // A primeira tela da cena pode já abrir numa parte de baixo.
    if (m.rola !== null) void document.fonts.ready.then(() => { const alvo = document.querySelector('[data-rola]'); if (alvo) scrollTo(0, alvo.getBoundingClientRect().top + scrollY - (m.rola === 'amigo' ? 260 : 14)); });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando a tela troca
  }, [m.tela, m.quem]);
  const props = { m, muda };
  const TELAS: Record<Tela, () => ReactNode> = {
    amigos: () => <Amigos {...props} />, adicionar: () => <Adicionar {...props} />, perfil: () => <Perfil key={m.quem} {...props} />, inicio: () => <Inicio m={m} store={store as never} />, sala: () => <Sala key={m.sala.id + String(m.sala.dentro)} {...props} />,
    fechado: () => <Fechado {...props} />, fim: () => <Fim {...props} />, jogar: () => <Jogar store={store as never} />, privacidade: () => <Privacidade />, desenhos: () => <Desenhos />,
  };
  return (
    <div data-reduzido={reduzido ? '' : undefined} data-vivo={vivo}>
      <AccountContext value={controller}>
        <MenuThemeProvider store={store}>
          {TELAS[m.tela]()}
          <Aviso {...props} />
          <Janela {...props} />
        </MenuThemeProvider>
      </AccountContext>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
