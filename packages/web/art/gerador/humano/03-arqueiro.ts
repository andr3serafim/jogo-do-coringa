/**
 * Humano 3, o Arqueiro (faixa 1). De corpo inteiro, em três quartos, virado para a direita, no instante antes do disparo: o arco longo todo
 * vergado, a flecha apontada para fora da carta e a corda puxada até o queixo, com o cotovelo atrás e um pouco acima da linha da flecha. O capuz
 * azul veste a cabeça e o cachecol sobe até o nariz: o rosto some na sombra. A capa e a ponta do cachecol voam para trás no vento; a armadura
 * é de chumbo, com filete fino de ouro, as braçadeiras e as botas de couro, o cinto com a bolsa e a aljava nas costas, presa pela correia que
 * cruza o peito. Atrás, a planície cinza na névoa e os pinheiros apagados. Família de cor: azul e chumbo com pouco ouro, sobre o cinza.
 *
 * Uma luz manda: o clarão do céu encoberto, atrás da figura, do lado do arco. A frente dele (o perfil, o braço do arco, as pernas) é a
 * beira acesa; as costas e a capa caem na sombra azul.
 */
import { between, blurs, f, group, inCalmZone, rng, sample, type CardSpec, type Pt } from '../lib.ts';
import { at as put, calm, el, film, linear, mix, move, off, place, radial, ramp, ribbon, spine, type Knot, type Matrix } from '../egito/comum.ts';
import { add, barrel, disc, dome, fabric, forge, gloves, rod, type Metal, type Scene } from '../armadura.ts';
import { bulk, contour, lighting, linearOf, limb, mass, type Bulk, type Crease, type Part, type Vec } from '../pelo.ts';
import { dots } from '../tecido.ts';
import { pine } from '../natureza.ts';

const P = 'h03';
const GLOW: Pt = [194, 166];
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
/** Uma prega sem quina: 1 na crista, perto de 0 no vale. */
const pleat = (t: number): number => (Math.cos(t) ** 2 + 0.035) ** 0.4;

// ---- a luz
const SCENE: Scene = {
  sky: [0.21, 0.25, 0.33],
  ground: [0.03, 0.034, 0.045],
  horizon: 0.72,
  windows: [
    { dir: [0.78, -0.36, 0.5], wide: 0.78, color: [1, 1.05, 1.12] },
    { dir: [0.97, -0.1, 0.06], wide: 0.84, color: [0.95, 1, 1.08] },
    { dir: [-0.52, -0.62, 0.58], wide: 0.86, color: [0.34, 0.41, 0.56] },
  ],
  glows: [{ at: [GLOW[0], GLOW[1], -30], color: [3, 3.1, 3.2], reach: 66, hard: 2.2 }],
};
const LEAD: Metal = { tint: [0.4, 0.43, 0.52], matte: 0.24 };
const STEEL: Metal = { tint: [0.62, 0.66, 0.76], matte: 0.08 };
const GOLD: Metal = { tint: [2.3, 1.42, 0.46], matte: 0.14, own: 0.85 };
const HIDE: Metal = { tint: [0.33, 0.13, 0.05], matte: 0.68, own: 0.7 };
const WOOD: Metal = { tint: [0.17, 0.07, 0.03], matte: 0.4, own: 0.7 };
const cloth = (r: number, g: number, b: number): Metal => ({ tint: [r, g, b], matte: 1 });
const BLUE = cloth(0.125, 0.29, 0.78);
const QUILT = cloth(0.17, 0.2, 0.3);
const SLEEVE = cloth(0.32, 0.36, 0.49);
const HOSE = cloth(0.085, 0.095, 0.14);

// ---- a mecânica do tiro
const NOCK: Pt = [140, 170];
const FIST: Pt = [140, 174.6];
const HOLD: Pt = [251, 181];
const BOW: readonly Pt[] = [[230, 83], [223.6, 90.4], [225.4, 99], [234, 112.6], [243.6, 131], [249.4, 154], [251, 178], [249.4, 202], [243.6, 225], [234, 243.6], [225, 257], [222.6, 265.4], [228.4, 273]];

/** O ponto da espinha mais perto, e o quanto se está de lado dela. */
const near = (ks: readonly Knot[], x: number, y: number): { k: Knot; side: number } => {
  let [best, k] = [1e9, ks[0]!];
  for (const q of ks) {
    const d = (x - q.p[0]) ** 2 + (y - q.p[1]) ** 2;
    if (d < best) [best, k] = [d, q];
  }
  return { k, side: (x - k.p[0]) * k.n[0] + (y - k.p[1]) * k.n[1] };
};

