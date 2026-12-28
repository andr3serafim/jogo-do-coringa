/**
 * As oito insígnias das patentes (progressão, spec §3.5), numa escada de riqueza: couro e bronze, aço, prata, ouro rosa, ouro, ônix e, no fim, o
 * chapéu do Coringa. Cada uma tem silhueta e cor próprias, porque no Início ela aparece com 60 px: é a silhueta que se reconhece.
 * O alto e os lados são livres; embaixo, no meio, fica a placa do nível.
 */
import {
  AMETHYST, BRONZE, DIAMOND, EMERALD, enamel, flatten, flip, GOLD, hex, JET, leather, noise, OLD_GOLD, PEARL, polar, rays, ROSE_GOLD, RUBY, SAPPHIRE, SILVER, STEEL, step, stone, turn, velvet,
  type Forge, type Mask, type Material, type Pt,
} from './forja.ts';

const INK = hex('#17120f');
type Colors = readonly [string, string, string, string];

export const tube = (g: Forge, r0: number, r1: number, m: Material, k = 0.85, shadow = 0.6): Forge => g.put(g.ring(r0, r1), { form: 'tube', width: (r1 - r0) / 2, height: ((r1 - r0) / 2) * k }, m, shadow);
export const ball = (g: Forge, x: number, y: number, r: number, m: Material, shadow = 0.6): Forge => g.put(g.disc(x, y, r), { form: 'tube', width: r, height: r * 0.95, soft: 0.3 }, m, shadow);
/** Uma pedra redonda no engaste. */
export const jewel = (g: Forge, x: number, y: number, r: number, c: Colors, m: Material, facets = 8): Forge => {
  g.put(g.disc(x, y, r + Math.max(1.1, r * 0.3)), { form: 'tube', width: Math.max(1.1, r * 0.34), height: 1.6 }, m);
  return g.put(g.disc(x, y, r), { form: 'chamfer', width: r * 0.6, height: r * 0.35, soft: 0.2 }, stone(x, y, r, c, facets), 0.5);
};
/** Uma pedra de qualquer forma no engaste. */
const cut = (g: Forge, shape: string | Pt[][], cx: number, cy: number, size: number, c: Colors, m: Material, rim = 2, facets = 10): Forge => {
  const s = g.fill(shape);
  g.put(g.grow(s, rim), { form: 'tube', width: rim * 0.8, height: rim * 0.9 }, m);
  return g.put(s, { form: 'chamfer', width: size * 0.5, height: size * 0.3, soft: 0.3 }, stone(cx, cy, size, c, facets), 0.5);
};
/** Contas em volta do centro. */
export const beads = (g: Forge, n: number, R: number, r: number, m: Material, skip: (deg: number) => boolean = () => false, from = 0): Forge => {
  for (let i = 0; i < n; i++) {
    const deg = from + (i * 360) / n;
    if (skip(deg % 360)) continue;
    const [x, y] = polar(deg, R);
    ball(g, x, y, r, m, 0.45);
  }
  return g;
};
/** Uma corda de dois fios: gomos inclinados num aro. */
const rope = (g: Forge, R: number, r: number, m: Material, n = 64): Forge => {
  tube(g, R - r, R + r, m, 0.7);
  for (let i = 0; i < n; i++) {
    const a = (i * 360) / n;
    g.put(g.stroke([polar(a - 150 / n, R - r * 0.72), polar(a + 150 / n, R + r * 0.72)], [r * 0.7, r * 0.95]), { form: 'tube', width: r * 0.5, height: r * 0.5, soft: 0.25 }, m, 0.35);
  }
  return g;
};
const curve = (d: string): Pt[] => flatten(d)[0]!;
const both = (shape: Pt[][]): Pt[][][] => [shape, flip(shape)];

const HEART = 'M0 32C-9 25 -34 9 -34 -10C-34 -24 -24 -31 -15 -31C-7 -31 -2 -26 0 -20C2 -26 7 -31 15 -31C24 -31 34 -24 34 -10C34 9 9 25 0 32Z';
export const at = (d: string, x: number, y: number, s: number, deg = 0, sy = s): Pt[][] => turn(flatten(d), deg, 0, 0, s, sy, x, y);

