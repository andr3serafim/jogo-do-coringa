/**
 * Bestiário 7, a Fênix (faixa 3: fogo vivo). Sobe de uma pira de lenha e brasa, de frente, com as asas arqueadas para cima e uma coluna de fogo por
 * trás dela. Pescoço em S, cabeça de perfil para a esquerda com a crista de plumas. A luz vem de baixo e de trás: o ventre e a beira das penas acendem,
 * o peito cai no carmim. Cada asa é inteira (ombro, cotovelo, punho e mão) e as penas saem em leque do osso e acabam em chama; a cauda desce em
 * plumas até a pira. O fogo é pintado ponto a ponto (`fogo.ts`). O canto do naipe do campo fica na fumaça escura.
 */
import { between, blurs, f, fadeMask, group, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, move, place, radial, ramp, relief, ribbon, round, spine } from '../egito/comum.ts';
import { bulk, comb, fur, lighting, limb, linearOf, mass, within, type Lamp, type Part, type Vec } from '../pelo.ts';
import { feather, spanTo } from '../pena.ts';
import { fbm } from '../natureza.ts';
import { blaze } from '../fogo.ts';

const P = 'b07';

/** O fogo por baixo, a coluna que recorta os dois lados, e um resto de claridade na frente. */
const LAMPS: Lamp[] = [
  { dir: [-0.12, 0.86, 0.5], color: [1.9, 1.02, 0.42], wrap: 0.1, gloss: 0.08, shadow: 0.7 },
  { dir: [-0.94, 0.16, 0.2], color: [2.3, 1.1, 0.36], wrap: 0.04, tight: 1.2, gloss: 0.06, shadow: 0.3 },
  { dir: [0.94, 0.16, 0.2], color: [2.3, 1.1, 0.36], wrap: 0.04, tight: 1.2, gloss: 0.06, shadow: 0.3 },
  { dir: [-0.62, -0.42, 0.66], color: [0.62, 0.36, 0.22], wrap: 0.1, gloss: 0.04, shadow: 0.6 },
];
const AMBIENT: Vec = [0.24, 0.08, 0.06];

const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = Math.min(1, Math.max(0, k));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const spot = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** O osso da asa esquerda, da ponta da mão ao ombro. A direita é a mesma, espelhada, com outra semente nas penas. */
const BONE: Pt[] = [[68, 150], [66, 163], [70, 176], [81, 188], [97, 202], [117, 216], [141, 229]];
/** Para onde aponta a pena (graus) e o comprimento dela, da ponta da mão (0) ao ombro (1). */
const ANGLE = ramp([[0, -84], [0.1, -98], [0.2, -116], [0.32, -137], [0.45, -158], [0.6, -179], [0.8, -207], [1, -236]]);
const REACH = ramp([[0, 25], [0.1, 36], [0.2, 46], [0.32, 53], [0.45, 57], [0.6, 56], [0.8, 46], [1, 32]]);

