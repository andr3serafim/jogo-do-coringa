/**
 * Humano 7, a Alta Sacerdotisa (faixa 3). De frente, serena, sob o arco de pedra de um templo. O cabelo platinado longo desce pelos dois lados,
 * soprado de leve; a coroa fina de ouro com a safira segura o véu, que assenta no rosto e o esconde, com a barra de contas. Atrás da cabeça, a
 * auréola em disco de ouro com os raios finos. O corpete de ouro cravejado de rubis e safiras, a saia de véus de marfim com o debrum de ouro e a
 * faixa bordada no meio, e as mangas de véu, soltas do bracelete para baixo. A mão da direita da carta segura o cajado alto com o orbe-sol aceso;
 * a outra repousa na cintura, com a ponta do véu. Família de cor: ouro, marfim e platina sobre a pedra quente.
 *
 * A luz é o orbe, perto e quente, da direita e de cima; o disco acende as beiras por trás. O lado de cá do marfim fica numa sombra fria.
 */
import { between, blurs, f, group, inCalmZone, rng, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, mix, move, off, place, radial, ramp, ribbon, spine, type Matrix } from '../egito/comum.ts';
import { barrel, disc, dome, fabric, forge, gloves, rod, thorn, type Height, type Metal, type Scene } from '../armadura.ts';
import { hexOf, linearOf, tress, tufts, type Lock, type Part, type Vec } from '../pelo.ts';
import { clay, flesh } from '../escultura.ts';

const P = 'h07';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const pleat = (t: number): number => (Math.cos(t) ** 2 + 0.035) ** 0.4;
const wave = (t: number): number => 0.5 + 0.5 * Math.cos(t);
const HALO: Pt = [150, 128];
const ORB: Pt = [218, 150];

// ---- as luzes: o orbe perto, o disco por trás e a sombra fria do templo
const SCENE: Scene = {
  sky: [0.15, 0.142, 0.19],
  ground: [0.13, 0.08, 0.045],
  horizon: 0.55,
  windows: [
    { dir: [0.6, -0.46, 0.64], wide: 0.74, color: [1.15, 0.86, 0.5] },
    { dir: [-0.74, -0.3, 0.42], wide: 0.86, color: [0.34, 0.34, 0.5] },
  ],
  glows: [{ at: [ORB[0], ORB[1], 34], color: [6.4, 4.5, 2.2], reach: 58, hard: 4 }, { at: [HALO[0], HALO[1], -20], color: [5, 3.3, 1.4], reach: 56, hard: 2 }],
};
/** A luz do véu: a mesma do orbe, mas larga, para o pano fino não manchar. */
const VEIL_SCENE: Scene = { sky: [0.3, 0.27, 0.3], ground: [0.2, 0.14, 0.1], horizon: 0.55, windows: [{ dir: [0.62, -0.3, 0.72], wide: 1.1, color: [1.15, 0.86, 0.52] }, { dir: [-0.7, -0.3, 0.6], wide: 1.1, color: [0.3, 0.28, 0.36] }] };
const GOLD: Metal = { tint: [1.02, 0.66, 0.2], matte: 0.08, own: 0.45 };
const BROCADE: Metal = { tint: [0.5, 0.33, 0.11], matte: 0.62, own: 0.3 };

