/// <reference types="node" />
/**
 * Smoke da web, depois do `vite build` (spec §9.1 e §12). Roda no Node puro e confere o `dist`:
 * - o JavaScript inicial (o que o `index.html` carrega e pré-carrega) cabe em 205 KB comprimido (gzip; eram 200 até decisoes.md 2026-12-01 (21));
 * - nenhum `.js` do `dist` contém o Zod (`ZodError`): os esquemas ficam só no servidor (`@coringa/protocol/schemas`);
 * - o bot do treino (`@coringa/sim/bots`) fica fora do JavaScript inicial: ele entra por `import()` dinâmico (spec §12) e
 *   tem que estar num chunk à parte. Sem essa segunda metade a checagem seria vazia: o minificador renomeia `greedyBot`,
 *   e um bot que sumisse do `dist` também passaria por "fora do inicial".
 * - o sintetizador dos sons (`src/sound/synth.ts`) também fica fora do JavaScript inicial: só o controlador (`controller.ts`)
 *   está no inicial, e o `synth.ts` entra por `import()` dinâmico no primeiro gesto. Mesma dupla de conferências do bot.
 * - as duas telas das partidas anteriores (a lista e o visualizador do replay) também: entram por `React.lazy`. Mesma dupla.
 * - a tela do tutorial (o painel, os textos das dicas e a semente) também: entra por `React.lazy`. Mesma dupla.
 * - a tela da Jornada (o nível e as patentes) também: entra por `React.lazy`. Mesma dupla.
 * - a tela das conquistas e os textos delas também: a tela entra por `React.lazy`, e os textos, com a mesa, a Jornada e ela. Mesma dupla. E
 *   nenhum `.js` traz uma imagem de `src/assets/conquistas/` embutida: cada uma só é pedida quando aparece.
 * - a tela do correio também: entra por `React.lazy`. Mesma dupla.
 * - as cenas refeitas no sub-projeto 6 (`src/ui/scenes/`) também: entram por `import()` dinâmico (`loadScenes`). Mesma dupla.
 * - a abertura do jogo (`src/ui/intro/`: as cartas que sobem, o carimbo do título e o CSS dela) também: entra por `import()` dinâmico
 *   (`loadIntro`). Mesma dupla.
 * - a abertura com os decks, antes da partida (`src/ui/opening/`) também: entra por `import()` dinâmico (`loadOpening`). Mesma dupla.
 * - os pacotes de arte dos decks e das raças (`src/looks/<pacote>/index.ts`) também: entram por `import()` (`loadPack`). Mesma dupla, e
 *   nenhum nome de imagem de `src/looks/` (lidos da pasta, o retrato incluído) no JavaScript inicial.
 *   E mais duas: o `index.html` não pré-carrega nenhuma imagem `.webp`, e o CSS que ele pede não traz a fonte Cinzel, que só existe
 *   num CSS de chunk (`src/looks/font.css`, pedido junto com o pacote).
 * - o cliente das contas (`@supabase/supabase-js`) também: entra por `import()` (`src/app/supabase.ts`), quando a pessoa age na conta. Mesma dupla.
 * - o favicon (decisoes.md 2026-11-23 (1)): o `index.html` aponta para o `favicon.svg` e o `apple-touch-icon.png`, e os dois estão no `dist`.
 * - todo arquivo de `assets/` tem o `.v2` no nome (`vite.config.ts` diz por quê).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_BYTES = 205 * 1024;
const ZOD_MARK = 'ZodError';
/**
 * Marcas do bot do treino. `greedyBot` é o nome do bot, que o minificador renomeia (nenhum `.js` o guarda hoje); a segunda é o
 * texto de um erro lançado dentro dele (`packages/sim/src/bots/greedy.ts`, que avisa desta dependência), e um literal de string
 * sobrevive à minificação. Qualquer uma das duas num `.js` inicial reprova.
 */
