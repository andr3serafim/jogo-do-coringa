// Monta o `prototipo.html`, que abre sozinho: as telas de verdade (os componentes e o CSS do jogo) com as peças novas da E5 da progressão.
// Uso, na raiz do repositório:
//   node docs/superpowers/specs/2026-12-30-loja-direcoes/molduras.ts && pnpm --filter @coringa/web build && node docs/superpowers/specs/2026-12-30-loja-direcoes/montar.mjs
// `WEB` aponta outro `packages/web`, com as dependências e o build.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { COLECIONADOR, GANHOS, MOLDURAS, TITULOS, RESERVAS } from './vitrine.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const web = process.env.WEB ?? join(here, '../../../../packages/web');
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
const { BackHome, BackLink, MenuPanel, MenuTitle, StampButton, StampLink } = await load('/src/ui/menu/parts.tsx');
const { LevelFrame } = await load('/src/ui/level/LevelFrame.tsx');
const { LevelBar } = await load('/src/ui/level/LevelBar.tsx');
const { DailyCard } = await load('/src/ui/coins/DailyCard.tsx');
const { Coin, Coins } = await load('/src/ui/coins/Coin.tsx');
const { Modal } = await load('/src/ui/table/Modal.tsx');
const { NameStamp } = await load('/src/ui/versus/NameStamp.tsx');
const { LookChoice } = await load('/src/ui/LookChoice.tsx');
const { Opening } = await load('/src/ui/opening/Opening.tsx');
const { Home } = await load('/src/ui/screens/Home.tsx');
const { AccountContext } = await load('/src/ui/account-context.ts');
const { Coringa } = await load('/src/ui/cards/Coringa.tsx');
const { rankOf, RANKS } = await load('/src/model/ranks.ts');
const { openingLookText } = await load('/src/model/opening.ts');
const { loadPack } = await load('/src/looks/load.ts');
const t = await load('/src/model/progress-copy.ts');
const w = await load('/src/model/wallet-copy.ts');
await Promise.all(['humano', 'real'].map(loadPack));

const el = (tag, className, ...children) => h(tag, { className }, ...children);
const br = (n) => n.toLocaleString('pt-BR');
const Img = ({ nome, className }) => h('img', { src: `img:${nome}`, alt: '', draggable: false, className });
const NIVEL = 11;
const HUMANO = { deck: 'humano', race: 'real' }, CORDEL = { deck: 'cordel', race: 'bufao' };
const ITENS = [...MOLDURAS.map((i) => ({ ...i, tipo: 'moldura' })), ...TITULOS.map((i) => ({ ...i, tipo: 'titulo' }))];
const de = (id) => ITENS.find((i) => i.id === id) ?? RESERVAS.find((i) => i.id === id) ?? { id, ...GANHOS[id] };
/** "a Moldura do Eclipse", "o título “Cara de Pau”". */
const artigo = (i) => (i.tipo === 'moldura' ? `a ${i.nome}` : `o título “${i.nome}”`);
const Certo = () => h('svg', { viewBox: '0 0 24 24', 'aria-hidden': true }, h('path', { d: 'M4 13l5 5L20 6', fill: 'none', stroke: 'currentColor', strokeWidth: 4 }));

/** O `LevelFrame` de hoje, com a moldura escolhida no lugar da insígnia da patente. */
function Retrato({ moldura, nivel = NIVEL, size, plate = false, children = 'B' }) {
  return h('span', { className: 'nivel-retrato', 'data-tamanho': size, 'aria-hidden': true }, h('img', { className: 'nivel-moldura', src: `img:${moldura ?? rankOf(nivel).id}`, alt: '', draggable: false }),
    el('span', 'nivel-foto', children), plate ? el('span', 'nivel-placa', nivel) : null);
}
/** Quem é a pessoa, como na abertura: a medalha, o título, a patente e o deck. */
const Quem = ({ moldura, titulo, nivel = NIVEL, look = HUMANO, className = 'lj-quem' }) => h('div', { className }, h(Retrato, { moldura, nivel, size: 'medal' }, nivel),
  h('p', null, h('span', { className: 'lj-titulo peleja-titulo', hidden: !titulo }, titulo ? de(titulo).nome : ''), h('b', null, t.rankLevelText(nivel)), h('small', null, openingLookText(look))));
const Saldo = ({ n }) => h('p', { className: 'gz-saldo' }, h(Img, { nome: 'guizo' }), h('b', null, typeof n === 'number' ? br(n) : n), h('span', { className: 'sr-only' }, ' guizos'));
const Alto = ({ saldo, volta = 'Jornada' }) => el('div', 'gz-alto', volta === 'Jornada' ? h(BackLink, { to: '/jornada' }, volta) : h(BackHome), saldo === undefined ? null : h(Saldo, { n: saldo }));

