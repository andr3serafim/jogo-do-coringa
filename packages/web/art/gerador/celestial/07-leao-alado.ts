/**
 * Celestial 7, o Leão Alado (faixa 3: recorte de ouro). De corpo inteiro, sentado de perfil no alto de um rochedo, virado para a esquerda,
 * a cabeça erguida e a asa aberta para o alto, diante de uma lua cheia enorme. A lua fica atrás: acende de ouro o dorso, a juba e a beira das
 * penas, e o corpo entra na sombra ametista; um claro quente da esquerda segura o rosto e o peito da juba. A cabeça e o corpo são relevos
 * (`pelo.ts`); a juba nasce na margem da face e corre com o pente, tufo por cima de tufo. Família de cor: ametista e ouro.
 */
import { between, blurs, f, group, inCalmZone, motes, rng, star8, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, mix, move, place, radial, ramp, relief, ribbon, spine } from '../egito/comum.ts';
import { bulk, comb, contour, hexOf, hug, lighting, limb, linearOf, mass, roots, sleek, tress, within, type Lamp, type Lock, type Part, type Vec } from '../pelo.ts';
import { spanTo } from '../pena.ts';
import { plume, wing, type Plume } from '../asa.ts';
import { fbm } from '../natureza.ts';

const P = 'c07';
const MOON: Pt = [182, 200];
const MOON_R = 94;
const GROUND = 336;

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = clamp(k);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const spot = (x: number, y: number, cx: number, cy: number, rx: number, ry = rx): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

/** As luzes: o claro quente da esquerda, a lua atrás (só a beira), o reflexo ametista de baixo e o céu. */
const LAMPS: Lamp[] = [
  { dir: [-0.62, -0.46, 0.64], color: [1.42, 1.02, 0.6], wrap: 0.1, gloss: 0.05, shadow: 0.75 },
  { at: [196, 150, -34], color: [11, 7.6, 3.2], reach: 120, wrap: 0.04, tight: 1.2, rim: 5, shadow: 0, gloss: 0.02, halo: 0.02 },
  { dir: [-0.5, 0.66, 0.4], color: [0.36, 0.17, 0.46], wrap: 0.08, gloss: 0, shadow: 0.4 },
  { dir: [0.5, -0.5, 0.7], color: [0.3, 0.2, 0.34], wrap: 0.08, gloss: 0.03, shadow: 0.5 },
];
const AMBIENT: Vec = [0.13, 0.075, 0.2];

type Joint = readonly [number, number, number, number];