/** Couro costurado entre dois aros de bronze, com quatro cravos. */
function aprendiz(g: Forge): void {
  g.put(g.ring(68, 101), { form: 'tube', width: 15, height: 7, bump: (x, y) => (noise(x * 0.55, y * 0.55) - 0.5) * 1.1 + (noise(x * 1.7, y * 1.7) - 0.5) * 0.35 }, leather('#1c0a03', '#5a2c10', '#a5632e'));
  for (const R of [80.5, 94]) g.put(g.ring(R - 0.8, R + 0.8), { form: 'chamfer', width: 0.8, height: -0.9, soft: 0.2 }, leather('#160802', '#4a240c', '#7c421a'), 0);
  const n = 40;
  for (let i = 0; i < n; i++) {
    const a = (i * 360) / n + 4.5;
    if ([0, 90, 180, 270].some((q) => Math.abs(((a - q + 540) % 360) - 180) < 7.5)) continue;
    for (const [d, r] of [[-2.7, 87.3], [2.7, 87.3]] as const) g.put(g.disc(...polar(a + d, r), 1.5), { form: 'tube', width: 1.5, height: -1 }, leather('#0c0401', '#1e0c04', '#3a1a08'), 0);
    g.put(g.stroke([polar(a - 2.4, 87.3), polar(a + 2.4, 87.3)], 3.3), { form: 'tube', width: 1.6, height: 1.7, soft: 0.25, bump: (x, y) => 0.18 * Math.sin((x - y) * 4) }, leather('#6d5433', '#d9c08e', '#fff4d2'), 0.55);
  }
  tube(g, 67, 75, BRONZE);
  tube(g, 98.5, 107, BRONZE);
  for (const a of [0, 90, 270]) {
    const [x, y] = polar(a, 87.5);
    g.put(g.disc(x, y, 11), { form: 'chamfer', width: 3, height: 2.4 }, BRONZE);
    ball(g, x, y, 6.4, BRONZE);
  }
}

/** O escudo do escudeiro, esquartelado em verde e marfim, com a cruz e os rebites de bronze. */
function escudeiro(g: Forge): void {
  const plate = 'M120 -8C101 10 66 19 22 13C13 58 10 106 23 148C38 194 80 228 120 250C160 228 202 194 217 148C230 106 227 58 218 13C174 19 139 10 120 -8Z';
  const body = g.fill(plate);
  g.put(body, { form: 'tube', width: 6, height: 5.6 }, STEEL);
  const field = g.grow(body, -10.5);
  g.put(field, { form: 'tube', width: 1.6, height: 1.4 }, BRONZE, 0.45);
  const inner = g.grow(field, -2.4);
  const side = (green: boolean): Mask => g.mix('and', inner, g.where(-24, -24, 264, 264, (x, y) => ((x < 120) === (y < 106)) === green));
  const damask = (x: number, y: number): number => 0.5 + 0.28 * Math.cos((x + y) * 0.52) + 0.28 * Math.cos((x - y) * 0.52);
  g.put(side(true), { form: 'tube', width: 14, height: 4 }, enamel('#03190d', '#0f6e3e', '#58d68c', damask), 0.3);
  g.put(side(false), { form: 'tube', width: 14, height: 4 }, enamel('#6b5a3c', '#e6d8b4', '#fffaea', (x, y) => 0.5 + (damask(x, y) - 0.5) * 0.45), 0.3);
  for (const line of [[[120, -20], [120, 260]], [[0, 106], [240, 106]]] as const) g.put(g.mix('and', g.stroke(line, 8), field), { form: 'tube', width: 4, height: 3.6 }, BRONZE);
  for (const [x, y] of [[35, 26], [205, 26], [77, 23], [163, 23], [18.5, 66], [221.5, 66], [18, 124], [222, 124], [36, 170], [204, 170], [70, 211], [170, 211]] as const) ball(g, x, y, 3.8, BRONZE);
  g.put(g.ring(68, 91), { form: 'tube', width: 6, height: 6 }, STEEL);
  g.put(g.ring(75.5, 84), { form: 'chamfer', width: 1.4, height: -1.2, bump: (x, y) => 0.5 * Math.cos(Math.atan2(y - 120, x - 120) * 60) }, BRONZE, 0);
  tube(g, 67, 74, STEEL);
  for (const a of [90, 270]) ball(g, ...polar(a, 80), 5, BRONZE);
  g.put(g.disc(120, 25, 14), { form: 'tube', width: 4, height: 4 }, BRONZE);
  g.put(g.fill([Array.from({ length: 8 }, (_, i) => polar(i * 45, i % 2 ? 3.6 : 10.5, 120, 25))]), { form: 'chamfer', width: 6, height: 4 }, STEEL, 0.5);
}

