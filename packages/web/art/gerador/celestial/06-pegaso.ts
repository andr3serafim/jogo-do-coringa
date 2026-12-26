/**
 * Celestial 6, o Pégaso (faixa 3: o poder visível). De perfil, saltando em diagonal para o alto e para a direita: as patas da frente dobradas sob
 * o peito, as de trás esticadas, as duas asas erguidas em V acima da cernelha. O sol nasce atrás de um mar de nuvens, bem embaixo do cavalo, e é a
 * luz da carta: acende o ventre, o peito, o lado de dentro das pernas e o avesso das penas; o dorso fica na sombra azul do céu. O corpo é um relevo
 * só (`pelo.ts`), do focinho ao jarrete. Família de cor: safira e âmbar.
 */
import { between, blurs, f, group, inCalmZone, rng, type CardSpec, type Pt } from '../lib.ts';
import { at, calm, el, film, linear, mix, move, place, radial, ramp, relief, type Matrix } from '../egito/comum.ts';
import { bulk, comb, contour, hug, linearOf, limb, lighting, sleek, tress, tufts, hexOf, type Lamp, type Lock, type Mass, type Part, type Vec } from '../pelo.ts';
import { spanTo } from '../pena.ts';
import { plume, wing, type Plume } from '../asa.ts';
import { fbm, type Sun } from '../natureza.ts';
import { bank, cloud } from '../nuvem.ts';
import { calmMask } from './ceu.ts';

const P = 'c06';

/** O cavalo é pensado de frente para a direita, com o centro do tronco em (0, 0); depois sobe `TILT` graus e vai para `AT`. */
const AT: Pt = [147, 256];
const TILT = -15;
const SUN: Pt = [150, 344];
const BODY: Matrix = place(AT[0], AT[1], TILT);
const T = (x: number, y: number): Pt => at(BODY, [x, y]);
const ts = (pts: readonly Pt[]): Pt[] => pts.map((p) => at(BODY, p));
/** A cabeça, no eixo dela: a origem no crânio, +x para o focinho, +y para a ganacha. */
const HEAD: Matrix = place(...T(84, -90), 36);
const h = (x: number, y: number): Pt => at(HEAD, [x, y]);
const hs = (pts: readonly Pt[]): Pt[] => pts.map((p) => at(HEAD, p));

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = clamp(k);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const spot = (x: number, y: number, [cx, cy]: Pt, rx: number, ry = rx): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

/** As luzes: o sol por baixo, o céu azul de cima, a claridade fraca da frente e o fio de sol na beira de baixo. */
const LAMPS: Lamp[] = [
  { at: [150, 366, 74], color: [5.6, 3.1, 1.15], reach: 88, wrap: 0.1, gloss: 0.05, shadow: 0.6 },
  { dir: [-0.18, -0.94, 0.2], color: [0.78, 0.94, 1.36], wrap: 0.06, gloss: 0.1, shadow: 0.5 },
  { dir: [0.55, -0.16, 0.8], color: [0.15, 0.18, 0.26], wrap: 0.1, gloss: 0.02, shadow: 0.5 },
  { at: [150, 380, -20], color: [9, 5.4, 2.1], reach: 96, wrap: 0.05, tight: 1.2, rim: 4, shadow: 0, gloss: 0, halo: 0 },
];
LAMPS.push({ dir: [-0.92, 0.12, 0.3], color: [0.13, 0.19, 0.38], wrap: 0, shadow: 0.3, gloss: 0.02 });
const AMBIENT: Vec = [0.06, 0.085, 0.175];

