/**
 * Humano 10, O Imortal (faixa 5: o humano que venceu a morte). De frente e de pé sobre um monte de crânios, coroas caídas e espadas
 * quebradas: ele sobreviveu a todos os reis. Armadura negra rachada, com ouro derretido no fundo das fendas (o corpo que se refez); a máscara
 * mortuária de ouro com os olhos acesos; a coroa de espinhos de ouro; no peito, uma ampulheta acesa. A capa esfarrapada se abre como asas,
 * negra por fora e carmim por dentro. As almas dos mortos sobem do monte, em véus de ouro pálido, e passam pelas palmas abertas. Atrás, a ogiva
 * de uma catedral em ruínas contra o céu de brasa. Família de cor: ouro derretido e carmim sobre o negro.
 *
 * A luz sai dele: o ouro das fendas, a ampulheta e os olhos. De trás, a brasa do céu pelo arco, que acende as beiras. Nada celestial, nem auréola.
 */
import { between, blurs, f, group, inCalmZone, rng, type CardSpec, type Pt } from '../lib.ts';
import { at as put, calm, el, film, fissure, linear, mirror, mix, move, place, radial, ribbon, spine } from '../egito/comum.ts';
import { add, barrel, disc, dome, fabric, flipped, flipPts, forge, sleeve, thorn, type Height, type Metal, type PlateLook, type Scene } from '../armadura.ts';
import { linearOf, type Vec } from '../pelo.ts';
import { type WetLamp } from '../molhado.ts';
import { clay, flesh, type Tools } from '../escultura.ts';
import { fbm, stone } from '../natureza.ts';
import { type Crease, type Part } from '../pelo.ts';

const P = 'h10';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** A ampulheta, no meio do peito. */
const HEART: Pt = [150, 243];

// ---- as luzes
const SCENE: Scene = {
  sky: [0.2, 0.21, 0.29],
  ground: [0.12, 0.045, 0.02],
  horizon: 0.9,
  windows: [
    { dir: [-0.96, -0.24, -0.14], wide: 0.93, color: [3.3, 0.95, 0.18] },
    { dir: [0.96, -0.24, -0.14], wide: 0.93, color: [3.3, 0.95, 0.18] },
    { dir: [-0.3, -0.62, 0.72], wide: 0.86, color: [2.4, 2.45, 3] },
    { dir: [0.1, 0.9, 0.42], wide: 0.92, color: [1.6, 0.6, 0.18] },
  ],
  glows: [{ at: [HEART[0], HEART[1], 30], color: [2.6, 1.2, 0.34], reach: 17, hard: 6 }],
};
/** A mesma luz no pano, que não espelha. */
const CLOTH: Scene = { ...SCENE, windows: [{ dir: [-0.3, -0.6, 0.74], wide: 0.7, color: [0.9, 0.7, 0.66] }] };
const BLACK: Metal = { tint: [0.084, 0.09, 0.122], matte: 0.09 };
const GOLD: Metal = { tint: [1.35, 0.8, 0.21], matte: 0.06, own: 0.8 };

/** A máscara: um rosto calmo de olhos fundos, boca fechada, o meio dos olhos em 0, 0. */
const maskParts = ({ L, M }: Tools): Part[] => [
  M(0, 5, -3, 17.4, 28, 14),
  M(0, -13, 1, 13, 10, 11),
  ...([-1, 1] as const).flatMap((s) => [
    L([s * 14, -3.4, 5.4, 1.8], [s * 8.4, -6.4, 10.4, 2.5], [s * 2.4, -4.6, 12.4, 2]),
    M(s * 9.4, 8.6, 7.4, 5, 4.2, 4.2, s * 24),
    L([s * 10.6, 9, 7.4, 3], [s * 8.6, 17, 7.2, 2.6], [s * 5, 24, 8, 2.6]),
  ]),
  L([0, -5.4, 12, 2], [0, 3, 15.8, 1.9], [0, 10, 18.4, 2.7]),
  L([-3.3, 11.6, 13.2, 1.6], [0, 12.4, 15.6, 1.5], [3.3, 11.6, 13.2, 1.6]),
  L([-5.4, 18.8, 11.2, 0.9], [-2, 17.8, 12.8, 1.2], [0, 18.2, 13, 1.1], [2, 17.8, 12.8, 1.2], [5.4, 18.8, 11.2, 0.9]),
  L([-4, 21, 11.2, 0.9], [0, 21.5, 12.4, 1.4], [4, 21, 11.2, 0.9]),
  M(0, 27.6, 7.4, 6, 4.2, 5.4),
];
const maskCreases = ({ C }: Tools): Crease[] => [
  ...([-1, 1] as const).flatMap((s) => [C(2.2, 4, [s * 11.6, 0.6], [s * 7.4, 1.6], [s * 3.6, 1.4]), C(0.8, 1, [s * 4, 11.6], [s * 7, 15], [s * 8.2, 19])]),
  C(0.55, 1.4, [-6, 19.6], [0, 19.9], [6, 19.6]),
];

/** Um crânio de gente, de frente, com 20 de largura; `turn` vira o rosto para um lado e `jaw` diz se ele ainda tem o queixo. */
const skullParts = (turn: number, jaw: boolean) => ({ L, M }: Tools): Part[] => [
  M(0, -5, 0, 10.4, 9.8, 10),
  M(turn * 0.8, -1, 4, 9.2, 7, 7),
  ...([-1, 1] as const).flatMap((s) => [L([s * 8.4 + turn, -3.4, 5, 1.4], [s * 4.6 + turn, -4.4, 8.8, 1.7], [s * 1.4 + turn, -2.6, 9.4, 1.4]), L([s * 9 + turn * 0.6, 1.6, 4, 1.4], [s * 6.4 + turn, 4, 8, 1.7], [s * 3 + turn, 5.4, 9, 1.6])]),
  L([turn, 4, 8, 4], [turn * 1.1, 8, 8.6, 3.6]),
  ...(jaw ? [L([-8 + turn * 0.6, 4, 1, 1.8], [-6.6 + turn, 10, 3, 1.9], [-3 + turn, 13.6, 7, 2], [3 + turn, 13.6, 7, 2], [6.6 + turn, 10, 3, 1.9], [8 + turn * 0.6, 4, 1, 1.8])] : []),
];