const sword = (g: Forge, deg: number): void => {
  const t = (d: string): Pt[][] => turn(flatten(d), deg);
  const blade = g.fill(t('M111.5 226L111.5 -16L120 -38L128.5 -16L128.5 226Z'));
  g.put(blade, { form: 'chamfer', width: 8.5, height: 4.6, soft: 0.25 }, STEEL);
  g.put(g.fill(t('M118.4 210L118.4 6L121.6 6L121.6 210Z')), { form: 'tube', width: 1.6, height: -1.4, soft: 0.2 }, STEEL, 0);
  g.put(g.fill(t('M114 222L114 256L126 256L126 222Z')), { form: 'tube', width: 6, height: 5, bump: (x, y) => 0.8 * Math.abs(Math.sin((deg > 0 ? x * 0.7 - y * 0.7 : -x * 0.7 - y * 0.7) * 0.62)) }, leather('#04102e', '#17408e', '#6fa0ea'));
  g.put(g.fill(t('M92 215C96 212 104 217 120 217C136 217 144 212 148 215C152 218 151 225 147 226C141 227 134 224 120 224C106 224 99 227 93 226C89 225 88 218 92 215Z')), { form: 'tube', width: 4.5, height: 4 }, GOLD);
  const [x, y] = turn([[[120, 262]]], deg)[0]![0]!;
  ball(g, x, y, 9, GOLD);
  jewel(g, x, y, 4, SAPPHIRE, GOLD);
};

/** As espadas cruzadas, o esmalte azul e o elmo com a pluma. */
function cavaleiro(g: Forge): void {
  sword(g, 45);
  sword(g, -45);
  g.put(g.ring(68, 101), { form: 'tube', width: 5, height: 4.5 }, STEEL);
  g.put(g.ring(76, 94), { form: 'chamfer', width: 2, height: 1.4 }, enamel('#030c30', '#1748b8', '#74b4ff', rays(56)), 0.4);
  tube(g, 74.5, 77.5, GOLD, 0.8, 0.3);
  tube(g, 92.5, 95.5, GOLD, 0.8, 0.3);
  tube(g, 67, 73.5, STEEL);
  for (const a of [90, 270, 128, 232]) {
    const [x, y] = polar(a, 85);
    g.put(g.fill([Array.from({ length: 8 }, (_, i) => polar(a + i * 45, i % 2 ? 3 : 10, x, y))]), { form: 'chamfer', width: 5, height: 3 }, GOLD);
  }
  // A pluma: três penas de cada lado, da de trás para a da frente.
  for (const [d, w] of [['M120 4C124 -12 146 -20 164 -10C176 -3 182 12 176 24', 15], ['M120 6C122 -8 138 -16 153 -9C164 -3 168 10 163 21', 14], ['M120 -4C117 -14 122 -19 130 -17', 9]] as const) {
    for (const right of [true, false]) {
      const p = curve(d).map(([x, y]) => [right ? x : 240 - x, y] as const);
      const feather = g.stroke(p, p.map((_, i) => { const t = i / (p.length - 1); return w * (0.5 + 0.5 * step(0, 0.35, t)) * (1 - 0.72 * step(0.62, 1, t)); }));
      g.put(feather, { form: 'tube', width: w * 0.5, height: w * 0.34, bump: (x, y) => 0.16 * Math.sin((right ? x : 240 - x) * 1.5 - y * 2.2) }, velvet('#5c040c', '#d8202e', '#ffb0a4'));
      g.put(g.stroke(p.slice(0, 24), 1.3), { form: 'tube', width: 0.7, height: 0.8 }, velvet('#7a0a12', '#ff8a80', '#ffe0da'), 0);
    }
  }
  const helm = g.fill('M120 -12C140 -12 150 2 150 22L148 44C144 53 132 59 120 63C108 59 96 53 92 44L90 22C90 2 100 -12 120 -12Z');
  g.put(helm, { form: 'tube', width: 22, height: 15 }, STEEL);
  g.put(g.mix('and', helm, g.fill('M88 21C100 26 140 26 152 21L152 30C140 35 100 35 88 30Z')), { form: 'tube', width: 4.4, height: 3 }, GOLD);
  g.put(g.mix('and', helm, g.fill('M116 -14L124 -14L124.6 62L115.4 62Z')), { form: 'tube', width: 4.4, height: 3.4 }, GOLD);
  for (const s of [-1, 1]) g.put(g.stroke([[120 + s * 8, 28.6], [120 + s * 25, 26.8]], [3.8, 3]), { form: 'chamfer', width: 1, height: -0.8 }, JET, 0);
  for (const s of [-1, 1]) for (const [x, y] of [[11, 40], [18, 38.5], [11, 47], [18, 45.5]] as const) g.put(g.disc(120 + s * x, y, 1.5), { form: 'chamfer', width: 1, height: -1 }, JET, 0);
}

