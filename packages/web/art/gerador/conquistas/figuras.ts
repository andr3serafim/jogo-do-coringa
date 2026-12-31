/**
 * As figuras das conquistas (E4 da progressão): uma por conquista, a da secreta e a do título na mochila. Cada uma cabe no campo da medalha (`FIELD`,
 * em `medalhas.ts`) e tem contorno de tinta em cada peça, como as figuras da mesa: com 40 px, é o contorno que as separa do esmalte. Desenho
 * original. As coordenadas partem do centro, com o `y` para baixo.
 */
import {
  AMETHYST, BRONZE, enamel, flat, flatten, GOLD, JET, leather, noise, OLD_GOLD, paper, polar, ramp, RUBY, SILVER, STEEL, step, stone, turn, type Bezel, type Forge, type Mask, type Material, type Pt, type Rgb,
} from '../insignias/forja.ts';
import { at } from '../insignias/patentes.ts';

const C = 120;
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

// ----- Os materiais -----
/** Uma cor cheia sob a luz, com o brilho da janela: marfim, pano, tinta. */
const paint = (dark: string, mid: string, light: string, gloss = 0.35): Material => {
  const r = ramp([[0, dark], [0.5, mid], [1, light]]);
  return (h) => shine(r(clamp(0.5 - h.ny * 0.6 - h.nx * 0.36)), step(0.84, 1.1, h.env) * gloss);
};
const shine = (c: Rgb, k: number): Rgb => [c[0] + (255 - c[0]) * k, c[1] + (255 - c[1]) * k, c[2] + (255 - c[2]) * k];
const IVORY = paint('#7d6644', '#f3e9cf', '#ffffff', 0.25);
const RED = paint('#4a0508', '#c9261f', '#ff8a70');
const BLUE = paint('#081a4c', '#2a5fc4', '#93bcff');
const GREEN = paint('#06301a', '#1f8f50', '#8ae0a8');
const PURPLE = paint('#1c0a40', '#6a3cc4', '#c3a2ff');
const AMBER = paint('#7a2c00', '#f59a1c', '#fff0a0', 0.5);
const FIRE = ((): Material => { const r = ramp([[0, '#fff6c0'], [0.35, '#ffd23c'], [0.7, '#f5761c'], [1, '#c4240f']]); return (h) => r(clamp(1 - h.inside / Math.max(4, h.deepest))); })();
const WOOD: Material = ((): Material => {
  const r = ramp([[0, '#2a1206'], [0.45, '#8a4f22'], [0.75, '#cd8f4c'], [1, '#f6d29a']]);
  return (h) => r(clamp(0.5 - h.ny * 0.5 - h.nx * 0.3 + (noise(h.x * 0.12, h.y * 1.1) - 0.5) * 0.3));
})();
const STONE: Material = ((): Material => {
  const r = ramp([[0, '#24242c'], [0.5, '#84868f'], [1, '#e4e6ea']]);
  return (h) => r(clamp(0.46 - h.ny * 0.6 - h.nx * 0.34 + (noise(h.x * 0.5, h.y * 0.5) - 0.5) * 0.16));
})();
const GLASS = enamel('#1b4a78', '#7fbde8', '#f2fbff', (x, y) => 0.5 + 0.5 * Math.cos((x + y) * 0.09));
const DARK = paint('#050406', '#1b1720', '#5a5468', 0.2);
/** Os losangos do Coringa. */
const motley = (a: Material, b: Material, w = 13, t = 20): Material => (h) => {
  const [u, v] = [(h.x - C) / w, (h.y - C) / t];
  return ((Math.floor(u + v) + Math.floor(u - v)) % 2 === 0 ? a : b)(h);
};

// ----- As ferramentas -----
interface Look { w?: number; h?: number; form?: Bezel['form']; ink?: number; soft?: number; shadow?: number; bump?: Bezel['bump'] }
/** Uma peça com o contorno de tinta. */
function piece(g: Forge, m: Mask, material: Material, { w = 5, h = 4.4, form = 'tube', ink = 2.6, soft, shadow = 0.5, bump }: Look = {}): Mask {
  if (ink > 0) g.put(g.grow(m, ink), { form: 'tube', width: 1, height: 0 }, flat('#17120f'), shadow);
  g.put(m, { form, width: w, height: h, ...(soft === undefined ? {} : { soft }), ...(bump === undefined ? {} : { bump }) }, material, 0);
  return m;
}
interface Place { x?: number; y?: number; k?: number; deg?: number }
const shape = (g: Forge, d: string, { x = 0, y = 0, k = 1, deg = 0 }: Place = {}): Mask => g.fill(at(d, C + x, C + y, k, deg));
const put = (g: Forge, d: string, m: Material, look: Look & Place = {}): Mask => piece(g, shape(g, d, look), m, look);
const line = (g: Forge, p: readonly Pt[], width: number | readonly number[]): Mask => g.stroke(p.map(([x, y]) => [C + x, C + y] as const), width);
const dot = (g: Forge, x: number, y: number, r: number): Mask => g.disc(C + x, C + y, r);
const curve = (d: string): Pt[] => flatten(d)[0]!;
const box = (x0: number, y0: number, x1: number, y1: number, r = 4): string =>
  `M${x0 + r} ${y0}L${x1 - r} ${y0}Q${x1} ${y0} ${x1} ${y0 + r}L${x1} ${y1 - r}Q${x1} ${y1} ${x1 - r} ${y1}L${x0 + r} ${y1}Q${x0} ${y1} ${x0} ${y1 - r}L${x0} ${y0 + r}Q${x0} ${y0} ${x0 + r} ${y0}Z`;
const star = (n: number, R: number, r: number, x = 0, y = 0, from = 0): Pt[][] => [Array.from({ length: n * 2 }, (_, i) => polar(from + (i * 180) / n, i % 2 ? r : R, C + x, C + y))];
const DIAMOND = 'M0 -10L7 0L0 10L-7 0Z';
const HEART = 'M0 32C-9 25 -34 9 -34 -10C-34 -24 -24 -31 -15 -31C-7 -31 -2 -26 0 -20C2 -26 7 -31 15 -31C24 -31 34 -24 34 -10C34 9 9 25 0 32Z';
const LETTER_A = 'M-4 -14L4 -14L13 14L6 14L3.6 6L-3.6 6L-6 14L-13 14ZM0 -7L-2.2 0.6L2.2 0.6Z';
/** Gira um lugar em volta de outro, para a carta em leque. */
const around = (x: number, y: number, deg: number, px: number, py: number): Pt => turn([[[x, y]]], deg, px, py)[0]![0]!;