// ----- A loja -----
// As páginas da loja e da coleção são moldes: a casca (`tela.html`) as preenche com a conta (o saldo, o que é da pessoa e o que ela usa), e comprar,
// usar e trocar funcionam. `§saldo§` e companhia são os números; `data-pe` e `data-item`, os lugares.
const ESTADOS_DO_PE = {
  preco: (item) => h(StampButton, { size: 'small', tone: 'gold', className: 'lj-preco', 'data-acao': `abrir:${item.id}`, 'aria-label': `Comprar ${artigo(item)} por ${br(item.preco)} guizos` }, br(item.preco), h(Coin, { size: 21 })),
  caro: (item) => h(Fragment, null, h(StampButton, { size: 'small', className: 'lj-preco', 'data-acao': `abrir:${item.id}`, 'aria-label': `Comprar ${artigo(item)} por ${br(item.preco)} guizos` }, br(item.preco), h(Coin, { size: 21 })), el('span', 'lj-falta', 'Faltam §falta§')),
  seu: (item) => h(Fragment, null, el('span', 'lj-sua', h(Certo), item.tipo === 'titulo' ? 'É seu' : 'É sua'), h(StampButton, { size: 'small', 'data-acao': `usar:${item.id}`, 'aria-label': `Usar ${artigo(item)}` }, 'Usar')),
  uso: () => el('span', 'lj-uso', 'Em uso'),
};
const Pe = ({ item }) => h('div', { className: 'lj-pe', 'data-pe': item.id });
const Item = ({ item }) => h('li', { className: 'lj-item', 'data-tipo': item.tipo }, item.tipo === 'moldura' ? h(Retrato, { moldura: item.id, size: 'large' }) : null,
  el('div', 'lj-texto', item.tipo === 'moldura' ? h('b', null, item.nome) : el('b', 'lj-titulo', item.nome), el('p', 'lj-frase', item.frase), item.tipo === 'moldura' ? h(Pe, { item }) : null), item.tipo === 'titulo' ? h(Pe, { item }) : null);
const TopoLoja = ({ saldo, volta }) => h(Fragment, null, h(Alto, { saldo, volta }), h(MenuTitle, { card: 'journey', line: 'Molduras e títulos, por guizos' }, 'Loja'));
const loja = h(MenuScreen, null, h('div', { className: 'lj-tela' }, h(TopoLoja, { saldo: '§saldo§' }),
  h(MenuPanel, { title: 'Molduras', order: 0 }, el('ul', 'lj-lista', ...ITENS.filter((i) => i.tipo === 'moldura').map((item) => h(Item, { key: item.id, item })))),
  h(MenuPanel, { title: 'Títulos', order: 1 }, el('ul', 'lj-lista', ...ITENS.filter((i) => i.tipo === 'titulo').map((item) => h(Item, { key: item.id, item })))),
  el('p', 'menu-texto', '§resumo§'), h(StampLink, { to: '/colecao' }, 'Ver a coleção')));

// ----- A compra -----
/** Como fica na abertura: a moldura, no retrato grande; o título, na linha de quem é. */
const Palco = ({ item, chega = false }) => el('div', `lj-palco ${chega ? 'lj-chega' : ''}`, item.tipo === 'moldura' ? h(Retrato, { moldura: item.id, size: 'large', plate: true }) : h(Quem, { titulo: item.id }));
const Preco = ({ n }) => h('dd', null, typeof n === 'number' ? br(n) : n, h(Coin, { size: 18 }), h('span', { className: 'sr-only' }, ' guizos'));
const Linha = ({ nome, n, antes, falta }) => h('div', { 'data-falta': falta ? '' : undefined }, h('dt', null, nome), antes === undefined ? h(Preco, { n }) : h('dd', null, h('s', null, h('span', { className: 'sr-only' }, 'antes '), br(antes)), br(n), h(Coin, { size: 18 }), h('span', { className: 'sr-only' }, ' guizos')));
const Caixa = ({ titulo, children }) => h(Modal, { open: true, onClose() {}, labelledBy: 'lj-tit', className: 'lj-dialogo' }, h('h2', { id: 'lj-tit', className: 'lj-dialogo-tit' }, titulo), children);
const nomeDe = (item) => (item.tipo === 'moldura' ? item.nome : `Título “${item.nome}”`);
const Voltar = ({ children = 'Voltar', ...resto }) => h(StampButton, { 'data-acao': 'fechar', ...resto }, children);

