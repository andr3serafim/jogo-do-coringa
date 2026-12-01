// As fotos das direções dos ajustes depois dos testes (spec 2026-11-30-ajustes-pos-testes-design.md, decisoes.md 2026-11-30 (5)). Cada
// direção é desenhada por cima da mesa de verdade do treino (`e2e2631-1`, Médio), no lugar onde o botão mora: o Desfazer e o Recomeçar no
// Equipar; a lista "Jogadas" e os alvos no meio da barra de ações (`data-barra-info`). Mede também onde a linha do Equipar quebra no PC.
// Pede o dev server da web (`pnpm dev:web`, 5173). Uso: `node fotos.mjs`.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('D:/andr3/jogo-coringa/packages/web/package.json');
const { chromium } = require('@playwright/test');
const here = new URL('.', import.meta.url);
const out = decodeURIComponent(here.pathname).replace(/^\/([A-Z]:)/, '$1');
const BASE = 'http://localhost:5173';
const URL_TREINO = `${BASE}/treino?semente=e2e2631-1&nivel=medio`;

// ---------------------------------------------------------------------------------------------------------------- as figuras (24 × 24)
const T = 'var(--color-tinta)';
const P = 'var(--color-papel)';
const O = 'var(--color-ouro)';
const V = 'var(--color-vermelho)';
const sword = (blade = P) =>
  `<path d="M10.1 15.4V4.8L12 1.2l1.9 3.6v10.6Z" fill="${blade}" stroke="${T}" stroke-width="1.4"/>` +
  `<path d="M12 18v3.2" stroke="${V}" stroke-width="2.8"/>` +
  `<rect x="7.2" y="15.4" width="9.6" height="2.8" fill="${O}" stroke="${T}" stroke-width="1.3"/>` +
  `<circle cx="12" cy="22.3" r="1.5" fill="${O}" stroke="${T}" stroke-width="1.1"/>`;
const SHIELD = 'M12 1.8 20.5 4.8v6.7c0 5.3-3.6 9-8.5 10.9-4.9-1.9-8.5-5.6-8.5-10.9V4.8Z';
const PLUS = `<path d="M19 2.5v7M15.5 6h7" stroke="${V}" stroke-width="2.4"/>`;
const ICON = {
  attackRow: `<g transform="translate(0 2.4)"><g transform="rotate(-42 12 9.5)">${sword()}</g><g transform="rotate(42 12 9.5)">${sword()}</g></g>`,
  defenseRow: `<path d="${SHIELD}" fill="${T}" stroke="${P}" stroke-width="1.6"/><path d="M12 5.2v14M7 10.4h10" stroke="${O}" stroke-width="2.2"/>`,
  attackBuff: `<g transform="translate(-3.4 0)">${sword()}</g>${PLUS}`,
  defenseBuff:
    `<g transform="translate(-3 2.6) scale(0.85)"><path d="${SHIELD}" fill="${T}" stroke="${P}" stroke-width="1.8"/>` +
    `<path d="M12 5.2v14M7 10.4h10" stroke="${O}" stroke-width="2.4"/></g>${PLUS}`,
  guard:
    `<path d="M5 22.2V9h-.9V2.8h3.4v2.6h2.3V2.8h4.4v2.6h2.3V2.8h3.4V9H19v13.2Z" fill="${T}" stroke="${P}" stroke-width="1.4"/>` +
    `<path d="M9.6 22.2v-4.4a2.4 2.4 0 0 1 4.8 0v4.4Z" fill="${O}"/><path d="M12 10.4v3.2" stroke="${O}" stroke-width="1.8"/>`,
};