/** Uma carta de `w` × `h` com o centro em (x, y). `mark` desenha a face, já no lugar. */
function card(g: Forge, x: number, y: number, deg: number, w = 38, h = 54, mark?: (place: Place) => void, face: Material = IVORY): Mask {
  const m = put(g, box(-w / 2, -h / 2, w / 2, h / 2, 4.5), face, { x, y, deg, w: 2.6, h: 2 });
  mark?.({ x, y, deg });
  return m;
}
const inked = (g: Forge, d: string, color: Material, place: Place): void => void piece(g, shape(g, d, place), color, { ink: 0, w: 2, h: 1.4 });
const RAY = paint('#8a5a00', '#ffd042', '#fff3b8', 0.4);

// ----- Primeiros passos -----
/** A barraca da feira. */
function estreia(g: Forge): void {
  for (const x of [-42, 42]) piece(g, line(g, [[x, -14], [x, 56]], 7), WOOD, { w: 3.5, h: 3 });
  put(g, box(-54, 22, 54, 58, 3), WOOD, { bump: (_, y) => 0.5 * Math.cos(y * 0.52) });
  put(g, 'M-34 22L34 22L34 44L17 54L0 44L-17 54L-34 44Z', motley(RED, IVORY, 9, 13), { w: 2, h: 1.6 });
  piece(g, line(g, [[0, -46], [0, -76]], 4.6), GOLD, { w: 2.2, h: 2 });
  put(g, 'M1 -76L30 -67L1 -58Z', BLUE, { w: 3, h: 2.4 });
  for (const i of [0, 4, 1, 3, 2]) {
    const [t0, t1] = [-44 + 17.6 * i, -44 + 17.6 * (i + 1)];
    const [b0, b1] = [-66 + 26.4 * i, -66 + 26.4 * (i + 1)];
    put(g, `M${t0} -48L${t1} -48L${b1} -8C${b1} 12 ${b0} 12 ${b0} -8Z`, i % 2 ? IVORY : RED, { w: 9, h: 5 });
  }
}

/** O sorriso do Coringa. */
function primeiroRiso(g: Forge): void {
  const lips = shape(g, 'M-68 -34C-52 -22 -26 -18 0 -18C26 -18 52 -22 68 -34C70 16 40 52 0 52C-40 52 -70 16 -68 -34Z');
  piece(g, lips, RED, { w: 9, h: 7 });
  const mouth = shape(g, 'M-52 -16C-34 -7 -16 -5 0 -5C16 -5 34 -7 52 -16C46 14 26 35 0 35C-26 35 -46 14 -52 -16Z');
  piece(g, mouth, DARK, { ink: 1.6, w: 4, h: -3, shadow: 0 });
  piece(g, g.mix('and', dot(g, 0, 38, 25), mouth), paint('#5c0a1c', '#d8506a', '#ffb0b8'), { ink: 0, w: 10, h: 4 });
  for (let i = -3; i <= 3; i++) {
    const x = i * 13.4;
    const top = -6 - Math.abs(i) ** 1.7 * 1.25;
    piece(g, g.mix('and', shape(g, box(x - 6.1, top - 6, x + 6.1, top + 17 - Math.abs(i) * 2.2, 3.4)), mouth), IVORY, { ink: 1, w: 3.4, h: 2.4, shadow: 0 });
  }
  for (const s of [-1, 1]) piece(g, line(g, curve(`M${s * 58} -44C${s * 66} -50 ${s * 76} -44 ${s * 74} -32`), 7), RED, { w: 3.4, h: 3 });
}

/** O colete novo no cabide. */
function roupaNova(g: Forge): void {
  piece(g, line(g, curve('M0 -36L0 -48C16 -52 14 -72 -1 -72C-10 -72 -14 -66 -13 -60'), 5.6), STEEL, { w: 2.8, h: 2.6 });
  piece(g, line(g, curve('M-44 -18C-24 -26 -10 -36 0 -38C10 -36 24 -26 44 -18'), 10), WOOD, { w: 5, h: 4.4 });
  const half = 'M-12 -30L-42 -16C-34 2 -35 18 -42 34L-42 54L-14 66L0 52L0 10Z';
  for (const s of [1, -1]) {
    const m = g.fill(at(half, C, C, s, 0, 1));
    piece(g, m, motley(s === 1 ? RED : BLUE, IVORY, 11, 16), { w: 8, h: 4.6 });
  }
  for (const s of [1, -1]) piece(g, g.fill(at('M-12 -31L-25 -23L-10 14L0 24L0 10Z', C, C, s, 0, 1)), GOLD, { w: 4, h: 3 });
  for (const y of [28, 41]) piece(g, dot(g, 0, y, 4.2), GOLD, { w: 4, h: 3.4, ink: 1.6 });
}

/** As duas setas em volta da carta. */
function meDaOutra(g: Forge): void {
  card(g, 0, 0, 0, 34, 48, undefined, motley(RED, IVORY, 8.5, 12));
  for (const turnBy of [0, 180]) {
    const arc = Array.from({ length: 30 }, (_, i) => polar(turnBy + 24 + i * 3.9, 55, 0, 0));
    piece(g, line(g, arc, 15), GOLD, { w: 7.5, h: 6 });
    const [x, y] = polar(turnBy + 24 + 29 * 3.9, 55, 0, 0);
    put(g, 'M-21 -9L21 -9L0 22Z', GOLD, { x, y, deg: turnBy + 24 + 29 * 3.9 - 90, w: 7, h: 6, form: 'chamfer', ink: 2.6 });
  }
}

/** Alguém na lupa. */
function acheiAlguem(g: Forge): void {
  piece(g, line(g, [[24, 24], [60, 60]], [13, 18]), WOOD, { w: 8, h: 7 });
  piece(g, line(g, [[22, 22], [30, 30]], 15), GOLD, { w: 6, h: 5 });
  const [x, y] = [-14, -14];
  piece(g, dot(g, x, y, 50), GOLD, { w: 5, h: 5 });
  const lens = dot(g, x, y, 40);
  piece(g, lens, GLASS, { ink: 1.6, w: 20, h: 8, shadow: 0 });
  piece(g, g.mix('and', shape(g, 'M-34 44C-34 14 -18 4 0 4C18 4 34 14 34 44Z', { x, y: y + 2 }), lens), RED, { ink: 2, w: 10, h: 6, shadow: 0.3 });
  piece(g, dot(g, x, y - 9, 15), IVORY, { ink: 2, w: 15, h: 10, shadow: 0.3 });
  g.put(line(g, curve(`M${x - 31} ${y - 6}C${x - 31} ${y - 20} ${x - 20} ${y - 31} ${x - 8} ${y - 32}`), 5), { form: 'tube', width: 2.5, height: 1 }, flat('#ffffff'), 0);
}

