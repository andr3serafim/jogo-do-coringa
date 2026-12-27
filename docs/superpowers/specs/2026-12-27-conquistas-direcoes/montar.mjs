// Monta o `prototipo.html`, que abre sozinho: as telas de verdade (os componentes e o CSS do jogo) com as peças novas da E4 da progressão.
// Uso, na raiz do repositório:
//   node packages/web/art/gerador/conquistas.ts && pnpm --filter @coringa/web build && node docs/superpowers/specs/2026-12-27-conquistas-direcoes/montar.mjs
// `WEB` aponta outro `packages/web`, com as dependências e o build (enquanto a E3 não está na `main`, o do worktree dela).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GRUPOS, MEDALHAS, TODAS } from './conquistas.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const aqui = join(here, '../../../../packages/web');
const web = process.env.WEB ?? aqui;
const require = createRequire(join(web, 'package.json'));
const { createServer } = await import(pathToFileURL(join(dirname(require.resolve('vite/package.json')), 'dist/node/index.js')).href);
const vite = await createServer({ root: web, configFile: join(web, 'vite.config.ts'), server: { middlewareMode: true, ws: false, watch: null }, appType: 'custom', logLevel: 'error' });
const React = require('react');
const { createElement: h, Fragment } = React;
// O jogo só roda no navegador; aqui, no Node, o retrato do servidor é o mesmo do navegador.
const { useSyncExternalStore } = React;
React.useSyncExternalStore = (subscribe, get, onServer = get) => useSyncExternalStore(subscribe, get, onServer);
globalThis.window ??= { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), location: { origin: 'https://exemplo' } };
const { renderToStaticMarkup } = require('react-dom/server');
const load = (path) => vite.ssrLoadModule(path);
const { MenuScreen } = await load('/src/ui/menu/MenuScreen.tsx');
const { BackHome, MenuPanel, MenuTitle, StampButton, StampLink } = await load('/src/ui/menu/parts.tsx');
const { LevelFrame } = await load('/src/ui/level/LevelFrame.tsx');
const { LevelBar } = await load('/src/ui/level/LevelBar.tsx');
const { DailyCard } = await load('/src/ui/coins/DailyCard.tsx');
const { Coins } = await load('/src/ui/coins/Coin.tsx');
const { EndPanel } = await load('/src/ui/table/EndPanel.tsx');
const { Modal } = await load('/src/ui/table/Modal.tsx');
const { AnimContext, IDLE_ANIM } = await load('/src/ui/anim/context.ts');
const { rankOf, RANKS } = await load('/src/model/ranks.ts');
const t = await load('/src/model/progress-copy.ts');
const w = await load('/src/model/wallet-copy.ts');
const copy = await load('/src/model/copy.ts');

const el = (tag, className, ...children) => h(tag, { className }, ...children);
const br = (n) => n.toLocaleString('pt-BR');
const Img = ({ nome, className }) => h('img', { src: `img:${nome}`, alt: '', draggable: false, className });

// ----- A régua da E2 (spec §3.4) e os prêmios de nível da E3 (§10): só para o protótipo, no jogo vêm do banco -----
const CURVA = [0, 100, 300, 600, 1000];
for (let n = 6; n <= 50; n++) CURVA.push(CURVA.at(-1) + (n <= 10 ? 400 : n <= 20 ? 600 : n <= 30 ? 900 : n <= 40 ? 1300 : 1900));
const nivel = (xp) => { const level = CURVA.findLastIndex((from) => from <= xp) + 1; return { level, have: xp - CURVA[level - 1], need: CURVA[level] - CURVA[level - 1] }; };
const PREMIO = { 3: 30, 5: 50, 6: 60, 10: 100, 12: 120, 15: 150, 20: 200, 30: 300, 40: 400, 50: 500 };
const premioDe = (n) => ({ coins: PREMIO[n] ?? 20, egg: n === 5 });

// ----- As conquistas -----
const de = (id) => TODAS.find((c) => c.id === id);
const faz = (c, goal) => (typeof c.faz === 'function' ? c.faz(goal) : c.faz);
/** A medalha: o fundo e a figura, um sobre o outro. `apagada`: ainda por ganhar. */
const Medalha = ({ cor, figura, apagada = false, className = '' }) =>
  h('span', { className: `cq-medalha ${className}`, 'data-apagada': apagada ? '' : undefined, 'aria-hidden': true }, h(Img, { nome: cor }), figura ? h(Img, { nome: figura }) : null);
