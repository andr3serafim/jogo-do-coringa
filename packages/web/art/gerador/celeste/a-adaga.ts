/**
 * Raça Celestial, a relíquia do A: a Adaga do Eclipse (faixa 3). Na guarda, um sol negro com o anel de fogo e a coroa de luz, no instante em que o
 * primeiro raio escapa; dele saem os braços em meia-lua, o punho trançado com a ametista no pomo e a lâmina reta de duas águas, com um sulco de
 * obsidiana onde correm as estrelas. A única luz da cena é a do eclipse.
 */
import { between, blurs, f, group, motes, rng, star8, type CardSpec, type Pt } from '../lib.ts';
import { el, round, spine, type Knot } from '../egito/comum.ts';
import { dome, rod, type Scene } from '../armadura.ts';
import { type Vec } from '../pelo.ts';
import { bench } from '../talha.ts';
import { blend, fbm, GOLD, mist, moonstone, sea, SILVER, vault } from './comum.ts';

const P = 'ca';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const path = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');

/** O sol negro da guarda, e o eixo: `t` desce para a ponta, `n` vai para a direita de quem olha. */
const HUB: Pt = [157, 150];
const AXIS = ((): { t: Pt; n: Pt } => { const l = Math.hypot(-26, 198); const [x, y] = [-26 / l, 198 / l]; return { t: [x, y], n: [y, -x] }; })();
const LONG = 196;
const at = (q: number, s = 0): Pt => [HUB[0] + AXIS.t[0] * q + AXIS.n[0] * s, HUB[1] + AXIS.t[1] * q + AXIS.n[1] * s];
const local = (x: number, y: number): { q: number; s: number } => { const [a, b] = [x - HUB[0], y - HUB[1]]; return { q: a * AXIS.t[0] + b * AXIS.t[1], s: a * AXIS.n[0] + b * AXIS.n[1] }; };

/** O que o metal reflete: a noite roxa e, em volta, o clarão do eclipse. */
const TOTALITY: Scene = {
  sky: [0.2, 0.14, 0.4],
  ground: [0.3, 0.16, 0.36],
  horizon: 0.6,
  windows: [
    { dir: [-0.62, -0.46, 0.62], wide: 0.6, color: [1.7, 1.62, 1.9] },
    { dir: [0.4, -0.8, 0.4], wide: 0.6, color: [1.4, 0.86, 0.4] },
    { dir: [0.74, 0.1, 0.5], wide: 0.6, color: [1, 0.96, 1.4] },
  ],
};
const GILT = { ...GOLD, tint: [1, 0.66, 0.22] as Vec, matte: 0.3, scene: { sky: [0.44, 0.27, 0.2], ground: [0.4, 0.16, 0.12], horizon: 0.7, windows: [{ dir: [-0.5, -0.56, 0.62], wide: 0.5, color: [2.7, 2.2, 1.5] }, { dir: [0.5, 0.7, 0.4], wide: 0.6, color: [1, 0.5, 0.5] }] } as Scene };