// ----- Treino -----
function robot(g: Forge, level: 1 | 2 | 3): void {
  const skin = [GREEN, BLUE, DARK][level - 1]!;
  const trim = [SILVER, BRONZE, GOLD][level - 1]!;
  if (level === 1) {
    piece(g, line(g, [[0, -34], [0, -58]], 5), trim, { w: 2.5, h: 2.4 });
    piece(g, dot(g, 0, -62, 8), RED, { w: 8, h: 7 });
  } else if (level === 2) {
    piece(g, g.mix('cut', g.fill(star(9, 25, 18, 0, -42)), dot(g, 0, -42, 6)), trim, { w: 4, h: 3.6 });
  } else {
    // O fio fora da tomada.
    piece(g, line(g, curve('M40 34C64 40 74 14 60 -6C52 -18 58 -34 46 -46'), 6), JET, { w: 3, h: 3 });
    put(g, box(-10, -10, 10, 8, 4), trim, { x: 42, y: -54, deg: -24 });
    for (const dx of [-4.5, 4.5]) piece(g, line(g, [around(42 + dx, -64, -24, 42, -54), around(42 + dx, -76, -24, 42, -54)], 4), STEEL, { w: 2, h: 1.8, ink: 1.8 });
  }
  const dy = level === 3 ? 8 : 6;
  for (const s of [-1, 1]) put(g, box(-6, -13, 6, 13, 4), trim, { x: s * 52, y: dy });
  put(g, box(-48, -36, 48, 40, 15), skin, { y: dy, w: 11, h: 8 });
  put(g, box(-37, -24, 37, 14, 9), JET, { y: dy, w: 3, h: -2.4, ink: 1.4, shadow: 0 });
  if (level === 1) {
    for (const x of [-17, 17]) piece(g, dot(g, x, dy - 5, 9.5), paint('#1c7a3a', '#8ef7a4', '#ffffff', 0.7), { ink: 0, w: 9, h: 6 });
    piece(g, line(g, curve(`M-15 ${dy + 24}C-8 ${dy + 32} 8 ${dy + 32} 15 ${dy + 24}`), 5), IVORY, { ink: 1.6, w: 2, h: 1.6 });
  } else if (level === 2) {
    // De olho meio fechado: está pensando.
    for (const s of [-1, 1]) piece(g, shape(g, 'M-11 -3L11 -3C11 7 5 11 0 11C-5 11 -11 7 -11 -3Z', { x: s * 17, y: dy - 5 }), AMBER, { ink: 0, w: 8, h: 5 });
    for (const x of [-15, -5, 5, 15]) piece(g, line(g, [[x, dy + 21], [x, dy + 31]], 5), IVORY, { ink: 1.4, w: 2, h: 1.6 });
  } else {
    for (const s of [-1, 1]) for (const d of [-1, 1]) piece(g, line(g, [[s * 17 - 9, dy - 5 - 9 * d], [s * 17 + 9, dy - 5 + 9 * d]], 6.2), paint('#6a0a08', '#ff4a38', '#ffc0a8', 0.6), { ink: 0, w: 3, h: 2 });
    for (const s of [-1, 1]) piece(g, g.fill(at('M-8 0C-8 -5 8 -5 8 0C8 5 -8 5 -8 0Z', C + s * 33, C + dy + 24, 1)), paint('#a03048', '#ff8ca0', '#ffd4dc'), { ink: 0, w: 4, h: 2 });
    piece(g, line(g, curve(`M-12 ${dy + 30}C-6 ${dy + 22} 6 ${dy + 22} 12 ${dy + 30}`), 5), IVORY, { ink: 1.6, w: 2, h: 1.6 });
  }
}

// ----- Carreira -----
/** O banco cativo. */
function freguesDaFeira(g: Forge): void {
  piece(g, line(g, [[0, -14], [0, 58]], [11, 9]), WOOD, { w: 5, h: 4.4 });
  piece(g, line(g, [[-34, 26], [34, 26]], 7), WOOD, { w: 3.5, h: 3 });
  for (const s of [-1, 1]) piece(g, line(g, [[s * 26, -14], [s * 44, 60]], [12, 9]), WOOD, { w: 5, h: 4.4 });
  put(g, 'M-56 -14C-56 -2 -34 6 0 6C34 6 56 -2 56 -14L56 -24L-56 -24Z', WOOD, { w: 6, h: 5 });
  put(g, 'M-54 -26C-60 -48 -36 -56 0 -56C36 -56 60 -48 54 -26C44 -14 -44 -14 -54 -26Z', RED, { w: 20, h: 13 });
  piece(g, line(g, curve('M-52 -28C-40 -17 40 -17 52 -28'), 4.4), GOLD, { w: 2.2, h: 2, ink: 1.2 });
  piece(g, g.fill(star(5, 12, 5, 0, -40)), GOLD, { w: 4, h: 3, ink: 1.4, form: 'chamfer' });
}

/** A máscara que ri, com o chapéu de guizos. */
function risoSolto(g: Forge): void {
  const horn = 'M-34 -12C-44 -40 -62 -38 -66 -8C-76 -48 -58 -74 -30 -66C-14 -62 -4 -46 0 -24L0 -8Z';
  for (const [s, m] of [[1, RED], [-1, BLUE]] as const) piece(g, g.fill(at(horn, C, C, s, 0, 1)), m, { w: 12, h: 8 });
  put(g, 'M-20 -18C-18 -46 -8 -62 0 -74C8 -62 18 -46 20 -18Z', GOLD, { w: 11, h: 7 });
  for (const [x, y] of [[-66, -2], [66, -2], [0, -76]] as const) piece(g, dot(g, x, y, 8.5), GOLD, { w: 8.5, h: 7 });
  put(g, 'M-42 -14C-44 26 -24 62 0 64C24 62 44 26 42 -14C20 -24 -20 -24 -42 -14Z', IVORY, { w: 16, h: 9 });
  for (const s of [-1, 1]) piece(g, line(g, curve(`M${s * 30} 6C${s * 25} -5 ${s * 13} -5 ${s * 9} 6`), 6.4), DARK, { ink: 0, w: 2, h: -1.4 });
  const mouth = shape(g, 'M-27 18C-12 25 12 25 27 18C25 40 12 50 0 50C-12 50 -25 40 -27 18Z');
  piece(g, mouth, paint('#200406', '#5c0d14', '#a03038'), { ink: 1.8, w: 5, h: -4, shadow: 0 });
  piece(g, g.mix('and', shape(g, box(-30, 14, 30, 30, 2)), g.grow(mouth, -1)), IVORY, { ink: 0, w: 3, h: 2 });
  piece(g, line(g, curve('M-42 -13C-20 -23 20 -23 42 -13'), 8), GOLD, { w: 4, h: 3.6, ink: 1.8 });
}

