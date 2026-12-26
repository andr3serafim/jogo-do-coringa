/**
 * Humano 6, o Rei Bárbaro (faixa 3: soberano de força descomunal). Visto de baixo, sentado no trono de pedra: os ombros vão de uma borda à
 * outra da carta e a cabeça fica pequena diante do tronco. Coroa de ouro com chifres enormes, o rosto todo na sombra da coroa, só as brasas
 * dos olhos acesas; barba ruiva trançada até o peito; o manto de pele com dois crânios de boi nos ombros; tatuagens nos braços. Os antebraços
 * vêm para a frente do corpo, e as duas mãos fecham no cabo do machado de lâmina dupla, uma sobre a outra, logo abaixo do pomo. Família de cor:
 * brasa e ouro sobre a pedra escura do salão.
 *
 * Uma luz manda: o braseiro, fora de quadro embaixo à esquerda. Ela sobe pelo braço, pelo peito e pelo queixo; o lado direito cai na sombra, com
 * só um fio frio na beira.
 */
import { between, blurs, f, group, inCalmZone, rng, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, fissure, linear, mirror, mix, move, off, place, radial, ramp, ribbon, spine, type Knot } from '../egito/comum.ts';
import { barrel, disc, dome, forge, gloves, type Metal, type Scene } from '../armadura.ts';
import { bulk, comb, contour, fur, hexOf, lighting, linearOf, limb, mass, tress, tufts, type Crease, type Lamp, type Lock, type Part, type Vec } from '../pelo.ts';
import { hide, wetLight, type WetLamp } from '../molhado.ts';
import { clay, faceCreases, faceParts, flesh } from '../escultura.ts';
import { fbm, stone } from '../natureza.ts';
import { blaze } from '../fogo.ts';

const P = 'h06';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---- as luzes
/** O braseiro, fora de quadro embaixo à esquerda: a luz sobe dele. */
const FIRE: Vec = [-6, 404, 58];
const EMBER: Vec = [4.6, 2.2, 0.86];
const COLD: Vec = [0.62, 0.8, 1.2];
const LAMPS: WetLamp[] = [
  { at: FIRE, color: EMBER, reach: 150, wrap: 0.12, gloss: 0.3, shine: 16, shadow: 0.75, glint: [1.5, 0.8, 0.36] },
  { dir: [0.86, -0.42, 0.1], color: COLD, wrap: 0, tight: 2.6, shadow: 0, gloss: 0.1, shine: 12 },
];
const DARK: Vec = [0.062, 0.056, 0.075];
const SCENE: Scene = {
  sky: [0.07, 0.085, 0.13],
  ground: [0.34, 0.15, 0.06],
  horizon: 0.72,
  windows: [
    { dir: [-0.66, 0.42, 0.62], wide: 0.74, color: [1.9, 1.06, 0.48] },
    { dir: [0.74, -0.42, 0.52], wide: 0.86, color: [0.16, 0.21, 0.32] },
  ],
  glows: [{ at: [2, 396, 60], color: [3, 1.5, 0.6], reach: 120, hard: 3 }],
};
const STEEL: Metal = { tint: [1.02, 1.06, 1.14], matte: 0.08 };
const GOLD: Metal = { tint: [2.3, 1.36, 0.4], matte: 0.12, own: 0.8 };
const HIDE: Metal = { tint: [0.3, 0.13, 0.055], matte: 0.75, own: 0.5 };

// ---- o corpo, em massas (z cresce para quem olha)
const L = (...pts: readonly (readonly [number, number, number, number])[]): Part => limb(pts);
const twin = (parts: readonly Part[]): Part[] => [...parts, ...parts.map((p): Part => p.map((m) => ({ at: [300 - m.at[0], m.at[1], m.at[2]] as Vec, r: m.r, deg: -(m.deg ?? 0) })))];
const TORSO: Part[] = [
  L([150, 172, 6, 17], [150, 206, 4, 25]),
  mass([150, 270, -14], [76, 78, 42]),
  ...twin([
    L([150, 196, 2, 20], [112, 212, 2, 22], [76, 226, 4, 24]),
    mass([117, 247, 16], [36, 25, 19], 8),
    L([88, 246, 2, 18], [90, 296, -2, 17], [106, 340, -6, 14]),
    mass([137, 286, 20], [13.4, 9.6, 9]),
    mass([137.6, 305, 19], [13, 9.4, 9]),
    mass([138.4, 324, 16], [12.4, 9.6, 9]),
    L([110, 286, 10, 10], [116, 306, 9, 10], [122, 328, 6, 10]),
  ]),
];
/** O braço esquerdo de quem olha: ombro, bíceps, tríceps, cotovelo e o antebraço que vem para a frente; `w` é o punho. */
const arm = (w: Pt, k: number): Part[] => {
  const at = (t: number, dx: number, dy: number): Pt => [38 + (w[0] - 38) * t + dx, 336 + (w[1] - 336) * t + dy];
  return [
    mass([52, 246, 12], [37, 36, 34], -20),
    L([46, 258, 26, 26], [36, 288, 34, 26.5], [37, 316, 40, 18]),
    L([32, 262, 6, 25], [22, 300, 12, 21], [27, 334, 26, 15]),
    mass([30, 343, 38], [16, 15, 15]),
    L([...at(-0.02, 0, -6), 46, 16], [...at(0.32, 0, -5), 62, 20.5 * k], [...at(0.68, 0, -2.4), 68, 15.4 * k], [...at(1, 0, 0), 68, 9.6]),
    L([...at(0, 0, 7), 44, 15], [...at(0.34, 0, 10), 54, 15.5 * k], [...at(0.7, 0, 5), 61, 11.6 * k], [...at(1, 0, 1), 66, 8.8]),
  ];
};
const flip = (ps: Part[]): Part[] => ps.map((p) => p.map((m) => ({ at: [300 - m.at[0], m.at[1], m.at[2]] as Vec, r: m.r, deg: -(m.deg ?? 0) })));
const HAND_L: Pt = [148.6, 312];
const HAND_R: Pt = [151.4, 286];
const WRIST_L: Pt = [113, 322];
const WRIST_R: Pt = [300 - 187, 297];

