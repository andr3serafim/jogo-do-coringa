// Monta o `prototipo.html`, que abre sozinho: as telas de verdade (os componentes e o CSS do jogo) com as peças novas da progressão (E2, entrega 2).
// Uso, na raiz do repositório: pnpm --filter @coringa/web build && node docs/superpowers/specs/2026-12-26-progressao-telas-direcoes/montar.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { estilos, moldura, PATENTES } from './molduras.mjs';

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
const { BackHome, MenuField, MenuPanel, MenuTitle, StampButton } = await load('/src/ui/menu/parts.tsx');
const { EndPanel } = await load('/src/ui/table/EndPanel.tsx');
const { ConfirmDialog } = await load('/src/ui/table/ConfirmDialog.tsx');
const { Opening } = await load('/src/ui/opening/Opening.tsx');
const { SignInButton } = await load('/src/ui/menu/SignInButton.tsx');
const { ThemeToggle } = await load('/src/ui/menu/ThemeToggle.tsx');
const { AnimContext, IDLE_ANIM } = await load('/src/ui/anim/context.ts');
const { DEFAULT_LOOK } = await load('@coringa/protocol');
const copy = await load('/src/model/copy.ts');

const raw = (html, className, tag = 'div') => h(tag, { className, dangerouslySetInnerHTML: { __html: html } });
const br = (n) => n.toLocaleString('pt-BR');

// ----- A régua (spec §3.4) -----
const CURVA = [0, 100, 300, 600, 1000];
for (let nivel = 6; nivel <= 50; nivel++) CURVA.push(CURVA.at(-1) + (nivel <= 10 ? 400 : nivel <= 20 ? 600 : nivel <= 30 ? 900 : nivel <= 40 ? 1300 : 1900));
const comeca = (nivel) => (nivel <= 50 ? CURVA[nivel - 1] : 50000 + (nivel - 50) * 2000);
const nivelDe = (xp) => { let n = 1; while (comeca(n + 1) <= xp) n++; return n; };
const patenteDe = (nivel) => PATENTES.findLast((x) => x.de <= nivel);

// ----- As peças novas -----
/** O retrato na moldura da patente: a foto (aqui, a inicial) e a placa do nível. */
const retrato = (nivel, { miolo = 'B', placa = true, classe = '' } = {}) =>
  `<span class="px-retrato ${classe}" data-patente="${patenteDe(nivel).id}">${moldura(patenteDe(nivel).id)}<span class="px-foto">${miolo}</span>${placa ? `<span class="px-placa">${nivel}</span>` : ''}</span>`;
const barra = (xp) => { const n = nivelDe(xp), de = comeca(n), ate = comeca(n + 1); return { n, tem: xp - de, falta: ate - xp, precisa: ate - de, parte: ((xp - de) / (ate - de)) * 100 }; };
const faixa = (xp, antes = null) => {
  const { parte } = barra(xp);
  // Mudou de nível: a barra é a do nível novo, enchendo do começo ou esvaziando do fim.
  const de = antes === null ? parte : nivelDe(antes) === nivelDe(xp) ? barra(antes).parte : antes > xp ? 100 : 0;
  return `<span class="px-barra"><i style="width:${parte}%"></i>${antes === null ? '' : `<b style="left:${Math.min(de, parte)}%;width:${Math.abs(parte - de)}%"${de > parte ? ' data-perda' : ''}></b>`}</span>`;
};

const { suitPath } = await load('/src/ui/cards/Suit.tsx');
const CAMINHO = '<path d="M4 21h9a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h4"/><path d="M15 11V2.5l5.5 2.6L15 7.6"/>';
const indice = `<svg viewBox="0 0 24 24" class="menu-indice" fill="currentColor"><path d="${suitPath('paus')}"/></svg>`;
const cartaDePaus = `<span class="menu-mini" aria-hidden="true">${indice}${indice}<svg viewBox="0 0 24 24" class="menu-mini-icone" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${CAMINHO}</svg></span>`;

