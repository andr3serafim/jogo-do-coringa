/**
 * Celestial 9, a Baleia Celeste (faixa 4: recorte de prata, a moldura de prata). Uma jubarte nada pelo céu da noite, de lado e subindo
 * para a esquerda, a nadadeira comprida aberta para baixo. O dorso azul-marinho guarda estrelas por dentro e uma constelação; a garganta é
 * prata, com as pregas. Atrás dela passa a Via Láctea, com o núcleo aceso embaixo, no meio; a lua pequena fica à esquerda, e o mar escuro lá
 * embaixo devolve a luz. O corpo é um relevo de massas (`pelo.ts`) com a pele molhada de `molhado.ts`: a lua acende o dorso por cima, e o
 * núcleo da Via Láctea, a garganta e a nadadeira por baixo. Família de cor: azul-marinho e prata.
 */
import { between, blurs, f, group, motes, rng, sample, smooth, star8, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, f2, film, linear, off, radial, ramp, relief, ribbon, spine, type Knot } from '../egito/comum.ts';
import { bulk, hexOf, limb, linearOf, mass, within, type Mass, type Part, type Vec } from '../pelo.ts';
import { hide, leather, oval, warts, wetLight, type WetLamp } from '../molhado.ts';
import { fbm } from '../natureza.ts';

const P = 'c09';
const MOON: Pt = [52, 151];
const CORE: Pt = [160, 322];
const HORIZON = 362;

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const step = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = clamp(k);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};

/** As luzes: a lua, por cima e pela esquerda; o céu; o núcleo da Via Láctea, por baixo; e o fio frio que recorta o dorso até a cauda. */
const LAMPS: WetLamp[] = [
  { dir: [-0.46, -0.84, 0.26], color: [2.7, 3.2, 4], wrap: 0.02, tight: 1.8, gloss: 0.42, shine: 22, glint: [0.6, 0.76, 1.1], shadow: 0.6 },
  { dir: [-0.24, -0.5, 1], color: [0.22, 0.27, 0.38], wrap: 0.1, tight: 2.2, gloss: 0.05, shine: 20, shadow: 0 },
  { at: [150, 330, 34], color: [2.7, 2.6, 3.5], reach: 74, wrap: 0.16, tight: 1.1, gloss: 0.3, shine: 16, glint: [0.7, 0.7, 1], shadow: 0.55 },
  { dir: [0.34, -0.93, 0.06], color: [1.1, 1.35, 2.1], wrap: 0, tight: 2.6, gloss: 0.1, shine: 20, shadow: 0.2 },
];
const AMBIENT: Vec = [0.11, 0.14, 0.25];
/** Na nadadeira, que pende longe do corpo, a lua vem pela frente e o núcleo aquece a ponta. */
const FIN_LAMPS: WetLamp[] = [
  { dir: [-0.78, -0.3, 0.5], color: [1.12, 1.26, 1.56], wrap: 0.06, tight: 1.35, gloss: 0.34, shine: 24, glint: [0.7, 0.8, 1], shadow: 0.6 },
  { at: [176, 330, 60], color: [1.5, 1.16, 1.3], reach: 30, wrap: 0.1, tight: 1.2, gloss: 0.2, shine: 18, shadow: 0 },
  { dir: [0, 0, 1], color: [0.1, 0.12, 0.2], wrap: 0.2, shadow: 0 },
];
const FIN_AMBIENT: Vec = [0.17, 0.21, 0.36];
const TAIL_LAMPS: WetLamp[] = [
  { dir: [-0.6, -0.55, 0.5], color: [0.95, 1.12, 1.5], wrap: 0.1, tight: 1.4, gloss: 0.34, shine: 26, glint: [0.7, 0.8, 1], shadow: 0.5 },
  { at: [214, 292, 80], color: [0.9, 0.9, 1.5], reach: 60, wrap: 0.1, tight: 1.2, gloss: 0.2, shine: 18, shadow: 0 },
];

// ---------------------------------------------------------------------------------------------------------------------------------
// O corpo: pares de pontos, um no dorso e outro no ventre, do focinho ao pedúnculo

const PAIRS: readonly (readonly [Pt, Pt])[] = [
  [[31.5, 183], [32, 186.5]],
  [[38, 178.6], [37, 195]],
  [[50, 176], [47, 208]],
  [[66, 176.4], [60, 220]],
  [[82, 178.6], [76, 230.6]],
  [[100, 183], [94, 239.4]],
  [[120, 189.4], [114, 246.2]],
  [[142, 197], [137, 250]],
  [[164, 205], [161, 250]],
  [[186, 212], [185, 246.4]],
  [[208, 218.4], [209, 240]],
  [[228, 222], [230, 233]],
  [[246, 221.4], [248, 229.4]],
];
const COLS = 14;
const TOP = sample(PAIRS.map((p) => p[0]), COLS);
const LOW = sample(PAIRS.map((p) => p[1]), COLS);
const LAST = TOP.length - 1;
/** O dorso com a barbatana pequena e os nós do pedúnculo. */
const HUMP: Pt[] = [[176, 208.8], [184, 210], [190.4, 208], [195.4, 204.6], [199.4, 204.4], [199.4, 208], [201.6, 213], [207, 217], [212, 217.6], [216, 220], [221, 219.6], [225, 221.8], [230, 221.4], [235, 222.6], [246, 221.4]];
const BODY_PTS: Pt[] = [...TOP.filter((p) => p[0] < 172), ...sample(HUMP, 5), ...[...LOW].reverse()];
const BODY = `M${BODY_PTS.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}Z`;