const Titulo = ({ children, ganho }) => h('p', { className: 'cq-titulo', 'data-ganho': ganho ? '' : undefined }, h(Img, { nome: 'titulo' }), h('span', null, children));

/** Uma conquista na tela. `have`: o que a barra mostra; `best`: o que decide a medalha; `quando`: a data da última medalha. */
function Conquista({ c, have = 0, best = have, quando = 'Hoje, 21h40' }) {
  const ganhas = c.metas.filter((meta) => meta.goal <= best).length;
  const feita = ganhas === c.metas.length;
  if (c.secreta && !feita) {
    return h('li', { className: 'cq', 'data-estado': 'secreta' }, h(Medalha, { cor: 'prata', figura: 'secreta', apagada: true }),
      h('div', { className: 'cq-texto' }, el('p', 'cq-topo', h('b', null, '???')), el('p', 'cq-faz', 'Secreta: só se mostra depois de ganha.')));
  }
  const meta = c.metas[Math.min(ganhas, c.metas.length - 1)];
  const cor = c.metas[Math.max(ganhas - 1, 0)].medal;
  const titulo = c.metas.at(-1).title;
  return h('li', { className: 'cq', 'data-estado': feita ? 'feita' : ganhas > 0 ? 'andando' : 'falta' },
    h(Medalha, { cor, figura: c.id, apagada: ganhas === 0 }),
    h('div', { className: 'cq-texto' },
      el('p', 'cq-topo', h('b', null, c.nome), feita ? null : h(Coins, { amount: meta.coins })),
      el('p', 'cq-frase', c.frase),
      el('p', 'cq-faz', faz(c, meta.goal)),
      titulo ? h(Titulo, { ganho: feita }, `${c.metas.length > 1 && !feita ? 'No ouro, o título' : 'Título'} “${titulo}”`) : null,
      feita ? el('p', 'cq-quando', h('svg', { viewBox: '0 0 24 24', 'aria-hidden': true }, h('path', { d: 'M4 13l5 5L20 6', fill: 'none', stroke: 'currentColor', strokeWidth: 4 })), `${c.metas.length > 1 ? 'Completa: ' : 'Ganha: '}${quando[0].toLowerCase()}${quando.slice(1)}`)
        : meta.goal === 1 ? null
        : el('div', 'cq-conta', h(LevelBar, { have: Math.min(have, meta.goal), need: meta.goal }), h('span', null, h('b', null, br(Math.min(have, meta.goal))), ` de ${br(meta.goal)}${c.agora ? ' agora' : ''}`)),
      c.metas.length === 1 ? null : h('ul', { className: 'cq-graus', 'aria-label': 'Medalhas' }, c.metas.map((grau, i) => h('li', { key: i, 'data-ganho': i < ganhas ? '' : undefined }, h(Medalha, { cor: `${grau.medal}-lisa`, apagada: i >= ganhas }), h('span', null, br(grau.goal)), h('span', { className: 'sr-only' }, `: ${grau.medal}, ${i < ganhas ? 'ganha' : 'por ganhar'}`))))));
}
const ganhasEm = (feito) => TODAS.reduce((total, c) => total + c.metas.filter((meta) => meta.goal <= (feito[c.id]?.best ?? feito[c.id]?.have ?? 0)).length, 0);
const coresEm = (feito) => { const soma = { bronze: 0, prata: 0, ouro: 0 }; for (const c of TODAS) for (const meta of c.metas) if (meta.goal <= (feito[c.id]?.best ?? feito[c.id]?.have ?? 0)) soma[meta.medal]++; return soma; };

const VoltarJornada = () => h(StampLink, { to: '/jornada', size: 'small', className: 'menu-voltar' }, h('svg', { viewBox: '0 0 24 24', 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: 'M15 5l-7 7 7 7' })), t.JOURNEY_LABEL);
const Topo = () => h(Fragment, null, h(VoltarJornada), h(MenuTitle, { card: 'journey', line: 'Medalhas, guizos e títulos' }, 'Conquistas'));
const Placar = ({ ganhas, cores }) => h('section', { 'aria-label': 'Placar', className: 'menu-painel cq-placar' },
  el('p', 'cq-total', h('b', { className: 'textura' }, ganhas), h('span', null, ` de ${MEDALHAS} medalhas`)),
  h(LevelBar, { have: ganhas, need: MEDALHAS }),
  h('ul', { className: 'cq-cores' }, ['bronze', 'prata', 'ouro'].map((cor) => h('li', { key: cor }, h(Medalha, { cor: `${cor}-lisa`, apagada: cores[cor] === 0 }), h('p', null, h('b', null, cores[cor]), ` ${cor}`)))),
  el('p', 'menu-dica', 'Contam as partidas online jogadas até o fim e que valeram XP. O treino tem as três dele.'));