// ----- Início -----
const item = (to, kind, name, line, index) => h(MenuItem, { key: to, to, kind, name, line, index });
const jornadaItem = (i) => renderToStaticMarkup(item('/jornada', 'options', 'Jornada', 'Seu nível e suas patentes', i)).replace(/<span class="menu-mini"[\s\S]*?<\/svg><\/span>/, cartaDePaus);
const inicio = ({ conta, nivel = null, dialogo = null }) =>
  h(MenuScreen, { home: true },
    h(ThemeToggle),
    conta ? raw(nivel === null ? '<button type="button" class="conta-avatar" aria-label="Sua conta">B</button>' : `<button type="button" class="px-botao" aria-label="Sua conta: nível ${nivel}, ${patenteDe(nivel).nome}">${retrato(nivel)}</button>`, `conta-canto${nivel === null ? '' : ' px-canto'}`) : null,
    h(Emblem),
    h('nav', { className: 'menu-lista', 'aria-label': 'Menu', 'data-itens': conta ? 4 : 3 },
      item('/jogar', 'online', copy.PLAY_ONLINE_LABEL, copy.PLAY_ONLINE_LINE, 0),
      item('/treinar', 'practice', copy.PRACTICE_LABEL, copy.PRACTICE_LINE, 1),
      conta ? h('div', { style: { display: 'contents' }, dangerouslySetInnerHTML: { __html: jornadaItem(2) } }) : null,
      item('/opcoes', 'options', copy.OPTIONS_LABEL, copy.OPTIONS_LINE, 3)),
    h('div', { className: 'conta-bloco' }, conta ? null : h(SignInButton, { focusOnMount: false }), h('a', { href: '/privacidade', className: 'conta-privacidade' }, copy.PRIVACY_LABEL)),
    dialogo);
const aviso = (titulo, corpo) => raw(`<div class="flex flex-col gap-4"><h2 class="textura font-madeira text-2xl uppercase leading-tight">${titulo}</h2>${corpo}<div class="flex justify-end"><button type="button" class="min-h-11 border-2 border-tinta bg-ouro px-5 py-1.5 font-bold text-tinta">Entendi</button></div></div>`,
  'm-auto max-h-[85dvh] overflow-y-auto backdrop:bg-tinta/70 border-4 border-tinta bg-papel p-5 text-tinta w-[min(92vw,26rem)]', 'dialog');
const perdeu = (de, xp, texto) => `<div class="px-aviso">${retrato(nivelDe(de + xp), { classe: 'px-medio' })}<div class="px-aviso-conta"><p class="px-ganho" data-perda>−${Math.abs(xp)} XP</p><p class="px-nivel">Nível ${nivelDe(de + xp)} · ${patenteDe(nivelDe(de + xp)).nome}</p>${faixa(de + xp, de)}</div></div><p>${texto}</p>`;