/** O coronel de pérolas do barão sobre o manto púrpura, preso por cordões de ouro. */
function barao(g: Forge): void {
  // O manto: dois panos que saem dos nós, abrem para os lados e se juntam atrás da placa. As pregas correm do nó para a barra.
  const cloth = 'M120 20C96 10 62 10 34 26C20 40 10 62 4 88C-4 122 -8 158 -10 190C4 186 10 196 20 204C30 196 38 206 46 216C56 208 64 216 72 226C84 218 100 224 120 232Z';
  for (const [i, m] of both(flatten(cloth)).entries()) {
    const body = g.fill(m);
    const u = (x: number): number => (i ? 240 - x : x);
    const pleat = (x: number, y: number): number => { const a = Math.atan2(y - 14, u(x) - 48); return (3.2 * Math.sin(a * 27) + 1.1 * Math.sin(a * 54 + 1)) * step(10, 80, Math.hypot(u(x) - 40, y - 20)); };
    g.put(body, { form: 'tube', width: 4, height: 4 }, GOLD);
    g.put(g.grow(body, -4.4), { form: 'tube', width: 10, height: 6, bump: pleat, soft: 0.6 }, velvet('#16032a', '#6d22a4', '#e0a8ff'), 0.45);
  }
  for (const s of [1, -1]) {
    const X = (x: number): number => (s > 0 ? x : 240 - x);
    // O cordão e a borla.
    g.put(g.stroke(curve('M36 30C22 34 14 46 13 60').map(([x, y]) => [X(x), y]), 4), { form: 'tube', width: 2, height: 2, bump: (x, y) => 0.4 * Math.sin((x + y * 1.4) * 1.6) }, GOLD);
    g.put(g.fill([[[X(7), 72], [X(19), 72], [X(22), 96], [X(4), 96]]]), { form: 'tube', width: 5, height: 4, bump: (x) => 0.7 * Math.sin(x * 2.4) }, OLD_GOLD);
    ball(g, X(13), 67, 7, GOLD);
    ball(g, X(36), 30, 9.5, GOLD);
    jewel(g, X(36), 30, 4.6, AMETHYST, GOLD);
  }
  rope(g, 96.5, 6, SILVER, 72);
  g.put(g.ring(68, 91), { form: 'chamfer', width: 2, height: 2 }, SILVER);
  g.put(g.ring(75.5, 88.5), { form: 'chamfer', width: 1.6, height: 1 }, enamel('#1a0530', '#6d25a8', '#d09cff', rays(56)), 0.4);
  tube(g, 67, 74.5, SILVER);
  for (const a of [54, 72, 90, 108, 126, 234, 252, 270, 288, 306]) {
    const [x, y] = polar(a, 82);
    if (a % 90 === 0) jewel(g, x, y, 5.6, AMETHYST, GOLD);
    else ball(g, x, y, 3.8, PEARL);
  }
  // O coronel: o gorro baixo, o aro e as cinco pérolas grandes nas pontas.
  g.put(g.fill('M78 30C80 8 98 -4 120 -4C142 -4 160 8 162 30Z'), { form: 'tube', width: 18, height: 11, bump: (x) => 1.1 * Math.cos((x - 120) * 0.36) }, velvet('#1a0430', '#6d22a4', '#d79aff'));
  g.put(g.fill('M60 24C82 10 158 10 180 24L174 55C152 42 88 42 66 55Z'), { form: 'tube', width: 6, height: 5.4 }, GOLD);
  g.put(g.fill('M67.5 31C88 19.5 152 19.5 172.5 31L170 43.5C150 32 90 32 70 43.5Z'), { form: 'chamfer', width: 1.4, height: -1 }, OLD_GOLD, 0);
  for (const [x, y, r, c] of [[80, 34, 4, DIAMOND], [99.5, 29.8, 4.4, AMETHYST], [120, 28.4, 6, RUBY], [140.5, 29.8, 4.4, AMETHYST], [160, 34, 4, DIAMOND]] as const) jewel(g, x, y, r, c, GOLD);
  for (const [x, y, r] of [[61, 11, 9], [89, 0, 10], [120, -6, 11.4], [151, 0, 10], [179, 11, 9]] as const) {
    g.put(g.fill([[[x - 7, y + r + 6], [x - 4, y + r - 4], [x + 4, y + r - 4], [x + 7, y + r + 6]]]), { form: 'tube', width: 3.4, height: 2.8 }, GOLD);
    ball(g, x, y, r, PEARL);
  }
}