const tela = (feito, rola) => h(MenuScreen, null, h('div', { className: 'cq-tela' }, h(Topo), h(Placar, { ganhas: ganhasEm(feito), cores: coresEm(feito) }),
  GRUPOS.map((grupo, i) => h('div', { key: grupo.nome, 'data-rola': rola === grupo.nome ? '' : undefined }, h(MenuPanel, { title: grupo.nome, order: i + 1 },
    grupo.nota ? el('p', 'menu-dica', grupo.nota) : null, h('ul', { className: 'cq-lista' }, grupo.lista.map((c) => h(Conquista, { key: c.id, c, ...feito[c.id] }))))))));

const COMECO = { estreia: { have: 1, quando: 'Ontem, 21h12' }, 'primeiro-riso': { have: 1, quando: 'Ontem, 21h40' }, aquecimento: { have: 1, quando: '25/12, 23h15' }, 'fregues-da-feira': { have: 4 }, 'riso-solto': { have: 2 }, embalo: { have: 1, best: 1 }, 'roda-grande': { have: 1 }, 'tres-tamanhos': { have: 1 }, 'quatro-na-mesa': { have: 2 }, 'mao-leve': { have: 11 }, armadilheiro: { have: 3 }, 'de-volta-a-mesa': { have: 1 }, 'troco-a-mais': { have: 2 }, 'terra-arrasada': { have: 1, quando: 'Ontem, 21h40' }, 'da-casa': { have: 2 } };
const MEIO = { ...COMECO, estreia: { have: 1, quando: '25/12, 21h12' }, 'primeiro-riso': { have: 1, quando: '25/12, 21h40' }, 'terra-arrasada': { have: 1, quando: '27/12, 21h40' }, 'roupa-nova': { have: 1, quando: '10/01, 19h30' }, 'me-da-outra': { have: 1, quando: '28/12, 22h02' }, 'achei-alguem': { have: 1, quando: '03/01, 20h15' }, 'treino-puxado': { have: 1, quando: '04/01, 18h22' }, 'fregues-da-feira': { have: 118 }, 'riso-solto': { have: 61 }, embalo: { have: 2, best: 5 }, 'roda-grande': { have: 7 }, 'tres-tamanhos': { have: 2 }, 'quatro-na-mesa': { have: 104, quando: 'Ontem, 22h31' }, 'mao-leve': { have: 412 }, armadilheiro: { have: 231, quando: '12/02, 21h08' }, 'de-volta-a-mesa': { have: 66 }, 'troco-a-mais': { have: 118 }, muralha: { have: 1, quando: '02/01, 21h55' }, 'com-tudo': { have: 1, quando: '05/01, 23h01' }, 'quinta-igual': { have: 1, quando: '08/01, 20h44' }, 'guardiao-do-mausoleu': { have: 1, quando: '09/01, 22h10' }, 'roubo-do-seculo': { have: 1, quando: '15/01, 21h37' }, 'virada-de-mesa': { have: 1, quando: '19/01, 22h50' }, 'juizo-final': { have: 1, quando: '27/01, 23h12' }, 'dois-raios': { have: 1, quando: '14/02, 22h18' }, 'da-casa': { have: 41 } };
const TUDO = Object.fromEntries(TODAS.map((c) => [c.id, { have: c.metas.at(-1).goal, quando: '19/11, 22h05' }]));

// ----- A Jornada -----
/** O painel que abre a tela: o placar e as três últimas. */
const Painel = ({ ganhas, ultimas }) => h(MenuPanel, { title: 'Conquistas', order: 1 },
  ultimas.length === 0
    ? h('p', null, 'Nenhuma medalha ainda. A primeira sai quando você terminar uma partida online.')
    : h('ul', { className: 'cq-ultimas', 'data-quantas': ultimas.length }, ultimas.map(([id, cor, quando]) => h('li', { key: id }, h(Medalha, { cor, figura: id }), h('b', null, de(id).nome), h('span', null, quando)))),
  el('div', 'cq-conta', h(LevelBar, { have: ganhas, need: MEDALHAS }), h('span', null, h('b', null, ganhas), ` de ${MEDALHAS}`)),
  h(StampLink, { to: '/conquistas', className: 'cq-abrir' }, 'Ver todas'));
