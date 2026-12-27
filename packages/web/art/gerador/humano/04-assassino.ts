/**
 * Humano 4, o Assassino (faixa 2: mais perigoso que o soldado). De frente, curvado, com as pernas abertas para o bote, recortado contra a lua de
 * sangue. O capuz fundo, de onde só saem os dois olhos vermelhos acesos e as mechas caídas; a máscara de pano carmim cobre o resto do rosto. Couro
 * negro em placas costuradas, as correias em X com as facas nas bainhas, os braçais em gomos, a faixa e o lenço carmim batendo ao vento. As mãos,
 * fechadas nos cabos com a lâmina para trás, levam as duas lâminas longas e curvas de dorso serrilhado, que sobem pelos lados como garras, com
 * sangue no fio. Atrás, as torres em ruína, os corvos e a névoa vermelha.
 *
 * A luz é a lua, por trás: acende só a beira que dá para ela e a névoa. A frente fica no escuro, com um resto frio que vem de baixo.
 */
import { between, blurs, f, group, inCalmZone, rng, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, mirror, move, off, place, radial, ramp, ribbon, spine, type Knot, type Matrix } from '../egito/comum.ts';
import { add, barrel, disc, dome, fabric, flipped, flipPts, forge, gloves, rod, thorn, type Height, type Metal, type PlateLook, type Scene } from '../armadura.ts';
import { bulk, contour, hexOf, limb, linearOf, tress, type Vec } from '../pelo.ts';
import { clay, faceCreases, faceParts, flesh } from '../escultura.ts';
import { cloud, type Puff } from '../nuvem.ts';
import { fbm } from '../natureza.ts';

const P = 'h04';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const pleat = (t: number): number => (Math.cos(t) ** 2 + 0.035) ** 0.4;
const MOON = [150, 176, 84] as const;

// ---- as luzes: a lua por trás, o resto frio de baixo e um fio de céu na frente
const SCENE: Scene = {
  sky: [0.052, 0.034, 0.042],
  ground: [0.05, 0.062, 0.1],
  horizon: 0.5,
  windows: [
    { dir: [-0.46, -0.5, 0.66], wide: 0.8, color: [0.44, 0.38, 0.44] },
    { dir: [-0.5, 0.68, 0.36], wide: 0.76, color: [0.26, 0.4, 0.72] },
  ],
  glows: [{ at: [MOON[0], MOON[1], -24], color: [20, 4, 1.9], reach: 84, hard: 2 }],
};
const HIDE: Metal = { tint: [0.085, 0.07, 0.078], matte: 0.42 };
const STRAP: Metal = { tint: [0.13, 0.085, 0.08], matte: 0.5 };
const STEEL: Metal = { tint: [0.62, 0.6, 0.66], matte: 0.12 };

/** A lâmina: a linha do meio com a direção do fio (para dentro) e a largura em cada ponto. */
interface Edge { p: Pt; n: Pt; u: number; w: number }