/** Ouro rosa rendado: a tiara com o rubi em coração, as pérolas em volta, a renda cheia dos lados e os pingentes. */
function dama(g: Forge): void {
  const scroll = (d: string, w: number, right: boolean): void => {
    const p = curve(d).map(([x, y]) => [right ? 240 - x : x, y] as const);
    g.put(g.stroke(p, p.map((_, i) => { const t = i / (p.length - 1); return w * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.1))); })), { form: 'tube', width: w / 2, height: w * 0.42 }, ROSE_GOLD);
  };
  for (const s of [0, 1]) {
    const right = s === 1;
    const X = (x: number): number => (right ? 240 - x : x);
    // A folha de fundo prende a renda ao aro: um corpo só, e não um fio solto.
    g.put(g.fill([curve('M52 44C24 46 4 74 6 104C-4 108 -6 128 6 134C6 160 24 190 54 200C40 170 34 80 52 44Z').map(([x, y]) => [X(x), y] as const)]), { form: 'tube', width: 6, height: 5 }, enamel('#33030f', '#a31640', '#ff86a2', (x, y) => 0.5 + 0.5 * Math.cos(Math.hypot(X(x) - 60, y - 120) * 0.75)));
    scroll('M54 42C28 42 4 70 6 102C8 118 26 120 28 108C29 99 19 97 17 104', 7.4, right);
    scroll('M56 200C28 192 4 164 6 136C8 120 26 118 28 130C29 139 19 141 17 134', 7.4, right);
    scroll('M40 64C30 72 22 84 24 92', 4.6, right);
    scroll('M40 178C30 168 22 156 24 148', 4.6, right);
    ball(g, X(33), 78, 3.4, PEARL);
    ball(g, X(33), 162, 3.4, PEARL);
    jewel(g, X(5), 119, 6.6, RUBY, ROSE_GOLD);
    ball(g, X(5), 104.5, 3, PEARL);
    ball(g, X(5), 133.5, 3, PEARL);
    ball(g, X(43), 203, 4.4, PEARL);
    cut(g, at('M0 -10C3 -4 7 2 7 7C7 12 4 14 0 14C-4 14 -7 12 -7 7C-7 2 -3 -4 0 -10Z', X(36), 221, 1.15), X(36), 226, 10, RUBY, ROSE_GOLD, 2);
  }
  g.put(g.ring(68, 101), { form: 'tube', width: 4, height: 4 }, ROSE_GOLD);
  g.put(g.ring(75, 88), { form: 'chamfer', width: 1.8, height: 1.2 }, enamel('#33030f', '#c01c4c', '#ff9cb4', rays(60)), 0.4);
  tube(g, 67, 74, ROSE_GOLD);
  beads(g, 44, 95, 5, PEARL, (a) => a > 330 || a < 30);
  for (const a of [58, 74, 90, 106, 122, 238, 254, 270, 286, 302]) jewel(g, ...polar(a, 81.5), a % 90 === 0 ? 5 : 3, DIAMOND, ROSE_GOLD);
  // A tiara: a base que acompanha o aro e, por cima dela, as volutas da ponta para o meio.
  g.put(g.stroke(Array.from({ length: 41 }, (_, i) => polar(-48 + i * 2.4, 83)), 12), { form: 'tube', width: 4, height: 4 }, ROSE_GOLD);
  g.put(g.stroke(Array.from({ length: 41 }, (_, i) => polar(-45 + i * 2.25, 83)), 5), { form: 'chamfer', width: 1.2, height: -1 }, enamel('#33030f', '#c01c4c', '#ff9cb4'), 0);
  for (const right of [false, true]) {
    scroll('M72 48C58 44 50 34 53 25C56 17 66 19 64 27', 6.4, right);
    scroll('M94 42C78 38 66 26 69 12C72 1 84 4 82 13', 7, right);
    scroll('M118 40C98 36 84 20 88 2C91 -9 105 -7 104 4', 7.6, right);
    const X = (x: number): number => (right ? 240 - x : x);
    ball(g, X(97), 5, 5.4, PEARL);
    ball(g, X(75.5), 13, 4.6, PEARL);
    ball(g, X(58.5), 27, 4, PEARL);
    for (const [a, r] of [[-22, 3.6], [-32, 3], [-41, 2.4]] as const) jewel(g, ...polar(right ? -a : a, 83), r, DIAMOND, ROSE_GOLD);
  }
  cut(g, at(HEART, 120, 20, 0.84), 120, 18, 27, RUBY, ROSE_GOLD, 4.6, 12);
  ball(g, 120, -13.5, 5.6, PEARL);
  g.glint(108, 5, 11).glint(97, 1, 6, 0.8);
}