/** Um ponto da pele: `u` do focinho à cauda, `v` do dorso (0) ao ventre (1). */
const skin = (u: number, v: number): Pt => {
  const i = clamp(u) * LAST;
  const a = Math.min(LAST - 1, Math.floor(i));
  const k = i - a;
  const mid = (l: readonly Pt[]): Pt => [l[a]![0] + (l[a + 1]![0] - l[a]![0]) * k, l[a]![1] + (l[a + 1]![1] - l[a]![1]) * k];
  const [t, b] = [mid(TOP), mid(LOW)];
  return [t[0] + (b[0] - t[0]) * v, t[1] + (b[1] - t[1]) * v];
};
/** O contrário: em que `u, v` está um ponto da carta. */
const place = (x: number, y: number): { u: number; v: number } => {
  let [best, d] = [0, 1e9];
  for (let i = 0; i <= LAST; i++) {
    const e = (x - (TOP[i]![0] + LOW[i]![0]) / 2) ** 2 + (y - (TOP[i]![1] + LOW[i]![1]) / 2) ** 2;
    if (e < d) [best, d] = [i, e];
  }
  const [a, b] = [TOP[best]!, LOW[best]!];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  return { u: best / LAST, v: ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1) };
};

/** A boca: do focinho, quase reta, e cai em arco antes do olho. */
const MOUTH: Pt[] = [[31.6, 185], [40, 187.6], [52, 193], [64, 199.4], [73, 205.6], [79, 212], [81.4, 218]];
const EYE: Pt = [87, 206.6];

/** Uma lâmina (a nadadeira, um lobo da cauda): massas achatadas ao longo de uma curva. */
const blade = (ks: readonly Knot[], w: (u: number) => number, z: (u: number) => number, flat: number): Part =>
  ks.map((k): Mass => ({ at: [k.p[0], k.p[1], z(k.u)], r: [Math.max(1, w(k.u)), Math.max(1, w(k.u)), Math.max(0.8, w(k.u) * flat)] }));

/** A nadadeira: nasce do ombro, dobra no cotovelo e abre para baixo; os nós ficam na beira da frente. */
const FIN = spine([[101, 214], [97, 230], [97, 250], [103, 272], [115, 294], [130, 311], [146, 323]], 90);
const finW = ramp([[0, 9], [0.12, 9.6], [0.3, 11], [0.55, 10], [0.78, 7.4], [0.93, 4.2], [0.975, 2.7], [1, 0.5]]);
const finZ = ramp([[0, 24], [0.15, 32], [1, 40]]);
const KNOBS = [0.22, 0.31, 0.4, 0.49, 0.575, 0.655, 0.73, 0.8, 0.865, 0.925];
const knob = (u: number): number => KNOBS.reduce((s, k, i) => s + (2.5 - i * 0.13) * Math.exp(-(((u - k) / 0.02) ** 2)), 0);
const notch = (u: number): number => 0.55 * Math.sin(u * 46) * step(0.35, 0.6, u);
// A normal da espinha aponta para a frente (a esquerda) enquanto ela desce.
const FIN_PTS: Pt[] = [...FIN.map((k) => off(k, finW(k.u) + knob(k.u))), ...[...FIN].reverse().map((k) => off(k, -finW(k.u) * 0.96 + notch(k.u)))];
const FIN_D = `M${FIN_PTS.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}Z`;

/** A cauda: o lobo de cá, para cima, e o de lá, para baixo, com o entalhe no meio da beira de trás. */
const FLUKE: Pt[] = [
  [236, 222.4], [245, 218.2], [250, 209], [255.6, 198.6], [262.4, 188.6], [270.4, 181], [279.6, 175.4],
  [279.4, 183.6], [276.6, 190.6], [276.4, 198], [273, 204], [272, 211], [267.6, 215.6], [264, 220.4], [260.4, 223.6],
  [265.6, 225.6], [271, 228], [274.2, 232.6], [276.6, 238], [278, 243.6], [280.4, 249], [284.2, 256.8],
  [275.6, 251.6], [267, 245.6], [258.6, 239], [250.6, 232.8], [244, 230.4], [236, 231.4],
];
const FLUKE_D = smooth(FLUKE, true, 0.9);
const LOBE_UP = spine([[246, 222], [254, 211], [264.5, 198], [279, 177]], 26);
const LOBE_LOW = spine([[246, 226], [258, 231.6], [270, 240], [282, 255]], 26);

const STARS: Pt[] = [[93, 193.4], [124, 199], [147, 213.4], [178, 218.6], [206, 227.6]];

