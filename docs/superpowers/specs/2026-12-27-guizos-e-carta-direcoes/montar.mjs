// Monta o `prototipo.html`, que abre sozinho: as telas de verdade (os componentes e o CSS do jogo) com as peças novas da E3 da progressão.
// Uso, na raiz do repositório:
//   node packages/web/art/gerador/guizos.ts && pnpm --filter @coringa/web build && node docs/superpowers/specs/2026-12-27-guizos-e-carta-direcoes/montar.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '../../../../packages/web');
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
const { Emblem } = await load('/src/ui/menu/Emblem.tsx');
const { MenuItem } = await load('/src/ui/menu/MiniCard.tsx');
const { MenuScreen } = await load('/src/ui/menu/MenuScreen.tsx');
const { BackHome, MenuPanel, MenuTitle, StampButton } = await load('/src/ui/menu/parts.tsx');
const { ThemeToggle } = await load('/src/ui/menu/ThemeToggle.tsx');
const { LevelFrame } = await load('/src/ui/level/LevelFrame.tsx');
const { LevelBar } = await load('/src/ui/level/LevelBar.tsx');
const { EndPanel } = await load('/src/ui/table/EndPanel.tsx');
const { AnimContext, IDLE_ANIM } = await load('/src/ui/anim/context.ts');
const { rankOf, RANKS } = await load('/src/model/ranks.ts');
const t = await load('/src/model/progress-copy.ts');
const copy = await load('/src/model/copy.ts');

const el = (tag, className, ...children) => h(tag, { className }, ...children);
const br = (n) => n.toLocaleString('pt-BR');

// ----- A régua da E2 (spec §3.4) e os prêmios de nível da E3 (§10): só para o protótipo, no jogo vêm do banco -----
const CURVA = [0, 100, 300, 600, 1000];
for (let n = 6; n <= 50; n++) CURVA.push(CURVA.at(-1) + (n <= 10 ? 400 : n <= 20 ? 600 : n <= 30 ? 900 : n <= 40 ? 1300 : 1900));
const nivel = (xp) => { const level = CURVA.findLastIndex((from) => from <= xp) + 1; return { level, have: xp - CURVA[level - 1], need: CURVA[level] - CURVA[level - 1] }; };
const PREMIO = { 3: 30, 5: 50, 6: 60, 10: 100, 12: 120, 15: 150, 20: 200, 30: 300, 40: 400, 50: 500 };
const premioDe = (n) => ({ coins: PREMIO[n] ?? 20, egg: n === 5 });

// ----- As peças novas -----
/** O guizo pequeno (até 24 px), em vetor: o mesmo desenho do relevo. */
const Guizo = ({ size = 18 }) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, className: 'gz', 'aria-hidden': true, dangerouslySetInnerHTML: { __html:
  '<circle cx="12" cy="3.5" r="2.2" fill="none" stroke="#17120f" stroke-width="3.6"/><circle cx="12" cy="3.5" r="2.2" fill="none" stroke="#f5c238" stroke-width="1.3"/>' +
  '<circle cx="12" cy="14" r="9.1" fill="#f5c238" stroke="#17120f" stroke-width="1.7"/><path d="M3.3 13.4c4.7 2.7 12.7 2.7 17.4 0" fill="none" stroke="#17120f" stroke-width="1.7"/>' +
  '<path d="M12 17.6v2" stroke="#17120f" stroke-width="3" stroke-linecap="round"/><path d="M6.9 10.4c.7-1.6 1.9-2.6 3.4-3" fill="none" stroke="#fffdf2" stroke-width="1.8" stroke-linecap="round"/>' } });
const Img = ({ nome, className }) => h('img', { src: `img:${nome}`, alt: '', draggable: false, className });
const Guizos = ({ n, sinal = true, className = '' }) => h('span', { className: `gz-valor ${className}` }, `${sinal ? t.signedText(n) : br(n)}`, h(Guizo, null), h('span', { className: 'sr-only' }, ' guizos'));
const FILA = [5, 3, 5, 3, 10, 3, 30];
const VOLTAS = 28;