/** A coroa sobre o aro de ouro gravado, com os louros. */
function rei(g: Forge): void {
  for (const m of [1, -1]) {
    const stem = Array.from({ length: 30 }, (_, i) => polar(m * (168 - i * 4), 108));
    g.put(g.stroke(stem, 4), { form: 'tube', width: 2, height: 2 }, OLD_GOLD);
    for (let i = 0; i < 9; i++) {
      const a = m * (160 - i * 12.5);
      const s = 1 - Math.abs(i - 4) * 0.035;
      for (const side of [1, -1]) {
        const [x, y] = polar(a, 108 + side * 3);
        const leaf = at('M0 4C-9 -4 -9 -18 0 -30C9 -18 9 -4 0 4Z', x, y, s, a - m * 90 + (m > 0 ? 0 : 0) + side * m * 38);
        g.put(g.fill(leaf), { form: 'chamfer', width: 7.6 * s, height: 3.6, soft: 0.35 }, side > 0 ? GOLD : OLD_GOLD, 0.55);
      }
    }
  }
  g.put(g.ring(68, 102), { form: 'tube', width: 5.5, height: 5.5 }, GOLD);
  g.put(g.ring(76, 95), { form: 'chamfer', width: 1.8, height: -1.6, bump: (x, y) => 0.5 * Math.cos(Math.atan2(y - 120, x - 120) * 72) }, OLD_GOLD, 0);
  tube(g, 67, 75, GOLD);
  for (const [a, c] of [[52, SAPPHIRE], [90, RUBY], [128, SAPPHIRE], [232, SAPPHIRE], [270, RUBY], [308, SAPPHIRE]] as const) jewel(g, ...polar(a, 85.5), c === RUBY ? 7 : 5.4, c, GOLD);
  for (const a of [71, 109, 251, 289]) jewel(g, ...polar(a, 85.5), 2.8, DIAMOND, GOLD);
  // A coroa: o veludo por dentro, as pontas, o aro de pedras.
  g.put(g.fill('M72 34C66 -4 92 -18 120 -18C148 -18 174 -4 168 34Z'), { form: 'tube', width: 24, height: 13, bump: (x) => 1.2 * Math.cos((x - 120) * 0.26) }, velvet('#38020a', '#b0142a', '#ff8088'));
  const points = 'M66 50L52 -6C62 4 72 16 82 20C84 6 82 -4 80 -12C92 -2 102 8 108 16C114 6 118 -6 120 -18C122 -6 126 6 132 16C138 8 148 -2 160 -12C158 -4 156 6 158 20C168 16 178 4 188 -6L174 50C150 38 90 38 66 50Z';
  g.put(g.fill(points), { form: 'chamfer', width: 6, height: 4.6 }, GOLD);
  g.put(g.fill('M62 34C84 21 156 21 178 34L174.5 54C152 41 88 41 65.5 54Z'), { form: 'tube', width: 5, height: 4.6 }, GOLD);
  for (const [x, y, r, c] of [[79, 38.6, 3.4, DIAMOND], [98, 34.4, 4.6, SAPPHIRE], [120, 33, 6.4, RUBY], [142, 34.4, 4.6, SAPPHIRE], [161, 38.6, 3.4, DIAMOND]] as const) jewel(g, x, y, r, c, GOLD);
  for (const [x, y, r] of [[52, -8, 6], [80, -13, 6.6], [160, -13, 6.6], [188, -8, 6]] as const) ball(g, x, y, r, GOLD);
  jewel(g, 120, -14, 6.4, RUBY, GOLD);
  g.glint(80, -15, 9).glint(172, 146, 10, 0.8);
}