// As mandíbulas da armadilha, abertas: dois arcos com dentes de papel virados para dentro e o prato de ouro no meio.
const arcY = (cy, r, x, down) => cy + (down ? 1 : -1) * Math.sqrt(r * r - (x - 12) ** 2);
const jaws = (withPlate = true, r = 9.4) => {
  const xs = [6.2, 12, 17.8];
  const top = xs.map((x) => { const y = arcY(11.2, r, x, false); return `M${x - 2.2} ${y + 0.6}L${x} ${y + 6}L${x + 2.2} ${y + 0.6}Z`; }).join('');
  const bot = xs.map((x) => { const y = arcY(12.8, r, x, true); return `M${x - 2.2} ${y - 0.6}L${x} ${y - 6}L${x + 2.2} ${y - 0.6}Z`; }).join('');
  const a = 12 - r;
  const b = 12 + r;
  return (
    `<path d="M${a} 11.2A${r} ${r} 0 0 1 ${b} 11.2M${a} 12.8A${r} ${r} 0 0 0 ${b} 12.8" fill="none" stroke="${P}" stroke-width="4"/>` +
    `<path d="M${a} 11.2A${r} ${r} 0 0 1 ${b} 11.2M${a} 12.8A${r} ${r} 0 0 0 ${b} 12.8" fill="none" stroke="${T}" stroke-width="2.2"/>` +
    `<path d="${top}${bot}" fill="${P}" stroke="${T}" stroke-width="0.9" stroke-linejoin="round"/>` +
    `<rect x="${a - 1}" y="10.4" width="2.4" height="3.2" fill="${O}" stroke="${T}" stroke-width="0.9"/>` +
    `<rect x="${b - 1.4}" y="10.4" width="2.4" height="3.2" fill="${O}" stroke="${T}" stroke-width="0.9"/>` +
    (withPlate ? `<circle cx="12" cy="12" r="2.4" fill="${O}" stroke="${T}" stroke-width="1.2"/>` : '')
  );
};
// O laço de corda (ouro com contorno de tinta) com o nó.
const noose =
  `<path d="M12 1v8.4" stroke="${T}" stroke-width="4"/><path d="M12 1v8.4" stroke="${O}" stroke-width="2"/>` +
  `<ellipse cx="12" cy="16" rx="6.4" ry="5.8" fill="none" stroke="${T}" stroke-width="4"/>` +
  `<ellipse cx="12" cy="16" rx="6.4" ry="5.8" fill="none" stroke="${O}" stroke-width="2"/>` +
  `<rect x="9.4" y="6.6" width="5.2" height="5" rx="1" fill="${O}" stroke="${T}" stroke-width="1.3"/>` +
  `<path d="M9.6 8.3h4.8M9.6 9.9h4.8" stroke="${T}" stroke-width="0.9"/>`;
// A adaga de ponta para baixo e a gota vermelha.
const dagger =
  `<path d="M12 1.4v5.6" stroke="${V}" stroke-width="2.8"/><circle cx="12" cy="1.8" r="1.4" fill="${O}" stroke="${T}" stroke-width="1"/>` +
  `<rect x="6.8" y="6.8" width="10.4" height="2.6" fill="${O}" stroke="${T}" stroke-width="1.2"/>` +
  `<path d="M10.3 9.4h3.4v8.8L12 22.6l-1.7-4.4Z" fill="${P}" stroke="${T}" stroke-width="1.3"/>`;
const drop = `<path d="M19 13.6c-1.5 2.1-2.3 3.2-2.3 4.4a2.3 2.3 0 0 0 4.6 0c0-1.2-.8-2.3-2.3-4.4Z" fill="${V}" stroke="${T}" stroke-width="1"/>`;
// Duas lâminas que se cruzam e se partem no cruzamento (a rachadura vermelha e as lascas).
const clash =
  ICON.attackRow +
  `<path d="M4.6 10.2l3 1.6-1 2.2 3.2.4.6 2.6 2.4-1.8 2.4 1.8.6-2.6 3.2-.4-1-2.2 3-1.6" fill="none" stroke="${P}" stroke-width="3.2" stroke-linejoin="round"/>` +
  `<path d="M4.6 10.2l3 1.6-1 2.2 3.2.4.6 2.6 2.4-1.8 2.4 1.8.6-2.6 3.2-.4-1-2.2 3-1.6" fill="none" stroke="${V}" stroke-width="1.6" stroke-linejoin="round"/>`;
