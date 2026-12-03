// Junta os quadros das direções numa prancha por tela (linhas a, b, c; colunas subir, fundir, colidir, final). Uso: `node prancha.mjs` (depois do `fotos.mjs`).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('D:/andr3/jogo-coringa/packages/web/package.json');
const { chromium } = require('@playwright/test');
const here = new URL('.', import.meta.url);
const out = decodeURIComponent(here.pathname).replace(/^\/([A-Z]:)/, '$1');
const src = (name) => `data:image/png;base64,${readFileSync(new URL(name, here)).toString('base64')}`;
const NAMES = { a: '(a) Lâmina', b: '(b) Leque que fecha', c: '(c) Carimbo' };
const browser = await chromium.launch();
for (const [vp, w] of [['pc', 460], ['celular', 220]]) {
  const cols = ['1 · subir', '2 · fundir', '3 · colidir', '4 · final (igual nas três)'];
  const rows = ['a', 'b', 'c']
    .map((d) => `<tr><th>${NAMES[d]}</th>${[1, 2, 3].map((f) => `<td><img src="${src(`${vp}-${d}-${f}.png`)}"></td>`).join('')}<td><img src="${src(`${vp}-4-final.png`)}"></td></tr>`)
    .join('');
  const html = `<html><body style="margin:0;background:#1c1714;color:#f3ead8;font:600 15px system-ui"><table style="border-spacing:10px">` +
    `<tr><th></th>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>${rows}</table>` +
    `<style>img{width:${w}px;display:block;border-radius:6px}th{text-align:left;white-space:nowrap}</style></body></html>`;
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
  await page.setContent(html);
  await page.screenshot({ path: `${out}/prancha-${vp}.png`, fullPage: true });
  await page.close();
}
await browser.close();
console.log('pranchas em', out);