const ULTIMAS = [['quatro-na-mesa', 'ouro', 'Ontem'], ['dois-raios', 'prata', '14/02'], ['armadilheiro', 'ouro', '12/02']];

const FILA = [5, 3, 5, 3, 10, 3, 30].map((coins) => ({ coins, items: {} }));
const Aviso = ({ id, grau = 0, mais = 0, abre, className = '' }) => {
  const c = de(id), meta = c.metas[grau];
  return h('div', { className: `cq-aviso ${className}`, 'data-aviso': '' }, h(Medalha, { cor: meta.medal, figura: id }),
    h('div', { className: 'min-w-0' }, el('p', 'cq-aviso-nome', h('b', null, c.nome), h(Coins, { amount: meta.coins })),
      h('p', { className: 'cq-aviso-nota' }, meta.title ? h('span', null, h('span', { className: 'sr-only' }, `Nova medalha de ${meta.medal}. `), `E o título “${meta.title}”`) : h('span', null, `Nova medalha de ${meta.medal}`), mais ? h(Fragment, null, ' ', h('button', { type: 'button', 'data-vai': `Fim da partida/${abre}` }, `e mais ${mais}`)) : null)));
};
function Carta({ viradas, conquista }) {
  const card = { open: false, turned: viradas, next: '2027-01-01T03:00:00Z', row: FILA, bonus: { every: 28, in: 28 - (viradas % 28), prize: { coins: 0, items: { 'moldura-almanaque': 1 } } } };
  const html = renderToStaticMarkup(h(DailyCard, { card, onTurn: async () => null, onTurned() {} }));
  const recado = w.turnedText(FILA[(viradas - 1) % 7], viradas % 7 === 0);
  if (!html.includes(w.TURNED_TEXT)) throw new Error('a Carta do dia mudou: não achei o recado');
  const pronto = html.replace(w.TURNED_TEXT, recado).replace('class="menu-painel cd"', 'class="menu-painel cd" data-virou=""');
  const fim = pronto.indexOf('</p>', pronto.indexOf(recado)) + 4;
  return h('div', { style: { display: 'contents' }, dangerouslySetInnerHTML: { __html: pronto.slice(0, fim) + renderToStaticMarkup(h(Aviso, { ...conquista, className: 'cq-na-carta' })) + pronto.slice(fim) } });
}
function Nivel({ xp }) {
  const { level, have, need } = nivel(xp), { coins } = premioDe(level + 1);
  return h('section', { 'aria-label': t.MY_LEVEL_TITLE, className: 'menu-painel' },
    el('div', 'jornada-topo', h(LevelFrame, { level, size: 'large', plate: true }, 'B'), el('div', 'min-w-0', el('p', 'jornada-patente textura', rankOf(level).name), el('p', 'jornada-nivel', t.levelText(level)))),
    h('div', null, h(LevelBar, { have, need }), el('p', 'jornada-conta', h('span', null, h('b', null, br(have)), ` de ${br(need)} XP`), h('span', null, `${br(xp)} no total`))),
    el('p', 'gz-proximo', h('span', null, w.nextLevelText(level + 1)), el('span', 'gz-premio', h(Coins, { amount: coins }))));
}
const MOVIMENTOS = [['Vitória', 'Hoje, 21h40', 13], ['Carta do dia', 'Hoje, 19h02', 5], ['Derrota', 'Ontem, 22h50', 2], ['Conquista: Quatro na mesa', 'Ontem, 22h31', 60], ['Vitória', 'Ontem, 22h31', 11]];
const Mochila = ({ saldo, titulos, ovo, movimentos }) => h(MenuPanel, { title: w.BAG_TITLE, order: 2 },
  h('ul', { className: 'mo-itens' }, h('li', { className: 'mo-guizos' }, h(Img, { nome: 'guizo' }), h('b', null, br(saldo)), h('span', null, 'guizos')), ovo ? h('li', null, h(Img, { nome: 'ovo' }), h('b', null, 'Ovo surpresa'), h('span', null, 'Por enquanto, fechado.')) : null,
    titulos.map((nome) => h('li', { key: nome }, h(Img, { nome: 'titulo' }), h('b', null, `Título “${nome}”`), h('span', null, 'Por enquanto, guardado.')))),
  ovo || titulos.length > 0 ? null : h('p', { className: 'menu-dica' }, w.EMPTY_BAG_TEXT),
  movimentos.length === 0 ? null : h('details', { className: 'mo-extrato', open: true }, h('summary', null, w.LOG_TITLE), h('ul', { className: 'jornada-linhas' }, movimentos.map(([nome, quando, n], i) => h('li', { key: i }, h('span', null, h('b', null, nome), h('small', null, quando)), h(Coins, { amount: n }))))));