// A carta de papel inclinada.
const card = (x, y, w, h, rot) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.2" fill="${P}" stroke="${T}" stroke-width="1.4" transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"/>`;
// A mão que agarra a carta.
const hand =
  card(9.6, 1.8, 10, 13.6, 14) +
  `<path d="M2.6 22.6V15.6c0-1.6 1.1-2.7 2.7-2.7h1.2V9.6a1.4 1.4 0 0 1 2.8 0v3h.6V8.2a1.4 1.4 0 0 1 2.8 0v4.4h.5V9.4a1.4 1.4 0 0 1 2.8 0v7c0 3.4-2.2 6.2-5.4 6.2Z" fill="${T}" stroke="${P}" stroke-width="1.2" stroke-linejoin="round"/>`;
// O gancho de prata que puxa a carta.
const hook =
  card(10.6, 8.4, 9, 12.6, -12) +
  `<path d="M6.4 0.8v11.6a3.8 3.8 0 0 0 7.6 0V10" fill="none" stroke="${T}" stroke-width="4.2" stroke-linecap="round"/>` +
  `<path d="M6.4 0.8v11.6a3.8 3.8 0 0 0 7.6 0V10" fill="none" stroke="var(--color-prata)" stroke-width="2.2" stroke-linecap="round"/>` +
  `<path d="M14 7.6l-2 3.2h4Z" fill="var(--color-prata)" stroke="${T}" stroke-width="0.9"/>`;
// O disco no canto (a fileira de destino, a zona que o Selvagem atinge), a estrela do Selvagem e o selo com o número.
const disc = (inner, x = 13.6, y = 13.6, s = 0.44) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="12" cy="12" r="11.4" fill="${P}" stroke="${T}" stroke-width="2.6"/>` +
  `<g transform="translate(2.6 2.6) scale(0.78)">${inner}</g></g>`;
const star = `<path d="M5 0.8l1.3 2.9 3.1.3-2.4 2.1.7 3.1L5 7.6 2.3 9.2 3 6.1.6 4 3.7 3.7Z" fill="${V}" stroke="${P}" stroke-width="1"/>`;
const count = (n) =>
  `<circle cx="19.2" cy="19.2" r="4.6" fill="${O}" stroke="${T}" stroke-width="1.3"/>` +
  `<text x="19.2" y="21.7" text-anchor="middle" font-size="7" font-weight="800" fill="${T}" style="font-family:var(--font-texto);font-variant-numeric:tabular-nums">${n}</text>`;
