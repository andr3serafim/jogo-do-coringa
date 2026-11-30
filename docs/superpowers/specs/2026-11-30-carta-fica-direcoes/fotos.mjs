// As fotos das direções do aviso da carta que fica (decisoes.md 2026-11-30 (1); spec 2026-11-30-carta-fica-design.md §3). A partida é o
// golden `greedy-3` na regra 8 (`fixture.json`, você é o p1): no passo 11 você encerra o turno com o Ataque vazio e o 9 da Defesa do Bot fica
// (`NO_ATTACK`); no 21 o Bot ataca a sua Defesa vazia e o 10 do Ataque dele fica (`EMPTY_DEFENSE`). Cada direção é desenhada por cima da mesa
// de hoje, no instante de pico (a animação está descrita no LEIAME). Pede o dev server da web (`pnpm dev:web`). Uso: `node fotos.mjs`.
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

// O selo do motivo (direção c): a espada vazia (você não atacou) e o escudo vazio (a Defesa estava vazia), em tinta sobre papel.
const SWORD =
  '<path d="M12 3l2 2v9h-4V5z M8 15h8 M12 15v4 M10.5 21h3" fill="none" stroke="var(--color-tinta)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path d="M4 20L20 4" stroke="var(--color-vermelho)" stroke-width="1.8" stroke-linecap="round"/>';
const SHIELD =
  '<path d="M12 4l7 2.2V11c0 4.4-3.1 7.4-7 8.6C8.1 18.4 5 15.4 5 11V6.2z" fill="none" stroke="var(--color-tinta)" stroke-width="1.8" stroke-linejoin="round"/>' +
  '<path d="M4 20L20 4" stroke="var(--color-vermelho)" stroke-width="1.8" stroke-linecap="round"/>';

/** Desenha a direção `dir` sobre a carta `id`. Roda no navegador. */
function draw({ dir, id, reason, sword, shield }) {
  document.querySelectorAll('[data-foto]').forEach((el) => el.remove());
  const card = document.querySelector(`[data-card-id="${id}"]`);
  if (!card) throw new Error(`sem a carta ${id}`);
  const r = card.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.dataset.foto = '';
  layer.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:9999;pointer-events:none`;
  if (dir === 'a') {
    // O carimbo "FICA" batido sobre a carta, torto, em vermelho de carimbo.
    layer.innerHTML =
      `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-14deg);padding:${r.width * 0.08}px ${r.width * 0.14}px;` +
      `border:${Math.max(2, r.width * 0.05)}px solid var(--color-vermelho);border-radius:4px;color:var(--color-vermelho);background:color-mix(in srgb,var(--color-papel) 88%,transparent);` +
      `font-weight:900;letter-spacing:.08em;font-size:${r.width * 0.42}px;line-height:1">FICA</div>`;
  } else if (dir === 'b') {
    // O cadeado que fecha sobre a carta: corpo de tinta, alça de ouro, num disco de papel.
    const s = r.width * 1.05;
    layer.innerHTML =
      `<svg viewBox="0 0 24 24" width="${s}" height="${s}" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)">` +
      '<circle cx="12" cy="12" r="11" fill="var(--color-papel)" stroke="var(--color-tinta)" stroke-width="1.2"/>' +
      '<path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11" fill="none" stroke="var(--color-ouro)" stroke-width="2" stroke-linecap="round"/>' +
      '<rect x="6.5" y="10.5" width="11" height="8" rx="1.5" fill="var(--color-tinta)"/>' +
      '<circle cx="12" cy="14" r="1.3" fill="var(--color-ouro)"/><path d="M12 14.5v2" stroke="var(--color-ouro)" stroke-width="1.2"/>' +
      '</svg>';
  } else {
    // A carta que "tenta sair e volta": o contorno tracejado do passo na direção do cemitério, a seta de volta e o selo do motivo no canto.
    const grave = document.querySelector('[data-cemiterio]')?.getBoundingClientRect();
    const vx = grave ? grave.left + grave.width / 2 - (r.left + r.width / 2) : 1;
    const vy = grave ? grave.top + grave.height / 2 - (r.top + r.height / 2) : 0;
    const len = Math.hypot(vx, vy) || 1;
    const toward = Math.sign(vx) || 1;
    const dx = (vx / len) * r.width * 0.7;
    const dy = (vy / len) * r.width * 0.7;
    const seal = r.width * 0.7;
    layer.innerHTML =
      `<div style="position:absolute;inset:0;transform:translate(${dx}px,${dy}px) rotate(${toward * 8}deg);border:3px dashed var(--color-ouro);border-radius:6px;opacity:.9"></div>` +
      `<svg viewBox="0 0 40 20" width="${r.width * 0.7}" height="${r.width * 0.35}" style="position:absolute;top:${-r.width * 0.32}px;left:50%;transform:translateX(${toward > 0 ? -10 : -90}%) scaleX(${-toward})">` +
      '<path d="M4 16C10 4 28 4 34 12" fill="none" stroke="var(--color-papel)" stroke-width="2.4" stroke-linecap="round"/><path d="M30 13l4-1 0-4" fill="none" stroke="var(--color-papel)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      `<svg viewBox="0 0 24 24" width="${seal}" height="${seal}" style="position:absolute;right:${-seal * 0.35}px;top:${-seal * 0.35}px">` +
      '<circle cx="12" cy="12" r="11.5" fill="var(--color-papel)" stroke="var(--color-tinta)" stroke-width="1.2"/>' +
      (reason === 'NO_ATTACK' ? sword : shield) +
      '</svg>';
  }
  document.body.append(layer);
}

const browser = await chromium.launch();
for (const vp of [
  { width: 1440, height: 900, name: 'pc' },
  { width: 390, height: 844, name: 'celular' },
]) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2 });
  await page.addInitScript((games) => {
    localStorage.setItem('coringa:abertura', 'pular');
    localStorage.setItem('coringa:partidas', games);
  }, fixture);
  const goTo = async (round, step) => {
    await page.goto('http://localhost:5173/partidas/carta-fica');
    await page.getByRole('combobox', { name: 'Rodada' }).selectOption(String(round));
    const next = page.getByRole('button', { name: 'Próximo passo' });
    for (let i = 0; i < 40; i++) {
      const text = (await page.getByText(/^Passo \d+ de \d+$/).textContent()) ?? '';
      if (Number(/^Passo (\d+)/.exec(text)?.[1]) >= step) break;
      await next.click();
    }
    await page.waitForTimeout(6000);
  };
  for (const c of CASES) {
    await goTo(c.round, c.step + 1);
    const card = page.locator(`[data-card-id="${c.id}"]`);
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/${vp.name}-${c.name}-0-hoje.png` });
    for (const dir of ['a', 'b', 'c']) {
      await page.evaluate(draw, { dir, id: c.id, reason: c.reason, sword: SWORD, shield: SHIELD });
      await page.waitForTimeout(100);
      await page.screenshot({ path: `${out}/${vp.name}-${c.name}-${dir}.png` });
      const b = await card.boundingBox();
      const w = vp.name === 'pc' ? 420 : 300;
      await page.screenshot({ path: `${out}/zoom-${vp.name}-${c.name}-${dir}.png`, clip: { x: Math.max(0, b.x - w / 3), y: Math.max(0, b.y - 110), width: w, height: b.height + 220 } });
    }
    await page.evaluate(() => document.querySelectorAll('[data-foto]').forEach((el) => el.remove()));
  }
  await page.close();
}
await browser.close();
console.log('fotos em', out);