const Patentes = ({ level }) => { const mine = rankOf(level); return h(MenuPanel, { title: t.RANKS_TITLE, order: 3 }, el('ul', 'jornada-patentes', ...RANKS.map((rank) => h('li', { key: rank.id, 'data-estado': rank === mine ? 'atual' : rank.from <= level ? 'feita' : 'falta' }, h(LevelFrame, { level: rank.from, size: 'sample' }), h('b', null, rank.name), h('span', null, rank === mine ? t.MY_RANK_LABEL : t.levelText(rank.from)))))); };
const jornada = ({ xp = 9350, saldo = 1287, viradas = 41, conquista, painel, titulos = [], ovo = true, movimentos = MOVIMENTOS, rola }) => h(MenuScreen, null,
  h('div', { className: 'gz-alto' }, h(BackHome), h('p', { className: 'gz-saldo' }, h(Img, { nome: 'guizo' }), h('b', null, br(saldo)), h('span', { className: 'sr-only' }, ' guizos'))), h(MenuTitle, { card: 'journey', line: 'Nível, conquistas e Carta do dia' }, t.JOURNEY_LABEL),
  conquista ? h(Carta, { viradas, conquista }) : null, h(Nivel, { xp }), h('div', { 'data-rola': rola === 'conquistas' ? '' : undefined }, h(Painel, painel)), h('div', { 'data-rola': rola === 'mochila' ? '' : undefined }, h(Mochila, { saldo, titulos, ovo, movimentos })), h(Patentes, { level: nivel(xp).level }));

// ----- Fim da partida -----
const NOMES = { self: 'Bia', opponent: 'Caio' };
/** Os apelidos no limite, de 20 caracteres. */
const LONGOS = { self: 'Maria Aparecida Lima', opponent: 'Bartolomeu Cavalcant' };
const HISTORIA = { turn: { title: 'A virada', text: 'Na rodada 7, você passou à frente com 212 a 180.' }, biggest: { value: 148, text: 'seu, na rodada 9' }, damage: [512, 420] };
const PERDA = { ...HISTORIA, turn: { title: 'A virada', text: 'Na rodada 7, Caio passou à frente com 212 a 180.' }, damage: [420, 512] };
/** O bloco do XP de hoje (`XpResult`), com o aviso da conquista como última linha dele. */
function Ganho({ antes, ganho, guizos = 0, nota, conquista }) {
  const inicio = nivel(antes), { level, have, need } = nivel(antes + ganho), subiu = level > inicio.level;
  const conta = h('span', null, `${br(have)} de ${br(need)}`);
  const premio = subiu ? Array.from({ length: level - inicio.level }, (_, i) => premioDe(inicio.level + 1 + i)).reduce((a, b) => ({ coins: a.coins + b.coins, egg: a.egg || b.egg })) : null;
  const from = level === inicio.level ? inicio.have : 0;
  return h('div', { role: 'status', 'data-xp-fim': '', className: 'xp-fim', 'data-estado': subiu ? 'subiu' : 'linha' },
    subiu
      ? h(Fragment, null, h(LevelFrame, { level, size: 'medium', plate: true }, 'B'),
          el('div', 'xp-nivel', el('p', 'xp-subiu textura', rankOf(level) === rankOf(inicio.level) ? `${t.levelText(level)}!` : `Você virou ${rankOf(level).name}!`), h(LevelBar, { have, need, from }),
            h('p', null, h('span', { className: 'gz-dupla' }, el('b', 'xp-mais', t.xpText(ganho)), guizos ? h(Coins, { amount: guizos }) : null), conta),
            h('p', { className: 'gz-nivel' }, h('span', null, 'Pelo nível: ', h(Coins, { amount: premio.coins }), premio.egg ? h(Fragment, null, ' e um ovo ', h(Img, { nome: 'ovo' })) : null))))
      : h(Fragment, null, h('div', { className: 'gz-coluna' }, h('p', { className: 'xp-ganho', 'data-perda': ganho < 0 ? '' : undefined, 'data-zero': ganho === 0 ? '' : undefined }, t.xpText(ganho)), guizos ? h('p', { className: 'gz-fim' }, h(Coins, { amount: guizos, word: true })) : null),
          el('div', 'xp-nivel', h('p', null, h('b', null, t.levelText(level)), conta), h(LevelBar, { have, need, from: ganho === 0 ? undefined : from })), nota ? el('p', 'xp-nota', nota) : null),
    conquista ? h(Aviso, conquista) : null);
}
/** As medalhas da partida, por cima do painel: não sai da sala, e a Revanche continua esperando. */
const Lista = ({ medalhas, volta }) => h(Modal, { open: true, onClose() {}, labelledBy: 'cq-lista-tit', className: 'cq-dialogo w-[min(92vw,26rem)]' },
  h('h2', { id: 'cq-lista-tit', className: 'cq-dialogo-tit textura' }, `${medalhas.length} medalhas nesta partida`),
  h('ul', { className: 'cq-lista', tabIndex: 0, 'aria-labelledby': 'cq-lista-tit' }, medalhas.map(([id, grau]) => { const c = de(id), meta = c.metas[grau]; return h('li', { key: id, className: 'cq' }, h(Medalha, { cor: meta.medal, figura: id }), h('div', { className: 'cq-texto' }, el('p', 'cq-topo', h('b', null, c.nome), h(Coins, { amount: meta.coins })), el('p', 'cq-frase', c.frase), meta.title ? h(Titulo, { ganho: true }, `Título “${meta.title}”`) : null, h('span', { className: 'sr-only' }, `Medalha de ${meta.medal}`))); })),
  h('button', { type: 'button', 'data-vai': `Fim da partida/${volta}`, className: 'carimbo menu-carimbo carimbo-grande carimbo-ouro' }, 'Voltar'));