const BOT_NAME_MARK = 'greedyBot';
const BOT_TEXT_MARK = 'fase principal sem DECLARE_ATTACK/END_TURN';
/** Idem para a busca do Difícil (`packages/sim/src/bots/hard.ts`): um erro lançado dentro dela. Ela também só entra com o treino. */
const HARD_TEXT_MARK = 'hardSearch sem ação legal';
const BOT_MARKS = [BOT_NAME_MARK, BOT_TEXT_MARK, HARD_TEXT_MARK];
/** Marca das cenas do sub-projeto 6: o atributo do quadro onde a cena é desenhada (`SceneFrame.tsx`), um literal que sobrevive à minificação. */
const SCENES_MARK = 'data-palco-cena';
/** Marca da abertura do jogo: a classe do palco das cartas (`Intro.tsx`), um literal que sobrevive à minificação. */
const INTRO_MARK = 'abertura-palco';
/** Marca da abertura com os decks: a classe do chão da cena (`Opening.tsx`), idem. */
const OPENING_MARK = 'peleja-chao';
/**
 * Marcas do sintetizador. Nenhuma sobrevive só no nome de um identificador nosso (o minificador renomeia): `createDynamicsCompressor`
 * é o método do Web Audio que monta o limitador (nome de propriedade do navegador, que não se renomeia) e `sawtooth` é um literal de
 * string de uma receita; as duas só existem no `synth.ts`. Qualquer uma num `.js` inicial reprova, e o chunk do sintetizador tem as duas.
 */
const SYNTH_MARKS = ['createDynamicsCompressor', 'sawtooth'];
/**
 * Marcas dos pacotes de arte (decks e raças, fatia 1): o nome de um arquivo de cada pacote, que só o módulo de URLs dele cita (a URL
 * da imagem fica no chunk do pacote como texto). Uma num `.js` inicial reprova, e cada uma tem que estar num chunk à parte.
 */
const LOOK_PACK_MARKS = [
  { pack: 'o deck Bestial', mark: '02-morcego' },
  { pack: 'o deck Celestial', mark: '02-borboleta' },
  { pack: 'a raça Egípcia', mark: 'k-mascara' },
  { pack: 'o deck Humano', mark: '02-guerreiro' },
  // O Coringa de cada uma: o `k-coroa` é das três.
  { pack: 'a raça Corte Real', mark: 'coringa-bufao-real' },
  { pack: 'a raça Bestial', mark: 'coringa-bode' },
  { pack: 'a raça Celestial', mark: 'coringa-lua' },
];
/**
 * Todo nome de imagem dos pacotes (`src/looks/<pacote>/<nome>.webp`, o retrato do placar incluído), lido da pasta: no `dist` a imagem
 * vira `<nome>-<hash>.webp`, e o nome só aparece no chunk do pacote. Qualquer um num `.js` inicial reprova (decks e raças, fatia 2).
 */