/** A espada do baralho em ônix, com o ouro incrustado, o resplendor nos ombros e os diamantes. */
function as(g: Forge): void {
  // O resplendor: um leque de lâminas de ouro só nos ombros, onde a espada se estreita.
  for (const m of [1, -1]) {
    for (let i = 0; i < 9; i++) {
      const a = m * (16 + i * 6.6);
      const R = 128 - Math.abs(i - 4) * 4.4;
      g.put(g.fill([[polar(a - 3.9, 70), polar(a - 3.3, R - 9), polar(a, R), polar(a + 3.3, R - 9), polar(a + 3.9, 70)]]), { form: 'chamfer', width: 6, height: 3 }, i % 2 ? OLD_GOLD : GOLD, 0.35);
    }
  }
  const spade = 'M120 -23C104 22 8 62 -2 136C-8 184 28 212 68 204C86 200 98 192 106 182C104 208 95 230 78 250L162 250C145 230 136 208 134 182C142 192 154 200 172 204C212 212 248 184 242 136C232 62 136 22 120 -23Z';
  const body = g.fill(spade);
  g.put(body, { form: 'tube', width: 5, height: 5.4 }, GOLD);
  g.put(g.grow(body, -7.6), { form: 'tube', width: 1.4, height: 1.2 }, OLD_GOLD, 0.45);
  g.put(g.grow(body, -9.4), { form: 'tube', width: 16, height: 9 }, JET, 0.4);
  // Os arabescos incrustados nos lóbulos e na ponta.
  const inlay = (d: string, w: number, right: boolean): void => {
    const p = curve(d).map(([x, y]) => [right ? 240 - x : x, y] as const);
    g.put(g.stroke(p, p.map((_, i) => w * (0.45 + 0.55 * Math.sin((Math.PI * i) / (p.length - 1))))), { form: 'tube', width: w / 2, height: w * 0.4, soft: 0.25 }, GOLD, 0.3);
  };
  for (const right of [false, true]) {
    inlay('M20 150C10 122 24 96 46 80', 3.6, right);
    inlay('M20 150C24 176 44 192 66 188C78 185 76 172 66 174', 4, right);
    inlay('M20 150C32 146 34 134 26 130C20 128 16 134 20 138', 3.2, right);
    inlay('M42 184C34 172 36 160 28 158', 2.6, right);
    ball(g, right ? 173 : 67, 178.5, 2.6, GOLD, 0.3);
    jewel(g, right ? 218 : 22, 112, 3, DIAMOND, GOLD, 6);
  }
  g.put(g.ring(68, 90), { form: 'tube', width: 4, height: 4.6 }, GOLD);
  g.put(g.ring(74.5, 85.5), { form: 'chamfer', width: 1.4, height: 1 }, JET, 0.4);
  tube(g, 67, 73.5, GOLD);
  for (let i = 0; i < 24; i++) {
    const a = i * 15;
    if (a > 150 && a < 210) continue;
    const main = a % 90 === 0;
    jewel(g, ...polar(a, 80), main ? 5.6 : 2.9, DIAMOND, GOLD, main ? 8 : 6);
  }
  cut(g, at('M0 -21C6 -8 12 -3 12 5C12 13 6 17 0 17C-6 17 -12 13 -12 5C-12 -3 -6 -8 0 -21Z', 120, 22, 0.98), 120, 24, 16, DIAMOND, GOLD, 3, 10);
  g.glint(113, 16, 13).glint(20, 91, 9, 0.8).glint(222, 160, 10, 0.8);
}