function draw() {
  const r = rng(909);
  const zones = calm(P, '#01040e', 0.86);
  const grain = film(`${P}-grao`, 41, 0.1);
  const cloud = fbm(77, 4);
  const spots = fbm(31, 4);

  // ---- as massas: o tronco, o alto do focinho, a garganta cheia, o olho, a barbatana, a nadadeira e a cauda
  const trunk: Part = Array.from({ length: 80 }, (_, i): Mass => {
    const u = i / 79;
    const [a, b] = [skin(u, 0), skin(u, 1)];
    const R = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2;
    return { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], r: [R, R, R * 0.92] };
  });
  const bodyParts: Part[] = [trunk, mass([88, 206, 21], [9, 6.4, 7], 24), limb([[180, 214, 6, 6], [190, 212, 5, 5], [197, 208, 3, 3]])];
  const finPart = blade(FIN, finW, finZ, 0.85);
  const lead = limb(FIN.filter((_, i) => i % 9 === 4).map((k) => [...off(k, finW(k.u) * 0.72), finZ(k.u) + 2, Math.max(1.2, finW(k.u) * 0.36)] as const));
  const lumps = KNOBS.map((u): Part => {
    const k = FIN[Math.round(u * 89)]!;
    const [x, y] = off(k, finW(u) * 0.98);
    return mass([x, y, finZ(u) + 2], [2.6, 2.6, 3]);
  });
  const creases = [
    { line: MOUTH, width: 1.5, depth: 6 },
    // O lábio de baixo, cheio, e a prega que desce do canto da boca.
    { line: MOUTH.map(([x, y]): Pt => [x - 1.6, y + 4.6]), width: 2.2, depth: -2.6 },
    { line: [[79, 201], [87, 200.6], [95, 204.6]] as Pt[], width: 1.6, depth: 2.4 },
    { line: [[80, 212], [88, 213.6], [96, 210.6]] as Pt[], width: 1.6, depth: 2.2 },
  ];
  const whale = bulk(bodyParts, { join: 9, fold: 5, creases });
  const joined = bulk([...bodyParts, finPart, lead, ...lumps], { join: 9, fold: 5 });
  const tail = bulk(
    [
      trunk.slice(58),
      blade(LOBE_UP, ramp([[0, 6], [0.35, 10.4], [0.7, 8], [1, 1.4]]), () => 8, 0.36),
      blade(LOBE_LOW, ramp([[0, 6], [0.35, 7.6], [0.7, 6], [1, 1.2]]), () => 0, 0.36),
      limb([[240, 226, 2, 4.4], [250, 215, 7, 2.6], [261, 192, 9, 2], [278, 178, 8, 1]]),
      limb([[240, 226, 2, 4.4], [252, 233, 3, 2.2], [265, 243, 3, 1.7], [282, 255.4, 2, 0.8]]),
      limb([[232, 227.6, 2, 5.4], [246, 225, 5, 4.4], [259, 223, 4, 2]]),
    ],
    { join: 5, fold: 4 },
  );
  const bodyLight = wetLight(whale, LAMPS, AMBIENT, joined);
  const finLight = wetLight(joined, FIN_LAMPS, FIN_AMBIENT);
  const tailLight = wetLight(tail, TAIL_LAMPS, FIN_AMBIENT);

  // ---- a cor: o dorso azul com névoa de estrelas por dentro, a prata da garganta com a borda manchada
  const navy = linearOf('#1f3872');
  const deep = linearOf('#0c183e');
  const violet = linearOf('#40479c');
  const silver = linearOf('#dbe4fb');
  const groove = linearOf('#4a5c98');
  const pale = linearOf('#9fb0e0');
  const back = (x: number, y: number): Vec => {
    const n = cloud(x / 34, y / 20) + spots(x / 6, y / 4) * 0.22;
    const rear = step(120, 190, x);
    return blend(blend(navy, deep, 0.4 + rear * 0.34 - n * 0.8), violet, step(0.05, 0.45, n) * 0.5 * (1 - rear * 0.85));
  };
  // Onde começam as pregas, de cima para baixo na altura do corpo.
  const PLEAT_TOP: Pt[] = [[34, 190], [48, 199.6], [61, 206.6], [72, 213.4], [80, 221], [92, 227], [112, 233], [136, 238.6], [160, 242]];
  const pleatV = ((): ((u: number) => number) => {
    const pts = sample(PLEAT_TOP, 8).map(([x, y]) => place(x, y));
    return ramp(pts.filter((p, i) => i === 0 || p.u > pts[i - 1]!.u + 0.002).map((p) => [p.u, clamp(p.v, 0.3, 0.97)] as const));
  })();
  const PLEAT_END = 0.67;
  const bodyTint = (x: number, y: number): Vec => {
    const { u, v } = place(x, y);
    const rag = spots(x / 7, y / 5) * 0.1;
    const front = blend(back(x, y), groove, step(-0.05, 0.05, v - pleatV(u) + rag * 0.5));
    const rear = blend(back(x, y), pale, step(-0.06, 0.14, v - 0.86 - (u - PLEAT_END) * 0.4 + rag * 0.6) * 0.8 * (1 - step(0.86, 0.97, u)));
    return blend(front, rear, step(PLEAT_END - 0.12, PLEAT_END + 0.04, u));
  };
  const finTint = (x: number, y: number): Vec => {
    let [best, d] = [FIN[0]!, 1e9];
    for (const k of FIN) {
      const e = (k.p[0] - x) ** 2 + (k.p[1] - y) ** 2;
      if (e < d) [best, d] = [k, e];
    }
    const side = ((x - best.p[0]) * best.n[0] + (y - best.p[1]) * best.n[1]) / finW(best.u);
    const s = spots(x / 7 + 9, y / 8);
    const white = blend(silver, groove, step(0.1, 0.2, s - side * 0.16 - best.u * 0.1) * 0.62);
    return blend(back(x, y), white, step(0.13, 0.27, best.u + side * 0.05 + s * 0.16));
  };
  const tailTint = (x: number, y: number): Vec => {
    const up = y < 224;
    const lobe = up ? LOBE_UP : LOBE_LOW;
    let [best, d] = [lobe[0]!, 1e9];
    for (const k of lobe) {
      const e = (k.p[0] - x) ** 2 + (k.p[1] - y) ** 2;
      if (e < d) [best, d] = [k, e];
    }
    const s = spots(x / 6 + 30, y / 6);
    const heart = 1 - Math.hypot((best.u - 0.5) / 0.4, Math.sqrt(d) / 7.4);
    return blend(back(x, y), silver, step(-0.02, 0.42, heart + s * 0.6) * 0.92 * step(248, 256, x));
  };

  // ---- a pele
  const pad = (pts: readonly Pt[]) => (x: number, y: number): boolean => [[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]].some(([a, b]) => within(pts, x + a!, y + b!));
  const flukeRing = sample([...FLUKE, FLUKE[0]!], 4);
  const tailSkin = hide({ outline: FLUKE_D, clip: `${P}-cauda-c`, where: pad(flukeRing), box: [232, 176, 288, 270], step: 1.9, light: tailLight, tint: tailTint, haze: `${P}-junta-1`, grain: `${P}-couro`, fine: 7 });
  const bodySkin = hide({ outline: BODY, clip: `${P}-corpo-c`, where: pad(BODY_PTS), box: [28, 172, 252, 254], step: 2.1, light: bodyLight, tint: bodyTint, haze: `${P}-junta`, grain: `${P}-couro`, fine: 6 });
  const finSkin = hide({ outline: FIN_D, clip: `${P}-nadadeira-c`, where: pad(FIN_PTS), box: [82, 204, 152, 330], step: 1.9, light: finLight, tint: finTint, haze: `${P}-junta-1`, grain: `${P}-couro-n`, fine: 8 });

  // ---- as pregas: cada crista é uma faixa com a cor da luz que chega a ela, que segue a volta do corpo
  const N = 13;
  let pleatDefs = '';
  let pleats = '';
  const theta = (v: number): number => Math.acos(1 - 2 * clamp(v, 0, 1));
  for (let j = 0; j < N; j++) {
    const from = 0.035 + ((j * 7) % 5) * 0.006;
    const to = PLEAT_END - 0.16 + 0.17 * Math.sin((Math.PI * (j + 1.5)) / (N + 2)) + between(r, -0.02, 0.02) - (j < 3 ? 0.1 - j * 0.03 : 0);
    const [a, b]: [Pt[], Pt[]] = [[], []];
    const stops: string[] = [];
    const M = 30;
    const [g0, g1] = [skin(from, 0.8), skin(to, 0.8)];
    const gl = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]);
    const dir: Pt = [(g1[0] - g0[0]) / gl, (g1[1] - g0[1]) / gl];
    for (let i = 0; i <= M; i++) {
      const u = from + ((to - from) * i) / M;
      const t0 = theta(pleatV(u));
      const span = (Math.PI - t0) / N;
      const taper = Math.min(1, i / 3, (M - i) / 7) ** 0.7;
      const mid = t0 + span * (j + 0.5);
      const wide = span * 0.4 * taper;
      const v = (th: number): number => (1 - Math.cos(th)) / 2;
      a.push(skin(u, v(mid - wide)));
      b.push(skin(u, v(mid + wide)));
      if (i % 5 === 0) {
        const [x, y] = skin(u, v(mid));
        const l = bodyLight(x, y);
        const s = 1 - step(0.1, 0.4, spots(x / 8, y / 4 + 3)) * 0.35;
        const c = hexOf([0, 1, 2].map((n) => silver[n]! * l.diffuse[n]! * 1.15 * s + l.spec[n]! * 0.6) as unknown as Vec);
        stops.push(`<stop offset="${f2(clamp(((x - g0[0]) * dir[0] + (y - g0[1]) * dir[1]) / gl))}" stop-color="${c}"/>`);
      }
    }
    pleatDefs += `<linearGradient id="${P}-prega-${j}" gradientUnits="userSpaceOnUse" x1="${f(g0[0])}" y1="${f(g0[1])}" x2="${f(g1[0])}" y2="${f(g1[1])}">${stops.join('')}</linearGradient>`;
    pleats += `<path d="M${[...a, ...b.reverse()].map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}Z" fill="url(#${P}-prega-${j})"/>`;
  }

  // ---- os tubérculos do focinho, do lábio e do queixo, e as cracas
  const domes = (list: readonly (readonly [number, number, number])[], light: ReturnType<typeof wetLight>, tint: (x: number, y: number) => Vec): string =>
    list
      .map(([x, y, s]) => {
        const l = light(x, y);
        const c = (k: number, g: number): string => hexOf([0, 1, 2].map((n) => tint(x, y)[n]! * (l.diffuse[n]! + 0.1) * k + l.spec[n]! * g) as unknown as Vec);
        return (
          `<path d="${oval(x + s * 0.3, y + s * 0.42, [1, 0.3], s * 1.12, s)}" fill="#040a20" fill-opacity=".6"/><path d="${oval(x, y, [1, 0.3], s, s * 0.88)}" fill="${c(1.25, 0.2)}"/>` +
          `<path d="${oval(x - s * 0.2, y - s * 0.26, [1, -0.6], s * 0.62, s * 0.5)}" fill="${c(2, 0.8)}"/><path d="${oval(x - s * 0.36, y - s * 0.42, [1, -0.7], s * 0.24, s * 0.15)}" fill="#f0f5ff" fill-opacity=".9"/>`
        );
      })
      .join('');
  const bumps: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) bumps.push([40 + i * 5.2 + between(r, -0.7, 0.7), 181.4 + i * 0.1 + Math.sin(i * 1.9) * 0.7, 1.5 - Math.abs(i - 3.5) * 0.1]);
  for (let i = 0; i < 8; i++) {
    const [x, y] = [41 + i * 4.8, 184.6 + i * 1.75];
    bumps.push([x + between(r, -0.8, 0.8), y + between(r, -0.7, 0.7), 1.25 - i * 0.05]);
  }
  for (let i = 0; i < 6; i++) bumps.push([36.4 + i * 5.4 + between(r, -0.6, 0.6), 190.4 + i * 2.55, 1.2 - i * 0.07]);
  const barnacle = (x: number, y: number, s: number): string =>
    `<path d="${oval(x + s * 0.3, y + s * 0.36, [1, 0], s * 1.1, s)}" fill="#0a1434" fill-opacity=".5"/><path d="${oval(x, y, [1, 0], s, s * 0.84)}" fill="#8d9cc8"/><path d="${oval(x - s * 0.22, y - s * 0.24, [1, 0], s * 0.6, s * 0.42)}" fill="#d6e0fa"/>`;
  let shells = '';
  for (const [cx, cy, n, spread] of [[39.6, 194.4, 9, 2], [68, 209.6, 6, 1.8]] as const) {
    for (let i = 0; i < n; i++) shells += barnacle(cx + between(r, -spread, spread), cy + between(r, -spread, spread) * 0.8, between(r, 0.35, 0.85));
  }

  // ---- o fundo: a noite, a Via Láctea em diagonal com a fenda escura, a lua, o mar
  const axis: Pt = [Math.cos((-61 * Math.PI) / 180), Math.sin((-61 * Math.PI) / 180)];
  const gauss = (): number => (r() + r() + r() + r() - 2) / 2;
  const dust = ['', '', ''];
  for (let i = 0; i < 1100; i++) {
    const t = between(r, -46, 215);
    const w = gauss() * gauss() * 2.2 * (70 - t * 0.1) + gauss() * 12;
    const [x, y] = [CORE[0] + axis[0] * t - axis[1] * w, CORE[1] + axis[1] * t + axis[0] * w];
    if (x < 3 || x > 297 || y < 60 || y > HORIZON - 3 || (x > 206 && y < 120) || (x > 180 && y > 290)) continue;
    dust[i % 3] += `M${f(x)} ${f(y)}h0`;
  }
  let stars = '';
  let flares = '';
  for (let i = 0; i < 120; i++) {
    const [x, y] = [between(r, 3, 297), between(r, 4, HORIZON - 6)];
    const quiet = (x < 130 && y < 120) || (x > 200 && y < 118) || (x > 186 && y > 296);
    if (Math.hypot(x - MOON[0], y - MOON[1]) < 20) continue;
    if (!quiet && i % 17 === 0) flares += `<path d="${star8(x, y, between(r, 2.4, 3.8), 0.5, 4)}"/>`;
    else stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f2(between(r, 0.22, quiet ? 0.5 : 0.85))}" fill-opacity="${f2(between(r, 0.3, quiet ? 0.6 : 0.95))}"/>`;
  }
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<g transform="translate(${CORE[0]} ${CORE[1]}) rotate(-61)"><ellipse cx="78" rx="170" ry="46" fill="#5a68d8" fill-opacity=".5" filter="url(#${P}-largo)"/><ellipse cx="60" rx="130" ry="18" fill="#a9b2ff" fill-opacity=".42" filter="url(#${P}-largo)"/></g>` +
    `<g mask="url(#${P}-via-m)"><g transform="translate(${CORE[0]} ${CORE[1]}) rotate(-61)">${['nevoa', 'fio', 'fenda'].map((n) => `<rect x="-70" y="-64" width="320" height="128" filter="url(#${P}-${n})"/>`).join('')}</g></g>` +
        `<g fill="none" stroke-linecap="round"><path d="${dust[0]}" stroke="#ffffff" stroke-width=".55" stroke-opacity=".9"/><path d="${dust[1]}" stroke="#cdd6ff" stroke-width=".8" stroke-opacity=".7"/><path d="${dust[2]}" stroke="#ffe9d8" stroke-width=".45" stroke-opacity=".85"/></g>` +
    `<g fill="#f0f4ff">${stars}</g><g fill="#ffffff">${flares}</g>`;
  // O brilho partido no mar: escamas de luz que crescem e se afastam para perto de quem olha.
  const glitter = (cx: number, seed: number, n: number, spread: number): string => {
    const q = rng(seed);
    let d = '';
    for (let i = 0; i < n; i++) {
      const k = q() ** 1.5;
      const y = HORIZON + 1.4 + k * 56;
      const x = cx + (q() + q() - 1) * spread * (0.5 + k * 1.1);
      const w = (1.6 + k * 9) * between(q, 0.5, 1.2);
      if (x + w > 178 && q() < 0.8) continue;
      const h = 0.22 + k * 0.75;
      d += `M${f(x - w)} ${f(y)}Q${f(x - w * 0.3)} ${f2(y - h)} ${f(x + w)} ${f2(y - h * 0.2)}Q${f(x + w * 0.3)} ${f2(y + h)} ${f(x - w)} ${f(y)}Z`;
    }
    return d;
  };
  const [mx, my] = MOON;
  const meio =
    `<circle cx="${mx}" cy="${my}" r="46" fill="url(#${P}-halo)"/><circle cx="${mx}" cy="${my}" r="13" fill="url(#${P}-lua)"/><circle cx="${mx}" cy="${my}" r="13" filter="url(#${P}-mares)" opacity=".8"/>` +
    `<path d="M${mx - 13} ${my}a13 13 0 0 1 26 0a14.4 14.4 0 0 0 -26 0Z" fill="#fff" fill-opacity=".5"/>` +
    `<rect y="${HORIZON - 30}" width="300" height="32" fill="url(#${P}-bruma)"/>` +
    `<rect y="${HORIZON}" width="300" height="${420 - HORIZON}" fill="url(#${P}-mar)"/><rect y="${HORIZON}" width="300" height="${420 - HORIZON}" filter="url(#${P}-ondas)" style="mix-blend-mode:screen" opacity=".75"/>` +
    `<ellipse cx="${CORE[0] - 20}" cy="${HORIZON + 5}" rx="50" ry="8" fill="#b9c0ff" fill-opacity=".34" filter="url(#${P}-b3)"/>` +
    el(glitter(CORE[0] - 20, 71, 110, 50), 'fill="#e4e8ff" fill-opacity=".78"') +
    el(glitter(mx, 72, 84, 20), 'fill="#e6eeff" fill-opacity=".82"') +
    `<path d="M0 ${HORIZON}H300" stroke="#a9b8f0" stroke-opacity=".4" stroke-width=".5"/>`;
  const fundo = group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, zones.body + `<rect width="300" height="${HORIZON}" fill="url(#${P}-nucleo)" style="mix-blend-mode:screen"/>` + meio + `<rect width="300" height="420" fill="url(#${P}-calmo-c)" opacity=".55"/>`);

  // ---- a baleia
  const [ex, ey] = EYE;
  const sombra = `<g filter="url(#${P}-b6)"><path d="${BODY}${FIN_D}" fill="#01030c" fill-opacity=".5" transform="translate(5 9)"/><path d="${BODY}${FLUKE_D}" fill="#030a26" fill-opacity=".62" stroke="#030a26" stroke-opacity=".62" stroke-width="9"/></g>`;
  const farW = ramp([[0, 6], [0.18, 7.4], [0.45, 7.6], [0.75, 5.4], [0.94, 2.8], [1, 0.5]]);
  const farKs = spine([[89, 230], [79, 243], [71, 257], [66, 272], [66, 288]], 50);
  const farKnob = (u: number): number => [0.2, 0.33, 0.46, 0.58, 0.69, 0.79, 0.88].reduce((s, k, i) => s + (1.8 - i * 0.14) * Math.exp(-(((u - k) / 0.03) ** 2)), 0);
  const farPts: Pt[] = [...farKs.map((k) => off(k, farW(k.u) + farKnob(k.u))), ...[...farKs].reverse().map((k) => off(k, -farW(k.u)))];
  const farBulk = bulk([blade(farKs, farW, () => 0, 0.8)], { fold: 4 });
  const farShade = wetLight(farBulk, FIN_LAMPS, FIN_AMBIENT, bulk([trunk, blade(farKs, farW, () => -30, 0.8)], { join: 2 }));
  const farTint = (x: number, y: number): Vec => {
    const s = spots(x / 7 + 50, y / 8);
    const c = blend(blend(silver, groove, step(0.05, 0.2, s) * 0.6), deep, 0.52 - 0.3 * step(248, 284, y));
    const k = 0.5 + 0.5 * step(238, 276, y);
    return [c[0] * 0.34 * k, c[1] * 0.39 * k, c[2] * 0.56 * k];
  };
  const farFin =
    hide({ outline: `M${farPts.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}Z`, clip: `${P}-longe-c`, where: pad(farPts), box: [54, 222, 100, 294], step: 1.9, light: farShade, tint: farTint, haze: `${P}-junta-2`, grain: `${P}-couro-n`, fine: 7 }) +
    `<g clip-path="url(#${P}-longe-c)">${el(`M${farKs.filter((k) => k.u > 0.1).map((k) => off(k, farW(k.u) + farKnob(k.u))).map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}`, `fill="none" stroke="#a9bdf8" stroke-width="1.2" stroke-opacity=".6" filter="url(#${P}-b05)"`)}</g>`;
  const corpo = farFin + bodySkin + `<g mask="url(#${P}-emenda)">${tailSkin}</g>`;

  let inner = '';
  const q = rng(4242);
  for (let i = 0; i < 120; i++) {
    const [u, v] = [between(q, 0.12, 0.98), between(q, 0.06, 0.78)];
    if (u < PLEAT_END && v > pleatV(u) - 0.08) continue;
    const [x, y] = skin(u, v);
    if (Math.hypot(x - ex, y - ey) < 11) continue;
    inner += `<circle cx="${f(x)}" cy="${f(y)}" r="${f2(between(q, 0.2, 0.72))}" fill-opacity="${f2(between(q, 0.35, 0.95))}"/>`;
  }
  // Riscos finos na pele, ao longo do corpo, como em toda jubarte velha.
  let scratch = '';
  for (let i = 0; i < 34; i++) {
    const [u, v] = [between(q, 0.16, 0.9), between(q, 0.12, 0.62)];
    const [a, m, b] = [skin(u, v), skin(u + between(q, 0.015, 0.04), v + between(q, -0.05, 0.05)), skin(u + between(q, 0.04, 0.08), v + between(q, -0.08, 0.08))];
    if (Math.hypot(a[0] - ex, a[1] - ey) < 12) continue;
    scratch += `M${f(a[0])} ${f(a[1])}Q${f(m[0])} ${f(m[1])} ${f(b[0])} ${f(b[1])}`;
  }
  // A água que ainda escorre: lâminas compridas de brilho no alto do flanco.
  let sheen = '';
  for (const [u0, u1, v, w] of [[0.1, 0.27, 0.13, 0.5], [0.3, 0.52, 0.14, 0.7], [0.36, 0.6, 0.2, 0.4], [0.55, 0.72, 0.17, 0.5], [0.78, 0.93, 0.24, 0.45]] as const) {
    sheen += ribbon(spine([0, 0.33, 0.66, 1].map((t) => skin(u0 + (u1 - u0) * t, v + Math.sin(t * 5 + u0 * 20) * 0.02)), 14), (t) => w * Math.sin(Math.PI * clamp(t, 0.02, 0.98)));
  }
  const scars = el(scratch, 'fill="none" stroke="#a9bdf2" stroke-width=".35" stroke-opacity=".34" stroke-linecap="round"') + el(sheen, `fill="#dbe7ff" fill-opacity=".55" filter="url(#${P}-b05)"`);
  const line = STARS.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
  const mouth = spine(MOUTH, 24);
  const olho =
    `<path d="M${ex - 6.6} ${ey + 0.6}Q${ex - 1} ${ey - 5.6} ${ex + 6.8} ${ey + 0.8}Q${ex + 1} ${ey + 5} ${ex - 6.6} ${ey + 0.6}Z" fill="#0a1436" fill-opacity=".75" filter="url(#${P}-b05)"/>` +
    `<path d="M${ex - 4} ${ey + 0.5}Q${ex - 0.6} ${ey - 3.4} ${ex + 4.2} ${ey + 0.6}Q${ex + 0.4} ${ey + 3.4} ${ex - 4} ${ey + 0.5}Z" fill="#02040c"/>` +
    `<circle cx="${ex}" cy="${ey + 0.1}" r="1.95" fill="url(#${P}-iris)"/><circle cx="${ex}" cy="${ey + 0.1}" r="1" fill="#010208"/>` +
    `<circle cx="${ex - 0.9}" cy="${ey - 0.8}" r=".72" fill="#ffffff"/><circle cx="${ex + 0.9}" cy="${ey + 1}" r=".32" fill="#cfe0ff" fill-opacity=".9"/>` +
    `<path d="M${ex - 5.4} ${ey - 0.2}Q${ex - 0.6} ${ey - 5.2} ${ex + 5.6} ${ey}" fill="none" stroke="#8aa6e8" stroke-width=".6" stroke-linecap="round" stroke-opacity=".95"/>` +
    `<path d="M${ex - 4.6} ${ey + 2}Q${ex} ${ey + 5} ${ex + 5.2} ${ey + 1.8}" fill="none" stroke="#7f9ce4" stroke-width=".55" stroke-linecap="round" stroke-opacity=".9"/>` +
    `<path d="M${ex - 6} ${ey - 3}Q${ex - 0.4} ${ey - 8} ${ex + 7} ${ey - 2.6}M${ex + 7.4} ${ey + 1.4}q3 .6 5 2.6M${ex + 7} ${ey + 3}q2.4 1.2 3.6 3" fill="none" stroke="#0a1436" stroke-width=".6" stroke-linecap="round" stroke-opacity=".7"/>`;
  const detalhe =
    `<g clip-path="url(#${P}-corpo-c)"><g filter="url(#${P}-crista)">${pleats}</g>` +
    el(ribbon(mouth, ramp([[0, 0.5], [0.3, 0.9], [0.8, 1.15], [1, 0.2]])), 'fill="#030818" fill-opacity=".92"') +
    el(ribbon(mouth.map((k) => ({ ...k, p: off(k, 1.7) })), ramp([[0, 0.2], [0.4, 0.5], [1, 0.1]])), `fill="#a9c0f8" fill-opacity=".6" filter="url(#${P}-b05)"`) +
    `<g fill="#eef3ff">${inner}</g>${scars}${el(smooth(LOW.filter((_, i) => i % 6 === 0 && i > 20), false), `fill="none" stroke="url(#${P}-ventre-fio)" stroke-width="2.8" filter="url(#${P}-b05)"`)}</g>` +
    warts({ seed: 93, box: [32, 174, 150, 214], gap: 5.4, size: [0.25, 0.5], where: (x, y) => within(BODY_PTS, x, y) && whale.edge(x, y) < -2 && place(x, y).v < 0.5 && Math.hypot(x - ex, y - ey) > 9, light: bodyLight, tint: back }) +
    domes(bumps, bodyLight, back) +
    olho;
  const spokes = [...Array(15)].map((_, i) => {
    const t = i / 14;
    const upper = i < 8;
    const tip: Pt = upper ? [264 + t * 30, 217 - t * 66] : [262 + (t - 0.5) * 38, 226 + (t - 0.5) * 44];
    const root: Pt = upper ? [251 + t * 17, 217 - t * 40] : [251 + (t - 0.5) * 24, 229 + (t - 0.5) * 24];
    return `M${f(root[0])} ${f(root[1])}Q${f((root[0] + tip[0]) / 2 + 1)} ${f((root[1] + tip[1]) / 2 + 1.4)} ${f(tip[0])} ${f(tip[1])}`;
  });
  const luz =
    `<g clip-path="url(#${P}-corpo-c)">${el(ribbon(spine(TOP.filter((p, i) => i % 6 === 0 && p[0] < 186), 40), ramp([[0, 0.6], [0.12, 1.9], [0.35, 1.8], [0.7, 1.3], [1, 1]])), `fill="url(#${P}-lua-fio)" filter="url(#${P}-b05)"`)}${el(smooth(sample(HUMP, 4), false), `fill="none" stroke="url(#${P}-dorso-fio)" stroke-width="2" filter="url(#${P}-b05)"`)}</g>` +
    `<g clip-path="url(#${P}-cauda-c)">${el(spokes.join(''), 'fill="none" stroke="#1c2c68" stroke-width=".4" stroke-opacity=".28" stroke-linecap="round"')}${el(smooth(FLUKE.slice(0, 7), false, 0.9), `fill="none" stroke="#eef3ff" stroke-width="1.8" stroke-opacity=".9" filter="url(#${P}-b05)"`)}${el(smooth(FLUKE.slice(20), false, 0.9), `fill="none" stroke="#cdd9ff" stroke-width="1.2" stroke-opacity=".7" filter="url(#${P}-b05)"`)}</g>` +
    // A constelação, por cima de tudo no dorso.
    `<path d="${line}" fill="none" stroke="#dfe8ff" stroke-opacity=".28" stroke-width="2" filter="url(#${P}-b1)"/><path d="${line}" fill="none" stroke="#dfe8ff" stroke-opacity=".75" stroke-width=".55"/>` +
    `<g fill="#bcd0ff" fill-opacity=".75" filter="url(#${P}-b1)">${STARS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`).join('')}</g><g fill="#fff">${STARS.map(([x, y], i) => `<path d="${star8(x, y, i === 2 ? 4.6 : 3.8, 0.75, 4)}"/>`).join('')}</g>`;
  // Os ossos dos dedos, por baixo da pele da nadadeira.
  const rays = (shift: number): string =>
    [[0.42, 0.2, 0.82], [0.12, 0.17, 0.94], [-0.2, 0.2, 0.9], [-0.52, 0.27, 0.74]]
      .map(([s, a, b]) => ribbon(FIN.filter((k) => k.u >= a! && k.u <= b!).filter((_, i) => i % 3 === 0).map((k) => ({ ...k, p: off(k, finW(k.u) * (s! + shift)) })), (u) => 0.34 * Math.sin((Math.PI * clamp((u - a!) / (b! - a!), 0.02, 0.98)))))
      .join('');
  const nadadeira =
    `<path d="${FIN_D}" fill="#02061a" fill-opacity=".6" transform="translate(5 4)" clip-path="url(#${P}-corpo-c)" filter="url(#${P}-b2)"/>` +
    `<g mask="url(#${P}-ombro)">${finSkin}<g clip-path="url(#${P}-nadadeira-c)">${el(rays(0), 'fill="#1a2a66" fill-opacity=".2"')}${el(rays(0.09), 'fill="#ffffff" fill-opacity=".24"')}${el(`M${FIN.map((k) => off(k, finW(k.u) + knob(k.u))).filter((_, i) => i > 12).map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}`, `fill="none" stroke="#f4f8ff" stroke-width="1.5" stroke-opacity=".85" filter="url(#${P}-b05)"`)}</g></g>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe + nadadeira + shells) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: o rastro de estrelas da cauda e as gotas de luz que caem da nadadeira
  const primeiroPlano =
    `<g fill="#e6eeff" filter="url(#${P}-b05)">${motes(9091, 22, 272, 232, 18, 44, 0.3, 1.1)}</g>` +
    `<g fill="#fff">${motes(9092, 16, 151, 334, 9, 12, 0.35, 1.1)}</g><path d="${star8(149, 329, 3.4, 0.6, 4)}" fill="#fff"/>`;
  const efeitos = `<g fill="#dfe8ff">${motes(9093, 34, 140, 250, 140, 110, 0.25, 0.8)}</g>${grain.body}`;

  const defs = `
${blurs(P)}
${zones.defs}${grain.defs}${pleatDefs}
${linear(`${P}-ceu`, [0, 0], [0, 420], [[0, '#01040e'], [0.28, '#040d28'], [0.55, '#0a1c4c'], [0.78, '#14307a'], [0.87, '#1a3a86'], [1, '#040a1c']])}
${radial(`${P}-nucleo`, [CORE[0] - 14, CORE[1]], 82, [[0, '#fff2ea', 0.95], [0.14, '#ffdcdc', 0.74], [0.36, '#b9a0f0', 0.46], [0.66, '#5a68d8', 0.16], [1, '#5a68d8', 0]])}
${radial(`${P}-halo`, MOON, 46, [[0, '#dfe9ff', 0.75], [0.3, '#bcd0ff', 0.5], [0.55, '#8aa6f0', 0.2], [1, '#8aa6f0', 0]])}
${radial(`${P}-lua`, [MOON[0] - 3, MOON[1] - 4], 18, [[0, '#ffffff'], [0.6, '#eef3ff'], [1, '#b9c8ee']])}
${linear(`${P}-mar`, [0, HORIZON], [0, 420], [[0, '#1c3a80'], [0.25, '#0c1f50'], [1, '#02060f']])}
${linear(`${P}-bruma`, [0, HORIZON - 30], [0, HORIZON + 2], [[0, '#5a78dc', 0], [1, '#6f8cec', 0.34]])}
${linear(`${P}-lua-fio`, [30, 180], [190, 212], [[0, '#ffffff', 1], [0.4, '#eef4ff', 0.95], [1, '#d2deff', 0.85]])}
${linear(`${P}-ventre-fio`, [60, 220], [246, 230], [[0, '#dfe6ff', 0], [0.25, '#ffffff', 0.95], [0.78, '#efeaff', 0.95], [0.93, '#cfd2ff', 0.8], [1, '#cfd2ff', 0]])}
${linear(`${P}-dorso-fio`, [176, 0], [244, 0], [[0, '#dbe6ff', 0.9], [0.84, '#dbe6ff', 0.85], [1, '#dbe6ff', 0]])}
${radial(`${P}-iris`, [EYE[0], EYE[1] + 0.8], 2.2, [[0, '#7c6e74'], [0.6, '#463c50'], [1, '#12101c']])}
<linearGradient id="${P}-ombro-g" gradientUnits="userSpaceOnUse" x1="102" y1="211" x2="99" y2="229"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>
<linearGradient id="${P}-emenda-g" gradientUnits="userSpaceOnUse" x1="237" y1="0" x2="246" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="${P}-emenda" maskUnits="userSpaceOnUse" x="230" y="170" width="62" height="104"><rect x="230" y="170" width="62" height="104" fill="url(#${P}-emenda-g)"/></mask>
<mask id="${P}-ombro" maskUnits="userSpaceOnUse" x="70" y="200" width="100" height="140"><rect x="70" y="200" width="100" height="140" fill="url(#${P}-ombro-g)"/></mask>
<filter id="${P}-largo" x="-60%" y="-120%" width="220%" height="340%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="20"/></filter>
<linearGradient id="${P}-via" gradientUnits="userSpaceOnUse" x1="0" y1="-62" x2="0" y2="62"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".32" stop-color="#fff" stop-opacity=".7"/><stop offset=".5" stop-color="#fff"/><stop offset=".68" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-via-l" gradientUnits="userSpaceOnUse" x1="-60" y1="0" x2="230" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000"/></linearGradient>
<mask id="${P}-via-m" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><g transform="translate(${CORE[0]} ${CORE[1]}) rotate(-61)"><rect x="-120" y="-62" width="420" height="124" fill="url(#${P}-via)"/><rect x="-120" y="-64" width="420" height="128" fill="url(#${P}-via-l)"/></g></mask>
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".014 .022" numOctaves="6" seed="19"/><feColorMatrix type="matrix" values="0 0 0 0 .5  0 0 0 0 .54  0 0 0 0 1  0 2.8 0 0 -1.05"/></filter>
<filter id="${P}-fio" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".034 .05" numOctaves="6" seed="99"/><feColorMatrix type="matrix" values="0 0 0 0 .82  0 0 0 0 .82  0 0 0 0 1  0 0 2.6 0 -1.3"/></filter>
<filter id="${P}-fenda" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".02 .034" numOctaves="6" seed="57"/><feColorMatrix type="matrix" values="0 0 0 0 .03  0 0 0 0 .06  0 0 0 0 .2  3.8 0 0 0 -1.95"/></filter>
<filter id="${P}-mares" filterUnits="userSpaceOnUse" x="38" y="137" width="28" height="28" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="8"/><feColorMatrix type="matrix" values="0 0 0 0 .5  0 0 0 0 .58  0 0 0 0 .78  2.6 0 0 0 -1.15"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-ondas" filterUnits="userSpaceOnUse" x="0" y="${HORIZON}" width="300" height="${420 - HORIZON}" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".018 .2" numOctaves="3" seed="5" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 -.3" result="h"/><feSpecularLighting in="h" surfaceScale="4" specularConstant=".9" specularExponent="16" lighting-color="#7f98f0"><fePointLight x="${CORE[0] - 14}" y="${HORIZON - 16}" z="46"/></feSpecularLighting></filter>
<filter id="${P}-junta" filterUnits="userSpaceOnUse" x="20" y="160" width="240" height="104" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.05"/></filter>
<filter id="${P}-junta-2" filterUnits="userSpaceOnUse" x="44" y="212" width="66" height="92" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".95"/></filter>
<filter id="${P}-junta-1" filterUnits="userSpaceOnUse" x="70" y="165" width="225" height="175" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".95"/></filter>
${leather(`${P}-couro`, { from: 235, seed: 12, freq: '.12 .34', soft: 0.7, bump: 0.2, spark: 0.06 })}
${leather(`${P}-couro-n`, { from: 215, seed: 14, freq: '.2 .14', soft: 0.7, bump: 0.18, spark: 0.04 })}
${relief(`${P}-crista`, { soft: 0.55, height: 1.3, from: 250, elevation: 46, light: '#ffffff', diffuse: 1.25, ambient: 0.16, spec: 0.22, shine: 14 })}`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const baleia: CardSpec = {
  deck: 'celestial',
  file: '09-baleia-celeste',
  key: '09',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'Uma jubarte nadando pelo céu da noite, dorso de estrelas e barriga de prata, diante da Via Láctea, com a lua à esquerda e o mar embaixo.',
  draw,
};
