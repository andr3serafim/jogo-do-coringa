// As fotos do cadeado implementado (decisoes.md 2026-11-30 (3)): a partida `fixture.json` (golden greedy-3, regra 8), nos passos em que a
// carta fica, no PC e no celular, com a dica aberta pelo mouse (PC) e pelo toque (celular). Pede o `pnpm dev:web`. Uso: `node <este arquivo>`.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('D:/andr3/jogo-coringa/packages/web/package.json');
const { chromium } = require('@playwright/test');
const here = new URL('.', import.meta.url);
const out = decodeURIComponent(here.pathname).replace(/^\/([A-Z]:)/, '$1');
const games = JSON.parse(readFileSync(new URL('fixture.json', here), 'utf8'));
games[0].date = Date.now();
const fixture = JSON.stringify(games);
const kept = JSON.parse(readFileSync(new URL('kept.json', here), 'utf8'));
const CASES = [
  { name: 'sem-ataque', ...kept[0] },
  { name: 'defesa-vazia', ...kept[1] },
];

const browser = await chromium.launch();
for (const vp of [
  { width: 1440, height: 900, name: 'pc', touch: false },
  { width: 390, height: 844, name: 'celular', touch: true },
]) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2, hasTouch: vp.touch });
  await page.addInitScript((games) => {
    localStorage.setItem('coringa:abertura', 'pular');
    localStorage.setItem('coringa:partidas', games);
  }, fixture);
  for (const c of CASES) {
    await page.goto('http://localhost:5173/partidas/carta-fica');
    await page.getByRole('combobox', { name: 'Rodada' }).selectOption(String(c.round));
    const next = page.getByRole('button', { name: 'Próximo passo' });
    for (let i = 0; i < 40; i++) {
      const text = (await page.getByText(/^Passo \d+ de \d+$/).textContent()) ?? '';
      if (Number(/^Passo (\d+)/.exec(text)?.[1]) >= c.step + 1) break;
      await next.click();
    }
    await page.waitForTimeout(3000);
    const lock = page.locator(`[data-card-id="${c.id}"]`).locator('xpath=..').locator('[data-cadeado-fica]');
    await lock.scrollIntoViewIfNeeded();
    const box = await page.locator(`[data-card-id="${c.id}"]`).boundingBox();
    const clip = { x: Math.max(0, box.x - 60), y: Math.max(0, box.y - 50), width: vp.name === 'pc' ? 380 : 260, height: box.height + 140 };
    await page.screenshot({ path: `${out}/implementado-${vp.name}-${c.name}.png` });
    await page.screenshot({ path: `${out}/implementado-zoom-${vp.name}-${c.name}.png`, clip });
    if (vp.touch) await lock.tap();
    else await lock.hover();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/implementado-zoom-${vp.name}-${c.name}-dica.png`, clip: { ...clip, width: clip.width + 80 } });
    console.log(vp.name, c.name, 'lock box', JSON.stringify(await lock.boundingBox()), 'card', JSON.stringify(box));
  }
  await page.close();
}
await browser.close();