// ----- Jornada -----
const PARTIDAS = [
  ['Vitória', 'Hoje, 21h40', 100], ['Derrota', 'Hoje, 21h12', 20], ['Vitória com golpe especial', 'Hoje, 20h31', 150], ['O adversário saiu', 'Ontem, 22h05', 0, 'Partida incompleta não vale XP'],
  ['Vitória', 'Ontem, 21h50', 40, 'Limite do dia contra convidados'], ['Você saiu', 'Ontem, 20h02', -50], ['Vitória', '24/12, 23h15', 100],
];
const numero = (xp) => `<span class="px-valor"${xp < 0 ? ' data-perda' : xp === 0 ? ' data-zero' : ''}>${xp > 0 ? '+' : xp < 0 ? '−' : ''}${Math.abs(xp)}</span>`;
const jornada = ({ xp, partidas = PARTIDAS, fora = false }) => {
  const b = barra(xp), atual = patenteDe(b.n), proxima = PATENTES[PATENTES.indexOf(atual) + 1];
  const vira = proxima && proxima.de === b.n + 1 ? `, e você vira <b>${proxima.nome}</b>` : '';
  return h(MenuScreen, null,
    h(BackHome),
    raw(`${cartaDePaus}<div class="min-w-0"><h1 class="menu-titulo-nome textura">Jornada</h1><p class="menu-titulo-linha">Seu nível e suas patentes</p></div>`, 'menu-titulo', 'header'),
    fora
      ? h(MenuPanel, { title: 'Sem resposta', order: 1 }, h('p', null, 'Não deu para buscar o seu nível agora. O que você ganhou está guardado.'), h(StampButton, { tone: 'gold' }, 'Tentar de novo'))
      : h(Fragment, null,
          raw(`<div class="px-topo">${retrato(b.n, { classe: 'px-grande' })}<div class="min-w-0"><p class="px-patente textura">${atual.nome}</p><p class="px-nivel">Nível ${b.n}</p></div></div>
            <div>${faixa(xp)}<p class="px-conta"><span><b>${br(b.tem)}</b> de ${br(b.precisa)} XP</span><span>${br(xp)} no total</span></p></div>
            <p>Faltam <b>${br(b.falta)} XP</b> para o nível ${b.n + 1}${vira}.</p>`, 'menu-painel', 'section'),
          h(MenuPanel, { title: 'Patentes', order: 1 }, raw(PATENTES.map((x) => `<li data-estado="${x === atual ? 'atual' : x.de <= b.n ? 'feita' : 'falta'}">${retrato(x.de, { miolo: '', placa: false, classe: 'px-mostra' })}<b>${x.nome}</b><span>${x === atual ? 'A sua' : `Nível ${x.de}`}</span></li>`).join(''), 'px-patentes', 'ul')),
          h(MenuPanel, { title: 'Últimas partidas', order: 2 }, partidas.length === 0
            ? h('p', null, 'Nenhuma ainda. Jogue online até o fim e o XP aparece aqui.')
            : raw(partidas.map(([nome, quando, valor, nota]) => `<li><span><b>${nome}</b><small>${quando}${nota ? ` · ${nota}` : ''}</small></span>${numero(valor)}</li>`).join(''), 'px-partidas', 'ul')),
          h(MenuPanel, { title: 'Quanto vale', order: 3 }, raw([['Vitória', 100], ['Com golpe especial', 150], ['Com o Juízo Final', 300], ['Derrota até o fim', 20]].map(([n, v]) => `<li><span>${n}</span>${numero(v)}</li>`).join(''), 'px-partidas', 'ul'),
            h('p', { className: 'menu-dica' }, 'Só vale partida jogada até o fim. Contra a mesma pessoa, até 3 vitórias por dia; contra convidados, até 100 XP por dia.'))));
};