function draw() {
  const r = rng(1010);
  const zones = calm(P, '#050203', 0.95, true, 'vm');
  const dust = film(`${P}-grao`, 10, 0.12);
  const smith = forge(P, { scene: SCENE, metal: BLACK, from: 280, dent: 0.2, gold: ['#fff2c0', '#eeb444', '#7c4a10'], stone: ['#ffb8a0', '#d01a28', '#380208'] });
  const { plate, gold, gem } = smith;
  let defs0 = '';
  let count = 0;
  const soft = (d: string, c: string, o: number, blur: string): string => el(d, `fill="${c}" fill-opacity="${o}" filter="url(#${P}-${blur})"`);
  const turned = (o: PlateLook): PlateLook => ({ ...o, form: o.form && flipped(o.form), grooves: o.grooves && mirror(o.grooves), ridges: o.ridges?.map((c) => ({ ...c, line: flipPts(c.line) })), open: o.open && flipped(o.open) });

  /** O ouro no fundo das fendas: a beira do aço partido, o clarão e o metal derretido. As fendas param na beira da placa. */
  const molten = (d: string, vs: readonly Vein[], hot = 1): string => {
    if (!vs.length) return '';
    const id = `${P}-q${count++}`;
    defs0 += `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
    const [wide, body, warm, core] = [veinsOf(vs, 1.5), veinsOf(vs, 0.9), veinsOf(vs, 0.58), veinsOf(vs, 0.3)];
    return (
      `<g clip-path="url(#${id})">` + el(body, `fill="#ff6a10" stroke="#ff6a10" stroke-width="4.4" stroke-opacity="${0.4 * hot}" fill-opacity="${0.6 * hot}" filter="url(#${P}-b3)" style="mix-blend-mode:screen"`) +
      el(wide, 'fill="none" stroke="#d09a70" stroke-width=".7" stroke-opacity=".55" transform="translate(-.5 -.6)"') + el(wide, 'fill="#060102" stroke="#060102" stroke-width=".5" stroke-linejoin="round"') +
      el(body, 'fill="#e2560e"') + el(warm, 'fill="#ffb02e" stroke="#ffb02e" stroke-width=".3"') + el(core, 'fill="#fff0b4" stroke="#fff0b4" stroke-width=".25"') + '</g>'
    );
  };
  type Vein = readonly [number, Pt, number, number, number];
  const veinsOf = (vs: readonly Vein[], k: number): string => vs.map(([s, a, deg, len, w]) => fissure(s, a, deg, len * 1.15, w * k, 3, 34)).join('');
  /** A placa rachada; `both` põe também a do outro lado, com fendas próprias. */
  const broken = (d: string, o: PlateLook, vs: readonly Vein[]): string => plate(d, o) + molten(d, vs);
  const pair = (d: string, o: PlateLook, left: readonly Vein[], right: readonly Vein[]): string => broken(d, o, left) + broken(mirror(d), turned(o), right.map(([s, [x, y], deg, len, w]): Vein => [s, [300 - x, y], 180 - deg, len, w]));

  const lit0 = (d: string): string => `<g filter="url(#${P}-beira)">${d}</g>`;

  // ---- a capa aberta como asas: o forro carmim em pregas que saem do ombro, a beira negra e os farrapos
  const wing = (s: 1 | -1, seed: number): string => {
    const t = rng(seed);
    const X = (x: number): number => 150 + s * (150 - x);
    let d = `M${X(134)} 202C${X(112)} 190 ${X(94)} 186 ${X(76)} 190C${X(56)} 197 ${X(38)} 214 ${X(12)} 212`;
    let y = 212;
    while (y < 404) {
      const h = between(t, 12, 38);
      const inner = 24 + between(t, -4, 14);
      const tip = 13 + between(t, -5, 12);
      d += `C${f(X(20))} ${f(y + h * 0.3)} ${f(X(inner))} ${f(y + h * 0.5)} ${f(X(inner))} ${f(y + h * 0.72)}C${f(X(inner - 2))} ${f(y + h * 0.9)} ${f(X(tip + 6))} ${f(y + h * 0.98)} ${f(X(tip))} ${f(y + h)}`;
      y += h;
    }
    return d + `L${X(30)} 440L${X(150)} 440L${X(150)} 210Z`;
  };
  const wrinkle = fbm(103, 3);
  const pleat = (t: number): number => (Math.cos(t) ** 2 + 0.035) ** 0.4;
  /** A prega em `x, y` do lado esquerdo: o ângulo a partir do ombro, com o balanço do pano. */
  const ray = (x: number, y: number): [number, number] => { const [dx, dy] = [104 - x, y - 170]; const d = Math.hypot(dx, dy); return [Math.atan2(dy, dx) * 8.6 + wrinkle(x / 60, y / 60) * 1.5 + d / 90, d]; };
  const cloakAt = (s: 1 | -1) => (x0: number): number => (s < 0 ? x0 : 300 - x0);
  const cloak = ([-1, 1] as const).map((s) => {
    const X = cloakAt(s);
    const id = `${P}-capa${s < 0 ? 'e' : 'd'}`;
    const art = fabric({
      id, d: wing(s, s < 0 ? 1021 : 1022), box: s < 0 ? [4, 176, 152, 440] : [148, 176, 296, 440], scene: CLOTH,
      height: (x0, y) => { const [a, d] = ray(X(x0), y); return (pleat(a) * 0.9 + pleat(a * 2.3 + 1) * 0.16) * (4 + d * 0.11); },
      tint: (x0, y) => {
        const x = X(x0);
        const [a, d] = ray(x, y);
        const v = clamp(pleat(a) * 1.4 - 0.16) ** 1.4;
        // Negra na beira de fora e em cima; carmim por dentro; na sombra do corpo, escura outra vez.
        const lining = clamp((x - 18) / 22) * clamp((d - 26) / 40);
        const near = 0.62 + 0.38 * clamp((112 - x) / 34);
        const low = 1 - 0.66 * clamp((y - 322) / 90);
        const k = (0.16 + 0.84 * v) * near * low * (s > 0 ? 1 - 0.42 * clamp((y - 296) / 50) : 1);
        const c = blend([0.05, 0.036, 0.04], [0.64, 0.026, 0.034], lining);
        return [c[0] * k, c[1] * k, c[2] * k];
      },
      through: (x0, y) => { const x = X(x0); const k = clamp((44 - x) / 26) * Math.exp(-(((y - 226) / 60) ** 2)) * pleat(ray(x, y)[0]); return [0.16 * k, 0.035 * k, 0.01 * k]; },
      step: 2.7, tones: 7, haze: `${P}-pano`,
    });
    defs0 += art.defs;
    return `<g filter="url(#${P}-beira)">${art.body}</g>`;
  }).join('');

  // ---- da cinta para baixo: a saia de pano rasgado que desce até os crânios, o tabardo carmim e as escarcelas em três lâminas
  const half = (y: number): number => 47 + (y - 310) * 0.27;
  const hang = (x: number, y: number): number => { const u = (x - 150) / half(y); return u * 13.5 + 0.5 * Math.sin(u * 7 + 1) + 0.35 * Math.sin(y / 21 + u * 4) + 0.8; };
  const robe = fabric({
    id: `${P}-saia`, d: 'M103 306L197 306C204 338 213 372 224 402L217 412L209 403L201 415L191 404L181 416L172 405L161 417L150 406L139 417L128 405L119 416L109 404L99 415L91 403L83 412L76 402C87 372 96 338 103 306Z', box: [74, 304, 226, 418], scene: CLOTH,
    height: (x, y) => (pleat(hang(x, y)) * 0.92 + pleat(hang(x, y) * 2.1 + 1) * 0.14) * (3.4 + clamp((y - 306) / 90) * 5) + Math.cos((x - 150) / 40) * 8,
    tint: (x, y) => { const k = (0.12 + 0.88 * clamp(pleat(hang(x, y)) * 1.5 - 0.28) ** 1.3) * (x > 178 ? 1 - 0.4 * clamp((y - 330) / 40) : 1); return [0.115 * k, 0.085 * k, 0.115 * k]; },
    step: 2.6, tones: 6, haze: `${P}-pano`,
  });
  const TABARD = 'M136 318L164 318C165 344 167 368 170 386L165 394L161 388L156 401L150 392L144 402L139 389L134 395L130 386C133 368 135 344 136 318Z';
  const drape = (x: number, y: number): number => (x - 150) / 5.4 + 0.5 * Math.sin(y / 17) + 0.9;
  const tabard = fabric({
    id: `${P}-tabardo`, d: TABARD, box: [128, 316, 172, 404], scene: CLOTH,
    height: (x, y) => pleat(drape(x, y)) * 3.4 * clamp((y - 316) / 30, 0.25, 1) + Math.cos((x - 150) / 14) * 4,
    tint: (x, y) => { const k = (0.2 + 0.8 * clamp(pleat(drape(x, y)) * 1.7 - 0.5) ** 1.2) * (0.3 + 0.7 * clamp((y - 334) / 30)); return [0.52 * k, 0.022 * k, 0.03 * k]; },
    step: 1.5, tones: 7, haze: `${P}-pano`,
  });
  defs0 += robe.defs + tabard.defs;
  const TASSETS = ['M94.6 348C108 355 124 359 136 359L131 380C126 385 120 389 112 392C104 386 96 377 89.6 367Z', 'M97.4 329C111 336 127 340 139.6 340L136.4 362C124 362 107 358 93 351Z', 'M101 310C114 316 130 320 143 321L140 343C127 343 110 339 96 332Z'];
  const legs =
    lit0(robe.body) + soft(TABARD, '#000', 0.8, 'b3') + lit0(tabard.body) +
    TASSETS.map((d, i) => pair(d, { form: add(barrel([124, 306], [112, 392], 27, 26), (x, y) => -Math.abs(x - 122 + (y - 312) * 0.13) * 0.3), bevel: 2, lip: 1.1, trim: 0.8, z: 6 + i * 3 }, i === 1 ? [[1101, [124, 336], 116, 26, 2.2]] : i === 0 ? [[1105, [112, 358], 70, 26, 2]] : [], i === 2 ? [[1102, [112, 316], 66, 26, 2.2]] : [])).join('');

  // ---- a saia: quatro lâminas em bico
  const hoop = (y: number, w0: number, w1: number, h: number, dip: number): string => `M${f(150 - w0)} ${f(y)}C${f(150 - w0 * 0.5)} ${f(y + 6)} ${f(150 - 12)} ${f(y + 7)} 150 ${f(y + 7)}C${f(150 + 12)} ${f(y + 7)} ${f(150 + w0 * 0.5)} ${f(y + 6)} ${f(150 + w0)} ${f(y)}L${f(150 + w1)} ${f(y + h)}C${f(150 + w1 * 0.55)} ${f(y + h + 7)} ${f(150 + 14)} ${f(y + h + 7)} 150 ${f(y + h + 7 + dip)}C${f(150 - 14)} ${f(y + h + 7)} ${f(150 - w1 * 0.55)} ${f(y + h + 7)} ${f(150 - w1)} ${f(y + h)}Z`;
  const VEINS: readonly (readonly Vein[])[] = [[[1114, [172, 312], 64, 24, 2]], [[1116, [146, 296], 100, 24, 2.6]]];
  const skirt = [[305, 43, 50, 17, 9], [289, 38, 44, 18, 6]].map(([y, a, b, h, d], i) => broken(hoop(y!, a!, b!, h!, d!), { form: add(barrel([150, y! - 10], [150, y! + 40], b! + 6, b! + 6, 0.7), (x) => -Math.abs(x - 150) * 0.16), trim: 0.7, z: 8 + i * 3, bevel: 2.6 }, VEINS[i]!)).join('');

  // ---- o peito, com o nicho da ampulheta
  const BREAST = 'M106 198C124 205 138 208 150 208C162 208 176 205 194 198L206 212C200 226 199 238 201 250C198 268 191 281 183 292C172 297.6 161 300 150 300C139 300 128 297.6 117 292C109 281 102 268 99 250C101 238 100 226 94 212Z';
  const breast = broken(BREAST, {
    form: add(dome([150, 254], [64, 82], 34), (x) => -Math.abs(x - 150) * 0.12), bevel: 3.4, lip: 1.1, trim: 1.8, z: 6,
    ridges: [[[112, 262], [128, 276], [150, 281], [172, 276], [188, 262]], [[116, 274], [130, 286], [150, 290], [170, 286], [184, 274]]].map((l) => ({ line: l as unknown as Pt[], width: 1.6, depth: 1.8 })),
  }, [[1121, [138, 232], 205, 40, 3.2], [1122, [162, 230], -28, 40, 3.2], [1123, [137, 256], 150, 34, 2.8], [1124, [163, 258], 34, 34, 2.8], [1125, [144, 268], 104, 28, 2.6], [1126, [158, 219], -70, 14, 2.2]]);
  // A ampulheta: o aro de ouro no nicho, o vidro, a areia acesa e as duas tampas.
  const [hx, hy] = HEART;
  const GLASS = `M${hx - 8.4} ${hy - 15}C${hx - 8.8} ${hy - 7} ${hx - 1.6} ${hy - 3} ${hx - 1.3} ${hy}C${hx - 1.6} ${hy + 3} ${hx - 8.8} ${hy + 7} ${hx - 8.4} ${hy + 15}L${hx + 8.4} ${hy + 15}C${hx + 8.8} ${hy + 7} ${hx + 1.6} ${hy + 3} ${hx + 1.3} ${hy}C${hx + 1.6} ${hy - 3} ${hx + 8.8} ${hy - 7} ${hx + 8.4} ${hy - 15}Z`;
  const SAND = `M${hx - 7} ${hy - 9}C${hx - 5.4} ${hy - 5} ${hx - 1.2} ${hy - 2.4} ${hx - 0.7} ${hy}L${hx + 0.7} ${hy}C${hx + 1.2} ${hy - 2.4} ${hx + 5.4} ${hy - 5} ${hx + 7} ${hy - 9}C${hx + 3} ${hy - 7.4} ${hx - 3} ${hy - 7.4} ${hx - 7} ${hy - 9}ZM${hx - 7.8} ${hy + 14.4}C${hx - 7} ${hy + 9} ${hx - 2} ${hy + 6} ${hx} ${hy + 4.6}C${hx + 2} ${hy + 6} ${hx + 7} ${hy + 9} ${hx + 7.8} ${hy + 14.4}Z`;
  const cap = (y: number, up: boolean): string => plate(`M${hx - 12.4} ${y - 2.6}C${hx - 6} ${y - 3.6} ${hx + 6} ${y - 3.6} ${hx + 12.4} ${y - 2.6}L${hx + 11} ${y + 2.6}C${hx + 5} ${y + 3.6} ${hx - 5} ${y + 3.6} ${hx - 11} ${y + 2.6}Z`, { metal: GOLD, form: barrel([hx - 13, y], [hx + 13, y], 4, 4), bevel: 1, z: 30, step: 0.8, drop: 0.9 }) + gem(hx, y + (up ? -0.2 : 0.2), 1.7);
  const NICHE = `M${hx} ${hy - 24}C${hx + 9} ${hy - 23} ${hx + 16} ${hy - 13} ${hx + 16} ${hy}C${hx + 16} ${hy + 13} ${hx + 9} ${hy + 23} ${hx} ${hy + 24}C${hx - 9} ${hy + 23} ${hx - 16} ${hy + 13} ${hx - 16} ${hy}C${hx - 16} ${hy - 13} ${hx - 9} ${hy - 23} ${hx} ${hy - 24}Z`;
  const hourglass =
    `<circle cx="${hx}" cy="${hy}" r="34" fill="url(#${P}-coracao)" style="mix-blend-mode:screen"/>` + el(NICHE, `fill="url(#${P}-nicho)"`) + el(NICHE, 'fill="none" stroke="#050102" stroke-width="4"') + el(NICHE, `fill="none" stroke="url(#${P}-ouro)" stroke-width="2.2" filter="url(#${P}-debrum)"`) +
    el(GLASS, `fill="#ffb040" fill-opacity=".6" filter="url(#${P}-b3)"`) + el(GLASS, `fill="url(#${P}-vidro)" stroke="#ffe2a0" stroke-width=".7" stroke-opacity=".9"`) + el(SAND, `fill="#ffd468" filter="url(#${P}-b1)"`) + el(SAND, 'fill="#fff6d2"') + el(`M${hx} ${hy}L${hx} ${hy + 6}`, 'stroke="#fff8dc" stroke-width="1"') +
    el(`M${hx - 6.4} ${hy - 13}C${hx - 6.4} ${hy - 8} ${hx - 3.4} ${hy - 4.6} ${hx - 1.8} ${hy - 2.4}M${hx - 6.4} ${hy + 13}C${hx - 6.4} ${hy + 9} ${hx - 4.6} ${hy + 6.4} ${hx - 3} ${hy + 4.6}`, 'fill="none" stroke="#fff" stroke-width=".9" stroke-opacity=".75" stroke-linecap="round"') +
    [-1, 1].map((s) => el(`M${hx + s * 10.6} ${hy - 15}C${hx + s * 9.4} ${hy - 5} ${hx + s * 9.4} ${hy + 5} ${hx + s * 10.6} ${hy + 15}`, 'fill="none" stroke="#1a0a02" stroke-width="2.6"') + el(`M${hx + s * 10.6} ${hy - 15}C${hx + s * 9.4} ${hy - 5} ${hx + s * 9.4} ${hy + 5} ${hx + s * 10.6} ${hy + 15}`, `fill="none" stroke="url(#${P}-ouro)" stroke-width="1.6"`)).join('') +
    cap(hy - 16.6, true) + cap(hy + 16.6, false);

  // ---- os ombros: a concha, duas lâminas e os espinhos de ouro negro
  const CAP = 'M136 197C128 183 110 175 92 177C71 180 57 195 54 217C54 225 55.4 231 58 236C74 227 98 223.6 126 230C134 219 139 208 136 197Z';
  const LAME1 = 'M57 232C76 222.6 102 220.6 126.6 228L122 245C102 238.6 80 240 62.6 249.6C58.6 244.4 57 238.4 57 232Z';
  const horn = (s: 1 | -1): string => ([[[70, 190], [46, 160], 5.4], [[89, 179], [75, 143], 6], [[109, 178], [103, 151], 4.6]] as const).map(([a, b, w]) => { const X = (p: Pt): Pt => [150 + s * (150 - p[0]), p[1]]; const t = thorn(X(a), X(b), w); return plate(t.spike, { metal: { tint: [0.2, 0.18, 0.19], matte: 0.08 }, form: barrel(X(a), X(b), w, 0.8), bevel: 0.8, step: 0.9, z: 20, drop: 0 }) + gold(t.foot, 0.6); }).join('');
  const pauldrons =
    pair(LAME1, { form: dome([96, 222], [44, 48], 24), trim: 0.7, z: 12, bevel: 8, lip: 0.9 }, [[1133, [104, 228], 130, 30, 2.4]], []) + horn(-1) + horn(1) +
    pair(CAP, { form: dome([97, 218], [47, 46], 36), trim: 2, bevel: 3.2, z: 16, ridges: [{ line: [[66, 212], [80, 197], [96, 190], [120, 190]], width: 1.8, depth: 1.5 }], grooves: 'M62 224C80 215 104 212.4 130 218.6' }, [[1135, [116, 186], 148, 52, 3.4], [1136, [94, 200], 80, 26, 2.4]], [[1137, [84, 184], 70, 44, 3.2], [1138, [98, 206], 20, 26, 2.4]]);

  // ---- os braços: caídos, um pouco abertos, com a palma virada para quem olha
  const ELBOW: Pt = [62, 277];
  const WRIST: Pt = [43, 326];
  const upper = pair(sleeve([91, 220], [64, 274], 15.6, 12.8), { metal: { tint: [0.105, 0.114, 0.152], matte: 0.1 }, form: barrel([91, 220], [64, 274], 17, 14), z: 4, bevel: 1.8 }, [], []);
  const fore = pair(sleeve(ELBOW, WRIST, 14, 9.8), { form: add(barrel(ELBOW, WRIST, 15.4, 11), (x, y) => -Math.abs((x - ELBOW[0]) * 0.932 + (y - ELBOW[1]) * 0.361) * 0.3), z: 20, bevel: 1.8 }, [[1149, [58, 291], 108, 30, 2.4]], [[1144, [54, 292], 112, 30, 2.4]]);
  // A cotoveleira: uma lâmina em cima, outra embaixo e a concha no meio, com um espinho curto para fora.
  const JOINT = place(ELBOW[0], ELBOW[1], 23);
  const inJoint = (x: number, y: number): Pt => put(JOINT, [x, y]) as Pt;
  const elbow =
    pair(move('M-13 2.4C-6 6 6 6 13 2.4L12.6 12.4C6 16 -6 16 -12.6 12.4Z', JOINT), { form: barrel(inJoint(0, 0), inJoint(0, 18), 15, 14), trim: 0.7, bevel: 1.4, z: 22 }, [], []) +
    pair(move('M-14.6 -13C-7 -16.6 7 -16.6 14.6 -13L13.8 -3C7 0 -7 0 -13.8 -3Z', JOINT), { form: barrel(inJoint(0, -18), inJoint(0, 2), 16.4, 15), trim: 0.7, bevel: 1.4, z: 23 }, [], []) +
    pair(move('M-22 2C-15 -3 -12 -9.6 -1 -9.8C7 -9.8 12 -5.4 12.2 0C12 5.6 7 9.8 -1 9.8C-9 9.8 -14 5.6 -22 2Z', JOINT), { form: add(dome(ELBOW, [16, 14], 10), (x, y) => -Math.abs((x - ELBOW[0]) * 0.39 - (y - ELBOW[1]) * 0.92) * 0.34), trim: 1, z: 26 }, [], []);

  /** A mão aberta, a palma para a frente: a palma, os quatro dedos em leque, um pouco dobrados, e o polegar para dentro. */
  const handAt = (s: 1 | -1) => {
    const m = place(s < 0 ? 37.6 : 262.4, 349, s < 0 ? 193 : -193, 1.12, s > 0);
    const c = clay({
      mid: [s < 0 ? 37.6 : 262.4, 354], zoom: 4, at: m, join: 1.4, fold: 2.4, level: -0.35,
      parts: ({ L, M }) => [
        L([1, 12.6, -2, 6.8], [0.4, 8, -1, 7.8]), M(-0.4, 0, 0, 9.4, 9.6, 4.6), M(5.4, 3.4, 2, 4.4, 6, 4), M(-5.6, 3, 1.6, 3.8, 6, 3.6),
        ...([[-7.4, -5.4, -21, 14, 2.15], [-2.7, -8, -7, 17.4, 2.45], [2.3, -8, 5, 18, 2.5], [6.9, -5.8, 17, 15.6, 2.4]] as const).flatMap(([x, y, deg, l, w]) => {
          const [dx, dy] = [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
          const q = (t: number, z: number, k: number): readonly [number, number, number, number] => [x + dx * l * t, y + dy * l * t, z, w * k];
          return [L(q(-0.24, 0.4, 0.96), q(0.3, 1.2, 1.02), q(0.38, 1.6, 0.96)), L(q(0.4, 1.8, 0.98), q(0.7, 3.4, 0.94)), L(q(0.73, 3.8, 0.94), q(1, 6, 0.78))];
        }),
        L([6.4, 6, 2, 3.4], [12, 1.6, 4, 2.9]), L([12.4, 1.2, 4.2, 2.8], [15.4, -5.6, 6.2, 2.3]),
      ],
      creases: ({ C }) => [C(0.7, 1.3, [-7, -1], [-1, -2.4], [6, -3.4]), C(0.7, 1.2, [-7.6, 2.4], [-2, 1.4], [2.6, -1]), C(0.8, 1.4, [3.4, -4], [1, 2], [1.4, 9])],
    });
    const glow: WetLamp[] = [
      { at: [...(put(m, [1, -14]) as [number, number]), 22], color: [1.3, 0.74, 0.24], reach: 13, wrap: 0, gloss: 0.6, shine: 18, shadow: 0.25, glint: [1.3, 0.9, 0.4] },
      { dir: [s * 0.5, -0.5, 0.7], color: [0.8, 0.82, 1.04], wrap: 0, gloss: 0.8, shine: 20, shadow: 0.6, glint: [0.6, 0.62, 0.8] },
      { dir: [s * 0.94, -0.2, 0.1], color: [2.6, 1.2, 0.4], wrap: 0, tight: 2, shadow: 0 },
    ];
    const cuff = plate(move('M-14.4 25C-8 20 8 20 15 25L10 11.4C5 8.6 -5 8.6 -9.4 11.4Z', m), { form: barrel(put(m, [0.6, 27]) as [number, number], put(m, [0.4, 8]) as [number, number], 16.4, 10.4), trim: 1.1, bevel: 1.4, z: 30, step: 0.9 });
    const joints = [[-7.4, -5.4, -21, 14, 2.3], [-2.7, -8, -7, 17.4, 2.6], [2.3, -8, 5, 18, 2.7], [6.9, -5.8, 17, 15.6, 2.6]].flatMap(([x, y, deg, l, w]) => [0.38, 0.72].map((t) => { const a = (deg! * Math.PI) / 180; const [cx, cy] = [x! + Math.sin(a) * l! * t, y! - Math.cos(a) * l! * t]; const [nx, ny] = [Math.cos(a) * w!, Math.sin(a) * w!]; return `M${f(cx - nx)} ${f(cy - ny)}Q${f(cx + Math.sin(a) * -0.9)} ${f(cy + Math.cos(a) * 0.9)} ${f(cx + nx)} ${f(cy + ny)}`; })).join('');
    return {
      hand: el(c.outline, `transform="translate(0 1.6)" fill="#040102" fill-opacity=".85" filter="url(#${P}-b2)"`) + flesh(c, { id: `${P}-mao${s < 0 ? 'e' : 'd'}`, lamps: glow, ambient: [0.07, 0.065, 0.085], tint: () => [0.046, 0.049, 0.07], haze: `${P}-fino`, step: 0.8, fine: 6 }) + el(move(joints, m), 'fill="none" stroke="#050102" stroke-width=".8" stroke-opacity=".9"') + el(move(joints, m), 'fill="none" stroke="#f0b860" stroke-width=".5" stroke-opacity=".8" transform="translate(0 .7)"') + cuff,
      tip: put(m, [1, -14]) as Pt,
    };
  };
  const [handL, handR] = [handAt(-1), handAt(1)];

  // ---- a gola, o elmo, a máscara e a coroa
  const collar = plate('M104 196C122 210 137 217 150 217C163 217 178 210 196 196L186 187C173 197 161 201 150 201C139 201 127 197 114 187Z', { form: add(barrel([150, 184], [150, 224], 46, 50, 0.6), (x) => -Math.abs(x - 150) * 0.1), trim: 1.3, z: 14, bevel: 2.6 });
  const gorget = plate('M121 187C129 198 139 204 150 204C161 204 171 198 179 187L174 172C168 182 160 187 150 187C140 187 132 182 126 172Z', { form: add(barrel([150, 170], [150, 210], 32, 38, 0.7), (x) => -Math.abs(x - 150) * 0.2), trim: 1.1, z: 18, bevel: 2.2 });
  const helm = plate('M150 118C133 119 122.6 132 122 150C121.6 166 123 178 128 188C133 196 141 201 150 202C159 201 167 196 172 188C177 178 178.4 166 178 150C177.4 132 167 119 150 118Z', { form: dome([150, 160], [30, 46], 24), trim: 1.5, bevel: 2.6, z: 20 });
  const M = place(150, 158, 0, 1.1);
  const face = clay({ mid: [150, 164], zoom: 4, at: M, join: 2.4, fold: 4, level: -0.4, parts: maskParts, creases: maskCreases });
  const goldLamps: WetLamp[] = [
    { dir: [-0.5, -0.62, 0.6], color: [0.78, 0.66, 0.5], wrap: 0, gloss: 2.6, shine: 34, shadow: 0.7, glint: [2.2, 1.9, 1.3] },
    { dir: [0.1, 0.88, 0.42], color: [0.9, 0.4, 0.12], wrap: 0, gloss: 1.2, shine: 18, shadow: 0.2 },
    { dir: [0.95, -0.16, 0.12], color: [2.4, 1.2, 0.36], wrap: 0, tight: 2.2, shadow: 0 },
    { dir: [-0.95, -0.1, 0.12], color: [1.2, 0.6, 0.18], wrap: 0, tight: 2.2, shadow: 0 },
  ];
  const mask =
    soft(face.outline, '#000', 0.95, 'b3') + flesh(face, { id: `${P}-mascara`, lamps: goldLamps, ambient: [0.05, 0.034, 0.02], tint: () => [0.94, 0.6, 0.2], haze: `${P}-liso`, step: 0.74, fine: 7 }) +
    el(face.outline, `fill="none" stroke="url(#${P}-ouro)" stroke-width="1.1" filter="url(#${P}-debrum)"`) + molten(face.outline, [[1151, [164, 138], 108, 30, 1.7]], 0.5);
  const CARVE = move('M-13.4 -7.6C-10.4 -9 -5.6 -7 -2.4 -3.4C-1.8 1 -2.4 6.6 -3.8 10.4C-4.2 12.4 -2.8 13.6 -1.2 12.9M13.4 -7.6C10.4 -9 5.6 -7 2.4 -3.4C1.8 1 2.4 6.6 3.8 10.4C4.2 12.4 2.8 13.6 1.2 12.9M-6 20.2C-4 19.3 -1.6 19 0 19.5C1.6 19 4 19.3 6 20.2M-2.6 24.2C-1.2 23.7 1.2 23.7 2.6 24.2M-9.6 10.6C-8.8 15 -9 19 -7.4 23M9.6 10.6C8.8 15 9 19 7.4 23', M);
  const carved = el(CARVE, 'fill="none" stroke="#4a2004" stroke-width=".95" stroke-opacity=".72" stroke-linecap="round"') + el(CARVE, 'fill="none" stroke="#fff2bc" stroke-width=".5" stroke-opacity=".75" stroke-linecap="round" transform="translate(.5 .8)"');
  const EYE = 'M-11.6 -0.2C-8.8 -1 -5.6 -0.6 -2.8 2C-5.6 3 -9 2.6 -11.6 -0.2Z';
  const eyesD = move(EYE + mirror(EYE, 0), M);
  const eyes = el(move('M-13 -1.6C-9 -4.6 -4 -3.4 -1.6 1.6C-4.6 5 -10 4.6 -13 -1.6ZM13 -1.6C9 -4.6 4 -3.4 1.6 1.6C4.6 5 10 4.6 13 -1.6Z', M), `fill="#2a0c02" fill-opacity=".86" filter="url(#${P}-b1)"`) + el(eyesD, `fill="#ff6a18" stroke="#ff6a18" stroke-width="8" stroke-opacity=".55" filter="url(#${P}-b6)" style="mix-blend-mode:screen"`) + el(eyesD, `fill="#ff8a20" stroke="#ff8a20" stroke-width="4" stroke-opacity=".9" filter="url(#${P}-b3)" style="mix-blend-mode:screen"`) + el(eyesD, 'fill="#2a0e02" stroke="#2a0e02" stroke-width="1.3"') + el(eyesD, `fill="#ffa628" stroke="#ff7a14" stroke-width="1" filter="url(#${P}-b05)"`) + el(move('M-10 0.2C-8 -0.2 -5.8 0.2 -4 1.8C-6 2.3 -8.4 2 -10 0.2ZM10 0.2C8 -0.2 5.8 0.2 4 1.8C6 2.3 8.4 2 10 0.2Z', M), 'fill="#fffbe4"');

  // A coroa de espinhos: dois galhos trançados em volta da testa e os espinhos, os altos no meio.
  const branch = (phase: number, z: number): string => {
    const pts = Array.from({ length: 21 }, (_, i): Pt => { const t = i / 20; const x = 119 + 62 * t; return [x, 142.6 - 6.4 * Math.sin(Math.PI * t) + Math.sin(t * Math.PI * 4.5 + phase) * 2.3]; });
    const ks = spine(pts, 40);
    return plate(ribbon(ks, (u) => 3 * Math.min(1, Math.sin(Math.PI * clamp(u, 0.01, 0.99)) * 3.2 + 0.1)), { metal: { tint: [2.1, 0.86, 0.07], matte: 0.05, own: 0.8 }, form: (x, y) => { let best = 1e9; for (const k of ks) best = Math.min(best, (k.p[0] - x) ** 2 + (k.p[1] - y) ** 2); return 2.6 * Math.sqrt(Math.max(0.03, 1 - best / 8.4)); }, bevel: 0.6, step: 0.75, z, drop: 0.8 });
  };
  const RED_GOLD: Metal = { tint: [2.1, 0.86, 0.07], matte: 0.05, own: 0.8 };
  const POINTS: readonly (readonly [Pt, Pt, number])[] = [[[124, 143], [115, 131], 2.3], [[130, 140], [124, 121], 2.7], [[137, 138], [133.6, 116], 2.8], [[143.4, 137], [142, 121], 2.4], [[150, 136.6], [150, 109], 3.4], [[156.6, 137], [158, 121], 2.4], [[163, 138], [166.4, 116], 2.8], [[170, 140], [176, 121], 2.7], [[176, 143], [185, 131], 2.3], [[134, 143], [131, 151], 1.6], [[144, 141], [142.6, 149], 1.5], [[157, 141], [159, 149], 1.5], [[167, 143], [169.6, 150.6], 1.6]];
  const crown = POINTS.map(([a, b, w]) => plate(thorn(a, b, w).spike, { metal: RED_GOLD, form: barrel(a, b, w, 0.5), bevel: 0.6, step: 0.8, z: 32, drop: 0.5, fall: [0, 1] })).join('') + branch(0, 34) + branch(Math.PI, 36) + gem(150, 137.4, 3);

  // ---- as almas: fitas de ouro pálido que saem do monte, sobem em volta do braço e se juntam na palma
  let [soulD, soulThin] = ['', ''];
  const faces: string[] = [];
  const GHOSTS: readonly (readonly [readonly Pt[], number, number])[] = [
    [[[66, 412], [50, 396], [36, 372], [26, 340], [23, 300], [27, 262], [36, 226]], 7, 16],
    [[[98, 410], [96, 398], [88, 390], [78, 380], [72, 366], [71, 342]], 5.6, -6],
  ];
  const WISPS: readonly (readonly Pt[])[] = [[[44, 408], [34, 398], [26, 382], [28, 366], [37, 352]], [[58, 406], [54, 394], [46, 380], [42, 366], [38, 352]], [[37, 350], [24, 330], [19, 302], [28, 278], [22, 248], [30, 214]], [[40, 206], [48, 196], [46, 186], [52, 176]]];
  /** Os braços das almas, com três dedos, esticados para a palma que as chama. */
  const ARMS: readonly (readonly [readonly Pt[], number])[] = [[[[31, 246], [40, 242], [47, 234], [50, 224]], -30], [[[67, 356], [60, 354], [54, 350], [50, 344]], 40]];
  for (const s of [-1, 1] as const) {
    const X = (p: Pt): Pt => [150 + s * (150 - p[0]), p[1]];
    for (const [line, w, tilt] of GHOSTS) {
      const ks = spine(line.map(X), 60);
      soulD += ribbon(ks, (u) => w * (0.1 + 0.9 * clamp(u * 1.12) ** 1.2) * (1 + 0.16 * Math.sin(u * 15)) * (u > 0.82 ? Math.sqrt(Math.max(0, 1 - ((u - 0.82) / 0.18) ** 2)) : 1));
      soulThin += ribbon(ks.slice(0, 40), (u) => 0.4 * Math.sin(Math.PI * clamp(u, 0.02, 0.98)), w * 0.4) + ribbon(ks.slice(0, 34), (u) => 0.3 * Math.sin(Math.PI * clamp(u, 0.02, 0.98)), -w * 0.5);
      const k = ks[50]!;
      faces.push(move('M0 -7.6C3.8 -7.6 5.2 -4.6 4.8 -1.2C4.6 1.4 3.4 3 3 6C2.8 9 1.6 11 0 11.4C-1.6 11 -2.8 9 -3 6C-3.4 3 -4.6 1.4 -4.8 -1.2C-5.2 -4.6 -3.8 -7.6 0 -7.6Z', place(k.p[0], k.p[1], tilt * s, w / 5.4)));
    }
    for (const [arm, deg] of ARMS) {
      soulD += ribbon(spine(arm.map(X), 20), (u) => 1.9 - 0.9 * u);
      const [hx0, hy0] = X(arm[3]!);
      for (const [a, l] of [[-24, 5], [0, 6.4], [24, 5]] as const) { const q = ((-90 + (deg + a) * -s) * Math.PI) / 180; soulD += ribbon(spine([[hx0, hy0], [hx0 + Math.cos(q) * l * 0.5, hy0 + Math.sin(q) * l * 0.5], [hx0 + Math.cos(q) * l, hy0 + Math.sin(q) * l]], 8), (u) => 0.75 - 0.45 * u); }
    }
    for (const line of WISPS) soulThin += ribbon(spine(line.map(X), 40), (u) => 0.95 * Math.sin(Math.PI * clamp(u, 0.02, 0.98)));
  }
  const holes = GHOSTS.flatMap(([line, w, tilt]) => [-1, 1].map((s) => { const k = spine(line.map((p): Pt => [150 + s * (150 - p[0]), p[1]]), 60)[50]!; return move('M-4.1 0C-3.6 -2 -1.8 -2.2 -0.8 -0.6C-1.2 1 -3.2 1.6 -4.1 0ZM4.1 0C3.6 -2 1.8 -2.2 0.8 -0.6C1.2 1 3.2 1.6 4.1 0ZM-1.5 6.2C-0.8 5.4 0.8 5.4 1.5 6.2C0.8 7.2 -0.8 7.2 -1.5 6.2ZM-3.4 3.4C-2.8 5 -2.6 7 -1.8 8.8C-2.6 7.6 -3.6 5.4 -3.4 3.4ZM3.4 3.4C2.8 5 2.6 7 1.8 8.8C2.6 7.6 3.6 5.4 3.4 3.4Z', place(k.p[0], k.p[1], tilt * s, w / 5.6)); })).join('');
  const orbs = [handL.tip, handR.tip].map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="26" fill="url(#${P}-palma)"/>`.replace(`url(#${P}-palma)`, `url(#${P}-palma${x < 150 ? 'e' : 'd'})`)).join('');
  const souls =
    `<g style="mix-blend-mode:screen">${el(soulD, `fill="#ffb850" fill-opacity=".55" filter="url(#${P}-b3)"`)}${el(soulD, `fill="#ffd890" fill-opacity=".34" filter="url(#${P}-b1)"`)}${el(soulThin, `fill="#ffcf80" fill-opacity=".6" filter="url(#${P}-b1)"`)}${el(soulThin, 'fill="#ffeab8" fill-opacity=".42"')}${el(faces.join(''), `fill="#fff0c4" fill-opacity=".62" filter="url(#${P}-b1)"`)}</g>` + el(holes, `fill="#3a1006" fill-opacity=".78" filter="url(#${P}-b05)"`);

  // ---- o monte: crânios modelados três vezes e repetidos, coroas caídas e espadas quebradas
  const BONE = [linearOf('#e6d2a8'), linearOf('#7c5a34')] as const;
  const age = fbm(71, 4);
  const lampsOf: WetLamp[] = [
    { dir: [-0.1, -0.86, 0.42], color: [1.6, 0.86, 0.4], wrap: 0.1, gloss: 0.3, shine: 14, shadow: 0.6 },
    { dir: [-0.8, -0.1, 0.5], color: [0.42, 0.2, 0.1], wrap: 0.1, shadow: 0.4 },
    { dir: [0.9, -0.2, 0.2], color: [0.5, 0.2, 0.08], wrap: 0, tight: 1.6, shadow: 0 },
  ];
  const skulls = ([[0, true], [3.4, true], [-1.6, false]] as const).map(([turn, jaw], i) => {
    const c = clay({ mid: [0, 0], zoom: 6, join: 1.6, fold: 2.4, level: -0.4, parts: skullParts(turn, jaw), creases: ({ C }) => [C(1.7, 6, [turn - 5.6, 0], [turn - 4.2, 0.8], [turn - 3, 0.2]), C(1.7, 6, [turn + 5.6, 0], [turn + 4.2, 0.8], [turn + 3, 0.2]), C(0.4, 0.8, [2, -14], [3.4, -10], [2.4, -7])] });
    const eye = (s: number): string => `M${f(turn + s * 6.7)} ${-1.2}C${f(turn + s * 5.6)} ${-3.4} ${f(turn + s * 2.4)} ${-3} ${f(turn + s * 1.9)} ${-0.4}C${f(turn + s * 2.2)} ${2} ${f(turn + s * 5.4)} ${2.6} ${f(turn + s * 6.7)} ${-1.2}Z`;
    const nose = `M${f(turn)} 2.4C${f(turn - 1)} 3.4 ${f(turn - 1.6)} 5 ${f(turn - 1.2)} 5.8L${f(turn)} 5.2L${f(turn + 1.2)} 5.8C${f(turn + 1.6)} 5 ${f(turn + 1)} 3.4 ${f(turn)} 2.4Z`;
    let teeth = '';
    for (let k = -3; k < 3; k++) teeth += `M${f(turn + k * 1.15 + 0.1)} 8.4L${f(turn + k * 1.15 + 1.05)} 8.4L${f(turn + k * 1.15 + 0.95)} ${jaw ? 10 : 10.8}L${f(turn + k * 1.15 + 0.2)} ${jaw ? 10 : 10.8}Z` + (jaw ? `M${f(turn + k * 1.1 + 0.1)} 10.5L${f(turn + k * 1.1 + 1)} 10.5L${f(turn + k * 1.1 + 0.95)} 12L${f(turn + k * 1.1 + 0.15)} 12Z` : '');
    const body =
      flesh(c, { id: `${P}-cr${i}`, lamps: lampsOf, ambient: [0.075, 0.05, 0.045], tint: (x, y) => { const v = blend(BONE[0], BONE[1], clamp(0.25 + age(x / 4 + i * 9, y / 4) * 0.9 + 0.3 * clamp((y - 4) / 10))); return v; }, haze: `${P}-fino`, step: 0.62, fine: 7 }) +
      el(eye(-1) + eye(1) + nose, `fill="#0a0302" stroke="#0a0302" stroke-width=".9" stroke-opacity=".7" filter="url(#${P}-b05)"`) + (jaw ? el(`M${f(turn - 4.4)} 8.2L${f(turn + 4.4)} 8.2L${f(turn + 4)} 12.4L${f(turn - 4)} 12.4Z`, 'fill="#120604"') : '') + el(teeth, 'fill="#c8b083" stroke="#1c0e06" stroke-width=".3"');
    return `<g id="${P}-cranio${i}">${body}</g>`;
  });
  const lay = (i: number, x: number, y: number, s: number, deg: number, flip = false, dark = 0): string => `<ellipse cx="${x}" cy="${f(y + 10 * s)}" rx="${f(13 * s)}" ry="${f(5 * s)}" fill="#000" fill-opacity=".7" filter="url(#${P}-b2)"/><use href="#${P}-cranio${i}" transform="translate(${x} ${y}) rotate(${deg}) scale(${flip ? -s : s} ${s})"/>` + (dark ? `<ellipse cx="${x}" cy="${f(y + 1)}" rx="${f(12.4 * s)}" ry="${f(13.4 * s)}" fill="#0a0302" fill-opacity="${dark}" filter="url(#${P}-b1)"/>` : '');
  const fallen = (x: number, y: number, s: number, deg: number): string => {
    const m = place(x, y, deg, s);
    const T = (d: string): string => move(d, m);
    const old: Metal = { tint: [1.9, 1.05, 0.3], matte: 0.22, own: 0.8 };
    return (
      soft(T('M-13 6L13 6L12 10L-12 10Z'), '#000', 0.8, 'b2') + el(T('M-11.4 -1C-6 -4.6 6 -4.6 11.4 -1C6 1.4 -6 1.4 -11.4 -1Z'), 'fill="#1a0c04"') +
      plate(T('M-12 -2L-14.4 -12L-8 -5.6L-5.6 -15L-0.6 -5L5.6 -15.6L7.8 -5.6L14.4 -12L12 -2C12 2 11.6 4.6 11 7C5 9.8 -5 9.8 -11 7C-11.6 4.6 -12 2 -12 -2Z'), { metal: old, form: barrel(put(m, [0, -16]) as [number, number], put(m, [0, 12]) as [number, number], 16, 13), bevel: 1, step: 0.85, z: 20, grooves: T('M-11.6 1.4C-5 4.4 5 4.4 11.6 1.4M-11.2 5C-5 7.8 5 7.8 11.2 5') }) +
      [[-6, 4.6], [0, 5.6], [6, 4.6]].map(([a, b]) => { const [u, v] = put(m, [a!, b! - 1.4]) as [number, number]; return gem(u, v, 1.3 * s); }).join('') + [[-14.4, -12], [-5.6, -15], [5.6, -15.6], [14.4, -12]].map((p) => gold(disc(...(put(m, p as unknown as Pt) as [number, number]), 1.4 * s), 0.3)).join('')
    );
  };
  const brokenSword = (x: number, y: number, deg: number, len: number): string => {
    const m = place(x, y, deg);
    const T = (d: string): string => move(d, m);
    const across: Height = (a, b) => { const q = -(a - x) * -Math.cos((deg * Math.PI) / 180) + (b - y) * Math.sin((deg * Math.PI) / 180); return -Math.abs(q) * 0.7; };
    return plate(T(`M-3.6 0L3.6 0L3.2 ${-len + 7}L1.4 ${-len}L-0.4 ${-len + 5}L-2 ${-len + 1.6}L-3.2 ${-len + 8}Z`), { metal: { tint: [0.62, 0.56, 0.55], matte: 0.22 }, form: across, bevel: 0.7, step: 0.95, z: 10, drop: 0.7 });
  };
  const hilt = (x: number, y: number, deg: number): string => { const m = place(x, y, deg); const T = (d: string): string => move(d, m); return plate(T('M-2 0L2 0L2 -17L-2 -17Z'), { metal: { tint: [0.24, 0.1, 0.06], matte: 0.7 }, form: barrel(put(m, [0, 0]) as [number, number], put(m, [0, -17]) as [number, number], 2.6, 2.6), bevel: 0.6, step: 0.9, z: 12 }) + plate(T('M-11 -2C-5 -0.6 5 -0.6 11 -2L11 2C5 3.2 -5 3.2 -11 2Z'), { metal: { tint: [1.5, 0.86, 0.28], matte: 0.22, own: 0.8 }, form: barrel(put(m, [-12, 0]) as [number, number], put(m, [12, 0]) as [number, number], 3, 3), bevel: 0.7, step: 0.9, z: 14 }) + gold(disc(...(put(m, [0, -19]) as [number, number]), 3), 0.7); };
  const MOUND = 'M-10 430L-10 390C16 382 40 378 66 377C92 377 112 386 150 390C188 386 208 377 234 378C260 379 284 384 310 392L310 430Z';
  const mound =
    soft('M90 392C120 384 180 384 210 392L210 410L90 410Z', '#000', 0.8, 'b3') + el(MOUND, `fill="url(#${P}-monte)"`) +
    brokenSword(63, 392, 7, 34) + brokenSword(239, 392, -9, 32) + brokenSword(264, 392, 10, 36) + hilt(30, 388, -24) +
    lay(0, 62, 386, 0.84, 22, false, 0.24) + lay(2, 238, 388, 0.8, -28, true, 0.5) +
    lay(1, 80, 389, 1.02, -22) + lay(2, 221, 391, 0.98, 58, false, 0.5) + lay(0, 41, 392, 1.08, -14) + lay(1, 254, 392, 1, 16, true, 0.54) + lay(2, 18, 396, 0.9, 64, false, 0.2) + lay(0, 281, 395, 0.96, -20, false, 0.45) +
    fallen(82, 396, 1.02, -20) + lay(0, 116, 397, 0.98, 18) + lay(2, 186, 397, 0.98, -24, true, 0.2) + fallen(216, 399, 0.94, 17) + soft('M198 384L236 384L236 408L198 408Z', '#0a0302', 0.5, 'b3') + lay(1, 151, 398, 1.08, -9) + lay(2, 131, 402, 0.82, -72, false, 0.2) + lay(0, 171, 402, 0.9, 40, false, 0.26) +
    lay(2, 62, 402, 1.16, 12, true) + lay(0, 88, 407, 0.94, -34, false, 0.15) + lay(1, 236, 404, 1.1, -14, true, 0.34) + lay(0, 214, 408, 0.86, 26, false, 0.4) + lay(1, 28, 409, 1.02, -30, true, 0.1) + lay(2, 264, 409, 1.06, 24, false, 0.42) +
    el('M-10 430L-10 412C60 407 240 407 310 412L310 430Z', `fill="url(#${P}-pe)"`);

  const behind = `<g transform="translate(0 12)">` + lay(2, 96, 378, 0.86, 24, false, 0.42) + lay(0, 74, 376, 0.8, -30, false, 0.42) + lay(1, 150, 377, 0.78, 14, false, 0.5) + lay(1, 205, 377, 0.84, -26, true, 0.52) + lay(0, 227, 375, 0.78, 34, false, 0.55) + lay(2, 52, 377, 0.76, 48, false, 0.4) + lay(0, 249, 378, 0.76, -46, true, 0.55) + '</g>';

  // ---- o fundo: o arco gótico em ruína contra a brasa
  const archEdge = (x: number, w: number, top: number, spring: number): number => { const h = spring - top; const R = (h * h + w * w) / (2 * w); const q = Math.abs(x - 150) + R - w; return q >= R ? 1e4 : spring - Math.sqrt(R * R - q * q); };
  const curve = (w: number, top: number, spring: number, a: number, b: number): Pt[] => Array.from({ length: 41 }, (_, i): Pt => { const x = a + ((b - a) * i) / 40; return [x, Math.min(spring, archEdge(x, w, top, spring))]; });
  const line = (pts: readonly Pt[]): string => pts.map(([x, y]) => `L${f(x)} ${f(y)}`).join('');
  // Uma ogiva só, de pé, com a beira de fora comida do lado direito.
  const RUIN = `M16 430L16 252${line(curve(134, 30, 252, 16.1, 197))}L201 73L207 82L204 91L214 97L218 109L229 113L232 126L242 132L245 146L249 138L252 130${line(curve(134, 30, 252, 253, 283.9))}L284 430L254 430${line(curve(104, 62, 250, 253.9, 46.1))}L46 430Z`;
  const SHAFTS = 'M101 236L101 112L103 104L106 110L108 101L108 236ZM192 236L192 168L195 160L197 165L199 158L199 236Z';
  let joints = '';
  for (const s of [-1, 1]) {
    const line2 = Array.from({ length: 61 }, (_, i): Pt => { const x = 150 + s * (103.9 * i) / 60; return [x, archEdge(x, 104, 62, 250)]; });
    let far = 0;
    line2.forEach((p, i) => {
      if (!i) return;
      const q = line2[i - 1]!;
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      far += d;
      if (far < 15) return;
      far = 0;
      const [nx, ny] = [s * (p[1] - q[1]) / d, (-s * (p[0] - q[0])) / d];
      joints += `M${f(p[0] - nx * 2)} ${f(p[1] - ny * 2)}L${f(p[0] + nx * 40)} ${f(p[1] + ny * 40)}`;
    });
  }
  // A moldura da ogiva: o filete que corre no meio das aduelas.
  const roll = Array.from({ length: 60 }, (_, i): Pt => { const x = 150 + (i - 29.5) * 3.98; return [x, Math.min(260, archEdge(x, 119, 46, 251))]; });
  const wall = `<clipPath id="${P}-arco"><path d="${RUIN}${SHAFTS}"/></clipPath><g clip-path="url(#${P}-arco)">` + stone({
    seed: 105, where: (x, y) => y < 216, box: [14, 26, 286, 216],
    form: (x, y) => { const d = y - archEdge(x, 104, 62, 250); const near = clamp(1 + d / 14); return [(x < 150 ? 1 : -1) * near * 1.4, near * 0.9 + 0.1, 1]; },
    suns: [{ at: [150, 220, 46], reach: 110, color: [3.4, 1.4, 0.44] }],
    ambient: [0.055, 0.038, 0.04], tint: () => [0.36, 0.3, 0.29], cell: 30, tall: 0.9, tilt: 0.12, crack: 0.12, rough: 0.12, step: 3, haze: `${P}-rocha`,
  }) + el(joints, 'fill="none" stroke="#080304" stroke-width="1.5" stroke-opacity=".85"') + el(joints, 'fill="none" stroke="#ffb070" stroke-width=".6" stroke-opacity=".3" transform="translate(.9 .7)"') + el('M' + roll.map(([x, y]) => `${f(x)} ${f(y)}`).join('L'), 'fill="none" stroke="#090304" stroke-width="3" stroke-opacity=".7"') + el('M' + roll.map(([x, y]) => `${f(x)} ${f(y + 1.4)}`).join('L'), 'fill="none" stroke="#ffb070" stroke-width=".7" stroke-opacity=".4"') + el(SHAFTS, 'fill="#0a0304" fill-opacity=".5"') + '</g>' +
    el(`M${curve(104, 62, 250, 46.1, 253.9).map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`, `fill="none" stroke="#ff9a4a" stroke-width="1.1" stroke-opacity=".7" filter="url(#${P}-b05)"`);

  const lampStops = (id: string, [x, y]: Pt): string => radial(id, [x, y], 26, [[0, '#ffe8a8', 0.6], [0.22, '#ffc860', 0.36], [0.55, '#ff9a30', 0.16], [1, '#ff9020', 0]]);
  const defs = `
${blurs(P)}
${zones.defs}${dust.defs}${smith.defs()}${defs0}${lampStops(`${P}-palmae`, handL.tip)}${lampStops(`${P}-palmad`, handR.tip)}
${skulls.join('')}
${linear(`${P}-ceu`, [0, 0], [0, 420], [[0, '#060203'], [0.26, '#1c0507'], [0.5, '#5a130c'], [0.7, '#2a0808'], [1, '#080203']])}
${radial(`${P}-brasa`, [150, 200], 150, [[0, '#ffc060', 0.95], [0.22, '#f0802a', 0.78], [0.5, '#a8300f', 0.5], [0.78, '#5a1209', 0.22], [1, '#5a1209', 0]])}
${radial(`${P}-clarao`, [150, 212], 122, [[0, '#ff8a34', 0.62], [0.45, '#d84a16', 0.4], [1, '#7a1a08', 0]])}
${radial(`${P}-coracao`, HEART, 34, [[0, '#ffd070', 0.9], [0.45, '#ff9a28', 0.45], [1, '#ff7a10', 0]])}
${radial(`${P}-nicho`, HEART, 24, [[0, '#ffb23c'], [0.45, '#a84a10'], [1, '#1c0603']])}
${linear(`${P}-vidro`, [HEART[0] - 9, 0], [HEART[0] + 9, 0], [[0, '#fff0c0', 0.7], [0.4, '#ffb040', 0.35], [1, '#ffe0a0', 0.6]])}
${linear(`${P}-derretido`, [0, 170], [0, 400], [[0, '#ffdc70'], [0.5, '#ffc04a'], [1, '#ffa030']])}
${linear(`${P}-pe`, [0, 402], [0, 416], [[0, '#050102', 0], [0.55, '#050102', 0.3], [1, '#050102', 0.96]])}
${linear(`${P}-monte`, [0, 364], [0, 420], [[0, '#2a120c'], [0.5, '#120706'], [1, '#060202']])}
${radial(`${P}-quieto`, [240, 354], 86, [[0, '#050203', 0.62], [0.62, '#050203', 0.5], [1, '#050203', 0]])}
<filter id="${P}-fino" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".42"/></filter>
<filter id="${P}-liso" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".58"/></filter>
<filter id="${P}-rocha" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".9"/></filter>
<filter id="${P}-pano" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1"/></filter>
<filter id="${P}-beira" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceAlpha" result="a"><feFuncA type="linear" slope="14" intercept="-13"/></feComponentTransfer><feOffset in="a" dy="1.6" result="b"/><feComposite in="a" in2="b" operator="out"/><feGaussianBlur stdDeviation=".5"/><feComposite in2="a" operator="in" result="c"/><feFlood flood-color="#ffb060" flood-opacity=".75"/><feComposite in2="c" operator="in" result="d"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="d"/></feMerge></filter>
<filter id="${P}-fumaca" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".011 .022" numOctaves="5" seed="104"/><feColorMatrix type="matrix" values="0 0 0 0 .06  0 0 0 0 .015  0 0 0 0 .02  2.8 0 0 0 -1.1"/></filter>`;

  const fundoLonge = `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-brasa)"/><rect width="300" height="420" filter="url(#${P}-fumaca)" opacity=".85"/>`;
  const fundoMeio = wall + zones.body + `<circle cx="150" cy="212" r="122" transform="matrix(1 0 0 .72 0 59.4)" fill="url(#${P}-clarao)" style="mix-blend-mode:screen"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a figura
  const lit = (d: string): string => `<g filter="url(#${P}-beira)">${d}</g>`;
  const corpo =
    cloak + soft('M104 214L196 214L208 292L216 400L84 400L92 292Z', '#040102', 0.8, 'b6') + behind + legs + lit(skirt) + lit(upper) + breast + hourglass +
    soft('M112 192L188 192L198 212L150 226L102 212Z', '#000', 0.6, 'b3') + collar + lit(`<g transform="matrix(.9 0 0 .92 15 15.4)">${pauldrons}</g>`) + `<g transform="matrix(.84 0 0 .84 24 28.6)">${gorget}${lit(helm)}${mask}${carved}${eyes}${lit(crown)}</g>`;
  const detalhe = soft('M84 236L52 268L32 322L26 372L50 376L60 328L78 288L102 248Z' + mirror('M84 236L52 268L32 322L26 372L50 376L60 328L78 288L102 248Z'), '#040102', 0.72, 'b6') + souls + lit(fore + elbow) + handL.hand + handR.hand + `<g style="mix-blend-mode:screen" opacity=".7">${orbs}</g>`;
  const UP = ' transform="translate(0 -12)"';
  const figura = group(`${P}-criatura-corpo`, corpo, UP) + group(`${P}-criatura-detalhe`, detalhe, UP);
  const primeiroPlano = mound + `<rect x="150" y="260" width="150" height="160" fill="url(#${P}-quieto)"/>`;

  // ---- as brasas e a cinza, poucas, longe da máscara, das mãos e da ampulheta
  let [embers, ash] = ['', ''];
  for (let i = 0; i < 90; i++) {
    const [x, y] = [between(r, 14, 286), between(r, 120, 396)];
    if (inCalmZone(x, y) || (y < 126 && x < 195) || (Math.abs(x - 150) < 50 && y < 300) || (Math.abs(Math.abs(x - 150) - 108) < 24 && y > 206 && y < 376)) continue;
    if (i % 3) embers += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.4, 1.2))}" fill="${mix('#ff7a20', '#ffe6a0', r())}" fill-opacity="${f(between(r, 0.5, 1))}"/>`;
    else ash += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(between(r, 0.6, 1.5))}" ry="${f(between(r, 0.3, 0.7))}" transform="rotate(${f(between(r, -40, 40))} ${f(x)} ${f(y)})" fill="#a89488" fill-opacity=".6"/>`;
  }
  const efeitos = `<g filter="url(#${P}-b1)" opacity=".8">${embers}</g>${embers}${ash}${dust.body}`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const imortal: CardSpec = {
  deck: 'humano',
  file: '10-imortal',
  key: '10',
  tier: 5,
  prefix: P,
  figure: 'criatura',
  about: 'Um rei de armadura negra rachada de ouro e máscara mortuária de ouro, de pé sobre um monte de crânios e coroas caídas, com as almas subindo às mãos.',
  draw,
};
