/**
 * Bestiário 4, o Lobo cinzento (faixa 2: recorte forte). Corpo inteiro, sentado numa rocha nevada, de perfil para a esquerda, uivando
 * para a lua cheia que fica à meia altura: a cabeça jogada para trás, a boca aberta com os caninos e a língua, a garganta esticada. O corpo é um
 * relevo de massas (`pelo.ts`): dorso escuro, garganta e peito claros, a gola mais cheia. O luar vem da esquerda; a neve devolve um pouco de luz
 * por baixo. Serra nevada e pinheiros ao longe, neve fina. O canto do naipe do campo fica na sombra da rocha.
 */
import { between, blurs, group, motes, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { at, calm, el, film, linear, move, place, radial, relief, type Matrix } from '../egito/comum.ts';
import { bulk, comb, fur, lighting, limb, linearOf, mass, within, type Lamp, type Mass, type Part, type Vec } from '../pelo.ts';
import { fbm, grain, peak, pine, stone, type Sun } from '../natureza.ts';

const P = 'b04';
const MOON: Pt = [74, 196];

/** A cabeça é pensada de perfil, com o focinho para a esquerda (-x), e girada até o uivo. */
const HOWL = 37;
const H: Matrix = place(140, 160, HOWL, 1.06);
const h = (x: number, y: number): Pt => at(H, [x, y]);
const hs = (pts: readonly Pt[]): Pt[] => pts.map((p) => at(H, p));

/** O luar, a claridade do céu por trás, a neve que devolve luz por baixo e um fio por cima. */
const LAMPS: Lamp[] = [
  { dir: [-0.88, -0.24, 0.36], color: [1.72, 1.8, 1.9], wrap: 0.1, gloss: 0.06, shadow: 0.84 },
  { dir: [0.62, -0.72, 0.1], color: [0.62, 0.74, 0.92], wrap: 0.05, tight: 1.3, gloss: 0.05, shadow: 0.6 },
  { dir: [-0.1, 0.95, 0.3], color: [0.34, 0.42, 0.52], wrap: 0.2, gloss: 0, shadow: 0.3 },
  { dir: [0.16, -0.94, -0.04], color: [1.2, 1.35, 1.55], wrap: 0.04, tight: 1.2, gloss: 0.05, shadow: 0, rim: 7, halo: 0.02 },
];
const AMBIENT: Vec = [0.17, 0.195, 0.23];

const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = Math.min(1, Math.max(0, k));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const spot = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

function draw() {
  const r = rng(4040);
  const zones = calm(P, '#05070a', 0.86, false, 'vm');
  const corner = calm(`${P}-r`, '#04060a', 0.86, false, 'c');
  const dust = film(`${P}-grao`, 24, 0.1);

  // ---- as massas
  const hm = (x: number, y: number, z: number, rx: number, ry: number, rz: number, deg = 0): Mass => ({ at: [...h(x, y), z], r: [rx * 1.06, ry * 1.06, rz * 1.06], deg: HOWL + deg });
  const hl = (pts: readonly (readonly [number, number, number, number])[]): Part => limb(pts.map(([x, y, z, s]) => [...h(x, y), z, s * 1.06] as const));
  const skull: Part[] = [
    [hm(1, -1, 8, 18, 14, 15)],
    [hm(-9, -5.4, 10, 10.5, 8, 11)],
    hl([[-10, 0.6, 12, 9.6], [-21, 0.2, 14, 7.9], [-32, 0, 14, 6.9], [-43.6, 0, 13, 6.1]]),
    [hm(4, 7, 13, 15, 12, 14)],
    [hm(13, 11, 9, 14, 14, 13)],
  ];
  const jawM: Part[] = [hl([[5, 11, 8, 8.4], [-8, 13, 9, 6.6], [-20, 16.4, 9, 5], [-33, 20.2, 9, 3.9]])];
  const earN: Part[] = [[hm(6.6, -20, 12, 6.2, 11.4, 5, 8)]];
  const trunk: Part[] = [
    limb([[148, 168, 2, 20], [151, 188, 2, 25], [156, 212, 4, 30]]),
    mass([150, 224, 8], [28, 32, 28]),
    mass([184, 238, -2], [57, 34, 33], 57),
    mass([155, 242, 16], [18, 30, 19], 14),
  ];
  const haunch: Part[] = [mass([205, 272, 18], [30, 33, 27]), mass([190, 280, 22], [17, 24, 20], 24), mass([215, 286, 6], [21, 21, 20])];
  const legN: Part[] = [limb([[152, 246, 24, 14], [147.6, 266, 26, 9.4], [145.6, 284, 26, 7.2], [145, 296, 26, 7]])];
  const legF: Part[] = [limb([[168, 254, -8, 12], [165, 274, -8, 8], [163.4, 290, -8, 6.6], [163, 297, -8, 6.6]])];
  const foot: Part[] = [limb([[213, 297, 24, 8.4], [199, 301, 28, 6.8], [188, 302.4, 30, 6.4]])];
  /** Uma pata: o peito dela e quatro dedos separados, com a unha à frente. */
  const pawParts = (x: number, z: number, k: number): Part[] => [mass([x, 301.4, z], [9 * k, 6 * k, 8 * k], -6), ...([[-10.4, 3.4, 2], [-6.4, 2.6, 5], [-1.6, 2.9, 6], [3.2, 3.4, 5]] as const).map(([dx, dy, dz]) => mass([x + dx * k, 301.4 + dy * k, z + dz], [3.9 * k, 3.5 * k, 5 * k], -10))];
  const PAWS = [[144, 27, 1], [163, -8, 0.82], [188, 31, 0.98]] as const;
  const pawBodies = PAWS.map(([x, z, k]) => bulk(pawParts(x, z, k), { join: 1.6, fold: 3 }));
  const tail: Part[] = [limb([[219, 292, -6, 9], [231, 303, -2, 9.6], [221, 313.6, 8, 9.6], [198, 317, 16, 9], [174, 316.6, 18, 7.6], [153, 313.4, 18, 3.6]])];
  const earBody = bulk(earN, { join: 2 });
  const headBody = bulk(skull, {
    join: 7,
    fold: 6,
    creases: [
      { line: hs([[-20, -7.6], [-15, -6], [-11, -2]]), width: 2.6, depth: 5 },
      { line: hs([[-15, -3.4], [-9, -3], [-4, -5]]), width: 3, depth: 7 },
      { line: hs([[-20, 6], [-10, 6.6], [-2, 1]]), width: 3, depth: 3.4 },
    ],
  });
  const jawBody = bulk(jawM, { join: 4, fold: 5 });
  const torso = bulk([...trunk, ...haunch], {
    join: 11,
    creases: [
      { line: [[176, 226], [172, 246], [166, 266]], width: 5, depth: 7 },
      { line: [[190, 240], [178, 256], [174, 278], [178, 298]], width: 4.6, depth: 11 },
      { line: [[140, 246], [134, 254], [136, 264]], width: 4, depth: 5 },
    ],
  });
  const legBody = bulk(legN, { join: 5, fold: 5 });
  const farBody = bulk(legF, { join: 5, fold: 5 });
  const footBody = bulk(foot, { join: 4, fold: 5 });
  const tailBody = bulk(tail, { join: 4 });
  const all = bulk([...trunk, ...haunch, ...skull, ...jawM, ...legN, ...foot, ...PAWS.flatMap(([x, z, k]) => pawParts(x, z, k))], { join: 6 });
  const lightOf = (b: typeof torso) => lighting(b, LAMPS, AMBIENT, all);

  // ---- as cores do pelo: sela escura no dorso, lados cinza com um pouco de areia, garganta, peito e pernas claros
  const [saddle, grey, sand, cream, soot] = ['#30353b', '#7e8184', '#93826a', '#d6cfbe', '#1c1f23'].map(linearOf) as [Vec, Vec, Vec, Vec, Vec];
  const mottle = fbm(44, 3);
  /** A distância da linha do dorso para dentro do corpo. */
  const deep = (x: number, y: number): number => (x - 154) * -0.837 + (y - 162) * 0.547;
  const bodyTint = (x: number, y: number): Vec => {
    const d = deep(x, y) + mottle(x / 9, y / 9) * 9;
    const side = blend(grey, sand, 0.32 + mottle(x / 17 + 9, y / 17) * 0.5);
    const c = blend(blend(saddle, side, (d - 7) / 20), cream, (d - 33) / 14);
    // A coxa volta a ser cinza; a mancha escura do ombro.
    const thigh = spot(x, y, 204, 272, 26, 30);
    return blend(blend(c, side, thigh * 0.8), saddle, spot(x, y, 166, 226, 9, 20) * 0.55);
  };
  const local = (x: number, y: number): Pt => {
    const a = (HOWL * Math.PI) / 180;
    const [dx, dy] = [(x - 140) / 1.06, (y - 160) / 1.06];
    return [dx * Math.cos(a) + dy * Math.sin(a), -dx * Math.sin(a) + dy * Math.cos(a)];
  };
  const headTint = (x: number, y: number): Vec => {
    const [u, v] = local(x, y);
    const top = blend(sand, grey, (u + 26) / 18);
    // O alto do focinho e a testa em cinza-areia, os lados claros, a bochecha branca com a gola escura atrás dela.
    let c = blend(top, cream, (v + 1.6 + Math.max(0, u + 12) * 0.12) / 4.4);
    c = blend(c, saddle, Math.max(spot(u, v, 8, -11, 14, 6) * 0.75, spot(u, v, 19, 2, 5, 10) * 0.7));
    c = blend(c, soot, Math.max(spot(u, v, -8, -2.6, 6, 1.7) * 0.85, spot(u, v, -17, -2.4, 4, 1.2) * 0.7));
    return blend(c, cream, spot(u, v, -13.4, -8, 4, 1.8) * 0.8);
  };

  // ---- a boca, no eixo da cabeça
  const LIP_UP: Pt[] = [[-48.4, 4.4], [-45, 6], [-40, 6], [-34, 5.6], [-28, 6.2], [-21, 7.4], [-14.6, 9.2]];
  const LIP_LOW: Pt[] = [[-14.6, 9.2], [-18, 11.4], [-24, 13.8], [-30, 15.8], [-34.8, 16.8], [-37.4, 18.6]];
  const mouthPoly = hs([...LIP_UP, ...LIP_LOW.slice(1), [-37, 17]]);

  const coat = {
    slim: 1 / 11.5,
    haze: `${P}-subpelo`,
    vary: 0.3,
  };
  const torsoComb = comb([
    [[156, 158], [172, 180], [192, 208], [214, 242], [232, 276], [238, 306]],
    [[152, 172], [166, 198], [184, 228], [204, 254], [220, 290], [222, 308]],
    [[144, 176], [150, 206], [164, 236], [180, 262], [186, 300]],
    [[136, 176], [136, 206], [146, 240], [152, 270]],
    [[128, 172], [122, 198], [124, 226], [132, 254], [140, 280]],
    [[196, 246], [206, 268], [204, 292], [192, 306]],
  ]);
  const torsoFur = fur({
    ...coat,
    seed: 41,
    box: [112, 150, 246, 312],
    where: (x, y) => torso.edge(x, y) < -0.5 && !(headBody.edge(x, y) < -8),
    comb: torsoComb,
    body: torso,
    light: lightOf(torso),
    tint: bodyTint,
    // A gola e o peito, longos; a coxa, curta.
    length: (x, y) => 11 + 5.4 * spot(x, y, 134, 206, 30, 34) + 2 * spot(x, y, 168, 180, 16, 22) - 2.6 * spot(x, y, 206, 278, 26, 26),
    gap: (x, y) => 2.9 - 0.8 * spot(x, y, 200, 282, 26, 22),
    strands: 6,
    wild: 0.32,
    lift: 0.62,
  });
  const legTint = (dark: number) => (x: number, y: number): Vec => scale(blend(blend(bodyTint(x, y), cream, 0.75), sand, 0.24 + mottle(x / 6, y / 9) * 0.4), dark);
  const legFur = (body: typeof torso, seed: number, box: [number, number, number, number], guides: Pt[][], tint: (x: number, y: number) => Vec, top = 0): string =>
    fur({
      ...coat,
      seed,
      box,
      where: (x, y) => body.edge(x, y) < -0.4 && y > top,
      comb: comb(guides),
      body,
      light: lightOf(body),
      tint,
      length: (_x, y) => (y > 262 ? 5 : 8),
      gap: 1.55,
      slim: 1 / 8,
      strands: 4,
      wild: 0.18,
      lift: 0.12,
    });
  const paw = (i: number, dark: number): string => {
    const [x, , k] = PAWS[i]!;
    const body = pawBodies[i]!;
    const pts = [[-10.4, 3.4], [-6.4, 2.6], [-1.6, 2.9], [3.2, 3.4]] as const;
    return (
      fur({
        ...coat,
        seed: 60 + i,
        box: [x - 18 * k, 292, x + 14 * k, 312],
        where: (a, b) => body.edge(a, b) < -0.3,
        comb: comb([[[x + 6, 294], [x - 2, 299], [x - 12 * k, 304], [x - 18 * k, 308]], [[x + 8, 298], [x + 2, 304], [x - 2, 311]], [[x + 4, 294], [x - 6 * k, 301], [x - 9 * k, 310]]]),
        body,
        light: lightOf(body),
        tint: legTint(dark),
        length: () => 3,
        gap: 1.25,
        slim: 1 / 7,
        strands: 3,
        wild: 0.2,
        lift: 0.1,
      }) +
      // Entre os dedos, a sombra; na ponta, a unha escura.
      el(pts.slice(1).map(([dx, dy]) => `M${(x + (dx - 2.4) * k).toFixed(1)} ${(301.4 + (dy - 2.6) * k).toFixed(1)}Q${(x + (dx - 3.4) * k).toFixed(1)} ${(301.4 + dy * k).toFixed(1)} ${(x + (dx - 3) * k).toFixed(1)} ${(301.4 + (dy + 3) * k).toFixed(1)}`).join(''), `fill="none" stroke="#07090b" stroke-width=".9" stroke-opacity=".7" stroke-linecap="round" filter="url(#${P}-b05)"`) +
      el(pts.map(([dx, dy]) => move('M0 -0.8C-1.6 -0.8 -2.7 0.2 -3.1 1.7C-2 1.3 -0.8 1.3 0.3 0.8Z', place(x + (dx - 2.8) * k, 301.4 + (dy + 0.6) * k, -8, k * 0.78))).join(''), 'fill="#111316"')
    );
  };

  // ---- a cabeça
  const headComb = comb([
    hs([[-49, -2], [-34, -6], [-20, -7.6], [-8, -14], [6, -17], [22, -12]]),
    hs([[-49, 1], [-34, 0], [-18, -1], [-4, -6], [10, -8], [26, -2]]),
    hs([[-47, 4], [-32, 4], [-16, 5], [-2, 4], [14, 6], [28, 14]]),
    hs([[-30, 7], [-14, 9], [0, 13], [12, 20], [20, 30]]),
  ]);
  const EYE: Pt = [-11.6, -4];
  const headFur = fur({
    ...coat,
    seed: 42,
    box: [84, 116, 178, 196],
    where: (x, y) => {
      const [u, v] = local(x, y);
      return headBody.edge(x, y) < -0.4 && !within(mouthPoly, x, y) && !(u < -10 && v > 5.4 + (u + 41) * 0.12 && u < -14) && Math.hypot((u - EYE[0]) / 3.4, (v - EYE[1]) / 1.5) > 1 && !(u < -44.6 && v < 2.6);
    },
    comb: headComb,
    body: headBody,
    light: lightOf(headBody),
    tint: headTint,
    length: (x, y) => {
      const u = local(x, y)[0];
      return 2.5 + 10.5 * Math.min(1, Math.max(0, (u + 22) / 38)) ** 1.15;
    },
    gap: (x, y) => 1.2 + 1.3 * Math.min(1, Math.max(0, (local(x, y)[0] + 26) / 34)),
    slim: 1 / 8.4,
    strands: 4,
    wild: 0.24,
    lift: 0.42,
  });
  const jawFur = fur({
    ...coat,
    seed: 43,
    box: [88, 142, 160, 196],
    where: (x, y) => jawBody.edge(x, y) < -0.3 && !within(mouthPoly, x, y),
    comb: comb([hs([[-37, 18], [-24, 14.6], [-12, 11], [2, 12], [16, 22]]), hs([[-36, 23.4], [-22, 21], [-8, 19], [4, 23], [12, 34]])]),
    body: jawBody,
    light: lightOf(jawBody),
    tint: (x, y) => blend(cream, sand, 0.12 + mottle(x / 5, y / 5) * 0.2),
    length: (x, y) => 2.8 + 7 * Math.min(1, Math.max(0, (local(x, y)[0] + 26) / 26)),
    gap: 1.6,
    slim: 1 / 8,
    strands: 4,
    wild: 0.26,
    lift: 0.4,
  });
  const ear = (k: Matrix, far: boolean): string => {
    const shell = 'M-6.6 11C-8 2 -5 -8.6 1.6 -16.4C6.6 -8 8.6 2 6.6 11Z';
    return el(move(shell, k), `fill="${far ? '#3a4047' : '#5a5f65'}" filter="url(#${P}-orelha)"`) + el(move('M-3.8 10C-4.8 3 -2.6 -5 1.2 -11.4C2.6 -5 2.4 4 1.6 10Z', k), `fill="${far ? '#15181b' : '#3a2c28'}" filter="url(#${P}-b05)"`) +
      // A beira da orelha virada para a lua.
      el(move('M-6 7C-6.8 0 -4 -8.4 1.4 -15.4C-1.8 -8 -4.4 -1 -4.6 7Z', k), `fill="#dbe5ec" fill-opacity="${far ? 0.42 : 0.62}" filter="url(#${P}-b05)"`);
  };
  const kNear = place(...h(5.4, -18.6), HOWL - 2, 1.06);
  const kFar = place(...h(-3.4, -18), HOWL - 14, 0.96);
  const earTint = (x: number, y: number): Vec => blend(saddle, sand, spot(...local(x, y), 9, -16, 5, 8) * 0.6);
  const earFur = fur({
    ...coat,
    seed: 45,
    box: [138, 118, 176, 160],
    where: (x, y) => {
      const [u, v] = local(x, y);
      return earBody.edge(x, y) < -0.3 && (u > 7.6 + (v + 20) * 0.02 || v > -11);
    },
    comb: comb([hs([[8, -8], [9, -20], [7.4, -34]]), hs([[12, -8], [13, -18], [9, -34]]), hs([[2, -8], [1, -18], [5.6, -34]])]),
    body: earBody,
    light: lightOf(earBody),
    tint: earTint,
    length: () => 4.6,
    gap: 1.6,
    slim: 1 / 8,
    strands: 4,
    lift: 0.3,
  });
  const earTuft = fur({
    ...coat,
    seed: 46,
    loose: true,
    box: [136, 130, 168, 160],
    where: (x, y) => {
      const [u, v] = local(x, y);
      return Math.hypot((u - 1.4) / 3.4, (v + 9.4) / 3) < 1;
    },
    comb: comb([hs([[0, -6], [2, -22]]), hs([[4, -6], [5, -22]])]),
    body: headBody,
    light: lightOf(headBody),
    tint: () => blend(cream, grey, 0.45),
    length: () => 7,
    gap: 1.5,
    slim: 1 / 16,
    strands: 4,
  });

  // Os fios do beiço de cima caem por cima da beira preta.
  const lipFur = fur({
    ...coat,
    seed: 44,
    loose: true,
    box: [94, 126, 134, 172],
    where: (x, y) => {
      const [u, v] = local(x, y);
      const edge = u < -34 ? 4.8 : 4.8 + (u + 34) * 0.2;
      const low = 18.4 - (u + 37) * 0.27 - Math.max(0, u + 24) * 0.12;
      return u > -46 && u < -14 && ((v > edge - 1.9 && v < edge - 0.3) || (u > -37 && v > low + 0.9 && v < low + 2.4));
    },
    comb: comb([hs([[-49, 2], [-36, 6], [-22, 12]]), hs([[-40, 3], [-26, 8], [-12, 14]]), hs([[-37, 20], [-24, 16.4], [-12, 14]])]),
    body: headBody,
    light: lightOf(headBody),
    tint: headTint,
    length: () => 2.6,
    gap: 0.95,
    slim: 1 / 9,
    strands: 3,
    lift: 0,
    wild: 0.3,
  });
  const fangs = (d: string): string => el(move(d, H), `fill="url(#${P}-dente)" filter="url(#${P}-osso)"`);
  const mouth =
    // Na frente a boca é aberta: o fundo escuro acaba atrás dos caninos.
    el(smooth(hs([[-46.4, 3], [-34, 2], [-12, 5], [-9, 10], [-20, 16], [-35.4, 20.4], [-36.6, 16.4], [-39.4, 12], [-43.4, 8.4]]), true), `fill="url(#${P}-goela)"`) +
    el(move('M-43 5C-36 5 -26 6 -16 9C-24 8.8 -36 8.8 -42 7.6Z', H), `fill="#4c2022" filter="url(#${P}-b05)"`) +
    el(move('M-15 11C-20 9.8 -25 10.4 -29.6 12.4C-33 13.8 -35.4 14.4 -36.4 16C-35 17.8 -30.6 17.4 -26.6 16C-22 14.4 -17.6 13 -15 11Z', H), `fill="#9c4648" filter="url(#${P}-lingua)"`) +
    fangs('M-41.6 5.4C-41.4 7.6 -40.8 9.4 -39.8 10.6C-39 9 -38.6 7.4 -38.6 5.4Z');
  const teeth =
    fangs('M-40 5C-40.2 8.6 -39.2 11.8 -37 14C-35.8 11.4 -35.6 8.2 -36 5Z') +
    fangs('M-46.6 4.6C-46.4 6.2 -45.9 7 -45.4 7.2C-44.9 6.6 -44.7 5.8 -44.7 4.8ZM-44.4 4.8C-44.2 6.5 -43.7 7.5 -43.1 7.7C-42.4 7 -42.2 6 -42.2 5Z') +
    fangs('M-32.6 5C-32.3 6.4 -31.7 7.2 -31 7.3C-30.3 6.8 -29.9 6.2 -29.6 5.4ZM-28.8 5.6C-28.4 7 -27.6 7.9 -26.9 8C-26.1 7.6 -25.5 6.8 -25 6ZM-24 6.2C-23.5 7.7 -22.8 8.4 -22.1 8.5C-21.2 8.1 -20.6 7.6 -20.2 7Z') +
    fangs('M-36.2 18.4C-36.8 15 -36.2 12 -34.6 9.6C-33 11.8 -32.4 14.4 -32.6 17.2Z') +
    fangs('M-30.4 16.6C-30.1 15 -29.5 14.2 -28.8 14C-28.1 14.4 -27.6 15 -27.3 15.6ZM-26.4 15.2C-26 13.7 -25.3 12.9 -24.6 12.7C-23.8 13 -23.2 13.6 -22.9 14Z');
  const lips =
    el(move('M-48.6 3.4C-45 5 -40 5 -34 4.7C-27 5 -20 6.4 -13.8 8.8C-13.2 9.6 -13.8 10 -14.8 9.7C-21 7.6 -28 6.2 -34.6 5.8C-39 5.8 -45 6.6 -48.4 4.6Z', H), `fill="#0e1013" filter="url(#${P}-labio)"`) +
    el(move('M-13.4 9.2C-17 12 -24 14.4 -30 16.2C-33 17 -35.4 16.8 -37 17.8C-37.5 18.4 -36.9 18.7 -35.8 18.2C-30 17 -22.8 15.3 -17.2 12.8C-14.8 11.6 -13.2 10.6 -13.4 9.2Z', H), `fill="#0e1013" filter="url(#${P}-labio)"`);
  const nose =
    el(move('M-43.2 -6C-45.2 -6.6 -48 -6.2 -49.4 -4.6C-50.2 -3.2 -50 -1.4 -49.4 0.2C-48.8 1.8 -48.2 3.2 -46.9 3.4C-45.8 2.8 -45 1.2 -44 0.2C-42.8 -1.6 -42.2 -4.6 -43.2 -6Z', H), `fill="#24282c" filter="url(#${P}-nariz)"`) +
    el(move('M-48.6 -1.2C-48.4 -2.8 -46.8 -3.2 -45.8 -2.4C-45 -1.6 -44.8 -0.4 -44.2 0.2C-45.4 0.2 -46 -0.8 -46.8 -0.4C-47.6 0.2 -48.6 -0.2 -48.6 -1.2Z', H), 'fill="#030405"');
  // O olho apertado do uivo: a fenda de âmbar entre as pálpebras escuras.
  const eyeK: Matrix = place(...h(...EYE), HOWL + 12, 0.92);
  const eye =
    el(move('M-7.4 1.9C-4.4 -2.4 2 -3.4 5.8 -1.2C3.4 2.4 -2.6 3.2 -7.4 1.9Z', eyeK), `fill="#0a0c0e" filter="url(#${P}-b05)"`) +
    el(move('M-4 0.7C-2 -1.7 1.8 -2.2 4 -0.8C1.8 1.6 -1.8 2 -4 0.7Z', eyeK), `fill="url(#${P}-iris)"`) +
    el(move('M-0.9 -0.4C-0.7 -1.6 1 -1.7 1.1 -0.5C1 0.8 -0.7 0.9 -0.9 -0.4Z', eyeK), 'fill="#0a0502"') +
    el(move('M-1.9 -0.7C-1.4 -1.4 -0.7 -1.3 -0.6 -0.8C-0.9 -0.4 -1.6 -0.3 -1.9 -0.7Z', eyeK), 'fill="#fffbe8"') +
    el(move('M-5.6 0.8C-2.8 -3 2.6 -3.6 6 -1.2C2.8 -2.2 -2 -1.6 -5.6 0.8Z', eyeK), 'fill="#040506"');

  // ---- a cena
  const MIST = `<rect y="190" width="300" height="180" filter="url(#${P}-nevoa)"/>`;
  const SUNS: Sun[] = [{ dir: [-0.82, -0.34, 0.46], color: [1.02, 1.09, 1.18] }, { dir: [0.5, -0.8, 0.3], color: [0.12, 0.15, 0.2] }];
  // A serra: a face da esquerda recebe a lua; a outra é sombra com fios de neve.
  const PEAKS = [
    { seed: 12, top: [262, 224] as Pt, left: 90, right: 70, base: 340 },
    { seed: 5, top: [236, 208] as Pt, left: 92, right: 84, base: 332 },
    { seed: 9, top: [16, 240] as Pt, left: 60, right: 84, base: 330 },
    { seed: 7, top: [66, 213] as Pt, left: 86, right: 100, base: 334 },
  ].map(peak);
  const serra = PEAKS.map(
    (p, i) =>
      `<g filter="url(#${P}-longe)">` +
      `<clipPath id="${P}-pico-${i}"><path d="${p.shape}"/></clipPath><g clip-path="url(#${P}-pico-${i})">` +
      el(p.shape, `fill="url(#${P}-face-${i % 2})"`) + el(p.rock, `fill="#2b353e" fill-opacity=".85"`) + el(p.shade, `fill="#1b232a"`) + el(p.snow, `fill="#596976" fill-opacity=".8"`) +
      '</g></g>',
  ).join('');
  let [woods, near, snowNear] = ['', '', ''];
  for (let i = 0; i < 30; i++) woods += pine(r, -8 + i * 11 + between(r, -4, 4), 334 + between(r, -6, 6), between(r, 22, 44)).tree;
  for (const [x, y, t] of [[8, 362, 62], [30, 372, 74], [52, 366, 50], [-6, 380, 80], [286, 346, 52], [268, 338, 40], [302, 352, 66], [70, 378, 46]] as const) {
    const p = pine(r, x, y, t);
    near += p.tree;
    snowNear += p.snow;
  }

  // ---- a rocha: topo em degrau, frente em blocos, tudo aceso pelo luar da esquerda
  const edgeN = fbm(77, 3);
  const ROCK: Pt[] = [[52, 430], [60, 392], [66, 364], [78, 342], [96, 326], [120, 312], [150, 306], [196, 306], [232, 310], [258, 322], [278, 340], [292, 364], [304, 396], [310, 430]];
  const rockWhere = (x: number, y: number): boolean => within(ROCK, x + edgeN(x / 9, y / 9) * 7, y + edgeN(x / 7 + 50, y / 7) * 4);
  const rock = stone({
    seed: 88,
    where: rockWhere,
    box: [44, 300, 304, 424],
    form: (x, y) => {
      const top = 306 + Math.max(0, Math.abs(x - 176) - 40) ** 1.5 * 0.06;
      return [(x - 172) / 95, -Math.max(0, 1 - (y - top) / 22) * 1.1 + 0.05, 0.72];
    },
    suns: SUNS,
    ambient: [0.075, 0.09, 0.115],
    tint: (x, y) => blend(linearOf('#7d868f'), linearOf('#5b5750'), 0.4 + edgeN(x / 30, y / 30) * 0.8),
    cell: 46,
    tall: 1.15,
    tilt: 0.7,
    crack: 1,
    rough: 0.24,
    dust: { color: linearOf('#a3adb5'), from: 0.66 },
    step: 1.5,
    haze: `${P}-junta`,
  });
  // A neve pousada: segue o topo da rocha, com espessura desigual e a beira que escorre.
  const drape = (pts: Pt[]): string => smooth(pts, true, 0.9);
  const RIM: Pt[] = [[69, 354], [80, 338], [96, 323], [118, 311], [146, 305], [178, 303.4], [212, 304.6], [238, 309], [258, 319], [274, 333], [286, 350]];
  const topAt = (x: number): number => {
    const i = Math.max(1, RIM.findIndex(([a]) => a >= x));
    const [a, b] = [RIM[i - 1]!, RIM[i]!];
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  };
  const under: Pt[] = [];
  for (let x = 282; x > 72; x -= 3.2) {
    const k = Math.min(1, (x - 69) / 26, (286 - x) / 26);
    under.push([x, topAt(x) + k * (14 + edgeN(x / 11, 4) * 14 + edgeN(x / 4, 9) * 5) + 1]);
  }
  const SNOW = drape([...RIM, ...under]);

  const defs = `
${blurs(P)}
${zones.defs}${corner.defs}${dust.defs}
${linear(`${P}-ceu`, [0, 0], [0, 330], [[0, '#06080b'], [0.4, '#10151a'], [0.72, '#232c34'], [0.95, '#36424b'], [1, '#1a2127']])}
${radial(`${P}-luar`, MOON, 190, [[0, '#dde8f0', 0.8], [0.2, '#b4c6d3', 0.5], [0.5, '#5f707d', 0.14], [1, '#1a222a', 0]])}
${radial(`${P}-lua`, [66, 186], 48, [[0, '#fbfcf8'], [0.45, '#e9efef'], [0.8, '#c4d1d8'], [1, '#93a5b1']])}
${radial(`${P}-goela`, h(-14, 12), 30, [[0, '#080102'], [0.5, '#240709'], [1, '#4c1416']])}
${linear(`${P}-dente`, h(-36, 4), h(-33, 16), [[0, '#8d7a55'], [0.35, '#d8c9a4'], [1, '#f6efdc']])}
${radial(`${P}-iris`, h(EYE[0] + 0.4, EYE[1] + 0.6), 4.6, [[0, '#ffd876'], [0.5, '#e29a2a'], [1, '#7a430e']])}
${relief(`${P}-neve`, { soft: 2.2, height: 6, from: 205, elevation: 44, light: '#f2f7fb', diffuse: 0.96, ambient: 0.22, spec: 0, shine: 8, grain: { freq: '.34 .4', amount: 0.16, seed: 3 } })}
${relief(`${P}-orelha`, { soft: 1.2, height: 4, from: 190, elevation: 40, light: '#dfe8f0', diffuse: 1.4, ambient: 0.2, spec: 0 })}
${relief(`${P}-nariz`, { soft: 1.5, height: 5, from: 215, elevation: 34, light: '#dfe8ee', diffuse: 1.5, ambient: 0.22, spec: 0.34, shine: 12, specColor: '#c8d4de', grain: { freq: '.9 .9', amount: 0.3, seed: 5 } })}
${relief(`${P}-labio`, { soft: 0.6, height: 2.4, from: 215, elevation: 38, light: '#dfe8f0', diffuse: 1.4, ambient: 0.35, spec: 0.5, shine: 14, specColor: '#c8d4dc' })}
${relief(`${P}-lingua`, { soft: 1.8, height: 6, from: 230, elevation: 44, light: '#ffe8e4', diffuse: 1.3, ambient: 0.2, spec: 0.6, shine: 22, specColor: '#ffe8e8' })}
${relief(`${P}-osso`, { soft: 0.6, height: 2.2, from: 195, elevation: 46, light: '#ffffff', diffuse: 1.3, ambient: 0.22, spec: 0.3, shine: 16, specColor: '#ffffff' })}
${grain(`${P}-pedra`, 205, 6, { freq: '.2 .34', bump: 0.75, octaves: 5 })}
<filter id="${P}-longe" filterUnits="userSpaceOnUse" x="-20" y="180" width="340" height="170" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".34"/></filter>
<filter id="${P}-junta" filterUnits="userSpaceOnUse" x="20" y="280" width="300" height="160" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".55"/></filter>
<filter id="${P}-subpelo" filterUnits="userSpaceOnUse" x="-20" y="0" width="340" height="420" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".9"/></filter>
<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="0" y="60" width="300" height="230" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .024" numOctaves="5" seed="52"/><feColorMatrix type="matrix" values="0 0 0 0 .56  0 0 0 0 .64  0 0 0 0 .71  0 3.2 0 0 -1.6"/></filter>
<filter id="${P}-nevoa" filterUnits="userSpaceOnUse" x="0" y="190" width="300" height="180" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".009 .04" numOctaves="4" seed="14"/><feColorMatrix type="matrix" values="0 0 0 0 .62  0 0 0 0 .7  0 0 0 0 .77  0 2.6 0 0 -1.05"/></filter>
<filter id="${P}-mares" filterUnits="userSpaceOnUse" x="36" y="158" width="76" height="76" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".045 .05" numOctaves="4" seed="33"/><feColorMatrix type="matrix" values="0 0 0 0 .38  0 0 0 0 .46  0 0 0 0 .53  0 3.4 0 0 -1.62"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-sopro" filterUnits="userSpaceOnUse" x="40" y="80" width="90" height="90" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="2.6" result="b"/><feTurbulence type="fractalNoise" baseFrequency=".05 .07" numOctaves="4" seed="9" result="t"/><feDisplacementMap in="b" in2="t" scale="16" xChannelSelector="R" yChannelSelector="G" result="d"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 3 0 0 -.9" result="n"/><feComposite in="d" in2="n" operator="in"/><feGaussianBlur stdDeviation=".7"/></filter>
<linearGradient id="${P}-nuvem-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient><mask id="${P}-nuvem-m" maskUnits="userSpaceOnUse" x="0" y="60" width="300" height="230"><rect y="60" width="300" height="230" fill="url(#${P}-nuvem-g)"/></mask>
<linearGradient id="${P}-nevoa-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${P}-nevoa-m" maskUnits="userSpaceOnUse" x="0" y="190" width="300" height="180"><rect y="190" width="300" height="180" fill="url(#${P}-nevoa-g)"/></mask>
${linear(`${P}-face-0`, [0, 212], [0, 330], [[0, '#74848f'], [0.5, '#4e5c67'], [1, '#2f3a43']])}
${linear(`${P}-face-1`, [0, 206], [0, 330], [[0, '#a3b3be'], [0.45, '#6f7f8b'], [1, '#3b4751']])}
${linear(`${P}-vale`, [0, 312], [0, 420], [[0, '#1a2228', 0], [0.2, '#161d23', 0.85], [0.4, '#10161b'], [1, '#07090c']])}
${linear(`${P}-funda`, [0, 330], [0, 424], [[0, '#05070a', 0], [0.55, '#05070a', 0.34], [1, '#05070a', 0.8]])}`;

  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-luar)"/>` +
    `<g mask="url(#${P}-nuvem-m)" opacity=".42"><rect y="60" width="300" height="230" filter="url(#${P}-nuvem)"/></g>` +
    `<g fill="#dfe8f0">${motes(4042, 60, 170, 120, 150, 90, 0.18, 0.5)}</g>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="42" fill="#dce8f0" fill-opacity=".5" filter="url(#${P}-b12)"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="34" fill="url(#${P}-lua)"/><circle cx="${MOON[0]}" cy="${MOON[1]}" r="33.4" fill="#fff" filter="url(#${P}-mares)" opacity=".46"/>` +
    serra;
  const meio =
    `<g mask="url(#${P}-nevoa-m)" opacity=".55">${MIST}</g>` +
    `<rect y="312" width="300" height="114" fill="url(#${P}-vale)"/>` +
    el(woods, `fill="#141b20" filter="url(#${P}-b05)"`) +
    `<g mask="url(#${P}-nevoa-m)" opacity=".34">${MIST}</g>` +
    el(near, 'fill="#090d10"') + el(snowNear, `fill="#8fa0ad" fill-opacity=".72"`) +
    zones.body +
    `<g filter="url(#${P}-pedra)">${rock}</g>` +
    `<rect y="300" width="300" height="124" fill="url(#${P}-funda)"/>` +
    el(SNOW, `fill="#05080c" fill-opacity=".6" transform="translate(1.6 3.4)" filter="url(#${P}-b1)"`) +
    el(SNOW, `fill="#c6d2dc" filter="url(#${P}-neve)"`);
  const fundo = group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio);

  // ---- o lobo, de trás para a frente
  const sombra =
    `<ellipse cx="196" cy="313" rx="62" ry="7" fill="#0a1018" fill-opacity=".6" filter="url(#${P}-b3)"/>` +
    `<ellipse cx="152" cy="307" rx="22" ry="3.4" fill="#0a1018" fill-opacity=".7" filter="url(#${P}-b2)"/>`;
  const farLeg = legFur(farBody, 47, [146, 240, 184, 304], [[[168, 246], [164, 280], [162, 304]], [[174, 246], [171, 280], [170, 304]]], legTint(0.55), 246);
  const tailFur = fur({
    ...coat,
    seed: 48,
    box: [140, 280, 246, 330],
    where: (x, y) => tailBody.edge(x, y) < -0.4,
    comb: comb([[[222, 288], [236, 304], [222, 316], [196, 320], [172, 319], [146, 313]], [[218, 294], [226, 304], [214, 311], [194, 313], [172, 312], [146, 312]]]),
    body: tailBody,
    light: lighting(tailBody, LAMPS, AMBIENT, tailBody),
    tint: (x, y) => blend(blend(saddle, grey, 0.35 + mottle(x / 7, y / 7) * 0.6), soot, (176 - x) / 22),
    length: () => 11,
    gap: 2.4,
    slim: 1 / 9,
    strands: 5,
    wild: 0.36,
    lift: 0.7,
  });
  let tread = 'M112 330V308';
  for (let x = 112; x <= 214; x += 3.4) tread += `L${x.toFixed(1)} ${(307.4 + edgeN(x / 5, 2) * 3 + (x > 150 ? 0.9 : 0)).toFixed(1)}`;
  tread += 'L214 330Z';
  const corpo =
    farLeg + paw(1, 0.55) +
    legFur(legBody, 49, [126, 226, 172, 304], [[[152, 236], [147, 266], [145, 304]], [[160, 236], [156, 266], [152, 304]], [[143, 246], [139, 272], [138, 304]]], legTint(1), 250) +
    paw(0, 1) +
    torsoFur +
    legFur(footBody, 50, [178, 288, 224, 312], [[[218, 294], [198, 299], [176, 300]], [[218, 304], [198, 307], [176, 307]]], legTint(0.82)) +
    paw(2, 0.86) +
    // A neve em que as patas afundam: o mesmo lençol outra vez, só da linha da pisada para baixo.
    `<clipPath id="${P}-pisada"><path d="${tread}"/></clipPath>` +
    `<g clip-path="url(#${P}-pisada)">${el(SNOW, `fill="#c6d2dc" filter="url(#${P}-neve)"`)}</g>` +
    tailFur;
  const detalhe = ear(kFar, true) + mouth + jawFur + teeth + ear(kNear, false) + earFur + headFur + earTuft + lips + lipFur + nose + eye;
  const luz = '';
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  const [mx, my] = h(-42, 12);
  const primeiroPlano =
    `<g filter="url(#${P}-sopro)" fill="#dfe8ee"><path d="${smooth([[mx + 1, my + 3], [mx - 9, my], [mx - 21, my + 1], [mx - 34, my - 9], [mx - 40, my - 20], [mx - 30, my - 19], [mx - 19, my - 11], [mx - 8, my - 8]], true)}" fill-opacity=".62"/></g>` +
    corner.body;
  const efeitos =
    `<g fill="#eef4f8">${motes(4041, 150, 150, 260, 160, 200, 0.25, 0.9)}</g>` +
    `<g fill="#eef4f8" fill-opacity=".5" filter="url(#${P}-b05)">${motes(4043, 26, 150, 250, 150, 170, 1.1, 1.9)}</g>` +
    dust.body;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const lobo: CardSpec = {
  deck: 'bestiario',
  file: '04-lobo',
  key: '04',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'Um lobo cinzento de corpo inteiro, sentado numa rocha nevada, uiva para a lua cheia; o hálito sobe em vapor e o luar faz o recorte.',
  draw,
};