const fim = ({ cause = 'NORMAL', venceu = true, historia = HISTORIA, revanche = false, nomes = NOMES, treino, guardar, lista, volta, ...xp }) => {
  const result = { kind: 'WIN', winner: venceu ? 'p1' : 'p2', reason: 'HP' };
  return h('main', { className: 'px-partida' }, h('div', { className: 'px-mesa', 'aria-hidden': true }, h('i'), h('i')),
    h(AnimContext, { value: { ...IDLE_ANIM, reduced: true } }, h(EndPanel, {
      outcome: { result, cause, durationMs: 9 * 60000 + 24000 }, score: { p1: 2, p2: 1 }, me: 'p1', names: treino ? { self: 'Bia', opponent: `Bot ${treino}` } : nomes, mineWants: false, theirsWants: revanche, away: false, disabled: false,
      onRematch() {}, onNewRoom() {}, newRoomLabel: treino ? copy.BACK_HOME_LABEL : undefined, onHome: treino ? undefined : () => {}, onReview() {}, saveNote: guardar, story: historia, xp: h(Ganho, xp) }), lista ? h(Lista, { medalhas: lista, volta }) : null));
};
const PRIMEIRA = [['primeiro-riso', 0], ['estreia', 0], ['achei-alguem', 0], ['quatro-na-mesa', 0]];
const VARIAS = { antes: 80, ganho: 100, guizos: 12, conquista: { id: 'primeiro-riso', mais: 3, abre: 'As quatro, na lista' } };
/** O pior caso: oito de uma vez, com nível novo, nomes no limite, pedido de revanche e aviso de que não guardou. */
const OITO = [['ultima-gargalhada', 0], ['juizo-final', 0], ['virada-de-mesa', 0], ['por-um-fio', 0], ['terra-arrasada', 0], ['riso-solto', 0], ['quatro-na-mesa', 0], ['de-volta-a-mesa', 0]];
const CHEIO = { antes: 930, ganho: 300, guizos: 13, nomes: LONGOS, revanche: true, guardar: 'Não deu para guardar esta partida.', conquista: { id: 'ultima-gargalhada', mais: 7, abre: 'As oito, na lista' } };

