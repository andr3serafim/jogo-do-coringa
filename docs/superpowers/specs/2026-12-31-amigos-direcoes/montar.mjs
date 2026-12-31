// Monta o `prototipo.html`, que abre sozinho: as telas de verdade (os componentes e o CSS do jogo) com os amigos da E6 da progressão. Ao contrário dos
// protótipos das entregas de antes, este é um aplicativo de verdade (`app.tsx`): pedir, aceitar, recusar, remover, bloquear e convidar funcionam.
// Uso, na raiz do repositório:
//   node docs/superpowers/specs/2026-12-31-amigos-direcoes/medalhao.ts && node docs/superpowers/specs/2026-12-31-amigos-direcoes/montar.mjs
// `WEB` aponta outro `packages/web`, com as dependências.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { TODAS } from '../2026-12-27-conquistas-direcoes/conquistas.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const web = process.env.WEB ?? join(here, '../../../../packages/web');
const require = createRequire(join(web, 'package.json'));
const vite = await import(pathToFileURL(join(dirname(require.resolve('vite/package.json')), 'dist/node/index.js')).href);

// ----- O medalhão, do PNG grande ao WebP de 192 × 192: o recorte do medalhão do correio -----
const FAMILIAS = ['aprendiz', 'escudeiro', 'cavaleiro', 'barao', 'dama', 'rei', 'as', 'coringa', 'moldura-borboleta', 'moldura-eclipse', 'moldura-casa', 'moldura-almanaque'];
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage();
const medalhoes = {};
for (const nome of FAMILIAS) {
  const png = join(here, '_render', `amigos-${nome}.png`);
  if (!existsSync(png)) throw new Error(`falta ${png}: rode antes o medalhao.ts`);
  medalhoes[nome] = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 192;
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    // O mundo da forja tem 300 de lado, com 30 de margem; o medalhão vai de −4 a 244.
    ctx.drawImage(img, (26 / 300) * img.width, (26 / 300) * img.height, (248 / 300) * img.width, (248 / 300) * img.height, 0, 0, 192, 192);
    return canvas.toDataURL('image/webp', 0.85);
  }, `data:image/png;base64,${readFileSync(png).toString('base64')}`);
}
await browser.close();

// ----- O aplicativo, num arquivo só -----
const { default: react } = await import(pathToFileURL(require.resolve('@vitejs/plugin-react')).href);
const { default: tailwindcss } = await import(pathToFileURL(require.resolve('@tailwindcss/vite')).href);
// As cores das metas de cada conquista: o catálogo da E4 e o Colecionador, que a E5 trouxe.
const CORES = [...TODAS.map(({ id, metas }) => [id, metas.map(({ medal }) => medal)]), ['colecionador', ['bronze', 'prata', 'ouro']]];
const pacote = (nome) => dirname(require.resolve(`${nome}/package.json`));
const { output } = await vite.build({
  root: web, configFile: false, logLevel: 'error', publicDir: false, base: '/',
  define: { __MEDALHOES__: JSON.stringify(medalhoes), __CORES__: JSON.stringify(CORES) },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: '@web', replacement: join(web, 'src').replaceAll('\\', '/') },
      { find: /^react$/, replacement: join(pacote('react'), 'index.js') },
      { find: /^react\/(.*)$/, replacement: `${pacote('react').replaceAll('\\', '/')}/$1.js` },
      { find: /^react-dom$/, replacement: join(pacote('react-dom'), 'index.js') },
      { find: /^react-dom\/(.*)$/, replacement: `${pacote('react-dom').replaceAll('\\', '/')}/$1.js` },
      { find: /^@fontsource\/alfa-slab-one\/(.*)$/, replacement: `${pacote('@fontsource/alfa-slab-one').replaceAll('\\', '/')}/$1` },
    ],
  },
  build: { write: false, assetsInlineLimit: 100_000_000, cssCodeSplit: false, modulePreload: false, rolldownOptions: { input: join(here, 'app.tsx'), output: { codeSplitting: false, entryFileNames: 'app.js' } } },
});
// As imagens marcadas com `no-inline` saem à parte: cada endereço vira a imagem.
const MIME = { webp: 'image/webp', woff2: 'font/woff2', svg: 'image/svg+xml', png: 'image/png' };
const soltas = output.filter((o) => o.type === 'asset' && !o.fileName.endsWith('.css'));
const dentro = (texto) => soltas.reduce((t, { fileName, source }) => t.replaceAll(`/${fileName}`, `data:${MIME[fileName.split('.').at(-1)]};base64,${Buffer.from(source).toString('base64')}`), texto);
const js = dentro(output.find((o) => o.type === 'chunk').code), css = dentro(output.filter((o) => o.fileName.endsWith('.css')).map((o) => o.source).join('\n'));
const novo = readFileSync(join(here, 'novo.css'), 'utf8');
const json = (value) => JSON.stringify(value).replaceAll('</', '<\\/');
const tela = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}\n${novo}</style></head><body><div id="root"></div><script type="module">${js.replaceAll('</script', '<\\/script')}</script></body></html>`;
const out = readFileSync(join(here, 'fonte.html'), 'utf8').replace('__TELA__', () => json(tela));
writeFileSync(join(here, 'prototipo.html'), out);
console.log(`prototipo.html: ${Math.round(out.length / 1024)} KB; ${soltas.length} imagens soltas; os 12 medalhões somam ${Math.round((Object.values(medalhoes).join('').length * 0.75) / 1024)} KB`);