const LOOKS_DIR = join(import.meta.dirname, '..', 'src', 'looks');
const LOOK_FILE_MARKS = readdirSync(LOOKS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap((pack) =>
    readdirSync(join(LOOKS_DIR, pack.name))
      .filter((name) => name.endsWith('.webp'))
      .map((name) => ({ pack: pack.name, mark: name.slice(0, -'.webp'.length) })),
  );
/** O `@font-face` da Cinzel (o arquivo do pacote se chama `cinzel-latin-900-normal`): só num CSS de chunk, nunca no inicial. */
const CINZEL_MARK = 'cinzel-latin-900';
/**
 * Marcas das duas telas das partidas anteriores (literais de string sobrevivem à minificação). Cada marca tem que estar num chunk à
 * parte e em nenhum `.js` inicial.
 * - A lista: um texto dela. Os textos das duas telas moram em `src/model/past-games-copy.ts`, que só as telas importam; no
 *   `copy.ts`, que o código inicial importa, eles pesariam no pacote inicial. (Um texto dos controles do replay teria o mesmo
 *   efeito, mas por ser do chunk de textos que as duas telas dividem, e não do visualizador.)
 * - O visualizador: um literal do modelo do replay (`src/model/replay-track.ts`, o motor re-executado), que só ele importa. É
 *   independente do chunk de textos: um `import` estático desse modelo no código inicial seria pego mesmo com os textos no lugar.
 */
const PAST_GAMES_SCREEN_MARKS = [
  { screen: 'a lista das partidas', mark: 'Nenhuma partida guardada ainda.' },
  { screen: 'o visualizador do replay', mark: 'jogada malformada' },
];

/**
 * Marcas da tela do tutorial (literais de string, que sobrevivem à minificação). Os textos das dicas moram em `src/model/tutorial-copy.ts`,
 * que só o painel e a tela do tutorial importam; um `import` estático do painel ou da tela no código inicial levaria os dois para o
 * pacote inicial. Nenhuma das duas frases aparece em outro lugar do código (nem no `copy.ts`, que é do inicial): a do fim da partida
 * e o botão do painel. Cada marca tem que estar num chunk à parte e em nenhum `.js` inicial.
 */
const TUTORIAL_SCREEN_MARKS = [
  { screen: 'o texto da dica do fim do tutorial', mark: 'Chame alguém para uma sala.' },
  { screen: 'o painel das dicas do tutorial', mark: 'Pular o tutorial' },
];

/**
 * Marcas da Jornada: uma classe que só a tela usa (`src/ui/screens/Journey.tsx`), uma da Carta do dia (`src/ui/coins/DailyCard.tsx`) e um texto da
 * mochila (`src/model/wallet-copy.ts`, que o Início não pode importar). Literais que sobrevivem à minificação.
 */
const JOURNEY_MARKS = [
  { screen: 'a tela da Jornada', mark: 'jornada-topo' },
  { screen: 'a Carta do dia', mark: 'cd-fila' },
  { screen: 'os textos da mochila', mark: 'Por onde andaram os guizos' },
];

/**
 * Marcas das conquistas: uma classe da tela (`src/ui/screens/Achievements.tsx`) e um nome do módulo dos textos (`src/model/achievements-copy.ts`), que o
 * `progress.ts` e o `progress-copy.ts`, do inicial, não podem importar.
 */
const ACHIEVEMENTS_MARKS = [
  { screen: 'a tela das conquistas', mark: 'cq-placar' },
  { screen: 'os textos das conquistas', mark: 'domador-de-robos' },
];
/** Marcas da coleção: uma classe da tela (`src/ui/screens/Collection.tsx`) e um texto dela (`src/model/collection-copy.ts`). */
const COLLECTION_MARKS = [
  { screen: 'a tela da coleção', mark: 'co-palco' },
  { screen: 'os textos da coleção', mark: 'Abrindo a coleção…' },
];
/** Marcas da loja: uma classe da tela (`src/ui/screens/Shop.tsx`) e um texto dela (`src/model/shop-copy.ts`). */
const SHOP_MARKS = [
  { screen: 'a tela da loja', mark: 'lj-lista' },
  { screen: 'os textos da loja', mark: 'Abrindo a loja…' },
];
/** Marcas dos amigos: uma classe das telas (`src/ui/friends/PersonRow.tsx`), um texto delas (`src/model/friends-copy.ts`), o aviso e a janela do convite. */
const FRIENDS_MARKS = [
  { screen: 'as telas de amigos', mark: 'am-lista' },
  { screen: 'os textos dos amigos', mark: 'Buscando os seus amigos…' },
  { screen: 'o aviso de um convite', mark: 'am-aviso' },
  { screen: 'a janela de desafiar', mark: 'A sala espera por 24 horas.' },
];
/** As imagens das medalhas. O Vite embutiria as de menos de 4 KB no JavaScript, em base64: quem o impede é o `no-inline` do `ui/achievements/art.ts`. */
const MEDALS_DIR = join(import.meta.dirname, '..', 'src', 'assets', 'conquistas');
const MEDAL_IMAGES = readdirSync(MEDALS_DIR)
  .filter((name) => name.endsWith('.webp'))
  .map((name) => ({ name, base64: readFileSync(join(MEDALS_DIR, name)).toString('base64') }));

/** Marcas do correio: uma classe da tela (`src/ui/screens/Mail.tsx`) e um texto dela (`src/model/mail-copy.ts`). */
const MAIL_MARKS = [
  { screen: 'a tela do correio', mark: 'co-cartas' },
  { screen: 'os textos do correio', mark: 'Nenhuma carta por aqui.' },
];

/**
 * Marcas do painel de quem administra, que entra por `React.lazy`: uma classe da tela e um texto só dela. O nome das funções do banco não serve
 * de marca: ele mora no `app/supabase.ts`, que é do inicial.
 */
const ADMIN_MARKS = [
  { screen: 'a tela do painel', mark: 'pn-lista' },
  { screen: 'os textos do painel', mark: 'Só a sua conta abre esta tela.' },
];

/** Marca do cliente das contas: o caminho que ele pede para trocar o código pela sessão, um literal que sobrevive à minificação. */
const ACCOUNTS_MARK = 'grant_type=pkce';

/** O fim do nome de todo arquivo com hash (`vite.config.ts`): sem o `.v2`, ele volta ao nome que um navegador pode ter guardado errado. */
const NAME_END = /-[\w-]+\.v2\.[a-z0-9]+$/;

const dist = join(import.meta.dirname, '..', 'dist');
const indexPath = join(dist, 'index.html');
if (!existsSync(indexPath)) throw new Error('dist/index.html não existe: rode o `vite build` antes do smoke');
const html = readFileSync(indexPath, 'utf8');

/** Valor de um atributo dentro de uma tag (`src="..."`), ou `null`. */
function attribute(tag: string, name: string): string | null {
  return new RegExp(`\\s${name}=["']([^"']+)["']`, 'i').exec(tag)?.[1] ?? null;
}

/** Os `.js` que o HTML pede na abertura: `<script src>` e `<link rel="modulepreload" href>`, sem repetir. */
function initialScripts(page: string): string[] {
  const urls = new Set<string>();
  for (const [tag] of page.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
    const isScript = /^<script/i.test(tag);
    const url = isScript ? attribute(tag, 'src') : attribute(tag, 'href');
    const preload = !isScript && (attribute(tag, 'rel') ?? '').split(/\s+/).includes('modulepreload');
    if (url && (isScript || preload)) urls.add(url);
  }
  return [...urls];
}

/** Os `.css` que o HTML pede na abertura (`<link rel="stylesheet" href>`). */
function initialStyles(page: string): string[] {
  const urls: string[] = [];
  for (const [tag] of page.matchAll(/<link\b[^>]*>/gi)) {
    const url = attribute(tag, 'href');
    if (url && (attribute(tag, 'rel') ?? '').split(/\s+/).includes('stylesheet')) urls.push(url);
  }
  return urls;
}

function filesEndingWith(dir: string, extension: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return filesEndingWith(path, extension);
    return entry.name.endsWith(extension) ? [path] : [];
  });
}