function Confirmar({ item, preco = item.preco, momento = 'pronto', falta = false }) {
  const aviso = { mudou: 'O preço mudou. Nada foi cobrado: veja o novo e decida.', 'sem-resposta': 'Não deu para saber se a compra entrou. Tente de novo: ela nunca é cobrada duas vezes.' }[momento];
  return h(Caixa, { titulo: nomeDe(item) }, h(Palco, { item }), aviso ? h('p', { role: 'alert', className: 'lj-aviso' }, aviso) : el('p', 'lj-frase', item.frase),
    el('dl', 'lj-conta', h(Linha, { nome: 'Preço', n: preco, antes: momento === 'mudou' ? item.preco : undefined }), h(Linha, { nome: 'Você tem', n: '§saldo§' }), falta ? h(Linha, { nome: 'Faltam', n: '§falta§', falta: true }) : h(Linha, { nome: 'Fica com', n: '§resto§' })),
    falta ? el('p', 'menu-dica', 'Uma vitória online dá uns 13 guizos. A Carta do dia, os níveis e as conquistas também dão.') : el('p', 'menu-dica', `É ${item.tipo === 'moldura' ? 'sua' : 'seu'} para sempre. Compra não tem devolução.`),
    el('div', 'lj-botoes', falta ? null : h(StampButton, { tone: 'gold', disabled: momento === 'comprando', 'data-acao': `pagar:${item.id}:${preco}` }, momento === 'comprando' ? 'Comprando…' : momento === 'sem-resposta' ? 'Tentar de novo' : h(Fragment, null, `Comprar por ${br(preco)}`, h(Coin, { size: 20 }))), h(Voltar, { disabled: momento === 'comprando' })));
}
const Medalha = ({ cor, figura, apagada = false }) => h('span', { className: 'cq-medalha', 'data-apagada': apagada ? '' : undefined, 'aria-hidden': true }, h(Img, { nome: cor }), figura ? h(Img, { nome: figura }) : null);
/** `grau`: a medalha do Colecionador que a compra deu. */
const Comprada = ({ item, grau }) => h(Caixa, { titulo: item.tipo === 'moldura' ? 'É sua!' : 'É seu!' }, h(Palco, { item, chega: true }), h('p', { role: 'status', className: 'text-center' }, `${artigo(item).replace(/^./, (c) => c.toUpperCase())} já está na sua coleção.`),
  grau ? el('div', 'cq-aviso', h(Medalha, { cor: grau.medal, figura: 'colecionador' }), h('div', { className: 'min-w-0' }, el('p', 'cq-aviso-nome', h('b', null, COLECIONADOR.nome), h(Coins, { amount: grau.coins })), el('p', 'cq-aviso-nota', h('span', null, `Nova medalha de ${grau.medal}`)))) : null,
  el('div', 'lj-botoes', h(StampButton, { tone: 'gold', 'data-acao': `vestir:${item.id}` }, 'Usar agora'), h(Voltar, null, 'Voltar à loja')));

// ----- A coleção -----
const NOTA = (id) => GANHOS[id]?.de ?? (GANHOS[id] ? 'De conquista' : 'Da loja');
const Opcao = ({ id = '', nome = de(id).curto, nota = NOTA(id) }) => h('label', { className: 'co-opcao', 'data-item': id, 'data-nota': nota }, h('input', { type: 'radio', name: 'moldura', className: 'sr-only' }), h(Retrato, { moldura: id || undefined, size: 'sample' }), h('b', null, nome), h('span', null, nota));
const Texto = ({ id = '', nota = NOTA(id) }) => h('label', { className: 'co-titulo', 'data-item': id, 'data-nota': nota, 'data-titulo': id ? de(id).nome : '' }, h('input', { type: 'radio', name: 'titulo', className: 'sr-only' }), id ? el('b', 'lj-titulo', de(id).nome) : h('b', null, 'Sem título'), h('span', null, nota));
const TODOS = [...ITENS.map((i) => i.id), ...Object.keys(GANHOS)];
const colecao = ({ rola, aviso } = {}) => h(MenuScreen, null, h('div', { className: 'lj-tela' }, h(Alto, {}), h(MenuTitle, { card: 'journey', line: 'O que você usa' }, 'Coleção'),
  aviso ? h('p', { role: 'alert', className: 'lj-aviso' }, aviso) : null,
  h('section', { 'aria-label': 'Como você aparece na abertura', className: 'lj-palco co-palco' }, h(NameStamp, { nickname: 'Bia', side: 'me', maxPx: 44 }), h(Quem, { titulo: undefined })),
  h(MenuPanel, { title: 'Moldura', order: 1 }, h('div', { role: 'radiogroup', 'aria-label': 'Moldura', className: 'co-molduras' }, h(Opcao, { nome: 'Insígnia', nota: 'Da sua patente' }), TODOS.filter((id) => id.startsWith('moldura')).map((id) => h(Opcao, { key: id, id })))),
  h(MenuPanel, { title: 'Título', order: 2 }, h('div', { role: 'radiogroup', 'aria-label': 'Título', className: 'co-titulos' }, h(Texto, { nota: 'Só a patente' }), TODOS.filter((id) => id.startsWith('titulo')).map((id) => h(Texto, { key: id, id })))),
  h('div', { 'data-rola': rola === 'deck' ? '' : undefined }, h(MenuPanel, { title: 'Deck e Coringa', order: 3 }, h(LookChoice, { value: HUMANO, onChange() {}, skin: 'menu', note: 'O que você trocar aqui vale a partir da próxima sala.' }))),
  h(StampLink, { to: '/loja' }, 'Ir à loja')));