/** Uma carta da fila. O verso traz o prêmio num medalhão, com a quantidade na placa, como o nível no retrato. */
function Vaga({ i, coins, estado, moldura }) {
  const setima = i === 6;
  const itens = [h('span', { key: 'g', className: 'cd-medalha' }, setima ? [0, 1, 2].map((k) => h(Img, { key: k, nome: 'guizo', className: 'cd-peca cd-monte' })) : h(Img, { nome: 'guizo', className: 'cd-peca' }), h('b', { className: 'cd-placa' }, coins))];
  if (moldura) itens.push(h('span', { key: 'm', className: 'cd-medalha cd-medalha-moldura' }, h(Img, { nome: 'moldura-almanaque', className: 'cd-peca' })));
  const nome = `Carta ${i + 1}: ${coins} guizos${moldura ? ' e a Moldura do Almanaque' : ''}`;
  const diz = { virada: 'virada', agora: 'virada hoje', hoje: 'pronta para virar', fechada: 'fechada' }[estado];
  return h('li', { className: 'cd-vaga', 'data-estado': estado, 'data-setima': setima ? '' : undefined },
    h(estado === 'hoje' ? 'button' : 'span', { className: 'cd-carta', type: estado === 'hoje' ? 'button' : undefined, 'data-virar': estado === 'hoje' ? '' : undefined, tabIndex: estado === 'hoje' ? -1 : undefined },
      h('span', { className: 'sr-only' }, `${nome}, ${diz}`),
      h('span', { className: 'cd-dentro', 'aria-hidden': true },
        h('span', { className: 'cd-verso' }, h('i', { className: 'cd-numero' }, i + 1), itens),
        h('span', { className: 'cd-face' }, h('i', { className: 'cd-numero' }, i + 1), h('svg', { className: 'cd-feito', viewBox: '0 0 24 24' }, h('path', { d: 'M4 13l5 5L20 6', fill: 'none', stroke: 'currentColor', strokeWidth: 4 })),
          setima ? h('span', { className: 'cd-junto' }, [0, 1, 2].map((k) => h(Img, { key: k, nome: 'guizo', className: 'cd-peca cd-monte' })), moldura ? h(Img, { nome: 'moldura-almanaque', className: 'cd-peca cd-peca-moldura' }) : null) : h(Img, { nome: 'guizo', className: 'cd-peca' }),
          h('b', null, `+${coins}`)))));
}

/** O painel da Carta do dia. `viradas`: quantas já virou, de todas; `aberta`: há uma para virar hoje. */
function Carta({ viradas, aberta, falha = false }) {
  const feitas = aberta ? viradas % 7 : ((viradas - 1) % 7) + 1;
  const volta = Math.floor((viradas - (aberta ? 0 : 1)) / 7);
  const naLinha = aberta ? viradas % VOLTAS : ((viradas - 1) % VOLTAS) + 1;
  const primeira = viradas < VOLTAS || (viradas === VOLTAS && !aberta);
  const bonusAqui = (volta + 1) % 4 === 0;
  const setimaHoje = aberta && feitas === 6;
  const depois = setimaHoje ? `+30 guizos${bonusAqui && primeira ? ' e a Moldura do Almanaque, que já está na sua mochila' : ''}. Amanhã a fila recomeça.` : `+${FILA[feitas]} guizos. Volte amanhã para virar a próxima.`;
  return h('section', { 'aria-label': 'Carta do dia', className: 'menu-painel cd', 'data-falha': falha ? '' : undefined, 'data-ganho': aberta ? FILA[feitas] : undefined, 'data-depois': aberta ? depois : undefined },
    h('h2', { className: 'menu-painel-tit' }, h('span', { className: 'textura' }, 'Carta do dia')),
    h('ol', { className: 'cd-fila' }, FILA.map((coins, i) => h(Vaga, { key: i, i, coins, moldura: i === 6 && bonusAqui && primeira, estado: i < feitas ? (!aberta && i === feitas - 1 ? 'agora' : 'virada') : aberta && i === feitas ? 'hoje' : 'fechada' }))),
    h('div', { className: 'cd-pe' },
      aberta ? h(StampButton, { tone: 'gold', 'data-virar': '' }, 'Virar a carta') : null,
      h('p', { role: 'status', className: 'cd-recado' }, aberta ? 'Uma por dia. Faltar não perde nada: você continua de onde parou.' : 'A de hoje você já virou. Volte amanhã para virar a próxima.')),
    h('div', { className: 'cd-lua' },
      primeira ? h(Img, { nome: 'moldura-almanaque', className: 'cd-lua-img' }) : h(Img, { nome: 'guizo', className: 'cd-lua-img cd-lua-guizo' }),
      h('div', { className: 'min-w-0' },
        h('p', { className: 'cd-lua-nome' }, h('b', null, primeira ? 'Moldura do Almanaque' : 'Mais 60 guizos')),
        h('span', { className: 'cd-contas', 'aria-hidden': true }, [0, 7, 14, 21].map((de) => h('span', { key: de }, Array.from({ length: 7 }, (_, i) => h('i', { key: i, 'data-cheia': de + i < naLinha ? '' : undefined }))))),
        h('p', { className: 'menu-dica' }, h('b', { 'data-conta': '' }, naLinha), ` de ${VOLTAS} cartas. `, primeira ? 'Só sai daqui.' : ''))));
}