const jsFiles = (dir: string): string[] => filesEndingWith(dir, '.js');

const kb = (bytes: number): string => `${(bytes / 1024).toFixed(1)} KB`;
const fromDist = (path: string): string => relative(dist, path).replaceAll('\\', '/');
const problems: string[] = [];

const initial = initialScripts(html);
if (initial.length === 0) problems.push('o dist/index.html não carrega nenhum script: o orçamento não teria o que medir');

let total = 0;
const initialPaths = new Set<string>();
console.log('JavaScript inicial (bruto → gzip):');
for (const url of initial) {
  if (!url.startsWith('/')) {
    problems.push(`script inicial fora do próprio site: ${url}`);
    continue;
  }
  const path = join(dist, url.slice(1));
  if (!existsSync(path)) {
    problems.push(`o index.html aponta para um script que não está no dist: ${url}`);
    continue;
  }
  initialPaths.add(path);
  const source = readFileSync(path);
  const gzip = gzipSync(source).length;
  total += gzip;
  console.log(`  ${url}: ${kb(source.length)} → ${kb(gzip)}`);
  const bot = BOT_MARKS.find((mark) => source.includes(mark));
  if (bot !== undefined) problems.push(`${url} contém o bot do treino ("${bot}"): ele tem que entrar por import() dinâmico, fora do inicial`);
  const synth = SYNTH_MARKS.find((mark) => source.includes(mark));
  if (synth !== undefined) {
    problems.push(`${url} contém o sintetizador dos sons ("${synth}"): ele tem que entrar por import() dinâmico, fora do inicial`);
  }
  for (const { screen, mark } of PAST_GAMES_SCREEN_MARKS) {
    if (source.includes(mark)) problems.push(`${url} contém ${screen} ("${mark}"): ela tem que entrar por React.lazy, fora do inicial`);
  }
  for (const { screen, mark } of TUTORIAL_SCREEN_MARKS) {
    if (source.includes(mark)) problems.push(`${url} contém ${screen} ("${mark}"): o tutorial tem que entrar por React.lazy, fora do inicial`);
  }
  if (source.includes(SCENES_MARK)) {
    problems.push(`${url} contém as cenas do sub-projeto 6 ("${SCENES_MARK}"): elas têm que entrar por import() dinâmico, fora do inicial`);
  }
  for (const { screen, mark } of [...JOURNEY_MARKS, ...ACHIEVEMENTS_MARKS, ...COLLECTION_MARKS, ...SHOP_MARKS, ...FRIENDS_MARKS, ...MAIL_MARKS, ...ADMIN_MARKS]) {
    if (source.includes(mark)) problems.push(`${url} contém ${screen} ("${mark}"): ela tem que entrar por React.lazy, fora do inicial`);
  }
  if (source.includes(ACCOUNTS_MARK)) {
    problems.push(`${url} contém o cliente das contas ("${ACCOUNTS_MARK}"): ele tem que entrar por import() dinâmico, fora do inicial`);
  }
  if (source.includes(INTRO_MARK)) {
    problems.push(`${url} contém a abertura do jogo ("${INTRO_MARK}"): ela tem que entrar por import() dinâmico, fora do inicial`);
  }
  if (source.includes(OPENING_MARK)) {
    problems.push(`${url} contém a abertura com os decks ("${OPENING_MARK}"): ela tem que entrar por import() dinâmico, fora do inicial`);
  }
  for (const { pack, mark } of LOOK_PACK_MARKS) {
    if (source.includes(mark)) problems.push(`${url} contém ${pack} ("${mark}"): o pacote de arte tem que entrar por import(), fora do inicial`);
  }
  for (const { pack, mark } of LOOK_FILE_MARKS) {
    if (source.includes(mark)) problems.push(`${url} cita a imagem "${mark}" do pacote ${pack}: as imagens só chegam com o pacote, por import()`);
  }
}
console.log(`  total: ${kb(total)} de ${kb(BUDGET_BYTES)}`);

