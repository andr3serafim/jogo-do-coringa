// As fotos do implementado (decisoes.md 2026-11-30 (5) a (7)): o Equipar com o Desfazer e o Recomeçar em quadrado, e, na sua vez da
// primeira rodada de Ataque do treino `e2e2631-1` (Médio), a lista "Jogadas" de cada especial da mão e, se o Selvagem puder fazer de A, os
// alvos da Armadilha. Pede o dev server da web (`pnpm dev:web`, 5173). Uso: `node fotos-implementado.mjs`.
import { createRequire } from 'node:module';
const require = createRequire('D:/andr3/jogo-coringa/packages/web/package.json');
const { chromium } = require('@playwright/test');
const here = new URL('.', import.meta.url);
const out = decodeURIComponent(here.pathname).replace(/^\/([A-Z]:)/, '$1');
const BASE = 'http://localhost:5173';

const browser = await chromium.launch();
for (const { name, viewport } of [
  { name: 'celular', viewport: { width: 390, height: 844 } },
  { name: 'pc', viewport: { width: 1366, height: 900 } },
]) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [{ name: 'coringa:abertura', value: 'pular' }] }] },
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/treino?semente=e2e2631-1&nivel=medio`);
  const equip = page.getByRole('region', { name: 'Equipar' });
  const bar = page.getByRole('region', { name: 'Ações' });
  const shot = async (file) => {
    await page.waitForTimeout(300);
    const box = await page.locator('[data-painel]').first().boundingBox();
    const top = Math.max(0, box.y - 200);
    await page.screenshot({ path: `${out}/implementado-${name}-${file}.png`, clip: { x: 0, y: top, width: viewport.width, height: Math.min(viewport.height - top, box.height + 220) } });
    console.log(`foto ${file}`);
  };
  await equip.getByRole('list', { name: 'Destinos' }).getByRole('button').first().click();
  await shot('equipar');

  const mine = bar.getByRole('button', { name: /^(Atacar(?! primeiro| em segundo)|Encerrar turno)/ });
  const deadline = Date.now() + 90_000;
  while (!(await mine.first().isVisible())) {
    if (Date.now() > deadline) throw new Error('a sua vez no Ataque não chegou');
    let moved = false;
    for (const t of [
      equip.getByRole('list', { name: 'Destinos' }).getByRole('button').first(),
      equip.getByRole('button', { name: 'Confirmar', exact: true }),
      page.getByRole('region', { name: 'Escolha da ordem' }).getByRole('button').first(),
      page.getByRole('region', { name: 'Janela da Ressurreição' }).getByRole('button', { name: 'Guardar', exact: true }),
      bar.getByRole('button', { name: 'Passar', exact: true }),
    ]) {
      if ((await t.isVisible().catch(() => false)) && (await t.isEnabled().catch(() => false))) {
        await t.click({ timeout: 2000 }).then(() => (moved = true), () => {});
        if (moved) break;
      }
    }
    if (!moved) await page.waitForTimeout(150);
  }

  await page.waitForFunction(() => !document.querySelector('[aria-label="Sua mão"] button.cursor-wait'), null, { timeout: 30_000 });
  const hand = page.getByRole('list', { name: 'Sua mão' }).getByRole('button');
  const count = await hand.count();
  console.log('mão', count, await hand.evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') + ' / ' + b.getAttribute('aria-disabled') + ' / ' + b.className.includes('cursor-wait'))));
  for (let i = 0; i < count; i += 1) {
    const card = hand.nth(i);
    const label = (await card.getAttribute('aria-label')) ?? `carta-${i}`;
    if ((await card.getAttribute('aria-disabled')) === 'true') continue;
    // Pelo teclado (o clique do Playwright espera a carta parar, e a mão da vez balança).
    await card.focus();
    await page.keyboard.press('Enter');
    const plays = bar.getByRole('list', { name: 'Jogadas' });
    if (!(await plays.waitFor({ timeout: 3000 }).then(() => true, () => false))) {
      await page.screenshot({ path: `${out}/debug-${name}-${i}.png` });
      await page.keyboard.press('Escape');
      continue;
    }
    const titles = await plays.getByRole('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('title')));
    console.log(`${label.split(',')[0]}: ${titles.join(' | ')}`);
    await shot(`jogadas-${i}-${label.split(',')[0].replace(/\W+/g, '')}`);
    const trap = plays.getByRole('button', { name: /Armadilha/ }).first();
    if (await trap.isVisible().catch(() => false)) {
      await trap.click();
      await shot(`alvos-${i}`);
    }
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
  }
  // A vitrine: os componentes de verdade (os módulos do Vite), no meio da barra, para o que a partida não mostrou (a Armadilha, o
  // Sacrifício, o número de K, a mira dos alvos). Cada quadrado é o `TileButton`.
  await page.evaluate(async () => {
    const urls = performance.getEntriesByType('resource').map((e) => e.name);
    const dep = (part) => urls.find((u) => u.includes(`/node_modules/.vite/deps/${part}`));
    const React = (await import(dep('react.js'))).default;
    const client = await import(dep('react-dom_client.js'));
    const createRoot = client.createRoot ?? client.default.createRoot;
    const { PlayArt } = await import('/src/ui/table/PlayArt.tsx');
    const { TargetArt } = await import('/src/ui/table/TargetArt.tsx');
    const { TileButton } = await import('/src/ui/table/controls.tsx');
    const play = (key) => ({ key, label: key, targets: null, make: () => ({ type: 'PASS' }) });
    const h = React.createElement;
    const tiles = [
      ['especial', 'Armadilha', h(PlayArt, { play: play('TRAP'), kingCount: null })],
      ['especial', 'Sacrifício (J)', h(PlayArt, { play: play('SACRIFICE:J'), kingCount: null })],
      ['especial', 'Sacrifício (Q)', h(PlayArt, { play: play('SACRIFICE:Q'), kingCount: null })],
      ['especial', 'Roubar → Ataque', h(PlayArt, { play: play('STEAL:ATK'), kingCount: null })],
      ['especial', 'Roubar → Defesa', h(PlayArt, { play: play('STEAL:DEF'), kingCount: null })],
      ['especial', 'Bônus de ataque', h(PlayArt, { play: play('PLAY_J'), kingCount: null })],
      ['especial', 'Bônus de defesa', h(PlayArt, { play: play('PLAY_Q'), kingCount: null })],
      ['especial', 'Pôr 1 K', h(PlayArt, { play: play('PLAY_K:1'), kingCount: 1 })],
      ['especial', 'Pôr 2 K', h(PlayArt, { play: play('PLAY_K:2'), kingCount: 2 })],
      ['papel', 'alvo J', h(TargetArt, { card: { kind: 'J' }, zone: 'attackBuffs' })],
      ['papel', 'alvo Q', h(TargetArt, { card: { kind: 'Q' }, zone: 'defenseBuffs' })],
      ['papel', 'alvo K', h(TargetArt, { card: { kind: 'K' }, zone: 'guard' })],
    ];
    const host = document.querySelector('[data-barra-info]');
    const box = document.createElement('div');
    box.dataset.foto = '';
    host.prepend(box);
    createRoot(box).render(
      h('ul', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center', listStyle: 'none', padding: 4, margin: 0 } },
        tiles.map(([tone, label, icon]) => h('li', { key: label }, h(TileButton, { tone, label, icon })))),
    );
  });
  await shot('vitrine');
  await context.close();
}
await browser.close();