/** As pernas, em coordenadas do cavalo: `x, y, z, raio` de cada junta à seguinte. O casco começa no último ponto. */
type Joint = readonly [number, number, number, number];
const LEGS = {
  fore: [[46, -6, 14, 15], [57, 4, 17, 12], [69, 11, 18, 8.4], [80, 16, 19, 6.2], [78, 22, 19, 4.6], [70, 32, 18, 3.6], [64, 40, 18, 4.7], [58, 45, 17, 3.6], [54, 49, 17, 3.9]],
  foreFar: [[54, -2, -16, 13], [68, 2, -16, 10], [82, 2, -16, 7], [92, 2, -16, 5.8], [94, 9, -16, 4.4], [91, 20, -17, 3.5], [88.4, 29, -17, 4.5], [84, 35, -17, 3.5], [81, 40, -17, 3.8]],
  hind: [[-50, -6, 14, 20], [-52, 6, 16, 16], [-62, 12, 16, 10.8], [-76, 16, 15, 7.2], [-87, 18.6, 14, 6], [-96, 24, 14, 4.2], [-107, 31.6, 13, 3.8], [-115, 37, 13, 4.7], [-122, 41, 12, 3.5], [-126.6, 44, 12, 3.8]],
  hindFar: [[-44, 0, -14, 16], [-50, 12, -14, 11], [-62, 22, -15, 7.6], [-73, 31, -16, 6], [-80, 38, -16, 4.2], [-89, 46, -17, 3.8], [-95, 51, -17, 4.7], [-100, 57, -17, 3.6], [-103, 61, -17, 3.9]],
} satisfies Record<string, readonly Joint[]>;
const legPart = (js: readonly Joint[], ...extra: Mass[]): Part => [...limb(js.map(([x, y, z, r]) => [...T(x, y), z, r] as const)), ...extra];
const put = (x: number, y: number, z: number, r: Vec, deg = 0): Mass => ({ at: [...T(x, y), z], r, deg: deg + TILT });

/** O casco: nasce na coroa, abre para a sola. No eixo dele, +x é para a sola e -y é a pinça (a frente do casco). */
const HOOF = 'M-1.6 -4C2 -5 6 -6.6 9.4 -7.2C10.4 -4 10.4 1.4 9 4.6C5.6 4.4 1.6 4.2 -1.8 4C-2.6 1.6 -2.6 -1.6 -1.6 -4Z';
const hoofAt = (js: readonly Joint[], turn: number, k = 1, toe = 1): Matrix => {
  const [a, b] = [js.at(-2)!, js.at(-1)!];
  const deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI + TILT + turn;
  const m = place(...T(b[0], b[1]), deg, k);
  return toe > 0 ? m : [m[0], m[1], -m[2], -m[3], m[4], m[5]];
};

/** O osso de cada asa, do ombro à ponta da mão, e a direção das penas ao longo dele. */
interface WingPlan {
  bone: readonly Pt[];
  angle: (t: number) => number;
  k: number;
  far: boolean;
  seed: number;
}
const NEAR: WingPlan = {
  bone: [[165, 226], [157, 206], [150, 182], [149, 156], [152, 130], [153, 108], [151, 90]],
  angle: ramp([[0, -186], [0.16, -172], [0.33, -158], [0.5, -143], [0.67, -128], [0.84, -112], [1, -96]]),
  k: 1,
  far: false,
  seed: 9,
};
const FAR: WingPlan = {
  bone: [[172, 218], [175, 196], [176, 174], [180, 152], [187, 130], [191, 112], [192, 98]],
  angle: ramp([[0, -160], [0.33, -138], [0.5, -124], [0.67, -112], [0.84, -100], [1, -86]]),
  k: 0.84,
  far: true,
  seed: 7,
};