function draw() {
  const r = rng(404);
  const zones = calm(P, '#050103', 0.94, false, 'vmc');
  const dust = film(`${P}-grao`, 4, 0.12);
  const smith = forge(P, { scene: SCENE, metal: HIDE, from: 60, dent: 0.4, gold: ['#f4e6ea', '#8f8088', '#30262c'] });
  const { plate, dress, gold: ferro } = smith;
  let defs0 = '';
  const soft = (d: string, c: string, o: number, blur: string): string => el(d, `fill="${c}" fill-opacity="${o}" filter="url(#${P}-${blur})"`);
  const turned = (o: PlateLook): PlateLook => ({ ...o, form: o.form && flipped(o.form), grooves: o.grooves && mirror(o.grooves), ridges: o.ridges?.map((c) => ({ ...c, line: flipPts(c.line) })), open: o.open && flipped(o.open) });
  const pair = (d: string, o: PlateLook): string => plate(d, o) + plate(mirror(d), turned(o));
  const line = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
  const stitch = (d: string, o = 0.6): string => el(d, 'fill="none" stroke="#040203" stroke-width="1" stroke-opacity=".7" stroke-dasharray="2.1 1.3"') + el(d, `fill="none" stroke="#a88088" stroke-width=".5" stroke-opacity="${o}" stroke-dasharray="1.7 1.7" stroke-dashoffset="-.2" transform="translate(0 -.3)"`);
  const rivet = (x: number, y: number, s = 1): string => el(disc(x, y + 0.6, 1.8 * s), 'fill="#030102" fill-opacity=".8"') + ferro(disc(x, y, 1.5 * s), 0);
  const strap = (pts: readonly Pt[], w: number, z = 14, look: Partial<PlateLook> = {}): string => { const ks = spine(pts, 30); return plate(ribbon(ks, () => w), { metal: STRAP, form: rod(ks, () => w * 1.6, 0.5), bevel: 0.9, lip: 0.9, z, drop: 0.8, ...look }) + [-1, 1].map((s) => stitch(line(ks.map((k): Pt => off(k, w * 0.62 * s))), 0.45)).join(''); };
  const put = (m: Matrix, x: number, y: number): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

  // ---- a capa, atrás: negra, com o avesso cor de vinho e a barra rasgada, puxada pelo vento
  const HALF = ramp([[190, 42], [204, 64], [226, 77], [262, 86], [310, 95], [360, 101], [420, 106]]);
  const blow = (y: number): number => 12 * clamp((y - 250) / 150) ** 1.4;
  const across = (x: number, y: number): number => (x - 150 - blow(y) * 0.6) / HALF(y);
  const side = (s: 1 | -1): Pt[] => Array.from({ length: 22 }, (_, i): Pt => { const y = 190 + i * 9.6; return [150 + blow(y) * (s > 0 ? 1.2 : 0.2) + s * (HALF(y) + Math.sin(y / 15 + s * 1.7) * 2.6 * clamp((y - 226) / 60)), y]; });
  const hemQ = rng(41);
  const [hl, hr] = [side(-1), side(1)];
  const hemPts: Pt[] = [];
  for (let i = 1, t = 0.02; t < 0.98; i++, t += between(hemQ, 0.012, 0.05)) hemPts.push([hl[21]![0] + (hr[21]![0] - hl[21]![0]) * t, 394 + Math.sin(t * 17) * 7 + (i % 3 ? between(hemQ, -5, 6) : between(hemQ, -30, -8))]);
  const capeD = line([...hl, ...hemPts, ...[...hr].reverse()]) + 'Z';
  const ply = (u: number, v: number): number => u * 10.4 + 1.1 * Math.sin(u * 4.1 + 0.4) + 0.9 + Math.sin(v * 2.6 + u * 2.4) * 0.6;
  const cape = fabric({
    id: `${P}-capa`, d: capeD, box: [36, 188, 276, 412], scene: SCENE,
    height: (x, y) => { const [u, v] = [across(x, y), clamp((y - 200) / 200)]; return (pleat(ply(u, v)) * 0.9 + pleat(u * 16 + v) * 0.14) * (6 + 11 * v) + Math.cos(u * 2.6) * 6; },
    tint: (x, y) => {
      const [u, v] = [across(x, y), clamp((y - 200) / 200)];
      const near = 0.1 + 0.9 * clamp((Math.abs(u) - 0.36) / 0.4);
      const k = near * (0.12 + 0.88 * clamp(pleat(ply(u, v)) * 1.7 - 0.55) ** 1.2) * 1.3;
      return [0.105 * k, 0.014 * k, 0.022 * k];
    },
    step: 2.6, tones: 7, haze: `${P}-pano`,
  });
  defs0 += cape.defs;

  // ---- um pano solto ao vento (o lenço, as pontas da faixa): `ks` é a linha dele, com as pregas correndo junto e a ponta rasgada
  const flow = (id: string, pts: readonly Pt[], w: (u: number) => number, seed: number, o: { shade: (x: number, y: number, u: number) => number; back?: number; step?: number }): string => {
    const ks = spine(pts, 46);
    const q = rng(seed);
    const last = ks[ks.length - 1]!;
    const tail: Pt[] = Array.from({ length: 5 }, (_, i) => off(last, w(1) * (0.7 - i * 0.35), i % 2 ? between(q, 1, 5) : between(q, -9, -3)));
    const d = line([...ks.map((k) => off(k, w(k.u))), ...tail, ...[...ks].reverse().map((k) => off(k, -w(k.u)))]) + 'Z';
    const all = [...ks.map((k) => off(k, w(k.u))), ...ks.map((k) => off(k, -w(k.u))), ...tail];
    const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
    const near = (x: number, y: number): { k: Knot; v: number } => { let [best, k] = [1e9, ks[0]!]; for (const c of ks) { const e = (x - c.p[0]) ** 2 + (y - c.p[1]) ** 2; if (e < best) [best, k] = [e, c]; } return { k, v: ((x - k.p[0]) * k.n[0] + (y - k.p[1]) * k.n[1]) / Math.max(1, w(k.u)) }; };
    const fold = (v: number, u: number): number => pleat(v * 3.1 + seed + Math.sin(u * 7 + seed) * 0.9) * 0.8 + pleat(v * 5.3 + u * 5) * 0.2;
    const art = fabric({
      id: `${P}-${id}`, d, box: [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1], scene: SCENE,
      height: (x, y) => { const { k, v } = near(x, y); return fold(v, k.u) * 5 + Math.sin(k.u * 9 + seed) * 2; },
      tint: (x, y) => { const { k, v } = near(x, y); const g = (0.2 + 0.8 * clamp(fold(v, k.u) * 1.5 - 0.4)) * o.shade(x, y, k.u); return [0.62 * g, 0.03 * g, 0.05 * g]; },
      through: (x, y) => { const { k, v } = near(x, y); const g = (o.back ?? 0) * (0.35 + 0.65 * clamp(1.4 - fold(v, k.u) * 1.2)) * o.shade(x, y, k.u); return [0.42 * g, 0.022 * g, 0.024 * g]; },
      step: o.step ?? 1.7, tones: 9, haze: `${P}-pano`,
    });
    defs0 += art.defs;
    return art.body;
  };

  // ---- as pernas, abertas: couro com as dobras do joelho, a joelheira e as tiras da canela
  const legBulk = bulk([
    limb([[133, 296, 2, 19], [124, 328, 8, 18.6], [115, 360, 12, 15.4], [109, 390, 6, 14], [104, 432, 2, 12.6]]),
    limb([[167, 296, 2, 19], [177, 326, 6, 18.4], [188, 358, 8, 15.2], [193, 390, 2, 14], [197, 432, -2, 12.6]]),
  ], {
    join: 5, fold: 7,
    creases: [
      { line: [[150, 300], [149, 320], [147, 346]], width: 3, depth: 5 }, { line: [[118, 312], [130, 322], [142, 326]], width: 1.8, depth: 1.8 }, { line: [[116, 322], [128, 333], [139, 338]], width: 1.6, depth: 1.5 },
      { line: [[182, 312], [170, 321], [158, 324]], width: 1.8, depth: 1.8 }, { line: [[188, 322], [174, 332], [162, 337]], width: 1.6, depth: 1.5 }, { line: [[101, 374], [112, 379], [124, 375]], width: 1.8, depth: 2 }, { line: [[180, 374], [192, 378], [205, 372]], width: 1.8, depth: 2 },
    ],
  });
  const knee = (x: number, y: number, deg: number): string => { const m = place(x, y, deg); const c = put(m, 0, 0); return plate(move('M-13 -10C-6 -13.6 6 -13.6 13 -10L11.4 3L4 11.6L-4 11.6L-11.4 3Z', m), { form: dome(c, [16, 15], 9, deg), bevel: 2.2, lip: 1.3, z: 22, drop: 0.8, ridges: [{ line: [put(m, 0, -13), put(m, 0, 12)], width: 1.6, depth: -1.6 }] }) + stitch(move('M-10.6 -7.6C-5 -10.6 5 -10.6 10.6 -7.6', m), 0.6); };
  const thighs = strap([[98, 329], [116, 338], [134, 340], [146, 334]], 2.6, 20) + strap([[202, 329], [184, 338], [168, 340], [155, 334]], 2.6, 20);
  const legs = dress(legBulk, { metal: { ...HIDE, tint: [0.06, 0.054, 0.066] }, z: 0, drop: 0, step: 1.8 }) + `<g clip-path="url(#${P}-coxa)">${thighs}</g>` + knee(114, 360, 9) + knee(188.4, 358, -9);

  // ---- o tronco: o gibão em placas de couro costuradas, uma sobre a outra
  const TORSO = 'M112 200C124 207 138 210 150 210C162 210 176 207 188 200L196 216C196 236 189 252 187 268L189 304C176 312 163 314 150 314C137 314 124 312 111 304L113 268C111 252 104 236 104 216Z';
  const chest = add(barrel([150, 200], [150, 310], 50, 42), dome([128, 226], [24, 24], 7), dome([172, 226], [24, 24], 7));
  const cover: Height = (_, y) => 0.45 + 0.55 * clamp((y - 214) / 22);
  const BANDS = [0, 1, 2, 3].map((i) => { const [y, w] = [252 + i * 12.4, 37.4 + [0, -0.8, 0, 1.6][i]!]; return `M${f(150 - w)} ${y}C${f(150 - w * 0.5)} ${f(y + 5.4)} ${f(150 + w * 0.5)} ${f(y + 5.4)} ${f(150 + w)} ${y}L${f(150 + w - 0.4)} ${f(y + 14)}C${f(150 + w * 0.5)} ${f(y + 19.8)} ${f(150 - w * 0.5)} ${f(y + 19.8)} ${f(150 - w + 0.4)} ${f(y + 14)}Z`; });
  const BREAST = 'M110 204C122 210 136 212 150 212L150 262C136 262 122 259 112.6 253C108 240 104 226 105.6 212Z';
  const torso =
    plate(TORSO, { form: chest, z: 2, drop: 0, step: 1.6 }) + [...BANDS].reverse().map((d, i) => plate(d, { form: add(barrel([150, 200], [150, 310], 48, 44), (x) => -((x - 150) ** 2) / 300), bevel: 2.2, lip: 1.4, z: 6 + i * 2, drop: 0.85 })).join('') +
    BANDS.map((_, i) => { const y = 262.4 + i * 12.4; return stitch(`M${f(115)} ${f(y - 0.8)}C132 ${f(y + 5)} 168 ${f(y + 5)} 185 ${f(y - 0.8)}`, 0.5); }).join('') +
    pair(BREAST, { form: chest, bevel: 2.4, lip: 1.4, z: 16, drop: 0.85, open: cover, ridges: [{ line: [[118, 207], [122, 226], [134, 243], [149, 250]], width: 1.7, depth: 2 }] }) +
    [1, -1].map((s) => { const g = (d: string): string => (s < 0 ? mirror(d) : d); return stitch(g('M114.4 208C118.4 228 131.6 246.6 148.4 253.6'), 0.6) + stitch(g('M110 247C121 254.6 135 258 148 258.4'), 0.6); }).join('');

  // ---- as correias em X, com as facas nas bainhas, e a fivela no meio
  const beltA = strap([[108, 208], [128, 232], [150, 258], [176, 282], [202, 303]], 4.2, 24);
  const beltB = strap([[192, 208], [172, 232], [150, 258], [124, 282], [98, 303]], 4.2, 22);
  const knife = (x: number, y: number, deg: number): string => {
    const m = place(x, y, deg, 0.94);
    const T = (d: string): string => move(d, m);
    const c = put(m, 0, 4);
    return (
      plate(T('M-1.5 -17L1.5 -17L1.9 -6L-1.9 -6Z'), { metal: { tint: [0.16, 0.1, 0.1], matte: 0.6 }, form: barrel(put(m, 0, -18), put(m, 0, -5), 2, 2.2), bevel: 0.6, z: 34, step: 0.8, drop: 0.8 }) + ferro(T('M0 -22C2.4 -22 3.2 -20 2.6 -18.2C2 -16.6 -2 -16.6 -2.6 -18.2C-3.2 -20 -2.4 -22 0 -22ZM0 -20.8C-1.1 -20.8 -1.4 -19.8 -1.1 -19C-0.8 -18.2 0.8 -18.2 1.1 -19C1.4 -19.8 1.1 -20.8 0 -20.8Z')) + ferro(T('M-3.6 -7L3.6 -7L3.2 -4.8L-3.2 -4.8Z')) +
      plate(T('M-3.4 -5L3.4 -5C3.6 2 2.8 9 0 14.4C-2.8 9 -3.6 2 -3.4 -5Z'), { metal: { ...STRAP, tint: [0.17, 0.09, 0.085] }, form: add(barrel(put(m, 0, -6), put(m, 0, 15), 4, 3), dome(c, [5, 12], 1)), bevel: 1, lip: 1, z: 32, step: 0.9, drop: 0.85 }) + stitch(T('M-1.9 -3.4C-2 3 -1.4 8 0 11.6C1.4 8 2 3 1.9 -3.4'), 0.6)
    );
  };
  const knives = knife(120.4, 224, -20) + knife(133.4, 239.6, -20) + knife(179.6, 224, 20) + knife(166.6, 239.6, 20);
  const bk = place(150, 258, 0);
  defs0 += `<clipPath id="${P}-tronco"><path d="${TORSO}"/></clipPath><clipPath id="${P}-coxa"><path d="${contour(legBulk, [-6, -6, 306, 426], -0.3, 1.4)}"/></clipPath>`;
  const buckle = plate(disc(150, 258, 8.6), { metal: STRAP, form: dome([150, 258], [11, 11], 4), bevel: 1.4, z: 30, step: 1, drop: 0.9 }) + ferro(move('M-6.6 -6.6L6.6 -6.6L6.6 6.6L-6.6 6.6ZM-3.9 -3.9L-3.9 3.9L3.9 3.9L3.9 -3.9Z', bk)) + ferro(move('M-5 -0.9L6.2 -0.9L6.2 0.9L-5 0.9Z', bk), 0.5);

  // ---- a faixa: a volta na cintura, o nó e as pontas
  const SASH = 'M108.6 292C122 299.6 136 302 150 302C164 302 178 299.6 191.4 292L193 309C178 317.4 164 320 150 320C136 320 122 317.4 107 309Z';
  const wrapY = (x: number, y: number): number => y - 10 * (1 - ((x - 150) / 43) ** 2) + Math.sin(x / 17) * 0.8;
  const turnS = (x: number, y: number): number => 0.5 + 0.5 * Math.cos(wrapY(x, y) * 0.9 + (x - 150) * 0.03);
  const sash = fabric({
    id: `${P}-faixa`, d: SASH, box: [106, 290, 194, 322], scene: SCENE,
    height: (x, y) => turnS(x, y) * 3.6 + Math.cos((x - 150) / 36) * 14,
    tint: (x, y) => { const k = (0.22 + 0.78 * turnS(x, y)) * (1 - 0.5 * clamp((Math.abs(x - 150) - 20) / 24)); return [0.66 * k, 0.034 * k, 0.05 * k]; },
    step: 1.15, tones: 14, haze: `${P}-pano`,
  });
  defs0 += sash.defs;
  const shadeTail = (x: number, y: number): number => 0.62 * (1 - 0.55 * clamp((y - 318) / 60));
  const tailB = flow('ponta1', [[176, 306], [196, 318], [214, 338], [226, 360], [246, 376], [262, 376]], (u) => 6 + 5 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.1)), 3, { shade: shadeTail, back: 0.25 });
  const tailA = flow('ponta2', [[174, 306], [186, 326], [192, 350], [204, 372], [218, 392]], (u) => 5 + 4.6 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.1)), 5, { shade: (x, y) => 0.8 * shadeTail(x, y), back: 0.1 });
  const RED: Metal = { tint: [0.42, 0.022, 0.034], matte: 1 };
  const knot =
    plate('M160 296.4C164 292.6 172 292 177 294.6L190 290.8C192.6 294.4 192.4 299.6 189.6 302.8L180 307.6C178.6 313 173 316.6 167 315.4C161 313.6 157.6 308.6 157.6 303.4C157.8 300.6 158.4 298.4 160 296.4Z', { metal: RED, form: add(dome([170, 304], [17, 13], 8), (x, y) => (0.5 + 0.5 * Math.cos((x * 0.45 + y) * 0.95)) * 2.2), bevel: 1.8, z: 24, step: 1, drop: 0.9 }) +
    plate('M168 292C172.6 291.4 177.4 293.4 179.6 297C176 303 172 309.6 170.4 316.6C166 316.8 161.6 314.8 159.6 311.4C160.4 304 163.4 297 168 292Z', { metal: { ...RED, tint: [0.5, 0.026, 0.04] }, form: add(barrel([174, 292], [165, 316], 10, 8, 0.7), (x, y) => (0.5 + 0.5 * Math.cos((x + y * 0.42) * 1.15)) * 1.6), bevel: 1.4, lip: 1.3, z: 30, step: 0.95, drop: 0.9 });

  // ---- os braços: a manga de couro com as dobras do cotovelo e o braçal em gomos
  const [HL, HR]: [Pt, Pt] = [[69, 314], [232, 309]];
  const [DL, DR] = [118, -121];
  const [ML, MR] = [place(HL[0], HL[1], DL), place(HR[0], HR[1], DR, 1, true)];
  const [WL, WR] = [put(ML, -20, 0), put(MR, -20, 0)];
  const [EL, ER]: [Pt, Pt] = [[88, 258], [213, 254]];
  const sleeves = ([[[100, 214], EL, WL], [[200, 214], ER, WR]] as const).map(([s, e, w]) => {
    const mid: Pt = [(s[0] + e[0]) / 2 + (s[0] < 150 ? -2.4 : 2.4), (s[1] + e[1]) / 2];
    const o = s[0] < 150 ? 1 : -1;
    return dress(bulk([limb([[s[0], s[1], 0, 13.6], [mid[0], mid[1], 2, 12.6], [e[0], e[1], 4, 10.8], [(e[0] + w[0]) / 2, (e[1] + w[1]) / 2, 5, 9.8], [w[0], w[1], 6, 7.6]])], {
      fold: 6, creases: [[-7, 2], [-1, 2.6], [5, 2]].map(([dy, dp]) => ({ line: [[e[0] + o * 12, e[1] + dy! - 1], [e[0] + o * 3, e[1] + dy! * 1.4], [e[0] - o * 6, e[1] + dy! * 1.9]] as Pt[], width: 1.5, depth: dp! })).concat([{ line: [[mid[0] + o * 11, mid[1] + 2], [mid[0], mid[1] + 6], [mid[0] - o * 9, mid[1] + 4]], width: 1.6, depth: 1.6 }]),
    }), { metal: { ...HIDE, tint: [0.07, 0.058, 0.068] }, z: 4, drop: 0, step: 1.3 });
  }).join('');
  const bracers = ([[EL, WL], [ER, WR]] as const).map(([e, w]) => {
    const a: Pt = [e[0] + (w[0] - e[0]) * 0.16, e[1] + (w[1] - e[1]) * 0.16];
    const L = Math.hypot(w[0] - a[0], w[1] - a[1]) + 3;
    const m = place(a[0], a[1], (Math.atan2(w[1] - a[1], w[0] - a[0]) * 180) / Math.PI);
    const wide = (x: number): number => 13 - (x / L) * 3.4;
    const n = 5;
    let out = '';
    for (let i = n - 1; i >= 0; i--) {
      const [x0, x1] = [(L / n) * i, (L / n) * (i + 1) + 2.2];
      const [w0, w1] = [wide(x0) - 0.6, wide(x1) + 0.9];
      out += plate(move(`M${f(x0)} ${f(-w0)}C${f(x0 + 3)} ${f(-w0 * 0.5)} ${f(x0 + 3)} ${f(w0 * 0.5)} ${f(x0)} ${f(w0)}L${f(x1)} ${f(w1)}C${f(x1 + 3.6)} ${f(w1 * 0.5)} ${f(x1 + 3.6)} ${f(-w1 * 0.5)} ${f(x1)} ${f(-w1)}Z`, m), { form: barrel(a, w, 14.4, 11), bevel: 1.5, lip: 1.4, z: 16 + (n - i), step: 1, drop: 0.7 });
      out += rivet(...(put(m, x0 + L / n - 0.4, 0) as [number, number]), 0.66);
    }
    return out;
  }).join('');

  // ---- as ombreiras: couro cozido em três lâminas, com cravos
  const CAP = 'M125 203C121 192 109 187 97.6 189.4C84.6 192.4 77 202.4 76 214.4C86.6 209 100 207.4 114.4 211C120 208.6 124 206 125 203Z';
  const LAMES = ['M76 211.4C86.4 206 100 204.6 115 209L113 222C100 218 87.4 218.6 76.4 224.8C74.8 220.6 75 215.6 76 211.4Z', 'M76.8 221.6C87.4 216.2 99.4 215.4 112.8 219.6L109.4 233C98 229 88 229.8 79 235.4C77 231 76.2 226.4 76.8 221.6Z'];
  const SPIKES = [[[85.4, 197.6], [77.4, 184]], [[97, 192.4], [93.6, 176.4]], [[109.6, 193], [110.4, 180]]] as const;
  const spikes = SPIKES.map(([a, b]) => { const t = thorn(a as Pt, b as Pt, 3); const look: PlateLook = { metal: STEEL, form: barrel(a as Pt, b as Pt, 3.6, 0.8), bevel: 0.7, z: 30, step: 0.9, drop: 0.5 }; return pair(t.spike, look) + pair(t.foot, { ...look, form: dome(a as Pt, [6, 5], 2.4) }); }).join('');
  const pauldrons =
    pair(LAMES[1]!, { form: dome([96, 218], [30, 34], 18), bevel: 2.4, lip: 1.3, z: 14, drop: 0.8 }) + pair(LAMES[0]!, { form: dome([98, 210], [32, 34], 20), bevel: 2.4, lip: 1.3, z: 18, drop: 0.8 }) + spikes +
    pair(CAP, { form: dome([101, 208], [32, 27], 23), bevel: 2.6, lip: 1.4, z: 22, drop: 0.8 }) +
    [0, 1, 2].map((i) => { const y = [212, 222.6, 233.4][i]!; const d = `M${78.4 + i * 0.4} ${y - 1}C89 ${y - 6.4} 100 ${y - 6.8} ${111.4 - i * 1.6} ${y - 3.4}`; return stitch(d, 0.6) + stitch(mirror(d), 0.6); }).join('') + [[84, 216.4], [107.6, 212.8], [84, 227], [104, 223.8]].flatMap(([x, y]) => [rivet(x!, y!, 0.8), rivet(300 - x!, y!, 0.8)]).join('');

  // ---- a gola do capuz, em bico no peito, e o capuz
  const COWL = 'M126 168C119 180 111 190 102 197C108 206 118 211 129 213C136 220 143 227 150 235C157 227 164 220 171 213C182 211 192 206 198 197C189 190 181 180 174 168Z';
  const wrap = (x: number, y: number): number => Math.hypot((x - 150) * 0.84, (y - 156) * (y > 156 ? 0.92 : 1));
  const cowl = fabric({
    id: `${P}-gola`, d: COWL, box: [100, 166, 200, 237], scene: SCENE,
    height: (x, y) => pleat(wrap(x, y) * 0.4 + Math.sin((x - 150) / 12) * 0.9) * 3.8 + pleat((x - 150) / 9 + 0.5) * 1.2 + Math.cos((x - 150) / 38) * 9,
    tint: (x, y) => { const k = (0.24 + 0.76 * clamp(pleat(wrap(x, y) * 0.4 + Math.sin((x - 150) / 12) * 0.9) * 1.35 - 0.15)) * (0.45 + 0.55 * clamp((wrap(x, y) - 26) / 14)); return [0.078 * k, 0.056 * k, 0.064 * k]; },
    step: 1.3, haze: `${P}-linho`,
  });
  defs0 += cowl.defs;
  const HOOD = 'M150 109C143 111.6 136.6 117 131.6 123.6C124.6 132 121.6 141 120.8 150C120 160 119.6 168 115.6 176C113.6 181 110.6 185.6 107.6 189.4C118 199 133 204 150 204C167 204 182 199 192.4 189.4C189.4 185.6 186.4 181 184.4 176C180.4 168 180 160 179.2 150C178.4 141 175.4 132 168.4 123.6C163.4 117 157 111.6 150 109Z';
  const fold = (x: number, y: number): number => Math.hypot((x - 150) * 1.08, (y - 158) * (y < 158 ? 0.92 : 0.5)) * 0.46 + Math.sin(y / 17 + (x < 150 ? 0 : 2)) * 0.6;
  const deep = (x: number, y: number): number => clamp((y - 126) / 30) * (0.7 + 0.3 * clamp((y - 156) / 30));
  const hood = fabric({
    id: `${P}-capuz`, d: HOOD, box: [106, 107, 194, 206], scene: SCENE,
    height: (x, y) => dome([150, 160], [40, 52], 34)(x, y) + pleat(fold(x, y)) * 5 * deep(x, y) - Math.abs(x - 150) * 0.12,
    tint: (x, y) => { const k = 0.3 + 0.7 * (1 - deep(x, y) * (1 - clamp(pleat(fold(x, y)) * 1.5 - 0.35))); return [0.082 * k, 0.058 * k, 0.066 * k]; },
    step: 1.2, haze: `${P}-linho`,
  });
  defs0 += hood.defs;
  const MOUTH = 'M150 121.6C142 125.4 134.6 134 132.4 146C130.8 158 132.6 172 138 184C141.4 190 146 193.4 150 194.6C154 193.4 158.6 190 162 184C167.4 172 169.2 158 167.6 146C165.4 134 158 125.4 150 121.6Z';
  const RIM: readonly Pt[] = [[150, 205], [141.6, 199], [135, 188.6], [131, 175], [130, 160], [130.6, 146], [134.6, 133.4], [141.4, 124.6], [150, 119.4], [158.6, 124.6], [165.4, 133.4], [169.4, 146], [170, 160], [169, 175], [165, 188.6], [158.4, 199], [150, 205]];
  const rimKs = spine(RIM, 64);
  const brim = plate(ribbon(rimKs, (u) => 2 + 1.3 * Math.sin(Math.PI * u) ** 2 + 0.36 * Math.sin(u * 23) + 0.3 * Math.sin(u * 41 + 1)), { metal: { tint: [0.1, 0.07, 0.078], matte: 1 }, form: add(rod(rimKs, () => 4.2), (x, y) => Math.sin(Math.atan2(x - 150, 150 - y) * 9 + 0.6) * 1), bevel: 0.9, z: 34, step: 1, drop: 0.85, fall: [0, 1.4] });

  // ---- o rosto no fundo do capuz, a máscara de pano e os olhos
  const EYES: readonly Pt[] = [[142.9, 158.4], [157.1, 158.4]];
  const face = clay({ mid: [150, 160], zoom: 3.4, at: place(150, 157.6, 0, 0.94), join: 1.6, fold: 4, parts: faceParts, creases: faceCreases });
  const glowLamps = EYES.map(([x, y]) => ({ at: [x, y, 22] as Vec, color: [3.2, 0.34, 0.1] as Vec, reach: 7, wrap: 0.1, shadow: 0 }));
  const faceArt = flesh(face, {
    id: `${P}-rosto`,
    lamps: [...glowLamps, { dir: [-0.3, -0.5, 0.8], color: [0.08, 0.06, 0.07], wrap: 0, shadow: 0.8 }],
    ambient: [0.012, 0.007, 0.009], tint: () => linearOf('#a87a68'), haze: `${P}-junta`, step: 1, fine: 6,
  });
  const MASK = 'M132 162.6C137 164.6 143 164.4 147.4 162C149 161 151 161 152.6 162C157 164.4 163 164.6 168 162.6C168 172 165.4 182 160.6 189C157.4 193 153.6 195.6 150 196.6C146.4 195.6 142.6 193 139.4 189C134.6 182 132 172 132 162.6Z';
  const cloth = (x: number, y: number): number => (y - 163) * 0.42 + Math.abs(x - 150) * 0.16 + Math.sin(x / 5) * 0.4;
  const mask = fabric({
    id: `${P}-mascara`, d: MASK, box: [130, 160, 170, 198], scene: { ...SCENE, glows: [...SCENE.glows!, ...EYES.map(([x, y]) => ({ at: [x, y, 24] as Vec, color: [6, 0.7, 0.3] as Vec, reach: 8 }))] },
    height: (x, y) => dome([150, 172], [22, 30], 16)(x, y) + 5 * Math.exp(-(((x - 150) / 4) ** 2)) * clamp((184 - y) / 16) + pleat(cloth(x, y)) * 2.2,
    tint: (x, y) => { const k = (0.3 + 0.7 * clamp(pleat(cloth(x, y)) * 1.5 - 0.4)) * (0.5 + 0.5 * clamp((y - 164) / 12)) * (1 - 0.75 * clamp((Math.abs(x - 150) - 9) / 9)); return [0.56 * k, 0.03 * k, 0.044 * k]; },
    step: 0.95, haze: `${P}-junta`,
  });
  defs0 += mask.defs;
  const EYE = 'M137.4 155.6C140.4 156 144.4 157.6 147.4 160.8C144.2 161.6 139.6 160.6 137.4 155.6Z';
  const eyes = EYE + mirror(EYE);
  const gaze =
    el(eyes, `fill="#ff1c0c" stroke="#ff1c0c" stroke-width="7" stroke-opacity=".55" fill-opacity=".8" filter="url(#${P}-b3)" style="mix-blend-mode:screen"`) + el(eyes, `fill="#ff2a10" stroke="#ff2a10" stroke-width="1.6" filter="url(#${P}-b1)"`) + el(eyes, `fill="url(#${P}-olho)" filter="url(#${P}-b05)"`) + el('M135.6 154C140 154 144.6 155.8 148.8 160.4', 'fill="none" stroke="#0a0102" stroke-width="1.1" stroke-opacity=".85"') + el('M164.4 154C160 154 155.4 155.8 151.2 160.4', 'fill="none" stroke="#0a0102" stroke-width="1.1" stroke-opacity=".85"') +
    EYES.map(([x, y]) => `<circle cx="${f(x + (x < 150 ? 0.6 : -0.6))}" cy="${f(y + 0.2)}" r="0.9" fill="#fff4d0" fill-opacity=".9"/>`).join('');
  const dark = (x: number, y: number, k: number): string => { const edge = clamp((Math.abs(x - 150) - 8) / 10); const c = blend(linearOf('#0a0507'), blend(linearOf('#3a262c'), linearOf('#8a2a20'), 1 - edge), k); const v = 0.25 + 0.75 * clamp((y - 134) / 24); return hexOf([c[0] * v, c[1] * v, c[2] * v]); };
  const strays: readonly (readonly Pt[])[] = [
    [[146, 125], [139, 133], [136.6, 145], [138.4, 156], [136.4, 169]], [[148, 124], [143, 134], [140.6, 146], [142.6, 153]], [[143, 128], [136, 138], [134.4, 152], [135.6, 164], [133.4, 176]], [[152, 124], [159, 132], [163.6, 144], [162.6, 157], [165, 171]], [[150, 124], [154, 133], [160, 141], [161, 150]], [[156, 128], [163.6, 138], [166, 151], [164.8, 163]],
  ];
  const hair = tress(43, strays.map((path, i) => ({ path, w: [1.7, 1.3, 1.5, 1.7, 1.2, 1.4][i]! })), dark, { strands: 3, width: 0.4 });
  const cave = el(MOUTH, 'fill="#030102"') + `<g clip-path="url(#${P}-vao)">${faceArt}${mask.body}${el(MOUTH, `fill="url(#${P}-sombra)"`)}${hair}</g>` + gaze;

  const clasp = plate(disc(150, 203.6, 5), { metal: STEEL, form: dome([150, 203.6], [6, 6], 4), bevel: 1.2, z: 38, step: 0.85, drop: 0.85 }) + el(disc(150, 203.6, 2.1), 'fill="#5a0610" stroke="#0a0204" stroke-width=".6"') + el(disc(149.4, 202.9, 0.6), 'fill="#ff9a8a"');

  // ---- o lenço, solto para a direita
  const scarf = flow('lenco', [[172, 184], [190, 181], [208, 172], [224, 165], [240, 167], [254, 161]], (u) => 5 + 4.4 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.06)), 9, { shade: (x) => 0.75 + 0.25 * clamp((x - 176) / 20), back: 0.85, step: 1.15 });

  // ---- as lâminas curvas, com o fio para dentro e o dorso serrilhado para fora
  const profile = ramp([[0, 5.6], [0.05, 8], [0.3, 11.4], [0.55, 10.4], [0.8, 6.6], [0.93, 3], [1, 0.2]]);
  const blade = (m: Matrix, c2: Pt, tip: Pt, seed: number): { art: string; cast: string } => {
    const [b, c1] = [put(m, 0, 18), put(m, 0, 46)];
    const N = 130;
    const at = (u: number): Pt => [0, 1].map((i) => (1 - u) ** 3 * b[i]! + 3 * (1 - u) ** 2 * u * c1[i]! + 3 * (1 - u) * u * u * c2[i]! + u ** 3 * tip[i]!) as unknown as Pt;
    const inward = b[0] < 150 ? 1 : -1;
    const ks: Edge[] = Array.from({ length: N + 1 }, (_, i) => { const u = i / N; const [p, a, z] = [at(u), at(Math.max(0, u - 0.004)), at(Math.min(1, u + 0.004))]; const l = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1; return { p, u, w: profile(u), n: [(-(z[1] - a[1]) / l) * inward, ((z[0] - a[0]) / l) * inward] as Pt }; });
    const e = (k: Edge, q: number): Pt => [k.p[0] + k.n[0] * q, k.p[1] + k.n[1] * q];
    const tooth = (u: number): number => { if (u < 0.13 || u > 0.8) return 0; const t = ((u - 0.13) / 0.67) * 13; return 3 * (t % 1) ** 1.5 * (1 - 0.45 * u); };
    const edge = ks.map((k) => e(k, k.w * 0.56));
    const back = ks.map((k) => e(k, -(k.w * 0.44 + tooth(k.u))));
    const d = line([...edge, ...back.reverse()]) + 'Z';
    const form: Height = (x, y) => { let [best, k] = [1e9, ks[0]!]; for (let i = 0; i < ks.length; i += 3) { const c = ks[i]!; const q = (x - c.p[0]) ** 2 + (y - c.p[1]) ** 2; if (q < best) [best, k] = [q, c]; } const q = ((x - k.p[0]) * k.n[0] + (y - k.p[1]) * k.n[1]) / Math.max(1, k.w); return q > 0.14 ? -(q - 0.14) * k.w * 0.7 : q > -0.16 && k.u < 0.74 ? -1.1 * Math.sin(((q + 0.16) / 0.3) * Math.PI) : -Math.max(0, -q - 0.16) * k.w * 0.24; };
    const q = rng(seed);
    const wet = ks.filter((k) => k.u < 0.56);
    const run = fbm(seed, 3);
    const blood = line([...wet.map((k) => e(k, k.w * 0.57)), ...[...wet].reverse().map((k) => e(k, k.w * (0.5 - (0.1 + 0.34 * clamp(run(k.u * 9, 2) + 0.45)) * clamp((0.56 - k.u) / 0.1))))]) + 'Z';
    defs0 += `<clipPath id="${P}-sangue${seed}"><path d="${blood}"/></clipPath>`;
    const gleam = wet.filter((k) => k.u > 0.04 && run(k.u * 14, 7) > 0.02);
    let shineD = '';
    gleam.forEach((k, i) => { const [x, y] = e(k, k.w * 0.42); shineD += `${i && k.u - gleam[i - 1]!.u < 0.01 ? 'L' : 'M'}${f(x)} ${f(y)}`; });
    const cut = line(edge.slice(4));
    const T = (s: string): string => move(s, m);
    let cord = '';
    for (let y = -18; y < 15; y += 3) cord += `M-3.9 ${f(y)}C-1.4 ${f(y + 1.5)} 1.4 ${f(y + 2.3)} 3.9 ${f(y + 1.9)}`;
    const [gA, gB] = [put(m, 0, 12), put(m, 0, 24)];
    const art =
      plate(d, { metal: STEEL, form, bevel: 0.7, lip: 0.7, z: 20, step: 0.95, drop: 0 }) +
      el(line([...ks.filter((k) => k.u > 0.05 && k.u < 0.76).map((k) => e(k, k.w * (-0.02 + 0.055 * clamp((0.76 - k.u) / 0.2)))), ...ks.filter((k) => k.u > 0.05 && k.u < 0.76).reverse().map((k) => e(k, k.w * (-0.02 - 0.055 * clamp((0.76 - k.u) / 0.2))))]) + 'Z', 'fill="#14080b" fill-opacity=".72"') + el(line(ks.filter((k) => k.u > 0.02 && k.u < 0.97).map((k) => e(k, k.w * 0.14))), 'fill="none" stroke="#ffe0d8" stroke-width=".45" stroke-opacity=".55"') +
      el(blood, 'fill="#6a0410"') + `<g clip-path="url(#${P}-sangue${seed})">${el(blood, 'fill="none" stroke="#26000a" stroke-width="2.2" stroke-opacity=".75"')}${el(line(wet.map((k) => e(k, k.w * 0.4))), `fill="none" stroke="#c8202c" stroke-width="1.3" stroke-opacity=".7" filter="url(#${P}-b05)"`)}</g>` + el(shineD, `fill="none" stroke="#ff7a6e" stroke-width=".55" stroke-linecap="round" stroke-opacity=".8"`) + el(cut, 'fill="none" stroke="#ffd9cc" stroke-width=".7" stroke-opacity=".9"') +
      el(T('M-3.7 -20L3.7 -20L4 16L-4 16Z'), `fill="#1a0c10" stroke="#040102" stroke-width=".8"`) + el(T(cord), 'fill="none" stroke="#050203" stroke-width="1.5"') + el(T(cord), 'fill="none" stroke="#8a4a50" stroke-width=".7"') +
      plate(T('M-9.6 13C-5 16.4 5 16.4 9.6 13L12 17.6C6.6 22.6 -6.6 22.6 -12 17.6Z'), { metal: STEEL, form: barrel(gA, gB, 14, 14, 0.4), bevel: 1.2, lip: 1, z: 28, step: 0.9, drop: 0.8 }) +
      plate(T('M-4.8 -18.4C-2 -17.4 2 -17.4 4.8 -18.4L4.6 -23C3 -25.4 1.4 -28.4 0 -33.6C-1.4 -28.4 -3 -25.4 -4.6 -23Z'), { metal: STEEL, form: barrel(put(m, 0, -17), put(m, 0, -34), 5.4, 1), bevel: 0.9, z: 28, step: 0.85, drop: 0.8 });
    // O sangue que se solta do fio e do pomo.
    let drip = '';
    const pom = put(m, 0, -33);
    for (const [x, y, s] of [[pom[0], pom[1] + 5, 1], [pom[0] + 0.4, pom[1] + 21 + between(q, -2, 2), 1.15], [pom[0] - 0.3, pom[1] + 44, 0.9], [b[0], b[1] + 14, 1], [b[0] + 0.5, b[1] + 37 + between(q, -3, 3), 0.8]] as const) drip += `<path d="M${f(x)} ${f(y - 4.6 * s)}C${f(x + 0.6 * s)} ${f(y - 1.6 * s)} ${f(x + 1.7 * s)} ${f(y - 0.6 * s)} ${f(x + 1.7 * s)} ${f(y + 0.8 * s)}C${f(x + 1.7 * s)} ${f(y + 3 * s)} ${f(x - 1.7 * s)} ${f(y + 3 * s)} ${f(x - 1.7 * s)} ${f(y + 0.8 * s)}C${f(x - 1.7 * s)} ${f(y - 0.6 * s)} ${f(x - 0.6 * s)} ${f(y - 1.6 * s)} ${f(x)} ${f(y - 4.6 * s)}Z" fill="#a00a18"/><circle cx="${f(x - 0.5 * s)}" cy="${f(y + 0.5 * s)}" r="${f(0.5 * s)}" fill="#ffb0a0"/>`;
    return { art: art + drip, cast: d };
  };
  const [bladeL, bladeR] = [blade(ML, [10, 232], [47, 135], 71), blade(MR, [291, 226], [256, 131], 72)];

  // ---- as mãos fechadas nos cabos
  const fist = (id: string, at: Pt, s: 1 | -1, deg: number): ReturnType<typeof gloves> => gloves(`${P}-${id}`, {
    fists: [{ at, side: s, deg, s: 0.92 }], mid: at,
    lamps: [
      { dir: [s < 0 ? 0.62 : -0.62, -0.7, 0.16], color: [3.4, 0.66, 0.34], wrap: 0, gloss: 0.4, shine: 12, shadow: 0.6, glint: [1.4, 0.4, 0.3] },
      { dir: [-0.46, -0.42, 0.74], color: [0.62, 0.52, 0.6], wrap: 0, gloss: 0.5, shine: 16, shadow: 0.5 },
      { dir: [-0.3, 0.8, 0.4], color: [0.2, 0.3, 0.54], wrap: 0, shadow: 0.3 },
    ],
    ambient: [0.05, 0.042, 0.054], tint: linearOf('#2e2022'), haze: `${P}-junta`, step: 0.85,
  });
  const wrists = [ML, MR].map((m) => { const T = (d: string): string => move(d, m); const [a, b] = [put(m, -33, 0), put(m, -12, 0)]; return plate(T('M-33 -11C-30 -6 -30 6 -33 11C-26 10.6 -19.6 9.4 -14.2 8.2C-12 4 -12 -4 -14.2 -8.2C-19.6 -9.4 -26 -10.6 -33 -11Z'), { metal: { ...HIDE, tint: [0.1, 0.066, 0.068] }, form: barrel(a, b, 12.4, 9), bevel: 1.4, lip: 1.4, z: 26, step: 0.95, drop: 0.85 }) + plate(T('M-20.4 -9.2C-18 -4.6 -18 4.6 -20.4 9.2L-17 8.8C-14.8 4.4 -14.8 -4.4 -17 -8.8Z'), { metal: STRAP, form: barrel(a, b, 13, 9.6), bevel: 0.7, z: 30, step: 0.9, drop: 0.7 }) + rivet(...(put(m, -17.2, 0) as [number, number]), 0.8); }).join('');
  const [handL, handR] = [fist('me', HL, -1, DL), fist('md', HR, 1, DR)];

  // ---- o fundo: a lua, as torres em ruína, os corvos e a névoa
  const puffs: Puff[] = [];
  const q = rng(441);
  for (let i = 0; i < 46; i++) { const x = between(q, -10, 310); const far = Math.abs(x - 150) / 150; puffs.push([x, between(q, 268, 326) - far * 16, between(q, 13, 28)]); }
  for (const [x, y, s] of [[70, 214, 9], [84, 211, 11], [100, 214, 8], [208, 206, 8], [222, 203, 10], [238, 206, 9], [250, 209, 6]] as const) puffs.push([x, y, s]);
  const fog = cloud({
    seed: 44, puffs, box: [-4, 190, 304, 344],
    suns: [{ at: [MOON[0], MOON[1], -10], color: [4.6, 0.62, 0.34], reach: 80 }, { dir: [0, -0.8, 0.5], color: [0.22, 0.05, 0.06] }],
    ambient: [0.05, 0.012, 0.017], tint: (x, y) => { const k = 0.36 * (1 - 0.6 * clamp((y - 290) / 50)) * (1 - 0.35 * clamp((x - 196) / 60) * clamp((y - 280) / 24)); return [k * 0.9, k * 0.5, k * 0.55]; }, warp: 7, curl: 1.1, step: 3.3, haze: `${P}-nuvem`,
  });
  const tower = (x: number, w: number, top: number, seed: number, jag: number): { shape: string; lit: string } => {
    const t = rng(seed);
    const [a, b] = [x - w / 2, x + w / 2];
    const near = x < 150 ? 1 : -1;
    let d = `M${f(a - 1)} 350L${f(a)} ${f(top + between(t, 2, jag))}`;
    for (let i = 1; i < 6; i++) { const px = a + (w * i) / 6; d += `L${f(px - between(t, 0, 1.2))} ${f(top + between(t, 0, jag))}L${f(px)} ${f(top + between(t, 0, jag))}`; }
    const right = top + between(t, 0, jag * 0.7);
    d += `L${f(b)} ${f(right)}L${f(b + 1)} 350Z`;
    let lit = '';
    const edge = near > 0 ? b : a;
    for (let y = top + jag; y < 290; y += between(t, 6, 13)) lit += `M${f(edge - near * 0.3)} ${f(y)}l0 ${f(between(t, 3, 8))}`;
    return { shape: d, lit };
  };
  const ruin = [tower(30, 24, 186, 11, 18), tower(55, 13, 226, 12, 11), tower(7, 16, 212, 13, 14), tower(270, 24, 180, 14, 18), tower(244, 13, 222, 15, 11), tower(294, 16, 206, 16, 14)];
  const lancet = (x: number, y: number, w: number, h: number): string => `M${x - w} ${y}L${x - w} ${y - h}Q${x} ${y - h - w * 1.9} ${x + w} ${y - h}L${x + w} ${y}Z`;
  const WINDOWS = lancet(25.6, 226, 2, 9) + lancet(34, 226, 2, 9) + lancet(266, 220, 2, 9) + lancet(274.4, 220, 2, 9) + lancet(55, 252, 1.6, 6) + lancet(244, 248, 1.6, 6);
  let courses = '';
  for (const [x, w, y0] of [[30, 24, 208], [270, 24, 202], [55, 13, 242], [244, 13, 238], [7, 16, 230], [294, 16, 224]] as const) for (let y = y0, j = 0; y < 286; y += 6, j++) { courses += `M${f(x - w / 2)} ${y}L${f(x + w / 2)} ${y}`; for (let i = 0; i < 3; i++) courses += `M${f(x - w / 2 + (w / 3) * (i + (j % 2 ? 0.3 : 0.8)))} ${y}l0 6`; }
  const shapes = ruin.map((t) => t.shape).join('');
  defs0 += `<clipPath id="${P}-ruina"><path d="${shapes}"/></clipPath>`;
  const ruins = el(shapes, 'fill="#120407"') + `<g clip-path="url(#${P}-ruina)">${el(courses, 'fill="none" stroke="#3a1014" stroke-width=".6"')}</g>` + el(WINDOWS, 'fill="#8a1c18"') + el(ruin.map((t) => t.lit).join(''), 'fill="none" stroke="#ff7a58" stroke-width=".8" stroke-opacity=".5"');
  /** Um corvo em voo: o corpo, a cabeça com o bico, a cauda em leque e as asas com as penas soltas. `lift` diz a que altura vão as pontas. */
  const crow = (x: number, y: number, s: number, deg: number, lift: number): string => {
    const wing = (k: 1 | -1): string => { const X = (v: number): string => f(v * k); const U = (v: number): string => f(v - lift); return `M${X(1)} -1.2C${X(4)} ${U(-3)} ${X(8)} ${U(-5)} ${X(13)} ${U(-4)}L${X(17.4)} ${U(-1)}L${X(13.6)} ${U(-1.4)}L${X(16)} ${U(1.6)}L${X(11.6)} ${U(0.2)}L${X(13)} ${U(3.4)}L${X(8.6)} ${U(1.4)}C${X(6)} ${f(1.4 - lift * 0.4)} ${X(3.4)} 1.4 ${X(1)} 2Z`; };
    return move(`M0 -4.6L1 -3.4C2 -2 2 2 1 5L2.6 9.4L0.8 8.6L0 10L-0.8 8.6L-2.6 9.4L-1 5C-2 2 -2 -2 -1 -3.4Z` + wing(1) + wing(-1), place(x, y, deg, s));
  };
  const crows = crow(111, 128, 0.62, 64, 3) + crow(196, 122, 0.5, -58, 4) + crow(224, 146, 0.7, -70, 2) + crow(66, 178, 0.55, 74, 4) + crow(207, 137, 0.36, -64, 1) + crow(98, 140, 0.36, 60, 2);
  let rays = '';
  for (let i = 0; i < 12; i++) { const a = between(q, 0, Math.PI * 2); const d = between(q, 18, 74); const [x, y, s] = [MOON[0] + Math.cos(a) * d, MOON[1] + Math.sin(a) * d, between(q, 2.4, 9) * (1 - d / 130)]; rays += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s)}" ry="${f(s * 0.9)}" fill="#6a0c0c" fill-opacity=".32"/><path d="M${f(x - s)} ${f(y)}C${f(x - s)} ${f(y + s * 1.2)} ${f(x + s)} ${f(y + s * 1.2)} ${f(x + s)} ${f(y)}" fill="none" stroke="#ffb898" stroke-width="${f(0.5 + s * 0.06)}" stroke-opacity=".4"/>`; }

  const defs = `
${blurs(P)}
${zones.defs}${dust.defs}${smith.defs()}${defs0}${handL.defs}${handR.defs}
<clipPath id="${P}-vao"><path d="${MOUTH}"/></clipPath><clipPath id="${P}-disco"><circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON[2]}"/></clipPath>
${linear(`${P}-ceu`, [0, 0], [0, 420], [[0, '#050103'], [0.3, '#170408'], [0.52, '#34080c'], [0.72, '#22060a'], [1, '#080204']])}
${radial(`${P}-lua`, [140, 162], 104, [[0, '#ffa866'], [0.34, '#fb6a34'], [0.74, '#cc2a16'], [1, '#7a0f0c']])}
${radial(`${P}-halo`, [MOON[0], MOON[1]], 190, [[0, '#ff5a36', 0.6], [0.43, '#e0301e', 0.5], [0.6, '#8a1012', 0.24], [1, '#8a1012', 0]])}
${radial(`${P}-olho`, [150, 158], 14, [[0, '#ff7a30'], [0.5, '#ffd890'], [1, '#ff3a18']])}
${linear(`${P}-sombra`, [0, 122], [0, 196], [[0, '#020001', 0.96], [0.34, '#020001', 0.9], [0.52, '#020001', 0.24], [0.8, '#020001', 0.3], [1, '#020001', 0.7]])}
${radial(`${P}-perto`, [MOON[0], MOON[1]], 128, [[0, '#fff'], [0.62, '#fff'], [0.86, '#fff', 0.34], [1, '#fff', 0]])}
${radial(`${P}-longe`, [MOON[0], MOON[1]], 220, [[0, '#fff'], [0.5, '#fff', 0.95], [0.78, '#fff', 0.55], [1, '#fff', 0]])}
<mask id="${P}-m-perto" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-perto)"/><rect width="300" height="420" fill="url(#${P}-apaga)"/></mask>
${linear(`${P}-apaga`, [0, 168], [0, 196], [[0, '#000', 0], [1, '#000', 1]])}
<mask id="${P}-m-longe" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-longe)"/></mask>
${radial(`${P}-quieto`, [246, 352], 88, [[0, '#050103', 0.55], [0.62, '#050103', 0.36], [1, '#050103', 0]])}
${linear(`${P}-chao`, [0, 326], [0, 420], [[0, '#16060a', 0], [0.5, '#12050a', 0.7], [1, '#080306', 0.96]])}
<filter id="${P}-pano" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".95"/></filter>
<filter id="${P}-linho" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".68"/></filter>
<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="-10" y="180" width="320" height="170" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="2"/></filter>
<filter id="${P}-mares" filterUnits="userSpaceOnUse" x="60" y="86" width="180" height="180" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".021" numOctaves="5" seed="14"/><feColorMatrix type="matrix" values="0 0 0 0 .34  0 0 0 0 .02  0 0 0 0 .03  2.8 0 0 0 -1.2"/></filter>
<filter id="${P}-crosta" filterUnits="userSpaceOnUse" x="60" y="86" width="180" height="180" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="4" seed="9"/><feDiffuseLighting surfaceScale="3.4" lighting-color="#fff"><feDistantLight azimuth="225" elevation="48"/></feDiffuseLighting></filter>
<filter id="${P}-bruma" filterUnits="userSpaceOnUse" x="0" y="290" width="300" height="130" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".009 .034" numOctaves="4" seed="23"/><feColorMatrix type="matrix" values="0 0 0 0 .36  0 0 0 0 .07  0 0 0 0 .09  2.4 0 0 0 -.86"/></filter>
${linear(`${P}-sobe`, [0, 330], [0, 420], [[0, '#fff', 0], [0.55, '#fff', 0.8], [1, '#fff']])}
<mask id="${P}-m-bruma" maskUnits="userSpaceOnUse" x="0" y="290" width="300" height="130"><rect y="290" width="300" height="130" fill="url(#${P}-sobe)"/></mask>
${([['volta', '<feMorphology in="a" operator="erode" radius="1.1" result="b"/>', '#ffa878', 1], ['alto', '<feFlood x="0" y="0" width="150" height="440" result="m0"/><feFlood x="150" y="0" width="150" height="440" result="m1"/><feOffset in="a" dx="-1.5" dy="1.4" result="o0"/><feOffset in="a" dx="1.5" dy="1.4" result="o1"/><feComposite in="o0" in2="m0" operator="in" result="p0"/><feComposite in="o1" in2="m1" operator="in" result="p1"/><feMerge result="b"><feMergeNode in="p0"/><feMergeNode in="p1"/></feMerge>', '#ff8a58', 1]] as const).map(([k, how, c, o]) => `<filter id="${P}-beira-${k}" primitiveUnits="userSpaceOnUse" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceAlpha" result="a"><feFuncA type="linear" slope="14" intercept="-13"/></feComponentTransfer>${how}<feComposite in="a" in2="b" operator="out"/><feGaussianBlur stdDeviation=".45"/><feComposite in2="a" operator="in" result="c"/><feFlood flood-color="${c}" flood-opacity="${o}"/><feComposite in2="c" operator="in"/></filter>`).join('')}`;

  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-halo)"/><circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON[2]}" fill="url(#${P}-lua)"/>` +
    `<g clip-path="url(#${P}-disco)"><rect x="60" y="86" width="180" height="180" filter="url(#${P}-mares)" opacity=".66"/><rect x="60" y="86" width="180" height="180" filter="url(#${P}-crosta)" opacity=".2" style="mix-blend-mode:overlay"/><g filter="url(#${P}-b1)" opacity=".7">${rays}</g></g>` + el(crows, 'fill="#0a0204"');
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, ruins + fog + zones.body);

  // ---- a figura, com a beira que a lua acende
  let layer = 0;
  /** Um grupo com a beira acesa: em volta toda perto da lua, só por cima longe dela. */
  const lit = (d: string, o = 1, ring = false): string => { const id = `${P}-luz${layer++}`; return `<g id="${id}">${d}</g><g opacity="${o}">${ring ? `<g mask="url(#${P}-m-perto)"><use href="#${id}" filter="url(#${P}-beira-volta)"/></g>` : ''}<g mask="url(#${P}-m-longe)"><use href="#${id}" filter="url(#${P}-beira-alto)"/></g></g>`; };
  const cast = (d: string, o = 0.8): string => el(d, `transform="translate(0 2.4)" fill="#020001" fill-opacity="${o}" filter="url(#${P}-b2)"`);
  const corpo =
    lit(cape.body) + lit(scarf, 0.7, true) + soft('M104 208L196 208L200 300L206 424L94 424L100 300Z', '#020001', 0.8, 'b6') + lit(legs, 0.8) + torso + `<g clip-path="url(#${P}-tronco)">${beltB}${beltA}</g>` + knives + buckle + cast(SASH) + lit(tailB, 0.5) + tailA + sash.body + knot + lit(sleeves) + lit(pauldrons, 1, true) +
    cast(COWL) + lit(cowl.body) + `<g transform="translate(0 4)">${lit(cast(HOOD, 0.6) + hood.body, 1, true)}${cave}${brim}${clasp}</g>`;
  const handArt = (h: ReturnType<typeof gloves>): string => el(h.outline, `transform="translate(0 2)" fill="#000" fill-opacity=".8" filter="url(#${P}-b1)"`) + lit(h.body, 0.8);
  const detalhe = lit(bracers) + cast(bladeL.cast + bladeR.cast, 0.6) + lit(bladeL.art + bladeR.art, 0.8) + handArt(handL) + handArt(handR) + wrists;
  const figura = group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe);

  const primeiroPlano = `<rect y="326" width="300" height="94" fill="url(#${P}-chao)"/><g mask="url(#${P}-m-bruma)"><rect y="290" width="300" height="130" filter="url(#${P}-bruma)" opacity=".85"/></g><rect x="150" y="260" width="150" height="160" fill="url(#${P}-quieto)"/>`;
  let motes = '';
  for (let i = 0; i < 60; i++) { const [x, y] = [between(r, 12, 288), between(r, 100, 404)]; if (inCalmZone(x, y) || (Math.abs(x - 150) < 46 && y > 104) || (Math.abs(x - 150) < 100 && y > 186)) continue; motes += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 0.9))}" fill="${i % 3 ? '#ff7a58' : '#5a1a1c'}" fill-opacity="${f(between(r, 0.4, 0.9))}"/>`; }
  return { defs, fundo, figura, primeiroPlano, efeitos: motes + dust.body };
}

export const assassino: CardSpec = {
  deck: 'humano',
  file: '04-assassino',
  key: '04',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'Um assassino encapuzado de olhos vermelhos acesos, curvado para o bote, com uma lâmina longa e curva ensanguentada em cada mão, contra a lua de sangue.',
  draw,
};