/** A conta de cada momento. `uso`: a moldura e o título, vazios quando valem a insígnia e só a patente. */
const NOVA = { saldo: 1287, meus: [], uso: ['', ''] }, POUCA = { ...NOVA, saldo: 240 };
const MEIA = { saldo: 1287, meus: ['moldura-rosas', 'moldura-almanaque', 'titulo-cara-de-pau', 'titulo-carta-na-manga', 'titulo-cem-risos'], uso: ['moldura-rosas', 'titulo-carta-na-manga'] };
const CHEIA = { saldo: 37, meus: TODOS, uso: ['moldura-eclipse', 'titulo-lenda-de-cordel'] };
const DUAS = { ...NOVA, meus: ['titulo-cara-de-pau', 'titulo-carta-na-manga'] };
const borboleta = de('moldura-borboleta'), manga = de('titulo-carta-na-manga');
const viva = (pagina, conta, resto = {}) => ({ pagina, conta, ...resto });

// ----- A Jornada -----
const Portas = () => h('nav', { 'aria-label': 'Loja e coleção', className: 'lj-portas' },
  h('a', { href: '/loja', className: 'carimbo carimbo-papel lj-porta' }, h(Img, { nome: 'moldura-eclipse' }), h('b', null, 'Loja'), h('span', null, 'Molduras e títulos')),
  h('a', { href: '/colecao', className: 'carimbo carimbo-papel lj-porta' }, h(Img, { nome: 'titulo' }), h('b', null, 'Coleção'), h('span', null, 'O que você usa')));
const Nivel = ({ moldura, titulo }) => h('section', { 'aria-label': t.MY_LEVEL_TITLE, className: 'menu-painel' },
  el('div', 'jornada-topo', h(Retrato, { moldura, size: 'large', plate: true }), el('div', 'min-w-0', el('p', 'jornada-patente textura', rankOf(NIVEL).name), el('p', 'jornada-nivel', t.levelText(NIVEL)), titulo ? h('p', { className: 'lj-titulo' }, de(titulo).nome) : null)),
  h('div', null, h(LevelBar, { have: 200, need: 600 }), el('p', 'jornada-conta', h('span', null, h('b', null, '200'), ' de 600 XP'), h('span', null, '3.200 no total'))),
  el('p', 'gz-proximo', h('span', null, w.nextLevelText(12)), el('span', 'gz-premio', h(Coins, { amount: 120 }))));
const Mochila = ({ saldo, itens, movimentos }) => h(MenuPanel, { title: w.BAG_TITLE, order: 2 },
  h('ul', { className: 'mo-itens' }, h('li', { className: 'mo-guizos' }, h(Img, { nome: 'guizo' }), h('b', null, br(saldo)), h('span', null, 'guizos')), itens.map(([imagem, nome, nota]) => h('li', { key: nome }, h(Img, { nome: imagem }), h('b', null, nome), h('span', null, nota)))),
  h('details', { className: 'mo-extrato', open: true }, h('summary', null, 'Por onde andaram os guizos'), h('ul', { className: 'jornada-linhas' }, movimentos.map(([nome, quando, n], i) => h('li', { key: i }, h('span', null, h('b', null, nome), h('small', null, quando)), h(Coins, { amount: n }))))));
const Patentes = () => { const mine = rankOf(NIVEL); return h(MenuPanel, { title: t.RANKS_TITLE, order: 3 }, el('ul', 'jornada-patentes', ...RANKS.map((rank) => h('li', { key: rank.id, 'data-estado': rank === mine ? 'atual' : rank.from <= NIVEL ? 'feita' : 'falta' }, h(LevelFrame, { level: rank.from, size: 'sample' }), h('b', null, rank.name), h('span', null, rank === mine ? t.MY_RANK_LABEL : t.levelText(rank.from)))))); };
/** Os outros painéis da Jornada, como estão hoje: mostram o lugar das portas. */
const CARTA = { open: false, turned: 41, next: '2027-01-01T03:00:00Z', row: [5, 3, 5, 3, 10, 3, 30].map((coins) => ({ coins, items: {} })), bonus: { every: 28, in: 15, prize: { coins: 0, items: { 'moldura-almanaque': 1 } } } };
const Conquistas = () => h(MenuPanel, { title: 'Conquistas', order: 1 }, h('ul', { className: 'cq-ultimas', 'data-quantas': 3 }, [['Muralha', 'bronze', 'muralha', 'Ontem'], ['Embalo', 'prata', 'embalo', '27/12'], ['Riso solto', 'ouro', 'riso-solto', '26/12']].map(([nome, cor, figura, quando]) => h('li', { key: nome }, h(Medalha, { cor, figura }), h('b', null, nome), h('span', null, quando)))),
  el('div', 'cq-conta', h(LevelBar, { have: 21, need: 54 }), h('span', null, h('b', null, 21), ' de 54')), h(StampLink, { to: '/conquistas', className: 'cq-abrir' }, 'Ver todas'));