// ----- Os desenhos -----
const Folha = ({ grupo }) => h('figure', null, h('figcaption', null, h('b', null, grupo.nome)), h('ul', { className: 'de-folha' }, grupo.lista.map((c) => h('li', { key: c.id }, h(Medalha, { cor: c.metas.at(-1).medal, figura: c.id }), c.nome))));
const Desenhos = () => h(MenuScreen, null, h('div', { className: 'de-tudo' }, GRUPOS.map((grupo) => h(Folha, { key: grupo.nome, grupo }))));
const Cores = () => h(MenuScreen, null, h('div', { className: 'de-tudo' },
  h('figure', null, el('div', 'de-linha', ...['bronze', 'prata', 'ouro'].map((cor) => h(Medalha, { key: cor, cor, figura: 'riso-solto', className: 'de-m' }))), h('figcaption', null, h('b', null, 'Bronze, prata e ouro'), ' A corda, os gomos e os raios: a forma também muda, para as três se distinguirem sem a cor.')),
  h('figure', null, el('div', 'de-linha', h(Medalha, { cor: 'bronze', figura: 'riso-solto', apagada: true, className: 'de-m' }), h(Medalha, { cor: 'prata', figura: 'secreta', apagada: true, className: 'de-m' })), h('figcaption', null, h('b', null, 'Por ganhar'), ' Em cinza. A secreta não mostra nem a figura.')),
  h('figure', null, el('div', 'de-linha', ...['bronze', 'prata', 'ouro'].map((cor) => h(Medalha, { key: cor, cor: `${cor}-lisa`, className: 'de-m' }))), h('figcaption', null, h('b', null, 'As lisas'), ' Só no placar e nas metas, onde aparecem miúdas.')),
  h('figure', null, el('div', 'de-linha', h(Img, { nome: 'titulo', className: 'de-g' })), h('figcaption', null, h('b', null, 'O título'), ' Uma fita só para os quatro: Cem Risos, Dono da Roda, Arauto do Juízo e Quem Ri por Último.'))));

const CENAS = {
  Conquistas: {
    'Quem já joga': tela(MEIO), 'No começo': tela(COMECO), 'Conta nova': tela({}), 'Tudo ganho': tela(TUDO), 'Jogadas e barras': tela(MEIO, 'Jogadas'), 'Secretas por ganhar': tela(COMECO, 'Secretas'), 'Secretas ganhas': tela(TUDO, 'Secretas'),
    Carregando: h(MenuScreen, null, h('div', { className: 'cq-tela' }, h(Topo), h('p', { role: 'status' }, 'Buscando as suas conquistas…'))),
    'Sem conexão': h(MenuScreen, null, h('div', { className: 'cq-tela' }, h(Topo), h(MenuPanel, { title: t.NO_ANSWER_TITLE }, h('p', null, 'Não deu para buscar as suas conquistas agora. O que você ganhou está guardado.'), h(StampButton, { tone: 'gold' }, t.TRY_AGAIN_LABEL)))),
  },
  Jornada: {
    'Com três': jornada({ painel: { ganhas: ganhasEm(MEIO), ultimas: ULTIMAS }, rola: 'conquistas' }), 'Com uma': jornada({ xp: 20, saldo: 12, painel: { ganhas: 1, ultimas: [['estreia', 'bronze', 'Hoje']] }, ovo: false, movimentos: [['Conquista: Estreia', 'Hoje, 21h40', 10], ['Derrota', 'Hoje, 21h40', 2]], rola: 'conquistas' }), 'Com nenhuma': jornada({ xp: 0, saldo: 0, painel: { ganhas: 0, ultimas: [] }, ovo: false, movimentos: [], rola: 'conquistas' }),
    'Mochila com título': jornada({ painel: { ganhas: ganhasEm(MEIO) + 1, ultimas: [['riso-solto', 'ouro', 'Hoje'], ...ULTIMAS.slice(0, 2)] }, titulos: ['Cem Risos'], saldo: 1387, movimentos: [MOVIMENTOS[0], ['Conquista: Riso solto', 'Hoje, 21h40', 100], ...MOVIMENTOS.slice(1)], rola: 'mochila' }), 'A 7ª Carta do dia': jornada({ xp: 700, saldo: 158, viradas: 7, ovo: false, conquista: { id: 'da-casa' }, painel: { ganhas: 9, ultimas: [['da-casa', 'bronze', 'Hoje'], ['me-da-outra', 'bronze', 'Ontem'], ['muralha', 'bronze', 'Ontem']] } }),
  },
  'Fim da partida': {
    'Uma conquista': fim({ antes: 2720, ganho: 100, guizos: 13, conquista: { id: 'por-um-fio' } }), 'Várias de uma vez': fim(VARIAS), 'As quatro, na lista': fim({ ...VARIAS, lista: PRIMEIRA, volta: 'Várias de uma vez' }),
    'Na derrota': fim({ antes: 2720, ganho: 20, guizos: 2, venceu: false, historia: PERDA, conquista: { id: 'fregues-da-feira' } }), 'Com um título': fim({ antes: 4350, ganho: 300, guizos: 14, conquista: { id: 'juizo-final' } }), 'Uma secreta': fim({ antes: 4350, ganho: 300, guizos: 11, conquista: { id: 'ultima-gargalhada' } }),
    'Com nível novo e ovo': fim({ antes: 930, ganho: 100, guizos: 11, conquista: { id: 'riso-solto' } }), 'No treino': fim({ antes: 2720, ganho: 30, treino: 'difícil', conquista: { id: 'domador-de-robos' } }), 'Treino, limite gasto': fim({ antes: 2720, ganho: 0, treino: 'difícil', nota: 'Você chegou ao limite de hoje no treino: esta vitória não vale XP nem conquista' }),
    'Mesma pessoa, limite': fim({ antes: 2720, ganho: 0, nota: 'Limite de hoje com Caio: esta não vale XP, guizos nem conquista' }),
    'Painel mais cheio': fim(CHEIO), 'As oito, na lista': fim({ ...CHEIO, lista: OITO, volta: 'Painel mais cheio' }),
  },
  Medalhas: { 'As 31': h(Desenhos), 'As três cores': h(Cores) },
};
// O React manda pré-carregar cada imagem, e aqui os endereços só valem dentro da tela.
const telas = Object.fromEntries(Object.entries(CENAS).map(([nome, momentos]) => [nome, Object.fromEntries(Object.entries(momentos).map(([momento, no]) => [momento, renderToStaticMarkup(no).replace(/<link rel="preload"[^>]*>/g, '')]))]));
await vite.close();

