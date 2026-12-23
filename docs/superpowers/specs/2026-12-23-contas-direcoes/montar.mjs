// Monta o `prototipo.html`, que abre sozinho: o Início de verdade (os componentes e o CSS do jogo) com as peças novas de `tela.html`.
// Uso, na raiz do repositório: pnpm --filter @coringa/web build && node docs/superpowers/specs/2026-12-23-contas-direcoes/montar.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '../../../../packages/web');
const require = createRequire(join(web, 'package.json'));
const { createServer } = await import(pathToFileURL(join(dirname(require.resolve('vite/package.json')), 'dist/node/index.js')).href);

const vite = await createServer({ root: web, configFile: join(web, 'vite.config.ts'), server: { middlewareMode: true, ws: false, watch: null }, appType: 'custom', logLevel: 'error' });
const { createElement: h, Fragment } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { Emblem } = await vite.ssrLoadModule('/src/ui/menu/Emblem.tsx');
const { MenuItem } = await vite.ssrLoadModule('/src/ui/menu/MiniCard.tsx');
const copy = await vite.ssrLoadModule('/src/model/copy.ts');
const item = (to, kind, name, line, index) => h(MenuItem, { key: to, to, kind, name, line, index });
const home = renderToStaticMarkup(
  h(Fragment, null, h(Emblem), h('nav', { 'aria-label': 'Menu', className: 'menu-lista' }, [
    item('/jogar', 'online', copy.PLAY_ONLINE_LABEL, copy.PLAY_ONLINE_LINE, 0),
    item('/treinar', 'practice', copy.PRACTICE_LABEL, copy.PRACTICE_LINE, 1),
    item('/partidas', 'pastGames', copy.PAST_GAMES_LABEL, copy.PAST_GAMES_LINE, 2),
    item('/opcoes', 'options', copy.OPTIONS_LABEL, copy.OPTIONS_LINE, 3),
  ])),
);
await vite.close();

// O CSS inicial do build, com as fontes dentro.
const dist = join(web, 'dist');
const css = [...readFileSync(join(dist, 'index.html'), 'utf8').matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)]
  .map(([, url]) => readFileSync(join(dist, url), 'utf8'))
  .join('\n')
  .replace(/url\((\/assets\/[^)]+\.woff2)\)/g, (all, url) =>
    /latin-(?:ext|\d|wdth|standard|full)/.test(url) && !/latin-ext/.test(url) ? `url(data:font/woff2;base64,${readFileSync(join(dist, url)).toString('base64')})` : 'url(data:,)');

const screen = readFileSync(join(here, 'tela.html'), 'utf8').replace('/*__CSS__*/', () => css).replace('__INICIO__', () => home);
const out = readFileSync(join(here, 'fonte.html'), 'utf8').replace('__TELA__', () => JSON.stringify(screen).replaceAll('</', '<\\/'));
writeFileSync(join(here, 'prototipo.html'), out);
console.log(`prototipo.html: ${Math.round(out.length / 1024)} KB`);