function draw() {
  const r = rng(727);
  const zones = calm(P, '#06021a', 0.88, false, 'vm');
  const corner = calm(`${P}-r`, '#06021a', 0.62, false, 'c');
  const dust = film(`${P}-grao`, 17, 0.1);
  const mottle = fbm(77, 3);

  // ---- a cabeça, de perfil para a esquerda: crânio, testa, osso do nariz, beiço de cima, maçã, mandíbula e queixo
  const skull: Part[] = [
    mass([106, 158, 2], [25, 23, 24]),
    mass([91, 151, 9], [14, 9.4, 13], -16),
    limb([[94, 154, 10, 13.4], [78, 157, 13, 11.6], [64, 160, 13, 9.8], [54, 161.6, 12, 8.4]]),
    mass([61, 172.6, 15], [15.6, 11, 14], 8),
    mass([51.6, 168, 12], [9.4, 10, 11]),
    mass([94, 178, 12], [19, 17.6, 15], 12),
    limb([[72, 165, 21, 3.6], [86, 167, 23, 5], [100, 165, 19, 5.4]]),
    limb([[98, 191, 6, 10.4], [80, 194.6, 9, 8.6], [66, 194.4, 9, 7.6]]),
    mass([58.6, 193.4, 9], [8, 7.6, 9]),
    mass([84, 149.6, 20], [8.6, 3.4, 6], -18),
  ];
  const head = bulk(skull, {
    join: 6,
    fold: 6,
    creases: [
      { line: [[45, 180.6], [54, 183.8], [64, 187], [73, 190], [79, 192]], width: 1.6, depth: 7 },
      { line: [[78, 160], [84, 160.6], [91, 157.4], [95, 154.6]], width: 2.6, depth: 6 },
      { line: [[78, 166], [81, 175], [81, 185]], width: 4, depth: 1.4 },
      { line: [[60, 160], [68, 165], [76, 165.6]], width: 2.2, depth: 3 },
      { line: [[49.4, 166], [48.6, 174], [47, 180]], width: 1.1, depth: 3 },
      { line: [[86, 194], [95, 190], [104, 182]], width: 3, depth: 3.4 },
    ],
  });

  // ---- o corpo, sentado: peito, ombro, costela, lombo, garupa e as pernas de perto
  const leg = (js: readonly Joint[]): Part => limb(js);
  const toes = (xs: readonly number[], y: number, z: number, k: number): Part[] => xs.map((x, i) => mass([x, y + i * 0.5, z + i * 1.2], [5 * k, 4.6 * k, 5 * k]));
  const trunk: Part[] = [
    mass([110, 240, 0], [25, 38, 24]),
    mass([128, 246, 8], [25, 34, 20], 10),
    mass([160, 250, -2], [46, 37, 28], 26),
    mass([200, 266, -4], [36, 30, 25], 40),
    mass([224, 292, 6], [35, 37, 25], -8),
    mass([210, 296, 12], [28, 25, 20], -24),
    leg([[206, 292, 14, 20], [194, 303, 17, 15], [186, 315, 17, 10.4], [190, 324, 14, 8]]),
    leg([[250, 322, 6, 11], [228, 327.4, 11, 8], [204, 328.6, 13, 7], [182, 329.4, 14, 6.8]]),
    ...toes([166, 171, 176.6], 330.4, 15, 1.06),
    leg([[122, 258, 14, 17], [117, 276, 17, 12.4], [111, 296, 17, 9.4], [106, 313, 17, 8.2], [101, 325, 17, 8.4]]),
    mass([119, 284, 15], [9.6, 8, 9]),
    ...toes([87, 92, 98], 329.6, 18, 1.1),
  ];
  const body = bulk(trunk, {
    join: 7,
    fold: 7,
    creases: [
      { line: [[238, 254], [214, 262], [196, 276], [184, 296], [178, 312]], width: 7, depth: 5 },
      { line: [[152, 222], [146, 242], [137, 260], [132, 276]], width: 5, depth: 5 },
      { line: [[166, 250], [160, 268], [152, 282]], width: 5, depth: 1.8 },
      { line: [[178, 256], [172, 272], [165, 284]], width: 5, depth: 1.6 },
      { line: [[236, 300], [222, 316], [204, 321]], width: 4, depth: 3.4 },
      ...[89.6, 95.2].map((x) => ({ line: [[x, 325], [x - 0.8, 331], [x - 1, 336]] as Pt[], width: 0.8, depth: 5 })),
      ...[168.6, 174].map((x) => ({ line: [[x, 326], [x - 0.8, 331.6], [x - 1, 336]] as Pt[], width: 0.8, depth: 5 })),
    ],
  });
  const far = bulk([leg([[136, 268, -16, 14], [134, 290, -16, 9.4], [131, 310, -16, 8], [127, 324, -16, 8]]), ...toes([115, 120, 125.6], 329, -14, 1), leg([[172, 316, -14, 10], [160, 327, -14, 7]]), ...toes([146, 151, 156], 330, -14, 0.96)], { join: 5 });
  const all = bulk([...skull, ...trunk], { join: 5 });
  // A juba tem o relevo dela, para a luz saber onde é frente e onde é costa.
  const hood = bulk([mass([124, 172, 2], [44, 46, 30]), mass([122, 212, 6], [42, 48, 30]), mass([108, 236, 8], [28, 40, 26])], { join: 10 });

  // ---- a cor do pelo
  const GOLD = linearOf('#e6a652');
  const HONEY = linearOf('#f6cf8c');
  const CREAM = linearOf('#fff0d0');
  const RUSSET = linearOf('#a8602e');
  const PLUM = linearOf('#54285c');
  const headTint = (x: number, y: number): Vec => {
    let c = blend(GOLD, HONEY, 0.35 + mottle(x / 14, y / 14) * 0.4);
    c = blend(c, RUSSET, Math.max(spot(x, y, 98, 142, 15, 9) * 0.55, spot(x, y, 104, 176, 13, 16) * 0.35, spot(x, y, 68, 154, 12, 4) * 0.3));
    c = blend(c, CREAM, Math.max(spot(x, y, 58, 178, 16, 11) * 0.9, spot(x, y, 60, 196, 12, 8) * 0.95, spot(x, y, 85, 163.6, 8, 3.6) * 0.8, spot(x, y, 90, 146.4, 7, 2.6) * 0.6));
    return blend(c, linearOf('#4a2018'), Math.max(spot(x, y, 86, 157.4, 8, 4.4) * 0.6, spot(x, y, 77.6, 192, 4, 2.4) * 0.25));
  };
  const bodyTint = (x: number, y: number): Vec => {
    let c = blend(GOLD, RUSSET, 0.25 + mottle(x / 20, y / 20) * 0.35 + clamp((y - 250) / 120) * 0.4);
    c = blend(c, HONEY, spot(x, y, 100, 318, 16, 20) * 0.3);
    c = blend(c, PLUM, clamp((x - 160) / 90) * 0.72 + clamp((y - 270) / 60) * 0.4 * clamp((x - 116) / 30));
    // O canto do naipe fica na sombra.
    const k = 1 - 0.62 * clamp((x - 176) / 40) * clamp((y - 268) / 40);
    return [c[0] * k, c[1] * k, c[2] * k];
  };
  const headComb = hug(comb([
    [[52, 160], [66, 156], [80, 151], [92, 144], [106, 136]],
    [[56, 166], [70, 163], [84, 163], [100, 160], [120, 156]],
    [[48, 172], [58, 176], [70, 180], [84, 180], [104, 176], [122, 172]],
    [[54, 198], [66, 198], [80, 200], [96, 198], [112, 192]],
  ]), head, 4);
  const bodyComb = hug(comb([
    [[118, 200], [150, 216], [186, 236], [222, 256], [246, 284], [256, 318]],
    [[108, 206], [122, 240], [120, 272], [110, 304], [98, 330]],
    [[92, 212], [90, 250], [104, 286], [102, 326]],
    [[136, 220], [156, 248], [182, 268], [204, 290], [198, 312]],
    [[210, 266], [222, 292], [232, 314], [246, 326]],
    [[244, 326], [214, 328], [186, 330], [164, 332]],
  ]), body, 5);
  const coat = { haze: `${P}-subpelo`, width: 0.38, lift: 0.03, wild: 0.1, vary: 0.14, patchy: 0.06 };
  const headFur = sleek({ ...coat, seed: 71, box: [36, 126, 134, 208], where: (x, y) => head.edge(x, y) < -0.6 && x < 128, comb: headComb, body: head, light: lighting(head, LAMPS, AMBIENT, head), tint: headTint, length: (x) => 1.7 + 1.9 * clamp((x - 58) / 50), gap: 1.2 });
  const bodyFur = sleek({ ...coat, seed: 72, box: [74, 200, 266, 338], where: (x, y) => body.edge(x, y) < -0.6 && !(y < 236 && x < 126), comb: bodyComb, body, light: lighting(body, LAMPS, AMBIENT, all), tint: bodyTint, length: (_x, y) => (y > 300 ? 2.7 : 4.6), gap: 2 });
  const farFur = sleek({ ...coat, seed: 73, box: [104, 262, 186, 340], where: (x, y) => far.edge(x, y) < -0.6 && body.edge(x, y) > -2, comb: hug(comb([[[136, 268], [132, 300], [118, 332]], [[172, 316], [150, 332]]]), far, 4), body: far, light: lighting(far, LAMPS, AMBIENT, all), tint: (x, y) => { const c = bodyTint(x, y); return [c[0] * 0.4, c[1] * 0.34, c[2] * 0.62]; }, length: () => 2.4, gap: 1.5 });

  // ---- a juba: cada tufo nasce na raiz, segue o pente e cai um pouco com o peso; quem está perto da face fica por cima
  const MANE_ROOTS: Pt[] = [[100, 134], [112, 126], [132, 125], [152, 134], [166, 154], [172, 180], [170, 208], [158, 232], [138, 248], [114, 252], [94, 240], [88, 226], [88, 212], [96, 206], [106, 197], [115, 184], [117, 166], [112, 149], [104, 141]];
  const flow = comb([
    [[98, 142], [112, 128], [132, 116], [152, 116]],
    [[110, 146], [128, 134], [152, 134], [176, 150], [192, 172]],
    [[116, 158], [138, 154], [164, 168], [184, 198], [194, 228]],
    [[118, 172], [136, 178], [156, 200], [170, 232], [176, 266]],
    [[114, 186], [128, 200], [142, 226], [150, 258], [150, 288]],
    [[104, 198], [112, 218], [120, 246], [122, 278]],
    [[90, 204], [92, 226], [96, 250], [100, 276]],
    [[78, 204], [74, 220], [72, 240], [76, 262]],
  ]);
  const INKS = 9;
  let inks = '';
  const inkAt = (stop: number, tone: number): string => {
    const base = linearOf(['#ffd68a', '#f0a044', '#a84a28', '#451650'][stop]!);
    const k = tone / (INKS - 1);
    const v = k < 0.5 ? blend(blend(linearOf('#22082c'), base, 0.26), base, k * 2) : blend(base, linearOf(stop < 2 ? '#fff6d8' : '#ffb868'), (k * 2 - 1) * 0.72);
    return hexOf(v);
  };
  for (let t = 0; t < INKS; t++) inks += radial(`${P}-j${t}`, [100, 172], 122, [[0.1, inkAt(0, t)], [0.36, inkAt(1, t)], [0.66, inkAt(2, t)], [1, inkAt(3, t)]]);
  const maneInk = (_x: number, _y: number, k: number): string => `url(#${P}-j${Math.round(clamp(k) * (INKS - 1))})`;
  const maneLight = lighting(hood, LAMPS.filter((l) => !l.rim), [0.2, 0.2, 0.2], head);
  const s = rng(741);
  interface Tuft { s: number; x: number; y: number; locks: Lock[]; edge: boolean }
  const tuft = (x: number, y: number, len: number, per: number, w: number, spread: number): Tuft => {
    const c0 = flow(x, y);
    const d = maneLight(x, y, c0.dir).diffuse;
    const lum = clamp((d[0] + d[1]) * 0.42 - 0.2);
    const curl = between(s, -0.5, 0.5);
    const L = len * between(s, 0.82, 1.16);
    const line: Pt[] = [[x, y]];
    let p: Pt = [x, y];
    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      const base = flow(p[0], p[1]).dir;
      const fall = Math.sin(Math.PI / 2 - base) * 0.22 * u;
      const a = base + fall + curl * Math.sin(u * 4.4) * 0.8;
      p = [p[0] + (Math.cos(a) * L) / 6, p[1] + (Math.sin(a) * L) / 6];
      line.push(p);
    }
    const locks: Lock[] = [];
    for (let j = 0; j < per; j++) {
      const o = per === 1 ? 0 : (j / (per - 1)) * 2 - 1;
      const path = line.map((q, i): Pt => {
        const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(6, i + 1)]!];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const u = i / 6;
        const k = o * spread * (1 - u ** 1.6) * (0.55 + 0.45 * Math.min(1, u * 4)) + o * between(s, -0.6, 0.6) * u * 3;
        return [q[0] - ((b[1] - a[1]) / l) * k, q[1] + ((b[0] - a[0]) / l) * k];
      });
      locks.push({ path, w: w * between(s, 0.85, 1.15), tone: clamp(-1.5 + lum * 3 - o * 0.8 + between(s, -0.4, 0.4), -1.6, 2.4) });
    }
    return { s: c0.s, x, y, locks, edge: x > 146 || y < 136 };
  };
  const tufted = [...roots(742, [70, 118, 186, 256], () => 8.9, (x, y) => within(MANE_ROOTS, x, y)), [127, 184], [133, 190]].map((p) => p as Pt).map(([x, y]) => tuft(x, y, 42 + 16 * clamp((y - 180) / 60), 4, 2.9, 5));
  tufted.sort((a, b) => b.s - a.s);
  const under = roots(743, [70, 118, 186, 256], () => 12, (x, y) => within(MANE_ROOTS, x, y)).map(([x, y]) => tuft(x, y, 54, 3, 3, 5));
  const maneBack = under.map((t, i) => tress(7000 + i, t.locks.map((l) => ({ ...l, w: 3.4, tone: -1.4 })), maneInk, { strands: 1, width: 0.5, lit: -1 })).join('');
  const maneMain = tufted.map((t, i) => tress(7200 + i, t.locks, maneInk, { strands: 3, width: 0.5, lit: -1 })).join('');
  // A lua pega os fios de fora, no alto e nas costas.
  const rimLocks: Lock[] = tufted.filter((t) => t.edge && (t.x > 156 || t.y < 134)).flatMap((t) => [t.locks[0]!].map((l) => ({ path: l.path.map(([x, y]): Pt => [x + 1.4, y - 1.6]), w: 0.3, tone: 1 })));
  const maneRim = tress(744, rimLocks, (x, y) => (x > 150 && y > 120 ? '#ffd88c' : '#f8bc68'), { strands: 1, width: 0.32 });
  // Os tufos miúdos da margem da face, por cima do pelo curto.
  const fringeLine = spine([[99, 138], [108, 144], [114, 156], [116, 170], [112, 184], [102, 195], [92, 201], [84, 203.4]], 42);
  const fringe = fringeLine.flatMap((k, i) => tuft(k.p[0] - 2 + between(s, -2, 2), k.p[1] + between(s, -2, 2), 17 + 7 * (i / 41), 3, 1.25, 2.4).locks);
  const maneFringe = tress(745, fringe, maneInk, { strands: 1, width: 0.4, lit: -1 });
  const hoodShade = hexOf([0.02, 0.006, 0.03]);

  // ---- a orelha redonda, com a concha escura e os pelos de dentro
  const EAR = 'M-11 9C-14 -1 -10 -13 0 -16C9 -17 14 -9 13 0C12.4 6 9 11 5 13C-1 14 -8 13 -11 9Z';
  const EAR_IN = 'M-6.4 8C-8.6 0 -6 -9 1 -11.4C7 -12 9.6 -6 8.8 0.6C8 5 6 8.6 3 10Z';
  const ear = place(119, 134, 8, 1);
  let inner = '';
  for (let i = 0; i < 20; i++) {
    const o = i / 19 - 0.5;
    const b = [o * 13 + 0.4, 9 - Math.abs(o) * 3] as const;
    const t = [o * 12 + between(s, -1, 1), -3 - between(s, 0, 5) + Math.abs(o) * 7] as const;
    inner += ribbon(spine([[b[0], b[1]], [(b[0] + t[0]) / 2 + o * 2, (b[1] + t[1]) / 2], [t[0], t[1]]].map(([x, y]) => [ear[0] * x! + ear[2] * y! + ear[4], ear[1] * x! + ear[3] * y! + ear[5]] as Pt), 7), (u) => 0.75 * (1 - u) + 0.06);
  }
  const earArt = el(move(EAR, ear), `fill="#c47c38" filter="url(#${P}-orelha)"`) + el(move(EAR_IN, ear), `fill="url(#${P}-concha)"`) + el(inner, 'fill="#f0c88c" fill-opacity=".85"') + el(move('M0 -16C9 -17 14 -9 13 0C12.7 3 12 5.6 10.6 8C12 -2 9 -13 0 -16Z', ear), 'fill="#ffe6a8"');

  // ---- os olhos, o nariz, a boca e os bigodes
  const E = place(87, 157.2, -8, 1.02);
  const eye =
    el(move('M-9 3.6C-6 -2 -2 -5.4 3 -4.6C6 -4 8 -1.8 9 0.8C6 3 2.6 4.4 -1 4.2C-4.4 4 -6.6 4.6 -9 3.6Z', E), `fill="#2a0f16" filter="url(#${P}-palpebra)"`) +
    el(move('M-5.8 2C-4 -1.4 -1 -3.2 2.4 -2.6C4.8 -2 6 -0.8 6.8 0.8C4.4 2.2 1.8 3 -0.8 2.8C-2.8 2.7 -4.4 2.5 -5.8 2Z', E), `fill="url(#${P}-iris)"`) +
    `<circle cx="86.6" cy="157" r="1.45" fill="#0c0408"/>` +
    el(move('M-5.8 2C-4 -1.4 -1 -3.2 2.4 -2.6C4.8 -2 6 -0.8 6.8 0.8C4 -0.8 2 -1.5 -0.4 -1.3C-2.8 -1 -4.4 0.4 -5.8 2Z', E), 'fill="#1a060e" fill-opacity=".62"') +
    '<ellipse cx="85.4" cy="155.9" rx=".95" ry=".7" fill="#fff"/>' +
    el(ribbon(spine([[78.4, 161], [75, 165], [73.4, 170.6]], 14), (u) => 0.9 * (1 - u) + 0.1), `fill="#3a1620" fill-opacity=".75"`);
  const nose =
    el('M59 153.8C53 152.4 46.6 153 43.4 155.8C41.6 158 41.8 161.4 43.8 163.6C45.4 165.4 47.6 165.6 48.8 167.6C51.8 166.6 54 163.6 55.8 160.8C57.4 158.4 60 156 59 153.8Z', `fill="#6a3642" filter="url(#${P}-nariz)"`) +
    el('M46.4 160.2C48.4 157.8 52.4 157.6 54.4 159.4C53 162 51 163.4 49.4 163C49.8 161.4 48.4 160.4 46.4 160.2Z', 'fill="#120408"') +
    el('M45.6 155.6C48 154.2 52 154 55 154.8C52 155.4 48.6 156 45.6 155.6Z', `fill="#ffe0d8" fill-opacity=".6" filter="url(#${P}-b05)"`);
  const mouth =
    el(ribbon(spine([[48.6, 181.8], [55, 184.2], [64, 187.2], [72, 190], [78, 192]], 30), (u) => 0.25 + 0.72 * Math.sin(Math.PI * clamp(u * 0.9 + 0.1))), 'fill="#1c0812"') +
    el(ribbon(spine([[49, 184.4], [57, 187.8], [66, 191], [75, 194]], 24), (u) => 0.9 * Math.sin(Math.PI * clamp(u, 0.04, 0.96))), `fill="#5a2430" fill-opacity=".55" filter="url(#${P}-b05)"`);
  let [dots1, whiskers] = ['', ''];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 4; i++) {
      const [x, y] = [55 + i * 4.6 + row * 1.2, 169.4 + row * 3.5 + i * 0.7];
      dots1 += `<circle cx="${f(x)}" cy="${f(y)}" r=".62"/>`;
      if ((i + row) % 2 === 0) {
        const l = between(s, 26, 40);
        whiskers += ribbon(spine([[x, y], [x + l * 0.22, y + 5 + row], [x + l * 0.4, y + 13 + row * 2.4], [x + l * 0.42, y + l * 0.7]], 16), (u) => 0.3 * (1 - u) + 0.05);
      }
    }
  }
  const face = eye + nose + mouth + `<g fill="#5a2c1c" fill-opacity=".8">${dots1}</g>` + el(whiskers, 'fill="#fff4d8" fill-opacity=".85"');

  // ---- as garras
  const claw = (x: number, y: number, fill = '#f0dcc0'): string => el(`M${f(x + 1.4)} ${f(y - 2.4)}C${f(x - 1.6)} ${f(y - 2.2)} ${f(x - 3)} ${f(y - 0.4)} ${f(x - 3.4)} ${f(y + 2)}C${f(x - 1.8)} ${f(y + 0.6)} ${f(x)} ${f(y + 0.4)} ${f(x + 1.6)} ${f(y + 0.4)}Z`, `fill="${fill}" stroke="#2a1020" stroke-width=".35"`);
  const claws = [[83, 333], [88.4, 333.8], [94.4, 334.2], [162.2, 333.4], [167.6, 334], [173, 334.2]].map(([x, y]) => claw(x!, y!)).join('');
  const farClaws = [[112, 332], [117, 332.8], [122.4, 333.2], [143, 332.4], [148, 333], [153, 333.4]].map(([x, y]) => claw(x!, y!, '#8a6a78')).join('');

  // ---- a cauda: sai da garupa, contorna a pedra e acaba no pincel escuro
  const tailLine = spine([[248, 322], [259, 329], [269, 327], [275, 316], [275, 300]], 50);
  const tail =
    el(ribbon(tailLine, (u) => 4 - 1.7 * u), `fill="#8a4a30" filter="url(#${P}-orelha)"`) + el(ribbon(tailLine, () => 0.5, -2.2), 'fill="#ffd890" fill-opacity=".8"') +
    tress(746, Array.from({ length: 17 }, (_, i): Lock => { const o = (i / 16) * 2 - 1; const l = between(s, 0.8, 1.08); return { path: [[275 + o * 1.4, 305], [275.4 + o * 5, 305 - 10 * l], [273.4 + o * 6, 305 - 21 * l], [268 + o * 3.4, 305 - 31 * l], [263.6 + o * 4, 305 - 38 * l + Math.abs(o) * 5]], w: between(s, 1.2, 1.7), tone: clamp(-o * 1.2 + between(s, -0.5, 0.5), -1, 1.2) }; }), (_x, _y, k) => mix('#200a28', '#a8583a', clamp(k * 1.4)), { strands: 4, width: 0.4 });

  // ---- as asas: perto da lua clara a pena é ametista, com a beira de ouro; contra o céu escuro ela clareia
  const feathered = (back: boolean) => (row: number, k: number, base: Pt, tip: Pt): Plume => {
    const high = clamp((150 - (base[1] + tip[1]) / 2) / 90);
    if (back) return { root: '#1c0a38', mid: mix('#3a1a62', '#4c2678', k), end: mix('#603088', '#8450a8', k), shaft: '#9460b4', barb: { color: '#140830', opacity: 0.34, gap: 4 } };
    return {
      root: mix(row > 2 ? '#7a4a9a' : '#3c1f6e', '#6a4aa8', high),
      mid: mix(mix('#643c98', '#8c5cb8', k), '#b088dc', high * 0.8),
      end: mix(mix('#bc7c98', '#e8b088', k), '#ecd4ff', high * 0.9),
      shaft: mix('#ffe0a0', '#fff4e0', high),
      edge: row > 2 ? undefined : mix('#ffdc90', '#fff0d0', high * 0.6),
      barb: { color: '#3a1c6a', opacity: 0.34, gap: 3.6 },
    };
  };
  const wings = [
    wing({ seed: 75, id: `${P}-l`, bone: [[152, 214], [152, 192], [150, 170], [146, 150], [142, 132], [139, 114]], angle: ramp([[0, -34], [0.33, -60], [0.5, -75], [0.67, -90], [0.84, -105], [1, -119]]), k: 1, side: -1, filter: `${P}-pena-t`, plain: true, paint: feathered(true) }),
    wing({ seed: 76, id: `${P}-g`, bone: [[158, 226], [161, 206], [165, 184], [164, 160], [161, 138], [161, 118], [158, 101]], angle: ramp([[0, 6], [0.16, -10], [0.33, -26], [0.5, -44], [0.67, -62], [0.84, -82], [1, -102]]), k: 1, side: -1, follow: true, filter: `${P}-pena`, paint: feathered(false) }),
  ];
  let [scapular, shades] = ['', wings.map((w) => w.defs).join('')];
  [{ n: 8, R: 9, len: 17, w: 4 }, { n: 7, R: 3, len: 14, w: 3.4 }].forEach((ring, j) => {
    for (let i = 0; i < ring.n; i++) {
      const a = -34 + (i / (ring.n - 1)) * 112;
      const base: Pt = [156 + Math.cos((a * Math.PI) / 180) * ring.R, 222 + Math.sin((a * Math.PI) / 180) * ring.R];
      const tip = spanTo(base, a * 0.7 + 12 + between(s, -4, 4), ring.len * between(s, 0.9, 1.1));
      const p = plume(`${P}-e${j}${i}`, base, tip, feathered(false)(4, 0.4 + j * 0.3 + between(s, -0.1, 0.1), base, tip), { seed: 5200 + j * 50 + i, w: ring.w, sharp: 0.14, narrow: -0.8, bend: -0.8, splits: 0, plain: true, filter: `${P}-pena` });
      shades += p.defs;
      scapular += p.body;
    }
  });

  // ---- o rochedo (`stone`): a laje de cima pega a lua; a frente cai na sombra
  const lip = (x: number): number => 335.2 + 2.4 * mottle(x / 26, 4) + 1.1 * mottle(x / 5, 8) + 13 * clamp((64 - x) / 9) + 15 * clamp((38 - x) / 7) + 22 * clamp((18 - x) / 12) + 9 * clamp((x - 266) / 6) + 13 * clamp((x - 281) / 6);
  const q = rng(7850);
  // O penhasco em facetas: cada uma é a célula de um ponto solto (a região mais perto dele), com a sua inclinação. As fendas descem do alto.
  const seeds: Pt[] = [];
  for (let tries = 0; tries < 1400 && seeds.length < 84; tries++) {
    const p: Pt = [between(q, -16, 316), between(q, 332, 432)];
    const near = 10 + 12 * clamp((p[1] - 336) / 60) + between(q, -4, 6);
    if (p[1] > lip(p[0]) + 3 && seeds.every(([x, y]) => Math.hypot((x - p[0]) * 1.02, (y - p[1]) * 0.82) > near)) seeds.push(p);
  }
  let blocks = '';
  for (const a of seeds) {
    let cell: Pt[] = [[a[0] - 90, a[1] - 60], [a[0] + 90, a[1] - 60], [a[0] + 90, a[1] + 60], [a[0] - 90, a[1] + 60]];
    for (const b of seeds) {
      if (b === a) continue;
      const [nx, ny] = [(b[0] - a[0]) * 1.04 + (b[1] - a[1]) * 0.24, (b[1] - a[1]) * 0.68 + (b[0] - a[0]) * 0.24];
      const lim = (nx * (a[0] + b[0]) + ny * (a[1] + b[1])) / 2 + 0.25 * Math.hypot(nx, ny);
      const side = (p: Pt): number => nx * p[0] + ny * p[1] - lim;
      cell = cell.flatMap((p, i) => {
        const n = cell[(i + 1) % cell.length]!;
        const [u, v] = [side(p), side(n)];
        const cross: Pt[] = u * v < 0 ? [[p[0] + ((n[0] - p[0]) * u) / (u - v), p[1] + ((n[1] - p[1]) * u) / (u - v)]] : [];
        return u <= 0 ? [p, ...cross] : cross;
      });
    }
    if (cell.length < 3) continue;
    const deep = clamp((a[1] - 340) / 74);
    const dim = (1 - 0.66 * deep) * (1 - 0.55 * clamp((a[0] - 160) / 50)) * between(q, 0.62, 0.92) * (a[1] - lip(a[0]) < 12 ? 1.5 : 1);
    blocks += el(`M${cell.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`, `fill="${hexOf(blend([0, 0, 0], linearOf(mix('#a07a9c', '#6a4a96', deep * 1.6)), dim))}"`);
  }
  let cracks = '';
  const split = (x: number, y: number, len: number, lean: number, w: number): void => {
    const line: Pt[] = [[x, y]];
    for (let d = 0; d < len; ) {
      const l = between(q, 5, 11);
      const [px, py] = line[line.length - 1]!;
      line.push([px + lean * l + between(q, -4.4, 4.4), py + l]);
      d += l;
      if (w > 0.7 && q() < 0.3) split(line[line.length - 1]![0], line[line.length - 1]![1], len * 0.3, -lean * 1.6 + between(q, -0.6, 0.6), w * 0.5);
    }
    const ks = line.map(([a, b], i) => [a, b, w * (1 - i / (line.length - 1)) ** 0.7] as const);
    cracks += `M${ks.map(([a, b, t]) => `${f(a - t)} ${f(b)}`).join('L')}L${[...ks].reverse().map(([a, b, t]) => `${f(a + t)} ${f(b)}`).join('L')}Z`;
  };
  for (const [x, len, lean, w] of [[70, 58, -0.34, 0.9], [133, 74, 0.2, 1], [206, 56, -0.26, 0.9], [252, 40, 0.34, 0.8]] as const) split(x, lip(x) - 0.5, len, lean, w);
  const rock = `<path d="M-4 ${f(lip(-4) + 2)}L304 ${f(lip(304) + 2)}L304 424L-4 424Z" fill="#0c0518"/><g clip-path="url(#${P}-rocha)"><g filter="url(#${P}-bloco)">${blocks}</g>${el(cracks, 'fill="#0a0314" fill-opacity=".72"')}</g>`;
  const lipLine = Array.from({ length: 155 }, (_, i): Pt => [i * 2 - 4, lip(i * 2 - 4) + 0.4]);

  // ---- a lua: os mares, as crateras e a beira que escurece
  const g = rng(7077);
  let craters = '';
  for (let i = 0; i < 46; i++) {
    const [a, d] = [between(g, 0, 6.28), Math.sqrt(g()) * 0.94];
    const [x, y] = [MOON[0] + Math.cos(a) * d * MOON_R, MOON[1] + Math.sin(a) * d * MOON_R];
    const q = between(g, 1, 4.6) * (g() < 0.14 ? 1.9 : 1);
    const flat = Math.sqrt(1 - d * d) * 0.8 + 0.2;
    const t = `transform="translate(${f(x)} ${f(y)}) rotate(${f((a * 180) / Math.PI)}) scale(${f(flat)} 1)"`;
    craters += `<g ${t}><circle r="${f(q)}" fill="#a8744e" fill-opacity=".2"/><circle r="${f(q)}" fill="none" stroke="#fffaf0" stroke-width="${f(q * 0.2)}" stroke-opacity=".26"/><circle cx="${f(q * 0.2)}" cy="${f(q * 0.2)}" r="${f(q * 0.62)}" fill="#8a5a4a" fill-opacity=".16"/></g>`;
  }
  let stars = '';
  for (let i = 0; i < 90; i++) {
    const [x, y] = [between(r, 4, 296), between(r, 4, 320)];
    if (Math.hypot(x - MOON[0], y - MOON[1]) < MOON_R + 20) continue;
    stars += r() < 0.06 ? `<path d="${star8(x, y, 3, 0.6, 4)}"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.25, 0.85))}" fill-opacity="${f(between(r, 0.3, 0.9))}"/>`;
  }
  let wisps = '';
  for (const [x, y, l, w] of [[-20, 268, 150, 5], [10, 284, 120, 3.4], [196, 262, 130, 4.4], [214, 276, 110, 3], [-10, 224, 70, 2.6], [240, 236, 80, 2.4]] as const) wisps += ribbon(spine([[x, y], [x + l * 0.4, y - 4], [x + l * 0.7, y + 2], [x + l, y - 2]], 26), (u) => w * Math.sin(Math.PI * u) ** 0.8 * (0.72 + 0.28 * Math.sin(u * 17 + x)));

  const [headLine, bodyLine, farLine] = [contour(head, [30, 120, 140, 212], -0.6, 1), contour(body, [70, 196, 270, 342], -0.6), contour(far, [100, 256, 190, 342], -0.6)];
  const defs = `
${blurs(P)}
${zones.defs}${corner.defs}${dust.defs}${inks}${shades}
${linear(`${P}-fio`, [150, 330], [236, 236], [[0, '#ffd88a', 0], [0.55, '#ffd88a', 0], [0.86, '#ffe0a0', 0.95], [1, '#fff0c8', 1]])}<clipPath id="${P}-rocha"><path d="M${lipLine.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}L304 424L-4 424Z"/></clipPath><clipPath id="${P}-cabeca-c"><path d="${headLine}"/></clipPath><clipPath id="${P}-corpo-c"><path d="${bodyLine}"/></clipPath><clipPath id="${P}-longe-c"><path d="${farLine}"/></clipPath><clipPath id="${P}-lua-c"><circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON_R}"/></clipPath>
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06021a"/><stop offset=".45" stop-color="#220a40"/><stop offset=".74" stop-color="#46187a"/><stop offset="1" stop-color="#0a0320"/></linearGradient>
<radialGradient id="${P}-brilho" gradientUnits="userSpaceOnUse" cx="${MOON[0]}" cy="${MOON[1]}" r="230"><stop offset=".3" stop-color="#ffe2a8" stop-opacity=".6"/><stop offset=".48" stop-color="#c884e8" stop-opacity=".34"/><stop offset=".8" stop-color="#6a2aa0" stop-opacity=".12"/><stop offset="1" stop-color="#6a2aa0" stop-opacity="0"/></radialGradient>
${radial(`${P}-lua`, [MOON[0] + 16, MOON[1] - 12], MOON_R * 1.24, [[0, '#fffbe6'], [0.45, '#fdeec4'], [0.78, '#eec58c'], [1, '#c4865e']])}
<filter id="${P}-mares" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".017" numOctaves="5" seed="77"/><feColorMatrix type="matrix" values="0 0 0 0 .62  0 0 0 0 .4  0 0 0 0 .46  0 0 0 4.4 -2.1"/><feComposite in2="SourceGraphic" operator="in"/></filter>
${linear(`${P}-concha`, [118, 124], [120, 146], [[0, '#8a4430'], [0.5, '#4a1e24'], [1, '#1e0a14']])}
${radial(`${P}-iris`, [85.6, 158.6], 6.4, [[0, '#ffe08a'], [0.5, '#f0a02c'], [1, '#6a2a0c']])}
${relief(`${P}-orelha`, { soft: 1.9, height: 6, from: 300, elevation: 44, light: '#ffe8c0', diffuse: 1.2, ambient: 0.32, spec: 0.08 })}
${relief(`${P}-palpebra`, { soft: 0.8, height: 3, from: 235, elevation: 42, light: '#ffe0b8', diffuse: 1.5, ambient: 0.5, spec: 0.35, shine: 16, specColor: '#ffe8c8' })}
${relief(`${P}-nariz`, { soft: 1.9, height: 7, from: 225, elevation: 42, light: '#ffe6da', diffuse: 1.5, ambient: 0.28, spec: 0.5, shine: 16, specColor: '#ffeae0', grain: { freq: '.8 .8', amount: 0.035, seed: 8 } })}
${relief(`${P}-pena`, { soft: 1.5, height: 2.4, from: 325, elevation: 52, light: '#fff0dc', diffuse: 0.8, ambient: 0.4, spec: 0.08, shine: 10 })}
${relief(`${P}-pena-t`, { soft: 1.4, height: 2.2, from: 325, elevation: 50, light: '#e8dcff', diffuse: 0.8, ambient: 0.4, spec: 0 })}
<filter id="${P}-subpelo" filterUnits="userSpaceOnUse" x="20" y="110" width="260" height="240" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".85"/></filter>
${relief(`${P}-bloco`, { soft: 0.6, height: 2.6, from: 285, elevation: 44, light: '#ffdcb4', diffuse: 1.1, ambient: 0.3, spec: 0.12, shine: 10, grain: { freq: '.05 .11', amount: 0.62, seed: 21 } })}`;

  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><g fill="#fff4dc">${stars}</g><rect width="300" height="420" fill="url(#${P}-brilho)"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON_R}" fill="url(#${P}-lua)"/>` +
    `<g clip-path="url(#${P}-lua-c)"><rect x="${MOON[0] - MOON_R}" y="${MOON[1] - MOON_R}" width="${MOON_R * 2}" height="${MOON_R * 2}" fill="#fff" filter="url(#${P}-mares)" opacity=".5"/>${craters}</g>`;
  const meio = el(wisps, `fill="#7a4ab0" fill-opacity=".5" filter="url(#${P}-b2)"`) + zones.body;
  const fundo = group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio);

  const sombra = `<g filter="url(#${P}-b3)"><ellipse cx="176" cy="${GROUND + 1}" rx="92" ry="5" fill="#04010c" fill-opacity=".85"/></g>`;
  const maneShade = `<g clip-path="url(#${P}-corpo-c)"><path d="M84 230L100 272L126 286L156 282L176 254L178 214L120 200Z" fill="${hoodShade}" fill-opacity=".72" filter="url(#${P}-b6)"/></g>`;
  const corpo =
    wings[0]!.body + tail + `<g clip-path="url(#${P}-longe-c)">${farFur}</g>${farClaws}<g clip-path="url(#${P}-corpo-c)">${bodyFur}<path d="${bodyLine}" fill="none" stroke="url(#${P}-fio)" stroke-width="7" stroke-opacity=".5" filter="url(#${P}-b2)"/><path d="${bodyLine}" fill="none" stroke="url(#${P}-fio)" stroke-width="2.4"/></g>` + claws + maneShade + wings[1]!.body + scapular;
  const detalhe = maneBack + el(`M${MANE_ROOTS.map(([x, y]) => `${x} ${y}`).join('L')}Z`, `fill="#8a4c2c" filter="url(#${P}-b2)"`) + `<g clip-path="url(#${P}-cabeca-c)">${headFur}</g>` + maneMain + maneRim + earArt + maneFringe + face;
  const figura = group(`${P}-criatura-sombra`, '') + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, '');

  const primeiroPlano = corner.body;
  let sparks = '';
  for (let i = 0; i < 40; i++) {
    const [x, y, v] = [between(r, 60, 286), between(r, 110, 320), between(r, 0.4, 1.1)];
    if (!inCalmZone(x, y) && head.edge(x, y) > 3) sparks += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(v)}"/>`;
  }
  const efeitos = `<g fill="#ffe6a0" fill-opacity=".8" filter="url(#${P}-b05)">${sparks}</g><g fill="#e0b8ff">${motes(7071, 26, 60, 270, 60, 70, 0.3, 0.9)}</g>${dust.body}`;
  return { defs, fundo: fundo + rock + el(ribbon(spine(lipLine, 160), (u) => 0.45 + 0.35 * Math.sin(u * 40) ** 2), 'fill="#ffdc98" fill-opacity=".6"') + sombra, figura, primeiroPlano, efeitos };
}

export const leaoAlado: CardSpec = {
  deck: 'celestial',
  file: '07-leao-alado',
  key: '07',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'O leão alado de corpo inteiro, sentado de perfil num rochedo, com a asa erguida e a juba de ouro, diante de uma lua cheia enorme.',
  draw,
};