/** O pião que não para. */
function embalo(g: Forge): void {
  const deg = 13;
  const T = (d: string): Pt[][] => turn(at(d, C, C, 1), deg, C, C);
  for (const [r, a0, w] of [[64, 62, 6.5], [50, 70, 5]] as const) for (const side of [0, 180]) {
    const arc = Array.from({ length: 16 }, (_, i) => { const [x, y] = polar(side + a0 + i * 3.2, r, 0, 0); return [x, y * 0.5 + 40] as const; });
    piece(g, line(g, arc, arc.map((_, i) => w * Math.sin((Math.PI * (i + 1.5)) / 18) + 1)), RAY, { w: 3, h: 2.4, ink: 1.8 });
  }
  piece(g, g.fill(T('M-5 42L5 42L1.6 70L-1.6 70Z')), STEEL, { w: 4, h: 3.6 });
  const body = g.fill(T('M-50 -26C-50 -48 -26 -52 0 -52C26 -52 50 -48 50 -26C50 6 18 28 8 48L-8 48C-18 28 -50 6 -50 -26Z'));
  piece(g, body, WOOD, { w: 34, h: 24, soft: 0.8 });
  const band = (d: string, m: Material): void => void piece(g, g.mix('and', g.fill(T(d)), body), m, { ink: 1.3, w: 34, h: 20, shadow: 0 });
  band('M-60 -34C-30 -22 30 -22 60 -34L60 -18C30 -6 -30 -6 -60 -18Z', RED);
  band('M-60 -14C-30 -2 30 -2 60 -14L60 -6C30 6 -30 6 -60 -6Z', GOLD);
  band('M-60 2C-30 14 30 14 60 2L60 14C30 26 -30 26 -60 14Z', BLUE);
  piece(g, g.fill(T(box(-9, -66, 9, -48, 4))), WOOD, { w: 7, h: 6 });
}

/** A roda-gigante. */
function rodaGrande(g: Forge): void {
  const cy = -10;
  for (const s of [-1, 1]) piece(g, line(g, [[0, cy], [s * 36, 64]], [8, 10]), WOOD, { w: 4.5, h: 4 });
  piece(g, line(g, [[-48, 65], [48, 65]], 9), WOOD, { w: 4.5, h: 4 });
  for (let i = 0; i < 4; i++) piece(g, line(g, [polar(i * 45, 50, 0, cy), polar(i * 45 + 180, 50, 0, cy)], 4.4), SILVER, { w: 2.2, h: 2, ink: 1.6 });
  piece(g, g.ring(44, 51, C, C + cy), GOLD, { w: 3.5, h: 3.4, ink: 2 });
  piece(g, dot(g, 0, cy, 12), GOLD, { w: 6, h: 5 });
  piece(g, dot(g, 0, cy, 5.5), RED, { w: 5, h: 4, ink: 1.2 });
  const paints = [RED, IVORY, BLUE, AMBER, GREEN, IVORY, PURPLE, AMBER];
  for (let i = 0; i < 8; i++) {
    const [x, y] = polar(i * 45, 50, 0, cy);
    put(g, 'M-13 -4L13 -4L10 11C8 15 -8 15 -10 11Z', paints[i]!, { x, y: y + 4, w: 6, h: 5, ink: 2.2 });
    piece(g, line(g, [[x - 13, y], [x + 13, y]], 4.6), GOLD, { w: 2, h: 1.8, ink: 1.6 });
  }
}

/** Curta, média e comprida: três velas. */
function tresTamanhos(g: Forge): void {
  put(g, 'M-66 48L66 48C64 62 44 66 0 66C-44 66 -64 62 -66 48Z', GOLD, { w: 7, h: 6 });
  for (const [x, top, w] of [[-41, 14, 13], [0, -12, 14], [41, -38, 15]] as const) {
    put(g, `M${-w} 52L${-w} ${top + 5}C${-w} ${top - 3} ${w} ${top - 3} ${w} ${top + 5}L${w} 52Z`, IVORY, { x, w: w * 0.95, h: w * 0.75 });
    put(g, `M${-w} ${top + 6}C${-w} ${top - 4} ${w} ${top - 4} ${w} ${top + 6}C${w} ${top + 20} ${w * 0.5} ${top + 20} ${w * 0.45} ${top + 9}C${w * 0.2} ${top + 6} ${-w * 0.1} ${top + 6} ${-w * 0.25} ${top + 12}C${-w * 0.4} ${top + 28} ${-w} ${top + 28} ${-w} ${top + 6}Z`, IVORY, { x, w: 4, h: 3, ink: 1.1, shadow: 0.25 });
    piece(g, line(g, [[x, top + 2], [x, top - 7]], 3), DARK, { ink: 0 });
    put(g, 'M0 -21C10 -9 11 1 0 4C-11 1 -10 -9 0 -21Z', FIRE, { x, y: top - 8, k: 1.12, w: 6, h: 4, ink: 2 });
  }
}

// ----- Jogadas -----
/** Quatro iguais, em leque. */
function quatroNaMesa(g: Forge): void {
  for (const deg of [-36, -12, 12, 36]) {
    const [x, y] = around(0, -14, deg, 0, 62);
    card(g, x, y, deg, 38, 64, (place) => {
      const [px, py] = around(0, -10, deg, 0, 0);
      inked(g, DIAMOND, RED, { ...place, x: x + px, y: y + py, k: 1.45 });
    });
  }
  piece(g, dot(g, 0, 46, 17), GOLD, { w: 5, h: 5 });
  piece(g, g.fill(at('M3 -11L10 -11L10 11L3 11L3 5L-11 5L-11 0L1 -11ZM3 -4L-3.5 0.4L3 0.4Z', C, C + 46, 0.95)), DARK, { ink: 0, w: 2, h: -1.4 });
}

/** A mão que leva a carta. */
function maoLeve(g: Forge): void {
  const glove = IVORY;
  piece(g, line(g, [[-20, 12], [-14, -14], [2, -28]], [19, 17, 13]), glove, { w: 8, h: 6 });
  card(g, 24, -20, 16, 46, 66, undefined, motley(RED, IVORY, 10, 15));
  put(g, 'M-72 44L-40 74L-18 48L-46 18Z', PURPLE, { w: 10, h: 7 });
  put(g, 'M-34 14C-22 2 -2 4 6 18C12 32 4 50 -10 56C-22 60 -42 40 -34 14Z', glove, { w: 16, h: 9 });
  for (const [a, b, c] of [[[-6, 46], [16, 50], [32, 40]], [[-2, 34], [22, 34], [42, 22]], [[-4, 20], [18, 14], [40, 2]]] as const) piece(g, line(g, [a, b, c], [17, 16, 12]), glove, { w: 7, h: 6 });
  piece(g, line(g, [[-54, 14], [-14, 56]], 11), GOLD, { w: 5.5, h: 4.6 });
}

/** O Ás na boca da armadilha, como a figura da jogada. */
function armadilheiro(g: Forge): void {
  put(g, LETTER_A, GOLD, { y: -20, k: 3.1, form: 'chamfer', w: 9, h: 6, ink: 3.2 });
  const jaw = (u: number): Pt => [u * 66, 52 - 15 * u * u];
  for (const s of [-1, 1]) piece(g, line(g, [[s * 64, 34], [s * 70, 14]], [12, 8]), STEEL, { w: 5, h: 4.4 });
  for (let i = 0; i < 7; i++) {
    const [x, y] = jaw((i - 3) / 3.45);
    piece(g, g.fill([[[C + x - 9.5, C + y], [C + x - x * 0.08, C + y - 38], [C + x + 9.5, C + y]]]), SILVER, { form: 'chamfer', w: 7, h: 5.4, ink: 2.4 });
  }
  piece(g, line(g, Array.from({ length: 25 }, (_, i) => jaw(i / 12 - 1)), 14), STEEL, { w: 7, h: 6 });
  for (const u of [-0.92, 0.92]) piece(g, dot(g, ...jaw(u), 5), GOLD, { w: 5, h: 4, ink: 1.4 });
}