// ----- Fim da partida -----
const NOMES = { self: 'Bia', opponent: 'Caio' };
/** Os apelidos no limite, de 20 caracteres. */
const LONGOS = { self: 'Maria Aparecida Lima', opponent: 'Bartolomeu Cavalcant' };
const HISTORIA = { turn: { title: 'A virada', text: 'Na rodada 7, você passou à frente com 212 a 180.' }, biggest: { value: 148, text: 'seu, na rodada 9' }, damage: [512, 420] };
const PERDA = { ...HISTORIA, turn: { title: 'A virada', text: 'Na rodada 7, Caio passou à frente com 212 a 180.' }, damage: [420, 512] };
const xpBloco = (conteudo, estado = '') => `<div class="px-fim" data-estado="${estado}">${conteudo}</div>`;
const linhaXp = (antes, ganho, nota = '') => {
  const xp = antes + ganho, b = barra(xp);
  return xpBloco(`<p class="px-ganho"${ganho < 0 ? ' data-perda' : ganho === 0 ? ' data-zero' : ''}>${ganho > 0 ? '+' : ganho < 0 ? '−' : ''}${Math.abs(ganho)} XP</p><div class="px-fim-nivel"><p><b>Nível ${b.n}</b><span>${br(b.tem)} de ${br(b.precisa)}</span></p>${faixa(xp, ganho === 0 ? null : antes)}</div>${nota ? `<p class="px-nota">${nota}</p>` : ''}`);
};
const subiu = (antes, ganho) => {
  const xp = antes + ganho, b = barra(xp), nova = patenteDe(b.n) !== patenteDe(nivelDe(antes));
  return xpBloco(`${retrato(b.n, { classe: 'px-medio' })}<div class="px-fim-nivel"><p class="px-subiu textura">${nova ? `Você virou ${patenteDe(b.n).nome}!` : `Nível ${b.n}!`}</p>${faixa(xp, antes)}<p><b class="px-mais">+${ganho} XP</b><span>${br(b.tem)} de ${br(b.precisa)}</span></p></div>`, nova ? 'patente' : 'subiu');
};
const A_CAMINHO = xpBloco('<p class="px-ganho" data-zero>XP a caminho</p><span class="px-pontos" aria-hidden="true"><i></i><i></i><i></i></span>', 'espera');
const fim = ({ xp, cause = 'NORMAL', venceu = true, historia = HISTORIA, convidado = false, nota, revanche = '', nomes = NOMES }) => {
  const result = { kind: 'WIN', winner: venceu ? 'p1' : 'p2', reason: 'HP' };
  const html = renderToStaticMarkup(h(AnimContext, { value: { ...IDLE_ANIM, reduced: true } }, h(EndPanel, {
    outcome: { result, cause, durationMs: 9 * 60000 + 24000 }, score: { p1: 2, p2: 1 }, me: 'p1', names: nomes, mineWants: false, theirsWants: revanche === 'dele', away: false, disabled: false,
    onRematch() {}, onNewRoom() {}, onHome() {}, onReview: convidado ? undefined : () => {}, saveNote: nota, story: historia })));
  const marca = historia ? '<dl data-historia' : '<div class="flex flex-wrap items-baseline gap-x-5';
  if (!html.includes(marca)) throw new Error('o painel do fim mudou: não achei onde pôr o XP');
  return raw('<div class="px-mesa" aria-hidden="true"><i></i><i></i></div>' + (xp ? html.replace(marca, () => xp + marca) : html), `px-partida${xp ? ' px-novo' : ''}`, 'main');
};

// ----- Desistir -----
const desistir = (custo) => {
  const texto = custo ? `Você perde a partida por W.O. e <b class="px-custo">${custo} de XP</b>.${{ 100: ' É a segunda saída de hoje: a primeira custa 50.', 150: ' Da terceira saída do dia em diante, custa 150.' }[custo] ?? ''}` : copy.CONCEDE_WARNING;
  const html = renderToStaticMarkup(h(ConfirmDialog, { open: true, felt: true, title: copy.CONCEDE_TITLE, text: '__TEXTO__', confirmLabel: copy.CONCEDE_LABEL, onCancel() {}, onConfirm() {} }));
  return raw('<div class="px-mesa" aria-hidden="true"><i></i><i></i></div>' + html.replace('__TEXTO__', () => texto), 'px-partida', 'main');
};

// ----- Abertura -----
const abertura = (eu, ele, nomes = NOMES) => {
  const lado = (nickname) => ({ nickname, look: DEFAULT_LOOK });
  const quem = (nivel, resto) => {
    const [deck, ...fim] = resto.split('</p>');
    const bloco = nivel === null ? `<p class="peleja-deck">${deck}</p>` : `<div class="px-abre">${retrato(nivel, { miolo: String(nivel), placa: false, classe: 'px-medalha' })}<p><b>${patenteDe(nivel).nome}, nível ${nivel}</b><small>${deck}</small></p></div>`;
    return bloco + fim.join('</p>');
  };
  const [antes, dele, meu] = renderToStaticMarkup(h(Opening, { me: lado(nomes.self), opponent: lado(nomes.opponent), reduced: true, onDone() {}, fanReady: async () => {} })).replaceAll(' data-sem-arte=""', '').split('<p class="peleja-deck">');
  return raw(antes + quem(ele, dele) + quem(eu, meu), 'contents');
};