// As imagens das aparências nunca entram na abertura: nada de `.webp` pré-carregado pelo `index.html`.
if (/\.webp\b/i.test(html)) problems.push('o index.html cita uma imagem .webp: as imagens dos decks só chegam com o pacote, por import()');

// O favicon: o `index.html` aponta para os dois ícones, e eles estão no `dist` (o Vite copia o `public/`).
for (const [rel, file] of [
  ['icon', 'favicon.svg'],
  ['apple-touch-icon', 'apple-touch-icon.png'],
] as const) {
  const linked = [...html.matchAll(/<link\b[^>]*>/g)].some(([tag]) => tag.includes(`rel="${rel}"`) && tag.includes(`href="/${file}"`));
  if (!linked) {
    problems.push(`o index.html não aponta para o /${file} (rel="${rel}")`);
  }
  if (!existsSync(join(dist, file))) problems.push(`o dist não tem o ${file}`);
}

// A Cinzel só existe num CSS de chunk (o `font.css`, pedido junto com o pacote); o CSS que o `index.html` pede não a traz.
const initialCss = initialStyles(html);
if (initialCss.length === 0) problems.push('o dist/index.html não pede nenhum CSS: a conferência da Cinzel não teria o que ler');
for (const url of initialCss) {
  const path = join(dist, url.slice(1));
  if (existsSync(path) && readFileSync(path, 'utf8').includes(CINZEL_MARK)) {
    problems.push(`${url} traz a fonte Cinzel ("${CINZEL_MARK}"): ela tem que chegar num CSS de chunk, com o pacote de arte`);
  }
}
const cinzelCss = filesEndingWith(dist, '.css').filter((path) => readFileSync(path, 'utf8').includes(CINZEL_MARK));
if (cinzelCss.length === 0) {
  problems.push(`nenhum CSS do dist traz a fonte Cinzel ("${CINZEL_MARK}"): o import('./font.css') do loadPack sumiu, ou o nome mudou`);
} else {
  console.log(`Fonte Cinzel (fora do CSS inicial): ${cinzelCss.map(fromDist).join(', ')}`);
}
if (total > BUDGET_BYTES) problems.push(`JavaScript inicial com ${kb(total)} gzip passa do orçamento de ${kb(BUDGET_BYTES)}`);