const Saldo = ({ n }) => h('p', { className: 'gz-saldo' }, h(Img, { nome: 'guizo' }), h('b', { 'data-saldo': n }, br(n)), h('span', { className: 'sr-only' }, ' guizos'));
const Topo = ({ saldo }) => h(Fragment, null, h('div', { className: 'gz-alto' }, h(BackHome), saldo === null ? null : h(Saldo, { n: saldo })), h(MenuTitle, { card: 'journey', line: 'Nível, guizos e Carta do dia' }, t.JOURNEY_LABEL));

function Nivel({ xp }) {
  const { level, have, need } = nivel(xp);
  const { coins, egg } = premioDe(level + 1);
  return h('section', { 'aria-label': t.MY_LEVEL_TITLE, className: 'menu-painel' },
    el('div', 'jornada-topo', h(LevelFrame, { level, size: 'large', plate: true }, 'B'), el('div', 'min-w-0', el('p', 'jornada-patente textura', rankOf(level).name), el('p', 'jornada-nivel', t.levelText(level)))),
    h('div', null, h(LevelBar, { have, need }), el('p', 'jornada-conta', h('span', null, h('b', null, br(have)), ` de ${br(need)} XP`), h('span', null, `${br(xp)} no total`))),
    el('p', 'gz-proximo', h('span', null, `Ao chegar ao nível ${level + 1}`), h('span', { className: 'gz-premio' }, h(Guizos, { n: coins }), egg ? h('span', { className: 'gz-mais' }, h(Img, { nome: 'ovo' }), 'Ovo surpresa') : null)));
}

const ITENS = { ovo: ['ovo', 'Ovo surpresa', 'Por enquanto, fechado.'], moldura: ['moldura-almanaque', 'Moldura do Almanaque', 'Por enquanto, guardada.'] };
const MOVIMENTOS = [
  ['Vitória', 'Hoje, 21h40', 13], ['Derrota', 'Hoje, 21h12', 2], ['Vitória', 'Hoje, 20h31', 11], ['Carta do dia', 'Ontem, 22h10', 3], ['Vitória', 'Ontem, 21h50', 12], ['Nível 9', '25/12, 22h40', 20], ['Vitória', '25/12, 22h40', 14], ['Carta do dia', '25/12, 19h02', 5],
  ['Derrota', '24/12, 23h31', 2], ['Vitória', '24/12, 23h15', 10], ['Carta do dia', '23/12, 20h45', 30], ['Nível 8', '23/12, 20h40', 20], ['Vitória', '23/12, 20h40', 13], ['Vitória', '22/12, 21h05', 15], ['Carta do dia', '22/12, 18h20', 3], ['Derrota', '21/12, 22h17', 2],
  ['Vitória', '21/12, 21h58', 10], ['Carta do dia', '21/12, 21h30', 10], ['Vitória', '20/12, 20h12', 12], ['Carta do dia', '20/12, 19h50', 3],
];
const Mochila = ({ saldo, itens, movimentos = MOVIMENTOS, aberto = false }) =>
  h(MenuPanel, { title: 'Mochila', order: 1 },
    h('ul', { className: 'mo-itens' },
      h('li', { className: 'mo-guizos' }, h(Img, { nome: 'guizo' }), h('b', { 'data-saldo': saldo }, br(saldo)), h('span', null, 'guizos')),
      itens.map((id) => { const [img, nome, nota] = ITENS[id]; return h('li', { key: id }, h(Img, { nome: img }), h('b', null, nome), h('span', null, nota)); })),
    itens.length === 0 ? h('p', { className: 'menu-dica' }, 'Os prêmios que não são guizos também ficam aqui.') : null,
    movimentos.length === 0 ? null : h('details', { className: 'mo-extrato', open: aberto || undefined }, h('summary', null, 'De onde vieram os guizos'),
      h('ul', { className: 'jornada-linhas' }, movimentos.map(([nome, quando, n], i) => h('li', { key: i }, h('span', null, h('b', null, nome), h('small', null, quando)), h(Guizos, { n }))))));