const fit = (inner, s = 0.78, x = 0, y = 0) => `<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;

// Os alvos (C): a figura da zona do alvo, em três direções.
const zoneOf = { K: ICON.guard, J: ICON.attackBuff, Q: ICON.defenseBuff };
const aim = (z) =>
  fit(z, 0.66, 4.1, 4.1) +
  `<circle cx="12" cy="12" r="10" fill="none" stroke="${P}" stroke-width="3.8"/><circle cx="12" cy="12" r="10" fill="none" stroke="${V}" stroke-width="2"/>` +
  `<path d="M12 .4v4.2M12 19.4v4.2M.4 12h4.2M19.4 12h4.2" stroke="${P}" stroke-width="3.6"/><path d="M12 .4v4.2M12 19.4v4.2M.4 12h4.2M19.4 12h4.2" stroke="${V}" stroke-width="2"/>`;
const strikeTrap = (z) => fit(z, 0.56, 5.3, 5.3) + jaws(false);
const strikeSacrifice = (z) => fit(z, 0.78, 0, 5.3) + `<g transform="rotate(38 12 12) translate(4.4 -3) scale(0.72)">${dagger}</g>`;
const crossed = (z) =>
  z + `<path d="M3.4 20.6 20.6 3.4" stroke="${P}" stroke-width="5"/><path d="M3.4 20.6 20.6 3.4" stroke="${V}" stroke-width="2.8"/>`;

// ---------------------------------------------------------------------------------------------------------------- na página
/** Troca o Desfazer e o Recomeçar (os `Seal`) pelo quadrado de papel dos botões de jogada. Roda no navegador. */
function squareSeals() {
  for (const b of document.querySelectorAll('button.carimbo-selo')) {
    b.className = 'carimbo carimbo-grande carimbo-botao carimbo-papel disabled:cursor-wait disabled:opacity-60';
    const span = b.querySelector('[data-selo]');
    if (span) span.style.display = 'contents';
    b.querySelector('svg')?.setAttribute('class', 'size-10 pc:size-11 flex-none');
  }
}

/** Desenha no meio da barra uma lista de quadrados (`tone`: tinta ou papel), cada um com a figura e a legenda da foto embaixo. */
function board({ title, tone, items }) {
  document.querySelectorAll('[data-foto]').forEach((el) => el.remove());
  const host = document.querySelector('[data-barra-info]');
  if (!host) throw new Error('sem a barra');
  const wrap = document.createElement('div');
  wrap.dataset.foto = '';
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;align-items:center';
  const h = document.createElement('div');
  h.textContent = title;
  h.style.cssText = 'font:700 12px var(--font-texto);color:var(--color-ouro);background:var(--color-tinta);padding:2px 8px';
  wrap.append(h);
  const ul = document.createElement('ul');
  ul.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px 8px;justify-content:center;list-style:none;padding:4px;margin:0';
  for (const { svg, caption } of items) {
    const li = document.createElement('li');
    li.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:3px';
    li.innerHTML =
      `<span class="carimbo carimbo-grande carimbo-botao ${tone === 'tinta' ? 'carimbo-tinta' : 'carimbo-papel'}">` +
      `<svg viewBox="0 0 24 24" fill="none" class="size-10 pc:size-11 flex-none">${svg}</svg></span>` +
      `<span style="font:600 10px/1.1 var(--font-texto);color:var(--color-papel);background:color-mix(in srgb,var(--color-tinta) 80%,transparent);padding:1px 4px;max-width:96px;text-align:center">${caption}</span>`;
    ul.append(li);
  }
  wrap.append(ul);
  host.prepend(wrap);
}

// ---------------------------------------------------------------------------------------------------------------- os quadros
const PLAYS = {
  'jogadas-direcao-1': {
    title: 'Jogadas · direção 1',
    tone: 'tinta',
    items: [
      { svg: ICON.attackBuff, caption: 'Bônus de ataque (J)' },
      { svg: ICON.defenseBuff, caption: 'Bônus de defesa (Q)' },
      { svg: ICON.guard, caption: 'Pôr na Guarda (K)' },
      { svg: jaws(), caption: 'Armadilha: mandíbulas' },
      { svg: fit(dagger, 0.92, -1.4, 1) + drop, caption: 'Sacrifício: adaga' },
      { svg: hand + disc(ICON.attackRow), caption: 'Roubar → Ataque: mão' },
      { svg: hand + disc(ICON.defenseRow), caption: 'Roubar → Defesa: mão' },
    ],
  },
  'jogadas-direcao-2': {
    title: 'Jogadas · direção 2',
    tone: 'tinta',
    items: [
      { svg: ICON.attackBuff, caption: 'Bônus de ataque (J)' },
      { svg: ICON.defenseBuff, caption: 'Bônus de defesa (Q)' },
      { svg: ICON.guard, caption: 'Pôr na Guarda (K)' },
      { svg: noose, caption: 'Armadilha: laço' },
      { svg: clash, caption: 'Sacrifício: lâminas' },
      { svg: hook + disc(ICON.attackRow, 0.2, 13.6), caption: 'Roubar → Ataque: gancho' },
      { svg: hook + disc(ICON.defenseRow, 0.2, 13.6), caption: 'Roubar → Defesa: gancho' },
    ],
  },
  'jogadas-perguntas': {
    title: 'Perguntas: Selvagem e vários K',
    tone: 'tinta',
    items: [
      { svg: ICON.attackBuff + star, caption: 'Selvagem como J' },
      { svg: ICON.defenseBuff + star, caption: 'Selvagem como Q' },
      { svg: jaws() + star, caption: 'Selvagem como A' },
      { svg: fit(dagger, 0.92, -1.4, 1) + star + disc(ICON.attackBuff), caption: 'Selv. Sacrifício (J)' },
      { svg: fit(dagger, 0.92, -1.4, 1) + star + disc(ICON.defenseBuff), caption: 'Selv. Sacrifício (Q)' },
      { svg: ICON.guard, caption: 'Pôr 1 K (sem nº)' },
      { svg: ICON.guard + count(2), caption: 'Pôr 2 K (com nº)' },
      { svg: ICON.guard + count(3), caption: 'Pôr 3 K (com nº)' },
    ],
  },
};
const targets = (dir, title, fn, withK = true) => ({
  title,
  tone: 'papel',
  items: [
    ...(withK ? [{ svg: fn(zoneOf.K), caption: 'o K da Guarda' }] : []),
    { svg: fn(zoneOf.J), caption: 'um J (Bônus de ataque)' },
    { svg: fn(zoneOf.Q), caption: 'uma Q (Bônus de defesa)' },
    { svg: fn(zoneOf.J) + star, caption: 'o Selvagem (como J)' },
  ],
});
const TARGETS = {
  'alvos-a-mira': targets('a', 'Alvos · a: a mira', aim),
  'alvos-b-golpe-armadilha': targets('b', 'Alvos · b: o golpe (Armadilha)', strikeTrap),
  'alvos-b-golpe-sacrificio': targets('b', 'Alvos · b: o golpe (Sacrifício)', strikeSacrifice, false),
  'alvos-c-riscado': targets('c', 'Alvos · c: riscado', crossed),
};

// ---------------------------------------------------------------------------------------------------------------- o roteiro
const DEVICES = [
  { name: 'celular', viewport: { width: 390, height: 844 } },
  { name: 'pc', viewport: { width: 1366, height: 900 } },
];
const browser = await chromium.launch();
const newPage = async (viewport) => {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [{ name: 'coringa:abertura', value: 'pular' }] }] },
  });
  const page = await context.newPage();
  await page.goto(URL_TREINO);
  return page;
};
const equip = (page) => page.getByRole('region', { name: 'Equipar' });
const bar = (page) => page.getByRole('region', { name: 'Ações' });
const shot = async (page, name, clip) => {
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/${name}.png`, ...(clip ? { clip } : {}) });
  console.log(`foto ${name}`);
};
const bottomClip = async (page) => {
  const box = await page.locator('[data-painel]').first().boundingBox();
  const vp = page.viewportSize();
  const top = Math.max(0, box.y - 180);
  return { x: 0, y: top, width: vp.width, height: Math.min(vp.height - top, box.height + 200) };
};