const MOVIMENTOS = [['Compra: Moldura da Borboleta', 'Hoje, 21h52', -300], ['Vitória', 'Hoje, 21h40', 13], ['Carta do dia', 'Hoje, 19h02', 5], ['Compra: Título “Carta na Manga”', 'Ontem, 22h58', -150], ['Derrota', 'Ontem, 22h50', 2]];
const jornada = ({ moldura, titulo, rola }) => h(MenuScreen, null, h(Alto, { saldo: 987, volta: 'Início' }), h(MenuTitle, { card: 'journey', line: 'Nível, conquistas e Carta do dia' }, t.JOURNEY_LABEL), h(DailyCard, { card: CARTA, onTurn: async () => null, onTurned() {} }), h('div', { 'data-rola': rola === 'portas' ? '' : undefined }, h(Nivel, { moldura, titulo })), h(Portas), h(Conquistas),
  h('div', { 'data-rola': rola === 'mochila' ? '' : undefined }, h(Mochila, { saldo: 987, itens: [['ovo', 'Ovo surpresa', 'Por enquanto, fechado.'], ['moldura-borboleta', 'Moldura da Borboleta', 'Em uso.'], ['titulo', 'Título “Carta na Manga”', 'Em uso.'], ['titulo', 'Título “Cem Risos”', 'Na sua coleção.']], movimentos: MOVIMENTOS })), h(Patentes));

// ----- O Início -----
const conta = { id: 'x', nickname: 'Bia', photo: null, email: null };
const dono = { subscribe: () => () => {}, getSnapshot: () => conta, unsaved: () => false };
const casa = (moldura) => {
  const html = renderToStaticMarkup(h(AccountContext, { value: dono }, h(Home, { store: { getItem: () => null, setItem() {}, removeItem() {} }, covered: true })));
  const botao = /<button[^>]*class="conta-avatar"[^>]*>.*?<\/button>/s;
  if (!botao.test(html)) throw new Error('o Início mudou: não achei o avatar');
  // A confirmação de excluir a conta, fechada: a casca abriria todo diálogo que achasse.
  return html.replace(/<dialog[^>]*><\/dialog>/g, '').replace(botao, renderToStaticMarkup(h('button', { type: 'button', className: 'conta-insignia', 'aria-label': `Sua conta: nível ${NIVEL}, ${rankOf(NIVEL).name}`, 'data-vai': 'Jornada/As duas portas' }, h(Retrato, { moldura, size: 'corner', plate: true })))).replace('class="conta-canto"', `class="conta-canto" data-nivel="${NIVEL}"`);
};

// ----- A abertura: a de hoje, no quadro parado, com a moldura e o título de cada lado -----
function abertura({ eu, outro }) {
  const lado = ({ apelido, look, nivel }) => ({ nickname: apelido, look, level: nivel });
  const lados = [outro, eu].filter(({ nivel }) => nivel !== undefined);
  let i = 0;
  const html = renderToStaticMarkup(h(Opening, { me: lado(eu), opponent: lado(outro), reduced: true, onDone() {}, fanReady: async () => {} })).replaceAll(' data-sem-arte=""', '')
    .replace(/<div class="peleja-deck peleja-nivel">.*?<\/p><\/div>/gs, () => renderToStaticMarkup(h(Quem, { ...lados[i++], className: 'peleja-deck peleja-nivel' })));
  if (i !== lados.length) throw new Error('a abertura mudou: não achei a linha do nível');
  return html;
}
const BIA = { apelido: 'Bia', look: HUMANO, nivel: NIVEL, moldura: 'moldura-borboleta', titulo: 'titulo-carta-na-manga' };
const CAIO = { apelido: 'Caio', look: CORDEL, nivel: 24, moldura: 'moldura-eclipse', titulo: 'titulo-lenda-de-cordel' };

// ----- A mesa -----
const Lado = ({ lado, nome, vida, retrato, dono: temEspada }) => h('div', { className: `placar-lado placar-lado--${lado}` }, h('span', { className: 'relative flex-none' }, retrato),
  h('div', { className: 'placar-info relative' }, h('h2', { className: 'w-full truncate font-madeira text-xs leading-tight uppercase tracking-[0.02em] pc:text-[17px]' }, nome, temEspada ? h('span', { className: 'font-texto text-[10px] font-normal normal-case pc:text-sm' }, ' (você)') : null),
    h('div', { className: 'placar-trilho' }, h('div', { className: 'placar-barra' }, h('div', { 'data-vida': '', style: { background: 'var(--color-ouro)', transform: `scaleX(${vida / 500})` } }))),
    h('p', { className: 'flex items-baseline gap-1 leading-none' }, h('span', { className: 'font-texto text-[13px] font-extrabold tabular-nums pc:text-xl' }, vida), h('span', { className: 'font-texto text-[10px] font-semibold tabular-nums text-papel/65 pc:text-sm' }, '/500'))));