/** A carta que sai do túmulo. */
function deVoltaAMesa(g: Forge): void {
  for (const [x, a] of [[-34, -32], [0, 0], [34, 32]] as const) piece(g, line(g, [[x * 0.95, -54 + Math.abs(x) * 0.28], [x * 1.3, -76 + Math.abs(x) * 0.42]], [7, 4]), RAY, { w: 3, h: 2.6, ink: 2, shadow: a ? 0.5 : 0.5 });
  card(g, 0, -14, -7, 44, 66, (place) => inked(g, DIAMOND, RED, { ...place, x: -2, y: -24, k: 1.5 }));
  put(g, 'M-46 64L-46 24C-46 2 -26 -4 0 -4C26 -4 46 2 46 24L46 64Z', STONE, { w: 8, h: 6 });
  put(g, box(-58, 56, 58, 70, 4), STONE, { w: 5, h: 4 });
  piece(g, shape(g, DIAMOND, { y: 24, k: 1.3 }), GOLD, { w: 3, h: 2.4, ink: 1.6 });
  for (const s of [-1, 1]) piece(g, line(g, [[s * 14, 24], [s * 32, 24]], 4), GOLD, { w: 2, h: 1.6, ink: 1.4 });
  g.put(line(g, [[-30, 0], [-22, 12], [-28, 20]], [2.6, 2.2, 1]), { form: 'chamfer', width: 1, height: -1 }, flat('#2a2a32'), 0);
}

/** A trinca e a compra a mais. */
function trocoAMais(g: Forge): void {
  for (const deg of [-26, 0, 26]) {
    const [x, y] = around(-8, -16, deg, -8, 58);
    card(g, x, y, deg, 42, 66, (place) => { const [px, py] = around(0, -10, deg, 0, 0); inked(g, DIAMOND, BLUE, { ...place, x: x + px, y: y + py, k: 1.45 }); });
  }
  piece(g, dot(g, 34, 32, 30), GOLD, { w: 6, h: 6 });
  piece(g, g.ring(20.5, 23, C + 34, C + 32), OLD_GOLD, { ink: 0, w: 1.2, h: 1 });
  piece(g, g.mix('or', line(g, [[34, 19], [34, 45]], 8.5), line(g, [[21, 32], [47, 32]], 8.5)), DARK, { ink: 0, w: 2, h: -1.6 });
}

// ----- Proezas -----
const BOLT = 'M10 -70L-26 6L-3 6L-16 66L32 -14L8 -14L30 -70Z';
/** As cartas varridas pelo raio. */
function terraArrasada(g: Forge): void {
  card(g, -42, 12, -24, 38, 56, (p) => inked(g, DIAMOND, RED, { ...p, k: 1.4 }));
  card(g, 42, 6, 22, 38, 56, (p) => inked(g, DIAMOND, RED, { ...p, k: 1.4 }));
  put(g, 'M-20 -34L18 -38L20 -8L8 -2L2 -12L-8 -2L-20 -8Z', IVORY, { x: -6, y: -14, deg: -10, w: 3, h: 2 });
  put(g, 'M-20 8L-8 -2L2 8L10 -4L20 4L20 26L-20 28Z', IVORY, { x: 8, y: 34, deg: 14, w: 3, h: 2 });
  put(g, BOLT, GOLD, { form: 'chamfer', w: 9, h: 6, ink: 3.2 });
}

/** O muro e o escudo coroado. */
function muralha(g: Forge): void {
  const brick = (x: number, y: number): number => {
    const row = Math.floor((y - 90) / 17);
    const u = ((x + (row % 2 ? 14 : 0)) % 28 + 28) % 28;
    const v = (((y - 90) % 17) + 17) % 17;
    return -1.9 * Math.max(step(2.2, 0.5, Math.min(u, 28 - u)), step(2.2, 0.5, Math.min(v, 17 - v)));
  };
  put(g, 'M-66 58L-66 -44L-42 -44L-42 -28L-24 -28L-24 -44L24 -44L24 -28L42 -28L42 -44L66 -44L66 58Z', STONE, { w: 5, h: 4.4, bump: brick });
  const plate = 'M0 -34C16 -24 28 -22 40 -22C44 20 28 48 0 64C-28 48 -44 20 -40 -22C-28 -22 -16 -24 0 -34Z';
  const m = put(g, plate, GOLD, { y: 4, w: 6, h: 5.6, ink: 3 });
  piece(g, g.grow(m, -8), BLUE, { ink: 1.6, w: 10, h: 5, shadow: 0 });
  put(g, 'M-22 14L-24 -12L-11 -1L0 -18L11 -1L24 -12L22 14Z', GOLD, { y: 14, w: 4, h: 3.6, ink: 1.8 });
}

/** A espada e os raios vermelhos. */
function comTudo(g: Forge): void {
  for (const s of [-1, 1]) for (const [y, dy, r] of [[-38, -14, 62], [-6, 0, 68], [26, 14, 60]] as const) piece(g, g.fill([[[C + s * 22, C + y - 5], [C + s * r, C + y + dy], [C + s * 22, C + y + 5]]]), RED, { form: 'chamfer', w: 5, h: 4, ink: 2.2 });
  put(g, 'M-11 34L-11 -52L0 -78L11 -52L11 34Z', SILVER, { form: 'chamfer', w: 11, h: 6.4, ink: 3 });
  piece(g, line(g, [[0, 44], [0, 66]], 11), RED, { w: 5, h: 4.4, bump: (_, y) => 0.7 * Math.sin(y * 0.9) });
  put(g, 'M-34 28C-28 24 -16 30 0 30C16 30 28 24 34 28C39 32 37 42 31 42C22 42 14 40 0 40C-14 40 -22 42 -31 42C-37 42 -39 32 -34 28Z', GOLD, { w: 6, h: 5.4 });
  piece(g, dot(g, 0, 72, 9), GOLD, { w: 9, h: 7 });
  piece(g, dot(g, 0, 35, 5), stone(C, C + 35, 5, RUBY), { ink: 1.2, w: 3, h: 2 });
}