// ----- O CSS do build, com as fontes dentro, e cada imagem uma vez só -----
const dist = join(web, 'dist'), assets = join(dist, 'assets');
const folhas = readdirSync(assets).filter((name) => /^(index|parts|NameStamp|LevelFrame|Journey|PlayTable)-.*\.css$/.test(name)).sort((a, b) => Number(b.startsWith('index')) - Number(a.startsWith('index')));
const css = folhas.map((name) => readFileSync(join(assets, name), 'utf8')).join('\n')
  .replace(/url\((\/assets\/[^)]+\.woff2)\)/g, (all, url) => (/latin-(?:ext|\d|wdth|standard|full)/.test(url) && !/latin-ext/.test(url) ? `url(data:font/woff2;base64,${readFileSync(join(dist, url)).toString('base64')})` : 'url(data:,)'));
for (const classe of ['.jornada-topo', '.xp-fim', '.nivel-retrato', '.menu-painel', '.cd-fila', '.mo-itens', '.gz-valor']) if (!css.includes(classe)) throw new Error(`o CSS do build não trouxe ${classe}`);
const webps = (pasta) => Object.fromEntries(readdirSync(join(web, pasta)).filter((name) => name.endsWith('.webp')).map((name) => [name.replace('.webp', ''), `data:image/webp;base64,${readFileSync(join(web, pasta, name)).toString('base64')}`]));
const imagens = { ...webps('src/assets/patentes'), ...webps('src/assets/guizos') };
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage();
let peso = 0;
for (const nome of ['bronze', 'prata', 'ouro', 'bronze-lisa', 'prata-lisa', 'ouro-lisa', 'secreta', 'titulo', ...TODAS.map((c) => c.id)]) {
  imagens[nome] = await page.evaluate(async ({ src, zoom }) => {
    const img = new Image(); img.src = src; await img.decode();
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 240;
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingQuality = 'high'; const lado = img.width / zoom, canto = (img.width - lado) / 2; ctx.drawImage(img, canto, canto, lado, lado, 0, 0, 240, 240);
    return canvas.toDataURL('image/webp', 0.85);
  }, { src: `data:image/png;base64,${readFileSync(join(aqui, 'art/_render/conquistas', `${nome}.png`)).toString('base64')}`, zoom: nome === 'titulo' ? 1.4 : 1 });
  peso += imagens[nome].length * 0.75;
}
await browser.close();
const json = (value) => JSON.stringify(value).replaceAll('</', '<\\/');
const pagina = readFileSync(join(here, 'tela.html'), 'utf8').replace('/*__CSS__*/', () => css + '\n' + readFileSync(join(here, 'novo.css'), 'utf8')).replace('__IMAGENS__', () => json(imagens));
const out = readFileSync(join(here, 'fonte.html'), 'utf8').replace('__TELA__', () => json(pagina)).replace('__CENAS__', () => json(telas));
writeFileSync(join(here, 'prototipo.html'), out);
console.log(`prototipo.html: ${Math.round(out.length / 1024)} KB, ${Object.values(telas).reduce((n, m) => n + Object.keys(m).length, 0)} momentos; as 39 imagens novas somam ${Math.round(peso / 1024)} KB; medalhas: começo ${ganhasEm(COMECO)}, meio ${ganhasEm(MEIO)}, tudo ${ganhasEm(TUDO)}`);