const mesa = (moldura) => h('main', { className: 'px-partida' }, h('section', { className: 'placar madeira-escura filete-ouro-baixo relative flex-none text-papel' },
  h(Lado, { lado: 'voce', nome: 'Bia', vida: 380, dono: true, retrato: h('span', { className: 'placar-retrato', 'data-nivel': NIVEL, 'data-dono': '' }, h(Retrato, { moldura, size: 'table', plate: true })) }),
  h('div', { className: 'placar-placa flex flex-col items-center text-center' }, h('h2', { className: 'text-[9px] font-bold uppercase leading-[1.15] tracking-[0.16em] text-papel/70 pc:text-xs' }, 'Rodada', h('span', { className: 'block font-madeira text-[26px] leading-none tracking-normal text-papel pc:text-[34px]' }, 4))),
  h(Lado, { lado: 'oponente', nome: 'Caio', vida: 295, retrato: h('span', { className: 'placar-retrato bg-capa-oponente' }, h(Coringa, { className: 'size-[82%]' })) })), h('div', { className: 'px-mesa', 'aria-hidden': true }, h('i'), h('i')));

// ----- A conquista -----
function Linhas({ tem, quando }) {
  const { metas, nome, frase, faz } = COLECIONADOR, ganhas = metas.filter(({ goal }) => goal <= tem).length, feita = ganhas === metas.length, meta = metas[Math.min(ganhas, 2)];
  return h('li', { className: 'cq', 'data-estado': feita ? 'feita' : ganhas ? 'andando' : 'falta' }, h(Medalha, { cor: metas[Math.max(ganhas - 1, 0)].medal, figura: 'colecionador', apagada: ganhas === 0 }),
    el('div', 'cq-texto', el('p', 'cq-topo', h('b', null, nome), feita ? null : h(Coins, { amount: meta.coins })), el('p', 'cq-frase', frase), el('p', 'cq-faz', faz(meta.goal)),
      feita ? el('p', 'cq-quando', h(Certo), `Completa: ${quando}`) : el('div', 'cq-conta', h(LevelBar, { have: tem, need: meta.goal }), h('span', null, h('b', null, tem), ` de ${meta.goal}`)),
      h('ul', { className: 'cq-graus', 'aria-label': 'Medalhas' }, metas.map((grau, i) => h('li', { key: i, 'data-ganho': i < ganhas ? '' : undefined }, h(Medalha, { cor: `${grau.medal}-lisa`, apagada: i >= ganhas }), h('span', null, grau.goal))))));
}
const conquista = h(MenuScreen, null, h('div', { className: 'cq-tela' }, h(BackLink, { to: '/jornada' }, 'Jornada'), h(MenuTitle, { card: 'journey', line: 'Os quatro momentos dela' }, 'Colecionador'),
  h(MenuPanel, { title: 'Casa e coleção', order: 0 }, h('ul', { className: 'cq-lista' }, h(Linhas, { tem: 1 }), h(Linhas, { tem: 5 }), h(Linhas, { tem: 11 }), h(Linhas, { tem: 15, quando: '12/06, 21h40' })))));

// ----- Os desenhos -----
const grandes = h(MenuScreen, null, el('div', 'de-tudo', ...[...MOLDURAS, ...RESERVAS].map((m) => h('figure', { key: m.id }, h(Img, { nome: `${m.id}-g`, className: 'de-g' }), h('figcaption', null, h('b', null, m.nome), `${m.frase} ${m.preco ? `${m.preco} guizos.` : 'Reserva.'}`)))));
const tamanhos = h(MenuScreen, null, el('div', 'de-tudo', ...[...[...MOLDURAS, ...RESERVAS].map((m) => m.id), undefined].map((id) => h('figure', { key: id ?? 'x' }, el('div', 'de-linha', h(Retrato, { moldura: id, size: 'large', plate: true }), h(Retrato, { moldura: id, size: 'corner', plate: true }), h(Retrato, { moldura: id, size: 'medal' }, NIVEL), h('span', { style: { display: 'contents' } }, h('span', { className: 'nivel-retrato', 'data-tamanho': 'table', style: { '--lado': '44px' } }, h('img', { className: 'nivel-moldura', src: `img:${id ?? rankOf(NIVEL).id}`, alt: '' }), el('span', 'nivel-foto', 'B'), el('span', 'nivel-placa', NIVEL)))),
  h('figcaption', null, h('b', null, id ? de(id).nome : 'A insígnia de Cavaleiro'), id ? null : 'A de hoje, que segue como padrão.')))));
const fitas = h(MenuScreen, null, el('div', 'de-tudo', ...TITULOS.map((i) => h('figure', { key: i.id }, h('b', { className: 'lj-titulo', style: { justifySelf: 'center', fontSize: 'clamp(17px, 5vw, 24px)', padding: '12px 30px 10px', whiteSpace: 'nowrap' } }, i.nome), h('figcaption', null, `${i.frase} ${i.preco} guizos.`)))));

