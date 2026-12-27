/**
 * Raça Bestial, o Coringa: o Bode Bufão (faixa 3, presas e âmbar no topo da moldura). Um bode de frente, só a cabeça e a gola. Os dois chifres,
 * que sobem e caem para fora, são as pontas do chapéu, com um guizo em cada uma; a terceira é de pano, em dois gomos, entre eles. Olhar maroto,
 * um canto da boca mais alto que o outro e um raminho nele. No pescoço, uma coleira de couro com guizos e um cincerro. A cabeça e o pescoço são um
 * relevo de massas com pelo por cima; o chifre é osso em anéis; os guizos, bronze velho.
 *
 * A luz é a da raça: a lua por trás e do alto, à esquerda, e o calor do âmbar embaixo, à direita.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { at, el, mirror, mix, move, off, place, ramp, ribbon, round, spine, type Matrix } from '../egito/comum.ts';
import { dome, rod, type Height, type Scene } from '../armadura.ts';
import { fbm } from '../natureza.ts';
import { both, bulk, comb, fur, lighting, limb, linearOf, mass, sleek, tress, type Lamp, type Lock, type Part, type Vec } from '../pelo.ts';
import { bench, type Piece } from '../talha.ts';
import { amber, blend, BRONZE, glade, NIGHT, OXBLOOD, track } from './comum.ts';

const P = 'bw';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const flip = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]): Pt => [300 - x, y]);
const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

/** O chifre da esquerda: x, y, altura e raio, da raiz à ponta. */
const HORN: readonly (readonly [number, number, number, number])[] = [
  [121, 184, 14, 14.8],
  [115, 152, 20, 14.2],
  [102, 124, 20, 13],
  [82, 107, 16, 11.3],
  [59, 108, 10, 9],
  [43, 126, 6, 6.6],
  [39, 148, 3, 4.4],
  [40, 158, 2, 3.4],
];
const EYE: Pt = [120.6, 210];
const BELLS: readonly Pt[] = [[41, 176], [259, 176], [174, 93.5]];

/** A escala da cabeça em volta de (150, 230). */
const S = 1.14;
const X = (x: number): number => 150 + (x - 150) * S;
const Y = (y: number): number => 230 + (y - 230) * S;
const M = (x: number, y: number, z: number, rx: number, ry: number, rz: number, deg = 0): Part => mass([X(x), Y(y), z * S], [rx * S, ry * S, rz * S], deg);
const L = (...pts: readonly (readonly [number, number, number, number])[]): Part => limb(pts.map(([x, y, z, r]) => [X(x), Y(y), z * S, r * S] as const));
const at2 = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]): Pt => [X(x), Y(y)]);

const LAMPS: Lamp[] = [
  { dir: [-0.5, -0.5, 0.7], color: [1.9, 1.88, 1.68], wrap: 0.14, gloss: 0.05, shadow: 0.85 },
  { at: [196, 384, 84], color: [2.3, 1.14, 0.36], reach: 78, wrap: 0.2, gloss: 0.05, shadow: 0.6 },
  { at: [120, 70, -40], color: [6, 7.2, 6.8], reach: 150, wrap: 0.06, tight: 1.2, rim: 5.5, shadow: 0, gloss: 0.03, halo: 0.04 },
  { at: [260, 190, -20], color: [2.4, 3.2, 3.2], reach: 90, wrap: 0.06, tight: 1.2, rim: 5, shadow: 0, gloss: 0.03, halo: 0.03 },
];
const AMBIENT: Vec = [0.17, 0.19, 0.18];
/** O luar no osso: vem de cima, forte, e a beira de baixo fica na sombra, com um resto do calor da gola. */
const HORN_LIGHT: Scene = {
  sky: [0.13, 0.17, 0.18],
  ground: [0.07, 0.05, 0.035],
  horizon: 0.3,
  windows: [
    { dir: [-0.34, -0.72, 0.6], wide: 0.6, color: [3, 2.96, 2.7] },
    { dir: [0.9, -0.2, 0.2], wide: 0.7, color: [0.4, 0.62, 0.64] },
    { dir: [0.1, 0.9, 0.3], wide: 0.7, color: [0.5, 0.24, 0.08] },
  ],
};