function draw() {
  const r = rng(9201);
  const sky = vault(P, {
    sky: [[0, '#05020e'], [0.3, '#0e0626'], [0.6, '#1c0c40'], [0.8, '#241046'], [1, '#080414']],
    glow: { at: HUB, reach: 200, stops: [[0, '#ffd890', 0.7], [0.18, '#e08a50', 0.44], [0.42, '#8a3a80', 0.3], [0.75, '#40206a', 0.12], [1, '#1a0c3a', 0]] },
    nebula: { at: [150, 200], deg: 24, mist: [0.5, 0.26, 0.7], thread: [0.9, 0.56, 0.7], wide: 90, o: 0.3 },
    zones: 'vmc', seed: 12, stars: 170, floor: 340, dark: '#04020c',
  });
  const shop = bench(P, { scene: TOTALITY });
  const mottle = fbm(57, 4);
  const around = (a: number, q: number): Pt => [HUB[0] + Math.cos(a) * q, HUB[1] + Math.sin(a) * q];

  // ---- a coroa de luz: línguas compridas e fiapos, mais fortes para os lados
  const RIM = 23;
  let [flames, wisps] = ['', ''];
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + between(r, -0.05, 0.05);
    const long = RIM + (i % 3 ? between(r, 16, 38) : between(r, 44, 78));
    const w = between(r, 0.05, 0.1);
    const lean = between(r, -0.12, 0.12);
    const [p0, p1, tip] = [around(a - w, RIM - 2), around(a + w, RIM - 2), around(a + lean, long)];
    const [c0, c1] = [around(a - w * 0.5, RIM + (long - RIM) * 0.4), around(a + w * 0.5, RIM + (long - RIM) * 0.4)];
    flames += `M${p0.map(f).join(' ')}Q${c0.map(f).join(' ')} ${tip.map(f).join(' ')}Q${c1.map(f).join(' ')} ${p1.map(f).join(' ')}Z`;
  }
  for (let i = 0; i < 150; i++) { const a = r() * Math.PI * 2; const long = RIM + between(r, 20, 96) * (0.6 + 0.4 * Math.abs(Math.cos(a - 0.2))); const b = a + between(r, -0.1, 0.1); wisps += path([around(a, RIM), around((a + b) / 2 + 0.03 * Math.sin(i), (RIM + long) / 2), around(b, long)]); }

  // ---- as órbitas: três círculos finos de ouro, com os astros alinhados
  const orbit = [104, 122, 140].map((q) => round(HUB[0], HUB[1], q, q)).join('');
  const PLANETS = [[104, 2.62, 3.2], [122, 0.62, 2.6], [140, 2.3, 2.2], [104, 0.2, 1.8], [140, 0.9, 3], [122, 2.95, 2]] as const;
  const planets = PLANETS.map(([q, a, s]) => { const [x, y] = around(a, q); return `<circle cx="${f(x)}" cy="${f(y)}" r="${s}" fill="url(#${P}-astro)"/><circle cx="${f(x)}" cy="${f(y)}" r="${s + 1.8}" fill="none" stroke="#e8b060" stroke-opacity=".5" stroke-width=".4"/>`; }).join('');

  // ---- a lâmina: quatro faces e o sulco de obsidiana
  const wide = (q: number): number => { const u = clamp((q - 22) / (LONG - 22)); return u < 0.07 ? 14 : u < 0.34 ? 14 + 6.6 * Math.sin(((u - 0.07) / 0.27) * Math.PI * 0.5) : 20.6 * (1 - ((u - 0.34) / 0.66) ** 1.7) + 0.2; };
  const rows = Array.from({ length: 100 }, (_, i) => 18 + (i / 99) * (LONG - 18));
  const leaf = `${path([...rows.map((q) => at(q, wide(q))), ...[...rows].reverse().map((q) => at(q, -wide(q)))])}Z`;
  const near = (q: number): number => Math.exp(-(q - 20) / 19);
  const blade = shop.carve(leaf, {
    ...SILVER, matte: 0.62, own: 0.36,
    form: (x, y) => { const { q, s } = local(x, y); const w = wide(q); const k = Math.abs(s) / w; const h = k < 0.6 ? k * 0.3 : 0.18 + (k - 0.6) * 1.4; return -h * w; },
    tint: (x, y) => {
      const { q, s } = local(x, y);
      const k = s / wide(q);
      const streak = clamp(0.5 + 1.5 * Math.sin(q / 10.5 - s * 0.17 + 1.2 * Math.sin(q / 27)));
      const face: Vec = k < -0.6 ? blend([0.5, 0.48, 0.86], [0.84, 0.82, 1], streak) : k < 0 ? blend([0.8, 0.78, 0.98], [1, 1, 1], streak) : k < 0.6 ? blend([0.17, 0.1, 0.4], [0.42, 0.32, 0.8], streak) : blend([0.74, 0.72, 1], [1, 1, 1], streak);
      return blend(face, [1, 0.62, 0.24], 0.66 * near(q));
    },
    glow: (x, y) => { const e = 0.3 * near(local(x, y).q); return [e * 1.5, e * 0.86, e * 0.34]; },
    bevel: 0.7, lip: 0.4, z: 10, step: 0.95, tones: 5, drop: 0, edge: 0.6, open: () => 1.14,
  });
  const line = (from: number, to: number, side: (q: number) => number): string => path(Array.from({ length: 50 }, (_, i) => { const q = from + ((to - from) * i) / 49; return at(q, side(q)); }));
  const bevels = line(24, LONG - 5, (q) => wide(q) * 0.6) + line(24, LONG - 5, (q) => -wide(q) * 0.6);
  const edges = line(24, LONG - 1, (q) => wide(q) - 0.6) + line(24, LONG - 1, (q) => 0.6 - wide(q));
  const FULL = 128;
  const trough = (q: number): number => 4.4 * Math.min(1, (FULL - q) / 26) ** 0.7;
  const slot = Array.from({ length: 50 }, (_, i) => 26 + (i / 49) * (FULL - 26));
  const fuller = `${path([...slot.map((q) => at(q, trough(q))), ...[...slot].reverse().map((q) => at(q, -trough(q)))])}Z`;
  const runes = [40, 53, 66, 79, 92, 103].map((q, i) => { const [x, y] = at(q); return i % 2 ? round(x, y, 1.5, 1.5) : star8(x, y, 4 - i * 0.24, 0.9, 4); }).join('');
  const chased =
    el(bevels, 'fill="none" stroke="#160a36" stroke-opacity=".55" stroke-width=".7"') + el(bevels, 'fill="none" stroke="#fff" stroke-opacity=".75" stroke-width=".6" transform="translate(-.6 .2)"') +
    el(fuller, `fill="#0a0418" stroke="#f0b04a" stroke-width="1"`) + el(line(28, FULL - 14, (q) => -trough(q) + 1), 'fill="none" stroke="#a890ff" stroke-opacity=".6" stroke-width=".6"') +
    el(runes, `fill="#ffb84a" filter="url(#${P}-b1)"`) + el(runes, 'fill="#ffe6a8"') + el(line(FULL + 2, LONG - 4, () => 0), 'fill="none" stroke="#fff" stroke-opacity=".9" stroke-width=".8"') + el(edges, 'fill="none" stroke="#fff" stroke-opacity=".95" stroke-width=".8"');

  // ---- os braços da guarda: uma meia-lua de ouro que se fecha para a lâmina
  const arm = (s: 1 | -1): string => {
    const ks = spine([at(-2, s * 16), at(-7, s * 30), at(-2, s * 44), at(13, s * 53), at(27, s * 53)], 60);
    const w = (u: number): number => 7 * (1 - u ** 2.4) ** 0.8 * (0.86 + 0.14 * Math.sin(u * Math.PI)) + 0.2;
    const body = shop.strap(ks, w, { ...GILT, form: (x, y) => { let [best, q, u] = [1e9, 0, 0]; for (const k of ks) { const d = (k.p[0] - x) ** 2 + (k.p[1] - y) ** 2; if (d < best) [best, q, u] = [d, (x - k.p[0]) * k.n[0] + (y - k.p[1]) * k.n[1], k.u]; } const h = q / (w(u) + 0.4); return 5.6 * Math.sqrt(Math.max(0.03, 1 - h * h)) - 0.9 * Math.exp(-(((Math.abs(h) - 0.55) / 0.1) ** 2)); }, bevel: 0.8, lip: 0.5, z: 22, step: 0.9, tones: 7, drop: 0.6, fall: [0.6, 2], blur: 'b1', edge: 0.5, glow: (x, y) => { const e = 0.5 * Math.exp(-(Math.hypot(x - HUB[0], y - HUB[1]) - 22) / 12); return [e * 1.5, e * 0.9, e * 0.4]; } });
    const beads = [0.3, 0.46, 0.6].map((u, i) => { const p = ks[Math.round(u * 59)]!.p; const q = 2.3 - i * 0.4; return shop.carve(round(p[0], p[1], q, q), { tint: [0.52, 0.24, 0.9], matte: 0.2, own: 0.7, form: dome(p, [q * 1.05, q * 1.05], q), bevel: 0.2, z: 30, step: 0.7, drop: 0.8, fall: [0.3, 0.8], edge: 0.4 }); }).join('');
    return body + beads;
  };
  const guard = arm(-1) + arm(1);

  // ---- o punho: couro roxo com fio de ouro trançado, os anéis e o pomo com a ametista
  const pole = (from: number, to: number, n = 60): Knot[] => spine([at(from), at((from + to) / 2), at(to)], n);
  const swell = (u: number): number => 7 + 1.5 * Math.sin(u * Math.PI);
  const grip = shop.strap(pole(-90, -26), swell, { tint: (x, y) => blend([0.13, 0.05, 0.3], [0.3, 0.13, 0.56], mottle(x / 4, y / 4) + 0.5), matte: 0.5, own: 0.3, form: rod(pole(-90, -26), () => 8.6), z: 8, step: 0.95, tones: 4, drop: 0 });
  let wraps = '';
  for (const s of [1, -1] as const) for (let q = -92; q < -30; q += 10.4) wraps += shop.strap(spine([at(q, -s * 8), at(q + 5.2, 0), at(q + 10.4, s * 8)], 14), 1.25, { ...GILT, z: 16, step: 0.8, tones: 8, drop: 0.8, fall: [0.4, 1.2], bevel: 0.5, edge: 0.45 });
  const ring = (q: number, half: number, w: number): string => shop.strap(spine([at(q + 1, -half), at(q + 2.6, 0), at(q + 1, half)], 16), w, { ...GILT, z: 22, step: 0.8, tones: 7, drop: 0.8, fall: [0.4, 1.6], bevel: 0.7, edge: 0.5 });
  const fittings = ring(-91, 9, 2.6) + ring(-32, 9.6, 2.6) + ring(-26, 11, 1.8);
  const KNOB = at(-105);
  const cage = shop.carve(round(KNOB[0], KNOB[1], 12.4, 12.4), { ...GILT, form: (x, y) => { const q = Math.hypot(x - KNOB[0], y - KNOB[1]); return 3.6 * Math.sqrt(Math.max(0.03, 1 - ((q - 10.4) / 2.6) ** 2)); }, bevel: 0.7, lip: 0.5, z: 24, step: 0.9, tones: 7, drop: 0, edge: 0.5 });
  const spike = shop.carve(`${path([at(-116, -5), at(-121, -3.4), at(-129), at(-121, 3.4), at(-116, 5)])}Z`, { ...GILT, form: (x, y) => -0.8 * Math.abs(local(x, y).s), bevel: 0.5, z: 20, step: 0.8, tones: 7, drop: 0, edge: 0.5 });
  const amethyst = moonstone(P, 'ametista', KNOB[0], KNOB[1], 8.4, 8.4, { glow: 0.12, tone: ['#fff0ff', '#a85cff', '#2a0a5a'] });
  const studs = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; const p: Pt = [KNOB[0] + Math.cos(a) * 10.4, KNOB[1] + Math.sin(a) * 10.4]; return shop.carve(round(p[0], p[1], 1.2, 1.2), { ...GILT, form: dome(p, [1.3, 1.3], 1.2), bevel: 0.2, z: 30, step: 0.7, drop: 0.7, fall: [0.2, 0.6], edge: 0.4 }); }).join('');

  // ---- o sol negro: a caixa com raios curtos, o anel de fogo e o disco
  const teeth = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2 + 0.1; const [q, w] = [i % 2 ? 34.5 : 41, 0.15]; return shop.carve(`${path([around(a - w, 25), around(a, q), around(a + w, 25)])}Z`, { ...GILT, form: (x, y) => { const [dx, dy] = [x - HUB[0], y - HUB[1]]; return -0.9 * Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)); }, bevel: 0.5, lip: 0.3, z: 28, step: 0.85, tones: 7, drop: 0.7, fall: [0.4, 1.4], edge: 0.5 }); }).join('');
  const bezel = shop.carve(round(HUB[0], HUB[1], 27.6, 27.6), { ...GILT, form: (x, y) => { const q = Math.hypot(x - HUB[0], y - HUB[1]); return 4.4 * Math.sqrt(Math.max(0.03, 1 - ((q - 24.4) / 3.6) ** 2)); }, bevel: 0.8, lip: 0.5, z: 32, step: 0.9, tones: 7, drop: 0.9, fall: [0.6, 2.4], blur: 'b2', glow: (x, y) => { const e = 0.5 * Math.exp(-(Math.hypot(x - HUB[0], y - HUB[1]) - 21) / 2); return [e * 1.5, e * 1.05, e * 0.6]; } });
  const fire = `<circle cx="${HUB[0]}" cy="${HUB[1]}" r="21.4" fill="#fff6dc"/><circle cx="${HUB[0]}" cy="${HUB[1]}" r="21" fill="none" stroke="#ffb040" stroke-width="2.4" filter="url(#${P}-b1)"/><circle cx="${f(HUB[0] - 0.7)}" cy="${f(HUB[1] + 0.8)}" r="18.4" fill="url(#${P}-disco)"/><circle cx="${f(HUB[0] - 0.7)}" cy="${f(HUB[1] + 0.8)}" r="18.4" fill="none" stroke="#ff8a3a" stroke-opacity=".8" stroke-width=".9" filter="url(#${P}-b05)"/>`;
  let craters = '';
  for (let i = 0; i < 16; i++) { const [a, q, s] = [r() * Math.PI * 2, 15 * Math.sqrt(r()), between(r, 0.7, 3)]; const [x, y] = around(a, q); craters += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s)}" ry="${f(s * 0.9)}" fill="#02010a" fill-opacity=".6" stroke="#6a4a9a" stroke-opacity=".34" stroke-width=".4"/>`; }
  const spark = around(-0.86, 20.4);

  // ---- as nuvens, no escuro, com a beira tocada pelo ouro
  const soft = { curl: 0.45, warp: 2.4 };
  const tip = at(LONG);
  const sun = (z: number, k: number): { at: Vec; color: Vec; reach: number } => ({ at: [tip[0] + 10, 292, z], color: [2.6 * k, 1.5 * k, 1.5 * k], reach: 76 });
  const rim = (k: number): { color: Vec; deep: number; at: Pt; reach: number } => ({ color: [1.1 * k, 0.6 * k, 0.6 * k], deep: 3, at: [tip[0] + 10, 300], reach: 80 });
  const far = sea(P, { ...soft, seed: 81, line: (x) => 352 + 6 * Math.sin(x / 28) - 22 * Math.exp(-(((x - 20) / 40) ** 2)) - 18 * Math.exp(-(((x - 284) / 40) ** 2)), size: [7, 23], suns: [sun(-12, 0.7), { dir: [0.3, -0.85, 0.4], color: [0.16, 0.09, 0.26] }], ambient: [0.045, 0.024, 0.1], tint: [0.56, 0.4, 0.74], through: rim(0.4), hush: 0.95 });
  const mid = sea(P, { ...soft, seed: 82, line: (x) => 374 + 6 * Math.sin(x / 23 + 1) - 9 * Math.exp(-(((x - 70) / 40) ** 2)), size: [9, 26], suns: [sun(-10, 0.46), { dir: [0.3, -0.85, 0.4], color: [0.09, 0.05, 0.17] }], ambient: [0.028, 0.015, 0.07], tint: [0.48, 0.34, 0.7], through: rim(0.14), hush: 0.95 });
  const front = sea(P, { ...soft, seed: 83, line: (x) => 400 + 6 * Math.sin(x / 26 + 2.4), size: [10, 28], suns: [sun(-24, 0.22), { dir: [0.3, -0.9, 0.3], color: [0.05, 0.028, 0.1] }], ambient: [0.018, 0.01, 0.05], tint: [0.4, 0.28, 0.62], through: rim(0.05), hush: 0.95 });

  const defs = `
${blurs(P)}${sky.defs}${mist(P, 0.9)}${amethyst.defs}
<radialGradient id="${P}-chama" gradientUnits="userSpaceOnUse" cx="${HUB[0]}" cy="${HUB[1]}" r="104"><stop offset=".2" stop-color="#fffbe8"/><stop offset=".34" stop-color="#ffd68a" stop-opacity=".85"/><stop offset=".56" stop-color="#f0906a" stop-opacity=".4"/><stop offset=".8" stop-color="#a050c0" stop-opacity=".14"/><stop offset="1" stop-color="#6a3ac0" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-disco" cx=".4" cy=".36" r=".72"><stop offset="0" stop-color="#2a1a4a"/><stop offset=".6" stop-color="#0c0620"/><stop offset="1" stop-color="#030108"/></radialGradient>
<radialGradient id="${P}-astro" cx=".36" cy=".34" r=".74"><stop offset="0" stop-color="#fff0c8"/><stop offset=".5" stop-color="#d89048"/><stop offset="1" stop-color="#3a1840"/></radialGradient>
${shop.defs()}`;
  const fundo =
    group(`${P}-fundo-longe`, sky.body + el(orbit, 'fill="none" stroke="#e8b060" stroke-opacity=".2" stroke-width=".6"') + planets) +
    group(`${P}-fundo-meio`, `<circle cx="${HUB[0]}" cy="${HUB[1]}" r="38" fill="#ffc070" fill-opacity=".5" filter="url(#${P}-b12)"/>` + el(flames, `fill="url(#${P}-chama)" filter="url(#${P}-b3)" opacity=".9"`) + el(flames, `fill="url(#${P}-chama)" filter="url(#${P}-b1)" opacity=".55"`) + el(wisps, `fill="none" stroke="url(#${P}-chama)" stroke-width=".7" stroke-linecap="round" filter="url(#${P}-b05)"`) + far);
  const figura =
    group(`${P}-artefato-sombra`, el(leaf, `fill="#c8a8ff" fill-opacity=".5" filter="url(#${P}-b6)"`)) +
    group(`${P}-artefato-corpo`, grip + wraps + spike + cage + studs + amethyst.body + blade + chased + fittings + guard) +
    group(`${P}-artefato-detalhe`, teeth + bezel + fire + craters);
  const efeitos =
    mid + front + `<circle cx="${f(spark[0])}" cy="${f(spark[1])}" r="9" fill="#fff" fill-opacity=".85" filter="url(#${P}-b3)"/>` + el(star8(spark[0], spark[1], 25, 1.5, 4), 'fill="#fffdf0"') + el(star8(tip[0], tip[1], 11, 0.8, 4), 'fill="#fff" fill-opacity=".9"') +
    `<g fill="#ffe0b0">${motes(951, 30, 156, 180, 90, 100, 0.3, 0.9)}</g>${sky.dust}`;
  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const adagaEclipse: CardSpec = {
  deck: 'celeste',
  file: 'a-adaga',
  key: 'A',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A Adaga do Eclipse: uma lâmina reta que desce de um sol negro com a coroa de luz, guarda em meia-lua e uma ametista no pomo.',
  draw,
};