/** O espelho triangular do Reflect. */
function espelho(g: Forge): void {
  const tri = (k: number): string => `M0 ${-66 * k}L${62 * k} ${42 * k}L${-62 * k} ${42 * k}Z`;
  const m = put(g, tri(1), GOLD, { y: 4, w: 7, h: 6.4, ink: 3 });
  const pane = g.grow(m, -12);
  piece(g, pane, GLASS, { ink: 2, w: 14, h: -4, shadow: 0 });
  for (const [x, w] of [[-14, 9], [4, 4]] as const) g.put(g.mix('and', line(g, [[x - 26, 60], [x + 34, -60]], w), g.grow(pane, -2)), { form: 'tube', width: 2, height: 0 }, flat('#ffffff'), 0);
  for (const [x, y] of [[0, -60], [60, 45], [-60, 45]] as const) { piece(g, dot(g, x, y, 11.5), GOLD, { w: 5, h: 5 }); piece(g, dot(g, x, y, 6.5), stone(C + x, C + y, 6.5, RUBY), { ink: 1, w: 4, h: 2.4 }); }
}

const LETTER_S = 'M9 -9C5 -14 -9 -15 -9 -7C-9 1 9 -1 9 7C9 15 -6 14 -10 8';
/** Os dois Ases e o selo S+. */
function rouboDoSeculo(g: Forge): void {
  for (const [x, y, deg] of [[-24, 0, -14], [16, 10, 10]] as const) card(g, x, y, deg, 58, 84, (p) => inked(g, LETTER_A, DARK, { ...p, k: 1.55 }));
  piece(g, dot(g, 38, -36, 28), GOLD, { w: 5, h: 5 });
  piece(g, dot(g, 38, -36, 21.5), RED, { ink: 1.2, w: 5, h: -3, shadow: 0 });
  piece(g, line(g, curve(LETTER_S).map(([x, y]) => [x * 0.95 + 31, y - 36] as const), 5), IVORY, { ink: 0, w: 2, h: 1.6 });
  piece(g, g.mix('or', line(g, [[50, -43], [50, -29]], 4.6), line(g, [[43, -36], [57, -36]], 4.6)), IVORY, { ink: 0, w: 2, h: 1.6 });
}

/** O arco do Slot da Sorte, com a carta que saiu. */
function quintaIgual(g: Forge): void {
  const arch = (x: number, top: number, low: number): string => `M${-x} ${low}L${-x} ${top + x}C${-x} ${top + x * 0.45} ${-x * 0.55} ${top} 0 ${top}C${x * 0.55} ${top} ${x} ${top + x * 0.45} ${x} ${top + x}L${x} ${low}Z`;
  put(g, arch(56, -72, 60), STONE, { w: 6, h: 5 });
  piece(g, g.mix('cut', shape(g, arch(46, -62, 56)), shape(g, arch(38, -54, 56))), GOLD, { w: 4, h: 4, ink: 1.6 });
  const pane = shape(g, arch(37, -53, 54));
  piece(g, pane, enamel('#12041e', '#3a1460', '#8a50c8', (x, y) => 0.5 + 0.5 * Math.cos(Math.atan2(y - 122, x - 120) * 18)), { ink: 0, w: 8, h: -5 });
  for (const y of [-50, 52]) piece(g, g.mix('and', shape(g, box(-25, -30, 25, 30, 5), { y }), pane), paint('#4a3a28', '#a8977a', '#d8ccb4'), { ink: 1.6, w: 3, h: 2 });
  card(g, 0, 2, 0, 52, 62);
  piece(g, g.fill(star(5, 22, 9.5, 0, 3)), GOLD, { form: 'chamfer', w: 9, h: 5, ink: 2 });
  put(g, box(-64, 54, 64, 70, 4), STONE, { w: 5, h: 4.4 });
  for (const s of [-1, 1]) { piece(g, line(g, [[s * 52, 54], [s * 52, 40]], 9), IVORY, { w: 4, h: 3.4, ink: 2 }); put(g, 'M0 -14C7 -6 7 1 0 3C-7 1 -7 -6 0 -14Z', FIRE, { x: s * 52, y: 36, w: 5, h: 3, ink: 1.8 }); }
}

/** O Mausoléu. */
function guardiao(g: Forge): void {
  put(g, box(-66, 56, 66, 70, 3), STONE, { w: 4, h: 4 });
  put(g, box(-58, 46, 58, 58, 3), STONE, { w: 4, h: 4 });
  put(g, box(-50, -20, 50, 48, 2), paint('#1c1a24', '#4b4853', '#8a8696', 0.1), { w: 4, h: 3 });
  put(g, 'M-20 48L-20 12C-20 -14 20 -14 20 12L20 48Z', GOLD, { w: 4, h: 4 });
  put(g, 'M-14 48L-14 13C-14 -6 14 -6 14 13L14 48Z', paint('#0a0414', '#3c1c66', '#9060d8'), { ink: 1.2, w: 6, h: -4, shadow: 0 });
  piece(g, line(g, [[0, -2], [0, 48]], 3), GOLD, { ink: 0, w: 1.4, h: 1.2 });
  for (const x of [-44, -28, 28, 44]) {
    piece(g, line(g, [[x, -14], [x, 44]], 9.5), IVORY, { w: 4.7, h: 4, ink: 2 });
    for (const y of [-18, 44]) put(g, box(-8, -3.4, 8, 3.4, 2), GOLD, { x, y, w: 2, h: 2, ink: 1.4 });
  }
  put(g, 'M-68 -22L0 -72L68 -22Z', STONE, { w: 7, h: 6 });
  put(g, 'M-44 -28L0 -60L44 -28Z', paint('#1c1a24', '#4b4853', '#8a8696', 0.1), { ink: 1.4, w: 3, h: -2.4, shadow: 0 });
  piece(g, dot(g, 0, -40, 10), stone(C, C - 40, 10, AMETHYST), { ink: 0, w: 6, h: 3.6 });
  piece(g, g.ring(9.5, 13, C, C - 40), GOLD, { ink: 0, w: 1.7, h: 1.6 });
}

/** O coração por um fio. */
function porUmFio(g: Forge): void {
  piece(g, line(g, [[0, -80], [0, -58]], 7), GOLD, { w: 3.4, h: 3, bump: (_, y) => 0.8 * Math.sin(y * 1.5) });
  for (const [d, w] of [['M0 -58C-3 -50 -12 -50 -15 -44', 3.6], ['M0 -58C4 -52 13 -54 16 -48', 3.6], ['M0 -58C0 -50 -1 -42 0 -30', 3]] as const) piece(g, line(g, curve(d), w), GOLD, { w: 1.6, h: 1.4, ink: 1.6 });
  for (const [d, w] of [['M0 -22C-3 -30 -12 -28 -14 -36', 3.6], ['M0 -22C4 -30 11 -28 13 -38', 3.6]] as const) piece(g, line(g, curve(d), w), GOLD, { w: 1.6, h: 1.4, ink: 1.6 });
  piece(g, g.ring(5, 11, C, C - 17), GOLD, { w: 3, h: 3 });
  put(g, HEART, RED, { y: 28, k: 1.42, w: 24, h: 16, soft: 0.8, ink: 3.2 });
  piece(g, line(g, [[-4, -8], [6, 8], [-8, 22], [6, 36], [-1, 52]], [5, 5.6, 5, 4, 1.4]), DARK, { ink: 0, w: 2.4, h: -2 });
  for (const [x, y] of [[-20, 12], [-17, 32]] as const) piece(g, line(g, [[x, y], [x + 34, y + 5]], 4.4), IVORY, { ink: 1.4, w: 2, h: 1.8 });
  g.glint(C - 27, C + 8, 16, 0.8);
}