const semResposta = (titulo, texto) => h(MenuPanel, { title: titulo }, h('p', null, texto), h(StampButton, { tone: 'gold' }, t.TRY_AGAIN_LABEL));
const CENAS = {
  Loja: {
    'Primeira visita': viva('loja', NOVA), 'Já tem algumas': viva('loja', MEIA), 'Com pouco guizo': viva('loja', POUCA), 'Tudo comprado': viva('loja', CHEIA),
    'Carregando': h(MenuScreen, null, h('div', { className: 'lj-tela' }, h(TopoLoja, {}), h('p', { role: 'status' }, 'Abrindo a loja…'))),
    'Sem conexão': h(MenuScreen, null, h('div', { className: 'lj-tela' }, h(TopoLoja, {}), semResposta(t.NO_ANSWER_TITLE, 'Não deu para abrir a loja agora. Os seus guizos estão guardados.'))),
    'Sem conta': h(MenuScreen, null, h('div', { className: 'lj-tela' }, h(TopoLoja, { volta: 'Início' }), h('p', null, 'A loja é de quem tem conta: é nela que ficam os guizos e o que você compra. Sem conta, todos os decks e Coringas de hoje continuam seus.'), h(StampButton, { tone: 'gold' }, 'Entrar com Google'))),
  },
  Compra: {
    'Moldura': viva('loja', NOVA, { caixa: h(Confirmar, { item: borboleta }), preco: 300 }), 'Título': viva('loja', NOVA, { caixa: h(Confirmar, { item: manga }), preco: 150 }),
    'Comprando': viva('loja', NOVA, { caixa: h(Confirmar, { item: borboleta, momento: 'comprando' }), preco: 300 }),
    'Comprada': viva('loja', { ...NOVA, saldo: 987, meus: [borboleta.id] }, { caixa: h(Comprada, { item: borboleta }) }),
    'Com a conquista': viva('loja', { ...DUAS, saldo: 1002, meus: [...DUAS.meus, borboleta.id] }, { caixa: h(Comprada, { item: borboleta, grau: COLECIONADOR.metas[0] }) }),
    'Faltam guizos': viva('loja', POUCA, { caixa: h(Confirmar, { item: de('moldura-eclipse'), falta: true }), preco: 400 }),
    'O preço mudou': viva('loja', NOVA, { caixa: h(Confirmar, { item: borboleta, preco: 350, momento: 'mudou' }), preco: 350 }),
    'Sem resposta': viva('loja', NOVA, { caixa: h(Confirmar, { item: borboleta, momento: 'sem-resposta' }), preco: 300 }),
  },
  Coleção: { 'Moldura e título': viva('colecao', MEIA), 'Conta nova': viva('colecao', NOVA), 'Com tudo': viva('colecao', CHEIA), 'Deck e Coringa': viva('colecaoNoDeck', MEIA), 'Não guardou': viva('colecaoComAviso', MEIA) },
  Jornada: { 'As duas portas': jornada({ moldura: 'moldura-borboleta', titulo: 'titulo-carta-na-manga', rola: 'portas' }), 'A mochila': jornada({ moldura: 'moldura-borboleta', titulo: 'titulo-carta-na-manga', rola: 'mochila' }), 'Com a insígnia': jornada({}) },
  Início: { 'Com a moldura': casa('moldura-borboleta'), 'Com a insígnia': casa() },
  Abertura: {
    'Os dois com tudo': abertura({ eu: BIA, outro: CAIO }), 'Só você': abertura({ eu: BIA, outro: { ...CAIO, moldura: undefined, titulo: undefined } }), 'Contra convidado': abertura({ eu: BIA, outro: { apelido: 'Caio', look: CORDEL } }),
    'Apelidos no limite': abertura({ eu: { ...BIA, apelido: 'Maria Aparecida Lima', titulo: 'titulo-lenda-de-cordel' }, outro: { ...CAIO, apelido: 'Bartolomeu Cavalcant' } }),
  },
  Mesa: { 'Com a moldura': mesa('moldura-borboleta'), 'Com o Eclipse': mesa('moldura-eclipse'), 'Com a insígnia': mesa() },
  Conquista: { Colecionador: conquista },
  Desenhos: { 'As cinco molduras': grandes, 'Nos tamanhos do jogo': tamanhos, 'Os três títulos': fitas },
};

// O React manda pré-carregar cada imagem, e aqui os endereços só valem dentro da tela. Cada imagem usada entra uma vez só.
const usadas = new Set();
const PASTAS = { patentes: 1, guizos: 1, conquistas: 1 };
const arruma = (no) => (typeof no === 'string' ? no : renderToStaticMarkup(no)).replace(/<link rel="preload"[^>]*>/g, '')
  .replace(/src="(\/src\/[^"?]+\.webp)[^"]*"/g, (_, url) => { const [, , , pasta, arquivo] = url.split('/'); return `src="img:${PASTAS[pasta] ? arquivo.replace('.webp', '') : url}"`; })
  .replace(/src="img:([^"]+)"/g, (all, nome) => { usadas.add(nome); return all; });