const assets = filesEndingWith(join(dist, 'assets'), '');
const unmarked = assets.filter((path) => !NAME_END.test(path)).map(fromDist);
if (unmarked.length > 0) problems.push(`${unmarked.length} de ${assets.length} arquivos sem o .v2 no nome: ${unmarked.slice(0, 5).join(', ')}`);

if (MEDAL_IMAGES.length === 0) problems.push('nenhuma imagem em src/assets/conquistas/: a conferência das embutidas não teria o que procurar');

const all = jsFiles(dist);
console.log(`Todos os .js do dist: ${all.length}`);
for (const path of all) {
  const source = readFileSync(path);
  console.log(`  ${fromDist(path)}: ${kb(source.length)} → ${kb(gzipSync(source).length)}`);
  if (source.includes(ZOD_MARK)) problems.push(`${fromDist(path)} contém o Zod (${ZOD_MARK}): a web nunca importa os esquemas`);
  const inlined = MEDAL_IMAGES.filter(({ base64 }) => source.includes(base64)).map(({ name }) => name);
  if (inlined.length > 0) problems.push(`${fromDist(path)} traz ${inlined.join(', ')} em base64: o endereço das medalhas perdeu o no-inline (art.ts)`);
}

// O bot (com a busca do Difícil) tem que existir em algum chunk que não é o inicial; do contrário, "fora do inicial" não provaria nada.
const botChunks = all.filter((path) => {
  if (initialPaths.has(path)) return false;
  const source = readFileSync(path);
  return source.includes(BOT_TEXT_MARK) && source.includes(HARD_TEXT_MARK);
});
if (botChunks.length === 0) {
  problems.push(
    `o bot do treino ("${BOT_TEXT_MARK}") e a busca do Difícil ("${HARD_TEXT_MARK}") não estão num chunk carregado sob demanda: o import() dinâmico sumiu, ou as marcas mudaram`,
  );
} else {
  console.log(`Bot do treino (fora do inicial): ${botChunks.map(fromDist).join(', ')}`);
}

// O sintetizador tem que existir em algum chunk que não é o inicial, pelo mesmo motivo.
const synthChunks = all.filter((path) => {
  if (initialPaths.has(path)) return false;
  const source = readFileSync(path);
  return SYNTH_MARKS.every((mark) => source.includes(mark));
});
if (synthChunks.length === 0) {
  problems.push(
    `o sintetizador dos sons (${SYNTH_MARKS.map((mark) => `"${mark}"`).join(' e ')}) não está em nenhum chunk carregado sob demanda: o import() dinâmico sumiu, ou as marcas mudaram`,
  );
} else {
  console.log(`Sintetizador dos sons (fora do inicial): ${synthChunks.map(fromDist).join(', ')}`);
}

// As duas telas das partidas anteriores têm que existir em algum chunk que não é o inicial, pelo mesmo motivo.
for (const { screen, mark } of PAST_GAMES_SCREEN_MARKS) {
  const chunks = all.filter((path) => !initialPaths.has(path) && readFileSync(path).includes(mark));
  if (chunks.length === 0) {
    problems.push(`${screen} ("${mark}") não está em nenhum chunk carregado sob demanda: o React.lazy sumiu, ou o texto mudou`);
  } else {
    console.log(`Tela das partidas anteriores, ${screen} (fora do inicial): ${chunks.map(fromDist).join(', ')}`);
  }
}