function draw() {
  const r = rng(606);
  const zones = calm(P, '#040306', 0.92, false, 'vmc');
  const dust = film(`${P}-grao`, 6, 0.12);
  const smith = forge(P, { scene: SCENE, metal: STEEL, from: 128, dent: 0.3, gold: ['#fff0b8', '#e0a040', '#7a4a14'], stone: ['#ffc4a8', '#d0202a', '#3a0408'] });
  const { plate, gold, gem } = smith;
  const soft = (d: string, c: string, o: number, blur: string): string => el(d, `fill="${c}" fill-opacity="${o}" filter="url(#${P}-${blur})"`);

  // ---- a pele
  const armsParts = [...arm(WRIST_L, 1), ...flip(arm(WRIST_R, 1))];
  const armFolds: Crease[] = [
    // A dobra do cotovelo e o sulco entre os músculos do antebraço.
    { line: [[70, 308], [52, 311], [34, 317], [21, 330]], width: 2.2, depth: 5 },
    { line: [[228, 294], [246, 303], [264, 314], [279, 330]], width: 2.2, depth: 5 },
    { line: [[56, 322], [80, 322], [104, 317]], width: 2, depth: 2.6 },
    { line: [[244, 316], [220, 309], [198, 299]], width: 2, depth: 2.6 },
    { line: [[24, 280], [24, 300], [28, 322]], width: 2.6, depth: 3.4 },
    { line: [[276, 280], [276, 300], [272, 322]], width: 2.6, depth: 3.4 },
    { line: [[48, 344], [72, 340], [98, 330]], width: 2.2, depth: 3 },
    { line: [[252, 340], [228, 330], [202, 312]], width: 2.2, depth: 3 },
    // Entre o deltoide e o bíceps.
    { line: [[70, 262], [56, 276], [40, 278], [22, 268]], width: 3, depth: 4.6 },
    { line: [[230, 262], [244, 276], [260, 278], [278, 268]], width: 3, depth: 4.6 },
  ];
  const arms = bulk(armsParts, { join: 5, fold: 7, creases: armFolds });
  const torsoFolds: Crease[] = [
    { line: [[150, 226], [150, 264], [150, 336]], width: 3, depth: 5 },
    ...[-1, 1].flatMap((s): Crease[] => [295.6, 314.6].map((y) => ({ line: [[150 + s * 24, y - 1], [150 + s * 13, y + 1.4], [150 + s * 2, y - 0.6]], width: 2, depth: 4 }))),
    ...[-1, 1].map((s): Crease => ({ line: [[150 + s * 26, 276], [150 + s * 27, 300], [150 + s * 24, 330]], width: 2.4, depth: 4 })),
    { line: [[86, 262], [104, 272], [128, 272], [146, 264]], width: 3, depth: 5 },
    { line: [[214, 262], [196, 272], [172, 272], [154, 264]], width: 3, depth: 5 },
  ];
  const trunk = bulk(TORSO, { join: 5, fold: 8, creases: torsoFolds });
  const whole = bulk([...TORSO, ...armsParts], { join: 7, fold: 8 });
  const SKIN = linearOf('#c98a62');
  const FLUSH = linearOf('#b4583a');
  const mottle = fbm(61, 4);

  const skin = (x: number, y: number): Vec => {
    const t = blend(SKIN, FLUSH, clamp(0.3 + mottle(x / 40, y / 40) * 0.5));
    const v = 1 + mottle(x / 4, y / 4) * 0.1;
    return [t[0] * v, t[1] * v, t[2] * v];
  };
  const paintSkin = (b: ReturnType<typeof bulk>, id: string, lamps: readonly WetLamp[], box: readonly [number, number, number, number], where: (x: number, y: number) => boolean): string => {
    const light = wetLight(b, lamps, DARK, whole);
    // À direita a luz do braseiro morre.
    const fade = (x: number): number => 1 - 0.5 * clamp((x - 150) / 130);
    return hide({ outline: contour(b, [-6, -6, 306, 426], -0.5, 1.6), clip: `${P}-${id}`, where: (x, y) => b.edge(x, y) < 4 && where(x, y), box, step: 1.66, light, tint: (x, y) => { const [a, c, d] = skin(x, y); const k = fade(x); return [a * k, c * k, d * k]; }, haze: `${P}-junta`, fine: 10 });
  };
  const chestArt = paintSkin(trunk, 'tronco', LAMPS.map((l) => (l.at ? { ...l, at: [10, 380, 84] as Vec, reach: 210, color: [4.1, 1.96, 0.76] as Vec, shadow: 0.34 } : { ...l, color: [0.3, 0.38, 0.56] as Vec })), [66, 186, 234, 346], (x, y) => y > 206 && y < 332 && !(Math.abs(x - 150) < 20 && y < 240));
  const armsArt = paintSkin(arms, 'bracos', LAMPS, [2, 230, 298, 366], (_, y) => y > 236);

  // As tatuagens correm pelo músculo: faixas em volta do braço, o losango entre elas e as cunhas do antebraço. As garras deixaram três riscos no peito.
  const taper = (w: number) => (u: number): number => w * (0.35 + 0.65 * Math.sin(Math.PI * clamp(u, 0.03, 0.97)) ** 0.5);
  const stroke = (pts: readonly Pt[], w: number): string => ribbon(spine(pts, 22), taper(w));
  const hoop = (y: number): Pt[] => [[5, y + 7], [18, y - 0.6], [36, y - 3.4], [52, y - 0.4], [66, y + 7]];
  const lift = (x: number): number => ((x - 36) / 30) ** 2 * 8.6 - 3.2;
  let band = stroke(hoop(286), 1.2) + stroke(hoop(290), 0.6) + stroke(hoop(309), 0.6) + stroke(hoop(313), 1.2);
  for (let i = 0; i < 6; i++) { const x = 11 + i * 10; const y = 299.6 + lift(x); band += `M${f(x - 4.6)} ${f(y)}L${f(x)} ${f(y - 6.4)}L${f(x + 4.6)} ${f(y)}L${f(x)} ${f(y + 6.4)}ZM${f(x - 2.4)} ${f(y)}L${f(x)} ${f(y + 3.4)}L${f(x + 2.4)} ${f(y)}L${f(x)} ${f(y - 3.4)}Z`; }
  const fore = (a: Pt, b: Pt): string => { const deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI; const len = Math.hypot(b[0] - a[0], b[1] - a[1]); const m = place(a[0], a[1], deg); let d = ''; for (const [t, w] of [[0.44, 1], [0.49, 0.5], [0.7, 0.5]] as const) { const x = t * len; const h = 23 - t * 11; d += move(stroke([[x - 4, -h], [x + 1.6, -h * 0.5], [x + 3, 0], [x + 1.6, h * 0.5], [x - 4, h]], w), m); } for (const y of [-9, 0, 9]) d += move(`M${f(len * 0.52)} ${y - 3}L${f(len * 0.67)} ${y}L${f(len * 0.52)} ${y + 3}L${f(len * 0.56)} ${y}Z`, m); return d; };
  const tattoo = band + mirror(band) + fore([38, 337], WRIST_L) + fore([262, 337], [300 - WRIST_R[0], WRIST_R[1]]);
  const inkArt = `<g clip-path="url(#${P}-bracos)" style="mix-blend-mode:multiply">${el(tattoo, `fill="#1b2a3c" fill-opacity=".34" filter="url(#${P}-b1)"`)}${el(tattoo, 'fill="#1b2a3c" fill-opacity=".78" fill-rule="evenodd"')}</g>`;
  const claws = [0, 1, 2].map((i) => stroke([[86 + i * 7, 236 + i * 2], [94 + i * 6.4, 249 + i], [97 + i * 5.6, 264 - i * 1.4]], 0.8)).join('');
  const scars = el(claws, 'fill="#3a1208" fill-opacity=".8"') + el(claws, 'fill="#ffbf94" fill-opacity=".5" transform="translate(-.9 .8)"');

  // ---- a pele de lobo do manto, por cima dos ombros
  const cloakHalf: Part[] = [L([128, 196, 4, 16], [96, 208, 16, 24], [58, 222, 24, 32], [26, 246, 20, 30]), L([24, 240, 22, 28], [14, 268, 26, 20])];
  const cloak = bulk([...cloakHalf, ...flip(cloakHalf)], { join: 10, fold: 8 });
  const FUR_LAMPS: Lamp[] = [
    { at: FIRE, color: [4.4, 2.3, 1], reach: 170, wrap: 0.35, gloss: 0.25, shadow: 0.55 },
    { dir: [0.7, -0.6, 0.2], color: [0.34, 0.42, 0.6], wrap: 0.1, tight: 1.4, shadow: 0 },
    { dir: [-0.3, -0.5, 0.8], color: [0.1, 0.11, 0.15], wrap: 0.4, shadow: 0.4 },
  ];
  const WOLF = [linearOf('#aea496'), linearOf('#5a5048'), linearOf('#e6dcc8')] as const;
  const pelt = fbm(66, 3);
  const flow = comb([[[136, 192], [104, 206], [84, 234], [78, 270]], [[120, 188], [70, 204], [34, 232], [16, 274]], [[100, 190], [44, 200], [8, 236], [2, 280]]], true);
  const furArt = fur({
    seed: 660,
    where: (x, y) => cloak.edge(x, y) < 0 && Math.abs(x - 150) > 22 && !(Math.hypot(Math.abs(x - 150) - 92, (y - 224) * 0.8) < 15),
    box: [0, 176, 300, 296],
    comb: flow,
    body: cloak,
    light: lighting(cloak, FUR_LAMPS, [0.08, 0.08, 0.1]),
    tint: (x, y) => { const q = pelt(x / 18, y / 18); return blend(q > 0 ? blend(WOLF[0], WOLF[2], q * 1.8) : blend(WOLF[0], WOLF[1], -q * 2.2), WOLF[1], clamp((x - 190) / 240)); },
    length: (x, y) => 14 + 5 * clamp((y - 220) / 40),
    gap: 6.2,
    wild: 0.34,
    lift: 0.5,
    haze: `${P}-junta`,
    vary: 0.3,
  });

  // ---- os crânios de boi: órbitas fundas, o focinho, os dentes e os chifres
  const skull = (x: number, y: number, deg: number, s: number, id: string, seed: number): string => {
    const m = place(x, y, deg, s);
    const bone = linearOf('#f2e4c4');
    const old = linearOf('#957448');
    const age = fbm(seed, 4);
    const horns = clay({
      mid: [x, y - 10], zoom: 3, at: m, join: 1, level: -0.4,
      parts: ({ L: l }) => [l([-9, -9, 0, 4.4], [-18, -10.6, 1, 3.9], [-26, -17, 3, 2.9], [-29, -27, 5, 1.6], [-27.4, -35, 6, 0.6]), l([9, -9, 0, 4.4], [18, -10.6, 1, 3.9], [26, -17, 3, 2.9], [29, -27, 5, 1.6], [27.4, -35, 6, 0.6])],
      creases: ({ C }) => [-1, 1].flatMap((k) => [0, 1, 2, 3, 4].map((i) => C(0.5, 0.7, [k * (12.6 + i * 2.7), -15.4 - i * 0.8], [k * (13 + i * 2.7), -10 - i * 1.2], [k * (12.4 + i * 2.7), -5.4 - i * 2]))),
    });
    const head = clay({
      mid: [x, y + 4], zoom: 5, at: m, join: 2.4, fold: 3, level: -0.5,
      parts: ({ L: l, M }) => [
        M(0, -8, 0, 13, 8.4, 7), l([0, -8, 3, 9.6], [0, 4, 4, 7.4], [0, 15, 5, 5.6], [0, 24, 5, 5]),
        l([-12, -4, 3, 3.4], [-10.4, 2, 5, 2.8], [-6.4, 8, 6, 2.4]), l([12, -4, 3, 3.4], [10.4, 2, 5, 2.8], [6.4, 8, 6, 2.4]),
        l([-12.4, -8.6, 5, 2.5], [-6.6, -8.4, 7.6, 2.4], [-2.6, -5, 8, 2]), l([12.4, -8.6, 5, 2.5], [6.6, -8.4, 7.6, 2.4], [2.6, -5, 8, 2]),
        l([-2.6, 24, 6, 2.6], [-3.4, 27, 5, 2.2]), l([2.6, 24, 6, 2.6], [3.4, 27, 5, 2.2]),
      ],
      creases: ({ C }) => [C(3, 9, [-9.4, -3.6], [-7.2, -2.2], [-5.6, -3.4]), C(3, 9, [9.4, -3.6], [7.2, -2.2], [5.6, -3.4]), C(1.5, 6, [-2.2, 15], [-1.8, 19], [-2, 23]), C(1.5, 6, [2.2, 15], [1.8, 19], [2, 23]), C(0.6, 1, [0, -16], [0.6, -10], [-0.6, -4], [0.3, 6], [0, 13]), C(0.5, 1.4, [4, -15], [6, -12], [5, -9])],
    });
    const tint = (a: number, b: number): Vec => { const v = blend(bone, old, clamp(0.24 + age(a / 3, b / 3) * 0.6 + 0.4 * clamp((b - y) / 60))); const k = 1 - 0.12 * clamp((a - 160) / 100); return [v[0] * k, v[1] * k, v[2] * k]; };
    const put = (d: string): string => move(d, m);
    const holes = 'M-11.2 -5C-8.8 -6.6 -5.6 -5.4 -3.8 -2.6C-4 -0.4 -5.8 1.6 -7.8 1.2C-10 0.4 -11.6 -2 -11.2 -5ZM11.2 -5C8.8 -6.6 5.6 -5.4 3.8 -2.6C4 -0.4 5.8 1.6 7.8 1.2C10 0.4 11.6 -2 11.2 -5ZM-0.6 14.6C-2.6 15 -3.6 18.4 -3.2 21.6C-2.6 23.4 -1 22.8 -0.7 21ZM0.6 14.6C2.6 15 3.6 18.4 3.2 21.6C2.6 23.4 1 22.8 0.7 21Z';
    const cracks = fissure(seed, [2.4, -15.6], 100, 11, 1, 1) + fissure(seed + 5, [-7.6, -13.4], 60, 7, 0.7, 1) + fissure(seed + 9, [5.4, 4], 84, 9, 0.6, 0) + 'M-3.6 6.4C-3 9.6 -2.8 12 -2.4 14L-2.9 14C-3.4 12 -3.8 9.6 -4 6.4ZM3.6 6.4C3 9.6 2.8 12 2.4 14L2.9 14C3.4 12 3.8 9.6 4 6.4Z';
    const teeth = [-3.9, -2.4, -0.8, 0.8, 2.4, 3.9].map((q) => `M${q - 0.75} 27.4L${q + 0.75} 27.4L${q + 0.55} 30.4L${q - 0.55} 30.4Z`).join('');
    return (
      el(horns.outline + head.outline, `transform="translate(1.6 -2)" fill="#000" fill-opacity=".62" filter="url(#${P}-b3)"`) +
      flesh(horns, { id: `${P}-${id}-ch`, lamps: LAMPS.map((l) => (l.at ? { ...l, color: [6, 3.2, 1.4] as Vec, gloss: 0.5, shadow: 0.2 } : l)), ambient: [0.12, 0.11, 0.13], tint: (a, b) => { const v = tint(a, b); const tip = clamp((y - 24 * s - b) / 10); return blend(v, [0.05, 0.03, 0.02], tip * 0.8); }, haze: `${P}-fino`, step: 1.05, fine: 11 }) +
      el(put(teeth), 'fill="#c8b48c" stroke="#1a0e06" stroke-width=".5"') +
      flesh(head, { id: `${P}-${id}-cr`, lamps: LAMPS.map((l) => (l.at ? { ...l, color: [6.4, 3.4, 1.5] as Vec, shadow: 0.7 } : l)), ambient: [0.16, 0.15, 0.17], tint, haze: `${P}-fino`, step: 1.05, fine: 11 }) +
      el(head.outline, 'fill="none" stroke="#0a0502" stroke-width=".7" stroke-opacity=".5"') + el(put(cracks), 'fill="#1a0c04" fill-opacity=".85"') + el(put(cracks), 'fill="#ffe6b8" fill-opacity=".35" transform="translate(-.5 .5)"') +
      el(put(holes), `fill="#0a0402" stroke="#0a0402" stroke-width="1.4" stroke-opacity=".8" filter="url(#${P}-b1)"`) + el(put(holes), `fill="#060201" filter="url(#${P}-b05)"`)
    );
  };

  // ---- a cabeça: o rosto é um relevo no escuro, com o queixo e o nariz tocados pela luz de baixo
  const [FX, FY] = [150, 156.4];
  const face = clay({ mid: [FX, FY + 8], zoom: 3.2, at: place(FX, FY, 0, 1.06), join: 1.6, fold: 4, parts: faceParts, creases: faceCreases });
  const FACE_TINT = linearOf('#b07a58');
  const faceArt = flesh(face, {
    id: `${P}-rosto`,
    lamps: [
      { at: [60, 300, 60], color: [1.5, 0.7, 0.26], reach: 170, wrap: 0, shadow: 0.6, gloss: 0.2, shine: 14 },
      { dir: [0.94, -0.2, 0.05], color: [0.08, 0.11, 0.18], wrap: 0, tight: 2, rim: 2, shadow: 0 },
    ],
    ambient: [0.012, 0.01, 0.014],
    tint: (_, y) => { const k = 0.14 + 0.86 * clamp((y - 151) / 16); return [FACE_TINT[0] * k, FACE_TINT[1] * k, FACE_TINT[2] * k]; },
    haze: `${P}-fino`,
    step: 0.95,
    fine: 6,
  });
  const eyes = [-1, 1].map((k) => { const [x, y] = [FX + k * 7, FY + 0.6]; return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="6" ry="3.6" fill="#ff7a1a" fill-opacity=".6" filter="url(#${P}-b2)"/>` + el(`M${f(x - 3)} ${f(y + k * 0.7)}Q${f(x)} ${f(y - 1.7)} ${f(x + 3)} ${f(y - k * 0.7)}Q${f(x)} ${f(y + 1.3)} ${f(x - 3)} ${f(y + k * 0.7)}Z`, `fill="url(#${P}-olho)"`) + `<circle cx="${f(x)}" cy="${f(y - 0.1)}" r=".8" fill="#fffbe0"/>`; }).join('');

  // O cabelo e a barba: ruivos, acesos de baixo e da esquerda.
  const [RUST0, RUST1, RUST2] = [linearOf('#3a0d05'), linearOf('#b84316'), linearOf('#ffb264')];
  const red = (x: number, y: number, k: number): string => {
    const near = clamp(1.12 - Math.hypot(x - 60, (y - 330) * 0.8) / 235);
    const q = clamp(k * (0.45 + 0.85 * near) - 0.02);
    return hexOf(q < 0.5 ? blend(RUST0, RUST1, q * 2) : blend(RUST1, RUST2, q * 2 - 1));
  };
  const hairLane = (s: 1 | -1) => (t: number, q: () => number): Pt[] => {
    const X = (x: number): number => 150 + s * x;
    return [[X(8 + t * 12), 140 - t * 2], [X(18 + t * 8), 148], [X(20 + t * 14), 170], [X(22 + t * 22), 194], [X(27 + t * 24), 214 + q() * 6], [X(24 + t * 27), 230 + q() * 14]].map(([x, y], i): Pt => [x! + Math.sin(i * 1.9 + t * 11) * 0.9 * i, y!]);
  };
  const hairLocks = (s: 1 | -1, seed: number): Lock[] => tufts(seed, { n: 6, per: 5, span: 0.2, w: 2.3, lit: s < 0 ? 1 : -1, lane: hairLane(s), order: (t) => -t });
  const hairUnder = (s: 1 | -1): string => { const X = (x: number): number => 150 + s * x; return `M${X(6)} 138L${X(24)} 140C${X(32)} 158 ${X(38)} 180 ${X(47)} 204C${X(51)} 218 ${X(48)} 230 ${X(40)} 234C${X(30)} 230 ${X(24)} 214 ${X(20)} 196L${X(14)} 160Z`; };
  const hair = [-1, 1].map((s) => soft(hairUnder(s as 1 | -1), '#000', 0.6, 'b3') + el(hairUnder(s as 1 | -1), `fill="${s < 0 ? '#4a1206' : '#2a0804'}"`) + tress(620 + s, hairLocks(s as 1 | -1, 622 + s), red, { strands: 3, width: 0.7, lit: s < 0 ? 1 : -1 })).join('');

  const BEARD = 'M131 160C129.6 172 127 182 123.4 194C119.6 206 121 218 128 228C134 236 142 243 150 250C158 243 166 236 172 228C179 218 180.4 206 176.6 194C173 182 170.4 172 169 160C167 171 160 175.4 150 175.6C140 175.4 133 171 131 160Z';
  const beardLane = (t: number, q: () => number): Pt[] => { const v = t * 2 - 1; const a = Math.abs(v); return [[150 + v * 18.4, 176 - a * 15 + (1 - a) * 1.4], [150 + v * 22.6, 187 - a * 3], [150 + v * 25.6, 202], [150 + v * 22, 218], [150 + v * 12, 232 + (1 - a) * 3], [150 + v * 5, 243 + q() * 8 - a * 8]].map(([x, y], i): Pt => [x! + Math.sin(i * 2.1 + t * 13) * (i ? 1.9 : 0), y!]); };
  const beardBody = el(BEARD, `transform="translate(1.6 2.4)" fill="#060202" fill-opacity=".75" filter="url(#${P}-b2)"`) + el(BEARD, 'fill="#3a0e05"') + tress(640, tufts(641, { n: 11, per: 5, span: 0.13, w: 2.1, lit: -1, lane: beardLane, order: (t) => 1 - Math.abs(t - 0.5) }), red, { strands: 3, width: 0.7, lit: -1 });
  /** Uma trança: gomos que nascem de um lado e fecham no meio, um por cima do outro. */
  const plait = (pts: readonly Pt[], w: (u: number) => number, n: number, seed: number): string => {
    const ks = spine(pts, n * 6 + 1);
    const locks: Lock[] = [];
    for (let i = 0; i < n * 2 - 1; i++) {
      const s = i % 2 ? 1 : -1;
      const k = (j: number): Knot => ks[Math.min(ks.length - 1, i * 3 + j)]!;
      const h = w(k(3).u);
      locks.push({ path: [off(k(0), s * h * 0.62), off(k(2), s * h * 0.96), off(k(5), s * h * 0.72), off(k(8), -s * h * 0.12), off(k(10), -s * h * 0.62)], w: h * 0.56, tone: s < 0 ? 0.9 : -0.7 });
    }
    return el(ribbon(ks, (u) => w(u) * 1.12), `transform="translate(1.4 1.8)" fill="#060202" fill-opacity=".7" filter="url(#${P}-b1)"`) + el(ribbon(ks, (u) => w(u) * 0.94), 'fill="#2a0803"') + tress(seed, locks, red, { strands: 5, width: 0.55, lit: -1 });
  };
  const bead = (x: number, y: number, w: number, deg = 0): string => { const m = place(x, y, deg); return plate(move(`M${-w} -2.6C${-w * 0.5} -1.6 ${w * 0.5} -1.6 ${w} -2.6L${w} 2.4C${w * 0.5} 3.6 ${-w * 0.5} 3.6 ${-w} 2.4Z`, m), { metal: GOLD, form: barrel([x, y - 4], [x, y + 4], w + 0.6, w + 0.6), bevel: 0.9, z: 40, step: 0.9, drop: 0.7 }); };
  const braids = ([-1, 1] as const).map((s) => { const X = (x: number): number => 150 + s * x; return plait([[X(16.4), 211], [X(18.8), 222], [X(21), 238], [X(20), 256], [X(17), 272]], ramp([[0, 6.6], [0.5, 6.8], [0.84, 5], [1, 2.6]]), 6, 651 + s) + bead(X(16.6), 211, 7.4, -s * 12) + bead(X(18.8), 263, 5.2, s * 10); }).join('');
  // O bigode, por cima, caindo dos dois lados da boca.
  const whisker = tress(655, [-1, 1].flatMap((s) => tufts(656 + s, { n: 3, per: 6, span: 0.4, w: 1.4, lit: s < 0 ? 1 : -1, lane: (t, q) => [[150 - s * (1.6 - t * 2), 172.4 + t * 2], [150 + s * (6 + t * 3), 172.6 + t * 3], [150 + s * (13 + t * 2), 180 + t * 4], [150 + s * (15.6 + t * 2), 191 + q() * 5]] })), red, { strands: 4, width: 0.55, lit: -1 });

  // ---- a coroa: a cinta de ouro vista de baixo, as pontas, as pedras e os chifres
  const hornsBody = clay({
    mid: [150, 130], zoom: 1.36, join: 1, level: -0.5,
    parts: ({ L: l }) => [-1, 1].map((s) => l([150 + s * 24, 141, 0, 7.6], [150 + s * 40, 144.6, 2, 9], [150 + s * 62, 142, 6, 8], [150 + s * 80, 128, 12, 5.8], [150 + s * 87, 110, 16, 3.2], [150 + s * 84, 96, 18, 0.9])),
    creases: ({ C }) => [-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => { const x = 28 + i * 4.6; return C(0.9, 1.2, [150 + s * (x - 1), 132 + i * 0.2], [150 + s * (x + 1.6), 143], [150 + s * (x - 0.6), 156 - i * 0.5]); })),
  });
  const hornGrain = fbm(67, 4);
  const HORN = [linearOf('#ecd9b2'), linearOf('#6e5234'), linearOf('#17100a')] as const;
  const horns =
    el(hornsBody.outline, `transform="translate(2 -3)" fill="#000" fill-opacity=".6" filter="url(#${P}-b3)"`) +
    flesh(hornsBody, {
      id: `${P}-chifres`,
      lamps: [{ at: FIRE, color: [5, 2.7, 1.16], reach: 190, wrap: 0.1, gloss: 0.5, shine: 20, shadow: 0 }, { dir: [0.5, -0.8, 0.2], color: [0.3, 0.38, 0.56], wrap: 0, tight: 1.4, shadow: 0, gloss: 0.2 }],
      ambient: [0.15, 0.15, 0.18],
      tint: (x, y) => { const d = clamp((Math.abs(x - 150) - 34) / 56); const v = blend(HORN[0], HORN[1], clamp(0.16 + hornGrain(x / 9, y / 2.4) * 0.9 + (1 - d) * 0.2)); return blend(v, HORN[2], clamp((d - 0.74) / 0.26) * 0.85); },
      haze: `${P}-junta`,
      step: 1.1,
      fine: 9,
    }) + [-1, 1].map((s) => plate(move('M-3.6 -10.4C-1.6 -11 1.6 -11 3.6 -10.6C5 -4 5 4 3.6 10.4C1.6 11 -1.6 11 -3.6 10.2C-2.2 4 -2.2 -4 -3.6 -10.4Z', place(150 + s * 33, 143.4, s * 7, 0.94, s < 0)), { metal: GOLD, form: barrel([150 + s * 24, 142.4], [150 + s * 42, 144.6], 10.6, 10.6), bevel: 1.6, trim: 0, z: 14, step: 0.9 })).join('');
  const spike = (x: number, y0: number, h: number, w: number, lean: number): string => {
    const d = `M${f(x - w)} ${f(y0)}C${f(x - w * 0.9)} ${f(y0 - h * 0.4)} ${f(x + lean * 0.6 - w * 0.3)} ${f(y0 - h * 0.62)} ${f(x + lean)} ${f(y0 - h)}C${f(x + lean * 0.6 + w * 0.3)} ${f(y0 - h * 0.62)} ${f(x + w * 0.9)} ${f(y0 - h * 0.4)} ${f(x + w)} ${f(y0)}Z`;
    return plate(d, { metal: GOLD, form: (a) => -Math.abs(a - x) * 0.7, bevel: 1.2, trim: 0, z: 16, step: 0.9, grooves: `M${f(x)} ${f(y0 - 2)}L${f(x + lean * 0.8)} ${f(y0 - h * 0.8)}` });
  };
  const BAND = 'M124.6 151.4C131 144.4 140 141 150 141C160 141 169 144.4 175.4 151.4L174 138.6C168 132 159.6 129 150 129C140.4 129 132 132 126 138.6Z';
  const crown =
    spike(129, 142, 19, 4.4, -3.4) + spike(171, 142, 19, 4.4, 3.4) + spike(139, 137, 24, 4.6, -1.4) + spike(161, 137, 24, 4.6, 1.4) + spike(150, 135, 34, 5.6, 0) +
    plate(BAND, { metal: GOLD, form: (x, y) => -((x - 150) ** 2) / 34 - Math.abs(y - (136 + ((x - 150) ** 2) / 88)) * 0.3, bevel: 1.6, trim: 1, z: 18, step: 0.9, grooves: 'M127 146.4C133 140.4 141 137.6 150 137.6C159 137.6 167 140.4 173 146.4' }) +
    gem(150, 135.2, 3.8) + gem(137.4, 138.4, 2) + gem(162.6, 138.4, 2) + gold(disc(130.4, 142.6, 1.2), 0.4) + gold(disc(169.6, 142.6, 1.2), 0.4);

  // ---- o colar: elos de ouro que caem do manto e cruzam o peito, com o dente de lobo no meio
  const links = spine([[98, 226], [112, 248], [132, 262], [150, 266], [168, 262], [188, 248], [202, 226]], 25);
  const chain = links.filter((_, i) => i % 2 === 0).map((k) => { const a = (Math.atan2(k.t[1], k.t[0]) * 180) / Math.PI; const m = place(k.p[0], k.p[1], a); return el(move('M-5 0C-5 -3.4 5 -3.4 5 0C5 3.4 -5 3.4 -5 0ZM-3 0C-3 1.5 3 1.5 3 0C3 -1.5 -3 -1.5 -3 0Z', m), `transform="translate(1 2)" fill="#0a0302" fill-opacity=".6" filter="url(#${P}-b1)"`) + gold(move('M-5 0C-5 -3.4 5 -3.4 5 0C5 3.4 -5 3.4 -5 0ZM-3 0C-3 1.5 3 1.5 3 0C3 -1.5 -3 -1.5 -3 0Z', m), 0.5); }).join('') + links.filter((_, i) => i % 2 === 1).map((k) => { const a = (Math.atan2(k.t[1], k.t[0]) * 180) / Math.PI; return gold(move('M-4 -0.9L4 -0.9L4 0.9L-4 0.9Z', place(k.p[0], k.p[1], a)), 0.6); }).join('');

  // ---- o cinto, a pele no colo e as coxas, que vêm para a frente
  const belt =
    plate('M82 324C104 333 128 337 150 337C172 337 196 333 218 324L221 343C198 352 174 356 150 356C126 356 102 352 79 343Z', { metal: HIDE, form: (x) => -((x - 150) ** 2) / 120, bevel: 2.4, z: 14, step: 1.5, grooves: 'M82 328.6C104 337.4 128 341 150 341C172 341 196 337.4 218 328.6M80 339C103 348 127 352 150 352C173 352 197 348 220 339' }) +
    [92, 111, 189, 208].map((x) => { const y = 341.6 - Math.abs(x - 150) * 0.13; const m = place(x, y, x < 150 ? 11 : -11); return plate(move('M-7 -8.4L7 -8.4L7 8.4L-7 8.4Z', m), { metal: GOLD, form: dome([x, y], [11, 12], 5), bevel: 2, trim: 0.9, z: 18, step: 1.1, grooves: move('M-3.4 -4.4L3.4 4.4M3.4 -4.4L-3.4 4.4', m) }); }).join('');
  const lap = bulk([L([118, 356, 0, 20], [88, 382, 16, 27], [52, 402, 40, 30]), L([182, 356, 0, 20], [212, 382, 16, 27], [248, 402, 40, 30]), L([150, 352, 0, 22], [150, 420, 4, 26])], { join: 8, fold: 8 });
  const lapFur = fur({
    seed: 670,
    where: (x, y) => lap.edge(x, y) < 0 && y > 350 && !(Math.abs(x - 150) < 44 && y > 354) && x < 262,
    box: [18, 346, 264, 424],
    comb: comb([[[134, 350], [108, 374], [76, 404], [60, 430]], [[166, 350], [192, 374], [224, 404], [240, 430]]]),
    body: lap,
    light: lighting(lap, FUR_LAMPS, [0.06, 0.06, 0.08]),
    tint: (x, y) => { const q = pelt(x / 14 + 9, y / 14); const v = blend(linearOf('#5a4032'), linearOf('#2a1c16'), clamp(0.4 + q)); const k = 1 - 0.7 * clamp((x - 150) / 90); return [v[0] * k, v[1] * k, v[2] * k]; },
    length: () => 17,
    gap: 8.6,
    wild: 0.36,
    haze: `${P}-junta`,
  });

  // ---- o machado: o cabo em couro trançado, o olho de ferro e as duas lâminas em meia-lua
  const HAFT = 'M145.4 262L154.6 262L155 424L145 424Z';
  let wrap = '';
  for (let y = 266; y < 340; y += 4) wrap += `M145.4 ${f(y)}C148 ${f(y + 2)} 152 ${f(y + 3)} 154.6 ${f(y + 2.8)}`;
  const BLADE = 'M144 361C134 359.6 122 353 111 340C105 334.6 98.6 333 93 334C82 350 78.6 372 82.6 392C85 403 89.6 411 95 416C101 414.6 107 411 112 406C122 396.6 134 392.6 144 391.6Z';
  const edgeAt = (x: number, y: number): number => Math.hypot(x - 168, (y - 374) * 1.02) - 74;
  const bladeForm = (x: number, y: number): number => { const d = edgeAt(x, y); return d > 0 ? -d * 0.75 : -0.011 * (d + 20) ** 2 + 4.4; };
  const engrave = 'M137 365C126 364 115 357.6 106 348C98.6 360 97 380 101 397.6C109 390 124 386 137 385.4M130 370.6C120 370 112.6 366 107.6 360.6C105.4 369 105.4 378 107 385.6C113 381.6 121 380 130 379.4M116 371.6C113 370.8 110.6 372.6 111 375.4C111.6 378 115 378.6 117.2 376.6C119.6 374 117.6 369 113.6 368';
  const blades =
    soft(BLADE + mirror(BLADE), '#000', 0.8, 'b6') +
    plate(BLADE, { form: bladeForm, bevel: 1.6, lip: 0.8, z: 46, step: 1.1, drop: 0.9, fall: [3, -1], grooves: engrave }) +
    plate(mirror(BLADE), { form: (x, y) => bladeForm(300 - x, y), bevel: 1.6, lip: 0.8, z: 46, step: 1.2, drop: 0.9, fall: [3, -1], grooves: mirror(engrave), open: (x, y) => 1 - 0.4 * clamp((x - 176) / 26) * clamp((y - 340) / 40) }) +
    el('M93 334C82 350 78.6 372 82.6 392C85 403 89.6 411 95 416', `fill="none" stroke="#fff2d8" stroke-width="1" stroke-opacity=".9"`);
  const shade = el(mirror(BLADE), `fill="url(#${P}-lado)"`) + el(mirror('M93 334C82 350 78.6 372 82.6 392C85 403 89.6 411 95 416'), 'fill="none" stroke="#8fa4c8" stroke-width=".8" stroke-opacity=".7"');
  const socket =
    plate('M141 352C146 349.6 154 349.6 159 352L161 364C160 372 160 380 161 389L159 401C154 403.4 146 403.4 141 401L139 389C140 380 140 372 139 364Z', { metal: { tint: [0.42, 0.42, 0.46], matte: 0.24 }, form: barrel([150, 340], [150, 410], 12.6, 12.6), bevel: 1.8, trim: 1.2, z: 54, step: 1.1, drop: 0.9 }) +
    gold('M150 360L156 376L150 392L144 376Z', 0.6) + gem(150, 376, 4.4);
  const haftArt =
    el(HAFT, `transform="translate(3 -1)" fill="#000" fill-opacity=".6" filter="url(#${P}-b2)"`) + el(HAFT, `fill="url(#${P}-cabo)" stroke="#0a0402" stroke-width=".8"`) + el(wrap, 'fill="none" stroke="#120703" stroke-width="1.7" transform="translate(0 .6)"') + el(wrap, 'fill="none" stroke="#c08048" stroke-width=".8" stroke-opacity=".8"');
  const pommel =
    plate('M143.4 262C146 260.4 154 260.4 156.6 262L156 269C153 270.4 147 270.4 144 269Z', { metal: GOLD, form: barrel([150, 258], [150, 272], 7, 7), bevel: 1, z: 50, step: 0.9 }) +
    plate('M150 243C156 243 160.4 247 160.6 252.6C160.6 258.4 156 262.6 150 262.6C144 262.6 139.4 258.4 139.4 252.6C139.6 247 144 243 150 243Z', { metal: GOLD, form: dome([150, 252.8], [11, 10.4], 9), bevel: 1.2, z: 52, step: 0.9, grooves: 'M141 249C146 252 154 252 159 249M140.6 256.4C146 259.4 154 259.4 159.4 256.4' });

  // ---- as mãos nuas e os braceletes
  const hands = gloves(P, {
    fists: [{ at: HAND_L, side: -1, deg: -17, s: 1.24 }, { at: HAND_R, side: 1, deg: 17, s: 1.24, thumb: true }],
    mid: [150, 298],
    lamps: [
      { at: [40, 420, 70], color: [4.3, 2.06, 0.8], reach: 150, wrap: 0.1, gloss: 0.34, shine: 16, shadow: 0.6, glint: [1.5, 0.8, 0.36] },
      { dir: [0.7, -0.6, 0.4], color: [0.16, 0.2, 0.3], wrap: 0, shadow: 0.3, gloss: 0.1 },
      { dir: [-0.3, -0.5, 0.8], color: [0.1, 0.07, 0.06], wrap: 0.2, shadow: 0.3, gloss: 0 },
    ],
    ambient: [0.07, 0.06, 0.07],
    tint: linearOf('#c48058'),
    haze: `${P}-junta`,
    step: 1.05,
    bare: true,
  });
  const cuff = (a: Pt, b: Pt, w0: number, w1: number): string => {
    const deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const m = place(a[0], a[1], deg);
    const d = move(`M0 ${-w0}C${w0 * 0.52} ${-w0 * 0.62} ${w0 * 0.52} ${w0 * 0.62} 0 ${w0}Q${len * 0.5} ${(w0 + w1) * 0.47} ${len} ${w1}C${len + w1 * 0.56} ${w1 * 0.62} ${len + w1 * 0.56} ${-w1 * 0.62} ${len} ${-w1}Q${len * 0.5} ${-(w0 + w1) * 0.47} 0 ${-w0}Z`, m);
    const X = (x: number): string => { const w = w0 + (x / len) * (w1 - w0); return move(`M${x} ${-w}C${x + w * 0.54} ${-w * 0.62} ${x + w * 0.54} ${w * 0.62} ${x} ${w}`, m); };
    return plate(d, { metal: GOLD, form: barrel(a, b, w0 + 0.6, w1 + 0.6), bevel: 1.8, trim: 1.2, z: 72, step: 1.1, drop: 0.8, fall: [2, -1], grooves: X(4.4) + X(len - 4.4) + move(`M${len / 2 + 1} ${-w0 * 0.56}L${len / 2 + 7} ${-w0 * 0.2}L${len / 2 + 2} ${w0 * 0.14}L${len / 2 + 6} ${w0 * 0.5}`, m) });
  };
  const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const [EL, ER]: [Pt, Pt] = [[38, 338], [262, 338]];
  const WR: Pt = [300 - WRIST_R[0], WRIST_R[1]];
  const cuffs = cuff(lerp(EL, WRIST_L, 0.74), lerp(EL, WRIST_L, 1.05), 15, 11.4) + cuff(lerp(ER, WR, 0.74), lerp(ER, WR, 1.05), 15, 11.4);

  // ---- o fundo: o espaldar do trono, o salão e o braseiro
  const throneD = 'M58 430L61 96L76 93L77 76L108 71L109 54L191 54L192 71L223 76L224 93L239 96L242 430Z';
  const postD = (x: number): string => `M${x - 13} 430L${x - 12} 112L${x - 15} 108L${x - 15} 98L${x + 15} 98L${x + 15} 108L${x + 12} 112L${x + 13} 430Z`;
  const inPanel = (x: number, y: number): number => Math.min(74 - Math.abs(x - 150), y - (Math.abs(x - 150) > 32 ? 94 : 72));
  const rock = stone({
    seed: 63,
    where: (x, y) => y > 50 && y < 232 && x > 28 && x < 272 && !(Math.abs(x - 150) < 24 && y > 134) && !(Math.abs(x - 150) < 40 && y > 190),
    box: [28, 38, 272, 262],
    form: (x, y) => {
      if (Math.abs(x - 150) > 90) return [((x < 150 ? x - 43 : x - 257) / 15) * 0.8, 0, 1];
      const e = inPanel(x, y);
      // O painel afunda dentro da moldura do espaldar.
      const slope = e > 0 && e < 7 ? 0.9 : 0;
      return e > 0 ? [(x < 150 ? 1 : -1) * slope, slope * 0.6, 1] : [(x - 150) / 260, -0.1, 1];
    },
    suns: [{ at: [10, 330, 120], reach: 150, color: [1.5, 0.66, 0.26] }, { dir: [0.4, -0.7, 0.5], color: [0.04, 0.045, 0.06] }],
    ambient: [0.032, 0.03, 0.036],
    tint: (x, y) => { const e = Math.abs(x - 150) > 90 ? 9 : inPanel(x, y); const k = (e > 0 && Math.abs(x - 150) < 90 ? 0.24 : 0.62) * (0.35 + 0.65 * clamp((y - 40) / 90)); return [0.62 * k, 0.58 * k, 0.6 * k]; },
    cell: 34,
    tilt: 0.24,
    crack: 0.5,
    rough: 0.5,
    step: 3.45,
    haze: `${P}-rocha`,
  });
  // A pedra tem um friso trançado no alto do espaldar e cunhas nos pilares.
  const wave = (x0: number, x1: number, y: number, ph: number): string => Array.from({ length: 61 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / 60; return `${i ? 'L' : 'M'}${f(x)} ${f(y + Math.sin((x - 150) / 5.1 + ph) * 4.2)}`; }).join('');
  const knot = wave(84, 216, 86, 0) + wave(84, 216, 86, Math.PI) + 'M80 79L220 79M80 93L220 93M113 60L187 60M113 66L187 66';
  let frieze = '';
  for (const x of [43, 257]) for (let y = 122; y < 230; y += 18) frieze += `M${x - 8} ${y}L${x} ${y + 7}L${x + 8} ${y}M${x - 8} ${y + 5}L${x} ${y + 12}L${x + 8} ${y + 5}`;
  const carved = el(knot + frieze, 'fill="none" stroke="#030204" stroke-width="2" stroke-opacity=".75"') + el(knot + frieze, 'fill="none" stroke="#c87a40" stroke-width=".7" stroke-opacity=".5" transform="translate(.7 1.2)"');
  const throne = `<g clip-path="url(#${P}-trono-c)">${rock}${carved}</g>` + el(postD(43) + postD(257) + throneD, 'fill="none" stroke="#000" stroke-width="1.6" stroke-opacity=".7"');
  const fire = blaze({
    seed: 68,
    box: [0, 296, 62, 424],
    heat: (x, y) => { const h = clamp((y - 306) / 96); return 1.02 * h ** 0.8 * clamp(1.25 - Math.abs(x - 12) / (9 + h * 30)); },
    haze: `${P}-fogo`,
    size: [7, 26],
    tear: 1.1,
    step: 1.6,
  });
  const defs0 = `<clipPath id="${P}-trono-c"><path d="${throneD}"/><path d="${postD(43)}"/><path d="${postD(257)}"/></clipPath>`;

  const defs = `
${blurs(P)}
${zones.defs}${dust.defs}${smith.defs()}${defs0}
${linear(`${P}-salao`, [0, 0], [0, 420], [[0, '#050408'], [0.5, '#0d0a0e'], [1, '#080506']])}
${radial(`${P}-clarao`, [0, 392], 330, [[0, '#ffb060', 0.95], [0.12, '#e0701c', 0.7], [0.36, '#7a2c0c', 0.42], [0.7, '#34100a', 0.2], [1, '#34100a', 0]])}
${radial(`${P}-transborda`, [0, 400], 190, [[0, '#ff9a40', 0.55], [0.4, '#e06a1a', 0.2], [1, '#e06a1a', 0]])}
${radial(`${P}-olho`, [0, 0], 1, [[0, '#fff'], [1, '#fff']])}
${linear(`${P}-lado`, [156, 0], [222, 0], [[0, '#07060c', 0.05], [0.4, '#07060c', 0.5], [1, '#07060c', 0.7]])}
${radial(`${P}-quieto`, [246, 356], 96, [[0, '#050409', 0.5], [0.55, '#050409', 0.34], [1, '#050409', 0]])}
${linear(`${P}-cabo`, [145, 0], [155, 0], [[0, '#c0783c'], [0.3, '#8a5028'], [0.7, '#3a1c0c'], [1, '#140804']])}
${linear(`${P}-moeda`, [0, 390], [0, 424], [[0, '#ffe08a'], [0.5, '#e09a30'], [1, '#8a4c10']])}
<filter id="${P}-fino" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".46"/></filter>
<filter id="${P}-rocha" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".95"/></filter>
<filter id="${P}-fogo" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".9"/></filter>
<filter id="${P}-poro" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="62" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.2 0 0 0 -.1" result="h"/><feDiffuseLighting in="h" surfaceScale=".5" diffuseConstant="1" lighting-color="#ffffff" result="d"><feDistantLight azimuth="135" elevation="56"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.2" k2="0" k3="0" k4="0" result="c"/><feComposite in="c" in2="SourceAlpha" operator="in"/></filter>
<filter id="${P}-fumo" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="4" seed="65"/><feColorMatrix type="matrix" values="0 0 0 0 .5  0 0 0 0 .3  0 0 0 0 .2  2.2 0 0 0 -.98"/></filter>`.replace(/<radialGradient id="h06-olho".*?<\/radialGradient>/, `<radialGradient id="${P}-olho" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c0"/><stop offset=".5" stop-color="#ffb030"/><stop offset="1" stop-color="#e84a08"/></radialGradient>`);

  const fundoLonge = `<rect width="300" height="420" fill="url(#${P}-salao)"/><rect width="300" height="420" fill="url(#${P}-clarao)"/>`;
  const fundoMeio = throne + `<rect width="300" height="420" filter="url(#${P}-fumo)" opacity=".22"/>` + zones.body;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a figura
  const armD = contour(arms, [-6, -6, 306, 426], -0.5, 1.6);
  const sombra = soft('M20 214C60 176 110 176 128 176L172 176C190 176 240 176 280 214L292 330L276 420L24 420L8 330Z', '#000', 0.75, 'b6');
  const corpo = el('M52 250L92 236L96 340L40 344Z' + mirror('M52 250L92 236L96 340L40 344Z'), 'fill="#1c120e"') + chestArt + scars + soft('M124 180L176 180L186 232L150 268L114 232Z', '#0a0302', 0.9, 'b6') + chain + lapFur + belt + soft(armD, '#000', 0.6, 'b3') + armsArt + inkArt + [58, 242].map((x) => el(disc(x, 226, 21), `fill="#2a231f" filter="url(#${P}-b3)"`)).join('') + furArt + skull(58, 216, -7, 1.42, 'e', 81) + skull(242, 216, 7, 1.42, 'd', 82) + hair + faceArt + eyes + beardBody + whisker + braids + horns + crown;
  const detalhe = haftArt + blades + shade + socket + pommel + cuffs + el(hands.outline, `transform="translate(2 -1)" fill="#050203" fill-opacity=".8" filter="url(#${P}-b2)"`) + hands.body;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, `<rect x="150" y="260" width="150" height="160" fill="url(#${P}-quieto)"/><circle cx="0" cy="400" r="190" fill="url(#${P}-transborda)" style="mix-blend-mode:screen"/>`);

  // ---- o primeiro plano: o fogo no canto e as moedas espalhadas
  let coins = '';
  const heap = Array.from({ length: 34 }, (): [number, number, number, number] => { const x = between(r, 16, 100); return [x, between(r, 396 + Math.abs(x - 50) * 0.3, 422), between(r, 4, 6.4), between(r, -14, 14)]; }).sort((a, b) => a[1] - b[1]);
  for (const [x, y, q, a] of heap) coins += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})"><ellipse cy="1.7" rx="${f(q)}" ry="${f(q * 0.42)}" fill="#3a1c06"/><ellipse rx="${f(q)}" ry="${f(q * 0.42)}" fill="url(#${P}-ouro)"/><ellipse rx="${f(q * 0.66)}" ry="${f(q * 0.25)}" fill="none" stroke="#7a4410" stroke-width=".5"/><path d="M${f(-q * 0.8)} ${f(-q * 0.12)}Q${f(-q * 0.3)} ${f(-q * 0.4)} ${f(q * 0.3)} ${f(-q * 0.36)}" fill="none" stroke="#fff2c0" stroke-width=".5"/></g>`;
  const primeiroPlano = coins + `<circle cx="0" cy="396" r="46" fill="#ff8a30" fill-opacity=".34" filter="url(#${P}-b12)"/>` + fire;

  // ---- as fagulhas: sobem do braseiro, poucas, longe do rosto e das mãos
  let sparks = '';
  for (let i = 0; i < 60; i++) {
    const h = r() ** 0.8;
    const [x, y] = [between(r, 2, 30) + h * between(r, 0, 90), 400 - h * 290];
    if (inCalmZone(x, y) || Math.hypot(x - 150, y - 170) < 40) continue;
    sparks += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.4, 1.15))}" fill="${mix('#ff7a20', '#fff0b0', r())}" fill-opacity="${f(between(r, 0.5, 1))}"/>`;
  }
  const efeitos = `<g filter="url(#${P}-b1)" opacity=".8">${sparks}</g>${sparks}${dust.body}`;

  return { defs: defs + hands.defs, fundo, figura, primeiroPlano, efeitos };
}

export const reiBarbaro: CardSpec = {
  deck: 'humano',
  file: '06-rei-barbaro',
  key: '06',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'Um rei bárbaro visto de baixo no trono de pedra, de coroa com chifres e olhos em brasa, com as duas mãos no cabo do machado de lâmina dupla.',
  draw,
};