function draw() {
  const r = rng(909);
  const scene = glade(P, { moon: [150, 178], reach: 215, bright: 0.84, ember: { at: [150, 384], reach: 120, o: 0.3 }, zones: '', seed: 5, mist: 270 });
  const shop = bench(P, { scene: NIGHT });
  const mottle = fbm(91, 3);
  /** Um anel de couro visto um pouco do alto: a parede de trás, a da frente com a costura das duas beiras e as tachas (em graus). */
  const cuff = ([cx, cy]: Pt, rx: number, ry: number, half: number, o: Omit<Piece, 'form'>, studs: readonly number[], size: number, sink = 0): [string, string] => {
    const on = (deg: number, up: number): Pt => { const a = (deg * Math.PI) / 180; return [cx + rx * Math.sin(a), cy + ry * Math.cos(a) - up]; };
    const arc = (from: number, to: number, up: number): Pt[] => Array.from({ length: 41 }, (_, i) => on(from + ((to - from) * i) / 40, up));
    const line = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
    // `sink`: perto das pontas a tira afina e escurece, porque vira para trás e o pelo a cobre.
    const turn = (deg: number): number => sink * clamp((Math.abs(deg) - 48) / 42) ** 1.5;
    const wall = (from: number, to: number): string => { const edge = (up: number): Pt[] => Array.from({ length: 41 }, (_, i) => { const d = from + ((to - from) * i) / 40; return on(d, up * (1 - 0.8 * (Math.abs(d) <= 90 ? turn(d) : 0))); }); return `${line([...edge(half), ...edge(-half).reverse()])}Z`; };
    const facing = (x: number): number => 1 - 0.8 * sink * clamp((Math.abs(x - cx) / rx - 0.72) / 0.28);
    const mid = (x: number, k: number): number => cy + k * ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
    const round3: Height = (x) => rx * 0.62 * Math.sqrt(Math.max(0.03, 1 - ((x - cx) / (rx * 1.02)) ** 2));
    const far = sink ? 62 : 82;
    const seam = line(arc(-far, far, half * 0.66)) + line(arc(-far, far, -half * 0.66));
    return [
      shop.carve(wall(90, 270), { ...o, form: (x, y) => -round3(x, y) * 0.6, open: () => 0.36, drop: 0 }),
      shop.carve(wall(-90, 90), { ...o, form: (x, y) => round3(x, y) - 1.6 * ((y - mid(x, 1)) / half) ** 2, bevel: 1.4, lip: 0.6, open: facing }) +
        el(seam, 'fill="none" stroke="#0a0604" stroke-width="1" stroke-opacity=".6" stroke-dasharray="1.9 1.3" stroke-linecap="round" transform="translate(.1 .5)"') + el(seam, 'fill="none" stroke="#e8c890" stroke-width=".6" stroke-dasharray="1.7 1.5" stroke-linecap="round"') +
        studs.map((d) => { const [x, y] = on(d, 0); const w = size * (0.45 + 0.55 * Math.cos((d * Math.PI) / 180)); return shop.carve(round(x, y, w, size), { form: dome([x, y], [w * 1.05, size * 1.05], size), ...BRONZE, bevel: 0.2, step: 0.7 }); }).join(''),
    ];
  };

  // ---- as massas
  const skull: Part[] = [
    M(150, 196, 4, 31, 30, 30),
    L([150, 182, 27, 13], [150, 208, 38, 12.4], [150, 238, 47, 11.6], [150, 262, 52, 12.4], [150, 279, 51, 13]),
    M(150, 283, 44, 18, 12, 17),
    M(150, 300, 32, 12.5, 9.4, 14),
    ...both([
      M(126, 198, 19, 12, 7.4, 11, 16),
      M(123.6, 212, 14, 8.4, 7.6, 11.6),
      M(122, 230, 3, 15, 26, 22, 8),
      L([128, 232, 15, 12.6], [135, 254, 29, 11], [140, 274, 40, 9.6]),
      M(137.6, 284, 45, 11.6, 8.8, 12, -12),
    ]),
  ];
  const trunk: Part[] = [mass([150, 286, -34], [44, 60, 34]), mass([150, 352, -28], [62, 54, 38]), mass([150, 444, -24], [122, 58, 38]), ...both([limb([[116, 336, -34, 20], [94, 366, -30, 26], [62, 402, -28, 32], [16, 446, -28, 40]]), mass([127, 408, -4], [25, 38, 30], -8)])];
  const both2 = (line: Pt[], width: number, depth: number) => [line, flip(line)].map((l) => ({ line: l, width, depth }));
  const twice = (line: Pt[], width: number, depth: number) => [at2(line), flip(at2(line))].map((l) => ({ line: l, width, depth }));
  const smile: Pt[] = [[150, 292], [143.6, 294.4], [136.4, 291.8], [131, 285.4], [129.6, 281]];
  const smirk: Pt[] = [[150, 292], [143, 294.2], [135, 290.4], [129, 281.4], [127.4, 273.4]];
  const head = bulk(skull, {
    join: 7,
    fold: 6,
    creases: [
      ...twice([[113, 211], [121, 218], [131, 219]], 2.6, 5),
      ...twice([[137, 214], [138.4, 236], [141, 262]], 2.2, 4),
      // A boca: o vinco sobe na bochecha, e do lado do raminho sobe mais.
      { line: at2(smile), width: 2, depth: 9 },
      { line: flip(at2(smirk)), width: 2, depth: 9 },
      // A bochecha que o sorriso empurra.
      { line: at2([[131.6, 274], [126.6, 279], [126.4, 286]]), width: 2, depth: 4 },
      { line: flip(at2([[130, 265], [124, 270.6], [123.4, 279.6]])), width: 2, depth: 5 },
      { line: at2([[150, 283], [150, 288], [150, 293]]), width: 1.2, depth: 4 },
      { line: at2([[150, 176], [150, 190], [150, 204]]), width: 3, depth: 2.6 },
    ],
  });
  const torso = bulk(trunk, { join: 8, fold: 4, creases: [{ line: [[150, 372], [150, 396], [150, 424]], width: 5, depth: 9 }, ...both2([[104, 366], [110, 386], [106, 420]], 5, 7)] });
  const all = bulk([...skull, ...trunk], { join: 6 });
  const headLight = lighting(head, LAMPS.map((l) => (l.rim ? { ...l, rim: 3.8 } : l)), AMBIENT, all);
  const bodyLight = lighting(torso, LAMPS.map((l) => (l.rim ? { ...l, color: [l.color[0] * 1.5, l.color[1] * 1.5, l.color[2] * 1.5] as Vec } : l)), AMBIENT, all);

  // ---- a pelagem: castanha, com a faixa creme da testa ao focinho, a sobrancelha e a queixada claras
  const [chestnut, umber, cream, tan, black] = ['#b0652c', '#5a2c12', '#f8e8c8', '#d89a58', '#241812'].map(linearOf) as [Vec, Vec, Vec, Vec, Vec];
  const headTint = (x: number, y: number): Vec => {
    const d = Math.abs(x - 150) + mottle(x / 7, y / 6) * 3.4 + mottle(x / 2.2, y / 9) * 2.6;
    let c = blend(chestnut, umber, mottle(x / 15, y / 15) * 0.9 + 0.12 + 0.6 * bump(d, y, 37, 232, 12, 40));
    c = blend(c, tan, bump(d, y, 20, 262, 12, 16) * 0.6);
    // A faixa clara desce do topete ao nariz, estreita entre os olhos e abre no focinho.
    const half = 4.4 + 12.6 * clamp((y - 226) / 62) ** 1.3 + 4 * clamp((206 - y) / 34);
    c = blend(c, cream, clamp((half - d) / 6.4 + 0.5));
    // As sobrancelhas: a da direita mais alta, de quem está aprontando.
    c = blend(c, cream, Math.max(bump(d, y + (x < 150 ? 0 : 5) + (d - 27) * (x < 150 ? -0.1 : 0.24), 27, 196, 13, 3.6), bump(d, y, 0, 312, 22, 13), bump(d, y, 25, 284, 7, 7) * 0.8) * 1.1);
    return blend(c, black, Math.max(bump(d, y, 150 - EYE[0], EYE[1], 12, 8.6) * 0.86, bump(d, y, 10, Y(281), 9.4, 5.2) * 0.72));
  };
  const bodyTint = (x: number, y: number): Vec => {
    const c = blend(chestnut, umber, 0.35 + mottle(x / 20, y / 22) * 0.9);
    const under = 0.2 + 0.8 * clamp(Math.min(head.edge(x, y), head.edge(x, y - 16) + 6) / 24) ** 0.9;
    // O pescoço é mais escuro que a cabeça: é o que a destaca, também em cinza.
    const k = 0.72 * under * (1.35 - 0.95 * clamp((y - 346) / 66)) * (1 - 0.3 * clamp((Math.abs(x - 150) - 40) / 50) * clamp((y - 360) / 30));
    return [c[0] * k, c[1] * k, c[2] * k];
  };
  const headComb = comb(
    [
      at2([[150, 286], [150, 262], [150, 232], [150, 204], [150, 176]]),
      at2([[144, 286], [142, 262], [139, 232], [136, 206], [131, 182]]),
      at2([[138, 290], [133, 270], [126, 250], [117, 232], [108, 214]]),
      at2([[136, 214], [128, 202], [120, 194], [110, 190]]),
      at2([[142, 300], [134, 296], [124, 284], [114, 262], [106, 240]]),
      at2([[146, 296], [144, 304], [143, 314]]),
      at2([[150, 296], [150, 306], [150, 320]]),
    ],
    true,
  );
  const sockets = (x: number, y: number): boolean => Math.hypot((Math.abs(x - 150) - (150 - EYE[0])) / 9.6, (y - EYE[1]) / 6.8) > 1;
  const headFur = sleek({
    haze: `${P}-subpelo`, seed: 51, box: [100, 150, 200, 326],
    where: (x, y) => head.edge(x, y) < -0.4 && sockets(x, y) && y > 169,
    comb: headComb, body: head, light: headLight, tint: headTint,
    length: (x, y) => 4 + 3.4 * clamp((Math.abs(x - 150) - 20) / 18) + 2 * clamp((190 - y) / 14),
    gap: 1.18, width: 0.52, lift: 0.1, vary: 0.24, patchy: 0.1,
  });
  // A franja da bochecha: mechas mais compridas, que abrem a beira do rosto.
  const cheeks = fur({
    haze: `${P}-subpelo`, seed: 53, loose: true, box: [96, 206, 204, 312],
    where: (x, y) => head.edge(x, y) < -0.5 && head.edge(x, y) > -7 && Math.abs(x - 150) > 22 && sockets(x, y),
    comb: comb([at2([[132, 208], [116, 226], [104, 250], [98, 274]]), at2([[136, 262], [126, 282], [118, 300]]), at2([[124, 200], [110, 212], [100, 230]])], true),
    body: head, light: headLight, tint: headTint, length: () => 13, gap: 3.4, slim: 1 / 11, strands: 5, wild: 0.3, lift: 0.3, vary: 0.3, deep: 0.5,
  });
  // A coroa de pelo de onde os chifres nascem: mechas soltas que sobem por cima da raiz do osso.
  const roots = fur({
    haze: `${P}-subpelo`, seed: 61, loose: true, box: [96, 156, 204, 196],
    where: (x, y) => { const d = Math.abs(x - 150); return d < 48 && d > 11 && y > 175 && y < 196 - 0.1 * d && head.edge(x, y) < 6; },
    comb: comb([[[150, 200], [148, 180], [146, 160]], [[134, 202], [132, 182], [129, 160]], [[118, 204], [111, 184], [103, 164]]], true),
    body: head, light: headLight, tint: (x, y) => blend(chestnut, tan, 0.25 + mottle(x / 6, y / 6) * 0.8), length: () => 15, gap: 3.4, slim: 1 / 9, strands: 5, wild: 0.36, lift: 0.36, vary: 0.36, deep: 0.5,
  });
  const bodyFur = fur({
    haze: `${P}-subpelo`, seed: 54, box: [6, 236, 294, 424],
    where: (x, y) => torso.edge(x, y) < -0.5 && !(head.edge(x, y) < -7) && !(Math.abs(x - 150) < 46 && Math.abs(y - 306 - 44 * Math.sqrt(1 - ((x - 150) / 54) ** 2)) < 5) && !(Math.abs(x - 150) < 12 && y > 354 && y < 388),
    comb: comb([[[150, 280], [150, 340], [150, 430]], [[132, 270], [122, 330], [132, 380], [144, 424]], [[116, 246], [98, 320], [108, 380], [122, 426]], [[104, 330], [78, 372], [48, 400], [16, 424]]], true),
    body: torso, light: bodyLight, tint: bodyTint,
    length: (_x, y) => 15 + 4 * clamp((y - 280) / 60), gap: (_x, y) => 3.6 + 0.9 * clamp((y - 330) / 50),
    slim: 1 / 13, deep: 0.46, strands: 4, wild: 0.52, lift: 0.34, vary: 0.42,
  });

  // ---- os chifres: osso em anéis, da raiz grossa à ponta
  const hornSpine = spine(HORN.map(([x, y]): Pt => [x, y]), 120);
  const hornR = ramp(HORN.map(([, , , q], i) => [i / (HORN.length - 1), q] as const));
  // Quantos anéis há da raiz até ali: eles se apertam com o chifre.
  const turns = hornSpine.reduce<number[]>((a, k, i) => { const p = hornSpine[Math.max(0, i - 1)]!.p; return [...a, (a.at(-1) ?? 0) + Math.hypot(k.p[0] - p[0], k.p[1] - p[1]) / (3 + 0.44 * hornR(k.u))]; }, []);
  /** A lombada do anel: sobe devagar e cai de uma vez; some na ponta lisa. */
  const swell = (t: number, u: number): number => { const q = t - Math.floor(t); return (q < 0.76 ? (q / 0.76) ** 1.2 : ((1 - q) / 0.24) ** 0.6) * clamp((0.93 - u) / 0.12) * clamp(u / 0.03); };
  const hornAt = (x: number, y: number): { u: number; s: number; t: number; h: number } => {
    const a = x > 150 ? 300 - x : x;
    let [best, i] = [1e9, 0];
    for (let j = 0; j < hornSpine.length; j++) { const p = hornSpine[j]!.p; const d = (p[0] - a) ** 2 + (p[1] - y) ** 2; if (d < best) [best, i] = [d, j]; }
    const k = hornSpine[i]!;
    const [vx, vy] = [a - k.p[0], y - k.p[1]];
    const next = hornSpine[Math.min(119, i + 1)]!.p, prev = hornSpine[Math.max(0, i - 1)]!.p;
    const gone = (vx * k.t[0] + vy * k.t[1]) / (Math.hypot(next[0] - prev[0], next[1] - prev[1]) / 2 || 1);
    const q = hornR(k.u);
    const s = (vx * k.n[0] + vy * k.n[1]) / q;
    const t = turns[i]! + gone * (((turns[Math.min(119, i + 1)]! - turns[Math.max(0, i - 1)]!) / 2) || 0) - 0.62 * (1 - Math.min(1, s * s));
    return { u: k.u, s, t, h: q * 0.92 * Math.sqrt(Math.max(0.02, 1 - s * s)) + (0.8 + q * 0.17) * swell(t, k.u) };
  };
  const rim = ribbon(hornSpine, (u) => { const i = Math.round(u * 119); return hornR(u) * (1 + 0.055 * swell(turns[i]!, u)); });
  const [bone, dirt, tip] = ['#f0dcb4', '#4a2e18', '#2a1c14'].map(linearOf) as [Vec, Vec, Vec];
  const horn = (d: string): string =>
    shop.carve(d, {
      form: (x, y) => hornAt(x, y).h, grit: (x, y) => { const k = hornAt(x, y); return mottle(k.s * 7, k.u * 26) * 0.34; },
      // O fundo de cada anel é encardido; a crista, polida; a ponta escurece.
      tint: (x, y) => { const k = hornAt(x, y); return blend(blend(dirt, bone, 0.26 + 0.74 * swell(k.t, k.u) + 0.5 * clamp((k.u - 0.84) / 0.1) + mottle(k.s * 6, k.u * 22) * 0.5), tip, clamp((k.u - 0.8) / 0.2) * 0.55); },
      matte: (x, y) => 0.7 - 0.22 * hornAt(x, y).u, own: 0.55, bevel: 1.6, lip: 0.4, z: 12, step: 1.2, tones: 10, scene: HORN_LIGHT, drop: 0.7, fall: [1.5, 3], blur: 'b3',
      open: (x, y) => 0.4 + 0.6 * clamp((hornAt(x, y).u - 0.02) / 0.16),
    });
  // O sulco de cada anel, em linha: é ele que dá o corte seco da queratina.
  let grooves = '';
  for (let n = 1; n < turns.at(-1)!; n++) {
    const pts: string[] = [];
    let last = 0;
    for (let j = 0; j <= 10; j++) {
      const s = -0.88 + (1.76 * j) / 10;
      const i = turns.findIndex((t) => t >= n + 0.62 * (1 - s * s));
      if (i < 1) continue;
      const w = (n + 0.62 * (1 - s * s) - turns[i - 1]!) / (turns[i]! - turns[i - 1]! || 1);
      const [a, b] = [hornSpine[i - 1]!, hornSpine[i]!];
      const q = hornR(b.u) * s;
      last = b.u;
      pts.push(`${pts.length ? 'L' : 'M'}${f(a.p[0] + (b.p[0] - a.p[0]) * w + b.n[0] * q)} ${f(a.p[1] + (b.p[1] - a.p[1]) * w + b.n[1] * q)}`);
    }
    if (last < 0.9) grooves += pts.join('');
  }
  const cuts = grooves + mirror(grooves);
  const hornArt = horn(rim) + horn(mirror(rim)) + el(cuts, 'fill="none" stroke="#fff6e0" stroke-opacity=".34" stroke-width=".8" stroke-linecap="round" transform="translate(-.5 -.9)"') + el(cuts, 'fill="none" stroke="#1c1008" stroke-opacity=".56" stroke-width=".8" stroke-linecap="round"');

  // ---- as orelhas: caídas para os lados, com a raiz por baixo do chifre
  const EAR: Matrix = place(108, 196, 164, 1.1);
  const SHELL = 'M-6 -7C6 -11 20 -13 34 -11C46 -9 54 -3 58 4C48 9 34 12 20 11C8 10 0 8 -6 5Z';
  const CONCHA = 'M4 -2C12 -6 24 -8 34 -6.4C42 -5 48 -1 52 3C44 6 32 7.6 20 6.6C12 6 6 3 4 -2Z';
  const e = (x: number, y: number): Pt => at(EAR, [x, y]);
  const earMass = bulk(both([limb([[...e(-2, 0), 0, 9], [...e(14, 0), 2, 11.5], [...e(32, 0), 1, 11], [...e(46, 2), -1, 7], [...e(56, 3.6), -4, 2]])]), { join: 1, creases: [e(6, -1), e(24, 0), e(40, 1), e(52, 3)].length ? [{ line: [e(6, -1), e(24, 0), e(40, 1), e(52, 3)], width: 4, depth: 12 }, { line: flip([e(6, -1), e(24, 0), e(40, 1), e(52, 3)]), width: 4, depth: 12 }] : [] });
  const earLight = lighting(earMass, LAMPS, AMBIENT, earMass);
  const inConcha = (x: number, y: number): boolean => { const [a, b] = [x > 150 ? 300 - x : x, y]; const c = Math.cos((164 * Math.PI) / 180), s = Math.sin((164 * Math.PI) / 180); const [u, v] = [((a - 108) * c + (b - 196) * s) / 1.1, (-(a - 108) * s + (b - 196) * c) / 1.1]; return ((u - 28) / 24) ** 2 + ((v + 0.2) / 6.6) ** 2 < 1; };
  const earFur = sleek({
    haze: `${P}-subpelo`, seed: 55, box: [36, 174, 264, 226],
    where: (x, y) => earMass.edge(x, y) < -0.3 && !inConcha(x, y),
    comb: comb([[e(-4, -6), e(16, -11), e(34, -10), e(60, 4)], [e(-4, 5), e(18, 10), e(34, 10), e(60, 5)]], true),
    body: earMass, light: earLight, tint: (x, y) => blend(chestnut, umber, 0.3 + mottle(x / 9, y / 9)), length: () => 6.5, gap: 1.1, width: 0.48, lift: 0.3, vary: 0.26,
  });
  const pair = (d: string): string => d + mirror(d);
  const ears = el(pair(move(SHELL, EAR)), `transform="translate(0 3)" fill="#020605" fill-opacity=".55" filter="url(#${P}-b2)"`) + el(pair(move(SHELL, EAR)), 'fill="#3a1c0c"') + el(move(CONCHA, EAR), `fill="url(#${P}-concha)"`) + el(mirror(move(CONCHA, EAR)), `fill="url(#${P}-concha-d)"`) + earFur;

  // ---- a ponta do meio do chapéu, com o guizo; a franja sai por baixo da aba e cai entre os chifres
  const hair = (k: number, x: number, y: number): string => { const w = clamp(k); const warm = clamp((x - 150) / 40) * 0.3; return w < 0.5 ? mix('#3a1a0a', '#a8602a', w * 2) : mix('#a8602a', mix('#f4d8a4', '#ffc478', warm), (w - 0.5) * 2 * clamp(1.1 - (y - 330) / 200)); };
  const paintHair = (x: number, y: number, k: number): string => hair(k, x, y);

  // A franja: três tufos, que caem para o mesmo lado e acabam em alturas diferentes.
  const fringe: Lock[] = [];
  for (const [c0, dx, long, n] of [[-13, -11, 18, 15], [13, 12, 20, 15], [0, 6, 26, 20]] as const) {
    for (let i = 0; i < n; i++) { const q = between(r, -1, 1); const len = long * between(r, 0.45, 1.08); const kick = between(r, -3, 4); fringe.push({ path: [[150 + c0 * 0.7 + q * 11, 174 - between(r, 0, 3)], [150 + c0 * 0.8 + q * 13 + dx * 0.4, 179], [150 + c0 + q * 10 + dx * 0.95, 178 + len * 0.55], [150 + c0 + q * 6 + dx * 0.95 + kick, 178 + len * 1.15]], w: between(r, 0.9, 2), tone: -q * 0.7 + between(r, -0.7, 0.6) }); }
  }

  // A ponta do meio do chapéu: dois gomos de pano, um cor de sangue e outro escuro, que sobem de uma aba de couro presa entre os chifres.
  const weave = fbm(77, 4);
  /** O eixo do cone: a ponta de pano dobra com o peso do guizo. */
  const HAT = spine([[150, 178], [149.2, 150], [150.4, 118], [156, 96], [166, 86.5]], 90);
  const hatW = (u: number): number => 3.2 + 27.6 * (1 - u) ** 0.84;
  const inHat = track(HAT);
  const across = (x: number, y: number): { u: number; s: number } => { const k = inHat(x, y); return { u: k.u, s: k.side / hatW(clamp(k.u)) }; };
  const hatRod = rod(HAT, (u) => hatW(u) * 1.03, 0.92);
  // As dobras descem da ponta para a aba, como o pano pende.
  const along2 = (side: number, from: number, to: number): Pt[] => [0, 0.5, 1].map((t) => { const k = HAT[Math.round((from + (to - from) * t) * 89)]!; return off(k, side * (1 + 0.1 * Math.sin(3 * t)) * hatW(k.u)); });
  const folds = [{ line: along2(0.5, 0.02, 0.98), width: 3.2, depth: 3.4 }, { line: along2(-0.46, 0.02, 0.98), width: 3.4, depth: 3.2 }];
  const gore = (s: 1 | -1): string =>
    shop.carve(`${[...HAT.map((k) => k.p), ...[...HAT].reverse().map((k) => off(k, s * hatW(k.u)))].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')}Z`, {
      form: hatRod, grit: (x, y) => weave(x / 2.2, y / 2.2) * 0.36, ridges: folds,
      tint: (x, y) => blend(s < 0 ? [0.42, 0.02, 0.016] : [1.02, 0.47, 0.045], s < 0 ? [0.5, 0.034, 0.026] : [1.1, 0.58, 0.085], weave(x / 9, y / 9) * 0.3 + 0.5), matte: 0.74, own: 0.72,
      open: (x, y) => { const k = across(x, y); return 1.2 - 0.62 * clamp((k.s + 0.1) / 1.1) ** 1.4 - 0.5 * clamp((-k.s - 0.6) / 0.4) - 0.55 * clamp((0.26 - k.u) / 0.26); }, bevel: 1.4, lip: 0.5, z: 10, step: 1.1, tones: 9, scene: HORN_LIGHT, drop: 0.75, fall: [2, 4], blur: 'b3',
    });
  const pleat = HAT.slice(3, 84).map((k, i) => `${i ? 'L' : 'M'}${f(k.p[0])} ${f(k.p[1])}`).join('');
  const cap = HAT[84]!;

  const hat =
    gore(1) + gore(-1) + el(pleat, 'fill="none" stroke="#070302" stroke-width="1.5" stroke-opacity=".8"') + el(pleat, 'fill="none" stroke="#e8c890" stroke-width=".9" stroke-dasharray="2.8 2.2" stroke-linecap="round"') +
    shop.strap(spine([off(cap, -6.4, -1), off(cap, 0, 1), off(cap, 6.4, -1)], 12), 2.6, { ...BRONZE, z: 20, step: 0.9 });
  const BRIM = { tint: (a: number, b: number): Vec => blend([0.24, 0.12, 0.05], [0.36, 0.19, 0.085], mottle(a / 5, b / 5) + 0.4), matte: 0.6, z: 18, step: 1, drop: 0.8, fall: [0, 2.4], blur: 'b2' } as const;
  // O chapéu é pequeno e assenta no topete, entre os chifres: eles nascem do crânio, dos lados da aba.
  const [behindBrim, hatBrim] = cuff([150, 166], 28, 8.4, 4.6, { ...BRIM }, [-24, 0, 24], 1.5, 0.8);
  const bangs = tress(57, fringe, paintHair, { strands: 4, width: 0.5, lit: -1 });

  // ---- a barbicha: nasce por baixo do queixo e se junta numa ponta torta
  const beardLocks: Lock[] = [];
  for (let i = 0; i < 64; i++) { const q = between(r, -1, 1); const len = (52 - 26 * Math.abs(q)) * between(r, 0.5, 1.12); const sway = between(r, -3, 3); const kick = between(r, -2, 5); beardLocks.push({ path: [[150 + q * 15.4, 301 + (1 - q * q) * 6 + between(r, -2, 3)], [150 + q * 18 + sway * 0.4, 305 + len * 0.3], [150 + q * 13 - 1 + sway, 305 + len * 0.62], [150 + q * 9 + 1.6 + sway * 0.8, 306 + len * 0.86], [150 + q * 7 + 4 + sway * 0.6 + kick, 306 + len]], w: between(r, 0.8, 2), tone: -q * 0.8 + between(r, -0.9, 0.5) }); }
  beardLocks.sort((a, b) => Math.abs(b.path[0]![0] - 150) - Math.abs(a.path[0]![0] - 150));
  const paintBeard = (x: number, y: number, k: number): string => mix(mix('#5e3c22', '#c09a6a', clamp(k * 1.7)), mix('#fff0d0', '#ffcf90', clamp((x - 140) / 26)), clamp((k - 0.3) * 1.5 * (1.15 - 0.7 * clamp((y - 312) / 40))));
  const beard = el('M134 306C132 326 142 352 154 362C162 350 168 326 166 306Z', `fill="#020403" fill-opacity=".6" filter="url(#${P}-b3)" transform="translate(3 4)"`) + tress(58, beardLocks, paintBeard, { strands: 4, width: 0.5, lit: -1 });

  // ---- os olhos: a pupila deitada do bode, a íris de âmbar e a pálpebra caída, uma mais que a outra
  const eye = (s: 1 | -1): string => {
    const m = place(s > 0 ? EYE[0] : 300 - EYE[0], EYE[1], 8 * s, 1.16, s < 0);
    const lid = s > 0 ? 0 : 1.7;
    const top = (dy: number): string => `M-9 0.4C-6.4 ${f(-5 + lid + dy)} -2 ${f(-6.6 + lid + dy)} 2 ${f(-5.6 + lid + dy)}C5.4 ${f(-4.6 + lid + dy)} 7.6 -1.6 9 2.2`;
    return (
      el(move('M-10.4 0.6C-7.4 -6.8 -2 -8.6 2.4 -7.4C6.8 -6 9.2 -2 11.4 3.6C8.4 4.4 5.4 7 0.6 7.2C-4.4 7.2 -8.6 4 -10.4 0.6Z', m), `fill="#170d08" filter="url(#${P}-palpebra)"`) +
      el(move(`${top(0)}C6 4.6 3.6 5.8 0.4 5.8C-4 5.8 -7.4 3.4 -9 0.4Z`, m), `fill="url(#${P}-iris)"`) +
      el(move('M-5.4 -0.2C-5.4 -1.8 -3.6 -2.2 0 -2.2C3.8 -2.2 5.8 -1.6 5.8 0.2C5.8 1.8 3.8 2.2 0.2 2.2C-3.6 2.2 -5.4 1.6 -5.4 -0.2Z', m), 'fill="#0a0402"') +
      el(move(`${top(0)}C5.6 ${f(0.4 + lid)} 3 ${f(-2.6 + lid)} -0.4 ${f(-2.9 + lid)}C-4 ${f(-3 + lid)} -7 ${f(-1.6 + lid * 0.6)} -9 0.4Z`, m), 'fill="#080301" fill-opacity=".7"') +
      el(move('M-5 3.8C-2 5.4 3 5.4 6 3.2C3.4 4.2 -1.6 4.6 -5 3.8Z', m), 'fill="#ffdf96" fill-opacity=".7"') +
      el(round(...at(m, [s > 0 ? -3.4 : 3.6, -2.6 + lid * 0.7]), 1.7, 1.3), 'fill="#fbffff"') + el(round(...at(m, [s > 0 ? 3.8 : -3.4, 2.4]), 0.8, 0.6), 'fill="#fff0c0" fill-opacity=".85"') +
      el(move(`M-10.8 0.4C-7.6 ${f(-7 + lid)} -2 ${f(-8.6 + lid)} 2.4 ${f(-7.4 + lid)}C6.8 ${f(-6 + lid)} 9 -2 10.6 2.8C8 ${f(-1.6 + lid)} 5.4 ${f(-4.4 + lid)} 2 ${f(-5.2 + lid)}C-2 ${f(-6.2 + lid)} -6.6 ${f(-4.4 + lid)} -10.8 0.4Z`, m), 'fill="#0b0604"')
    );
  };
  // ---- o nariz: as duas narinas em vírgula e o sulco
  const N = (d: string): string => move(d, place(150, Y(281), 0, 1.12));
  const nose =
    el(N('M0 -7C4 -8.2 10 -7.4 12.6 -4C14 -1 12 2.4 8 3.4C5 4.2 2.4 5.4 0 8.4C-2.4 5.4 -5 4.2 -8 3.4C-12 2.4 -14 -1 -12.6 -4C-10 -7.4 -4 -8.2 0 -7Z'), `fill="#5e3a30" fill-opacity=".92" filter="url(#${P}-nariz)"`) +
    el(pair(N('M-3.6 0.4C-4.4 -2.8 -8 -5 -11 -3.6C-12.6 -2.4 -12 0 -10 1C-10 -0.8 -8.6 -1.4 -7 -0.8C-5.4 0 -4 1.6 -3.6 0.4Z')), 'fill="#050202"') +
    el(N('M-8 -6C-4.6 -7.2 -1.6 -7 1.4 -6.4C-1.4 -5.2 -4.8 -4.6 -8 -6Z'), `fill="#eaf6ee" fill-opacity=".6" filter="url(#${P}-b05)"`) +
    el(N('M0 3V11'), 'fill="none" stroke="#140806" stroke-width="1" stroke-linecap="round"');
  const lips = [at2(smile), flip(at2(smirk))].map((l) => ribbon(spine(l, 24), (u) => 0.12 + 1.35 * Math.sin(Math.PI * clamp(u * 0.94 + 0.05)) ** 0.8)).join('');
  const mouth = el(lips, `fill="#0a0302" fill-opacity=".6" filter="url(#${P}-b1)" transform="translate(0 1.6)"`) + el(lips, 'fill="#120504"') + el(lips, `fill="none" stroke="#fff0d4" stroke-opacity=".34" stroke-width=".7" transform="translate(0 2.4)" filter="url(#${P}-b05)"`);

  // ---- o raminho no canto da boca
  const twig = spine([[X(161), Y(291)], [X(177), Y(293)], [X(194), Y(289.6)], [X(208), Y(281)]], 30);
  let leaves = '';
  for (const [u, deg, s] of [[0.42, 62, 0.84], [0.62, -58, 0.9], [0.8, 48, 0.8], [1, -20, 1]] as const) { const k = twig[Math.round(u * 29)]!; const m = place(k.p[0], k.p[1], (Math.atan2(k.t[1], k.t[0]) * 180) / Math.PI + deg, s); leaves += el(move('M0 0C4 -5 11 -6 17 0C11 5.4 4 5 0 0Z', m), `fill="#6b8440" filter="url(#${P}-folha)"`) + el(move('M0 0C5 -0.6 11 -0.6 16 0M5 -0.4L8 -3M8 -0.4L11 -3M5 0L8 2.8M8 0L11 2.6', m), 'fill="none" stroke="#c8d49a" stroke-width=".5" stroke-opacity=".7"'); }
  const sprig = el(ribbon(twig, (u) => 1.1 - 0.5 * u), `transform="translate(1 2.4)" fill="#000" fill-opacity=".5" filter="url(#${P}-b1)"`) + el(ribbon(twig, (u) => 1.1 - 0.5 * u), `fill="#8a6a34" filter="url(#${P}-folha)"`) + leaves;

  // ---- a coleira: uma tira de couro cor de sangue que dá a volta no pescoço, com tachas, guizos e o cincerro
  const ding = (p: Pt, q: number, dir: Pt, deg = 0): string => shop.bell(p[0], p[1], q, { dir, deg, metal: BRONZE, dark: '#1c0c04', light: '#ffe6b0' });
  /** O pescoço visto de frente é uma elipse: a tira some dos lados por baixo da juba, quase de pé. */
  const round4 = (deg: number, out = 0): Pt => { const a = (deg * Math.PI) / 180; return [150 + (54 + out) * Math.sin(a), 306 + (44 + out) * Math.cos(a)]; };
  const worn = fbm(304, 4);
  const girth = spine(Array.from({ length: 25 }, (_, i) => round4(-73 + i * 6.1)), 90);
  const belt = shop.strap(girth, (u) => 8 * (0.72 + 0.28 * Math.sin(Math.PI * u)), {
    tint: (x, y) => blend(OXBLOOD, [0.5, 0.075, 0.045], clamp(worn(x / 7, y / 7) * 1.3 + 0.55)), grit: (x, y) => worn(x / 2.6, y / 2.6) * 0.6, matte: 0.56, z: 14, step: 1.1, tones: 8, bevel: 1.6, lip: 0.9,
    open: (x) => 1.1 - 0.75 * clamp((Math.abs(x - 150) - 26) / 28) ** 1.4, drop: 0.95, fall: [1, 5], blur: 'b3', stitch: '#ecd0a0',
  });
  const tacks = [-66, -50, -20, 20, 50, 66].map((d) => { const p = round4(d); return shop.carve(round(p[0], p[1], 2.5, 2.5), { ...BRONZE, form: dome(p, [2.6, 2.6], 2.4), bevel: 0.2, z: 20, step: 0.8, drop: 0.85, fall: [0.5, 1.2] }); }).join('');
  const side = [-60, 60, -34, 34].map((d) => { const q = Math.abs(d) > 40 ? 4.8 : 6; const p = round4(d, 7 + q); return ding(p, q, [-Math.sin((d * Math.PI) / 180) * 0.5, -0.9]); }).join('');
  const collar = belt + tacks + side;

  // A juba do pescoço cai por cima da tira e esconde as pontas dela.
  const mane = (x: number, y: number): Vec => { const c = blend(chestnut, umber, 0.3 + mottle(x / 12, y / 12)); return [c[0] * 0.74, c[1] * 0.74, c[2] * 0.74]; };
  const sag = (d: number): number => 338 - 0.0083 * d * d;
  const ruff = fur({
    haze: `${P}-subpelo`, seed: 59, loose: true, box: [66, 262, 234, 340],
    where: (x, y) => { const d = Math.abs(x - 150); return d < 70 && torso.edge(x, y) < 3 && y > sag(d) - 40 && y < sag(d) - 14 - 3 * Math.sin(x * 0.7); },
    comb: comb([[[150, 280], [150, 320], [150, 360]], [[126, 270], [122, 316], [120, 356]], [[106, 260], [96, 300], [88, 340]], [[92, 262], [80, 296], [68, 330]]], true),
    body: torso, light: bodyLight, tint: mane, length: () => 21, gap: 3.2, slim: 1 / 9, strands: 5, wild: 0.32, lift: 0.26, vary: 0.4, deep: 0.46,
  });
  // As que abraçam a aba do chapéu.
  const overBrim = fur({
    haze: `${P}-subpelo`, seed: 65, loose: true, box: [118, 168, 182, 190],
    where: (x, y) => { const d = Math.abs(x - 150); return d > 9 && d < 36 && y > 177 - 0.12 * d && y < 190 && (d > 17 || mottle(x / 3, 7) > 0.02); },
    comb: comb([[[138, 200], [133, 180], [128, 160]], [[124, 200], [119, 182], [112, 164]]], true),
    body: head, light: headLight, tint: (x, y) => blend(chestnut, tan, 0.3 + mottle(x / 6, y / 6) * 0.8), length: () => 15, gap: 3, slim: 1 / 9, strands: 5, wild: 0.42, lift: 0.36, vary: 0.4, deep: 0.5,
  });
  // O cincerro: o sino de bronze dos bodes, com o âmbar engastado, que acende a coleira por baixo.
  const stone = amber(P, 'ambar', 150, 380, 6.8, 7.8, { bug: false, glow: 0.8 });
  const jewel =
    shop.strap(spine([[150, 345], [150, 354], [150, 366]], 12), 4.4, { ...BRONZE, z: 22, step: 0.9, drop: 0.85, fall: [0.6, 1.8] }) +
    shop.carve('M138.6 368C138.6 361.6 161.4 361.6 161.4 368L167 396.6C160 400.6 140 400.6 133 396.6Z', { ...BRONZE, form: (x, y) => { const w = 12 + 5.6 * clamp((y - 366) / 32); return w * Math.sqrt(Math.max(0.04, 1 - ((x - 150) / (w * 1.03)) ** 2)) - 0.012 * Math.max(0, 374 - y) ** 2; }, grit: (x, y) => worn(x / 3, y / 3) * 0.7, bevel: 1.4, lip: 0.6, z: 18, step: 1, tones: 9, drop: 0.95, fall: [1.6, 4], blur: 'b3' }) +
    el('M133.6 394.4C141 398.4 159 398.4 166.4 394.4', 'fill="none" stroke="#1c0c04" stroke-width="1.1" stroke-opacity=".8"') + el('M134 393C141 397 159 397 166 393', 'fill="none" stroke="#ffe6b0" stroke-width=".6" stroke-opacity=".6"') +
    shop.carve(round(150, 380, 9, 10), { ...BRONZE, form: dome([150, 380], [10.4, 11.6], 5), bevel: 1.4, z: 26, step: 0.9, drop: 0.85, fall: [0.4, 1.6] }) + stone.body;

  // ---- os guizos dos chifres e o do topete
  const bells = ding(BELLS[0]!, 11.5, [0, -1], 6) + ding(BELLS[1]!, 11.5, [0, -1], -6) + ding(BELLS[2]!, 10, [-0.75, -0.66], -48);

  const defs = `
${blurs(P)}${scene.defs}

<radialGradient id="${P}-iris" cx=".5" cy=".72" r=".66"><stop offset="0" stop-color="#ffe08a"/><stop offset=".42" stop-color="#f0a02c"/><stop offset=".8" stop-color="#9a4e0c"/><stop offset="1" stop-color="#3a1602"/></radialGradient>
<linearGradient id="${P}-concha" gradientUnits="userSpaceOnUse" x1="112" y1="0" x2="50" y2="0"><stop offset="0" stop-color="#1a0c08"/><stop offset=".5" stop-color="#6a3a2c"/><stop offset="1" stop-color="#c08868"/></linearGradient>
<linearGradient id="${P}-concha-d" gradientUnits="userSpaceOnUse" x1="188" y1="0" x2="250" y2="0"><stop offset="0" stop-color="#1a0c08"/><stop offset=".5" stop-color="#5c3226"/><stop offset="1" stop-color="#a87258"/></linearGradient>
<filter id="${P}-subpelo" filterUnits="userSpaceOnUse" x="-20" y="80" width="340" height="360" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".8"/></filter>
<filter id="${P}-fino" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".6"/></filter>
${stone.defs}
<filter id="${P}-palpebra" x="-15%" y="-15%" width="130%" height="130%"><feGaussianBlur stdDeviation=".5"/></filter>
<filter id="${P}-nariz" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="h"/><feDiffuseLighting in="h" surfaceScale="7" diffuseConstant="1" lighting-color="#ffffff" result="d"><feDistantLight azimuth="235" elevation="42"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.5" k2=".15" k3="0" k4="0" result="c"/><feComposite in="c" in2="SourceAlpha" operator="in"/></filter>
<filter id="${P}-folha" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation=".9" result="h"/><feDiffuseLighting in="h" surfaceScale="2.6" diffuseConstant="1" lighting-color="#ffffff" result="d"><feDistantLight azimuth="230" elevation="46"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.4" k2=".2" k3="0" k4="0" result="c"/><feComposite in="c" in2="SourceAlpha" operator="in"/></filter>
${shop.defs()}`;

  const fundo = group(`${P}-fundo-longe`, scene.longe) + group(`${P}-fundo-meio`, scene.meio);
  const sombra = `<ellipse cx="150" cy="304" rx="104" ry="76" fill="#7fb8ac" fill-opacity=".24" filter="url(#${P}-b12)"/><ellipse cx="150" cy="366" rx="58" ry="34" fill="#1c0d06" filter="url(#${P}-b3)"/>`;
  const figura =
    group(`${P}-artefato-sombra`, sombra) +
    group(`${P}-artefato-corpo`, bodyFur + collar + jewel + ruff + ears + hornArt + headFur + cheeks + roots + behindBrim + hat + bangs + hatBrim + overBrim + beard) +
    group(`${P}-artefato-detalhe`, eye(1) + eye(-1) + nose + sprig + mouth) +
    group(`${P}-artefato-luz`, bells);
  const efeitos = `<g fill="#ffc46a" filter="url(#${P}-b05)">${motes(911, 34, 190, 330, 110, 90, 0.4, 1.2)}</g><g fill="#e8fff4">${motes(912, 26, 150, 190, 140, 90, 0.3, 0.8)}</g>${scene.dust}`;
  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const bode: CardSpec = {
  deck: 'bestial',
  file: 'coringa-bode',
  key: 'WILD',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'O bode bufão de frente, com um guizo na ponta de cada chifre e outro no chapéu, um raminho na boca e a coleira com o cincerro.',
  crest: 'presas',
  draw,
};