const MOLDES = {
  loja: arruma(loja), colecao: arruma(colecao()), colecaoNoDeck: arruma(colecao({ rola: 'deck' })), colecaoComAviso: arruma(colecao({ aviso: 'Não deu para guardar a troca agora. Você continua com a de antes.' })),
  itens: Object.fromEntries(ITENS.map((item) => [item.id, { preco: item.preco, pe: Object.fromEntries(Object.entries(ESTADOS_DO_PE).map(([nome, faz]) => [nome, arruma(faz(item))])),
    confirmar: arruma(h(Confirmar, { item })), falta: arruma(h(Confirmar, { item, falta: true })), comprada: arruma(h(Comprada, { item })), graus: Object.fromEntries(COLECIONADOR.metas.map((grau) => [grau.goal, { coins: grau.coins, html: arruma(h(Comprada, { item, grau })) }])) }])),
};
const telas = Object.fromEntries(Object.entries(CENAS).map(([nome, momentos]) => [nome, Object.fromEntries(Object.entries(momentos).map(([momento, no]) => [momento, no.pagina ? { ...no, caixa: no.caixa ? arruma(no.caixa) : undefined } : arruma(no)]))]));
await vite.close();
// O pano de fundo é o mesmo em toda tela de menu, e pesa: entra uma vez, e cada tela o cita.
const pano = MOLDES.loja.match(/<div[^>]*class="menu-fundo"[^>]*>.*?(?=<div class="menu-coluna">)/s)?.[0];
if (!pano) throw new Error('o fundo do menu mudou: não o achei');
for (const grupo of [...Object.values(telas), MOLDES]) for (const [nome, valor] of Object.entries(grupo)) if (typeof valor === 'string') grupo[nome] = valor.replace(pano, '%PANO%');

// ----- O CSS do build, com as fontes dentro -----
const dist = join(web, 'dist'), assets = join(dist, 'assets');
const folhas = readdirSync(assets).filter((name) => /^(index|parts|font|NameStamp|level|top-bar|Journey|journey|Medal|MedalNotice|Achievements|PlayTable|Opening)-.*\.css$/.test(name)).sort((a, b) => Number(b.startsWith('index')) - Number(a.startsWith('index')));
const css = folhas.map((name) => readFileSync(join(assets, name), 'utf8')).join('\n')
  .replace(/url\((\/assets\/[^)]+\.woff2)\)/g, (all, url) => (!/latin-ext|cyrillic|greek|vietnamese/.test(url) ? `url(data:font/woff2;base64,${readFileSync(join(dist, url)).toString('base64')})` : 'url(data:,)'));
for (const classe of ['.jornada-topo', '.nivel-retrato', '.menu-painel', '.mo-itens', '.gz-valor', '.gz-saldo', '.cq-graus', '.cq-aviso', '.peleja-nivel', '.nome-carimbo', '.pares', '.placar-lado', '.conta-insignia']) if (!css.includes(classe)) throw new Error(`o CSS do build não trouxe ${classe}`);

// ----- As imagens -----
const imagens = {}, daWeb = (nome) => (nome.startsWith('/') ? [nome.slice(1)] : Object.keys(PASTAS).map((pasta) => `src/assets/${pasta}/${nome}.webp`)).map((caminho) => join(web, caminho));
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage();
let peso = 0;
for (const nome of usadas) {
  let pronta;
  for (const caminho of daWeb(nome)) { try { pronta = readFileSync(caminho); break; } catch { /* a próxima pasta */ } }
  if (pronta) { imagens[nome] = `data:image/webp;base64,${pronta.toString('base64')}`; continue; }
  const lado = nome.endsWith('-g') ? 540 : nome === 'colecionador' ? 240 : 384;
  imagens[nome] = await page.evaluate(async ({ src, lado }) => {
    const img = new Image(); img.src = src; await img.decode();
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = lado;
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, lado, lado);
    return canvas.toDataURL('image/webp', 0.85);
  }, { src: `data:image/png;base64,${readFileSync(join(here, '_render', `${nome.replace(/-g$/, '')}.png`)).toString('base64')}`, lado });
  if (lado !== 540) peso += imagens[nome].length * 0.75;
}
await browser.close();
const json = (value) => JSON.stringify(value).replaceAll('</', '<\\/');
const pagina = readFileSync(join(here, 'tela.html'), 'utf8').replace('/*__CSS__*/', () => css + '\n' + readFileSync(join(here, 'novo.css'), 'utf8')).replace('__IMAGENS__', () => json(imagens)).replace('__PANO__', () => json(pano)).replace('__MOLDES__', () => json(MOLDES));
const out = readFileSync(join(here, 'fonte.html'), 'utf8').replace('__TELA__', () => json(pagina)).replace('__CENAS__', () => json(telas));
writeFileSync(join(here, 'prototipo.html'), out);
console.log(`prototipo.html: ${Math.round(out.length / 1024)} KB, ${Object.values(telas).reduce((n, m) => n + Object.keys(m).length, 0)} momentos; ${usadas.size} imagens; as novas somam ${Math.round(peso / 1024)} KB`);