// O tutorial tem que existir em algum chunk que não é o inicial, pelo mesmo motivo.
for (const { screen, mark } of TUTORIAL_SCREEN_MARKS) {
  const chunks = all.filter((path) => !initialPaths.has(path) && readFileSync(path).includes(mark));
  if (chunks.length === 0) {
    problems.push(`${screen} ("${mark}") não está em nenhum chunk carregado sob demanda: o React.lazy sumiu, ou o texto mudou`);
  } else {
    console.log(`Tutorial, ${screen} (fora do inicial): ${chunks.map(fromDist).join(', ')}`);
  }
}

// A Jornada, as conquistas, a coleção, a loja e o correio têm que existir em algum chunk que não é o inicial, pelo mesmo motivo.
for (const { screen, mark } of [...JOURNEY_MARKS, ...ACHIEVEMENTS_MARKS, ...COLLECTION_MARKS, ...SHOP_MARKS, ...FRIENDS_MARKS, ...MAIL_MARKS, ...ADMIN_MARKS]) {
  const chunks = all.filter((path) => !initialPaths.has(path) && readFileSync(path).includes(mark));
  if (chunks.length === 0) {
    problems.push(`${screen} ("${mark}") não está em nenhum chunk carregado sob demanda: o React.lazy sumiu, ou a marca mudou`);
  } else {
    console.log(`${screen} (fora do inicial): ${chunks.map(fromDist).join(', ')}`);
  }
}

// As cenas do sub-projeto 6 têm que existir em algum chunk que não é o inicial, pelo mesmo motivo.
const sceneChunks = all.filter((path) => !initialPaths.has(path) && readFileSync(path).includes(SCENES_MARK));
if (sceneChunks.length === 0) {
  problems.push(`as cenas do sub-projeto 6 ("${SCENES_MARK}") não estão em nenhum chunk carregado sob demanda: o import() dinâmico sumiu, ou a marca mudou`);
} else {
  console.log(`Cenas do sub-projeto 6 (fora do inicial): ${sceneChunks.map(fromDist).join(', ')}`);
}

// O cliente das contas também.
const accountsChunks = all.filter((path) => !initialPaths.has(path) && readFileSync(path).includes(ACCOUNTS_MARK));
if (accountsChunks.length === 0) {
  problems.push(`o cliente das contas ("${ACCOUNTS_MARK}") não está em nenhum chunk carregado sob demanda: o import() dinâmico sumiu, ou a marca mudou`);
} else {
  console.log(`Cliente das contas (fora do inicial): ${accountsChunks.map(fromDist).join(', ')}`);
}

// A abertura do jogo também.
const introChunks = all.filter((path) => !initialPaths.has(path) && readFileSync(path).includes(INTRO_MARK));
if (introChunks.length === 0) {
  problems.push(`a abertura do jogo ("${INTRO_MARK}") não está em nenhum chunk carregado sob demanda: o import() dinâmico sumiu, ou a marca mudou`);
} else {
  console.log(`Abertura do jogo (fora do inicial): ${introChunks.map(fromDist).join(', ')}`);
}

// A abertura com os decks também.
const openingChunks = all.filter((path) => !initialPaths.has(path) && readFileSync(path).includes(OPENING_MARK));
if (openingChunks.length === 0) {
  problems.push(`a abertura com os decks ("${OPENING_MARK}") não está em nenhum chunk carregado sob demanda: o import() dinâmico sumiu, ou a marca mudou`);
} else {
  console.log(`Abertura com os decks (fora do inicial): ${openingChunks.map(fromDist).join(', ')}`);
}

// Os pacotes de arte têm que existir em algum chunk que não é o inicial, pelo mesmo motivo.
for (const { pack, mark } of LOOK_PACK_MARKS) {
  const chunks = all.filter((path) => !initialPaths.has(path) && readFileSync(path).includes(mark));
  if (chunks.length === 0) {
    problems.push(`${pack} ("${mark}") não está em nenhum chunk carregado sob demanda: o import() do loadPack sumiu, ou o arquivo mudou de nome`);
  } else {
    console.log(`Pacote de arte, ${pack} (fora do inicial): ${chunks.map(fromDist).join(', ')}`);
  }
}

if (problems.length > 0) throw new Error(`smoke da web falhou:\n- ${problems.join('\n- ')}`);
console.log('smoke da web ok');