const Patentes = ({ level }) => { const mine = rankOf(level); return h(MenuPanel, { title: t.RANKS_TITLE, order: 2 }, el('ul', 'jornada-patentes', ...RANKS.map((rank) => h('li', { key: rank.id, 'data-estado': rank === mine ? 'atual' : rank.from <= level ? 'feita' : 'falta' }, h(LevelFrame, { level: rank.from, size: 'sample' }), h('b', null, rank.name), h('span', null, rank === mine ? t.MY_RANK_LABEL : t.levelText(rank.from)))))); };
const PARTIDAS = [['Vitória', 'Hoje, 21h40', 100, 13], ['Derrota', 'Hoje, 21h12', 20, 2], ['Vitória com golpe especial', 'Hoje, 20h31', 150, 11], ['O adversário saiu', 'Ontem, 22h05 · Partida incompleta não vale XP', 0, 0], ['Vitória', 'Ontem, 21h50 · Limite do dia contra convidados', 40, 12], ['Você saiu', 'Ontem, 20h02', -50, 0], ['Vitória no treino', '25/12, 23h15 · Fácil', 10, 0]];
const Valor = ({ xp, coins }) => h('span', { className: 'gz-par' }, h('span', { className: 'jornada-valor', 'data-perda': xp < 0 ? '' : undefined, 'data-zero': xp === 0 ? '' : undefined }, `${t.signedText(xp)} XP`), coins ? h(Guizos, { n: coins }) : null);
const Partidas = ({ lista = PARTIDAS }) => h(MenuPanel, { title: t.LAST_GAMES_TITLE, order: 3 }, lista.length === 0 ? h('p', null, t.NO_GAMES_TEXT) : el('ul', 'jornada-linhas', ...lista.map(([nome, nota, xp, coins], i) => h('li', { key: i }, h('span', null, h('b', null, nome), h('small', null, nota)), h(Valor, { xp, coins })))));
const Vale = () => h(MenuPanel, { title: t.WORTH_TITLE, order: 4 }, el('ul', 'jornada-linhas', ...t.worthRows({ win: 100, special: 150, final: 300, loss: 20 }).map(([nome, xp], i) => h('li', { key: nome }, h('span', null, nome), h(Valor, { xp, coins: i === 3 ? 2 : 10 })))),
  h('p', { className: 'menu-dica' }, 'Na vitória, mais 1 guizo a cada 100 de vida que sobrar. O treino não dá guizos, mas o nível que ele dá, sim.'), h('p', { className: 'menu-dica' }, t.WORTH_TEXT), h('p', { className: 'menu-dica' }, t.TRAINING_WORTH_TEXT));

const jornada = ({ xp = 2820, saldo = 467, viradas = 9, aberta = true, falha, itens = ['ovo'], movimentos, partidas, aberto, semCarteira = false, rola }) =>
  h(MenuScreen, null, h(Topo, { saldo: semCarteira ? null : saldo }),
    semCarteira ? h(MenuPanel, { title: 'Carta do dia' }, h('p', null, 'Não deu para buscar os seus guizos agora. O que você ganhou está guardado.'), h(StampButton, { tone: 'gold' }, t.TRY_AGAIN_LABEL)) : h(Carta, { viradas, aberta, falha }),
    h(Nivel, { xp }), semCarteira ? null : h('div', { 'data-rola': rola === 'mochila' ? '' : undefined }, h(Mochila, { saldo, itens, movimentos, aberto })),
    h(Patentes, { level: nivel(xp).level }), h('div', { 'data-rola': rola === 'partidas' ? '' : undefined }, h(Partidas, { lista: partidas })), h(Vale));