/** A mesa virada, com as cartas no ar. */
function viradaDeMesa(g: Forge): void {
  const deg = -24;
  const T = (d: string): Mask => g.fill(turn(at(d, C, C, 1), deg, C, C));
  card(g, -48, -26, -34, 30, 42, (p) => inked(g, DIAMOND, RED, { ...p, k: 1.1 }));
  card(g, 4, -46, 14, 30, 42, (p) => inked(g, DIAMOND, DARK, { ...p, k: 1.1 }));
  for (const x of [-44, 44]) piece(g, T(`M${x - 8} 8L${x - 5} -40L${x + 5} -40L${x + 8} 8Z`), WOOD, { w: 6, h: 5 });
  piece(g, T(box(-66, 0, 66, 19, 6)), WOOD, { w: 8, h: 6.6 });
  piece(g, T('M-62 20L62 20C62 34 40 38 0 38C-40 38 -62 34 -62 20Z'), GREEN, { w: 7, h: 5 });
  card(g, 40, 50, 38, 30, 42, (p) => inked(g, DIAMOND, RED, { ...p, k: 1.1 }));
  for (const [x, y, k] of [[-40, 54, 1], [-8, 64, 0.7]] as const) piece(g, g.fill(star(4, 13 * k, 4 * k, x, y)), RAY, { form: 'chamfer', w: 4, h: 3, ink: 1.8 });
}

/** As trombetas do Juízo Final. */
function juizoFinal(g: Forge): void {
  const horn = (s: 1 | -1): void => {
    const P = (p: readonly Pt[]): Pt[] => p.map(([x, y]) => [x * s, y] as const);
    put(g, `M${s * -30} 34L${s * 6} -4L${s * 14} 34L${s * -4} 58L${s * -14} 44Z`, PURPLE, { w: 6, h: 4 });
    piece(g, line(g, P([[-56, 58], [16, -18], [28, -31], [40, -46]]), [8, 10, 18, 34]), GOLD, { w: 9, h: 8 });
    piece(g, line(g, P([[-62, 64], [-54, 56]]), [15, 9]), GOLD, { w: 5, h: 4.4 });
    const [x, y] = [s * 46, -53];
    piece(g, g.fill(turn(at('M-27 0C-27 -9 27 -9 27 0C27 9 -27 9 -27 0Z', C + x, C + y, 1), s * 43, C + x, C + y)), OLD_GOLD, { w: 5, h: 4.4 });
    piece(g, g.fill(turn(at('M-19 0C-19 -5 19 -5 19 0C19 5 -19 5 -19 0Z', C + x, C + y, 1), s * 43, C + x, C + y)), DARK, { ink: 0, w: 4, h: -3 });
    for (const [bx, by] of [[-34, 35], [-6, 5]] as const) piece(g, line(g, P([[bx - 5, by - 5], [bx + 5, by + 5]]), 7), OLD_GOLD, { w: 3, h: 3, ink: 1.4 });
  };
  horn(-1);
  horn(1);
  piece(g, g.fill(star(8, 21, 9, 0, -56)), RAY, { form: 'chamfer', w: 7, h: 4.6, ink: 2.2 });
}

// ----- Secretas -----
/** O riso do dragão. */
function ultimaGargalhada(g: Forge): void {
  const flame = 'M0 0C-30 -8 -26 -42 -8 -58C-10 -40 6 -40 4 -66C24 -50 30 -16 0 0Z';
  for (const [x, y, k, deg] of [[-40, -14, 0.8, -26], [40, -14, 0.8, 26], [0, -12, 1.05, 0]] as const) put(g, flame, FIRE, { x, y, k, deg, w: 12, h: 6, ink: 2.8 });
  const scales = (x: number, y: number): number => 1.3 * Math.max(0, Math.cos((x + (Math.floor(y / 7) % 2) * 6) * 0.52)) * Math.abs(Math.sin((y * Math.PI) / 7));
  put(g, 'M-72 -26C-50 -16 -26 -14 0 -14C26 -14 50 -16 72 -26C72 26 40 62 0 62C-40 62 -72 26 -72 -26Z', paint('#0c2416', '#2f8a4a', '#a6e88c'), { w: 9, h: 6.6, bump: scales });
  const mouth = shape(g, 'M-58 -12C-36 -2 -16 -1 0 -1C16 -1 36 -2 58 -12C50 20 28 44 0 44C-28 44 -50 20 -58 -12Z');
  piece(g, mouth, ((): Material => { const r = ramp([[0, '#ffd23c'], [0.4, '#f5601c'], [1, '#3a0508']]); return (h) => r(clamp(Math.hypot((h.x - C) / 40, (h.y - C - 34) / 34))); })(), { ink: 1.8, w: 4, h: -3, shadow: 0 });
  const fang = (x: number, y: number, w: number, len: number): void => void piece(g, g.fill([[[C + x - w, C + y], [C + x, C + y + len], [C + x + w, C + y]]]), IVORY, { form: 'chamfer', w: 5, h: 3.4, ink: 1.4, shadow: 0 });
  for (const [x, y, w, len] of [[-42, -7, 7, 17], [-26, -2, 8, 27], [-9, -1, 6.5, 14], [9, -1, 6.5, 14], [26, -2, 8, 27], [42, -7, 7, 17]] as const) fang(x, y, w, len);
  for (const [x, y, w, len] of [[-17, 40, 6, -15], [0, 44, 6, -13], [17, 40, 6, -15]] as const) fang(x, y, w, len);
}

/** Dois raios no mesmo lugar. */
function doisRaios(g: Forge): void {
  put(g, BOLT, BLUE, { x: 20, y: -2, deg: 16, k: 0.98, form: 'chamfer', w: 9, h: 6, ink: 3 });
  put(g, BOLT, GOLD, { x: -16, y: 2, deg: -8, k: 1.04, form: 'chamfer', w: 9, h: 6, ink: 3.2 });
  for (const [x, y, k] of [[-52, 40, 1], [50, 48, 0.8], [-46, -44, 0.7]] as const) piece(g, g.fill(star(4, 14 * k, 4 * k, x, y)), RAY, { form: 'chamfer', w: 4, h: 3, ink: 1.8 });
}

/** A secreta, por ganhar. */
function secreta(g: Forge): void {
  piece(g, line(g, curve('M-27 -30C-27 -62 29 -64 29 -30C29 -8 0 -8 0 18'), 19), GOLD, { w: 9.5, h: 8, ink: 3.2 });
  piece(g, dot(g, 0, 46, 13), GOLD, { w: 13, h: 10, ink: 3.2 });
}