function draw() {
  const r = rng(7070);
  const zones = calm(P, '#070303', 0.92);
  const corner = calm(`${P}-r`, '#070303', 0.5, false, 'c');
  const dust = film(`${P}-grao`, 27, 0.1);

  // ---- as asas
  const line = spine(BONE, 120);
  const along = (t: number): Pt => line[Math.round(clamp(t) * 119)]!.p;
  const tips: { p: Pt; d: Pt }[] = [];
  const wing = (side: -1 | 1): string => {
    const q = rng(side < 0 ? 71 : 72);
    const X = (p: Pt): Pt => (side < 0 ? p : [300 - p[0], p[1]]);
    const put = (t: number, off: number, deg: number, len: number, o: Omit<Parameters<typeof feather>[2], 'filter'>): void => {
      const base = spanTo(along(t), deg, off);
      const tip = spanTo(base, deg, len);
      out += feather(X(base), X(tip), { ...o, bend: (o.bend ?? 0) * -side, narrow: (o.narrow ?? 0.6) * side, filter: `${P}-pena-${side < 0 ? 'e' : 'd'}` });
    };
    let out = '';
    const n = 22;
    for (let i = n - 1; i >= 0; i--) {
      const t = i / (n - 1);
      const deg = ANGLE(t) + between(q, -2, 2);
      const len = REACH(t) * between(q, 0.94, 1.06);
      const hand = 1 - clamp(t / 0.42);
      put(t * 0.97, 2, deg, len, { seed: 100 + i + (side > 0 ? 50 : 0), w: 5.4 - hand * 1.3, fill: t > 0.84 ? '#c4400c' : `url(#${P}-voo-${side < 0 ? 'e' : 'd'})`, end: t > 0.84 ? '#ff9a2a' : undefined, bar: i % 2 ? '#7a1404' : undefined, bars: 3, shaft: '#ffe9a8', edge: '#ffc860', sharp: 0.86, narrow: 0.62, bend: -2.4 - hand * 3.4 * clamp(t / 0.2), splits: 2 });
      const end = X(spanTo(spanTo(along(t * 0.97), deg, 2), deg, len));
      const a = (deg * Math.PI) / 180;
      tips.push({ p: end, d: [Math.cos(a) * -side, Math.sin(a)] });
    }
    for (const [k, row] of [
      { n: 16, len: 0.56, w: 4.9, fill: '#7e1407', edge: '#f07a20', end: '#c23c0c', from: 0.16 },
      { n: 19, len: 0.37, w: 4.2, fill: '#a3260a', edge: '#ff9a34', end: '#e2560f', from: 0.1 },
      { n: 21, len: 0.22, w: 3.4, fill: '#c8480e', edge: '#ffc468', end: '#ff9c2c', from: 0.04 },
    ].entries()) {
      for (let i = row.n - 1; i >= 0; i--) {
        const t = row.from + (i / (row.n - 1)) * (0.99 - row.from);
        put(t, 0.6, ANGLE(t) + between(q, -4, 4), REACH(t) * row.len * (0.62 + 0.38 * clamp((t - 0.04) / 0.3)) * between(q, 0.92, 1.08) + 1.5, { seed: 300 + k * 40 + i, w: row.w, fill: row.fill, end: row.end, edge: row.edge, shaft: '#ffe09a', sharp: 0.46, narrow: 0.8, bend: -1.4, splits: 0 });
      }
    }
    return out;
  };
  const wings = wing(-1) + wing(1);
  const armW = ramp([[0, 1.5], [0.16, 2.6], [0.34, 3.9], [0.6, 5.6], [0.8, 7.8], [1, 12]]);
  const arms: Part[] = [-1, 1].map((side) => limb(Array.from({ length: 14 }, (_, i) => { const p = along(i / 13); return [side < 0 ? p[0] : 300 - p[0], p[1], 14, armW(i / 13)] as const; })));
  const armBody = bulk(arms, { join: 3 });
  const mottle = fbm(76, 3);
  const [crimson, flame, gold, pale] = ['#941607', '#e2560f', '#f2a02c', '#ffdc84'].map(linearOf) as [Vec, Vec, Vec, Vec];
  const plume = { haze: `${P}-subpelo`, vary: 0.22, strands: 4, wild: 0.16, lift: 0.34 };
  const armFur = fur({
    ...plume,
    seed: 71,
    box: [54, 142, 246, 242],
    where: (x, y) => armBody.edge(x, y) < -0.2 && Math.abs(x - 150) > 12 + mottle(x / 3, y / 3) * 6,
    comb: comb([[[146, 220], [112, 206], [84, 184], [73, 168], [71, 146]], [[144, 244], [112, 224], [82, 200], [64, 180], [61, 150]]], true),
    body: armBody,
    light: lighting(armBody, LAMPS, AMBIENT),
    tint: (x, y) => blend(blend(flame, pale, 0.42 + mottle(x / 5, y / 5) * 0.7), crimson, clamp((34 - Math.abs(x - 150)) / 26) * 0.85),
    length: (x) => 4 + 4 * clamp(1 - Math.abs(Math.abs(x - 150) - 14) / 30),
    gap: 1.7,
    slim: 1 / 5,
  });

  // ---- o corpo, o pescoço em S e a cabeça
  const trunk: Part[] = [mass([150, 236, 6], [18, 24, 17]), mass([150, 254, 4], [13, 17, 13]), mass([141, 230, 14], [9.4, 13, 9], -12), mass([159, 230, 14], [9.4, 13, 9], 12), mass([134, 226, 10], [9, 9, 9]), mass([166, 226, 10], [9, 9, 9])];
  const NECK: Part[] = [limb([[152, 226, 12, 13.4], [146, 212, 15, 10.4], [139.4, 200, 16, 8.4], [136.6, 188, 16, 7.4], [139.6, 176, 16, 6.7], [143, 166, 16, 6.9]])];
  const SKULL: Part[] = [mass([143, 157, 18], [10, 8.4, 8.6], -6), mass([137, 158, 19], [7.4, 6.2, 7]), mass([139.6, 152.6, 23], [6.4, 2.8, 5], -12)];
  const torso = bulk(trunk, { join: 7, creases: [{ line: [[150, 232], [150, 246], [150, 258]], width: 3, depth: 4 }] });
  const neck = bulk(NECK, { join: 4 });
  const skull = bulk(SKULL, { join: 4, fold: 4, creases: [{ line: [[131, 156], [137, 155], [144, 156]], width: 2, depth: 4 }] });
  const all = bulk([...trunk, ...NECK, ...SKULL], { join: 5 });
  const torsoFur = fur({
    ...plume,
    seed: 61,
    box: [120, 208, 180, 280],
    where: (x, y) => torso.edge(x, y) < -0.3,
    comb: comb([[[150, 210], [150, 240], [150, 280]], [[142, 212], [138, 240], [144, 276]], [[130, 216], [126, 236], [136, 268]]], true),
    body: torso,
    light: lighting(torso, LAMPS, AMBIENT, all),
    tint: (x, y) => blend(blend(crimson, flame, 0.06 + clamp((y - 226) / 40) * 0.5 + mottle(x / 5, y / 5) * 0.4), gold, spot(x, y, 148, 254, 8, 17) * 1.1),
    length: (_x, y) => 6.4 + 2.6 * clamp((y - 222) / 40),
    gap: 2.6,
    slim: 1 / 3.6,
  });
  const neckFur = fur({
    ...plume,
    seed: 62,
    box: [124, 158, 172, 240],
    where: (x, y) => neck.edge(x, y) < -0.3 && !(skull.edge(x, y) < -4),
    comb: comb([[[137, 164], [132, 178], [129, 190], [134, 206], [146, 236]], [[149, 164], [146, 178], [144, 190], [150, 204], [164, 234]]]),
    body: neck,
    light: lighting(neck, LAMPS, AMBIENT, all),
    tint: (x, y) => {
      // A frente do pescoço em ouro; o lado de trás e a base, em carmim.
      const mid = ramp([[164, 143], [178, 139], [190, 137], [202, 141], [214, 148], [232, 154]])(y);
      return blend(blend(gold, pale, 0.25 + mottle(x / 4, y / 4) * 0.8), crimson, clamp((x - mid + 1) / 7) * 0.92 + clamp((y - 208) / 22) * 0.6);
    },
    length: (_x, y) => 4.6 + 3.4 * clamp((y - 180) / 40),
    gap: (_x, y) => 1.6 + 0.7 * clamp((y - 180) / 40),
    slim: 1 / 4.6,
  });
  const EYE: Pt = [137.4, 156.2];
  const BEAK_HOLE: Pt[] = [[133, 150], [131.6, 156], [134, 162.6], [120, 168], [116, 150]];
  const headFur = fur({
    ...plume,
    seed: 63,
    box: [126, 144, 158, 170],
    where: (x, y) => skull.edge(x, y) < -0.2 && !within(BEAK_HOLE, x, y) && Math.hypot((x - EYE[0]) / 2.9, (y - EYE[1]) / 2.2) > 1,
    comb: comb([[[131, 152], [140, 147], [150, 150], [156, 158]], [[133, 158], [142, 158], [152, 163]], [[133, 163], [141, 165], [147, 172]]]),
    body: skull,
    light: lighting(skull, LAMPS, [0.5, 0.24, 0.13], all),
    tint: (x, y) => blend(blend(gold, pale, 0.3 + mottle(x / 3, y / 3) * 0.6), crimson, spot(x, y, 145, 155.4, 9, 1.8) * 0.9),
    length: (x) => 2.4 + 2.6 * clamp((x - 134) / 18),
    gap: 1.15,
    slim: 1 / 4.4,
    strands: 3,
  });
  // A crista: plumas compridas da nuca, para trás e para cima, que acabam em brasa clara.
  const crest = ([[142, 149.6, -62, 25, 1.8, 3], [145, 150, -44, 34, 2.2, 4], [148, 151.6, -25, 38, 2.3, 4.4], [150.4, 154.4, -6, 33, 2.1, 3.6], [151, 158, 14, 25, 1.8, 2.6]] as const)
    .map(([x, y, deg, len, w, bend], i) => feather([x, y], spanTo([x, y], deg, len), { seed: 500 + i, w, fill: `url(#${P}-crista)`, filter: `${P}-pena-e`, shaft: '#fffbe0', edge: '#fff0b0', sharp: 0.9, narrow: 0.8, bend, splits: 2 }))
    .join('');
  const beak =
    el('M133.6 158.6C128 158.8 122.6 160.4 118.6 163.4C122.6 164.6 128 164.6 133.4 163Z', `fill="#8a4a12" filter="url(#${P}-bico-f)"`) +
    el('M134.6 151.4C127.6 150.8 120.2 153.2 115.4 158.2C112.8 161 111.6 164.4 112 167.4C113.8 164.2 116.6 162.2 120.4 161.2C125 160 129.6 160.4 134.4 160.6C136 157.6 136 154 134.6 151.4Z', `fill="url(#${P}-bico)" filter="url(#${P}-bico-f)"`) +
    el('M112 167.4C113.8 164.2 116.6 162.2 120.4 161.2C125 160 129.6 160.4 134.4 160.6L134.4 159.6C129.6 159.2 124.8 159 120 160.2C116 161.2 113 163.6 112 167.4Z', 'fill="#5a2606" fill-opacity=".8"') +
    el('M127.6 155C128.8 153.8 130.8 154 131.2 155.2C130.4 156.4 128.4 156.4 127.4 155.8Z', 'fill="#3a1404"');
  const eye =
    el(`M${EYE[0] - 4.4} ${EYE[1] + 1.4}C${EYE[0] - 2} ${EYE[1] - 2.8} ${EYE[0] + 2.4} ${EYE[1] - 3} ${EYE[0] + 7.6} ${EYE[1] - 0.8}C${EYE[0] + 3} ${EYE[1] + 1} ${EYE[0] + 1} ${EYE[1] + 2.6} ${EYE[0] - 4.4} ${EYE[1] + 1.4}Z`, 'fill="#2a0604"') +
    `<ellipse cx="${EYE[0]}" cy="${EYE[1]}" rx="4.4" ry="3.2" fill="#ff8a20" fill-opacity=".8" filter="url(#${P}-b1)"/><ellipse cx="${EYE[0]}" cy="${EYE[1] + 0.2}" rx="2.3" ry="1.6" fill="#ffd860"/><ellipse cx="${EYE[0] - 0.3}" cy="${EYE[1] + 0.1}" rx="1.1" ry=".9" fill="#fffbe6"/><ellipse cx="${EYE[0] - 0.3}" cy="${EYE[1] + 0.1}" rx=".42" ry=".8" fill="#5a1404"/>` +
    el(`M${EYE[0] - 5} ${EYE[1] + 0.8}C${EYE[0] - 2} ${EYE[1] - 3.2} ${EYE[0] + 3} ${EYE[1] - 3.2} ${EYE[0] + 7} ${EYE[1] - 1.2}C${EYE[0] + 2.6} ${EYE[1] - 2} ${EYE[0] - 1.6} ${EYE[1] - 1.6} ${EYE[0] - 5} ${EYE[1] + 0.8}Z`, 'fill="#3a0a04"');

  // ---- a cauda: cinco plumas em fita, com a haste clara, as barbas soltas e o olho de brasa na ponta
  const ribbonTail = (pts: Pt[], w: number, seed: number): string => {
    const q = rng(seed);
    const ks = spine(pts, 72);
    const wide = (u: number): number => w * ramp([[0, 0.5], [0.18, 0.66], [0.42, 1], [0.62, 0.94], [0.84, 0.46], [1, 0.02]])(u);
    const put = (i: number, h: number, a: number): Pt => { const k = ks[Math.min(71, Math.max(0, i))]!; return [k.p[0] + k.n[0] * h + k.t[0] * a, k.p[1] + k.n[1] * h + k.t[1] * a]; };
    // As barbas: cada uma nasce na haste, abre para o lado e desce rumo à ponta; a beira da pluma são as pontas delas.
    const rows: [string, string, string] = ['', '', ''];
    for (let i = 1; i < 70; i++) {
      for (const s of [-1, 1]) {
        const h = wide(i / 71) * s * between(q, 0.8, 1.2);
        const l = 5 + Math.abs(h) * 1.9;
        const [a, b, c, d] = [put(i, 0, 0), put(i, h * 0.8, l * 0.36), put(i, h, l), put(i, h * 0.42, l * 0.62)];
        rows[i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2] += `M${f(a[0])} ${f(a[1])}Q${f(b[0])} ${f(b[1])} ${f(c[0])} ${f(c[1])}Q${f(d[0])} ${f(d[1])} ${f(a[0])} ${f(a[1])}Z`;
      }
    }
    return (
      `<g filter="url(#${P}-fita)">${el(ribbon(ks, (u) => wide(u) * 0.62), `fill="url(#${P}-cauda-e)"`)}${el(rows[0], `fill="url(#${P}-cauda-e)"`)}${el(rows[1], `fill="url(#${P}-cauda)"`)}${el(rows[2], `fill="url(#${P}-cauda-b)"`)}</g>` +
      el(ribbon(ks, (u) => 0.75 * (1 - u * 0.75)), 'fill="#ffeeb0" fill-opacity=".92"')
    );
  };
  const tail =
    ribbonTail([[143, 254], [128, 276], [106, 292], [84, 318]], 4.6, 81) +
    ribbonTail([[157, 254], [172, 276], [194, 290], [213, 313]], 4.6, 82) +
    ribbonTail([[146, 258], [134, 284], [112, 306], [106, 344]], 5.4, 83) +
    ribbonTail([[154, 258], [168, 286], [184, 306], [193, 337]], 5.4, 84) +
    ribbonTail([[150, 260], [146, 288], [154, 314], [147, 349]], 5.8, 85);

  // ---- a coluna de fogo e as chamas da ponta das penas
  const sway = fbm(79, 2);
  const column = (x: number, y: number): number => {
    if (y > 358) return 0;
    const c = 150 + sway(y / 46, 3) * 16;
    const half = ramp([[0, 9], [0.12, 17], [0.35, 27], [0.62, 31], [0.85, 36], [1, 42]])(clamp((y - 112) / 240));
    const d = Math.abs(x - c) / half;
    // Atrás do peito o fogo é mais fundo, para a ave se ler contra ele; no pé da pira, branco.
    const core = 0.72 + 0.1 * clamp((y - 262) / 80) - 0.1 * spot(x, y, 146, 200, 24, 46);
    return clamp(1.2 - d ** 2.1) * clamp((y - 108) / 60) ** 0.55 * core * (1 + 0.3 * clamp(1 - Math.abs(d - 0.72) / 0.34));
  };
  const back = blaze({ seed: 73, box: [96, 108, 204, 356], heat: column, step: 1.35, haze: `${P}-fogo`, size: [8.4, 32], tear: 0.94 });
  // A chama que deixa cada pena: sai no rumo dela, dobra para cima e afina.
  const licks = tips.map(({ p, d }, i) => {
    const q = rng(900 + i);
    const L = between(q, 13, 21);
    const s = between(q, -3, 3);
    return Array.from({ length: 9 }, (_, j) => {
      const u = j / 8;
      const go = u * L - 5;
      const up = u * u * L * 0.42;
      return [p[0] + d[0] * go * (1 - u * 0.3) + Math.sin(u * 5 + i) * s * u, p[1] + d[1] * go * (1 - u * 0.3) - up, 2.7 * (1 - u) ** 0.8 * (0.5 + Math.min(1, u * 4) * 0.5) + 0.35, 0.92 * (1 - u * 0.62)] as const;
    });
  });
  const lick = (x: number, y: number): number => {
    let h = 0;
    for (const pts of licks) {
      if (Math.abs(x - pts[4]![0]) > 22 || Math.abs(y - pts[4]![1]) > 22) continue;
      for (let j = 0; j < 8; j++) {
        const [a, b] = [pts[j]!, pts[j + 1]!];
        const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
        const t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1));
        const e = Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t) / (a[2] + (b[2] - a[2]) * t);
        if (e < 2) h = Math.max(h, Math.exp(-(e ** 2) * 0.9) * (a[3] + (b[3] - a[3]) * t));
      }
    }
    return h;
  };
  const tipFire = blaze({ seed: 74, box: [6, 100, 294, 270], heat: lick, step: 1.05, haze: `${P}-fogo-f`, size: [4, 9], tear: 0.5 });
  const front = blaze({
    seed: 77,
    box: [94, 306, 206, 362],
    heat: (x, y) => { const d = Math.abs(x - 150) / 48; return y > 358 ? 0 : clamp(1.05 - d ** 2) * clamp((y - 306) / 42) ** 1.3 * 0.86; },
    step: 1.35,
    haze: `${P}-fogo`,
    size: [6, 17],
    tear: 1.15,
  });

  // ---- a pira: o monte de cinza, a lenha queimada com a brasa nas fendas, os carvões
  const HEAP = smooth([[66, 378], [84, 366], [104, 354], [126, 345], [150, 342], [174, 345], [196, 354], [217, 366], [236, 378], [214, 386], [150, 391], [88, 386]], true, 0.9);
  const log = (a: Pt, b: Pt, w: number, seed: number): string => {
    const q = rng(seed);
    const ks = spine([a, [(a[0] + b[0]) / 2 + between(q, -1.4, 1.4), (a[1] + b[1]) / 2 + between(q, -1.4, 1.4)], b], 30);
    const wide = (u: number): number => w * (1 + Math.sin(u * 9 + seed) * 0.07 + Math.sin(u * 23 + seed) * 0.05);
    let seams = '';
    let bark = '';
    for (let i = 0; i < 7; i++) {
      const k = ks[4 + Math.floor(q() * 20)]!;
      // A fenda acesa: corre com o veio, larga no meio e fina nas pontas.
      const [l, o] = [between(q, 4, 9), between(q, -0.55, 0.55) * w];
      const run = Array.from({ length: 7 }, (_, j): Pt => { const u = j / 6 - 0.5; const e = o + between(q, -0.7, 0.7); return [k.p[0] + k.t[0] * u * l * 2 + k.n[0] * e, k.p[1] + k.t[1] * u * l * 2 + k.n[1] * e]; });
      const fat = (s: number): string[] => run.map(([x, y], j) => `${f(x + k.n[0] * s * Math.sin((j / 6) * Math.PI) * 0.75)} ${f(y + k.n[1] * s * Math.sin((j / 6) * Math.PI) * 0.75)}`);
      seams += `M${fat(1).join('L')}L${fat(-1).reverse().join('L')}Z`;
    }
    for (const s of [-0.62, -0.26, 0.14, 0.52]) bark += `M${ks.filter((_, i) => i % 2 === 0).map((k) => `${f(k.p[0] + k.n[0] * w * (s + Math.sin(k.u * 17 + s * 9 + seed) * 0.08))} ${f(k.p[1] + k.n[1] * w * (s + Math.sin(k.u * 17 + s * 9 + seed) * 0.08))}`).join('L')}`;
    const end = ks[29]!;
    const deg = (Math.atan2(end.t[1], end.t[0]) * 180) / Math.PI;
    const face = (rx: number, ry: number): string => move(round(0, 0, rx, ry), place(end.p[0], end.p[1], deg));
    return (
      el(ribbon(ks, wide), `fill="#000" fill-opacity=".6" transform="translate(0 2)" filter="url(#${P}-b1)"`) +
      el(ribbon(ks, wide), `fill="#4a2c1c" filter="url(#${P}-lenha)"`) + el(bark, 'fill="none" stroke="#0c0504" stroke-width=".6" stroke-opacity=".75"') +
      `<clipPath id="${P}-tora-${seed}"><path d="${ribbon(ks, (u) => wide(u) * 0.86)}"/></clipPath><g clip-path="url(#${P}-tora-${seed})">` + el(seams, `fill="#ff5a10" stroke="#ff5a10" stroke-width="2" stroke-opacity=".7" filter="url(#${P}-b1)"`) + el(seams, 'fill="#ffc050" stroke="#ff7a18" stroke-width=".45"') + '</g>' +
      el(face(w * 0.42, w * 1.02), `fill="#6a4026" filter="url(#${P}-lenha)"`) + el(face(w * 0.28, w * 0.7) + face(w * 0.14, w * 0.36), 'fill="none" stroke="#1c0c06" stroke-width=".5" stroke-opacity=".9"')
    );
  };
  const coal = (x: number, y: number, s: number): string => {
    const pts = Array.from({ length: 7 }, (_, i): Pt => { const a = (i / 7) * Math.PI * 2; const k = s * between(r, 0.72, 1.12); return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.72]; });
    const heat = Math.exp(-(((x - 150) / 46) ** 2) - ((y - 354) / 17) ** 2) * between(r, 0.6, 1.2);
    return el(`M${pts.map(([a, b]) => `${f(a)} ${f(b)}`).join('L')}Z`, `fill="${heat > 0.55 ? '#e0500e' : heat > 0.24 ? '#8a200a' : '#2c1a16'}" filter="url(#${P}-carvao)"`);
  };
  const coals = Array.from({ length: 110 }, () => { const x = 150 + between(r, -1, 1) * between(r, 6, 76); const t = Math.abs(x - 150) / 80; return [x, 346 + t * 24 + between(r, 0, 1) ** 1.4 * (34 - t * 22), between(r, 1.4, 3.6)] as const; }).sort((a, b) => a[1] - b[1]).map(([x, y, s]) => coal(x, y, s)).join('');
  const backLogs = log([112, 352], [138, 330], 3.9, 1) + log([190, 353], [163, 329], 3.9, 2);
  const logs = log([92, 366], [134, 347], 4.1, 3) + log([208, 366], [166, 346], 4.1, 4) + log([108, 376], [162, 336], 4.8, 5) + log([194, 377], [136, 336], 4.8, 6);

  const wingGrad = (id: string, cx: number): string => radial(id, [cx, 196], 74, [[0, '#6a0e06'], [0.26, '#a82208'], [0.5, '#cc3e0a'], [0.72, '#ee6a14'], [0.9, '#ff9e30'], [1, '#ffce78']]);
  const defs = `
${blurs(P)}
${zones.defs}${corner.defs}${dust.defs}
${linear(`${P}-ceu`, [0, 0], [0, 420], [[0, '#090404'], [0.4, '#1a0806'], [0.74, '#3a1109'], [0.88, '#2a0c07'], [1, '#0e0504']])}
${radial(`${P}-calor`, [150, 262], 180, [[0, '#ff8a24', 0.5], [0.35, '#c83a0c', 0.28], [0.7, '#5a1206', 0.12], [1, '#000000', 0]])}
${radial(`${P}-chao`, [150, 372], 130, [[0, '#ff8a2a', 0.75], [0.3, '#b03a0c', 0.42], [0.7, '#4a1206', 0.18], [1, '#000000', 0]], 0.26)}
${wingGrad(`${P}-voo-e`, 98)}${wingGrad(`${P}-voo-d`, 202)}
${linear(`${P}-crista`, [146, 152], [184, 140], [[0, '#c8400e'], [0.4, '#f58420'], [0.8, '#ffc058'], [1, '#ffeab0']])}
${linear(`${P}-cauda`, [0, 256], [0, 346], [[0, '#a8280a'], [0.4, '#cf420c'], [0.75, '#fb8a20'], [1, '#ffd070']])}
${linear(`${P}-cauda-e`, [0, 256], [0, 346], [[0, '#5e0c05'], [0.45, '#8a1607'], [0.75, '#c2360b'], [1, '#f08a20']])}
${linear(`${P}-cauda-b`, [0, 256], [0, 346], [[0, '#d8560f'], [0.4, '#f27a18'], [0.75, '#ffb03c'], [1, '#ffe9a4']])}
${linear(`${P}-bico`, [122, 150], [118, 168], [[0, '#f8d078'], [0.5, '#d8962e'], [1, '#6a340c']])}
${relief(`${P}-pena-e`, { soft: 0.9, height: 2.2, from: 60, elevation: 46, light: '#ffdcc0', diffuse: 1.3, ambient: 0.4, spec: 0.2, shine: 18, specColor: '#ffe0a0' })}
${relief(`${P}-pena-d`, { soft: 0.9, height: 2.2, from: 120, elevation: 46, light: '#ffdcc0', diffuse: 1.3, ambient: 0.4, spec: 0.2, shine: 18, specColor: '#ffe0a0' })}
${relief(`${P}-fita`, { soft: 0.9, height: 3, from: 90, elevation: 44, light: '#ffe8c0', diffuse: 1.4, ambient: 0.36, spec: 0.3, shine: 18, specColor: '#ffd890' })}
${relief(`${P}-bico-f`, { soft: 1, height: 3.6, from: 230, elevation: 42, light: '#fff4dc', diffuse: 1.3, ambient: 0.28, spec: 0.5, shine: 24, specColor: '#fff0cc' })}
${relief(`${P}-lenha`, { soft: 1.6, height: 6, from: 282, elevation: 34, light: '#ffb468', diffuse: 1.8, ambient: 0.2, spec: 0.1, shine: 10, specColor: '#ff9a40', grain: { freq: '.12 .5', amount: 0.36, seed: 6 } })}
${relief(`${P}-carvao`, { soft: 0.8, height: 3.4, from: 275, elevation: 38, light: '#ffc890', diffuse: 1.6, ambient: 0.3, spec: 0.2, shine: 14, specColor: '#ffb060', grain: { freq: '.4 .4', amount: 0.3, seed: 9 } })}
${relief(`${P}-cinza`, { soft: 5, height: 14, from: 270, elevation: 36, light: '#ffb070', diffuse: 1.5, ambient: 0.16, spec: 0, grain: { freq: '.16 .24', amount: 0.42, seed: 4 } })}
<filter id="${P}-fogo" filterUnits="userSpaceOnUse" x="-10" y="90" width="320" height="300" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".75"/></filter>
<filter id="${P}-quente" filterUnits="userSpaceOnUse" x="0" y="90" width="300" height="290" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncG type="gamma" amplitude="1.02" exponent="1.34" offset="0"/><feFuncB type="gamma" amplitude="1" exponent="1.3" offset="0"/></feComponentTransfer></filter>
<filter id="${P}-subpelo" filterUnits="userSpaceOnUse" x="40" y="130" width="220" height="170" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="${P}-fumaca" filterUnits="userSpaceOnUse" x="0" y="60" width="300" height="360" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".011 .017" numOctaves="5" seed="41" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2 0 0 0 -.5" result="h0"/><feGaussianBlur in="h0" stdDeviation="1.8" result="h"/><feDiffuseLighting in="h" surfaceScale="30" diffuseConstant="1.1" lighting-color="#ff8848" result="d0"><fePointLight x="150" y="330" z="60"/></feDiffuseLighting><feGaussianBlur in="d0" stdDeviation="1.2" result="d"/><feColorMatrix in="d" type="matrix" values=".5 0 0 0 0  0 .4 0 0 0  0 0 .36 0 0  0 0 0 0 1" result="c"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 3.2 0 0 -1.15" result="a"/><feComposite in="c" in2="a" operator="in"/></filter>
${fadeMask(`${P}-fumaca-m`, 0, 60, 300, 360, 0.3, 0.16)}
${relief(`${P}-solo`, { soft: 1, height: 3, from: 275, elevation: 34, light: '#ff9a58', diffuse: 1.5, ambient: 0.12, spec: 0, grain: { freq: '.16 .34', amount: 0.4, seed: 12 } })}
${linear(`${P}-pe-g`, [0, 372], [0, 391], [[0, '#ffffff'], [1, '#000000']])}
<mask id="${P}-pe" maskUnits="userSpaceOnUse" x="0" y="300" width="300" height="120"><rect y="300" width="300" height="120" fill="url(#${P}-pe-g)"/></mask>
${radial(`${P}-solo-g`, [150, 374], 120, [[0, '#ffffff', 0.95], [0.5, '#ffffff', 0.5], [1, '#ffffff', 0]], 0.24)}
<mask id="${P}-solo-m" maskUnits="userSpaceOnUse" x="-10" y="340" width="320" height="90"><rect x="-10" y="340" width="320" height="90" fill="url(#${P}-solo-g)"/></mask>
<filter id="${P}-fogo-f" filterUnits="userSpaceOnUse" x="-10" y="90" width="320" height="200" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".5"/></filter>
<clipPath id="${P}-monte"><path d="${HEAP}"/></clipPath>`;

  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-calor)"/>` +
    `<rect y="60" width="300" height="360" filter="url(#${P}-fumaca)" mask="url(#${P}-fumaca-m)" opacity=".55"/>` +
    `<rect y="300" width="300" height="120" fill="url(#${P}-chao)"/>`;
  const fundo = group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, back + backLogs + zones.body);
  const sombra = `<ellipse cx="150" cy="232" rx="22" ry="34" fill="#3a0604" fill-opacity=".5" filter="url(#${P}-b6)"/>`;
  const corpo = tail + wings + torsoFur + armFur;
  const detalhe = crest + neckFur + beak + headFur + eye;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, `<g filter="url(#${P}-quente)">${corpo}</g>`) + group(`${P}-criatura-detalhe`, `<g filter="url(#${P}-quente)">${detalhe}</g>`) + group(`${P}-criatura-luz`, tipFire);
  const primeiroPlano =
    front +
    `<g mask="url(#${P}-solo-m)"><rect x="-10" y="350" width="320" height="80" fill="#3a2620" filter="url(#${P}-solo)"/></g>` +
    el(HEAP, `fill="#3a2a26" filter="url(#${P}-cinza)" mask="url(#${P}-pe)"`) + `<g clip-path="url(#${P}-monte)"><ellipse cx="150" cy="350" rx="52" ry="13" fill="#ff7a1c" fill-opacity=".65" filter="url(#${P}-b6)"/></g>` +
    coals + logs +
    `<g style="mix-blend-mode:screen"><ellipse cx="150" cy="344" rx="44" ry="13" fill="#ff8a2a" fill-opacity=".5" filter="url(#${P}-b6)"/></g>` +
    corner.body;
  // As fagulhas sobem com o ar quente: riscos curtos e tortos, nunca por cima da ave.
  const embers = Array.from({ length: 150 }, () => {
    const [x, y] = [150 + between(r, -1, 1) * between(r, 20, 118), between(r, 128, 356)];
    const l = between(r, 0.1, 6.5) * between(r, 0.2, 1);
    return { x, y, l, w: between(r, 0.24, 0.78), d: `M${f(x)} ${f(y)}q${f(between(r, -0.5, 0.5))} ${f(-l * 0.5)} ${f((x - 150) * 0.012 * l)} ${f(-l)}` };
  }).filter(({ x, y }) => all.edge(x, y) > 5 && armBody.edge(x, y) > 5 && !(x > 176 && y > 300));
  const sparks = (k: number, extra: string, color: string): string => [0.4, 0.58, 0.8].map((w, i) => `<path d="${embers.filter((e) => e.w > (i ? [0.4, 0.58, 0.8][i - 1]! : 0) && e.w <= (i < 2 ? w : 9)).map((e) => e.d).join('')}" fill="none" stroke="${color}" stroke-linecap="round" stroke-width="${f(w * k)}" ${extra}/>`).join('');
  const efeitos = `<g style="mix-blend-mode:screen">${sparks(2.6, `stroke-opacity=".5" filter="url(#${P}-b1)"`, '#ff6a14')}${sparks(1, '', '#ffb850')}</g>` + dust.body;
  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const fenix: CardSpec = {
  deck: 'bestiario',
  file: '07-fenix',
  key: '07',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'A fênix sobe de uma pira de cinzas, de asas arqueadas em volta de uma coluna de fogo, pescoço em S e penas que acabam em chama.',
  draw,
};