function draw() {
  const r = rng(606);
  const zones = calm(P, '#020616', 0.86, false, 'vm');
  const corner = calm(`${P}-r`, '#020514', 0.72, false, 'c');
  const dust = film(`${P}-grao`, 16, 0.1);
  const mottle = fbm(66, 3);

  // ---- o corpo num relevo só: tronco, pescoço, cabeça e as duas pernas de perto; as de longe à parte
  const trunk: Part[] = [
    [put(40, -14, -2, [28, 28, 25])],
    [put(8, -12, -4, [44, 27, 25])],
    [put(-26, -15, -4, [34, 23, 23])],
    [put(-52, -17, -2, [27, 24, 23], 8)],
    [put(34, -36, -6, [16, 9, 12], 12)],
    [put(47, -14, 10, [15, 24, 17], -24)],
    [put(57, -10, 4, [12.5, 15, 16], -20)],
    [put(-54, -12, 8, [21, 23, 18], 16)],
  ];
  const neck: Part[] = [limb(([[42, -24, 0, 25], [56, -46, 0, 19.4], [67, -66, 0, 15.4], [76, -82, 0, 12.4], [82, -91, 0, 10]] as Joint[]).map(([x, y, z, q]) => [...T(x, y), z, q] as const))];
  const hm = (x: number, y: number, z: number, q: Vec, deg = 0): Mass => ({ at: [...h(x, y), z], r: q, deg: deg + 36 });
  const skull: Part[] = [
    [hm(1, 0, 4, [11, 10.6, 11])],
    [hm(9, 6, 8, [11.4, 11, 9])],
    limb([[...h(6, -1), 6, 10], [...h(18, -0.6), 6, 8.6], [...h(30, 0, ), 6, 6.8], [...h(40, 1), 6, 6.2], [...h(44, 2), 5, 5.2]] as const),
    limb([[...h(18, 7), 3, 5.6], [...h(30, 6.6), 3, 4], [...h(38, 7.4), 3, 3.6]] as const),
    [hm(10, -6.4, 11, [6, 2.6, 4], 10)],
    [hm(20, 1.4, 10, [11, 2, 4], 4)],
    [hm(40.6, -1.4, 9, [4, 3, 4], 20)],
  ];
  const foreLeg = legPart(LEGS.fore);
  const hindLeg = legPart(LEGS.hind, put(-89, 16.4, 14, [5.6, 4, 5], 30));
  const horse = [...trunk, ...neck, ...skull, foreLeg, hindLeg];
  const line = (pts: readonly Pt[], width: number, depth: number) => ({ line: ts(pts), width, depth });
  const body = bulk(horse, {
    join: 7,
    fold: 7,
    creases: [
      // A borda da escápula, a ponta do ombro, a prega do flanco, a frente da coxa e a goteira do pescoço.
      line([[24, -34], [28, -18], [34, -2], [40, 8]], 5, 5),
      line([[62, -22], [58, -10], [60, 0]], 4, 5),
      line([[-32, -28], [-30, -12], [-34, 4]], 6.5, 3.6),
      line([[-66, -16], [-70, 2], [-68, 13]], 5, 4),
      line([[79, -78], [71, -60], [65, -43], [58, -30]], 3.4, 3),
      line([[2, -4], [4, 5], [10, 12]], 3.4, 1.5),
      line([[-9, -2], [-8, 6], [-3, 12]], 3.4, 1.5),
      // A ganacha redonda, a órbita e o sulco do maxilar.
      { line: hs([[-1, 9], [6, 16], [14, 14], [19, 8]]), width: 2, depth: 5 },
      { line: hs([[5, -2.4], [10, -1], [15, -3]]), width: 1.7, depth: 4 },
      { line: hs([[24, 4.4], [32, 4.2], [40, 5.4]]), width: 1.6, depth: 3 },
    ],
  });
  const farParts = [legPart(LEGS.foreFar), legPart(LEGS.hindFar, put(-75, 25.6, -16, [5.4, 3, 4], 38))];
  const farLegs = bulk(farParts, { join: 4 });
  const all = bulk(horse, { join: 5 });

  // ---- o pelo curto
  const pearl = linearOf('#f3f4f8');
  const ash = linearOf('#a9b4d2');
  const smoke = linearOf('#5c6486');
  const tint = (x: number, y: number): Vec => {
    let c = blend(pearl, ash, 0.1 + mottle(x / 16, y / 16) * 0.5);
    // O focinho escurece, e as canelas também, até o casco.
    c = blend(c, smoke, Math.max(spot(x, y, h(43, 2), 6, 7) * 0.7, spot(x, y, T(56, 47), 10) * 0.55, spot(x, y, T(-127, 44), 11) * 0.55, spot(x, y, h(10, -4.6), 5, 4) * 0.5));
    return c;
  };
  const bodyComb = hug(comb([
    ts([[60, -30], [40, -34], [10, -36], [-24, -36], [-52, -38], [-74, -24]]),
    ts([[62, -16], [40, -12], [10, -10], [-24, -10], [-48, -4], [-60, 14]]),
    ts([[56, 6], [30, 10], [4, 10], [-24, 4], [-40, 2]]),
    ts([[78, -86], [64, -70], [48, -56], [34, -42]]),
    ts([[84, -76], [74, -56], [64, -36], [56, -10]]),
    ts([[50, -4], [68, 11], [79, 16]]),
    ts([[79, 18], [70, 32], [62, 42], [54, 49]]),
    ts([[-54, 0], [-66, 15], [-90, 23], [-112, 34], [-130, 46]]),
    hs([[-4, -6], [10, -8], [28, -5], [44, 0]]),
    hs([[0, 4], [10, 6], [26, 5], [42, 5]]),
    hs([[6, 12], [16, 11], [30, 8], [40, 8]]),
  ]), body);
  const EYE: Pt = [10.6, -3.6];
  const onHead = (x: number, y: number): number => Math.min(1, spot(x, y, h(18, 1), 28, 17) * 1.6);
  const coat = sleek({
    seed: 61,
    haze: `${P}-subpelo`,
    box: [10, 120, 250, 340],
    where: (x, y) => body.edge(x, y) < -0.6,
    comb: bodyComb,
    body,
    light: lighting(body, LAMPS, AMBIENT, all),
    tint,
    length: (x, y) => 3 - 1.3 * Math.max(onHead(x, y), clamp((y - 268) / 20)),
    gap: 1.2,
    width: 0.36,
    lift: 0.02,
    wild: 0.09,
    vary: 0.1,
    patchy: 0.05,
  });
  const farCoat = sleek({
    seed: 62,
    haze: `${P}-subpelo`,
    box: [20, 210, 250, 350],
    where: (x, y) => farLegs.edge(x, y) < -0.6 && body.edge(x, y) > -3,
    comb: hug(comb([ts([[54, 0], [80, 2], [94, 5]]), ts([[94, 7], [91, 22], [81, 42]]), ts([[-46, 6], [-62, 22], [-74, 32], [-104, 62]])]), farLegs, 4),
    body: farLegs,
    light: lighting(farLegs, LAMPS, AMBIENT, farLegs),
    tint: (x, y) => { const c = tint(x, y); return [c[0] * 0.3, c[1] * 0.33, c[2] * 0.46]; },
    length: () => 1.9,
    gap: 1.16,
    width: 0.36,
    lift: 0.02,
    wild: 0.09,
    vary: 0.1,
  });

  const box: [number, number, number, number] = [6, 110, 262, 352];
  const cuts = `<clipPath id="${P}-corpo-c"><path d="${contour(body, box)}"/></clipPath><clipPath id="${P}-longe-c"><path d="${contour(farLegs, box)}"/></clipPath>`;
  // ---- as asas (`asa.ts`): perto do sol, a luz atravessa a lâmina e a doura; a de longe fica no azul do céu
  const feathered = (far: boolean) => (row: number, k: number, base: Pt, tip: Pt): Plume => {
    const s = clamp(((base[1] + tip[1]) / 2 - 118) / 112) ** 1.3;
    const night = (c: string): string => (far ? mix(c, '#1a2670', 0.62) : c);
    return {
      root: night(mix(mix(row > 2 ? '#8c9cd0' : '#4a5c9c', row > 2 ? '#b4c2e8' : '#7f93cc', k), '#b06a4c', s * 0.6)),
      mid: night(mix(mix('#a6b6e2', '#dfe6fb', k), '#ffc98c', s * 0.72)),
      end: night(mix(mix('#e2e9ff', '#ffffff', k), '#ffeec8', s * 0.85)),
      shaft: night(mix('#ffffff', '#fff0c8', s)),
      edge: row > 2 ? undefined : night(mix('#ffffff', '#fff2d0', s)),
      barb: { color: s > 0.4 ? '#a8603c' : '#4a5ca0', opacity: 0.2, gap: 1.5 },
    };
  };
  const wings = [FAR, NEAR].map((w) => wing({ seed: w.seed, id: `${P}-${w.far ? 'l' : 'g'}`, bone: w.bone, angle: w.angle, k: w.k, filter: `${P}-pena${w.far ? '-t' : ''}`, plain: w.far, paint: feathered(w.far) }));
  // As escapulares: penas miúdas que descem do ombro da asa para o corpo, com a sombra delas no pelo.
  const q = rng(71);
  let [scapular, shades] = ['', wings.map((w) => w.defs).join('')];
  [{ n: 7, R: 5, len: 13, w: 3.4 }, { n: 6, R: 0.6, len: 12, w: 3 }].forEach((ring, j) => {
    for (let i = 0; i < ring.n; i++) {
      const a = 146 + (i / (ring.n - 1)) * 58;
      const base: Pt = [NEAR.bone[0]![0] + 5 + Math.cos((a * Math.PI) / 180) * ring.R, NEAR.bone[0]![1] + 3 + Math.sin((a * Math.PI) / 180) * ring.R * 0.9];
      const tip = spanTo(base, a + (180 - a) * 0.35 + between(q, -4, 4), ring.len * between(q, 0.9, 1.1));
      const p = plume(`${P}-e${j}${i}`, base, tip, feathered(false)(4, 0.8 + j * 0.2 + between(q, -0.1, 0.1), base, tip), { seed: 5000 + j * 50 + i, w: ring.w, sharp: 0.14, narrow: 0.8, bend: 0.8, splits: 0, plain: true, filter: `${P}-pena` });
      shades += p.defs;
      scapular += p.body;
    }
  });
  const contact = `<g clip-path="url(#${P}-corpo-c)"><path d="M106 235C126 245 150 249 164 243C171 238 173 228 170 214L160 220L148 232Z" fill="#33407c" fill-opacity=".58" filter="url(#${P}-b3)"/></g>`;
  // ---- a crina, o topete e a cauda
  const hair = (x: number, y: number, k: number): string => {
    const warm = clamp((y - 150) / 120) * 0.75 + 0.12 * spot(x, y, [60, 300], 60, 50);
    const deep = blend(linearOf('#6e5a62'), linearOf('#7e3f20'), warm);
    const mid = blend(linearOf('#e6cc9c'), linearOf('#f0a24e'), warm);
    const top = blend(linearOf('#ffffff'), linearOf('#fff2cc'), warm);
    return hexOf(k < 0.5 ? blend(deep, mid, k * 2) : blend(mid, top, k * 2 - 1));
  };
  const back = (p: Pt, L: number, r1: number, r2: number): Pt[] => [p, [p[0] - L * 0.18, p[1] - 4.6], [p[0] - L * 0.44, p[1] - 2.6 + r1 * 0.5], [p[0] - L * 0.74, p[1] + 5 + r1], [p[0] - L, p[1] + 5 + r1 + r2]];
  // Da cernelha (t = 0) à nuca (t = 1): os tufos nascem na crista, um pouco para dentro do pescoço, e o vento do salto os leva para trás.
  const crest = (t: number): Pt => T(35 + t * 47, -46 - t * 50 - Math.sin(t * Math.PI) * 5);
  const maneLocks: Lock[] = [
    ...tufts(641, { n: 9, per: 7, span: 0.11, w: 1.7, lit: 1, lane: (t, r) => back(crest(t), 50 * (0.7 + 0.42 * Math.sin(t * Math.PI)), 4 + r() * 6, r() * 8 - 4) }),
    ...tufts(642, { n: 10, per: 9, span: 0.09, w: 1.25, lit: 1, lane: (t, r) => { const p = crest(t); return back([p[0] + 1.6, p[1] + 1.6], 40 * (0.72 + 0.42 * Math.sin(t * Math.PI)), r() * 9 - 5, r() * 9 - 5); } }),
  ];
  const foreLocks: Lock[] = [0, 1, 2, 3].map((i): Lock => ({ path: [h(-5 + i, -9), h(0 + i, -12.6 + i * 0.6), h(5 + i * 1.6, -11.4 + i), h(9 + i * 1.8, -8.6 + i * 1.3)], w: 1.3, tone: i % 2 ? 0.8 : -0.4 }));
  const dock = T(-74, -28);
  // De cima (t = 0) para baixo: a cauda sai da garupa num arco alto e se abre em leque.
  const fall = (t: number, r: () => number, k: number): Pt[] => {
    const s = r() * 16 - 8;
    const m = k * (0.86 + 0.18 * r());
    return [[dock[0] + 4, dock[1] - 3 + t * 8], [dock[0] - 13 * m, dock[1] - 11 + t * 13], [dock[0] - (30 - t * 5) * m, dock[1] - 4 + t * 24], [dock[0] - (39 - t * 10) * m, dock[1] + 18 + t * 30 + s * 0.4], [dock[0] - (53 - t * 22) * m, dock[1] + 36 + t * 40 + s]];
  };
  const tailLocks: Lock[] = [
    ...tufts(643, { n: 7, per: 7, span: 0.3, w: 2.1, gather: 0.8, lit: -1, lane: (t, r) => fall(t, r, 1.02), order: (t) => -t }),
    ...tufts(644, { n: 9, per: 9, span: 0.3, w: 1.5, gather: 0.8, lit: -1, lane: (t, r) => fall(t, r, 0.9), order: (t) => -t }),
  ];

  // ---- a cabeça de perto: orelhas, olho, narina, boca
  const EAR = 'M-4 1C-4.6 -5 -2.6 -12 1.6 -17C4.8 -12 5.4 -5 4 1.4C1.4 3 -1.6 3 -4 1Z';
  const earIn = 'M-1.8 0C-2.2 -5 -0.6 -10.6 1.8 -14C3.4 -10 3.4 -4.6 2.4 0Z';
  const earNear = place(...h(-4.4, -7), 14, 1.04);
  const earFar = place(...h(-1.6, -9.6), 22, 0.92);
  const E = place(...h(...EYE), 30, 0.8);
  const eye =
    el(move('M-4.6 0.6C-3.8 -2.5 -1.2 -3.6 1 -3.2C3 -2.8 4.2 -1 4.8 1.4C3.4 2.4 2.2 3.4 0.2 3.4C-2 3.4 -3.8 2.4 -4.6 0.6Z', E), `fill="#1b1e30" filter="url(#${P}-palpebra)"`) +
    el(move('M-3.3 0.4C-2.8 -1.8 -1 -2.6 0.6 -2.3C2.2 -2 3 -0.8 3.4 0.9C2.4 1.8 1.6 2.4 0.2 2.4C-1.5 2.4 -2.8 1.8 -3.3 0.4Z', E), 'fill="#0b0a12"') +
    el(move('M-2.3 1.2C-1.2 2.1 1.2 2.2 2.5 1.1', E), 'fill="none" stroke="#7a4a2c" stroke-width=".6" stroke-linecap="round" stroke-opacity=".8"') +
    el(move('M-1.5 -1C-1 -1.7 0 -1.7 0.3 -1.2C0 -0.6 -1 -0.4 -1.5 -1Z', E), 'fill="#c8d4f4" fill-opacity=".85"');
  const face =
    el(move('M37.8 -2.4C39.6 -4.4 42.6 -4 43.4 -2C43.8 -0.6 42.6 0.8 41.2 0.4C40.2 0 40.4 -1.2 39.4 -1.6C38.8 -1.8 37.4 -1.6 37.8 -2.4Z', HEAD), 'fill="#2a2c44"') +
    el(move('M37.4 -2.8C39 -5.2 43 -5 44.2 -2.2', HEAD), 'fill="none" stroke="#ffffff" stroke-width=".5" stroke-linecap="round" stroke-opacity=".5"') +
    el(move('M47 5C44.6 5.9 42 5.9 39 5.6', HEAD), 'fill="none" stroke="#20253c" stroke-width=".7" stroke-linecap="round" stroke-opacity=".8"');

  // ---- os cascos
  const hoof = (js: readonly Joint[], turn: number, far: boolean, toe = 1): string => {
    const m = hoofAt(js, turn, far ? 0.78 : 0.86, toe);
    return el(move(HOOF, m), `fill="${far ? '#3a3c5a' : '#6e6672'}" filter="url(#${P}-casco)"`) + el(move('M9.4 -7.2C10.4 -4 10.4 1.4 9 4.6', m), `fill="none" stroke="#ffc878" stroke-width=".9" stroke-opacity="${far ? 0.5 : 0.9}" stroke-linecap="round"`);
  };

  // ---- o mar de nuvens
  const farSea = (x: number): number => 352 + 5 * Math.sin(x / 34 + 1);
  const midSea = (x: number): number => 380 + 5 * Math.sin(x / 41 + 3);
  const nearSea = (x: number): number => 410 + 5 * Math.sin(x / 50);
  // O canto do naipe: as nuvens da direita ficam na sombra.
  const veil = (x: number, y: number): number => (1 - 0.88 * clamp((x - 172) / 62) * clamp((y - 296) / 50)) * (1 - 0.35 * clamp((y - 372) / 40));
  const dim = (c: Vec, k: number): Vec => [c[0] * k, c[1] * k, c[2] * k];
  const SUNS: Sun[] = [{ at: [SUN[0], SUN[1] - 6, 26], color: [5.4, 2.9, 1.15], reach: 74 }, { dir: [-0.3, -0.85, 0.42], color: [0.2, 0.25, 0.46] }];
  const seaFar = cloud({ seed: 31, puffs: [...bank(31, farSea, { rmin: 7, rmax: 24, heap: 5 }), [134, 354, 13], [148, 357, 13], [163, 354, 14], [155, 347, 7], [142, 347, 6]], box: [-4, 318, 304, 398], floor: (x) => farSea(x) + 8, suns: SUNS, ambient: [0.17, 0.13, 0.24], tint: (x, y) => dim(linearOf('#e8b4a4'), veil(x, y)), through: { color: [1.5, 0.92, 0.42], deep: 3.4, at: SUN, reach: 80 }, warp: 3.4, curl: 1.3, haze: `${P}-nuvem` });
  const seaMid = cloud({ seed: 32, puffs: bank(32, midSea, { rmin: 9, rmax: 28, heap: 7 }), box: [-4, 340, 304, 424], floor: (x) => midSea(x) + 10, suns: SUNS.map((s) => (s.at ? { ...s, at: [s.at[0], s.at[1] - 14, -14] as Vec, color: [3.4, 1.7, 0.8] as Vec } : s)), ambient: [0.12, 0.11, 0.25], tint: (x, y) => dim(linearOf('#a894c4'), veil(x, y)), through: { color: [0.95, 0.5, 0.26], deep: 2.8, at: SUN, reach: 78 }, warp: 4, curl: 1.4, haze: `${P}-nuvem` });
  const seaNear = cloud({ seed: 33, puffs: bank(33, nearSea, { rmin: 12, rmax: 32, heap: 7 }), box: [-4, 372, 304, 426], floor: (x) => nearSea(x) + 12, suns: [{ dir: [0, -0.8, 0.5], color: [0.18, 0.2, 0.44] }], ambient: [0.06, 0.07, 0.18], tint: (x, y) => dim(linearOf('#7c86c8'), veil(x, y)), through: { color: [0.42, 0.22, 0.16], deep: 2.4, at: SUN, reach: 90 }, warp: 4, curl: 1.4, haze: `${P}-nuvem` });

  let rays = '';
  const beam = rng(616);
  for (let i = 0; i < 9; i++) {
    const a = ((-152 + i * 15.4 + between(beam, -4, 4)) * Math.PI) / 180;
    const w = between(beam, 0.022, 0.055);
    rays += `<path d="M${SUN[0]} ${SUN[1]}L${f(SUN[0] + Math.cos(a - w) * 360)} ${f(SUN[1] + Math.sin(a - w) * 360)}L${f(SUN[0] + Math.cos(a + w) * 360)} ${f(SUN[1] + Math.sin(a + w) * 360)}Z" fill-opacity="${f(between(beam, 0.5, 1))}"/>`;
  }

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${zones.defs}${corner.defs}${dust.defs}${shades}${cuts}
${linear(`${P}-ceu`, [0, 0], [0, 420], [[0, '#020718'], [0.35, '#08184e'], [0.6, '#163a8a'], [0.78, '#46559a'], [1, '#1a1a3e']])}
${radial(`${P}-sol`, SUN, 230, [[0, '#fff8e0'], [0.08, '#ffd27a', 0.95], [0.25, '#f08a3a', 0.55], [0.55, '#7a4a7a', 0.18], [1, '#7a4a7a', 0]])}
${radial(`${P}-raio`, SUN, 330, [[0, '#ffe0a0', 0.85], [0.42, '#ffcf90', 0.46], [0.86, '#ffc890', 0]])}
${relief(`${P}-pena`, { soft: 1.5, height: 2.4, from: 215, elevation: 52, light: '#f6f4ff', diffuse: 0.74, ambient: 0.42, spec: 0.06, shine: 10 })}
${relief(`${P}-pena-t`, { soft: 1.4, height: 2.2, from: 215, elevation: 50, light: '#eceeff', diffuse: 0.74, ambient: 0.42, spec: 0 })}
${relief(`${P}-casco`, { soft: 1.6, height: 6, from: 90, elevation: 40, light: '#ffd8a0', diffuse: 1.4, ambient: 0.34, spec: 0.4, shine: 16, specColor: '#ffe0b0' })}
${relief(`${P}-palpebra`, { soft: 0.6, height: 2.2, from: 90, elevation: 42, light: '#ffe0c0', diffuse: 1.3, ambient: 0.4, spec: 0.3, shine: 16, specColor: '#ffe8d0' })}
${relief(`${P}-orelha`, { soft: 1.5, height: 5, from: 110, elevation: 42, light: '#f0f2ff', diffuse: 1.2, ambient: 0.34, spec: 0 })}
<filter id="${P}-subpelo" filterUnits="userSpaceOnUse" x="-20" y="60" width="340" height="300" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".8"/></filter>
<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="-20" y="300" width="340" height="140" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".95"/></filter>
<filter id="${P}-raios" filterUnits="userSpaceOnUse" x="-40" y="0" width="380" height="380" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="2.6" result="r"/><feTurbulence type="fractalNoise" baseFrequency=".014 .02" numOctaves="4" seed="23"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 3 0 0 -.72" result="n"/><feComposite in="r" in2="n" operator="arithmetic" k1="1" k2="0" k3="0" k4="0"/></filter>
<filter id="${P}-tempestade" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .02" numOctaves="5" seed="61"/><feColorMatrix type="matrix" values="0 0 0 0 .2  0 0 0 0 .32  0 0 0 0 .66  0 0 0 2.6 -1.2"/></filter>
<linearGradient id="${P}-tempestade-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity=".7"/><stop offset=".8" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${P}-tempestade-m" maskUnits="userSpaceOnUse" x="0" y="20" width="300" height="320"><rect y="20" width="300" height="320" fill="url(#${P}-tempestade-g)"/></mask>`;

  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-sol)"/>` +
    `<g mask="url(#${P}-tempestade-m)" opacity=".55"><rect y="20" width="300" height="320" filter="url(#${P}-tempestade)"/></g>` +
    `<g mask="url(#${P}-calmo)"><g fill="url(#${P}-raio)" filter="url(#${P}-raios)">${rays}</g></g>` + zones.body;
  const meio =
    `<circle cx="${SUN[0]}" cy="${SUN[1] - 4}" r="36" fill="#ffd890" fill-opacity=".6" filter="url(#${P}-b6)"/>` +
    `<circle cx="${SUN[0]}" cy="${SUN[1] - 4}" r="17" fill="#fff6dc"/>` + seaFar + seaMid;
  const fundo = group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio);

  const sombra = `<g filter="url(#${P}-b6)"><ellipse cx="140" cy="250" rx="70" ry="26" transform="rotate(-15 140 250)" fill="#040a26" fill-opacity=".5"/></g>`;
  const corpo =
    wings[0]!.body +
    `<g clip-path="url(#${P}-longe-c)">${farCoat}</g>` + hoof(LEGS.foreFar, 0, true, -1) + hoof(LEGS.hindFar, 0, true, 1) +
    tress(63, tailLocks, hair, { strands: 5, width: 0.36, lit: -1 }) +
    el(move(EAR, earFar), `fill="#7c88b8" filter="url(#${P}-orelha)"`) +
    el(move(EAR, earNear), `fill="#dbe2f6" filter="url(#${P}-orelha)"`) + el(move(earIn, earNear), `fill="#54587e" fill-opacity=".85" filter="url(#${P}-b05)"`) +
    `<g clip-path="url(#${P}-corpo-c)">${coat}</g>` + hoof(LEGS.fore, 0, false, -1) + hoof(LEGS.hind, 0, false, 1) +
    contact + wings[1]!.body + scapular;
  const detalhe =
    tress(64, maneLocks, hair, { strands: 5, width: 0.36, lit: -1 }) +
    tress(65, foreLocks, hair, { strands: 5, width: 0.36 }) + eye + face;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, '');

  const primeiroPlano = seaNear + corner.body;
  let sparks = '';
  for (let i = 0; i < 40; i++) {
    const [x, y] = [between(r, 20, 280), between(r, 140, 330)];
    if (!inCalmZone(x, y) && body.edge(x, y) > 3) sparks += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 1))}" fill-opacity="${f(between(r, 0.3, 0.9))}"/>`;
  }
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="#ffe8b8">${sparks}</g></g>${dust.body}`;
  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const pegaso: CardSpec = {
  deck: 'celestial',
  file: '06-pegaso',
  key: '06',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'O pégaso branco salta de perfil para o alto, asas erguidas em V, na contraluz âmbar de um sol que nasce atrás do mar de nuvens sob um céu safira.',
  draw,
};