// ----- Apelido -----
const apelido = ({ valor = 'Bia', erro = null, dica = 'De 1 a 20 caracteres.', certo = null, falha = null }) =>
  h(MenuScreen, null, h(BackHome), h(MenuTitle, { card: 'online', line: copy.PLAY_ONLINE_LINE }, copy.PLAY_ONLINE_LABEL),
    h('div', { className: 'flex flex-col gap-5' },
      h('div', { className: 'menu-campo-solto' }, h(MenuField, { label: 'Seu apelido', hint: dica, defaultValue: valor, error: erro }), certo ? raw(certo, 'px-certo', 'p') : null, falha ? raw(falha, 'px-falha', 'p') : null),
      h(MenuPanel, { title: copy.SEARCH_TITLE, order: 1 }, h('p', null, copy.SEARCH_LINE), h(StampButton, { tone: 'gold' }, copy.SEARCH_LABEL), h('p', { className: 'menu-dica' }, copy.SEARCH_PLACE_NOTE))));

const CENAS = {
  'Início': {
    'Nível 9': inicio({ conta: true, nivel: 9 }), 'Nível 1': inicio({ conta: true, nivel: 1 }), 'Nível 23': inicio({ conta: true, nivel: 23 }), 'Nível 50': inicio({ conta: true, nivel: 50 }),
    'Nível ainda não chegou': inicio({ conta: true }), 'Convidado': inicio({ conta: false }),
    'Aviso: saiu': inicio({ conta: true, nivel: 9, dialogo: aviso('Você saiu de uma partida', perdeu(2780, -50, 'Foi ontem, às 20h02. Sair antes do fim custa XP: 50 na primeira vez do dia, 100 na segunda e 150 da terceira em diante.')) }),
    'Aviso: caiu de nível': inicio({ conta: true, nivel: 8, dialogo: aviso('Você saiu de 2 partidas', perdeu(2660, -150, 'Foi ontem: a primeira custou 50 e a segunda, 100. Com isso, você voltou ao nível 8. Sair antes do fim custa XP.')) }),
  },
  Jornada: { 'Nível 9': jornada({ xp: 2920 }), 'Acabou de chegar': jornada({ xp: 0, partidas: [] }), 'Nível 10': jornada({ xp: 3300 }), 'Nível 23': jornada({ xp: 12200 }), 'Nível 52': jornada({ xp: 54600 }), 'Sem resposta': jornada({ fora: true }) },
  'Fim da partida': {
    'XP a caminho': fim({ xp: A_CAMINHO }), 'Vitória': fim({ xp: linhaXp(2820, 100) }), 'Derrota': fim({ xp: linhaXp(2820, 20), venceu: false, historia: PERDA }),
    'Golpe especial': fim({ xp: linhaXp(2650, 150, 'Vitória com golpe especial') }), 'Subiu de nível': fim({ xp: subiu(2530, 100) }), 'Nova patente': fim({ xp: subiu(2920, 100) }),
    'Limite: convidados': fim({ xp: linhaXp(2820, 40, 'Você chegou ao limite de hoje contra convidados') }), 'Limite: mesma pessoa': fim({ xp: linhaXp(2820, 0, 'Limite de hoje com Caio: esta não vale XP') }),
    'O adversário saiu': fim({ xp: linhaXp(2820, 0, 'Partida incompleta não vale XP'), cause: 'CONCEDE', historia: null }), 'Você desistiu': fim({ xp: linhaXp(2820, -50, 'Sair antes do fim custa XP'), cause: 'CONCEDE', venceu: false, historia: null }),
    'O XP não chegou': fim({ xp: xpBloco('<p class="px-nota" data-so>O XP desta partida vai aparecer na sua Jornada.</p>', 'nota') }),
    'Convidado': fim({ xp: xpBloco('<p class="px-ganho" data-zero>+100 XP</p><p class="px-nota" data-lado>É o que esta vitória valeria com a sua conta. <u>Entrar com Google</u></p>', 'convite'), convidado: true }),
    'Entrou no meio': fim({ xp: xpBloco('<p class="px-nota" data-so>Você entrou na conta com a partida aberta: esta não vale XP. A próxima já vale.</p>', 'nota') }),
    'Painel cheio': fim({ xp: subiu(2920, 100), nomes: LONGOS, revanche: 'dele', nota: 'Não deu para guardar esta partida.' }), 'Como é hoje': fim({ xp: '' }),
  },
  Abertura: { 'Os dois com conta': abertura(9, 23), 'Oponente convidado': abertura(9, null), 'Nenhum com conta': abertura(null, null), 'Patentes altas': abertura(50, 41), 'Apelidos longos': abertura(12, 34, LONGOS) },
  Desistir: { '1ª saída do dia': desistir(50), '2ª saída': desistir(100), '3ª em diante': desistir(150), 'Como é hoje': desistir(0) },
  Apelido: {
    'Livre': apelido({ certo: 'Esse apelido agora é só seu.' }), 'Já tem dono': apelido({ valor: 'Coringa', erro: 'Esse apelido já tem dono. Escolha outro.' }),
    'Trocou há pouco': apelido({ valor: 'Bia Souza', erro: 'Você trocou de apelido há pouco. A próxima troca abre em 25 de janeiro.' }),
    'Banco fora do ar': apelido({ valor: 'Bia Souza', falha: 'Não deu para guardar o apelido novo agora. Você joga como Bia, e pode tentar de novo depois.' }),
    'Palavra barrada': apelido({ valor: '*****', erro: 'Esse apelido não pode. Escolha outro.' }),
  },
  Molduras: { 'As oito': h(MenuScreen, null, raw(`<ul class="px-galeria">${PATENTES.map((x, i) => `<li>${retrato(x.de, { classe: 'px-grande' })}<b class="textura">${x.nome}</b><span>${PATENTES[i + 1] ? `${x.de} a ${PATENTES[i + 1].de - 1}` : `${x.de} em diante`}</span></li>`).join('')}</ul>`, 'contents')) },
};
const telas = Object.fromEntries(Object.entries(CENAS).map(([tela, momentos]) => [tela, Object.fromEntries(Object.entries(momentos).map(([nome, el]) => [nome, renderToStaticMarkup(el)]))]));
await vite.close();