/** A linha do Equipar: em que larguras o Desfazer e o Recomeçar ficam em linhas diferentes. */
async function sweep(page, label) {
  const broken = [];
  for (let w = 1024; w <= 1600; w += 16) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(60);
    const tops = await page.evaluate(() =>
      ['Desfazer', 'Recomeçar'].map((n) => document.querySelector(`[data-botoes-principais] button[aria-label="${n}"]`)?.getBoundingClientRect().top ?? -1),
    );
    if (Math.abs(tops[0] - tops[1]) > 2) broken.push(w);
  }
  const line = `${label}: quebra em ${broken.length ? `${broken[0]}…${broken.at(-1)} px (maior largura que quebra: ${Math.max(...broken)})` : 'nenhuma largura entre 1024 e 1600'}`;
  console.log(line);
  return line;
}

const report = [];
for (const { name, viewport } of DEVICES) {
  // 1. O Equipar: uma carta já posta (o Desfazer e o Recomeçar ativos), hoje e com o quadrado; depois o Confirmar largo.
  const page = await newPage(viewport);
  const destinations = equip(page).getByRole('list', { name: 'Destinos' });
  await destinations.getByRole('button').first().click();
  await shot(page, `${name}-equipar-hoje`);
  await shot(page, `zoom-${name}-equipar-hoje`, await bottomClip(page));
  await page.evaluate(squareSeals);
  await shot(page, `${name}-equipar-quadrado`);
  await shot(page, `zoom-${name}-equipar-quadrado`, await bottomClip(page));
  while (await destinations.isVisible()) await destinations.getByRole('button').first().click();
  await shot(page, `${name}-equipar-confirmar-quadrado`);
  await shot(page, `zoom-${name}-equipar-confirmar-quadrado`, await bottomClip(page));
  if (name === 'pc') {
    report.push(await sweep(page, 'Confirmar largo, com o quadrado'));
    const fresh = await newPage(viewport);
    const d2 = equip(fresh).getByRole('list', { name: 'Destinos' });
    await d2.getByRole('button').first().click();
    report.push(await sweep(fresh, 'Destinos, hoje (selos de 44 px)'));
    await fresh.evaluate(squareSeals);
    report.push(await sweep(fresh, 'Destinos, com o quadrado'));
    while (await d2.isVisible()) await d2.getByRole('button').first().click();
    report.push(await sweep(fresh, 'Confirmar largo, com o quadrado (2)'));
    await fresh.context().close();
    const fresh2 = await newPage(viewport);
    const d3 = equip(fresh2).getByRole('list', { name: 'Destinos' });
    await d3.getByRole('button').first().click();
    while (await d3.isVisible()) await d3.getByRole('button').first().click();
    report.push(await sweep(fresh2, 'Confirmar largo, hoje'));
    await fresh2.context().close();
    await page.setViewportSize(viewport);
  }

  // 2. Até a sua vez numa rodada de Ataque, e os quadros no meio da barra.
  await equip(page).getByRole('button', { name: 'Confirmar', exact: true }).click();
  const deadline = Date.now() + 90_000;
  const mine = bar(page).getByRole('button', { name: /^(Atacar(?! primeiro| em segundo)|Encerrar turno)/ });
  while (!(await mine.first().isVisible())) {
    if (Date.now() > deadline) throw new Error('a sua vez no Ataque não chegou');
    const tries = [
      equip(page).getByRole('list', { name: 'Destinos' }).getByRole('button').first(),
      equip(page).getByRole('button', { name: 'Confirmar', exact: true }),
      page.getByRole('region', { name: 'Escolha da ordem' }).getByRole('button').first(),
      page.getByRole('region', { name: 'Janela da Ressurreição' }).getByRole('button', { name: 'Guardar', exact: true }),
      bar(page).getByRole('button', { name: 'Passar', exact: true }),
    ];
    let moved = false;
    for (const t of tries) {
      if ((await t.isVisible().catch(() => false)) && (await t.isEnabled().catch(() => false))) {
        await t.click({ timeout: 2000 }).then(() => (moved = true), () => {});
        if (moved) break;
      }
    }
    if (!moved) await page.waitForTimeout(150);
  }
  for (const [key, spec] of Object.entries({ ...PLAYS, ...TARGETS })) {
    await page.evaluate(board, spec);
    await shot(page, `${name}-${key}`);
    await shot(page, `zoom-${name}-${key}`, await bottomClip(page));
  }
  await page.context().close();
}
await browser.close();
writeFileSync(`${out}/quebra-de-linha.txt`, `${report.join('\n')}\n`);
console.log(report.join('\n'));