function draw() {
  const r = rng(707);
  const zones = calm(P, '#0a0706', 0.94, false, 'vmc');
  const dust = film(`${P}-grao`, 7, 0.12);
  const smith = forge(P, { scene: SCENE, metal: GOLD, from: 318, dent: 0.16, gold: ['#fff4cc', '#eeb850', '#7a4a14'], stone: ['#ffc0c8', '#d01838', '#3a0210'] });
  const { plate, gold } = smith;
  let defs0 = '';
  const soft = (d: string, c: string, o: number, blur: string): string => el(d, `fill="${c}" fill-opacity="${o}" filter="url(#${P}-${blur})"`);
  const line = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
  const put = (m: Matrix, x: number, y: number): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  /** Uma pedra lapidada no engaste: rubi (`r`) ou safira (`s`). */
  const jewel = (x: number, y: number, s: number, kind: 'r' | 's'): string =>
    gold(disc(x, y, s + 1.1), 0.7) + el(disc(x, y, s + 0.2), 'fill="#0c0408"') + el(disc(x, y, s), `fill="url(#${P}-${kind === 'r' ? 'rubi' : 'safira'})"`) +
    el(`M${f(x - s * 0.62)} ${f(y - s * 0.1)}L${f(x - s * 0.1)} ${f(y - s * 0.66)}L${f(x + s * 0.2)} ${f(y - s * 0.36)}L${f(x - s * 0.36)} ${f(y + s * 0.1)}Z`, 'fill="#fff" fill-opacity=".85"') + el(`M${f(x + s * 0.1)} ${f(y + s * 0.7)}Q${f(x + s * 0.7)} ${f(y + s * 0.5)} ${f(x + s * 0.7)} ${f(y - s * 0.1)}`, `fill="none" stroke="${kind === 'r' ? '#ff8a94' : '#9ac4ff'}" stroke-width="${f(s * 0.22)}" stroke-opacity=".8"`);
  const trimAlong = (pts: readonly Pt[], w: number, z = 12, drop = 0.7): string => { const ks = spine(pts, 40); return plate(ribbon(ks, () => w), { form: rod(ks, () => w * 1.5, 0.7), bevel: 0.7, lip: 0.8, z, step: 1, drop, fall: [0, 1] }); };

  // ---- a auréola: o aro de ouro, os raios em leque e o miolo aceso
  const [hx, hy] = HALO;
  const ring = (a: number, b: number): string => disc(hx, hy, a) + move(disc(0, 0, b), [-1, 0, 0, 1, hx, hy]);
  const polar = (a: number, d: number): Pt => [hx + Math.cos(a) * d, hy + Math.sin(a) * d];
  let raysA = '', raysB = '';
  const RAYS = 48;
  for (let i = 0; i < RAYS; i++) {
    const a = (i / RAYS) * Math.PI * 2 + 0.01;
    const w = (Math.PI / RAYS) * 0.86;
    const [r0, r1] = [20, i % 2 ? 50.5 : 54.4];
    const [p0, p1, tip] = [polar(a - w * 0.4, r0), polar(a - w, r1 - 5), polar(a, r1)];
    const [q0, q1] = [polar(a + w * 0.4, r0), polar(a + w, r1 - 5)];
    // De cada raio, a face que dá para o orbe é a clara.
    const face = Math.cos(a - Math.PI / 2 - 0.3);
    const [la, lb] = [`M${f(p0[0])} ${f(p0[1])}L${f(p1[0])} ${f(p1[1])}L${f(tip[0])} ${f(tip[1])}L${f(polar(a, r0)[0])} ${f(polar(a, r0)[1])}Z`, `M${f(q0[0])} ${f(q0[1])}L${f(q1[0])} ${f(q1[1])}L${f(tip[0])} ${f(tip[1])}L${f(polar(a, r0)[0])} ${f(polar(a, r0)[1])}Z`];
    if (face < 0) { raysA += la; raysB += lb; } else { raysA += lb; raysB += la; }
  }
  const ringForm: Height = (x, y) => { const d = Math.hypot(x - hx, y - hy); return 4.4 * Math.sqrt(Math.max(0, 1 - ((d - 60.4) / 6) ** 2)); };
  let studs = '';
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2 + Math.PI / 24; if (Math.sin(a) > 0.72) continue; const [x, y] = polar(a, 60.4); studs += i % 3 === 1 ? jewel(x, y, 1.7, i % 2 ? 's' : 'r') : gold(disc(x, y, 1.3), 0.6); }
  const halo =
    `<circle cx="${hx}" cy="${hy}" r="70" fill="#050302" fill-opacity=".7" filter="url(#${P}-b6)"/>` + el(disc(hx, hy, 58), `fill="url(#${P}-disco)"`) + el(raysB, `fill="url(#${P}-raio-b)"`) + el(raysA, `fill="url(#${P}-raio-a)"`) +
    plate(ring(66, 54.8), { metal: { ...GOLD, tint: [0.86, 0.54, 0.16] }, form: ringForm, bevel: 1.2, lip: 0.9, z: -14, step: 1.3, trim: 0.9, drop: 0.9 }) + studs + `<circle cx="${hx}" cy="${hy}" r="58" fill="url(#${P}-miolo)" style="mix-blend-mode:screen"/>`;

  // ---- o pescoço, os ombros e os braços
  const limbs = clay({
    mid: [150, 196], zoom: 2.3, join: 3.4, fold: 4,
    parts: ({ L, M }): Part[] => [
      L([150, 154, -1, 7], [150, 168, -1, 7], [150, 180, 0, 8.6]), M(150, 200, -5, 27, 20, 13),
      L([143, 176, -1, 5.4], [132, 181.6, 0, 7], [121.6, 188, 0, 8.6]), L([157, 176, -1, 5.4], [168, 181.6, 0, 7], [178.4, 188, 0, 8.6]),
      L([121, 188.6, 0, 8.4], [115, 204, 1, 7.4], [108, 220, 1, 6.6]), L([179, 188.6, 0, 8.4], [184, 205, 1, 7.4], [188, 222, 1, 6.6]),
    ],
    creases: ({ C }) => [C(1.6, 1.3, [147, 183], [138, 184.6], [128, 184]), C(1.6, 1.3, [153, 183], [162, 184.6], [172, 184])],
  });
  const LAMPS = [
    { at: [ORB[0], ORB[1], 40] as Vec, color: [5.4, 3.7, 1.9] as Vec, reach: 60, wrap: 0.16, gloss: 0.18, shine: 14, shadow: 0.7 },
    { dir: [-0.5, -0.4, 0.7] as Vec, color: [0.24, 0.23, 0.32] as Vec, wrap: 0.2, shadow: 0.4 },
  ];
  const skin = flesh(limbs, { id: `${P}-pele`, lamps: LAMPS, ambient: [0.12, 0.09, 0.1], tint: (_, y) => { const k = 0.5 + 0.5 * clamp((y - 168) / 14); return [0.72 * k, 0.45 * k, 0.32 * k]; }, haze: `${P}-junta`, step: 1.1, fine: 6 });

  // ---- a saia: véus de marfim em pregas irregulares, que saem da cintura e abrem até o chão
  const HW = ramp([[236, 15], [250, 24], [270, 35], [300, 45.4], [340, 60], [384, 84], [426, 116]]);
  const lean = (y: number): number => -3 * clamp((y - 260) / 160) ** 1.5;
  const U = (x: number, y: number): number => (x - 150 - lean(y)) / HW(y);
  const X = (u: number, y: number): number => 150 + lean(y) + u * HW(y);
  const flank = (s: 1 | -1): Pt[] => Array.from({ length: 28 }, (_, i): Pt => { const y = 236 + i * 7; return [X(s, y) + Math.sin(y / 14 + s) * 1.2 * clamp((y - 280) / 50), y]; });
  const skirtD = line([...flank(-1), ...flank(1).reverse()]) + 'Z';
  const ply = (u: number, v: number): number => u * 8.4 + 1.2 * Math.sin(u * 3.7 + 0.8) + Math.sin(v * 3 + u * 2.2) * 0.5 + 0.7;
  const gather = (u: number, v: number): number => wave(u * 34 + Math.sin(u * 9) * 2) * clamp(1 - v * 2.6);
  const knee: Height = (x, y) => 9 * Math.exp(-(((x - X(0.3, y)) / 13) ** 2) - ((y - 322) / 44) ** 2);
  const skirt = fabric({
    id: `${P}-saia`, d: skirtD, box: [22, 234, 268, 426], scene: SCENE,
    height: (x, y) => { const [u, v] = [U(x, y), clamp((y - 240) / 170)]; return pleat(ply(u, v)) * (3 + 22 * v) + pleat(u * 15 + v * 1.4) * (1 + 3.4 * v) + gather(u, v) * 1.6 + Math.cos(clamp(u, -1.2, 1.2) * 1.4) * (12 + 14 * v) + knee(x, y); },
    tint: (x, y) => {
      const [u, v] = [U(x, y), clamp((y - 240) / 170)];
      const p = clamp(pleat(ply(u, v)) * 1.9 - 0.75);
      // A saia de cima abre no meio: por dentro dela, a de baixo começa na sombra.
      const over = 1 - 0.62 * Math.exp(-(((Math.abs(u) - 0.36 - 0.04 * v) / 0.07) ** 2)) * (Math.abs(u) < 0.5 ? 1 : 0);
      const k = (0.13 + 0.87 * p) * over * (1 - 0.42 * v) * (0.62 + 0.38 * clamp((y - 246) / 26)) * (1 - 0.5 * clamp((x - 176) / 24) * clamp((y - 284) / 22));
      // No fundo da prega o marfim vai para o malva; na crista, para o ouro.
      const c = blend([0.6, 0.44, 0.42], [1.3, 1.16, 0.92], p);
      return [c[0] * k, c[1] * k, c[2] * k];
    },
    step: 1.8, tones: 11, haze: `${P}-pano`,
  });
  defs0 += skirt.defs;
  const seam = (u: number, from: number, sway: number): Pt[] => Array.from({ length: 16 }, (_, i): Pt => { const y = from + ((424 - from) * i) / 15; const v = (y - from) / (424 - from); return [X(u * (0.7 + 0.5 * v) + Math.sin(v * 4.4 + u * 6) * 0.05 * sway * v, y), y]; });
  const seams = trimAlong(seam(-0.46, 252, 1), 1.25) + trimAlong(seam(0.44, 252, 1), 1.25);
  // A faixa bordada, do bico do corpete ao chão.
  const SASH = `M145.4 252L154.6 252C155.4 300 156 360 ${f(X(0.09, 424) + 2)} 426L${f(X(-0.09, 424) - 2)} 426C142.6 360 144.4 300 145.4 252Z`;
  const axis = (y: number): number => 150 + lean(y) * 0.92;
  let weft = '';
  for (let y = 276, i = 0; y < 424; y += 11, i++) { const c = axis(y); const w = 3.2 + (y - 276) * 0.012; weft += i % 2 ? `M${f(c)} ${f(y - 4)}C${f(c + w)} ${f(y - 2)} ${f(c + w)} ${f(y + 2)} ${f(c)} ${f(y + 4)}C${f(c - w)} ${f(y + 2)} ${f(c - w)} ${f(y - 2)} ${f(c)} ${f(y - 4)}` : `M${f(c)} ${f(y - 5)}L${f(c + w)} ${f(y)}L${f(c)} ${f(y + 5)}L${f(c - w)} ${f(y)}Z`; }
  const sash = plate(SASH, { metal: BROCADE, form: (x, y) => -Math.abs(x - axis(y)) * 0.34 + Math.sin(y / 9) * 0.5, bevel: 1.1, trim: 1, z: 14, step: 1.2, drop: 0.85 }) + el(weft, 'fill="none" stroke="#2c1404" stroke-width="1.7" stroke-opacity=".8" transform="translate(-.1 .6)"') + el(weft, 'fill="none" stroke="#e0a848" stroke-width=".95"') + [276, 320, 364].map((y, i) => jewel(axis(y), y, 2.1, i % 2 ? 's' : 'r')).join('');

  // ---- as mangas de véu: presas no bracelete, caem do antebraço
  const falls = (id: string, d: string, box: readonly [number, number, number, number], o: { from: Pt; lean: number; seed: number; arm: Height; dim: (x: number, y: number) => number }): string => {
    const t = (x: number, y: number): number => (x - o.from[0] - (y - o.from[1]) * o.lean) / (9 + Math.max(0, y - o.from[1]) * 0.13);
    /** Quanto o braço estica o pano: 1 em cima dele, 0 onde o pano pende solto. */
    const taut = (x: number, y: number): number => clamp(o.arm(x, y) / 7);
    const h: Height = (x, y) => { const k = taut(x, y); return Math.max(0, o.arm(x, y)) * 1.5 + (pleat(t(x, y) * 1.7 + o.seed + Math.sin(y / 23) * 0.5) * (5 + 7 * clamp((y - o.from[1]) / 70)) + pleat(t(x, y) * 4.1 + y / 40) * 1.5) * (1 - 0.8 * k); };
    const art = fabric({
      id: `${P}-${id}`, d, box, scene: SCENE, height: h,
      tint: (x, y) => { const p = clamp(pleat(t(x, y) * 1.7 + o.seed + Math.sin(y / 23) * 0.5) * 1.9 - 0.75); const k = Math.max(0.16 + 0.84 * p, 0.92 * taut(x, y)) * o.dim(x, y); const c = blend([0.6, 0.46, 0.44], [1.3, 1.17, 0.95], p); return [c[0] * k, c[1] * k, c[2] * k]; },
      through: (x, y) => { const k = 0.05 * o.dim(x, y) * clamp(1.2 - pleat(t(x, y) * 1.7 + o.seed)); return [k * 1.3, k, k * 0.6]; },
      step: 1.35, tones: 9, haze: `${P}-linho`,
    });
    defs0 += art.defs;
    return art.body;
  };
  const SL = 'M121.6 206C121.4 214 119.6 222 117.4 229.6C120.6 232.6 124.4 235 128.4 237C129.6 242 129 248 125.6 253C121.6 264 118.6 276 113 290C106 304 98 316 90.6 331C84.4 322 81 308 82 293C83.6 272 89 251 94.6 234C97.4 222 101.6 211 106.6 201.6C112 205.4 117 206.6 121.6 206Z';
  const SR = 'M178.6 208C183 208.4 188.6 206.6 192.6 203C194.4 210 196.6 217 199.6 223C201.6 218.4 203.6 213.6 206 209.4C210 212.4 212.4 216.6 213 221.6C216.6 237 220 253 222.6 268C225 284 226 296 223 310C220.6 306.6 217.4 305 214.6 305.6C212.6 314 209 321 204.6 327C200.4 312 195.6 296 191 281C186.6 264 183 246 181 232C179.4 224 178.4 215 178.6 208Z';
  const sleeveL = falls('manga-e', SL, [78, 200, 133, 333], { from: [116, 214], lean: -0.2, seed: 0.5, arm: (x, y) => Math.max(barrel([113, 204], [103, 234], 9, 9)(x, y), barrel([103, 234], [128, 245], 9, 8)(x, y)), dim: (x, y) => 0.86 - 0.3 * clamp((110 - x) / 28) - 0.2 * clamp((y - 280) / 50) });
  const sleeveR = falls('manga-d', SR, [176, 200, 229, 329], { from: [196, 214], lean: 0.12, seed: 1.4, arm: (x, y) => Math.max(barrel([186, 204], [192, 238], 9, 9)(x, y), barrel([192, 238], [210, 216], 9, 8)(x, y)), dim: (_, y) => 1 - 0.62 * clamp((y - 262) / 44) });
  /** A boca da manga, por dentro, e o debrum dela. */
  const cuffs = trimAlong([[128.2, 236.8], [129.2, 244], [125.8, 253], [121, 266], [113, 290], [98, 316], [90.8, 330]], 1.2, 18) + trimAlong([[205.8, 209], [210.8, 214.2], [213.2, 222], [217, 241], [222.2, 268], [225, 292], [222.8, 309]], 1.2, 18);
  const armlet = (c: Pt, deg: number, k: number): string => { const m = place(c[0], c[1], deg, k); const T = (d: string): string => move(d, m); return plate(T('M-8.6 -3.6C-4 -1.4 4 -1.4 8.6 -3.6L8.8 2.8C4 5.2 -4 5.2 -8.8 2.8Z'), { form: barrel(put(m, 0, -5), put(m, 0, 5), 9.4 * k, 9.4 * k, 0.8), bevel: 1.1, z: 16, step: 0.95, drop: 0.85 }) + jewel(...(put(m, 0, 1) as [number, number]), 1.5, 's'); };
  const armlets = armlet([113.6, 206], 24, 0.96) + armlet([185.4, 207.4], -16, 0.96);

  // ---- o peito de véu e o corpete de ouro
  const COLLAR = 'M137.4 173.6C141 179.6 145.4 182.6 150 182.6C154.6 182.6 159 179.6 162.6 173.6L170 179.4C165.4 189 158.4 194.8 150 194.8C141.6 194.8 134.6 189 130 179.4Z';
  const spokes = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (0.1 + (0.8 * i) / 12); return `M${f(150 - Math.cos(a) * 11)} ${f(170 + Math.sin(a) * 11)}L${f(150 - Math.cos(a) * 26)} ${f(169 + Math.sin(a) * 26.6)}`; }).join('');
  const collar = plate(COLLAR, { form: (x, y) => { const d = Math.hypot((x - 150) * 0.94, y - 169); return 5 * Math.sqrt(Math.max(0, 1 - ((d - 19.4) / 9) ** 2)); }, bevel: 1, trim: 0.9, z: 14, step: 0.9, drop: 0.9, grooves: spokes }) +
    [[138.4, 184.4, 1.5, 's'], [150, 189, 2.2, 'r'], [161.6, 184.4, 1.5, 's']].map(([x, y, s, k]) => jewel(x as number, y as number, s as number, k as 'r' | 's')).join('');
  const BODICE = 'M150 199.6C154 193.6 162 190 170.6 191.4C175.4 198.6 176 208.6 173 218.4C170.4 226.6 167.6 233 166.8 239.6C163 248.6 156.4 257.4 150 267C143.6 257.4 137 248.6 133.2 239.6C132.4 233 129.6 226.6 127 218.4C124 208.6 124.6 198.6 129.4 191.4C138 190 146 193.6 150 199.6Z';
  const waistAt = ramp([[190, 24.4], [218, 23], [240, 16.8], [268, 17]]);
  const bust: Height = (x, y) => { const u = (x - 150) / waistAt(y); const w = Math.abs(((u * 3.5 + 10) % 1) - 0.5) * 2; return 19 * Math.sqrt(Math.max(0, 1 - (u / 1.04) ** 2)) + dome([138.4, 204], [12, 13], 7)(x, y) + dome([161.6, 204], [12, 13], 7)(x, y) - 1.1 * clamp((w - 0.8) / 0.2) * clamp((y - 212) / 10); };
  // A filigrana: volutas que sobem do bico e abrem no peito, em ouro levantado.
  const half = (s: 1 | -1): string => { const q = (x: number, y: number): string => `${f(150 + s * x)} ${f(y)}`; return `M${q(4, 206)}C${q(7, 199)} ${q(14.6, 198.6)} ${q(15, 204.4)}C${q(15.2, 209)} ${q(9.6, 209.8)} ${q(9.6, 205.8)}M${q(0, 221)}C${q(3.4, 231)} ${q(13.4, 231.6)} ${q(14, 224.4)}C${q(14.2, 219.8)} ${q(8.4, 219)} ${q(8.2, 223.2)}M${q(0, 240)}C${q(2.4, 249)} ${q(10.6, 248)} ${q(10.8, 241.6)}C${q(10.8, 237.6)} ${q(6, 237.4)} ${q(6, 240.8)}`; };
  const scroll = half(1) + half(-1) + 'M150 219L150 261';
  const filigree = el(scroll, `fill="none" stroke="#2c1404" stroke-width="2.5" stroke-opacity=".85" stroke-linecap="round" transform="translate(-.2 1)"`) + el(scroll, `fill="none" stroke="#c88a34" stroke-width="1.6" stroke-linecap="round"`) + el(scroll, 'fill="none" stroke="#fff0b8" stroke-width=".6" stroke-linecap="round" transform="translate(.2 -.4)"');
  let burst = '';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const [w, l] = [0.24, i % 2 ? 6.4 : 8.6]; const p = (t: number, d: number): string => `${f(150 + Math.cos(t) * d)} ${f(212 + Math.sin(t) * d)}`; burst += `M${p(a - w, 3)}L${p(a, l)}L${p(a + w, 3)}Z`; }
  const bodice =
    soft('M126 204L174 204L170 244L150 272L130 244Z', '#0a0504', 0.8, 'b3') + plate(BODICE, { metal: { tint: [1.1, 0.66, 0.18], matte: 0.3, own: 0.8 }, form: bust, bevel: 0.8, z: 10, step: 0.95, drop: 0.85 }) + trimAlong([[128.6, 192.6], [138, 191.6], [146, 195], [150, 200.4], [154, 195], [162, 191.6], [171.4, 192.6]], 1.5, 18) + trimAlong([[133.6, 240], [139, 250], [150, 267], [161, 250], [166.4, 240]], 1.5, 18) +
    filigree + gold(burst, 0.8) + jewel(150, 212, 3.6, 'r') + jewel(150, 236.6, 2.4, 'r') + jewel(150, 252, 1.8, 's') + jewel(134.6, 215.6, 1.8, 's') + jewel(165.4, 215.6, 1.8, 's') + jewel(150, 196.6, 1.7, 's');
  // ---- o cabelo platinado: a massa de trás e as mechas que descem pelos dois lados
  const platinum = (x: number, y: number, k: number): string => {
    const warm = clamp((x - 128) / 62) * clamp(1.3 - Math.hypot(x - ORB[0], y - ORB[1]) / 190);
    const [lo, mid, hi] = [blend(linearOf('#503c34'), linearOf('#6e4c2a'), warm), blend(linearOf('#c8b496'), linearOf('#e2be82'), warm), blend(linearOf('#f8eed8'), linearOf('#fff8dc'), warm)];
    const c = k < 0.5 ? blend(lo, mid, k * 2) : blend(mid, hi, k * 2 - 1);
    const v = (0.42 + 0.58 * clamp((y - 118) / 30)) * (1 - 0.4 * clamp((y - 240) / 60));
    return hexOf([c[0] * v, c[1] * v, c[2] * v]);
  };
  const fall = (s: 1 | -1, k: number) => (t: number, q: () => number): Pt[] => {
    const e = (x: number, y: number): Pt => [150 + s * x, y];
    const sway = (y: number): number => Math.sin(y / 13 + t * 2.2 + k) * (1.6 + 4 * clamp((y - 166) / 44));
    return [e(8 + t * 9, 113 + t * 7), e(17.4 + t * 3.8, 128 + t * 4), e(17.6 + t * 6.4, 147), e(14.6 + t * 11 + sway(166) * 0.6, 166 + t * 3), e(19 + t * 11 + sway(188), 188), e(21.6 + t * 11 + sway(206), 206), e(22 + t * 10 + sway(220), 220), e(22 + t * 8 + sway(234), 234 + q() * 3), e(21.6 + t * 6 + sway(247) + q() * 2, 246 + q() * 8), e(20 + t * 4 + q() * 4, 256 + q() * 12 - t * 6)];
  };
  const HAIR = 'M150 110C139 110 131 117 129 129C127 146 127 160 126 176C122 200 121 226 125 248L140 244L140 176L160 176L160 244L175 248C179 226 178 200 174 176C173 160 173 146 171 129C169 117 161 110 150 110Z';
  const hairs = (seed: number, n: number, per: number, w: number, lane: (t: number, q: () => number) => Pt[], lit: 1 | -1): Lock[] => tufts(seed, { n, per, span: 0.24, w, lit, gather: 0.7, lane });
  const hair = el(HAIR, `fill="url(#${P}-raiz)"`);
  // As mechas da frente caem por cima da beira do véu, dos ombros e do lado do corpete.
  const locks = tress(74, [...hairs(741, 5, 7, 2.5, fall(-1, 0), 1), ...hairs(742, 5, 7, 2.5, fall(1, 1.6), 1)], platinum, { strands: 5, width: 0.45, lit: 1 });
  const CAP_HAIR = 'M150 109.6C139.6 109.6 132 116 129.6 128C137 123 143 121.4 150 121.4C157 121.4 163 123 170.4 128C168 116 160.4 109.6 150 109.6Z';
  const LOCKS = 'M133 128C130 150 129 172 126 196C123 222 122 240 125 250L131 254C130 236 130 212 131 190C133 172 134 150 135 132ZM167 128C170 150 171 172 174 196C177 222 178 240 175 250L169 254C170 236 170 212 169 190C167 172 166 150 165 132Z';
  let part = '';
  for (let i = 0; i < 40; i++) { const t = (i + 0.5) / 40 * 2 - 1; const s = Math.sign(t); const a = Math.abs(t); part += `<path d="M${f(150 + t * 5)} ${f(109.8 + a * 1.4)}Q${f(150 + s * (4 + a * 15))} ${f(111 + a * 5)} ${f(150 + s * (6 + a * 15))} ${f(121 + a * 7)}" fill="none" stroke="${platinum(150 + t * 18, 134, 0.35 + 0.5 * r())}" stroke-width=".8"/>`; }
  const topHair = el(CAP_HAIR, `fill="url(#${P}-raiz)"`) + part;

  // ---- o véu, que assenta no rosto; a barra de contas; a coroa
  const VEIL = 'M134 123.6C132.6 136 131 152 129.6 166.4C136 171.8 143 174 150 174C157 174 164 171.8 170.4 166.4C169 152 167.4 136 166 123.6C160 127.4 140 127.4 134 123.6Z';
  // O rosto por baixo do véu, de olhos fechados e em meia-luz: o pano translúcido deixa só a forma dele.
  const F = 0.86;
  const FACE = clay({
    mid: [150, 146], zoom: 4, at: place(150, 141.6, 0, F), join: 1.7, fold: 3,
    parts: ({ L, M }) => [
      L([0, 20, -7, 7.4], [0, 40, -7, 7.8]), M(0, -8, -3, 14.6, 17, 14), M(0, 3, -1, 13.8, 13, 12), L([0, 6, 1, 12.6], [0, 14, 1.6, 10.6], [0, 20.6, 3, 7.2]),
      ...([-1, 1] as const).flatMap((s) => [
        M(s * 7.4, 8, 6, 4.6, 3.8, 4.6), M(s * 6, 1.4, 8.6, 3.5, 2.3, 2.9), M(s * 1.7, 8.6, 14.4, 1.1, 1, 1.2),
        L([s * 10.8, -3.2, 7.8, 1.1], [s * 6.8, -5.4, 10.4, 1.4], [s * 2.4, -4, 11.8, 1.2]),
      ]),
      L([0, -4, 11.6, 1.2], [0, 3, 13.8, 1.2], [0, 7.8, 16.4, 1.6]),
      L([-3.4, 13.2, 12.2, 0.9], [0, 12.7, 14.4, 1.2], [3.4, 13.2, 12.2, 0.9]), L([-2.6, 15.1, 12.2, 1], [0, 15.6, 13.9, 1.4], [2.6, 15.1, 12.2, 1]),
    ],
    creases: ({ C }) => [...([-1, 1] as const).flatMap((s) => [C(0.6, 1.1, [s * 9.4, 2], [s * 6, 3.5], [s * 2.8, 2.4]), C(1.5, 1.5, [s * 9.8, -1.6], [s * 6, -2.4], [s * 2.6, -1.2])]), C(0.5, 1, [-3.6, 14.1], [0, 14.2], [3.6, 14.1])],
  });
  const move2 = (d: string, a: string): string => el(move(d, [F, 0, 0, F, 150, 141.6]), a);
  const LIDS = 'M-9.6 2C-8.4 3.8 -4.6 4.4 -2.6 2.6M9.6 2C8.4 3.8 4.6 4.4 2.6 2.6M-9.4 2.4L-10.8 2.9M9.4 2.4L10.8 2.9';
  const BROWS = 'M-11 -2.6C-8.6 -5.8 -5 -6 -2.4 -4.2C-5 -4.8 -8.4 -4.4 -11 -2.6ZM11 -2.6C8.6 -5.8 5 -6 2.4 -4.2C5 -4.8 8.4 -4.4 11 -2.6Z';
  const LIPS = 'M-4 14.1C-2.6 13 -1.2 12.2 0 12.8C1.2 12.2 2.6 13 4 14.1C2.8 16.4 1.4 17 0 17C-1.4 17 -2.8 16.4 -4 14.1Z';
  /** As pregas do véu por cima do rosto: fios de luz e de sombra que abrem para a barra. */
  const sheer = ([[-19, 1.5, 0], [-15.4, 1.1, 1], [-12.4, 1.3, 0], [-8.8, 0.9, 1], [-5, 0.7, 0], [3.4, 0.6, 1], [6.6, 0.9, 0], [10.4, 1, 1], [13.6, 1.4, 0], [17, 1.2, 1], [20, 1.5, 0]] as const).map(([q, w, dark], i) => {
    const ks = spine([[150 + q * 0.94, 124], [150 + q + Math.sin(i * 2.1) * 0.8, 142], [150 + q * 1.04 + Math.sin(i * 1.3) * 0.9, 158], [150 + q * 1.1, 177]], 24);
    return el(ribbon(ks, (u) => w * (0.35 + 0.65 * u)), dark ? 'fill="#2a1c18" fill-opacity=".42"' : 'fill="#fff6e4" fill-opacity=".5"');
  }).join('');
  const face = `<g filter="url(#${P}-sob-veu)">${flesh(FACE, {
    id: `${P}-rosto`,
    lamps: [{ dir: [0.66, -0.4, 0.64], color: [1.7, 1.2, 0.76], wrap: 0.1, gloss: 0.2, shine: 12, shadow: 0.8 }, { dir: [-0.7, -0.3, 0.5], color: [0.3, 0.29, 0.4], wrap: 0.2, shadow: 0.5 }],
    ambient: [0.13, 0.11, 0.12],
    tint: (x, y) => {
      const [u, v] = [Math.abs(x - 150) / F, (y - 141.6) / F];
      const blush = 0.5 * clamp(1 - Math.hypot((u - 8.4) / 4.4, (v - 8.4) / 4));
      const c = blend([0.66, 0.47, 0.37], [0.66, 0.34, 0.27], blush);
      const k = 1 - 0.55 * clamp((v - 22) / 6);
      return [c[0] * k, c[1] * k, c[2] * k];
    },
    haze: `${P}-junta`, step: 0.8, fine: 6,
  })}${move2(LIDS, 'fill="none" stroke="#2a1610" stroke-width="1.1" stroke-linecap="round" stroke-opacity=".9"')}${move2(BROWS, 'fill="#6a4c38" fill-opacity=".75"')}${move2(LIPS, 'fill="#a8483e" fill-opacity=".85"')}${move2('M-3.9 14.1C-1.6 13.7 -0.8 14.6 0 14.6C0.8 14.6 1.6 13.7 3.9 14.1', 'fill="none" stroke="#5a1c18" stroke-width=".7" stroke-linecap="round"')}</g>`;
  /** O pano assenta na cabeça: redondo, e cheio na altura do nariz e do queixo. */
  const settle: Height = (x, y) => 14 * Math.sqrt(Math.max(0, 1 - ((x - 150) / 23) ** 2 - ((y - 143) / 38) ** 2));
  const rib = (x: number, y: number): number => (x - 150) / (1 + (y - 124) * 0.0028);
  /** As pregas finas, que caem da coroa e abrem um pouco embaixo. */
  const plait = (x: number, y: number): number => rib(x, y) * 1.36 + 0.7 * Math.sin(rib(x, y) * 0.42 + 1) + Math.sin(y / 19 + rib(x, y) * 0.2) * 0.35;
  const veil = fabric({
    id: `${P}-veu`, d: VEIL, box: [128, 122, 172, 175], scene: VEIL_SCENE,
    height: (x, y) => { const q = rib(x, y); return settle(x, y) + wave(plait(x, y)) * (0.6 + 0.7 * clamp((Math.abs(q) - 8) / 6) + 0.4 * clamp((Math.abs(q) - 6) / 8) + 0.5 * clamp((y - 150) / 16)); },
    tint: (x, y) => { const q = rib(x, y); const k = (1 - (0.14 + 0.28 * clamp((Math.abs(q) - 8) / 6) + 0.12 * clamp((y - 152) / 14)) * (1 - wave(plait(x, y)))) * (0.42 + 0.58 * clamp((y - 125) / 8)); return [0.98 * k, 0.94 * k, 0.86 * k]; },
    step: 0.75, tones: 16, haze: `${P}-veu-b`,
  });
  defs0 += veil.defs;
  const HEM: readonly Pt[] = [[129.8, 166.4], [139, 172], [150, 173.6], [161, 172], [170.2, 166.4]];
  const hemKs = spine(HEM, 17);
  const beads = trimAlong(HEM, 0.8, 30, 0.8) + hemKs.map((k, i) => { const [x, y] = off(k, 0); return gold(`M${f(x)} ${f(y + 0.4)}C${f(x + 1.2)} ${f(y + 2.2)} ${f(x + 1.3)} ${f(y + (i % 2 ? 3.6 : 4.6))} ${f(x)} ${f(y + (i % 2 ? 3.8 : 4.8))}C${f(x - 1.3)} ${f(y + (i % 2 ? 3.6 : 4.6))} ${f(x - 1.2)} ${f(y + 2.2)} ${f(x)} ${f(y + 0.4)}Z`, 0.7); }).join('');
  const BAND = 'M131.4 124.6C137 129 143.6 130.6 150 130.6C156.4 130.6 163 129 168.6 124.6L168 119.4C162.6 123.4 156.4 125 150 125C143.6 125 137.4 123.4 132 119.4Z';
  const POINTS: readonly (readonly [Pt, Pt, number])[] = [[[133.6, 121.4], [128.6, 108.6], 1.9], [[138.8, 123.6], [135.4, 105.6], 2.3], [[144.2, 124.8], [142.6, 100.6], 2.5], [[150, 125.2], [150, 93], 3], [[155.8, 124.8], [157.4, 100.6], 2.5], [[161.2, 123.6], [164.6, 105.6], 2.3], [[166.4, 121.4], [171.4, 108.6], 1.9]];
  const crown = POINTS.map(([a, b, w]) => plate(thorn(a, b, w).spike, { form: barrel(a, b, w * 1.1, 0.5), bevel: 0.7, z: 32, step: 0.85, drop: 0.7, fall: [0, 1] }) + gold(disc(b[0], b[1], 1), 0.4)).join('') + plate(BAND, { form: barrel([128, 125], [172, 125], 5, 5), bevel: 1, trim: 0.6, z: 36, step: 0.9, drop: 0.9 }) + jewel(150, 126.4, 2.6, 's') + jewel(140.4, 125.4, 1.3, 'r') + jewel(159.6, 125.4, 1.3, 'r');

  // ---- a ponta do véu na mão, e as mãos
  const [HL, HR]: [Pt, Pt] = [[140, 247], [ORB[0], 205.4]];
  const [DL, DR] = [18, -36];
  const S = 0.6;
  const TAIL = 'M136 248C134.4 266 126.6 284 121.4 302C117 318 116.6 334 121 351C129.6 341 136.6 326 139.8 310C142.6 292 143.8 270 143.4 248Z';
  const tailU = (x: number, y: number): number => (x - (139.6 - 18.6 * clamp((y - 250) / 100) ** 1.05)) / (3.6 + 6.4 * Math.sin(Math.PI * clamp((y - 248) / 112)));
  const tail = fabric({
    id: `${P}-ponta`, d: TAIL, box: [109, 246, 146, 362], scene: SCENE,
    height: (x, y) => pleat(tailU(x, y) * 3 + 0.5 + y / 90) * (1.6 + 4 * clamp((y - 250) / 80)),
    tint: (x, y) => { const p = clamp(pleat(tailU(x, y) * 3 + 0.5 + y / 90) * 1.9 - 0.75); const k = 0.24 + 0.76 * p; return [1.05 * k, 0.94 * k, 0.76 * k]; },
    step: 1.1, tones: 11, haze: `${P}-linho`,
  });
  defs0 += tail.defs;
  const tipVeil = soft(TAIL, '#0c0605', 0.75, 'b2') + tail.body + trimAlong([[143.2, 250], [142.4, 288], [139.4, 310], [132, 334], [121, 351]], 0.85, 18) + trimAlong([[136, 250], [131, 272], [121.6, 302], [117.6, 326], [121, 351]], 0.85, 18) +
    plate('M118.6 353.6C117.4 359 116.6 364 116.4 369L125 369C124.8 364 124.2 359 123.4 353.6Z', { form: (x) => Math.sin(x * 4.4) * 0.8 - (x - 121) ** 2 / 9, bevel: 0.6, z: 18, step: 0.8, drop: 0.8 }) + gold(disc(121, 352.6, 2.5), 0.8);
  const hand = (id: string, at: Pt, deg: number): ReturnType<typeof gloves> => gloves(`${P}-${id}`, {
    fists: [{ at, side: -1, deg, s: S }], mid: at,
    lamps: [{ at: [ORB[0], ORB[1], 46], color: [5, 3.4, 1.8], reach: 62, wrap: 0.14, gloss: 0.2, shine: 14, shadow: 0.7 }, { dir: [-0.4, -0.4, 0.74], color: [0.3, 0.28, 0.36], wrap: 0.1, shadow: 0.4 }, { dir: [0.5, -0.5, 0.6], color: [0.5, 0.36, 0.22], wrap: 0.1, shadow: 0.5 }],
    ambient: [0.13, 0.1, 0.1], tint: [0.7, 0.43, 0.3], haze: `${P}-dedo`, step: 0.62, bare: true,
  });
  const [handL, handR] = [hand('me', HL, DL), hand('md', HR, DR)];

  // ---- o cajado: a haste, os anéis, o berço em meia-lua e o orbe-sol
  const [ox, oy] = ORB;
  const ROD = `M${ox - 2.3} 170L${ox + 2.3} 170L${ox + 2.3} 426L${ox - 2.3} 426Z`;
  const knob = (y: number, w: number, h: number): string => plate(`M${f(ox - w)} ${f(y - h * 0.4)}C${f(ox - w * 0.5)} ${f(y - h)} ${f(ox + w * 0.5)} ${f(y - h)} ${f(ox + w)} ${f(y - h * 0.4)}L${f(ox + w)} ${f(y + h * 0.4)}C${f(ox + w * 0.5)} ${f(y + h)} ${f(ox - w * 0.5)} ${f(y + h)} ${f(ox - w)} ${f(y + h * 0.4)}Z`, { form: barrel([ox, y - h], [ox, y + h], w + 1, w + 1), bevel: 1, z: 28, step: 0.85, drop: 0.8 });
  const arc = (a0: number, a1: number, d: number): Pt[] => Array.from({ length: 21 }, (_, i): Pt => { const a = a0 + ((a1 - a0) * i) / 20; return [ox + Math.cos(a) * d, oy + Math.sin(a) * d]; });
  const cradleKs = spine(arc(Math.PI * 1.16, -Math.PI * 0.16, 19), 60);
  const cradle = plate(ribbon(cradleKs, (u) => 0.5 + 2.7 * Math.sin(Math.PI * u) ** 0.8), { form: rod(cradleKs, (u) => 1.2 + 3 * Math.sin(Math.PI * u) ** 0.8), bevel: 0.9, z: 26, step: 0.85, drop: 0.8 });
  let flares = '';
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.06 + (0.88 * i) / 8); const [s, l] = [21, i % 2 ? 27.6 : 31]; const t = thorn([ox + Math.cos(a) * s, oy + Math.sin(a) * s], [ox + Math.cos(a) * l, oy + Math.sin(a) * l], 1.8); flares += plate(t.spike, { form: barrel([ox + Math.cos(a) * s, oy + Math.sin(a) * s], [ox + Math.cos(a) * l, oy + Math.sin(a) * l], 2, 0.4), bevel: 0.6, z: 24, step: 0.8, drop: 0.6 }); }
  const staff = plate(ROD, { form: barrel([ox, 160], [ox, 430], 3, 3), bevel: 0.6, z: 24, step: 0.95, drop: 0.85, fall: [-1.6, 1.4], open: (_, y) => 1 - 0.5 * clamp((y - 280) / 60) }) + knob(176, 4.4, 3.4) + knob(183, 3.4, 2) + knob(236, 3.4, 2.2) + knob(262, 3.4, 1.8) + knob(266.6, 3, 1.6) + flares + cradle;
  const orb =
    `<circle cx="${ox}" cy="${oy}" r="62" fill="url(#${P}-fulgor)" style="mix-blend-mode:screen"/>` + el(disc(ox, oy, 14.4), `fill="url(#${P}-orbe)"`) +
    `<g clip-path="url(#${P}-orbe-c)"><rect x="${ox - 16}" y="${oy - 16}" width="32" height="32" filter="url(#${P}-plasma)" style="mix-blend-mode:multiply" opacity=".55"/></g>` + el(disc(ox - 3.4, oy - 4.4, 5), `fill="#fff" fill-opacity=".85" filter="url(#${P}-b2)"`) + el(disc(ox, oy, 14), 'fill="none" stroke="#fff6d8" stroke-width="1" stroke-opacity=".8"');
  let beams = '';
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.12; const [l, w] = [between(r, 26, 44), 0.035]; const p = (t: number, d: number): string => `${f(ox + Math.cos(t) * d)} ${f(oy + Math.sin(t) * d)}`; beams += `M${p(a - w, 15)}L${p(a, l)}L${p(a + w, 15)}Z`; }
  const shineOrb = el(beams, `fill="#ffe9b0" fill-opacity=".5" filter="url(#${P}-b1)" style="mix-blend-mode:screen"`);

  // ---- o templo: o arco de aduelas, as colunas caneladas e a nave no escuro
  const column = (x: number, w: number, top: number): string => {
    const s = x < 150 ? 1 : -1;
    const n = 7;
    let out = `<rect x="${f(x - w / 2)}" y="${top}" width="${w}" height="${430 - top}" fill="#1b1310"/>`;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n * 2 - 1;
      const [cx, fw] = [x + Math.sin((t * Math.PI) / 2.15) * w * 0.5, (w / n) * Math.cos((t * Math.PI) / 2.4) * 0.92];
      const lit = clamp(0.5 + 0.56 * t * s) ** 1.6;
      out += `<rect x="${f(cx - fw / 2)}" y="${top}" width="${f(fw)}" height="${430 - top}" fill="${mix('#241a16', '#8a6844', lit)}"/><rect x="${f(cx - fw / 2 + (s > 0 ? 0 : fw * 0.55))}" y="${top}" width="${f(fw * 0.45)}" height="${430 - top}" fill="#0c0807" fill-opacity=".6"/><rect x="${f(cx + (s > 0 ? fw * 0.34 : -fw * 0.44))}" y="${top}" width="${f(fw * 0.1)}" height="${430 - top}" fill="#ffd9a0" fill-opacity="${f(0.5 * lit)}"/>`;
    }
    const slab = (y: number, h: number, e: number, c: number): string => `<rect x="${f(x - w / 2 - e)}" y="${y}" width="${f(w + e * 2)}" height="${h}" fill="url(#${P}-laje-${s > 0 ? 'e' : 'd'})"/><rect x="${f(x - w / 2 - e)}" y="${y + h - 1.4}" width="${f(w + e * 2)}" height="1.4" fill="#080504" fill-opacity=".8"/><rect x="${f(x - w / 2 - e)}" y="${y}" width="${f(w + e * 2)}" height=".8" fill="#ffdca8" fill-opacity="${c}"/>`;
    return out + `<rect x="${f(x - w / 2)}" y="${top}" width="${w}" height="12" fill="url(#${P}-sob)"/>` + slab(top - 6, 6, 2.4, 0.3) + slab(top - 13, 7, 5, 0.4);
  };
  const [AX, AY] = [150, 150];
  const at2 = (a: number, d: number): Pt => [AX + Math.cos(a) * d, AY + Math.sin(a) * d];
  let vous = '', gaps = '';
  const VN = 17;
  for (let i = 0; i < VN; i++) {
    const [a0, a1] = [Math.PI + (Math.PI * i) / VN, Math.PI + (Math.PI * (i + 1)) / VN];
    const seg = Array.from({ length: 7 }, (_, j) => a0 + ((a1 - a0) * j) / 6);
    const tone = 0.34 + 0.3 * r() + 0.24 * Math.cos((i / VN - 0.62) * 2.4);
    vous += `<path d="${line([...seg.map((a) => at2(a, 146)), ...seg.reverse().map((a) => at2(a, 118))])}Z" fill="${mix('#1a1210', '#6e5236', tone)}"/>`;
    gaps += line([at2(a0, 117), at2(a0, 146)]);
  }
  const rings = (d: number): string => line(Array.from({ length: 61 }, (_, i) => at2(Math.PI + (Math.PI * i) / 60, d)));
  const nave =
    `<rect width="300" height="420" fill="url(#${P}-nave)"/>` + [[70, 15, 172], [92, 10, 190], [208, 10, 190], [230, 15, 172]].map(([x, w, t]) => `<g opacity=".7">${column(x!, w!, t!)}</g>`).join('') + `<rect width="300" height="420" fill="url(#${P}-claridade)"/>`;
  const wall =
    `<path d="M-2 -2H302V422H-2ZM32 422V150${line(Array.from({ length: 61 }, (_, i) => at2(Math.PI + (Math.PI * i) / 60, 118))).replace('M', 'L')}V422Z" fill="#15100e" fill-rule="evenodd"/>` + vous + el(gaps, 'fill="none" stroke="#070504" stroke-width="1.6"') + el(gaps, 'fill="none" stroke="#c89a62" stroke-width=".5" stroke-opacity=".4" transform="translate(1 .6)"') +
    el(rings(118), 'fill="none" stroke="#ffd9a0" stroke-width="1.6" stroke-opacity=".55"') + el(rings(121.4), 'fill="none" stroke="#0a0706" stroke-width="2" stroke-opacity=".8"') + el(rings(141), 'fill="none" stroke="#0a0706" stroke-width="2" stroke-opacity=".7"') + el(rings(142.6), 'fill="none" stroke="#e0b070" stroke-width=".7" stroke-opacity=".45"') +
    column(17, 27, 163) + column(283, 27, 163);
  const temple = nave + wall + `<rect width="300" height="420" filter="url(#${P}-pedra-g)" style="mix-blend-mode:overlay" opacity=".34"/><rect y="300" width="300" height="120" fill="url(#${P}-piso)"/>`;

  const defs = `
${blurs(P)}
${zones.defs}${dust.defs}${smith.defs()}${defs0}${handL.defs}${handR.defs}
<clipPath id="${P}-punho-e"><path d="M128.2 226L129.2 244L125.8 253L120 290L190 290L190 226Z"/></clipPath><clipPath id="${P}-punho-d"><path d="M203 186L205.8 209L210.8 214.2L213.2 222L216 240L250 240L250 186Z"/></clipPath>
<clipPath id="${P}-orbe-c"><circle cx="${ox}" cy="${oy}" r="14.4"/></clipPath>
${linear(`${P}-nave`, [0, 20], [0, 420], [[0, '#0b0807'], [0.3, '#2c1e15'], [0.6, '#33231a'], [1, '#0c0807']])}
${radial(`${P}-claridade`, [150, 150], 190, [[0, '#ffd890', 0.62], [0.3, '#e0a458', 0.36], [0.62, '#8a5a2c', 0.16], [1, '#8a5a2c', 0]])}
<linearGradient id="${P}-laje-e"><stop offset="0" stop-color="#1c1410"/><stop offset="1" stop-color="#6e5236"/></linearGradient><linearGradient id="${P}-laje-d"><stop offset="0" stop-color="#6e5236"/><stop offset="1" stop-color="#1c1410"/></linearGradient>
<linearGradient id="${P}-sob" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060403" stop-opacity=".9"/><stop offset="1" stop-color="#060403" stop-opacity="0"/></linearGradient>
${linear(`${P}-piso`, [0, 300], [0, 420], [[0, '#0a0706', 0], [1, '#0a0706', 0.86]])}
${radial(`${P}-disco`, HALO, 58, [[0, '#fff0c0'], [0.4, '#e8b04c'], [0.8, '#8a5a1c'], [1, '#3a2208']])}
${radial(`${P}-raio-a`, HALO, 56, [[0, '#fff6d8'], [0.5, '#ffd878'], [1, '#d89a34']])}${radial(`${P}-raio-b`, HALO, 56, [[0, '#ffe09a'], [0.5, '#a8701f'], [1, '#4a2c0c']])}
${radial(`${P}-miolo`, HALO, 58, [[0, '#fff2c8', 0.95], [0.42, '#ffd27a', 0.55], [0.8, '#c88a30', 0.12], [1, '#c88a30', 0]])}
${radial(`${P}-rubi`, [0, 0], 1, [[0, '#000']]).replace(/<radialGradient[^>]*>.*<\/radialGradient>/, `<radialGradient id="${P}-rubi" cx=".62" cy=".7" r=".8"><stop offset="0" stop-color="#ff5a68"/><stop offset=".45" stop-color="#c0122e"/><stop offset="1" stop-color="#38020f"/></radialGradient>`)}
<radialGradient id="${P}-safira" cx=".62" cy=".7" r=".8"><stop offset="0" stop-color="#6ab0ff"/><stop offset=".45" stop-color="#1f55c8"/><stop offset="1" stop-color="#060f38"/></radialGradient>
${linear(`${P}-raiz`, [0, 108], [0, 270], [[0, '#4a4038'], [0.3, '#5a5048'], [0.7, '#3c3434'], [1, '#2a2428']])}
<radialGradient id="${P}-orbe" cx=".4" cy=".36" r=".72"><stop offset="0" stop-color="#fffdf0"/><stop offset=".36" stop-color="#ffeaa0"/><stop offset=".72" stop-color="#ffb840"/><stop offset="1" stop-color="#d8781a"/></radialGradient>
${radial(`${P}-fulgor`, ORB, 62, [[0, '#fff0c0', 0.95], [0.24, '#ffd27a', 0.7], [0.5, '#ffaa40', 0.24], [1, '#ff9a30', 0]])}
${radial(`${P}-quieto`, [250, 358], 100, [[0, '#0a0706', 0.76], [0.6, '#0a0706', 0.56], [1, '#0a0706', 0]])}
<filter id="${P}-plasma" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="turbulence" baseFrequency=".09" numOctaves="3" seed="5"/><feColorMatrix type="matrix" values="0 0 0 0 1  -1.1 0 0 0 1.04  -2 0 0 0 .92  0 0 0 0 1"/></filter>
<filter id="${P}-pedra-g" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".05 .07" numOctaves="5" seed="17"/><feColorMatrix type="matrix" values="1.5 0 0 0 -.25  1.5 0 0 0 -.25  1.5 0 0 0 -.25  0 0 0 0 1"/></filter>
<filter id="${P}-pano" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.3"/></filter>
<filter id="${P}-linho" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".74"/></filter>
<filter id="${P}-sob-veu" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".35"/></filter>
<filter id="${P}-veu-b" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".55"/></filter>
<filter id="${P}-dedo" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".42"/></filter>
${radial(`${P}-perto`, HALO, 210, [[0, '#fff'], [0.4, '#fff', 0.9], [0.7, '#fff', 0.5], [1, '#fff', 0]])}<mask id="${P}-m-perto" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-perto)"/></mask>
<filter id="${P}-beira" primitiveUnits="userSpaceOnUse" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceAlpha" result="a"><feFuncA type="linear" slope="14" intercept="-13"/></feComponentTransfer><feOffset in="a" dx="-1.2" dy="1" result="b"/><feComposite in="a" in2="b" operator="out"/><feGaussianBlur stdDeviation=".45"/><feComposite in2="a" operator="in" result="c"/><feFlood flood-color="#fff0c8" flood-opacity=".85"/><feComposite in2="c" operator="in"/></filter>`;

  const fundo = group(`${P}-fundo-longe`, temple) + group(`${P}-fundo-meio`, halo + zones.body);

  // ---- a figura
  let layer = 0;
  /** Um grupo com a beira que o orbe e o disco acendem. */
  const lit = (d: string, o = 1): string => { const id = `${P}-luz${layer++}`; return `<g id="${id}">${d}</g><g mask="url(#${P}-m-perto)" opacity="${o}"><use href="#${id}" filter="url(#${P}-beira)"/></g>`; };
  const cast = (d: string, o = 0.7): string => el(d, `transform="translate(-1.6 2.4)" fill="#0c0606" fill-opacity="${o}" filter="url(#${P}-b2)"`);
  const corpo =
    soft(skirtD, '#050303', 0.8, 'b6') + soft(HAIR, '#050303', 0.55, 'b3') + lit(skirt.body, 0.5) + seams + sash + hair + skin + cast(COLLAR) + collar + cast(SL) + cast(SR) + lit(sleeveL, 0.6) + lit(sleeveR, 0.8) + armlets + bodice +
    topHair + cast(VEIL, 0.6) + el(VEIL, 'fill="#1c120e"') + `<g clip-path="url(#${P}-veu)">${face}</g><g opacity=".46">${lit(veil.body, 0.5)}</g><g clip-path="url(#${P}-veu)" filter="url(#${P}-veu-b)">${sheer}</g>` + beads + soft(LOCKS, '#120a08', 0.6, 'b2') + lit(locks, 0.5) + crown;
  const handArt = (h: ReturnType<typeof gloves>, clip: string): string => `<g clip-path="url(#${P}-${clip})">` + el(h.outline, `transform="translate(-.8 1.6)" fill="#0c0504" fill-opacity=".75" filter="url(#${P}-b1)"`) + h.body + '</g>';
  const detalhe = tipVeil + handArt(handL, 'punho-e') + orb + staff + shineOrb + handArt(handR, 'punho-d') + cuffs;
  const figura = group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe);
  const primeiroPlano = `<rect x="140" y="250" width="160" height="170" fill="url(#${P}-quieto)"/>`;

  let motes = '';
  for (let i = 0; i < 90; i++) { const [x, y] = [between(r, 14, 286), between(r, 70, 400)]; if (inCalmZone(x, y) || (Math.abs(x - 150) < 20 && y > 104 && y < 250)) continue; const s = between(r, 0.3, 1); motes += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s)}" fill="${mix('#ffcf70', '#fff6d8', r())}" fill-opacity="${f(between(r, 0.3, 0.9))}"/>`; }
  return { defs, fundo, figura, primeiroPlano, efeitos: motes + dust.body };
}

export const sacerdotisa: CardSpec = {
  deck: 'humano',
  file: '07-alta-sacerdotisa',
  key: '07',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'Uma alta sacerdotisa de cabelo platinado, coroa fina e véu sobre o rosto, diante da auréola de ouro, com o vestido de véus translúcidos e o cajado de orbe-sol, sob o arco de um templo.',
  draw,
};
