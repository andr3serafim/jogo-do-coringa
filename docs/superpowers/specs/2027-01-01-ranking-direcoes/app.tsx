// O protótipo do ranking (E7 da progressão): os componentes do jogo, com as telas novas por cima. Só o que é novo mora aqui; o resto vem de
// `packages/web/src`. As pessoas são inventadas (`gente.ts`), e nada sai desta página. A casca (`fonte.html`) escolhe a cena.
import '@fontsource/alfa-slab-one/latin.css';
import '@web/fonts.css';
import '@web/styles.css';
import '@web/ui/menu/account.css';
import '@web/ui/collection/stage.css';
import '@web/ui/collection/collection.css';
import '@web/ui/friends/friends.css';
import '@web/ui/admin/admin.css';
import '@web/ui/level/journey.css';
import '@web/ui/coins/top-bar.css';
import { useEffect, useLayoutEffect, useReducer, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { AccountController } from '@web/app/account.ts';
import { ACCOUNT_KEY } from '@web/model/account.ts';
import { numberText, rankLevelText } from '@web/model/progress-copy.ts';
import { safeStore } from '@web/model/storage.ts';
import { AccountContext } from '@web/ui/account-context.ts';
import { pieceUrl } from '@web/ui/coins/art.ts';
import { Coins } from '@web/ui/coins/Coin.tsx';
import { portraitOf } from '@web/ui/friends/portraits.ts';
import { LookEmblem } from '@web/ui/LookEmblem.tsx';
import { BlockedPanel } from '@web/ui/menu/BlockedNotice.tsx';
import { MenuScreen } from '@web/ui/menu/MenuScreen.tsx';
import { MenuThemeProvider } from '@web/ui/menu/menu-theme.tsx';
import { BackHome, BackLink, MenuField, MenuPanel, MenuSwitch, MenuTitle, StampButton, StampLink } from '@web/ui/menu/parts.tsx';
import { RetryPanel } from '@web/ui/menu/RetryPanel.tsx';
import { SignInButton } from '@web/ui/menu/SignInButton.tsx';
import AdminPanel from '@web/ui/screens/AdminPanel.tsx';
import FriendProfile from '@web/ui/screens/FriendProfile.tsx';
import { Home } from '@web/ui/screens/Home.tsx';
import Journey from '@web/ui/screens/Journey.tsx';
import Mail from '@web/ui/screens/Mail.tsx';
import { ConfirmDialog } from '@web/ui/table/ConfirmDialog.tsx';
import { Modal } from '@web/ui/table/Modal.tsx';
import { de, EU, LARGOS, listaDe, TODOS, type Aba, type Pessoa } from './gente.ts';

/** Do `montar.mjs`: as quatro peças e as cores das metas de cada conquista. */
declare const __PECAS__: Record<Peca | 'coleira', string>;
declare const __CORES__: [string, string[]][];

// ----- O mundo -----

type Tela = 'ranking' | 'inicio' | 'jornada' | 'mochila' | 'perfil' | 'painel' | 'correio' | 'privacidade' | 'desenhos';
type Peca = 'coroa' | 'chapeu' | 'leque';
interface Premio { peca: Peca; nome: string; frase: string; guizos: number }
/** O que cada lugar do pódio dá. */
const PREMIOS: readonly Premio[] = [
  { peca: 'coroa', nome: 'Coroa', frase: 'a coroa', guizos: 100 },
  { peca: 'chapeu', nome: 'Chapéu de prata', frase: 'o chapéu de prata', guizos: 60 },
  { peca: 'leque', nome: 'Leque de bronze', frase: 'o leque de bronze', guizos: 30 },
];
/** Quantas vitórias os três da semana passada fizeram. */
const FEITAS = [17, 15, 12];

interface Mundo {
  tela: Tela;
  aba: Aba;
  conta: 'ok' | 'sem' | 'nova' | 'bloqueada';
  estado: 'pronto' | 'carregando' | 'falhou';
  /** `antes`: ligado no meio de uma semana, a primeira ainda não começou. `fechada`: faltam pessoas para as 10. */
  fase: 'aberta' | 'fechada' | 'antes';
  jogaram: number;
  /** As listas Geral e Nível já abriram alguma vez. */
  abriu: boolean;
  passada: string;
  /** Até quando a coroa fica. */
  ate: string;
  outros: readonly Pessoa[];
  eu: Pessoa;
  apareco: boolean;
  perguntar: boolean;
  /** Tirada do ranking no painel. */
  fora: boolean;
  /** O pódio da semana passada. `null`: a vaga de um lugar sem ninguém. Vazio: não houve. */
  podio: (string | null)[];
  janela: 'subiu' | 'sair' | null;
  /** Já tinha a Coleira antes deste pódio. */
  coleira: boolean;
  recado: string | null;
  quem: string;
  /** A moldura em uso; `null`: a insígnia da patente. */
  moldura: string | null;
  painel: { janela: 'apelido' | 'tirar' | null; nome: string; aparece: boolean; fora: boolean; recado: string | null };
}
const PODIO = ['caio', 'lia', 'bartolomeu'];
const OFENSIVO = 'Cabeça de Bagre';
const GERADO = 'Jogador 4821';
const BASE: Mundo = {
  tela: 'ranking', aba: 'semana', conta: 'ok', estado: 'pronto', fase: 'aberta', jogaram: 84, abriu: true, passada: 'de 11 a 17 de janeiro', ate: 'domingo, 24 de janeiro', outros: TODOS, eu: EU, apareco: true, perguntar: false, fora: false,
  podio: PODIO, janela: null, coleira: false, recado: null, quem: 'caio', moldura: 'moldura-borboleta', painel: { janela: null, nome: OFENSIVO, aparece: true, fora: false, recado: null },
};
const PRONTO = 'Pronto: a partir de agora, você aparece nas listas em que tiver lugar.';
const comigo = (vit: number, der: number): Pessoa => ({ ...EU, semana: { vit, der } });
const SUBIU: Partial<Mundo> = { tela: 'inicio', janela: 'subiu' };

const CENAS: Record<string, Record<string, Partial<Mundo>>> = {
  Ranking: {
    Semana: {}, Geral: { aba: 'geral' }, Nível: { aba: 'nivel' }, 'Primeira visita': { apareco: false, perguntar: true }, 'No pódio agora': { eu: comigo(17, 5) }, 'Fora dos 50': { eu: comigo(1, 6) },
    'Sem aparecer': { apareco: false }, 'Sem aparecer, no pódio': { apareco: false, eu: comigo(20, 5) }, 'Sem vitória ainda': { eu: comigo(0, 2) }, 'Apelidos no limite': { outros: LARGOS, podio: ['w1', 'w2', 'w3'] },
    Carregando: { estado: 'carregando' }, 'Sem conexão': { estado: 'falhou' }, 'Sem conta': { conta: 'sem' }, 'Sem apelido': { conta: 'nova', apareco: false, eu: comigo(0, 0) }, 'Conta bloqueada': { conta: 'bloqueada' }, 'Tirada pelo painel': { fora: true, apareco: false },
  },
  'Lista fechada': {
    'O dia em que liga': { fase: 'antes', jogaram: 6, abriu: false, podio: [], apareco: false, perguntar: true }, 'Primeira visita, faltam pessoas': { fase: 'fechada', jogaram: 6, abriu: false, podio: [], apareco: false, perguntar: true },
    'Antes da primeira segunda': { fase: 'antes', jogaram: 6, abriu: false, podio: [] }, 'Faltam pessoas': { fase: 'fechada', jogaram: 6, abriu: false, podio: [] },
    'Segunda cedo': { fase: 'fechada', jogaram: 3, passada: 'de 18 a 24 de janeiro', ate: 'domingo, 31 de janeiro', eu: comigo(0, 0) }, 'Ninguém aparece': { outros: [], apareco: false, jogaram: 11, podio: [] }, 'Poucos aparecem': { outros: [de('caio'), de('nina')], jogaram: 12, podio: ['caio', 'nina', null] },
  },
  Pódio: {
    'Você em 1º': { ...SUBIU, podio: ['bia', 'caio', 'lia'] }, 'Você em 2º': { ...SUBIU, podio: ['caio', 'bia', 'lia'] }, 'Você em 3º': { ...SUBIU, podio: ['caio', 'lia', 'bia'] }, 'De novo no pódio': { ...SUBIU, podio: ['bia', 'caio', 'lia'], coleira: true },
    'A coroa no Início': { tela: 'inicio', podio: ['bia', 'caio', 'lia'] }, 'O chapéu no Início': { tela: 'inicio', moldura: null, podio: ['caio', 'bia', 'lia'] }, 'O leque no Início': { tela: 'inicio', moldura: 'moldura-casa', podio: ['caio', 'lia', 'bia'] },
    'Você no pódio, no ranking': { podio: ['bia', 'caio', 'lia'] }, 'Sair com a coroa': { podio: ['bia', 'caio', 'lia'], janela: 'sair' }, 'A Coleira na mochila': { tela: 'mochila', podio: ['bia', 'caio', 'lia'] },
  },
  'Perfil do amigo': { 'Com a coroa': {}, 'Com o chapéu': { quem: 'lia' }, 'Com o leque': { quem: 'bartolomeu' } },
  Jornada: { 'A porta do ranking': {} },
  Painel: {
    'A ficha da conta': {}, 'Trocar o apelido': { painel: { ...BASE.painel, janela: 'apelido' } }, 'Apelido trocado': { painel: { janela: null, nome: GERADO, aparece: true, fora: false, recado: `Apelido trocado para ${GERADO}. A carta foi para o correio da pessoa.` } },
    'Tirar do ranking': { painel: { ...BASE.painel, janela: 'tirar' } }, 'Fora do ranking': { painel: { ...BASE.painel, fora: true, recado: `${OFENSIVO} está fora do ranking.` } }, 'Conta que não aparece': { painel: { ...BASE.painel, aparece: false } }, 'A carta que a pessoa recebe': { tela: 'correio' },
  },
  Privacidade: { 'O texto novo': {} },
  Desenhos: { 'As quatro peças': {} },
};
const TELA_DE: Record<string, Tela> = { Ranking: 'ranking', 'Lista fechada': 'ranking', Pódio: 'ranking', 'Perfil do amigo': 'perfil', Jornada: 'jornada', Painel: 'painel', Privacidade: 'privacidade', Desenhos: 'desenhos' };

interface Props { m: Mundo; muda: (patch: Partial<Mundo>) => void }

/** O prêmio que alguém tem à vista nesta semana: o do pódio da semana passada. */
const premioDe = (m: Mundo, id: string): Premio | null => PREMIOS[m.podio.indexOf(id)] ?? null;
/** O meu, que some para todo mundo, e para mim, quando não apareço. */
const meuPremio = (m: Mundo): Premio | null => (m.apareco && !m.fora ? premioDe(m, EU.id) : null);
const plural = (n: number, um: string, mais: string): string => `${numberText(n)} ${n === 1 ? um : mais}`;

// ----- As peças -----

const Desenho = ({ peca, className }: { peca: Peca | 'coleira'; className?: string }) => <img src={__PECAS__[peca]} alt="" draggable={false} className={className} />;

/** O Coringa que a pessoa usa. */
function Retrato({ p }: { p: Pessoa }) {
  const retrato = portraitOf(p.look.race);
  return <span className="rk-retrato" aria-hidden="true">{retrato === undefined ? <LookEmblem deck="cordel" /> : <img src={retrato} alt="" draggable={false} />}</span>;
}

/** `salto`: entre a linha de cima e esta há gente que não se vê. */
function Linha({ m, p, lugar, salto = false }: { m: Mundo; p: Pessoa; lugar: number; salto?: boolean }) {
  const eu = p.id === EU.id, premio = premioDe(m, p.id), nivel = m.aba === 'nivel';
  const valor = nivel ? p.nivel : p[m.aba as 'semana' | 'geral'].vit;
  return (
    <li className="rk-linha" data-eu={eu ? '' : undefined} data-salto={salto ? '' : undefined}>
      <span className="rk-lugar" data-metal={lugar <= 3 ? lugar : undefined}>{numberText(lugar)}<span className="sr-only">º lugar</span></span>
      <Retrato p={p} />
      <span className="am-nome">
        <b>
          {p.nome}
          {premio === null ? null : <>{'\u00a0'}<Desenho peca={premio.peca} className="rk-junto" /><span className="sr-only">, {premio.nome} da semana passada</span></>}
        </b>
        <small>{eu ? 'Você, ' : ''}{nivel && !eu ? rankLevelText(p.nivel).split(',')[0] : `nível\u00a0${p.nivel}`}</small>
      </span>
      <span className="rk-valor">{numberText(valor)}<span className="sr-only">{nivel ? ' de nível' : valor === 1 ? ' vitória' : ' vitórias'}</span></span>
    </li>
  );
}

const ABAS: [Aba, string][] = [['semana', 'Semana'], ['geral', 'Geral'], ['nivel', 'Nível']];
function Abas({ m, muda }: Props) {
  return (
    <fieldset className="border-0 p-0">
      <legend className="sr-only">Qual lista</legend>
      <div className="menu-opcoes rk-abas">
        {ABAS.map(([aba, nome]) => (
          <label key={aba} data-marcada={m.aba === aba ? '' : undefined} className="menu-opcao">
            <input type="radio" name="aba" checked={m.aba === aba} onChange={() => muda({ aba, recado: null })} className="sr-only" />
            {nome}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Os três da semana passada, no palco cor-de-rosa da abertura. O lugar de quem saiu do ranking fica vago: ninguém sobe no lugar dele. */
function Podio({ m }: { m: Mundo }) {
  return (
    <section aria-label="Pódio da semana passada" className="lj-palco rk-palco">
      <h2 className="rk-palco-tit">Pódio da semana passada<small>{m.passada}</small></h2>
      <ol className="rk-degraus">
        {m.podio.map((id, i) => {
          const premio = PREMIOS[i]!, p = id === null ? null : id !== EU.id ? de(id) : meuPremio(m) === null ? null : m.eu;
          return (
            <li key={premio.peca} data-lugar={i + 1}>
              {p === null ? <span className="rk-vaga" /> : <><Desenho peca={premio.peca} className="rk-no-alto" /><Retrato p={p} /></>}
              <b>{p?.nome ?? 'Vaga'}</b>
              {p === null ? null : <small>{plural(FEITAS[i]!, 'vitória', 'vitórias')}</small>}
              <i><span>{i + 1}º</span></i>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const TITULO_MEU: Record<Aba, string> = { semana: 'Você nesta semana', geral: 'Você no geral', nivel: 'O seu nível' };
/** O lugar e os números de quem olha. As derrotas não saem daqui. */
function Meu({ m, muda, meu, aberta }: Props & { meu: number | null; aberta: boolean }) {
  if (m.fora) {
    return (
      <MenuPanel title="Você está fora do ranking">
        <p>Quem administra o jogo tirou a sua conta das listas. O seu nível, os seus guizos e as suas conquistas continuam.</p>
        <p>Foi engano? O contato está na <a href="/privacidade" className="font-bold underline">Privacidade</a>.</p>
      </MenuPanel>
    );
  }
  if (m.conta === 'nova') {
    return (
      <MenuPanel title={TITULO_MEU[m.aba]}>
        <p>Você ainda não jogou online com a conta. Escolha um apelido e vença uma partida para ter um lugar aqui.</p>
        <StampLink to="/jogar" tone="gold">Jogar online</StampLink>
      </MenuPanel>
    );
  }
  const nivel = m.aba === 'nivel', { vit, der } = nivel ? { vit: 0, der: 0 } : m.eu[m.aba as 'semana' | 'geral'];
  const lugar = aberta ? meu : null, noPodio = m.aba === 'semana' && lugar !== null && lugar <= 3 ? PREMIOS[lugar - 1]! : null;
  return (
    <MenuPanel title={TITULO_MEU[m.aba]}>
      <div className="rk-meu">
        {lugar === null ? null : <p className="rk-meu-lugar"><b>{numberText(lugar)}º</b></p>}
        <div>
          <p className="rk-meu-conta">{nivel ? rankLevelText(m.eu.nivel) : vit + der === 0 ? 'Nenhuma partida ainda' : <>{plural(vit, 'vitória', 'vitórias')}, {plural(der, 'derrota', 'derrotas')}</>}</p>
          <p className="menu-dica">{lugar !== null && !m.apareco ? 'É o lugar que você teria. Só você vê isto.' : nivel ? 'Vale o XP total.' : vit === 0 ? 'A lista é de quem já venceu: falta 1 vitória.' : 'As derrotas, só você vê.'}</p>
        </div>
      </div>
      {noPodio === null ? null : (
        <p className="lj-aviso rk-quase">
          <Desenho peca={noPodio.peca} />
          <span>{m.apareco ? `Se a semana acabasse agora, ${noPodio.frase} seria ${noPodio.peca === 'coroa' ? 'sua' : 'seu'}.` : `${noPodio.frase[0]!.toUpperCase()}${noPodio.frase.slice(1)} seria ${noPodio.peca === 'coroa' ? 'sua' : 'seu'}. Mas só sobe ao pódio quem aparece na lista.`}</span>
        </p>
      )}
      {m.apareco || m.perguntar ? null : <StampButton tone="gold" onClick={() => muda({ apareco: true, recado: PRONTO })}>Aparecer no ranking</StampButton>}
    </MenuPanel>
  );
}

const TITULO_LISTA: Record<Aba, string> = { semana: 'Lista da semana', geral: 'Lista geral', nivel: 'Lista por nível' };
function Lista({ m, linhas }: { m: Mundo; linhas: Pessoa[] }) {
  const [tudo, setTudo] = useState(false);
  const corte = tudo ? 50 : 10, onde = linhas.findIndex(({ id }) => id === EU.id);
  return (
    <MenuPanel title={TITULO_LISTA[m.aba]} order={1}>
      <p className="menu-dica">{m.aba === 'semana' ? `Até o fim de ${m.ate}.` : m.aba === 'geral' ? 'Desde 25 de dezembro de 2026.' : 'Pelo XP total de cada um.'}</p>
      {linhas.length === 0 ? <p>{m.jogaram} pessoas já jogaram nesta semana, e nenhuma escolheu aparecer. Que tal ser a primeira?</p> : (
        <>
          <div className="rk-tabela">
            <p className="rk-cabeca" aria-hidden="true"><span>Lugar</span><span>{m.aba === 'nivel' ? 'Nível' : 'Vitórias'}</span></p>
            <ol className="rk-lista">
              {linhas.slice(0, corte).map((p, i) => <Linha key={p.id} m={m} p={p} lugar={i + 1} />)}
              {onde < corte ? null : <Linha m={m} p={linhas[onde]!} lugar={onde + 1} salto={onde > corte} />}
            </ol>
          </div>
          {tudo || linhas.length <= 10 ? null : <StampButton onClick={() => setTudo(true)}>{linhas.length > 50 ? 'Ver os 50 primeiros' : 'Ver todos'}</StampButton>}
        </>
      )}
    </MenuPanel>
  );
}

/** Antes de dez pessoas jogarem na semana. */
function Fechada({ m }: { m: Mundo }) {
  const antes = m.fase === 'antes';
  return (
    <MenuPanel title={antes ? 'A primeira semana vem aí' : m.aba === 'semana' ? 'A lista ainda não abriu' : 'Esta lista ainda não abriu'} order={1}>
      {antes ? <p>Ela começa na segunda-feira, 18 de janeiro. O que você vencer até lá já conta no Geral.</p> : null}
      <p>{m.aba === 'semana' ? 'A lista da semana abre quando 10 pessoas com conta tiverem jogado nela.' : 'Ela abre na primeira semana em que 10 pessoas com conta jogarem, e não fecha mais.'}</p>
      {antes ? null : (
        <div className="rk-casas">
          <p aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} data-cheia={i < m.jogaram ? '' : undefined} />)}</p>
          <p><b>{m.jogaram} de 10</b> já jogaram nesta semana.</p>
        </div>
      )}
    </MenuPanel>
  );
}

function Valor({ guizos }: { guizos: number }) {
  return <span className="gz-valor"><img src={pieceUrl('guizo')} alt="" width={30} height={30} draggable={false} />{guizos}<span className="sr-only"> guizos</span></span>;
}

function Premios() {
  return (
    <MenuPanel title="Prêmios da semana" order={2}>
      <ol className="rk-premios">
        {PREMIOS.map(({ peca, nome, guizos }, i) => (
          <li key={peca}><Desenho peca={peca} /><span><b>{i + 1}º lugar</b><small>{nome}</small></span><Valor guizos={guizos} /></li>
        ))}
        <li><Desenho peca="coleira" /><span><b>Os três</b><small>Coleira de guizo, uma só por pessoa</small></span></li>
      </ol>
      <p className="menu-dica">A coroa, o chapéu e o leque ficam com você por 7 dias: no ranking, no Início e no seu perfil, para os amigos.</p>
    </MenuPanel>
  );
}

/** O que conta, igual na semana e no geral. Passado o limite do dia, nem a saída conta. */
const CONTA = [
  'Conta a partida contra quem tem conta. Contra convidado ou no treino, não.',
  'Entre as mesmas duas pessoas, o dia vale até uma delas vencer 3 vezes. Daí em diante, nada mais conta: nem vitória, nem derrota, nem saída.',
  'Dentro desse limite, sair da partida conta como derrota. Se o outro sair, ela não conta para você.',
  'No empate, fica na frente quem perdeu menos; depois, quem chegou antes.',
];
const REGRAS: Record<Aba, string[]> = {
  semana: [
    'A semana vai de segunda a domingo, no horário de Brasília. Vale o dia em que a partida acabou.',
    ...CONTA,
    'Sobe ao pódio quem estiver aparecendo na lista quando a semana fechar.',
  ],
  geral: CONTA,
  nivel: ['Vale o XP total, com o do treino e o das partidas contra convidados.', 'No mesmo nível, fica na frente quem tem mais XP; no mesmo XP, quem chegou antes.'],
};

function Ranking({ m, muda }: Props) {
  const topo = <><BackLink to="/jornada">Jornada</BackLink><MenuTitle line="Quem mais vence no Jogo do Coringa">Ranking</MenuTitle></>;
  if (m.conta === 'sem') return <MenuScreen>{topo}<p>Entre com a sua conta para ver quem mais vence e disputar o pódio da semana. Você só aparece na lista se quiser.</p><SignInButton /></MenuScreen>;
  if (m.conta === 'bloqueada') return <MenuScreen>{topo}<BlockedPanel /></MenuScreen>;
  if (m.estado === 'carregando') return <MenuScreen>{topo}<p role="status">Buscando o ranking…</p></MenuScreen>;
  if (m.estado === 'falhou') return <MenuScreen>{topo}<RetryPanel title="Sem resposta" text="Não deu para buscar o ranking agora. As suas vitórias estão guardadas." ask={async () => muda({ estado: 'pronto' })} order={0} /></MenuScreen>;
  const aberta = m.aba === 'semana' ? m.fase === 'aberta' : m.abriu;
  const { linhas, meu } = listaDe(m.aba, m.outros, m.fora || m.conta === 'nova' ? null : m.eu, m.apareco);
  const premio = meuPremio(m);
  return (
    <MenuScreen>
      {topo}
      <div role="status" className="am-regiao">{m.recado === null ? null : <p className="lj-aviso">{m.recado}</p>}</div>
      {m.perguntar ? (
        <MenuPanel title="Quer aparecer?">
          <p>Quem tem conta veria o seu apelido, o seu Coringa, o seu nível, as suas vitórias e o seu lugar. As derrotas, só você vê.</p>
          <p>Sem aparecer, você vê as listas e o lugar que teria, mas não sobe ao pódio.</p>
          <div className="rk-par">
            <StampButton tone="gold" onClick={() => muda({ perguntar: false, apareco: true, recado: PRONTO })}>Aparecer</StampButton>
            <StampButton onClick={() => muda({ perguntar: false })}>Agora não</StampButton>
          </div>
          <p className="menu-dica">Dá para mudar quando quiser, no fim desta tela.</p>
        </MenuPanel>
      ) : null}
      <Abas m={m} muda={muda} />
      {m.aba === 'semana' && m.podio.length > 0 ? <Podio m={m} /> : null}
      {m.aba === 'semana' && m.fase === 'antes' ? null : <Meu m={m} muda={muda} meu={meu} aberta={aberta} />}
      {aberta ? <Lista key={m.aba} m={m} linhas={linhas} /> : <Fechada m={m} />}
      {m.aba === 'semana' ? <Premios /> : null}
      <MenuPanel title="Como funciona" order={3}>
        <ul className="rk-regras">{REGRAS[m.aba].map((regra) => <li key={regra}>{regra}</li>)}</ul>
      </MenuPanel>
      {m.perguntar || m.fora || m.conta === 'nova' ? null : (
        <MenuPanel title="Quem te vê" order={4}>
          <MenuSwitch label="Aparecer no ranking" checked={m.apareco} hint="Ligada, quem tem conta vê o seu apelido, o seu Coringa, o seu nível, as suas vitórias e o seu lugar."
            onChange={(apareco) => muda(apareco ? { apareco, recado: null } : premio !== null ? { janela: 'sair' } : { apareco, recado: null })} />
        </MenuPanel>
      )}
    </MenuScreen>
  );
}

// ----- As janelas -----

function Subiu({ m, muda }: Props) {
  const lugar = m.podio.indexOf(EU.id), premio = PREMIOS[lugar]!, fecha = () => muda({ janela: null });
  return (
    <Modal open onClose={fecha} labelledBy="rk-tit" describedBy="rk-texto" className="w-[min(92vw,26rem)]">
      <div className="rk-subiu">
        <h2 id="rk-tit" className="textura font-madeira text-2xl uppercase leading-tight">Você subiu ao pódio!</h2>
        <div className="lj-palco rk-subiu-palco">
          <Desenho peca={premio.peca} />
          <p><b>{lugar + 1}º lugar</b><small>{plural(FEITAS[lugar]!, 'vitória', 'vitórias')}, {m.passada}</small></p>
        </div>
        <ul className="rk-ganhou" aria-label="O que você ganhou">
          <li><img src={pieceUrl('guizo')} alt="" draggable={false} /><b>{premio.guizos} guizos</b></li>
          {m.coleira ? null : <li><Desenho peca="coleira" /><b>Coleira de guizo</b></li>}
        </ul>
        <p id="rk-texto">{premio.frase[0]!.toUpperCase() + premio.frase.slice(1)} fica com você até o fim de {m.ate}.{m.coleira ? ' A Coleira você já tem: é uma só por pessoa.' : ' O resto já está na sua mochila.'}</p>
        <div className="rk-par">
          <StampButton size="small" tone="gold" onClick={fecha}>Entendi</StampButton>
          <StampButton size="small" onClick={() => muda({ janela: null, tela: 'ranking', aba: 'semana' })}>Ver o ranking</StampButton>
        </div>
      </div>
    </Modal>
  );
}

function Janela({ m, muda }: Props) {
  if (m.janela === 'subiu') return <Subiu m={m} muda={muda} />;
  const premio = premioDe(m, EU.id);
  if (m.janela !== 'sair' || premio === null) return null;
  const sua = premio.peca === 'coroa';
  return (
    <ConfirmDialog open title="Sair do ranking?" confirmLabel="Sair do ranking" onCancel={() => muda({ janela: null })} onConfirm={() => muda({ janela: null, apareco: false, podio: m.podio, recado: 'Você saiu do ranking. Ninguém mais vê o seu lugar.' })}
      text={`${sua ? 'A sua coroa' : `O seu ${premio.nome.toLowerCase()}`} some agora, para todo mundo. Os guizos e a Coleira continuam com você. Se voltar a aparecer até o fim de ${m.ate}, ${sua ? 'ela' : 'ele'} volta junto.`} />
  );
}

/** Põe um pedaço novo dentro de um componente do jogo, sem mexer nele: só o protótipo faz isto. Espera o lugar existir. */
function Enxerto({ alvo, onde = 'afterend', children }: { alvo: string; onde?: InsertPosition; children: ReactNode }) {
  const [casa] = useState(() => Object.assign(document.createElement('div'), { style: 'display: contents' }));
  useEffect(() => {
    const poe = (): boolean => {
      const achado = document.querySelector(alvo);
      achado?.insertAdjacentElement(onde, casa);
      return achado !== null;
    };
    const espera = poe() ? undefined : setInterval(() => { if (poe()) clearInterval(espera); }, 15);
    return () => { clearInterval(espera); casa.remove(); };
  }, [alvo, onde, casa]);
  return createPortal(children, casa);
}

// ----- O Início, a Jornada e o perfil -----

function Inicio({ m, store }: { m: Mundo; store: never }) {
  const premio = meuPremio(m);
  return (
    <>
      <Home store={store} covered />
      {premio === null ? null : <Enxerto alvo=".conta-insignia" onde="beforeend"><Desenho peca={premio.peca} className="rk-na-foto" /><span className="sr-only">, {premio.nome} da semana passada</span></Enxerto>}
    </>
  );
}

const Porta = () => (
  <Enxerto alvo=".lj-portas">
    <a href="/ranking" className="carimbo carimbo-papel rk-porta"><Desenho peca="coroa" /><span><b>Ranking</b><small>Quem mais vence, e o pódio da semana</small></span></a>
  </Enxerto>
);

/** A Jornada já aberta na mochila, com a Coleira e a linha do pódio no extrato. */
function Mochila() {
  useEffect(() => {
    const espera = setInterval(() => {
      const extrato = document.querySelector<HTMLDetailsElement>('.mo-extrato');
      if (extrato === null) return;
      clearInterval(espera);
      extrato.open = true;
      scrollTo(0, extrato.closest('.menu-painel')!.getBoundingClientRect().top + scrollY - 14);
    }, 15);
    return () => clearInterval(espera);
  }, []);
  return (
    <>
      <Journey />
      <Porta />
      <Enxerto alvo=".mo-itens" onde="beforeend"><li><Desenho peca="coleira" /><b>Coleira de guizo</b><span>Por enquanto, sem dono.</span></li></Enxerto>
      <Enxerto alvo=".mo-extrato .jornada-linhas" onde="afterbegin"><li><span><b>1º lugar na semana</b><small>Hoje, 00h10</small></span><Coins amount={100} /></li></Enxerto>
    </>
  );
}

const AMIZADE = '11111111-2222-4333-8444-555555555555';
function Perfil({ m, store }: { m: Mundo; store: never }) {
  const lugar = m.podio.indexOf(m.quem);
  return (
    <>
      <FriendProfile key={m.quem} id={AMIZADE} api={{} as never} store={store} />
      <Enxerto alvo=".am-palco .co-nome" onde="beforebegin"><p className="rk-no-perfil"><Desenho peca={PREMIOS[lugar]!.peca} /><b>{lugar + 1}º lugar da semana passada</b></p></Enxerto>
    </>
  );
}

// ----- O painel -----

function Painel({ m, muda }: Props) {
  const { janela, nome, aparece, fora, recado } = m.painel;
  const poe = (patch: Partial<Mundo['painel']>) => muda({ painel: { ...m.painel, ...patch } });
  const [novo, setNovo] = useState(GERADO);
  useEffect(() => {
    const espera = setInterval(() => {
      const linha = [...document.querySelectorAll<HTMLButtonElement>('.pn-linha')].find((botao) => botao.textContent!.includes(nome));
      if (linha === undefined) return;
      clearInterval(espera);
      if (linha.getAttribute('aria-expanded') !== 'true') linha.click();
      requestAnimationFrame(() => scrollTo(0, linha.getBoundingClientRect().top + scrollY - 14));
    }, 15);
    return () => clearInterval(espera);
  }, [nome]);
  return (
    <>
      <AdminPanel key={nome} />
      <Enxerto key={`ficha ${nome}`} alvo=".pn-ficha > .menu-carimbo:last-child" onde="beforebegin">
        <section aria-label="Apelido e ranking" className="rk-painel">
          <h3 className="pn-sub">Apelido e ranking</h3>
          <div role="status" className="am-regiao">{recado === null ? null : <p className="pn-recado" data-tom="certo">{recado}</p>}</div>
          <p>{fora ? 'Fora do ranking: não aparece nas listas nem sobe ao pódio.' : aparece ? 'Aparece no ranking: 7º na semana, 21º no geral.' : 'Não aparece no ranking: a pessoa deixou a chave desligada.'}</p>
          <div className="rk-par">
            <StampButton size="small" onClick={() => poe({ janela: 'apelido' })}>Trocar o apelido</StampButton>
            {fora ? <StampButton size="small" onClick={() => poe({ fora: false, recado: aparece ? `${nome} voltou ao ranking.` : `${nome} já pode aparecer no ranking, se ligar a chave.` })}>Pôr de volta</StampButton> : <StampButton size="small" onClick={() => poe({ janela: 'tirar' })}>Tirar do ranking</StampButton>}
          </div>
        </section>
      </Enxerto>
      <ConfirmDialog open={janela === 'apelido'} title={`Trocar o apelido de ${nome}?`} confirmLabel="Trocar" onCancel={() => poe({ janela: null })}
        onConfirm={() => poe({ janela: null, nome: novo.trim() || GERADO, recado: `Apelido trocado para ${novo.trim() || GERADO}. A carta foi para o correio da pessoa.` })}
        text="Vale na hora. Ninguém mais pode usar o de agora, nem esta conta. A pessoa recebe uma carta no correio e pode escolher outro sem esperar os 30 dias."
        field={<MenuField label="Apelido novo" hint="Até 20 caracteres. Pode deixar este." maxLength={20} autoComplete="off" value={novo} onChange={(event) => setNovo(event.target.value)} />} />
      <ConfirmDialog open={janela === 'tirar'} title={`Tirar ${nome} do ranking?`} confirmLabel="Tirar" onCancel={() => poe({ janela: null })} onConfirm={() => poe({ janela: null, fora: true, recado: `${nome} está fora do ranking.` })}
        text={`${aparece ? 'A conta some das três listas e não sobe ao pódio. A coroa, se ela tiver, também some.' : 'A conta já não aparece. Fora do ranking, ela também não consegue ligar a chave.'} O nível, os guizos e as conquistas ficam. A pessoa lê na tela do ranking que está fora. Dá para pôr de volta quando quiser.`} />
    </>
  );
}

// ----- O texto novo da privacidade -----

const Novo = ({ children }: { children: ReactNode }) => <mark className="rk-novo">{children}</mark>;
const Privacidade = () => (
  <MenuScreen>
    <BackHome />
    <MenuTitle line="Só os trechos que mudam. O que é novo está marcado.">Privacidade</MenuTitle>
    <MenuPanel title="O que guardamos">
      <p><Novo>Se você quer aparecer no ranking: começa desligado. E cada vez que você subiu ao pódio da semana, com o lugar e o prêmio.</Novo></p>
      <p>O apelido da conta é só seu. Se você trocar, guardamos também o antigo, e por 30&nbsp;dias ninguém mais pode usá-lo. <Novo>Um apelido ofensivo pode ser trocado por quem administra o jogo: o antigo fica guardado, e ninguém mais pode usá-lo.</Novo></p>
      <p><Novo>Se quem administra o jogo tirar a sua conta do ranking, guardamos também quando.</Novo></p>
    </MenuPanel>
    <MenuPanel title="Para quê" order={1}>
      <p>… Serve também para saber com quem você jogou, quando alguém pede amizade no fim da partida, e para contar as suas vitórias <Novo>e derrotas, no ranking</Novo>.</p>
    </MenuPanel>
    <MenuPanel title="Quem vê" order={2}>
      <p>… O registro das partidas, por enquanto, só quem administra o jogo vê; aos amigos vai só o total de vitórias<Novo>, e ao ranking, se você aparecer nele, as vitórias contra quem tem conta</Novo>; …</p>
      <p><Novo>No ranking, você só aparece se quiser. Aparecendo, quem tem conta vê o seu apelido, o Coringa que você usa, o seu nível, as suas vitórias da semana e do geral, e o seu lugar. Se você subir ao pódio, vê também a coroa, o chapéu ou o leque, por 7&nbsp;dias. As suas derrotas, só você e quem administra o jogo veem. Ao desligar a chave, você some das listas na hora.</Novo></p>
      <p>Quem você aceita como amigo vê, no seu perfil, … as conquistas<Novo>, o prêmio do pódio, se você aparece no ranking,</Novo> e quantas vitórias online você soma. …</p>
    </MenuPanel>
    <MenuPanel title="Como apagar" order={3}>
      <p>… Tudo de uma vez: no Início, toque na sua foto e em “Excluir conta”. … Você também sai da lista dos seus amigos<Novo> e do ranking</Novo>, e os pedidos e convites somem dos dois lados.</p>
    </MenuPanel>
  </MenuScreen>
);

const QUATRO: [Peca | 'coleira', string, string][] = [['coroa', 'Coroa', '1º lugar'], ['chapeu', 'Chapéu de prata', '2º lugar'], ['leque', 'Leque de bronze', '3º lugar'], ['coleira', 'Coleira de guizo', 'Os três']];
const Desenhos = () => (
  <MenuScreen>
    <MenuTitle line="Grandes, e do tamanho que têm ao lado do apelido">As peças</MenuTitle>
    <ul className="de-pecas">
      {QUATRO.map(([peca, nome, quem]) => <li key={peca}><Desenho peca={peca} /><b>{nome}</b><small>{quem}</small></li>)}
    </ul>
    <MenuPanel title="Ao lado do apelido">
      <ul className="de-juntos">{QUATRO.slice(0, 3).map(([peca]) => <li key={peca}><b>Maria Aparecida{'\u00a0'}<Desenho peca={peca} className="rk-junto" /></b></li>)}</ul>
    </MenuPanel>
  </MenuScreen>
);

// ----- A casca -----

const AGORA = '2027-01-22T15:00:00+00:00';
const jogador = (id: string, nickname: string, level: number, resto: object = {}) => ({ id, me: false, nickname, createdAt: AGORA, level, coins: 210, games: 41, wins: 22, minutes: 498, trainings: 6, lastPlayed: AGORA, blocked: null, letters: [], ...resto });
const premio = (coins: number, items = {}) => ({ coins, items });
const movimento = (resto: object) => ({ reason: 'GAME', level: null, card: null, won: true, achievement: null, coins: 13, items: {}, at: AGORA, ...resto });
const CARTEIRA = {
  coins: 987, items: { 'moldura-borboleta': 1, 'titulo-carta-na-manga': 1 }, log: [movimento({}), movimento({ won: false, coins: 2 }), movimento({ reason: 'CARD', card: 41, won: null, coins: 3 })],
  card: { open: false, turned: 41, next: '2099-01-01T03:00:00+00:00', row: [5, 3, 5, 3, 10, 3, 30].map((coins) => premio(coins)), bonus: { every: 28, in: 15, prize: premio(60) } }, shop: [{ id: 'moldura-eclipse', price: 300 }], worth: { win: 10, hp: 100, loss: 2 }, nextLevel: { level: 12, ...premio(20) },
};
const CONQUISTAS = __CORES__.map(([id, cores], i) => ({ id, have: i % 4, steps: cores.map((medal, passo) => ({ goal: 5 * (passo + 1), medal, at: passo < i % 3 ? AGORA : null, ...premio(10) })) }));
const PROGRESSO = { on: true, xp: 3200, level: EU.nivel, have: 200, need: 600, nextLoss: 25, nickname: EU.nome, nicknameFreeAt: null, games: [], losses: [], coins: 987, card: { open: false, turned: 41 }, achievements: true, worn: { frame: 'moldura-borboleta', title: 'titulo-carta-na-manga' }, shop: true, friends: true };
const CARTA = { id: 'c1', body: `O seu apelido, “${OFENSIVO}”, não combina com o Jogo do Coringa, e foi trocado. Por enquanto, você é “${GERADO}”. Para escolher outro, vá em Jogar online: pode trocar agora mesmo. O seu nível, os seus guizos e as suas conquistas continuam iguais.`, sentAt: AGORA, read: false, taken: false, ...premio(0) };

function novaConta(tema: string, reduzido: boolean, m: Mundo) {
  const { store } = safeStore(undefined);
  const data = { apelido: EU.nome, coringa_menuTheme: tema, coringa_reduceMotion: reduzido, coringa_look: EU.look, coringa_tutorial: 'done' };
  if (m.conta === 'sem') store.set('coringa:prefs', JSON.stringify({ menuTheme: tema, reduceMotion: reduzido }));
  else store.set(ACCOUNT_KEY, JSON.stringify({ access_token: 't', user: { id: 'u1', user_metadata: data } }));
  const quieto = () => Promise.resolve();
  const amigo = de(m.quem), molduras: Record<string, string> = { caio: 'moldura-casa', bartolomeu: 'moldura-almanaque' };
  // O perfil soma toda vitória online, com convidado e além do limite do dia; a lista geral, não. Por isso o número é maior.
  const perfil = { result: 'OK', nickname: amigo.nome, level: amigo.nivel, worn: { frame: molduras[amigo.id] ?? null, title: amigo.id === 'caio' ? 'titulo-lenda-de-cordel' : null }, look: amigo.look, wins: amigo.geral.vit + 13, items: Object.values(molduras), achievements: null, medals: null };
  const auth = {
    signIn: () => new Promise(() => undefined), signOut: quieto, refresh: quieto, updateData: quieto, dismissLosses: quieto, progress: async () => ({ ...PROGRESSO, worn: { ...PROGRESSO.worn, frame: m.moldura } }), mail: async () => 1, letters: async () => ({ letters: [CARTA], coins: 987 }), wallet: async () => CARTEIRA, achievements: async () => CONQUISTAS,
    friends: async () => perfil,
    adminPlayers: async () => ({ page: 1, pages: 1, total: 4, letterItems: ['ovo'], players: [jogador('p0', 'Dona do Baralho', 12, { me: true }), jogador('p1', vivo.nome, 8), jogador('p2', 'Caio', 24), jogador('p3', 'Lia', 16)] }),
  };
  /** O apelido da conta que o painel troca. */
  const vivo = { nome: m.painel.nome };
  return { store, chama: (nome: string) => { vivo.nome = nome; }, controller: new AccountController({ store, loadAuth: async () => auth, origin: 'https://exemplo' } as never) };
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

const CAMINHOS: Record<string, Tela> = { '/': 'inicio', '/jornada': 'jornada', '/ranking': 'ranking', '/correio': 'correio', '/privacidade': 'privacidade' };
function Cena({ cena: [grupo, momento], tema, reduzido }: Pedida) {
  const [m, muda] = useReducer((antes: Mundo, patch: Partial<Mundo>) => ({ ...antes, ...patch }), { ...BASE, tela: TELA_DE[grupo]!, ...CENAS[grupo]![momento] });
  const [{ store, controller, chama }] = useState(() => novaConta(tema, reduzido, m));
  // Antes de o painel perguntar de novo, que é num `useEffect`.
  useLayoutEffect(() => chama(m.painel.nome), [chama, m.painel.nome]);
  useEffect(() => {
    // Um link do site troca a tela do protótipo, sem sair dele.
    const clique = (event: MouseEvent) => {
      const link = (event.target as Element).closest('a[href^="/"]');
      if (link === null) return;
      event.preventDefault(); event.stopPropagation();
      const tela = CAMINHOS[link.getAttribute('href')!];
      if (tela !== undefined) muda({ tela, recado: null });
    };
    document.addEventListener('click', clique, true);
    return () => document.removeEventListener('click', clique, true);
  }, []);
  useEffect(() => { scrollTo(0, 0); }, [m.tela]);
  const props = { m, muda };
  const TELAS: Record<Tela, () => ReactNode> = {
    ranking: () => <Ranking {...props} />, inicio: () => <Inicio m={m} store={store as never} />, jornada: () => <><Journey /><Porta /></>, mochila: () => <Mochila />, perfil: () => <Perfil m={m} store={store as never} />,
    painel: () => <Painel {...props} />, correio: () => <Mail />, privacidade: () => <Privacidade />, desenhos: () => <Desenhos />,
  };
  return (
    <div data-reduzido={reduzido ? '' : undefined}>
      <AccountContext value={controller}>
        <MenuThemeProvider store={store}>
          <div key={m.tela} className="contents">{TELAS[m.tela]()}</div>
          <Janela {...props} />
        </MenuThemeProvider>
      </AccountContext>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