// ----- Início -----
const inicio = ({ carta, level = 9 }) => {
  const item = (to, kind, name, line, index) => h(MenuItem, { key: to, to, kind, name, line, index });
  const html = renderToStaticMarkup(item('/jornada', 'journey', t.JOURNEY_LABEL, carta ? 'A carta de hoje está pronta' : 'Nível, guizos e Carta do dia', 2));
  const selo = renderToStaticMarkup(h('span', { className: 'gz-ponto' }, h(Guizo, { size: 22 })));
  if (!html.includes('class="menu-mini-icone"')) throw new Error('a mini carta mudou: não achei onde pôr o ponto');
  return h(MenuScreen, { home: true }, h(ThemeToggle),
    h('div', { className: 'conta-canto', 'data-nivel': level }, h('button', { type: 'button', className: 'conta-insignia', 'aria-label': t.accountLevelLabel(level) }, h(LevelFrame, { level, size: 'corner', plate: true }, 'B'))),
    h(Emblem),
    h('nav', { className: 'menu-lista', 'aria-label': 'Menu', 'data-itens': 4 }, item('/jogar', 'online', copy.PLAY_ONLINE_LABEL, copy.PLAY_ONLINE_LINE, 0), item('/treinar', 'practice', copy.PRACTICE_LABEL, copy.PRACTICE_LINE, 1),
      h('div', { style: { display: 'contents' }, dangerouslySetInnerHTML: { __html: carta ? html.replace('<span class="menu-mini" aria-hidden="true">', (m) => m + selo) : html } }), item('/opcoes', 'options', copy.OPTIONS_LABEL, copy.OPTIONS_LINE, 3)),
    h('div', { className: 'conta-bloco' }, h('a', { href: '/privacidade', className: 'conta-privacidade' }, copy.PRIVACY_LABEL)));
};

// ----- Fim da partida -----
const NOMES = { self: 'Bia', opponent: 'Caio' };
/** Os apelidos no limite, de 20 caracteres. */
const LONGOS = { self: 'Maria Aparecida Lima', opponent: 'Bartolomeu Cavalcant' };
const HISTORIA = { turn: { title: 'A virada', text: 'Na rodada 7, você passou à frente com 212 a 180.' }, biggest: { value: 148, text: 'seu, na rodada 9' }, damage: [512, 420] };
const PERDA = { ...HISTORIA, turn: { title: 'A virada', text: 'Na rodada 7, Caio passou à frente com 212 a 180.' }, damage: [420, 512] };
/** O bloco do XP de hoje (`XpResult`) com os guizos da partida e, à parte, os do nível. */
function Ganho({ antes, ganho, guizos = 0, nota }) {
  const de = nivel(antes), { level, have, need } = nivel(antes + ganho), subiu = level > de.level;
  const conta = h('span', null, `${br(have)} de ${br(need)}`);
  const premio = subiu ? Array.from({ length: level - de.level }, (_, i) => premioDe(de.level + 1 + i)).reduce((a, b) => ({ coins: a.coins + b.coins, egg: a.egg || b.egg })) : null;
  const from = level === de.level ? de.have : 0;
  return h('div', { role: 'status', 'data-xp-fim': '', className: 'xp-fim', 'data-estado': subiu ? 'subiu' : 'linha' },
    subiu
      ? h(Fragment, null, h(LevelFrame, { level, size: 'medium', plate: true }, 'B'),
          el('div', 'xp-nivel', el('p', 'xp-subiu textura', rankOf(level) === rankOf(de.level) ? `${t.levelText(level)}!` : `Você virou ${rankOf(level).name}!`), h(LevelBar, { have, need, from }),
            h('p', null, h('span', { className: 'gz-dupla' }, el('b', 'xp-mais', t.xpText(ganho)), guizos ? h(Guizos, { n: guizos }) : null), conta),
            h('p', { className: 'gz-nivel' }, h('span', null, 'Pelo nível: ', h(Guizos, { n: premio.coins }), premio.egg ? h(Fragment, null, ' e um ovo ', h(Img, { nome: 'ovo' })) : null))))
      : h(Fragment, null, h('div', { className: 'gz-coluna' }, h('p', { className: 'xp-ganho', 'data-perda': ganho < 0 ? '' : undefined, 'data-zero': ganho === 0 ? '' : undefined }, t.xpText(ganho)), guizos ? h('p', { className: 'gz-fim' }, h(Guizos, { n: guizos }), h('span', { 'aria-hidden': true }, ' guizos')) : null),
          el('div', 'xp-nivel', h('p', null, h('b', null, t.levelText(level)), conta), h(LevelBar, { have, need, from: ganho === 0 ? undefined : from })), nota ? el('p', 'xp-nota', nota) : null));
}
const fim = ({ cause = 'NORMAL', venceu = true, historia = HISTORIA, revanche = false, nomes = NOMES, treino = false, guardar, ...xp }) => {
  const result = { kind: 'WIN', winner: venceu ? 'p1' : 'p2', reason: 'HP' };
  return h('main', { className: 'px-partida' }, h('div', { className: 'px-mesa', 'aria-hidden': true }, h('i'), h('i')),
    h(AnimContext, { value: { ...IDLE_ANIM, reduced: true } }, h(EndPanel, {
      outcome: { result, cause, durationMs: 9 * 60000 + 24000 }, score: { p1: 2, p2: 1 }, me: 'p1', names: treino ? { self: 'Bia', opponent: 'Bot fácil' } : nomes, mineWants: false, theirsWants: revanche, away: false, disabled: false,
      onRematch() {}, onNewRoom() {}, newRoomLabel: treino ? copy.BACK_HOME_LABEL : undefined, onHome: treino ? undefined : () => {}, onReview() {}, saveNote: guardar, story: historia, xp: h(Ganho, xp) })));
};

