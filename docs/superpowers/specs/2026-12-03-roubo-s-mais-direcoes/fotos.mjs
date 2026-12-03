// As fotos das direções da fusão do Roubo S+ (spec 2026-12-03-roubo-s-mais-design.md §8). A partida é o golden `random-0` (`fixture.json`,
// você é o p1): no passo 112 você tem A♦, Selvagem e A♣ na mão, e o Bot tem J♠ e J♦ nos Bônus de Ataque e Q♥ e Q♠ nos de Defesa. O Roubo S+
// leva o J♦. Cada direção é desenhada por cima da mesa de hoje em 3 quadros (subir, fundir, colidir); o quadro final (o J♦ equipado nos seus
// Bônus de Ataque) é o mesmo para as três. Pede o dev server da web (`pnpm dev:web`). Uso: `node fotos.mjs`.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('D:/andr3/jogo-coringa/packages/web/package.json');
const { chromium } = require('@playwright/test');
const here = new URL('.', import.meta.url);
const out = decodeURIComponent(here.pathname).replace(/^\/([A-Z]:)/, '$1');
const games = JSON.parse(readFileSync(new URL('fixture.json', here), 'utf8'));
games[0].date = Date.now();
const fixture = JSON.stringify(games);
const ACES = ['b1-ouros-A', 'b1-paus-A'];
const TARGET = 'b2-ouros-J';