// ----- O CSS do build, com as fontes dentro -----
const dist = join(web, 'dist'), assets = join(dist, 'assets');
const folhas = readdirSync(assets).filter((name) => /^(index|parts|NameStamp|Opening)-.*\.css$/.test(name)).sort((a, b) => Number(b.startsWith('index')) - Number(a.startsWith('index')));
const css = folhas.map((name) => readFileSync(join(assets, name), 'utf8')).join('\n')
  .replace(/url\((\/assets\/[^)]+\.woff2)\)/g, (all, url) => (/latin-(?:ext|\d|wdth|standard|full)/.test(url) && !/latin-ext/.test(url) ? `url(data:font/woff2;base64,${readFileSync(join(dist, url)).toString('base64')})` : 'url(data:,)'));
const tela = readFileSync(join(here, 'tela.html'), 'utf8').replace('/*__CSS__*/', () => css + '\n' + readFileSync(join(here, 'novo.css'), 'utf8') + estilos());
const out = readFileSync(join(here, 'fonte.html'), 'utf8').replace('__TELA__', () => JSON.stringify(tela).replaceAll('</', '<\\/')).replace('__CENAS__', () => JSON.stringify(telas).replaceAll('</', '<\\/'));
writeFileSync(join(here, 'prototipo.html'), out);
console.log(`prototipo.html: ${Math.round(out.length / 1024)} KB, ${Object.values(telas).reduce((n, m) => n + Object.keys(m).length, 0)} momentos (${folhas.join(', ')})`);