/** O chapéu de três pontas com guizos, o aro arlequim e a gola de seis pontas. */
function coringa(g: Forge): void {
  // A gola: pontas largas de veludo, alternadas, com um guizo em cada uma.
  const collar = [84, 110, 136, 224, 250, 276];
  for (const [i, a] of collar.entries()) {
    const point = g.fill([[polar(a - 16, 88), polar(a - 13, 104), polar(a - 4.5, 122), polar(a, 130), polar(a + 4.5, 122), polar(a + 13, 104), polar(a + 16, 88)]]);
    g.put(point, { form: 'tube', width: 2.6, height: 2.8 }, GOLD);
    g.put(g.grow(point, -3.2), { form: 'tube', width: 11, height: 6 }, i % 2 ? velvet('#14072c', '#5427a0', '#b790ff') : velvet('#40030c', '#c41730', '#ff8f94'), 0.3);
  }
  for (const a of collar) bell(g, ...polar(a, 131), 8);
  g.put(g.ring(68, 106), { form: 'tube', width: 5, height: 5.4 }, GOLD);
  // O arlequim: losangos de rubi e de ametista que se tocam, com o fio de ouro e uma conta em cada encontro.
  g.put(g.ring(75, 99.5), { form: 'chamfer', width: 1.4, height: -1 }, JET, 0);
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i * 360) / n;
    const lozenge = (k: number): Pt[] => [polar(a, 87.2 - 11.6 * k), polar(a + 9.6 * k, 86.6), polar(a, 87.2 + 11.6 * k), polar(a - 9.6 * k, 86.6)];
    g.put(g.fill([lozenge(1)]), { form: 'tube', width: 1.4, height: 1.5 }, GOLD, 0.35);
    g.put(g.fill([lozenge(0.82)]), { form: 'chamfer', width: 4, height: 2.2 }, i % 2 ? enamel('#35020a', '#d0162e', '#ff9a9c') : enamel('#12042a', '#5a28b4', '#bd98ff'), 0.2);
    ball(g, ...polar(a + 10, 86.6), 2.6, GOLD, 0.4);
  }
  tube(g, 67, 75, GOLD);
  // O chapéu.
  const wing = 'M118 48C108 20 84 0 50 -2C28 -3 10 8 0 26C20 20 34 26 44 38C52 48 56 58 58 68C76 52 98 44 118 48Z';
  for (const [i, m] of both(flatten(wing)).entries()) {
    const s = g.fill(m);
    g.put(s, { form: 'tube', width: 3, height: 3 }, GOLD);
    g.put(g.grow(s, -3.4), { form: 'tube', width: 14, height: 10, bump: (x, y) => 0.55 * Math.sin((x * (i ? -0.5 : 0.5) + y) * 0.34) }, velvet('#40030c', '#c41730', '#ff8f94'), 0.3);
  }
  const mid = g.fill('M80 56C86 30 102 6 120 -14C138 6 154 30 160 56C138 44 102 44 80 56Z');
  g.put(mid, { form: 'tube', width: 3, height: 3 }, GOLD);
  g.put(g.grow(mid, -3.4), { form: 'tube', width: 20, height: 12 }, velvet('#14072c', '#5427a0', '#b790ff'), 0.3);
  g.put(g.fill('M55 58C82 34 158 34 185 58L180.5 73C154 50 86 50 59.5 73Z'), { form: 'tube', width: 5.4, height: 5 }, GOLD);
  for (const [x, y, r, c] of [[78, 52.6, 3.8, DIAMOND], [98, 46, 4.2, SAPPHIRE], [120, 43.4, 6.6, RUBY], [142, 46, 4.2, SAPPHIRE], [162, 52.6, 3.8, DIAMOND]] as const) jewel(g, x, y, r, c, GOLD);
  cut(g, [[[120, 3], [127.5, 16], [120, 29], [112.5, 16]]], 120, 16, 11, EMERALD, GOLD, 2.2, 4);
  bell(g, 120, -13, 10.4);
  bell(g, 3, 30, 10.4);
  bell(g, 237, 30, 10.4);
  g.glint(116, -17, 12).glint(-1, 26, 9, 0.8).glint(180, 64, 10, 0.8);
}

/** Um guizo: a esfera, o friso e a fenda. */
function bell(g: Forge, x: number, y: number, r: number): void {
  ball(g, x, y, r, GOLD);
  const t = (d: string): Pt[][] => at(d, x, y, r);
  g.put(g.fill(t('M-0.98 -0.1C-0.5 0.1 0.5 0.1 0.98 -0.1L0.98 0.12C0.5 0.32 -0.5 0.32 -0.98 0.12Z')), { form: 'tube', width: 1, height: 0.8 }, OLD_GOLD, 0.3);
  g.put(g.fill(t('M-0.12 0.4L0.12 0.4L0.09 0.86L-0.09 0.86Z')), { form: 'chamfer', width: 0.6, height: -0.5 }, JET, 0);
}

export const RANKS = { aprendiz, escudeiro, cavaleiro, barao, dama, rei, as, coringa } as const;
export type Rank = keyof typeof RANKS;

export function forge(g: Forge, rank: Rank): Forge {
  RANKS[rank](g);
  return g.outline(2.6, INK);
}