/** Desenha o quadro `frame` (1 subir, 2 fundir, 3 colidir, 4 final) da direção `dir`. Roda no navegador. */
function draw({ dir, frame, aces, target }) {
  document.querySelectorAll('[data-foto]').forEach((el) => el.remove());
  document.querySelectorAll('[data-foto-oculta]').forEach((el) => {
    el.style.opacity = '';
    el.removeAttribute('data-foto-oculta');
  });
  const GOLD = 'var(--color-ouro)';
  const INK = 'var(--color-tinta)';
  const PAPER = 'var(--color-papel)';
  const el = (id) => document.querySelector(`[data-card-id="${id}"]`);
  const rect = (node) => node.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.dataset.foto = '';
  layer.style.cssText = 'position:fixed;inset:0;z-index:9999;pointer-events:none';
  document.body.append(layer);
  const hide = (node, opacity = '0') => {
    node.style.opacity = opacity;
    node.setAttribute('data-foto-oculta', '');
  };
  /** Uma cópia da carta `node`, com o centro em (cx, cy), escala e giro; `extra` vai no estilo. */
  const copy = (node, cx, cy, { scale = 1, rotate = 0, flip = 1, extra = '' } = {}) => {
    const r = rect(node);
    const c = node.cloneNode(true);
    c.removeAttribute('data-card-id');
    c.removeAttribute('data-foto-oculta');
    c.style.opacity = '1';
    c.style.cssText += `;position:fixed;margin:0;left:${cx - r.width / 2}px;top:${cy - r.height / 2}px;width:${r.width}px;height:${r.height}px;` +
      `transform:rotate(${rotate}deg) scale(${scale * flip},${scale});transform-origin:50% 50%;opacity:1;${extra}`;
    layer.append(c);
    return c;
  };
  const svg = (inner, x, y, w, h, vb = `0 0 ${w} ${h}`) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', vb);
    s.setAttribute('width', w);
    s.setAttribute('height', h);
    s.style.cssText = `position:fixed;left:${x}px;top:${y}px;overflow:visible`;
    s.innerHTML = inner;
    layer.append(s);
    return s;
  };
  /** O selo "S+" de ouro, com o centro em (cx, cy) e diâmetro d. */
  const seal = (cx, cy, d) =>
    svg(
      `<circle cx="20" cy="20" r="18" fill="${INK}" stroke="${GOLD}" stroke-width="3"/>` +
        `<text x="20" y="26.5" text-anchor="middle" font-family="inherit" font-weight="900" font-size="17" fill="${GOLD}">S+</text>`,
      cx - d / 2, cy - d / 2, d, d, '0 0 40 40',
    );

  const [a1, a2] = aces.map(el);
  const hit = el(target);
  const r1 = rect(a1);
  const r2 = rect(a2);
  const rt = rect(hit);
  const w = r1.width;
  const h = r1.height;
  // Onde os Ases sobem: acima da mão, no meio entre os dois.
  const midX = (r1.left + r2.right) / 2;
  const lift = Math.min(h * 1.1, r1.top - 40);
  const upY = r1.top + h / 2 - lift;
  const mobile = window.innerWidth < 768;
  // A carta fundida, no quadro 3, chega quase ao alvo: escala do alvo, um pouco maior.
  const hitScale = Math.max((rt.height * 1.7) / h, 0.45);
  const slotOf = () => {
    const zone = document.querySelector('[data-soltar="buffs:ATK"]');
    const boxes = [...zone.querySelectorAll('*')].map((n) => n.getBoundingClientRect()).filter((b) => b.width > rt.width * 0.8 && b.width < rt.width * 2 && b.height > rt.height * 0.8 && b.height < rt.height * 1.6);
    const b = boxes.sort((x, y) => y.right - x.right)[0] ?? zone.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  };
  const tx = rt.left + rt.width / 2;
  const ty = rt.top + rt.height / 2;

  if (frame === 4) {
    // O final, igual nas três: o J♦ no fim dos seus Bônus de Ataque, e os Ases no cemitério.
    const slot = slotOf();
    hide(hit, '0.18');
    copy(hit, slot.x, slot.y, { extra: `box-shadow:0 0 0 2px ${GOLD}` });
    hide(a1);
    hide(a2);
    const grave = document.querySelector('[data-cemiterio]');
    if (grave) {
      const g = rect(grave);
      copy(a2, g.right - rt.width * 0.9, g.top + g.height / 2, { scale: rt.width / w });
    }
    return;
  }

  // Quadro 1 (subir): os dois Ases saem da mão e sobem. O lugar deles na mão fica vazio.
  if (frame === 1) {
    hide(a1, '0.15');
    hide(a2, '0.15');
    if (dir === 'b') {
      // Leque: abrem a partir de um pino comum, embaixo.
      copy(a1, midX - w * 0.28, upY, { rotate: -16 });
      copy(a2, midX + w * 0.28, upY, { rotate: 16 });
    } else if (dir === 'c') {
      // Carimbo: sobem já quase empilhados.
      copy(a1, midX - w * 0.12, upY + 4, { rotate: -4 });
      copy(a2, midX + w * 0.12, upY - 4, { rotate: 5 });
    } else {
      // Lâmina: sobem lado a lado, retos, com o rastro de ouro de onde saíram.
      copy(a1, midX - w * 0.6, upY);
      copy(a2, midX + w * 0.6, upY);
    }
    // O rastro da subida: dois traços finos de ouro, da mão até a carta.
    for (const [r, dx] of [[r1, dir === 'a' ? -0.6 : -0.2], [r2, dir === 'a' ? 0.6 : 0.2]]) {
      const x0 = r.left + r.width / 2;
      const y0 = r.top + r.height / 2;
      const x1 = midX + w * dx;
      const y1 = upY + h / 2;
      svg(`<path d="M${x0} ${y0} L${x1} ${y1}" stroke="${GOLD}" stroke-width="2" stroke-dasharray="3 5" stroke-linecap="round" opacity=".8"/>`, 0, 0, window.innerWidth, window.innerHeight);
    }
    return;
  }

  hide(a1, '0.15');
  hide(a2, '0.15');
  if (frame === 2) {
    if (dir === 'a') {
      // Lâmina: os dois encaixam, sobrepostos até a metade, e o selo S+ de ouro aparece na emenda.
      copy(a1, midX - w * 0.18, upY);
      copy(a2, midX + w * 0.18, upY, { extra: `box-shadow:0 0 0 3px ${GOLD}` });
      seal(midX, upY - h * 0.38, w * 0.5);
    } else if (dir === 'b') {
      // Leque que fecha: uma carta só, no meio da meia volta (de lado), com a borda de ouro.
      copy(a2, midX, upY, { flip: 0.22, extra: `box-shadow:0 0 0 3px ${GOLD}` });
      svg(
        `<path d="M${-w * 0.9} 0 A ${w * 0.9} ${h * 0.25} 0 0 0 ${w * 0.9} 0" fill="none" stroke="${GOLD}" stroke-width="2.5" stroke-linecap="round"/>` +
          `<path d="M${w * 0.9 - 8} -6 L${w * 0.9} 0 L${w * 0.9 - 9} 4" fill="none" stroke="${GOLD}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
        midX, upY + h * 0.55, 1, 1, '0 0 1 1',
      );
    } else {
      // Carimbo: empilhados, e o aro de ouro fecha em volta dos dois.
      copy(a1, midX - 3, upY + 3, { rotate: -2 });
      copy(a2, midX + 3, upY - 3, { rotate: 2 });
      const d = Math.hypot(w, h) * 1.02;
      svg(
        `<circle cx="${d / 2}" cy="${d / 2}" r="${d / 2 - 3}" fill="none" stroke="${GOLD}" stroke-width="4" stroke-dasharray="${d * 2.4} ${d * 0.75}" stroke-linecap="round" transform="rotate(-60 ${d / 2} ${d / 2})"/>`,
        midX - d / 2, upY - d / 2, d, d,
      );
    }
    return;
  }

  // Quadro 3 (colidir): a carta fundida bate no J♦ do Bot, que dá um tranco na direção dos seus Bônus; a seta tracejada mostra para onde ele vai.
  const { x: destX, y: destY } = slotOf();
  hide(hit, '0.12');
  // O J♦ deslocado pelo golpe, um pouco na direção do destino.
  const vx = destX - tx;
  const vy = destY - ty;
  const len = Math.hypot(vx, vy) || 1;
  const jx = tx + (vx / len) * rt.height * 0.35;
  const jy = ty + (vy / len) * rt.height * 0.35;
  copy(hit, jx, jy, { rotate: 10, extra: `box-shadow:0 0 0 2px ${GOLD}` });
  svg(
    `<path d="M${jx} ${jy} Q ${(jx + destX) / 2 - (mobile ? 40 : 90)} ${(jy + destY) / 2} ${destX} ${destY}" fill="none" stroke="${PAPER}" stroke-width="2.5" stroke-dasharray="6 6" stroke-linecap="round"/>` +
      `<circle cx="${destX}" cy="${destY}" r="5" fill="${GOLD}"/>`,
    0, 0, window.innerWidth, window.innerHeight,
  );
  // A carta fundida chegando: de onde ela vem (de baixo, do lado da mão).
  const fromX = tx - (vx / len) * rt.height * 0.9;
  const fromY = ty - (vy / len) * rt.height * 0.9 + rt.height * 0.3;
  if (dir === 'a') {
    // Lâmina: reta, com linhas de velocidade atrás e o selo S+ no canto.
    for (const k of [0.35, 0.6, 0.85]) {
      svg(
        `<path d="M${fromX + (fromX - tx) * k} ${fromY + (fromY - ty) * k + (k - 0.6) * 14} L${fromX + (fromX - tx) * (k + 0.45)} ${fromY + (fromY - ty) * (k + 0.45) + (k - 0.6) * 14}" stroke="${GOLD}" stroke-width="2" stroke-linecap="round" opacity=".85"/>`,
        0, 0, window.innerWidth, window.innerHeight,
      );
    }
    const c = copy(a2, fromX, fromY, { scale: hitScale, rotate: -12 });
    const cr = c.getBoundingClientRect();
    seal(cr.right - 4, cr.top + 4, rt.width * 0.55);
  } else if (dir === 'b') {
    // Leque: girando (o arco do giro) e batendo de quina.
    copy(a2, fromX, fromY, { scale: hitScale, rotate: -38, extra: `box-shadow:0 0 0 3px ${GOLD}` });
    const r = rt.height * 0.9;
    svg(
      `<path d="M${fromX - r} ${fromY} A ${r} ${r} 0 0 1 ${fromX} ${fromY - r}" fill="none" stroke="${GOLD}" stroke-width="2.5" stroke-linecap="round"/>` +
        `<path d="M${fromX + r} ${fromY} A ${r} ${r} 0 0 1 ${fromX} ${fromY + r}" fill="none" stroke="${GOLD}" stroke-width="2.5" stroke-linecap="round"/>`,
      0, 0, window.innerWidth, window.innerHeight,
    );
  } else {
    // Carimbo: cai de cima sobre o alvo, maior, com o aro de ouro batendo na mesa.
    copy(a2, tx, ty - rt.height * 0.25, { scale: hitScale * 1.1, rotate: -6, extra: 'box-shadow:0 10px 0 rgba(0,0,0,.25)' });
    const d = rt.height * 2.1;
    svg(
      `<circle cx="${d / 2}" cy="${d / 2}" r="${d / 2 - 3}" fill="none" stroke="${GOLD}" stroke-width="4"/>` +
        Array.from({ length: 8 }, (_, i) => {
          const ang = (i / 8) * Math.PI * 2;
          const r0 = d / 2 + 4;
          const r1 = d / 2 + 14;
          return `<path d="M${d / 2 + Math.cos(ang) * r0} ${d / 2 + Math.sin(ang) * r0} L${d / 2 + Math.cos(ang) * r1} ${d / 2 + Math.sin(ang) * r1}" stroke="${GOLD}" stroke-width="3" stroke-linecap="round"/>`;
        }).join(''),
      tx - d / 2, ty - d / 2, d, d,
    );
  }
  // Os traços do impacto, curtos, em volta do ponto do golpe (sem clarão: nenhuma inversão de tela).
  const ix = (tx + fromX) / 2 + (tx - fromX) * 0.25;
  const iy = (ty + fromY) / 2 + (ty - fromY) * 0.25;
  if (dir !== 'c') {
    svg(
      Array.from({ length: 6 }, (_, i) => {
        const ang = (i / 6) * Math.PI * 2 + 0.3;
        return `<path d="M${ix + Math.cos(ang) * 10} ${iy + Math.sin(ang) * 10} L${ix + Math.cos(ang) * 22} ${iy + Math.sin(ang) * 22}" stroke="${PAPER}" stroke-width="3" stroke-linecap="round"/>`;
      }).join(''),
      0, 0, window.innerWidth, window.innerHeight,
    );
  }
}

/** Os três ícones candidatos do botão, num quadro de papel como o `TileButton`. Roda no navegador. */
function icons() {
  document.querySelectorAll('[data-foto]').forEach((el) => el.remove());
  const GOLD = 'var(--color-ouro)';
  const INK = 'var(--color-tinta)';
  const PAPER = 'var(--color-papel)';
  const card = (x, y, rot, extra = '') =>
    `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-9" y="-12.5" width="18" height="25" rx="2.2" fill="${PAPER}" stroke="${INK}" stroke-width="1.8"/>` +
    `<text x="0" y="5" text-anchor="middle" font-weight="900" font-size="13" fill="${INK}">A</text>${extra}</g>`;
  const sealS = (x, y, r) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="${GOLD}" stroke-width="1.8"/><text x="${x}" y="${y + r * 0.42}" text-anchor="middle" font-weight="900" font-size="${r * 1.05}" fill="${GOLD}">S+</text>`;
  const ICONS = {
    a: card(20, 21, 0) + card(28, 21, 0) + sealS(33, 9, 7.5),
    b: card(18, 22, -16) + card(30, 22, 16) + `<path d="M12 37 A 14 5 0 0 0 36 37" fill="none" stroke="${GOLD}" stroke-width="2" stroke-linecap="round"/>`,
    c: `<circle cx="24" cy="24" r="20" fill="none" stroke="${GOLD}" stroke-width="2.6"/>` + card(22, 24, -4) + card(26, 23, 4),
  };
  const box = document.createElement('div');
  box.dataset.foto = '';
  box.style.cssText = `position:fixed;left:16px;top:16px;z-index:9999;display:flex;gap:16px;padding:16px;background:${INK};border-radius:10px`;
  for (const dir of ['a', 'b', 'c']) {
    const tile = document.createElement('div');
    tile.style.cssText = `display:grid;justify-items:center;gap:6px;color:${PAPER};font-weight:700;font-size:13px`;
    tile.innerHTML =
      `<div style="width:76px;height:76px;display:grid;place-items:center;background:${INK};border:2px solid ${PAPER};border-radius:10px">` +
      `<svg viewBox="0 0 48 48" width="58" height="58">${ICONS[dir]}</svg></div><span>(${dir})</span>`;
    box.append(tile);
  }
  document.body.append(box);
  return box.getBoundingClientRect().toJSON();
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
  await page.goto('http://localhost:5173/partidas/roubo-s-mais');
  await page.getByRole('combobox', { name: 'Rodada' }).selectOption('25');
  const next = page.getByRole('button', { name: 'Próximo passo' });
  for (let i = 0; i < 20; i++) {
    const text = (await page.getByText(/^Passo \d+ de \d+$/).textContent()) ?? '';
    if (Number(/^Passo (\d+)/.exec(text)?.[1]) >= 112) break;
    await next.click();
  }
  await page.waitForTimeout(6000);
  // No celular a mesa rola: os Ases (embaixo) e o J♦ do Bot (em cima) precisam caber juntos; a foto é da página inteira.
  const full = vp.name === 'celular';
  await page.screenshot({ path: `${out}/${vp.name}-0-hoje.png`, fullPage: full });
  for (const dir of ['a', 'b', 'c']) {
    for (const frame of [1, 2, 3]) {
      await page.evaluate(draw, { dir, frame, aces: ACES, target: TARGET });
      await page.waitForTimeout(100);
      await page.screenshot({ path: `${out}/${vp.name}-${dir}-${frame}.png`, fullPage: full });
    }
  }
  await page.evaluate(draw, { dir: 'a', frame: 4, aces: ACES, target: TARGET });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${out}/${vp.name}-4-final.png`, fullPage: full });
  await page.evaluate(() => {
    document.querySelectorAll('[data-foto]').forEach((el) => el.remove());
    document.querySelectorAll('[data-foto-oculta]').forEach((el) => (el.style.opacity = ''));
  });
  if (vp.name === 'pc') {
    const box = await page.evaluate(icons);
    await page.screenshot({ path: `${out}/icones.png`, clip: { x: box.x, y: box.y, width: box.width, height: box.height } });
  }
  await page.close();
}
await browser.close();
console.log('fotos em', out);