// ----- Casa -----
/** A porta com a aldrava. */
function daCasa(g: Forge): void {
  const arch = (x: number, top: number, low: number): string => `M${-x} ${low}L${-x} ${top + x}C${-x} ${top + x * 0.42} ${-x * 0.56} ${top} 0 ${top}C${x * 0.56} ${top} ${x} ${top + x * 0.42} ${x} ${top + x}L${x} ${low}Z`;
  put(g, arch(54, -70, 62), STONE, { w: 7, h: 6 });
  put(g, arch(42, -58, 62), WOOD, { ink: 2, w: 4, h: 3, bump: (x) => -1.5 * step(1.6, 0.3, Math.abs((((x - C) % 14) + 21) % 14 - 7)) });
  for (const y of [-22, 38]) { piece(g, line(g, [[-40, y], [40, y]], 9), JET, { w: 3, h: 2.6, ink: 1.4 }); for (const x of [-32, -11, 11, 32]) piece(g, dot(g, x, y, 3), GOLD, { ink: 0, w: 3, h: 2.4 }); }
  piece(g, dot(g, 0, 0, 10), GOLD, { w: 8, h: 6 });
  piece(g, g.ring(12, 19, C, C + 14), GOLD, { w: 3.5, h: 3.4 });
  put(g, box(-64, 58, 64, 72, 4), STONE, { w: 5, h: 4.4 });
}

/** A prateleira cheia, com uma estrela que já não cabe. */
function colecionador(g: Forge): void {
  const board = leather('#2a1206', '#8a4f22', '#e0a868');
  const [red, blue, green] = [paper('#5c060e', '#d3242f', '#ff8c7c'), paper('#07285e', '#1f6fd0', '#8cc4ff'), paper('#04401f', '#1c9150', '#86e0a4')];
  put(g, 'M-58 -62L58 -62L58 64L-58 64Z', leather('#120703', '#3a1c0a', '#6b3a1a'), { w: 3, h: 2 });
  // Em cima: o ovo, os livros e o guizo; embaixo: a máscara e a taça.
  put(g, 'M0 -20C10 -20 17 -6 17 4C17 14 10 20 0 20C-10 20 -17 14 -17 4C-17 -6 -10 -20 0 -20Z', paper('#7a6a4c', '#f6ead0', '#fffaf0'), { x: -34, y: -27, w: 12, h: 8 });
  put(g, 'M-7 -21L7 -21L7 21L-7 21Z', blue, { x: -5, y: -28, w: 3, h: 2.6 });
  put(g, 'M-7 -17L7 -17L7 17L-7 17Z', green, { x: 10, y: -24, w: 3, h: 2.6 });
  piece(g, dot(g, 36, -23, 16), GOLD, { w: 12, h: 10 });
  put(g, 'M-14 -3C-6 3 6 3 14 -3L14 1.6C6 7 -6 7 -14 1.6Z', OLD_GOLD, { x: 36, y: -24, w: 2, h: 1.4, ink: 0 });
  put(g, 'M-20 -18C-8 -22 8 -22 20 -18C22 6 12 20 0 22C-12 20 -22 6 -20 -18Z', red, { x: -30, y: 33, w: 9, h: 6 });
  for (const s of [-1, 1]) put(g, 'M-6 0C-3 -5 3 -5 6 0C3 3 -3 3 -6 0Z', JET, { x: -30 + s * 9, y: 28, w: 2, h: -1, ink: 0 });
  put(g, 'M-9 0C-4 6 4 6 9 0C5 10 -5 10 -9 0Z', JET, { x: -30, y: 40, w: 2, h: -1, ink: 0 });
  put(g, 'M-20 -24L20 -24C20 -6 14 4 4 7L4 14L13 20L13 24L-13 24L-13 20L-4 14L-4 7C-14 4 -20 -6 -20 -24Z', GOLD, { x: 26, y: 32, w: 7, h: 6 });
  for (const y of [-64, 0, 62]) put(g, 'M-66 -6L66 -6L66 6L-66 6Z', board, { y });
  // A que não coube, equilibrada na beira.
  piece(g, g.fill(star(5, 25, 11, 42, -78, 14)), GOLD, { w: 9, h: 6 });
}

/** O título, na mochila: a fita com a estrela. */
function titulo(g: Forge): void {
  for (const s of [-1, 1]) piece(g, g.fill(at('M-100 6L-52 -2L-52 52L-100 60L-84 33Z', C, C, s, 0, 1)), paint('#3a0406', '#96171a', '#d8604c'), { w: 7, h: 5, ink: 3.4 });
  for (const s of [-1, 1]) piece(g, g.fill(at('M-66 40L-50 26L-50 52Z', C, C, s, 0, 1)), DARK, { w: 3, h: 2, ink: 2 });
  put(g, 'M-68 -26C-30 -42 30 -42 68 -26L68 40C30 24 -30 24 -68 40Z', RED, { w: 9, h: 6, ink: 3.4 });
  for (const y of [-19, 31]) piece(g, line(g, curve(`M-66 ${y}C-30 ${y - 16} 30 ${y - 16} 66 ${y}`), 4), GOLD, { ink: 0, w: 2, h: 1.8 });
  piece(g, g.fill(star(5, 46, 19, 0, -8)), GOLD, { form: 'chamfer', w: 17, h: 9, ink: 3.4 });
}

export const FIGURES = {
  estreia, 'primeiro-riso': primeiroRiso, 'roupa-nova': roupaNova, 'me-da-outra': meDaOutra, 'achei-alguem': acheiAlguem,
  aquecimento: (g: Forge) => robot(g, 1), 'treino-puxado': (g: Forge) => robot(g, 2), 'domador-de-robos': (g: Forge) => robot(g, 3),
  'fregues-da-feira': freguesDaFeira, 'riso-solto': risoSolto, embalo, 'roda-grande': rodaGrande, 'tres-tamanhos': tresTamanhos,
  'quatro-na-mesa': quatroNaMesa, 'mao-leve': maoLeve, armadilheiro, 'de-volta-a-mesa': deVoltaAMesa, 'troco-a-mais': trocoAMais,
  'terra-arrasada': terraArrasada, muralha, 'com-tudo': comTudo, 'espelho-espelho-meu': espelho, 'roubo-do-seculo': rouboDoSeculo, 'quinta-igual': quintaIgual,
  'guardiao-do-mausoleu': guardiao, 'por-um-fio': porUmFio, 'virada-de-mesa': viradaDeMesa, 'juizo-final': juizoFinal,
  'ultima-gargalhada': ultimaGargalhada, 'dois-raios': doisRaios, 'da-casa': daCasa, colecionador,
  secreta, titulo,
} as const;
export type Figure = keyof typeof FIGURES;
export const forgeFigure = (g: Forge, figure: Figure): Forge => {
  FIGURES[figure](g);
  return g;
};
