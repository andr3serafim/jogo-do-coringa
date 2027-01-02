// Monta o `prototipo.html`, que abre sozinho: as telas de verdade (os componentes e o CSS do jogo) com o ranking da E7 da progressão. É um aplicativo de
// verdade (`app.tsx`): trocar de aba, aparecer, sair da lista, abrir o pódio e moderar no painel funcionam.
// Uso, na raiz do repositório:
//   node docs/superpowers/specs/2027-01-01-ranking-direcoes/premios.ts && node docs/superpowers/specs/2027-01-01-ranking-direcoes/montar.mjs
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

// ----- As peças do pódio, do PNG grande ao WebP de 256 × 256, cortadas rente ao desenho -----
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage();
const pecas = {};
for (const nome of ['coroa', 'chapeu', 'leque', 'coleira']) {
  const png = join(here, '_render', `${nome}.png`);
  if (!existsSync(png)) throw new Error(`falta ${png}: rode antes o premios.ts`);
  pecas[nome] = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const inteira = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }), de = inteira.getContext('2d');
    de.drawImage(img, 0, 0);
    const { data } = de.getImageData(0, 0, img.width, img.height);
    let [x0, y0, x1, y1] = [img.width, img.height, 0, 0];
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (data[(y * img.width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const lado = Math.max(x1 - x0, y1 - y0) * 1.02;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (x0 + x1 - lado) / 2, (y0 + y1 - lado) / 2, lado, lado, 0, 0, 256, 256);
    return canvas.toDataURL('image/webp', 0.88);
  }, `data:image/png;base64,${readFileSync(png).toString('base64')}`);
}
await browser.close();

// ----- O aplicativo, num arquivo só -----
const { default: react } = await import(pathToFileURL(require.resolve('@vitejs/plugin-react')).href);
const { default: tailwindcss } = await import(pathToFileURL(require.resolve('@tailwindcss/vite')).href);
// As cores das metas de cada conquista, para a Jornada e o perfil.
const CORES = [...TODAS.map(({ id, metas }) => [id, metas.map(({ medal }) => medal)]), ['colecionador', ['bronze', 'prata', 'ouro']]];
const pacote = (nome) => dirname(require.resolve(`${nome}/package.json`));
const { output } = await vite.build({
  root: web, configFile: false, logLevel: 'error', publicDir: false, base: '/',
  define: { __PECAS__: JSON.stringify(pecas), __CORES__: JSON.stringify(CORES) },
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
console.log(`prototipo.html: ${Math.round(out.length / 1024)} KB; ${soltas.length} imagens soltas; as 4 peças somam ${Math.round((Object.values(pecas).join('').length * 0.75) / 1024)} KB`);