const Desenhos = () => h(MenuScreen, null, h('div', { className: 'de-tudo' },
  h('figure', null, h('div', { className: 'de-linha' }, h(Img, { nome: 'guizo', className: 'de-g' }), h(Img, { nome: 'guizo', className: 'de-m' }), h(Guizo, { size: 24 }), h(Guizo, { size: 18 })), h('figcaption', null, h('b', null, 'O guizo'), ' A moeda. É o mesmo que pende da insígnia do Coringa, com os losangos dele no friso.')),
  h('figure', null, h('div', { className: 'de-linha de-versos' }, h('ol', { className: 'cd-fila' }, h(Vaga, { i: 0, coins: 5, estado: 'fechada' }))), h('figcaption', null, h('b', null, 'O verso da Carta do dia'), ' Vermelho e ouro, diferente do verso de todos os decks. O prêmio fica à vista no medalhão.')),
  h('figure', null, h('div', { className: 'de-linha' }, h('span', { className: 'de-moldura' }, h(Img, { nome: 'moldura-almanaque' }), h('span', null, 'B'))), h('figcaption', null, h('b', null, 'A Moldura do Almanaque'), ' Um sol de 28 raios, um por carta, com a lua crescendo e minguando no aro. A foto entra no meio.')),
  h('figure', null, h('div', { className: 'de-linha' }, h(Img, { nome: 'ovo', className: 'de-g' })), h('figcaption', null, h('b', null, 'O ovo surpresa'), ' Igual para todos: nada nele diz que pet vem.'))));