function draw() {
  const r = rng(303);
  const zones = calm(P, '#14171b', 0.93, false, 'vm');
  const corner = calm(`${P}-r`, '#121518', 0.9, false, 'c');
  // O número pede mais escuro do que a zona comum dá: o clarão chega até ele.
  const quiet = radial(`${P}-quieto`, [46, 62], 110, [[0, '#14171b', 0.7], [0.45, '#14171b', 0.56], [0.75, '#14171b', 0.14], [1, '#14171b', 0]]) + radial(`${P}-quieto-d`, [262, 62], 112, [[0, '#14171b', 0.55], [0.35, '#14171b', 0.42], [0.7, '#14171b', 0.12], [1, '#14171b', 0]]);
  const dust = film(`${P}-grao`, 3, 0.11);
  const smith = forge(P, { scene: SCENE, metal: LEAD, from: 330, dent: 0.07, gold: ['#ffeeb8', '#d9a548', '#7a4d18'] });
  const { plate, dress, gold } = smith;
  let defs0 = '';
  const soft = (d: string, fill: string, o: number, b: string): string => el(d, `fill="${fill}" fill-opacity="${o}" filter="url(#${P}-${b})"`);
  const L = (...p: readonly (readonly [number, number, number, number])[]): Part => limb(p);
  const body = (parts: readonly Part[], creases: readonly Crease[] = [], join = 5): Bulk => bulk(parts, { join, creases, fold: 6 });
  const fold = (width: number, depth: number, ...line: readonly Pt[]): Crease => ({ line, width, depth });
  /** Uma correia: couro fino ao longo de uma linha, com a costura nas duas beiras. */
  const strap = (pts: readonly Pt[], w: number, z = 16): string => {
    const ks = spine(pts, 24);
    const stitch = [-1, 1].map((s) => 'M' + ks.map((k) => off(k, s * w * 0.6)).map(([x, y]) => `${f(x)} ${f(y)}`).join('L')).join('');
    return plate(ribbon(ks, () => w), { metal: HIDE, form: rod(ks, () => w * 1.6, 0.5), bevel: 0.8, lip: 0.8, z, drop: 0.6 }) + el(stitch, 'fill="none" stroke="#d9a878" stroke-width=".4" stroke-dasharray="1.2 .9" stroke-opacity=".7"');
  };
  const buckle = (x: number, y: number, deg: number, s = 1): string => {
    const m = place(x, y, deg, s);
    return gold(move('M-4.6 -5.4L4.6 -5.4L4.6 5.4L-4.6 5.4ZM-2.8 -3.6L-2.8 3.6L2.8 3.6L2.8 -3.6Z', m)) + gold(move('M-3.4 -0.7L4.2 -0.7L4.2 0.7L-3.4 0.7Z', m), 0.4);
  };

  // ---- a capa: presa nos ombros, aberta para trás pelo vento
  const edge = (pts: readonly Pt[]): ((y: number) => number) => ramp(sample(pts, 12));
  const OUT = edge([[174, 102], [184, 88], [198, 69], [218, 50], [244, 36], [274, 28], [304, 26], [334, 22], [366, 10]]);
  const IN = edge([[174, 120], [236, 116], [276, 110], [316, 101], [356, 90], [398, 72]]);
  const flap = (y: number): number => Math.sin(y / 21) * 2.6 * clamp((y - 230) / 70);
  const outer = (y: number): number => OUT(y) + flap(y);
  const inner = (y: number): number => IN(y) + Math.sin(y / 17 + 1) * 2.2 * clamp((y - 280) / 60);
  const rows = Array.from({ length: 34 }, (_, i) => 174 + i * 6.8);
  // A barra de baixo voa: sobe do lado do vento, em três ondas.
  const HEM: readonly Pt[] = sample([[outer(364), 364], [18, 371], [27, 369.6], [36, 378], [45, 387], [54, 385], [62, 393.6], [inner(398), 398]], 8);
  const upTo = (y: number): number[] => rows.filter((q) => q < y);
  const capeD = 'M' + [...upTo(362).map((y): Pt => [outer(y), y]), ...HEM, ...upTo(396).reverse().map((y): Pt => [inner(y), y])].map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';
  const across = (x: number, y: number): number => (x - outer(y)) / (inner(y) - outer(y));
  // Cada dobra tem o seu lugar em cima e embaixo, onde nasce, onde morre e um lado mais íngreme: nenhuma repete a outra.
  const FOLDS = [
    { top: 0.16, low: 0.1, a: 0.1, b: 0.045, from: -1, to: 2, h: 1 },
    { top: 0.42, low: 0.27, a: 0.05, b: 0.1, from: -1, to: 2, h: 0.9 },
    { top: 0.4, low: 0.43, a: 0.05, b: 0.035, from: 0.3, to: 2, h: 0.6 },
    { top: 0.66, low: 0.62, a: 0.13, b: 0.05, from: -1, to: 2, h: 1.1 },
    { top: 0.7, low: 0.78, a: 0.035, b: 0.05, from: 0.12, to: 0.66, h: 0.5 },
    { top: 0.92, low: 0.93, a: 0.06, b: 0.05, from: -1, to: 2, h: 0.8 },
  ] as const;
  /** A dobra no ponto: 1 na crista, 0 no vale. */
  const ply = (u: number, v: number): number => {
    let z = 0;
    for (const o of FOLDS) {
      const c = o.top + (o.low - o.top) * v ** 0.8 + Math.sin(v * 5.6 + o.top * 6) * 0.05 * clamp(v * 2);
      const born = clamp((v - o.from) * 4) * clamp((o.to - v) * 5);
      const d = u - c;
      z = Math.max(z, o.h * born * Math.exp(-((d / ((d < 0 ? o.a : o.b) * (0.8 + 0.4 * v))) ** 2)));
    }
    return z;
  };
  const capeZ = (x: number, y: number): number => { const [u, v] = [across(x, y), clamp((y - 174) / 224)]; return ply(u, v) * (3.4 + 10 * v) + Math.sin(v * 7 + u * 3) * 1.2 * v; };
  const cape = fabric({
    id: `${P}-capa`,
    d: capeD,
    box: [0, 172, 124, 402],
    scene: SCENE,
    height: capeZ,
    tint: (x, y) => {
      const [u, v] = [across(x, y), clamp((y - 174) / 224)];
      const k = 0.84 * (0.09 + 0.91 * clamp(ply(u, v)) ** 0.8) * (0.42 + 0.58 * clamp((1 - u) * 1.8)) * (0.55 + 0.45 * clamp((y - 184) / 40));
      return [0.115 * k, 0.265 * k, 0.72 * k];
    },
    step: 1.9,
    haze: `${P}-pano`,
  });
  // O avesso: a beira de dentro vira para fora e mostra o forro cinza.
  const turn = (y: number): number => 1 + 13 * clamp((y - 250) / 90) ** 1.2 * (0.72 + 0.28 * Math.sin(y / 23));
  const low = upTo(396).filter((y) => y > 246);
  const liningD = 'M' + low.map((y) => `${f(inner(y) - turn(y))} ${f(y)}`).join('L') + 'L' + [...low].reverse().map((y) => `${f(inner(y) + 0.6)} ${f(y)}`).join('L') + 'Z';
  const lining = fabric({
    id: `${P}-forro`,
    d: liningD,
    box: [40, 244, 120, 402],
    scene: SCENE,
    height: (x, y) => Math.sin(clamp((inner(y) - x) / turn(y)) * Math.PI) * 5 + pleat(y / 17 + x / 9) * 1.6,
    tint: (x, y) => { const k = (0.35 + 0.65 * clamp((inner(y) - x) / turn(y) * 1.6)) * (0.6 + 0.4 * pleat(y / 17 + x / 9)) * (1 - 0.35 * clamp((y - 350) / 70)); return [0.3 * k, 0.36 * k, 0.52 * k]; },
    z: 8,
    step: 1.5,
    haze: `${P}-linho`,
  });
  defs0 += lining.defs;
  defs0 += cape.defs;
  const hem = [...upTo(358).slice(1).map((y): Pt => [outer(y) + 3.2, y]), ...HEM.filter((_, i) => i > 3 && i % 5 === 0).map(([x, y]): Pt => [x + 0.8, y - 3.6])];
  // Por baixo da barra aparece o avesso, no escuro.
  const UNDER = `M${HEM.map(([x, y]) => `${f(x)} ${f(y - 2)}`).join('L')}L${[...HEM].reverse().map(([x, y], i) => `${f(x + 2)} ${f(y + 1.6 + 3.6 * Math.sin(i * 0.17 + 0.4) ** 2)}`).join('L')}Z`;
  const capeAll = el(UNDER, 'fill="#1a2238" stroke="#070a14" stroke-width=".7"') + cape.body + `<g clip-path="url(#${P}-capa)">${el(ribbon(spine(hem, 120), () => 1.1), `fill="url(#${P}-ouro)" filter="url(#${P}-debrum)"`)}${el(ribbon(spine(hem.filter(([, y]) => y < 346).map(([x, y]): Pt => [x + 3, y]), 70), (u) => 0.34 * Math.min(1, (1 - u) * 5)), 'fill="#d9a548" fill-opacity=".7"')}</g>` +
    `<g clip-path="url(#${P}-capa)">${el(liningD, `transform="translate(-2.4 1)" fill="#03050c" fill-opacity=".8" filter="url(#${P}-b2)"`)}</g>` + lining.body + el(liningD, 'fill="none" stroke="#070a14" stroke-width=".7" stroke-opacity=".7"');

  // ---- a ponta do cachecol, voando por cima da capa
  const TAIL = spine([[114, 195], [97, 205], [80, 205], [64, 195], [48, 190], [34, 197], [21, 194]], 60);
  const tailW = (u: number): number => (6.6 + 2.6 * Math.sin(Math.PI * clamp(u * 1.6))) * (1 - 0.6 * Math.exp(-(((u - 0.6) / 0.11) ** 2))) + 1.4 * clamp((u - 0.6) * 3);
  const tailD = ribbon(TAIL, (u) => tailW(u)).replace(/Z$/, 'Z');
  const tailPly = (u: number, side: number): number => { const q = side / tailW(u); return u < 0.6 ? pleat(q * 2.5 + 0.5 + Math.sin(u * 5) * 0.9) : pleat(q * 3.4 - 0.8 + u * 2.2); };
  const tail = fabric({
    id: `${P}-rabo`,
    d: tailD,
    box: [10, 176, 120, 222],
    scene: SCENE,
    height: (x, y) => { const { k, side } = near(TAIL, x, y); return tailPly(k.u, side) * 3.6 + Math.sin(k.u * 9 + side * 0.16) * 2.2; },
    tint: (x, y) => { const { k, side } = near(TAIL, x, y); const q = (0.16 + 0.84 * clamp(tailPly(k.u, side) * 1.3 - 0.3)) * (k.u > 0.6 ? 0.72 : 1) * (1.02 - 0.5 * clamp((k.u - 0.02) * 0.5) - 0.5 * clamp(0.16 - k.u) * 5); return [0.27 * q, 0.45 * q, 0.92 * q]; },
    step: 1.2,
    haze: `${P}-linho`,
  });
  defs0 += tail.defs;
  // A franja da ponta: fios soltos no vento.
  const end = TAIL.at(-1)!;
  const fringe = Array.from({ length: 8 }, (_, i) => { const [x, y] = off(end, (i - 3.5) * 1.75); return ribbon(spine([[x + 2, y], [x - 2.4, y + (i - 3.5) * 0.1 + 0.8], [x - 5 - r() * 2.6, y + (i - 3.5) * 0.3 - 0.6 + r() * 1.6]], 6), (u) => 0.62 * (1 - u * 0.5)); }).join('');
  const tailAll = el(tailD, `transform="translate(0 3)" fill="#04060e" fill-opacity=".6" filter="url(#${P}-b2)"`) + el(fringe, 'fill="#3f69bd" stroke="#0a1430" stroke-width=".35"') + tail.body;

  // ---- a aljava e as flechas dela
  const vane = (x: number, y: number, deg: number, blue: boolean): string => {
    const m = place(x, y, deg);
    const T = (d: string): string => move(d, m);
    const [a, b] = blue ? ['#5b86dc', '#16295e'] : ['#f1efe8', '#83868c'];
    let barbs = '';
    for (let i = 0; i < 7; i++) barbs += `M0.6 ${f(-17 + i * 2.2)}L4 ${f(-19 + i * 2.2)}M-0.6 ${f(-17 + i * 2.2)}L-4 ${f(-19 + i * 2.2)}`;
    return el(T('M-0.7 6L-0.7 -22L0.7 -22L0.7 6Z'), 'fill="#5a3c22"') + el(T('M0.5 -3C3.4 -4 4.6 -6 4.6 -9L4.2 -19.6C2.6 -19 1 -18 0.5 -16.6Z'), `fill="${a}" stroke="#0c1020" stroke-width=".4"`) + el(T('M-0.5 -3C-3.4 -4 -4.6 -6 -4.6 -9L-4.2 -19.6C-2.6 -19 -1 -18 -0.5 -16.6Z'), `fill="${b}" stroke="#0c1020" stroke-width=".4"`) + el(T(barbs), 'fill="none" stroke="#0c1020" stroke-width=".3" stroke-opacity=".5"');
  };
  const QUIVER = 'M77 149C82 144.4 90 142 96 142.6L125 250C120 256 112 258.6 106 257Z';
  const quiver =
    vane(80.4, 147, -20, true) + vane(92.6, 143, -8, true) + vane(84.6, 146.4, -15, false) + vane(89, 146, -11, false) + el('M77.4 149.4C82 144.4 90 142 96 142.8C95 147 85 151.6 78.6 152Z', 'fill="#120a06"') + vane(87, 150, -13, true) +
    plate(QUIVER, { metal: HIDE, form: barrel([87, 146], [116, 254], 10.4, 10), bevel: 1.4, open: (_, y) => 0.45 + 0.55 * clamp((160 - y) / 14) }) +
    strap([[91.4, 186], [98, 186.4], [104.4, 182.6]], 2.2, 6) +
    plate('M76.6 150C82 146.6 90 144 96.4 143.6L98.2 150C92 151 84 153.6 78.6 156.6Z', { metal: GOLD, form: barrel([87, 146], [89, 152], 11, 11), bevel: 0.9, z: 6 });

  /** O corpo está virado para o alvo: o lado de trás foge da luz. */
  const away = (x: number): number => 0.46 + 0.54 * clamp((x - 94) / 34);

  // ---- as pernas: calça escura com as rugas do joelho, joelheira de aço, bota de couro com o cano dobrado
  const leg = (hip: Pt, knee: Pt, foot: Pt, bend: number, dark: number, face: number, slim: number, toe: Pt, tilt: number): string => {
    const [hx, hy] = hip;
    const [kx, ky] = knee;
    const [fx, fy] = foot;
    const mid = (t: number, push = 0): Pt => [hx + (kx - hx) * t + push, hy + (ky - hy) * t];
    const low = (t: number, push = 0): Pt => [kx + (fx - kx) * t + push, ky + (fy - ky) * t];
    const shade = (_: number, y: number): number => dark * (0.3 + 0.7 * clamp((y - 284) / 16));
    const [m1, m2, l1, l2] = [mid(0.35, bend), mid(0.72, bend * 0.6), low(0.3, bend), low(0.62, bend * 0.4)];
    const thigh = body(
      [L([hx, hy, 0, 15.4], [m1[0], m1[1], 1, 15], [m2[0], m2[1], 1, 12.6], [kx, ky + 3, 0, 10.2])],
      [fold(1.7, 1.8, [m1[0] - 9, m1[1] + 14], [m1[0] + 1, m1[1] + 10], [m1[0] + 11, m1[1] + 2]), fold(1.5, 1.6, [m2[0] - 9, m2[1] + 5], [m2[0], m2[1] + 2], [m2[0] + 10, m2[1] - 5]), fold(1.4, 2, [kx - 9, ky - 14], [kx, ky - 9], [kx + 9, ky - 13]), fold(2, 1.8, [hx + 2, hy + 14], [m1[0] + 2, m1[1] + 4], [m2[0] + 2, m2[1] + 2])],
    );
    const boot = body(
      [L([kx + (fx - kx) * 0.2 + bend * 0.3, ky + 11, 0, 9], [l1[0], l1[1], 1, 10], [l2[0], l2[1], 0, 8.2], [fx, fy - 4, 0, 6.9], [fx + 0.6, fy + 2, 1, 7.4]), L([fx - 2.6, fy + 5, 0, 5.8], [fx + toe[0] * 0.3, fy + 4 + toe[1] * 0.3, 3, 6.6], [fx + toe[0] * 0.7, fy + 5 + toe[1] * 0.75, 2, 5.4], [fx + toe[0], fy + 6.4 + toe[1], 0, 3.8])],
      [fold(1.4, 1.8, [fx - 8, fy - 9], [fx, fy - 6], [fx + 8, fy - 9]), fold(1.4, 1.8, [fx - 8, fy - 3], [fx + 1, fy - 0.4], [fx + 8, fy - 4]), fold(1.1, 1.4, [fx + toe[0] * 0.5, fy + toe[1] * 0.4 - 1], [fx + toe[0] * 0.58, fy + 4 + toe[1] * 0.5], [fx + toe[0] * 0.5, fy + 9 + toe[1] * 0.5])],
    );
    const ax = (y: number): number => kx + ((fx - kx) * (y - ky)) / (fy - ky) + bend * 0.5;
    const tl = (tilt * Math.PI) / 180;
    const cap: Matrix = [Math.cos(tl) * slim, Math.sin(tl) * slim, -Math.sin(tl) * 1.02, Math.cos(tl) * 1.02, kx + face, ky];
    // A bota: a sola com o salto, a biqueira costurada e a tira do peito do pé.
    const [tx, ty] = toe;
    const pt = (x: number, y: number): string => `${f(fx + x)} ${f(fy + y)}`;
    const SOLE = `M${pt(-8, 8.2)}C${pt(-8.8, 10)} ${pt(-8.8, 12)} ${pt(-8.2, 14.2)}L${pt(-1, 14.4 + ty * 0.1)}L${pt(0.4, 11.9 + ty * 0.1)}C${pt(tx * 0.4, 11.8 + ty * 0.5)} ${pt(tx * 0.7, 12.2 + ty * 0.9)} ${pt(tx + 1.6, 11.4 + ty)}C${pt(tx + 5, 10.6 + ty)} ${pt(tx + 5, 8.2 + ty)} ${pt(tx + 3.2, 7.4 + ty)}C${pt(tx * 0.7, 10 + ty)} ${pt(tx * 0.3, 9.6 + ty * 0.5)} ${pt(-8, 8.2)}Z`;
    const WELT = `M${pt(-7, 7.2)}C${pt(tx * 0.3, 8.4 + ty * 0.5)} ${pt(tx * 0.7, 8.8 + ty * 0.9)} ${pt(tx + 2, 6.2 + ty)}`;
    const TOECAP = `M${pt(tx * 0.62, -2.6 + ty * 0.55)}C${pt(tx * 0.46, 1 + ty * 0.6)} ${pt(tx * 0.48, 5 + ty * 0.7)} ${pt(tx * 0.62, 9 + ty * 0.8)}`;
    const HEEL = `M${pt(-1.6, 9)}C${pt(-0.4, 5)} ${pt(-2.6, 1.6)} ${pt(-7, 1)}`;
    const seamed = (d: string): string => el(d, 'fill="none" stroke="#170a04" stroke-width=".9" stroke-opacity=".85"') + el(d, 'fill="none" stroke="#e0b080" stroke-width=".4" stroke-dasharray="1.1 .8" stroke-opacity=".8" transform="translate(-.9 0)"');
    const shoe =
      plate(SOLE, { metal: { ...HIDE, tint: [0.09, 0.05, 0.035] }, bevel: 1, lip: 0.9, z: 4, open: () => dark }) + el(WELT, 'fill="none" stroke="#e0b080" stroke-width=".45" stroke-dasharray="1.2 .9" stroke-opacity=".75"') + seamed(TOECAP) + seamed(HEEL) +
      strap([[fx - 6.4, fy + 1.6], [fx + 1, fy + 0.8], [fx + 7, fy - 3.4]], 1.7) + buckle(fx + 2.6, fy + 0.2, -22, 0.54);
    const cu = (dx: number, dy: number): string => `${f(ax(ky + dy) + dx)} ${f(ky + dy)}`;
    const cuff = `M${cu(-9.8, 8.6)}C${cu(-4, 12.4)} ${cu(4, 12.4)} ${cu(9.8, 8.6)}C${cu(11, 11)} ${cu(11.4, 14)} ${cu(11, 17.4)}C${cu(7, 21.6)} ${cu(-7, 21.6)} ${cu(-11, 17.4)}C${cu(-11.4, 14)} ${cu(-11, 11)} ${cu(-9.8, 8.6)}Z`;
    const seam = `M${cu(-10.6, 15.6)}C${cu(-7, 19.4)} ${cu(7, 19.4)} ${cu(10.6, 15.6)}`;
    const s1 = low(0.5, bend * 0.7);
    const s2 = low(0.71, bend * 0.36);
    return (
      dress(thigh, { metal: HOSE, open: shade, drop: 0 }) +
      dress(boot, { metal: HIDE, open: () => dark, drop: 0 }) +
      strap([[s1[0] - 9.2, s1[1] - 0.6], [s1[0], s1[1] + 2], [s1[0] + 9.2, s1[1] - 0.6]], 2) + buckle(s1[0] + 3, s1[1] + 1.6, 4, 0.62) +
      strap([[s2[0] - 8.2, s2[1] - 0.6], [s2[0], s2[1] + 2], [s2[0] + 8.2, s2[1] - 0.6]], 2) + buckle(s2[0] + 3, s2[1] + 1.6, 4, 0.62) +
      plate(cuff, { metal: { ...HIDE, tint: [0.5, 0.21, 0.085] }, form: barrel([kx, ky + 6], [kx + (fx - kx) * 0.4, ky + 28], 12, 11), bevel: 1.4, z: 4, open: () => dark }) + el(seam, 'fill="none" stroke="#d9a878" stroke-width=".4" stroke-dasharray="1.2 .9" stroke-opacity=".6"') +
      `<clipPath id="${P}-coxa${Math.round(kx)}"><path d="${contour(thigh, [-6, -6, 306, 426], -0.3, 1.4)}"/></clipPath><g clip-path="url(#${P}-coxa${Math.round(kx)})">${strap([[kx - 14, ky - 2], [kx, ky + 1], [kx + 14, ky - 3]], 1.6)}</g>` +
      plate(move('M-8.6 -13.4C-4 -16.6 4.6 -16.6 8.6 -13.4L8.8 -5C4 -8.4 -4 -8.4 -9 -5Z', cap), { form: dome(put(cap, [0, 0]), [12 * slim, 22], 7, tilt), bevel: 1.6, trim: 0.6, z: 6, open: () => dark }) +
      plate(move('M-8.6 -6.4C-4 -12.4 4.6 -12.4 8.6 -6.4C10 -1 7.6 6 0.6 11C-7.6 6 -9.6 -1 -8.6 -6.4Z', cap), { metal: STEEL, form: add(dome([kx + face, ky], [12 * slim, 14.4], 9, tilt), (x, y) => -Math.sqrt((x - kx - face * 1.4 + (y - ky) * Math.tan((tilt * Math.PI) / 180)) ** 2 + 1) * 0.36), bevel: 2, trim: 0.8, z: 8, open: () => dark }) +
      shoe
    );
  };
  const legs = leg([113, 272], [98, 334], [79, 390.6], -1.4, 0.66, 3, 0.82, [13.4, 3.4], 12) + leg([137, 272], [164, 327], [168, 391], 4.6, 1, 6, 0.7, [16.4, 1.4], -8);

  // ---- o saiote: a túnica azul-escura e, por cima dela, três fileiras de escama
  const TUNIC = 'M97 276L150 274C153.6 286 156.4 294 157.6 301.6C151 306.6 143 308 134 305.6C128 309.4 116 309.4 108 306.2C101 307 96 305.4 92.6 302C93.4 292 95 285 97 276Z';
  const tunic = fabric({
    id: `${P}-tunica`,
    d: TUNIC,
    box: [88, 272, 163, 324],
    scene: SCENE,
    height: (x, y) => pleat((x - 125) * 0.2 * (1 - (y - 276) / 180) + 0.4) * (1.5 + 4 * clamp((y - 280) / 34)),
    tint: (x, y) => { const k = 0.3 + 0.7 * clamp(pleat((x - 125) * 0.2 * (1 - (y - 276) / 180) + 0.4) * 1.3); const q = k * away(x); return [0.09 * q, 0.17 * q, 0.42 * q]; },
    step: 1.3,
    haze: `${P}-linho`,
  });
  defs0 += tunic.defs;
  let scales = '';
  for (let row = 2; row >= 0; row--) {
    const y = 273 + row * 7;
    const [a, b] = [97 - row * 1.1, 150 + row * 1.8];
    let d = '';
    for (let i = 0; i < 9; i++) {
      const w = (b - a) / 8;
      const x = a + (i - (row % 2 ? 0.5 : 0)) * w;
      const [x0, x1] = [Math.max(a, x), Math.min(b, x + w)];
      if (x1 - x0 < 1.6) continue;
      const sag = Math.sin(((x0 + x1) / 2 - a) / (b - a) * Math.PI) * 3;
      d += `M${f(x0 + 0.2)} ${f(y + sag)}L${f(x1 - 0.2)} ${f(y + sag)}L${f(x1 - 0.2)} ${f(y + sag + 6.4)}C${f(x1 - 0.8)} ${f(y + sag + 9.6)} ${f(x0 + 0.8)} ${f(y + sag + 9.6)} ${f(x0 + 0.2)} ${f(y + sag + 6.4)}Z`;
    }
    scales += plate(d, { form: barrel([124, 270], [124, 310], 31, 37, 0.8), bevel: 2.2, lip: 0.9, z: 4, open: (x2, y2) => (0.5 + 0.5 * clamp((y2 - 272) / 8)) * away(x2 + 2) });
  }
  const skirt = el(TUNIC, `transform="translate(0 3)" fill="#04060e" fill-opacity=".7" filter="url(#${P}-b2)"`) + tunic.body + scales;

  // ---- o tronco: o gibão acolchoado, o peitoral com a quina voltada para o alvo, a barriga em lâminas, o cinto e a correia
  const TORSO = 'M92 194C102 186 142 184 153 190C159 202 157 214 153 226C149 240 148 254 150 270L98 274C100 254 96 240 92 226C88 212 87 202 92 194Z';
  const gibao = plate(TORSO, { metal: QUILT, form: dome([124, 230], [42, 66], 18), bevel: 3, open: (x) => away(x), ridges: [96, 102, 146, 151].map((x) => ({ line: [[x, 196], [x + 1, 230], [x, 268]] as Pt[], width: 1.2, depth: 1.4 })) });
  const LAME = (y: number): string => `M${f(98 - (y - 238) * 0.06)} ${f(y)}C112 ${f(y + 5)} 136 ${f(y + 5)} ${f(149 + (y - 238) * 0.05)} ${f(y - 2)}L${f(149.6 + (y - 238) * 0.05)} ${f(y + 11)}C136 ${f(y + 17)} 112 ${f(y + 17)} ${f(98.4 - (y - 238) * 0.05)} ${f(y + 13)}Z`;
  const belly = [254, 246, 238].map((y) => plate(LAME(y), { form: barrel([124, 230], [124, 280], 29, 28, 0.7), trim: 0.7, bevel: 2, z: 6, open: (x) => away(x) })).join('');
  const BREAST = 'M97 196C108 200 138 200 150 193C155 203 155.6 215 152 226C149.6 234 148.4 240 148.4 245C140 251 134 255 129 257C119 255 107 252 99 247C98.6 239 96 231 94.4 223C92 212 92.6 203 97 196Z';
  const breast = plate(BREAST, {
    metal: { ...LEAD, matte: 0.34 },
    step: 1.1,
    form: add(dome([126, 222], [40, 52], 22), (x, y) => { const q = x - 133 - Math.sin((y - 196) / 20) * 2; return -Math.sqrt(q * q + 5) * 0.26; }),
    trim: 1.2,
    bevel: 2.6,
    z: 10,
    ridges: [{ line: [[104, 206], [111, 226], [110, 246]], width: 1.6, depth: 1.5 }, { line: [[147, 202], [144, 222], [143, 242]], width: 1.4, depth: 1.3 }],
    open: (x, y) => (0.5 + 0.5 * clamp((y - 203) / 14)) * away(x),
  });
  const rivets = [[99, 243], [146.6, 241.6], [97.4, 212], [152, 214]].map(([x, y]) => gold(disc(x!, y!, 1), 0.6)).join('');
  const belt =
    plate('M97 262C112 268.6 136 268.8 150.6 261.4L151.6 270.6C136 278.4 112 278.2 96 271.6Z', { metal: HIDE, form: barrel([124, 256], [124, 284], 28.6, 28.6, 0.8), bevel: 1, lip: 0.9, z: 14, open: (x) => away(x) }) +
    el('M97.4 264.2C112 270.6 136 270.8 150.6 263.6M96.6 269.4C112 275.8 136 276 151 268.6', 'fill="none" stroke="#d9a878" stroke-width=".4" stroke-dasharray="1.2 .9" stroke-opacity=".7"') + buckle(135.6, 270.9, -5, 1.05);
  const pouch =
    plate('M103 275C108 273.4 116 274 120.6 276L121.6 291C116 296 107 295.6 102 291Z', { metal: HIDE, form: dome([112, 286], [13, 14], 7), bevel: 2.2, z: 16 }) +
    plate('M102.4 273.6C108 271.8 116 272.4 121.4 274.8L121 282.4C116 287 108 286.6 102 281.6Z', { metal: { ...HIDE, tint: [0.5, 0.22, 0.095] }, form: dome([112, 278], [14, 11], 6), bevel: 1.8, z: 18, ridges: [{ line: [[103, 278], [112, 282.6], [120.6, 279]], width: 1, depth: 1 }] }) + gold(disc(112, 284, 1.7));
  const sling = `<clipPath id="${P}-tronco"><path d="${TORSO}"/></clipPath><g clip-path="url(#${P}-tronco)">${strap([[101, 193], [113, 209], [128, 226], [144, 240], [160, 251]], 3, 18)}</g>` + buckle(131.6, 229.4, 45, 0.72);
  const trunk = gibao + skirt + belly + breast + rivets + sling + belt + pouch;

  // ---- o braço da corda, por trás do antebraço: o ombro alto, a manga, a ombreira em lâminas
  const SHOULDER: Pt = [101, 196];
  const ELBOW: Pt = [56, 158.6];
  const armDeg = (Math.atan2(ELBOW[1] - SHOULDER[1], ELBOW[0] - SHOULDER[0]) * 180) / Math.PI;
  const along = (t: number): Pt => [SHOULDER[0] + (ELBOW[0] - SHOULDER[0]) * t, SHOULDER[1] + (ELBOW[1] - SHOULDER[1]) * t];
  /** Um corte atravessado do braço, para as rugas da manga. */
  const wrinkle = (t: number, skew: number): Crease => { const m = place(...along(t), armDeg); return fold(1.4, 2.4, ...([[-skew, -10], [0.8, 0], [skew, 10]] as const).map((p) => { const [x, y] = p; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]] as Pt; })); };
  const upper = body([L([...along(0), -2, 12.4], [...along(0.45), -2, 11.4], [...along(1), -2, 9.6])], [wrinkle(0.52, 2.4), wrinkle(0.62, -2), wrinkle(0.72, 2.6), wrinkle(0.82, -1.6)]);
  const lame = (t: number, h: number, metal: Metal, z: number): string => { const m = place(...along(t), armDeg); return plate(move(`M-9 ${-h}C-1 ${-h - 0.6} 6 ${-h * 0.62} 7 0C6 ${h * 0.62} -1 ${h + 0.6} -9 ${h}Z`, m), { metal, form: dome(along(t - 0.1), [16, h * 1.25], h * 0.8, armDeg), trim: 0.8, z, bevel: 2.6 }); };
  const upperArm =
    dress(upper, { metal: SLEEVE }) +
    strap(([[0, -11.4], [1.6, 0], [0, 11.4]] as const).map(([x, y]) => put(place(...along(0.56), armDeg), [x, y])), 1.7, 6) + lame(0.26, 13.4, LEAD, 8) +
    plate('M108 179C115 183 118 191 116 199.6C114 207 108.4 212 101.4 213C93 210 87.4 202.6 87 193.6C88.4 185 97 178.4 108 179Z', { metal: STEEL, form: dome([103, 196], [18, 20], 14), trim: 1, z: 12, bevel: 2.4, ridges: [{ line: [[94, 206], [96, 194], [107, 185]], width: 1.5, depth: 1.3 }] });

  // ---- a cabeça: o capuz de lã com a beira grossa, a dobra na nuca e o vão escuro, onde só a ponta da barba pega luz
  const hoodBulk = body(
    [
      mass([130, 143, 0], [21, 26, 20], -8),
      L([151, 118.6, 7, 5.4], [141, 116, 4, 6.4], [127, 118.6, 0, 6.8], [113, 123.6, -4, 5.6], [103, 130, -7, 3.6], [98.6, 136, -9, 2]),
      L([110, 131, -5, 6], [106.6, 146, -4, 7.4], [105, 162, -4, 8.6], [103, 181, -3, 11]),
      L([124, 152, -4, 14], [124, 170, -5, 15], [122, 184, -6, 15]),
      L([150, 125, 8, 6], [142.6, 140, 10, 6], [143, 160, 9, 6], [148, 175, 7, 6]),
    ],
    [
      fold(1.5, 1.7, [144, 122.6], [131, 122], [116, 127], [104, 134]),
      fold(1.9, 4.2, [140, 136], [126, 134], [113, 144], [106, 164]),
      fold(1.8, 4, [139, 152], [129, 151], [118, 162], [110, 182]),
      fold(1.6, 3, [141, 167], [133, 167], [123, 176], [118, 186]),
      fold(1.1, 2, [128, 128], [116, 134], [108, 146]),
      fold(1.1, 1.8, [133, 144], [123, 148], [114, 160]),
      fold(1.8, -2, [141, 144], [128, 142.4], [116, 152], [108, 172]),
      fold(1.8, -1.8, [142, 129], [128, 128], [114, 134.6]),
      fold(1.6, -1.8, [141, 160], [131, 159], [120, 169]),
    ],
  );
  const hood = dress(hoodBulk, { metal: BLUE, z: 6, open: (x, y) => (0.26 + 0.46 * clamp((x - 102) / 32) + 0.5 * clamp((131 - y) / 14)) * (1 - 0.45 * clamp((y - 160) / 16)) });
  const CAVE = 'M150 120.6C158.4 124 161 134 160.4 148C159.8 160 156.4 170 150 177C142 172.6 137.4 162 137.4 149C137.4 136 142.4 125 150 121Z';
  // O rosto é um relevo no escuro (arcada, nariz, queixo), sem olho nem boca: só a beira voltada para o clarão pega luz.
  const FZ = 3.2;
  const up = (x: number, y: number): Pt => [(x - 149) * FZ + 150, (y - 148) * FZ + 210];
  const lump = (x: number, y: number, z: number, rx: number, ry: number, rz: number, deg = 0): Part => mass([...up(x, y), z * FZ], [rx * FZ, ry * FZ, rz * FZ], deg);
  const bone = (...pts: readonly (readonly [number, number, number, number])[]): Part => limb(pts.map(([x, y, z, q]) => [...up(x, y), z * FZ, q * FZ] as const));
  const face = bulk(
    [lump(143, 137, -2, 14.4, 17, 13), bone([142, 150, 0, 11.4], [146, 159, 1, 8.6], [150, 166, 3, 5.2]), bone([143, 140.6, 9, 2], [149, 138.6, 11, 2.3], [155.4, 140.6, 7.6, 1.9]), bone([152.6, 140.6, 10, 1.6], [155, 146, 12, 1.7], [157.4, 151, 13, 2.2]), bone([152, 155.4, 10, 1.6], [155, 155.6, 9.4, 1.5]), lump(145.6, 150, 7.4, 4.4, 2.8, 4.4, 30)],
    { join: 5, fold: 12, creases: [{ line: [up(143, 144), up(148, 144.4), up(152, 144)], width: 1.7 * FZ, depth: 2.6 * FZ }] },
  );
  const faceD = move(contour(face, [-6, -6, 306, 426], -0.8, 3), [1 / FZ, 0, 0, 1 / FZ, 149 - 150 / FZ, 148 - 210 / FZ]);
  const faceLight = lighting(face, [{ dir: [0.97, -0.2, -0.02], color: [1.3, 1.36, 1.42], wrap: 0, tight: 1.8, rim: 2 * FZ, shadow: 0 }, { dir: [0.7, 0.3, 0.6], color: [0.07, 0.07, 0.08], wrap: 0, shadow: 0.5 }], [0.012, 0.014, 0.024]);
  const SKIN = linearOf('#a87f68');
  // O cachecol sobe até o nariz: a beira dele cruza o rosto, e as dobras seguem para trás do capuz.
  const veil = (x: number, y: number): number => y - (150.4 - (x - 142) * 0.2 - 2.4 * clamp((x - 150) / 6));
  const faceDots = dots({
    box: [128, 118, 164, 180], step: 0.85, tones: 6, haze: `${P}-junta`,
    at: (x, y) => {
      const [a, b] = up(x, y);
      if (face.edge(a, b) > 3) return undefined;
      const d = faceLight(a, b, 0).diffuse;
      const v = veil(x, y);
      const k = v > 0 ? (0.5 + 0.5 * pleat(v * 0.5 + x * 0.1 + 0.3)) * (v < 1.6 ? 1.7 : 1) * (0.35 + 0.65 * clamp((x - 138) / 12)) : 0.5 * clamp((y - 132) / 12) * (0.25 + 0.75 * clamp((x - 146) / 8));
      const t = v > 0 ? [0.2, 0.36, 0.86] : SKIN;
      return [t[0]! * (d[0] + (v > 0 ? 0.05 : 0)) * k, t[1]! * (d[1] + (v > 0 ? 0.055 : 0)) * k, t[2]! * (d[2] + (v > 0 ? 0.07 : 0)) * k];
    },
  });
  defs0 += `<clipPath id="${P}-rosto"><path d="${faceD}"/></clipPath>`;
  const cave = `<clipPath id="${P}-vao"><path d="${CAVE}"/></clipPath>` + el(CAVE, 'fill="#05070f"') + `<g clip-path="url(#${P}-vao)">${soft('M150 121C158 124 161 136 160 150C159 162 156 172 150 178L154 150Z', '#1c3068', 0.8, 'b1')}<g clip-path="url(#${P}-rosto)">${faceDots}</g>${el(CAVE, `fill="none" stroke="#000" stroke-width="6" stroke-opacity=".7" filter="url(#${P}-b2)"`)}</g>`;
  const brim = body([L([151, 119.8, 8, 3.2], [143, 125.4, 11, 4.1], [137.4, 136.6, 13, 3.9], [137.4, 150, 13, 3], [139.4, 164, 12, 3.1], [147, 177, 9, 2.4])], [], 2);
  const brimFar = body([L([149, 120, 7, 2.8], [156.8, 125, 7, 2.1], [160.4, 135, 6, 1.5], [159.6, 149, 6, 1.4], [157, 164, 6, 1.6], [150, 177, 6, 1.8])], [], 2);
  const BRAID = 'M148.6 121.6C139 127.6 134.8 138 135 151C135.2 162 139 171 145 177';
  const head = hood + cave + dress(brimFar, { metal: BLUE, z: 6, drop: 0 }) + dress(brim, { metal: BLUE, z: 12, drop: 0.6 }) + el(BRAID, 'fill="none" stroke="#2a1606" stroke-width="1.5"') + el(BRAID, `fill="none" stroke="url(#${P}-ouro)" stroke-width=".9"`);

  // ---- o cachecol, em duas voltas
  const coils = [
    { ks: spine([[95, 183], [104, 196], [122, 205], [142, 202.6], [153.6, 194.6], [159, 183], [157.6, 172]], 40), rad: 7.4, z: 2, ph: 0.4 },
    { ks: spine([[98, 175], [108, 188], [125, 196], [143, 193.4], [152.6, 186], [157, 176], [156, 167]], 40), rad: 7.2, z: 7, ph: 1.5 },
    { ks: spine([[103, 168], [113, 180], [128, 186.6], [143, 184], [152.4, 177], [156, 169]], 40), rad: 6, z: 11, ph: 2.6 },
  ];
  const slim = (u: number): number => (0.8 + 0.2 * Math.sin(Math.PI * u)) * Math.min(1, (1.02 - u) * 3.6) ** 0.6;
  const wound = (x: number, y: number): { z: number; open: number } => {
    let [z, own, crest] = [-9, -1, 0];
    const gaps: number[] = [];
    coils.forEach((c, i) => {
      const { k, side } = near(c.ks, x, y);
      const rad = c.rad * slim(k.u);
      const reach = Math.hypot(x - k.p[0], y - k.p[1]);
      gaps.push(reach - rad);
      const q = reach / rad;
      if (q >= 1) return;
      const pipe = pleat(side * 0.44 + c.ph + Math.sin(k.u * 5 + c.ph) * 1.5);
      const h = c.z + Math.sqrt(1 - q * q) * rad * 0.9 + (pipe - 0.6) * 3.4 * Math.min(1, (1 - q) * 3);
      if (h > z) [z, own, crest] = [h, i, pipe];
    });
    let open = 0.2 + 0.8 * clamp(crest * 1.3 - 0.12);
    coils.forEach((c, i) => { if (own >= 0 && i !== own && c.z > coils[own]!.z && gaps[i]! > 0) open = Math.min(open, 0.16 + 0.84 * clamp(gaps[i]! / 4.4)); });
    return { z, open };
  };
  const scarfD = coils.map((c) => ribbon(c.ks, (u) => c.rad * slim(u))).join('');
  const scarf = fabric({
    id: `${P}-cachecol`,
    d: scarfD,
    box: [86, 158, 172, 216],
    scene: SCENE,
    height: (x, y) => wound(x, y).z,
    tint: (x, y) => { const k = wound(x, y).open * 0.8 * (0.7 + 0.3 * clamp((x - 96) / 30)); return [0.27 * k, 0.45 * k, 0.92 * k]; },
    z: 12,
    step: 1.12,
    haze: `${P}-linho`,
  });
  defs0 += scarf.defs;
  const scarfAll = el(scarfD, `transform="translate(0 2.6)" fill="#04060e" fill-opacity=".85" filter="url(#${P}-b2)"`) + scarf.body;

  // ---- o braço do arco: a manga, a cotoveleira, a braçadeira de couro e a ombreira
  const sleeve = body([L([148, 191, 0, 12.8], [166, 190.4, 1, 11.8], [188, 189, 2, 10.4], [210, 186.4, 4, 9.2])], [fold(1.4, 2.6, [180.4, 178], [184, 189], [181, 201]), fold(1.3, 2.2, [186.4, 178], [188.6, 188], [186, 199]), fold(1.3, 2, [192, 178], [193, 187], [191, 198])]);
  const bracerBulk = body([L([211, 186.2, 5, 9.8], [220, 184.6, 6, 8.8], [232, 182.4, 7, 7.2])], [], 3);
  const bowArm =
    dress(sleeve, { metal: SLEEVE, z: 6 }) +
    dress(bracerBulk, { metal: HIDE, z: 14, bevel: 1.6, lip: 1, ridges: [{ line: [[212, 182], [220, 180.8], [230, 179.2]], width: 1.2, depth: 1.1 }, { line: [[213, 190.2], [221, 188.6], [230, 186.4]], width: 1.2, depth: 1.1 }] }) +
    [215.6, 223.6].map((x) => { const [y, h] = [185.4 - (x - 215.6) * 0.19, 9.8 - (x - 215.6) * 0.15]; return strap([[x - 1, y - h], [x + 1, y], [x - 0.6, y + h]], 1.5, 18) + gold(disc(x + 0.8, y - 1, 1.1), 0.5); }).join('') +
    plate('M194.6 180.4C198 177 204 176.6 208.4 179.6C211.6 184 211.8 191 208.6 195.8C204 198.8 197.6 198.2 194 195C192 190 192 185 194.6 180.4Z', { metal: STEEL, form: add(dome([202, 187.6], [11.4, 12.4], 8), (_, y) => -Math.sqrt((y - 187.4) ** 2 + 2) * 0.36), trim: 0.9, bevel: 1.8, z: 14 }) + gold(disc(197, 184, 0.9), 0.5) + gold(disc(197.2, 192, 0.9), 0.5) +
    plate('M164 177.8C172 180 178 185.6 178.6 193C178 200.6 173 206 165.6 208L156 206C164 198 165 187 157 178Z', { form: dome([158, 192], [23, 21], 14), trim: 0.8, bevel: 3, z: 13 }) +
    plate('M152 175.6C162 175 170.4 180.4 172 189.4C172.6 199.6 166.6 208.4 157 211.4C148.6 211 142 206 140 198.6C139 188.4 143.4 178.8 152 175.6Z', { metal: STEEL, form: dome([155, 194], [20, 21], 16), trim: 1, bevel: 2.2, z: 20 }) + gold(disc(162.6, 203.6, 1.1), 0.5) + gold(disc(168, 195.6, 1.1), 0.5);

  // ---- o antebraço da corda, na linha da flecha: a manga, a braçadeira e a cotoveleira
  const fore = body([L([57, 159.6, 4, 9.2], [74, 163.2, 6, 9.8], [92, 167.4, 7, 8.8], [107, 171, 7, 6.9], [119, 173.8, 7, 6])], []);
  const vamb = body([L([78, 164, 6, 10.4], [94, 167.8, 7, 9.3], [111, 172, 7, 7.2])], [], 3);
  const axis = (x: number): number => 164 + (x - 78) * 0.242;
  const drawArm =
    dress(fore, { metal: SLEEVE, z: 16 }) +
    dress(vamb, { metal: HIDE, z: 18, bevel: 1.6, lip: 1, ridges: [-0.42, 0.42].map((k) => ({ line: [[82, axis(82) + k * 9.6], [96, axis(96) + k * 9], [110, axis(110) + k * 7.4]] as Pt[], width: 1.2, depth: 1.1 })) }) +
    [84, 95.4, 106].map((x) => { const [y, h] = [axis(x), 10.2 - (x - 84) * 0.12]; return strap([[x + 1.8, y - h], [x + 1.4, y], [x - 1.6, y + h]], 1.5, 22) + gold(disc(x + 1.2, y - 1, 1.1), 0.5); }).join('') +
    plate('M57.4 150C51 149.4 45.8 152.8 44.8 158C44.6 163.4 48.4 168 54.4 169.2C59.4 167.4 62.6 163.6 63 159.2C62.8 155 60.8 151.6 57.4 150Z', { metal: STEEL, form: add(dome([55, 159.4], [12, 12.6], 9), (_, y) => -Math.sqrt((y - 159) ** 2 + 2) * 0.4), trim: 0.9, bevel: 1.8, z: 24 });


  // ---- o arco, a corda e a flecha
  const bow = spine(BOW, 120);
  const bowW = (u: number): number => 2 + 2.9 * Math.sin(Math.PI * u) ** 0.8;
  const grainLine = [-0.35, 0.3].map((s) => 'M' + bow.filter((_, i) => i > 8 && i < 112 && i % 4 === 0).map((k) => off(k, s * bowW(k.u))).map(([x, y]) => `${f(x)} ${f(y)}`).join('L')).join('');
  const band = (u: number, w: number, metal: Metal): string => { const i = Math.round(u * 120); const ks = bow.slice(Math.max(0, i - w), i + w + 1); return plate(ribbon(ks, (q) => bowW(u) + 0.5 + q * 0), { metal, form: rod(ks, () => bowW(u) + 0.8), bevel: 0.7, z: 22, drop: 0.5 }); };
  const [T0, T1] = [bow[4]!.p, bow.at(-5)!.p];
  const wraps = Array.from({ length: 7 }, (_, i) => { const k = bow[52 + i * 3]!; const [a, b] = [off(k, -5.2), off(k, 5.2, 1.6)]; return `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`; }).join('');
  const theBow =
    plate(ribbon(bow, bowW), { metal: WOOD, form: rod(bow, bowW), bevel: 0.8, z: 20 }) + el(grainLine, 'fill="none" stroke="#c98d58" stroke-width=".35" stroke-opacity=".6"') +
    [0.24, 0.76].map((u) => band(u, 2, GOLD)).join('') + band(0.02, 4, GOLD) + band(0.98, 4, GOLD) +
    band(0.5, 11, HIDE) + el(wraps, 'fill="none" stroke="#1c0d06" stroke-width=".9"') + el(wraps, 'fill="none" stroke="#c98d58" stroke-width=".35" transform="translate(0 -.6)"');
  const cord = `M${f(T0[0])} ${f(T0[1])}L${NOCK[0]} ${NOCK[1]}L${f(T1[0])} ${f(T1[1])}`;
  const string = el(cord, 'fill="none" stroke="#15171c" stroke-width="1.5" stroke-opacity=".75"') + el(cord, 'fill="none" stroke="#f0ebdc" stroke-width=".65"');
  const [AX, AY] = [280, 169];
  const fletch = (d: string, a: string, b: string): string => el(d, `fill="${a}" stroke="#0c1020" stroke-width=".45"`) + el(d, `fill="${b}" fill-opacity="0"`);
  const arrow =
    el(`M${NOCK[0]} 169.1L${AX - 9} 168.2L${AX - 9} 169.9L${NOCK[0]} 170.9Z`, `fill="url(#${P}-haste)" stroke="#1a0f08" stroke-width=".5"`) +
    fletch('M151 169.4C153 165.6 157 163.6 161 163.4L173 164.6L176 169.2Z', '#6d95e4', '#fff') + fletch('M151 170.6C153 174 157 175.8 161 175.8L172 174.6L176 170Z', '#1b3170', '#fff') + fletch('M152 169.6L156 168.2L172 168.2L176.4 169.4L172 170.6L156 170.8Z', '#efece4', '#fff') +
    el('M156 168.6L158.6 164.2M160 168.6L162.6 163.8M164 168.6L166.6 164.2M168 168.6L170.4 164.8M156 170.8L158.4 175M160 170.8L162.4 175.4M164 170.8L166.4 175M168 170.8L170.4 174.4', 'fill="none" stroke="#0c1020" stroke-width=".35" stroke-opacity=".55"') +
    plate(`M${AX - 13} ${AY - 5.4}L${AX} ${AY}L${AX - 13} ${AY + 5.4}L${AX - 9.6} ${AY}Z`, { metal: STEEL, form: (_, y) => -Math.abs(y - AY) * 1, bevel: 0.6, z: 10, drop: 0.4 }) + gold(`M${AX - 13} ${AY - 1.5}L${AX - 9} ${AY - 1.3}L${AX - 9} ${AY + 1.3}L${AX - 13} ${AY + 1.5}Z`, 0.3);

  // ---- as mãos
  const lamps = [
    { dir: [0.62, -0.5, 0.6] as Vec, color: [2.1, 2.16, 2.24] as Vec, wrap: 0.02, gloss: 0.7, shine: 20, shadow: 0.55, glint: [0.8, 0.84, 0.9] as Vec },
    { dir: [-0.5, -0.62, 0.6] as Vec, color: [0.36, 0.42, 0.52] as Vec, wrap: 0.1, gloss: 0.2, shine: 12, shadow: 0.3 },
  ];
  const glove = { lamps, ambient: [0.13, 0.14, 0.17] as Vec, tint: linearOf('#40373b'), haze: `${P}-junta`, step: 0.85 };
  const cuff = (x: number, y: number, deg: number, h: number): string => { const m = place(x, y, deg); return plate(move(`M-4 ${-h}C-1.4 ${-h - 0.8} 1.6 ${-h - 0.8} 4 ${-h + 0.8}C5.2 -3 5.2 3 4 ${h - 0.8}C1.6 ${h + 0.8} -1.4 ${h + 0.8} -4 ${h}C-3 3 -3 -3 -4 ${-h}Z`, m), { metal: { ...HIDE, tint: [0.3, 0.12, 0.05] }, form: barrel([x - 5, y], [x + 5, y], h * 1.1, h * 1.05), bevel: 1.2, z: 20, drop: 0.6, trim: 0.7 }); };
  const handDraw = gloves(`${P}-d`, { ...glove, mid: FIST, fists: [{ at: FIST, side: -1, deg: 5, s: 0.82 }] });
  const handBow = gloves(`${P}-b`, { ...glove, mid: HOLD, fists: [{ at: HOLD, side: -1, deg: -4, s: 0.86, palm: true }] });
  /** A luva só aparece do punho de couro para a frente. */
  const fromCuff = (id: string, x: number, y: number, deg: number, d: string): string => `<clipPath id="${P}-${id}"><path d="${move('M0 -40L80 -40L80 40L0 40Z', place(x, y, deg))}"/></clipPath><g clip-path="url(#${P}-${id})">${d}</g>`;
  const lift = (d: string): string => el(d, `transform="translate(0 2)" fill="#05060c" fill-opacity=".75" filter="url(#${P}-b1)"`);

  // ---- o fundo: o céu encoberto com o clarão, os pinheiros em três distâncias na névoa e o campo
  const t = rng(77);
  const row = (n: number, base: (x: number) => number, h: readonly [number, number], keep: (x: number) => boolean): string => Array.from({ length: n }, (_, i) => (i + 0.2 + t() * 0.6) * (320 / n) - 10).filter(keep).map((x) => pine(t, x, base(x), between(t, h[0], h[1])).tree).join('');
  let tussock = '';
  for (let i = 0; i < 90; i++) {
    const [cx, cy] = [t() * 304 - 2, 351 + t() ** 0.7 * 66];
    for (let j = 0; j < 5; j++) {
      const [x, y] = [cx + (j - 2) * between(t, 0.5, 1.1), cy + t()];
      const k = (2.4 + (y - 350) * 0.17) * between(t, 0.6, 1.3);
      tussock += ribbon(spine([[x, y], [x + (j - 2.6) * 0.2, y - k * 0.6], [x + (j - 3.6) * 0.09 * k, y - k]], 3), (u) => 0.1 + 0.36 * (1 - u));
    }
  }
  const far = row(38, (x) => 287 + Math.sin(x / 30) * 4, [12, 24], () => true);
  const middle = row(24, (x) => 304 + Math.sin(x / 22) * 4, [20, 50], (x) => x < 60 || x > 168);
  const close = row(13, (x) => 330 + Math.sin(x / 18) * 3, [34, 82], (x) => x < 34 || x > 226);
  const mist = (y: number, h: number, o: number): string => `<rect y="${y}" width="300" height="${h}" fill="url(#${P}-bruma)" fill-opacity="${o}"/>`;
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" filter="url(#${P}-nuvem)" opacity=".7" style="mix-blend-mode:soft-light"/>` +
    el('M-10 282C30 262 70 268 110 280C150 252 214 250 310 280V430H-10Z', `fill="#8a949c" fill-opacity=".55" filter="url(#${P}-b1)"`) + el(far + 'M-10 286C60 282 120 292 180 286C230 282 270 290 310 286V320H-10Z', 'fill="#77828b" fill-opacity=".75"') + mist(256, 60, 0.6) +
    el(middle + 'M-10 306C40 298 110 310 160 306C214 300 260 308 310 302V350H-10Z', 'fill="#525d67" fill-opacity=".85"') + mist(280, 64, 0.62) + el(close + 'M-10 332C50 324 120 336 176 332C226 326 262 334 310 328V390H-10Z', 'fill="#343c45" fill-opacity=".95"') + mist(318, 60, 0.4) +
    el('M-10 356C60 346 130 352 180 348C230 344 270 350 310 346V430H-10Z', `fill="url(#${P}-chao)"`) + `<rect y="300" width="300" height="120" fill="url(#${P}-poca)"/>` + el(tussock, 'fill="#141a1d" fill-opacity=".55"') + `<rect width="300" height="150" fill="url(#${P}-topo)"/>`;
  let wind = '';
  for (let i = 0; i < 7; i++) {
    const [x, y, l] = [between(r, 20, 250), between(r, 140, 360), between(r, 34, 90)];
    wind += ribbon(spine([[x + l, y], [x + l * 0.5, y + between(r, -4, 1)], [x, y + between(r, -2, 4)]], 10), (u) => 0.5 * Math.sin(Math.PI * u));
  }
  const fundoMeio = el(wind, `fill="#fff" fill-opacity=".26" filter="url(#${P}-b05)"`) + zones.body + corner.body + `<rect width="300" height="200" fill="url(#${P}-quieto)"/><rect width="300" height="200" fill="url(#${P}-quieto-d)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a figura
  const sombra = soft('M158 397L190 399C184 407 150 416 118 424L70 424C98 412 136 400 158 397ZM70 398L100 402C90 410 60 418 36 424L4 424C26 410 50 400 70 398Z', '#04060a', 0.92, 'b2') + soft('M158 403C168 400 182 400 188 404C182 407.6 164 408 158 403ZM69 403C78 400 92 400 98 405C90 408.6 74 408 69 403Z', '#020305', 0.95, 'b1') + soft('M14 400C34 396 56 402 74 408C54 416 26 416 10 410Z', '#05070a', 0.6, 'b3');
  // Do cinto para cima, tudo se desenha no tamanho dos braços e entra um pouco menor: assim as pernas têm a altura delas.
  const bust = (d: string): string => `<g transform="matrix(.92 0 0 .92 12.2 6)">${d}</g>`;
  const edgeLit = (n: number, d: string): string => `<g filter="url(#${P}-beira${n})">${d}</g>`;
  const armShade = soft('M58 168L90 176L120 181L146 186L140 193L110 189L74 178Z', '#05060c', 0.5, 'b2');
  const drawHand = fromCuff('punho-d', 118, 173.4, 11, lift(handDraw.outline) + handDraw.body) + cuff(118, 173.4, 11, 6.8);
  const bowHand = fromCuff('punho-b', 230, 182.6, -6, lift(handBow.outline) + handBow.body) + cuff(230, 182.6, -6, 7.2);
  const corpo = edgeLit(1, capeAll) + bust(edgeLit(1, tailAll) + `<g transform="translate(3 -9)">${edgeLit(2, quiver)}</g>`) + edgeLit(2, legs) + bust(edgeLit(2, trunk) + edgeLit(1, upperArm) + edgeLit(3, head));
  const detalhe = bust(edgeLit(3, bowArm) + edgeLit(2, scarfAll) + armShade + arrow + edgeLit(1, drawArm + cuff(71.6, 162.6, 13, 10.6)) + edgeLit(2, theBow) + string + drawHand + edgeLit(2, bowHand));
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) +
    group(`${P}-criatura-luz`, `<circle cx="${GLOW[0]}" cy="${GLOW[1]}" r="80" fill="url(#${P}-transborda)" style="mix-blend-mode:screen"/>`);

  // ---- o primeiro plano: o capim, deitado pelo mesmo vento
  const blade = (n: number, h: readonly [number, number], base: number, to: number): string => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const [x, k] = [between(r, -4, to), between(r, h[0], h[1])];
      d += ribbon(spine([[x, base], [x - k * 0.12, base - k * 0.55], [x - k * 0.55, base - k]], 7), (u) => 0.9 * (1 - u) ** 0.7);
    }
    return d;
  };
  const primeiroPlano = `<rect y="340" width="300" height="80" fill="url(#${P}-rente)"/>` + el(blade(130, [7, 19], 424, 236), 'fill="#23292b"') + el(blade(90, [5, 16], 425, 220), 'fill="#4a5450"') + el(blade(40, [6, 18], 425, 200), 'fill="#7d8a84" fill-opacity=".7"');

  // ---- as folhas no vento, longe do rosto, das mãos e da flecha
  let leaves = '';
  for (let i = 0; i < 26; i++) {
    const [x, y] = [between(r, 14, 286), between(r, 130, 392)];
    if (inCalmZone(x, y) || x < 178 || Math.abs(y - 172) < 18) continue;
    const m = place(x, y, between(r, -50, 30), between(r, 0.7, 1.25));
    leaves += el(move('M-4 0C-2 -2.4 2 -2.4 4.4 -0.4C2 2 -2 2 -4 0Z', m), `fill="${mix('#6d4f22', '#a88440', r())}" fill-opacity=".9"`) + el(move('M-4 0C-1 -0.3 2 -0.4 4.4 -0.4', m), 'fill="none" stroke="#2e2010" stroke-width=".35"');
  }
  const efeitos = leaves + dust.body;

  /** A beira acesa: o que sobra da silhueta quando ela anda para o lado da sombra, macio e só por dentro. */
  const rimLight = (n: number, o: number): string =>
    `<filter id="${P}-beira${n}" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceAlpha" result="a"><feFuncA type="linear" slope="14" intercept="-13"/></feComponentTransfer>` +
    `<feOffset in="a" dx="-1.7" dy=".8" result="b"/><feComposite in="a" in2="b" operator="out"/><feGaussianBlur stdDeviation=".55"/><feComposite in2="a" operator="in" result="c"/><feFlood flood-color="#eaf3fb" flood-opacity="${o}"/><feComposite in2="c" operator="in" result="d"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="d"/></feMerge></filter>`;

  const defs = `
${blurs(P)}
${zones.defs}
${corner.defs}
${quiet}
${dust.defs}
${radial(`${P}-ceu`, GLOW, 270, [[0, '#f6f8f7'], [0.16, '#dbe1e4'], [0.36, '#b3bdc4'], [0.6, '#808c97'], [0.82, '#46515d'], [1, '#20262e']])}
${radial(`${P}-transborda`, GLOW, 80, [[0, '#eef3f6', 0.34], [0.4, '#e2eaf0', 0.14], [1, '#d8e2ea', 0]])}
<linearGradient id="${P}-bruma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aab4bb" stop-opacity="0"/><stop offset=".55" stop-color="#aab4bb"/><stop offset="1" stop-color="#aab4bb" stop-opacity="0"/></linearGradient>
${linear(`${P}-topo`, [0, 0], [0, 130], [[0, '#12161b', 0.95], [0.5, '#12161b', 0.62], [1, '#12161b', 0]])}
${linear(`${P}-chao`, [0, 358], [0, 424], [[0, '#6d787c', 0.7], [0.35, '#454f52'], [1, '#161b1d']])}
${radial(`${P}-poca`, [150, 366], 118, [[0, '#b4c0c6', 0.62], [0.5, '#93a0a8', 0.26], [1, '#8d9aa2', 0]], 0.5)}
${radial(`${P}-rente`, [120, 398], 120, [[0, '#a9b6bd', 0.12], [0.5, '#a9b6bd', 0.07], [1, '#a9b6bd', 0]], 0.2)}
${linear(`${P}-haste`, [0, 168], [0, 171], [[0, '#e0b684'], [0.5, '#a9744a'], [1, '#4d2f1a']])}
<filter id="${P}-pano" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1"/></filter>
<filter id="${P}-linho" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .022" numOctaves="5" seed="31"/><feColorMatrix type="matrix" values="0 0 0 0 .82  0 0 0 0 .84  0 0 0 0 .86  2.8 0 0 0 -1.1"/></filter>
${rimLight(1, 0.4)}${rimLight(2, 0.66)}${rimLight(3, 0.9)}
${smith.defs()}
${defs0}`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const arqueiro: CardSpec = {
  deck: 'humano',
  file: '03-arqueiro',
  key: '03',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Um arqueiro de três quartos, de capuz cobrindo o rosto, capa e cachecol azuis sobre a armadura chumbo, puxando o arco longo escuro com a flecha apontada para a direita.',
  draw,
};
