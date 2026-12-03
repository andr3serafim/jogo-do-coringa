// As fotos da Lâmina implementada (spec 2026-12-03-roubo-s-mais-design.md §8 e §8.1), para comparar com os quadros `pc-a-*` e `celular-a-*`. Duas
// partidas das fixtures do E2E (`packages/web/e2e/fixtures/`), você é o p1: `roubo-s-mais` (golden greedy-1, passo 110: você rouba o J♦ do
// Bot com A♠ e Selvagem) e `roubo-s-mais-vitima` (golden sem-selvagens, passo 134: o Bot rouba o seu J♥). Em cada uma, o replay para antes
// do passo e o "Próximo passo" toca a Lâmina (uma vez por foto); as fotos saem nos instantes de `FOTOS` (ms depois do clique), no PC e no celular. Pede o dev
// server da web (`pnpm dev:web`). Uso: `node fotos-implementado.mjs`.
//
// O replay toca a linha do tempo como o treino, mas não mostra a sua mão: do lado de quem rouba, as cópias dos Ases saem do meio da área da
// mão (por cima dos botões do replay). No treino, saem do lugar dos seus Ases.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('D:/andr3/jogo-coringa/packages/web/package.json');
const { chromium } = require('@playwright/test');
const here = new URL('.', import.meta.url);
const out = decodeURIComponent(here.pathname).replace(/^\/([A-Z]:)/, '$1');
const fixtures = new URL('../../../../packages/web/e2e/fixtures/', here);
const CASES = [
  { name: 'ladrao', fixture: 'roubo-s-mais', round: 23, step: 110 },
  { name: 'vitima', fixture: 'roubo-s-mais-vitima', round: 29, step: 134 },
];
/**
 * O carrossel, o afastar, a colisão (o selo e o tremor) e o golpe (o raio) (spec §8.1, na batida: girar 420–780, afastar até 1060, colidir
 * até 1170, golpe 1290–1540; o clique vem ~120 ms antes da batida, e a captura em 2× atrasa a foto em ~100 a 300 ms).
 */
const FOTOS = [560, 960, 1180, 1360];

const browser = await chromium.launch();
for (const vp of [
  // A mesa grande do PC (a compacta vale abaixo de 920 px de altura desde 2026-12-03; as fotos de `implementado-pc-*` são de 1440 × 900,
  // ainda na mesa grande, de antes da mudança do limite).
  { width: 1440, height: 920, name: 'pc', touch: false },
  { width: 390, height: 844, name: 'celular', touch: true },
]) {
  for (const c of CASES) {
    const games = JSON.parse(readFileSync(new URL(`${c.fixture}.json`, fixtures), 'utf8')).map((g) => ({ ...g, date: Date.now() }));
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2, hasTouch: vp.touch });
    await page.addInitScript((text) => {
      localStorage.setItem('coringa:abertura', 'pular');
      localStorage.setItem('coringa:partidas', text);
    }, JSON.stringify(games));
    await page.goto(`http://localhost:5173/partidas/${c.fixture}`);
    await page.getByRole('combobox', { name: 'Rodada' }).selectOption(String(c.round));
    const next = page.getByRole('button', { name: 'Próximo passo' });
    for (let i = 0; i < 80; i++) {
      const text = (await page.getByText(/^Passo \d+ de \d+$/).textContent()) ?? '';
      if (Number(/^Passo (\d+)/.exec(text)?.[1]) >= c.step) break;
      await next.click();
    }
    // Uma foto por toque: a captura em 2× leva centenas de ms, e duas no mesmo toque sairiam fora do instante. Entre uma e outra, o passo volta.
    const back = page.getByRole('button', { name: 'Passo anterior' });
    for (const ms of FOTOS) {
      await page.waitForTimeout(3500);
      await next.click();
      await page.waitForTimeout(ms);
      await page.screenshot({ path: `${out}/implementado-${vp.name}-${c.name}-${ms}.png` });
      await page.waitForTimeout(3500);
      await back.click();
    }
    console.log(vp.name, c.name, 'ok');
    await page.close();
  }
}
await browser.close();