const CENAS = {
  'Carta do dia': {
    'Pronta para virar': jornada({}), 'Já virada hoje': jornada({ viradas: 10, aberta: false, saldo: 472 }), 'Primeira vez': jornada({ xp: 0, saldo: 0, viradas: 0, itens: [], movimentos: [], partidas: [] }),
    'A 7ª carta': jornada({ viradas: 13, saldo: 498 }), 'A 28ª, com a moldura': jornada({ viradas: 27, saldo: 912, xp: 4350 }), 'Depois da 28ª': jornada({ viradas: 28, saldo: 942, xp: 4350, itens: ['ovo', 'moldura'] }),
    'Sem conexão ao virar': jornada({ falha: true }), 'O banco não respondeu': jornada({ semCarteira: true }),
  },
  Jornada: {
    'Mochila com o ovo': jornada({ viradas: 10, aberta: false, saldo: 472, rola: 'mochila' }), 'Mochila com ovo e moldura': jornada({ viradas: 28, aberta: false, saldo: 942, xp: 4350, itens: ['ovo', 'moldura'], rola: 'mochila' }), 'Mochila sem prêmios': jornada({ xp: 420, saldo: 71, viradas: 2, aberta: false, itens: [], rola: 'mochila' }),
    'De onde vieram': jornada({ viradas: 10, aberta: false, saldo: 472, aberto: true, rola: 'mochila' }), 'Partidas e quanto vale': jornada({ viradas: 10, aberta: false, saldo: 472, rola: 'partidas' }), 'O próximo dá o ovo': jornada({ xp: 700, saldo: 118, viradas: 3, aberta: false, itens: [] }),
  },
  'Fim da partida': {
    'Vitória': fim({ antes: 2720, ganho: 100, guizos: 13 }), 'Derrota': fim({ antes: 2720, ganho: 20, guizos: 2, venceu: false, historia: PERDA }), 'Subiu de nível': fim({ antes: 2530, ganho: 100, guizos: 12 }), 'Nova patente e o ovo': fim({ antes: 930, ganho: 100, guizos: 11 }),
    'Dois níveis de uma vez': fim({ antes: 80, ganho: 300, guizos: 12 }), 'Limite: convidados': fim({ antes: 2720, ganho: 40, guizos: 12, nota: 'Você chegou ao limite de hoje contra convidados' }), 'Limite: mesma pessoa': fim({ antes: 2720, ganho: 0, nota: 'Limite de hoje com Caio: esta não vale XP nem guizos' }),
    'O adversário saiu': fim({ antes: 2720, ganho: 0, cause: 'CONCEDE', historia: null, nota: 'Partida incompleta não vale XP nem guizos' }), 'Treino que sobe de nível': fim({ antes: 2595, ganho: 10, treino: true }), 'Painel cheio': fim({ antes: 930, ganho: 100, guizos: 13, nomes: LONGOS, revanche: true, guardar: 'Não deu para guardar esta partida.', historia: HISTORIA }),
  },
  Início: { 'Com carta para virar': inicio({ carta: true }), 'Sem carta hoje': inicio({ carta: false }) },
  Desenhos: { 'Os quatro': h(Desenhos) },
};
// O React manda pré-carregar cada imagem, e aqui os endereços só valem dentro da tela.
const telas = Object.fromEntries(Object.entries(CENAS).map(([tela, momentos]) => [tela, Object.fromEntries(Object.entries(momentos).map(([nome, no]) => [nome, renderToStaticMarkup(no).replace(/<link rel="preload"[^>]*>/g, '')]))]));
await vite.close();

// ----- O CSS do build, com as fontes dentro, e cada imagem uma vez só -----
const dist = join(web, 'dist'), assets = join(dist, 'assets');
const folhas = readdirSync(assets).filter((name) => /^(index|parts|NameStamp|LevelFrame|Journey|PlayTable)-.*\.css$/.test(name)).sort((a, b) => Number(b.startsWith('index')) - Number(a.startsWith('index')));
const css = folhas.map((name) => readFileSync(join(assets, name), 'utf8')).join('\n')
  .replace(/url\((\/assets\/[^)]+\.woff2)\)/g, (all, url) => (/latin-(?:ext|\d|wdth|standard|full)/.test(url) && !/latin-ext/.test(url) ? `url(data:font/woff2;base64,${readFileSync(join(dist, url)).toString('base64')})` : 'url(data:,)'));
for (const classe of ['.jornada-topo', '.xp-fim', '.nivel-retrato', '.menu-painel', '.conta-canto']) if (!css.includes(classe)) throw new Error(`o CSS do build não trouxe ${classe}`);
const imagens = Object.fromEntries(readdirSync(join(web, 'src/assets/patentes')).map((name) => [name.replace('.webp', ''), `data:image/webp;base64,${readFileSync(join(web, 'src/assets/patentes', name)).toString('base64')}`]));
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const nome of ['guizo', 'ovo', 'moldura-almanaque']) {
  imagens[nome] = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 384;
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, 384, 384);
    return canvas.toDataURL('image/webp', 0.85);
  }, `data:image/png;base64,${readFileSync(join(web, 'art/_render/guizos', `${nome}.png`)).toString('base64')}`);
}
await browser.close();
const json = (value) => JSON.stringify(value).replaceAll('</', '<\\/');
const tela = readFileSync(join(here, 'tela.html'), 'utf8').replace('/*__CSS__*/', () => css + '\n' + readFileSync(join(here, 'novo.css'), 'utf8')).replace('__IMAGENS__', () => json(imagens));
const out = readFileSync(join(here, 'fonte.html'), 'utf8').replace('__TELA__', () => json(tela)).replace('__CENAS__', () => json(telas));
writeFileSync(join(here, 'prototipo.html'), out);
console.log(`prototipo.html: ${Math.round(out.length / 1024)} KB, ${Object.values(telas).reduce((n, m) => n + Object.keys(m).length, 0)} momentos (${folhas.join(', ')})`);
