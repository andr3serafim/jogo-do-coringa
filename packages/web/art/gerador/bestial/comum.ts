/**
 * O que as cinco cartas da raça Bestial dividem: a clareira de noite (a lua atrás da mata torta, a névoa baixa), as cores da matéria (marfim,
 * osso, couro, bronze velho, ferro) e o âmbar, que é a brasa da raça. A luz é sempre a mesma: a lua fria por trás e do alto, à esquerda, e um
 * calor de âmbar perto, embaixo. Cada carta diz onde fica a claridade da lua e o que está no chão.
 */
import { between, f, rng, type Pt } from '../lib.ts';
import { calm, el, film, linear, radial, ribbon, spine, type Knot } from '../egito/comum.ts';
import { rod, type Height, type Metal, type Scene } from '../armadura.ts';
import { type Vec } from '../pelo.ts';
import { fbm, grain } from '../natureza.ts';
import { type Bench, type Piece } from '../talha.ts';

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const blend = (a: Vec, b: Vec, t: number): Vec => { const k = clamp(t); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };

/** A cena que o osso, o couro e o metal refletem: o luar do alto à esquerda, a mata escura e o calor do chão. */
export const NIGHT: Scene = {
  sky: [0.2, 0.27, 0.29],
  ground: [0.13, 0.085, 0.05],
  horizon: 0.45,
  windows: [
    { dir: [-0.56, -0.56, 0.62], wide: 0.72, color: [1.12, 1.2, 1.2] },
    { dir: [0.82, -0.34, 0.3], wide: 0.7, color: [0.36, 0.6, 0.66] },
    { dir: [0.3, 0.72, 0.5], wide: 0.7, color: [0.62, 0.34, 0.12] },
  ],
};

/** As cores (lineares) da matéria. */
const IVORY: Vec = [0.86, 0.76, 0.56];
export const OLD_IVORY: Vec = [0.46, 0.27, 0.11];
export const OXBLOOD: Vec = [0.27, 0.026, 0.02];
export const BRONZE: Metal = { tint: [0.96, 0.58, 0.26], matte: 0.14, own: 0.6 };

/** O mesmo caminho de retas, com passos relativos de uma casa: a mata tem galhos demais para caber por extenso. */
function slimmed(d: string): string {
  let [px, py] = [0, 0];
  return d.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, (_all, c: string, a: string, b: string) => {
    const [x, y] = [Math.round(Number(a) * 10), Math.round(Number(b) * 10)];
    const step = c === 'M' ? `M${x / 10} ${y / 10}` : `l${(x - px) / 10} ${(y - py) / 10}`;
    [px, py] = [x, y];
    return step;
  });
}

/** As árvores tortas: troncos que se dividem, em silhueta. */
function tree(seed: number, x: number, w: number, lean: number, top: number): string {
  const r = rng(seed);
  const limb = (a: Pt, deg: number, len: number, w0: number, depth: number): string => {
    const pts: Pt[] = [a];
    let ang = deg;
    const n = 5;
    for (let i = 0; i < n; i++) {
      ang += between(r, -24, 24);
      const q = pts.at(-1)!;
      pts.push([q[0] + Math.cos((ang * Math.PI) / 180) * (len / n), q[1] + Math.sin((ang * Math.PI) / 180) * (len / n)]);
    }
    let out = slimmed(ribbon(spine(pts, 6 + depth * 3), (u) => w0 * (1 - u) ** 0.8 + 0.25));
    if (depth > 0) for (const i of [1, 2, 3, 4]) if (r() < 0.8) out += limb(pts[i]!, ang + (r() < 0.5 ? -1 : 1) * between(r, 30, 66), len * between(r, 0.32, 0.56), w0 * (1 - i / 6) * 0.62, depth - 1);
    return out;
  };
  const mid: Pt = [x + lean * 0.4, 250];
  const trunk = slimmed(ribbon(spine([[x, 430], [x + between(r, -4, 4), 340], mid, [x + lean, top]], 24), (u) => w * (1.5 - u * 1.05) * (1 + 0.12 * Math.sin(u * 23 + seed))));
  let out = trunk;
  for (let i = 0; i < 5; i++) { const u = 0.35 + i * 0.15; out += limb([x + lean * u * 0.9, 430 - (430 - top) * u], -90 + (i % 2 ? 1 : -1) * between(r, 28, 62) + Math.sign(lean) * 14, between(r, 60, 104), w * 0.5 * (1.3 - u), 2); }
  return out + limb([x + lean, top + 4], -90 + Math.sign(lean) * 30, 80, w * 0.5, 2);
}

export interface Glade {
  /** O meio da claridade da lua, o raio dela e a força (1 = cheia). */
  moon: Pt;
  reach: number;
  bright?: number;
  /** O disco da lua à vista: o raio (0 = só a claridade, por trás da névoa). */
  disc?: number;
  /** O calor do âmbar no chão: o meio e o alcance. */
  ember?: { at: Pt; reach: number; o?: number };
  /** Quais zonas calmas escurecer (`v` valor, `m` naipe da mão, `c` naipe do campo). */
  zones?: string;
  seed?: number;
  /** A linha em que a névoa baixa começa. */
  mist?: number;
}

/** A clareira: o céu, a lua velada, três planos de árvores e a névoa. Devolve o longe, o meio e o grão da carta. */
export function glade(P: string, o: Glade): { defs: string; longe: string; meio: string; dust: string } {
  const seed = o.seed ?? 1;
  const zones = calm(P, '#020605', 0.88, false, o.zones ?? 'vm');
  const dust = film(`${P}-grao`, 9 + seed, 0.1);
  const [mx, my] = o.moon;
  const k = o.bright ?? 1;
  const mist = o.mist ?? 250;
  const far = tree(seed * 7 + 1, 76, 4, -16, 150) + tree(seed * 7 + 2, 226, 4.4, 18, 140) + tree(seed * 7 + 3, 126, 2.8, -8, 176) + tree(seed * 7 + 4, 186, 3, 10, 170);
  const mid = tree(seed * 7 + 5, 34, 7.5, -14, 110) + tree(seed * 7 + 6, 268, 8, 14, 104);
  const near = tree(seed * 7 + 7, 2, 14, 10, 60) + tree(seed * 7 + 8, 300, 15, -10, 52);
  const spots = fbm(seed + 60, 3);
  let craters = '';
  if (o.disc) for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed; const q = o.disc * 0.78 * Math.sqrt((i + 0.5) / 9); craters += `<circle cx="${f(mx + Math.cos(a) * q)}" cy="${f(my + Math.sin(a) * q)}" r="${f(o.disc * (0.08 + 0.12 * Math.abs(spots(i * 3.1, 2))))}"/>`; }
  const defs =
    `${zones.defs}${dust.defs}` +
    linear(`${P}-ceu`, [0, 0], [0, 420], [[0, '#020706'], [0.34, '#07181a'], [0.62, '#0c2422'], [0.84, '#07120f'], [1, '#030706']]) +
    radial(`${P}-luar`, o.moon, o.reach, [[0, '#e6f2e4', 0.86 * k], [0.16, '#b4d4c8', 0.62 * k], [0.4, '#4a8078', 0.36 * k], [0.7, '#1c4640', 0.16 * k], [1, '#0c2a28', 0]]) +
    (o.disc ? radial(`${P}-lua`, [mx - o.disc * 0.2, my - o.disc * 0.2], o.disc * 1.3, [[0, '#fbfdf0'], [0.6, '#dde8d8'], [1, '#9cb8ae']]) : '') +
    (o.ember ? radial(`${P}-brasa`, o.ember.at, o.ember.reach, [[0, '#ffb04a', o.ember.o ?? 0.5], [0.4, '#c8641a', (o.ember.o ?? 0.5) * 0.45], [1, '#5a2408', 0]], 0.6) : '') +
    `<filter id="${P}-fumo" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".009 .034" numOctaves="4" seed="${20 + seed}"/><feColorMatrix type="matrix" values="0 0 0 0 .58  0 0 0 0 .78  0 0 0 0 .74  0 2.4 0 0 -1"/></filter>` +
    `<linearGradient id="${P}-fumo-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient><mask id="${P}-fumo-m" maskUnits="userSpaceOnUse" x="0" y="${mist}" width="300" height="${420 - mist}"><rect y="${mist}" width="300" height="${420 - mist}" fill="url(#${P}-fumo-g)"/></mask>`;
  const fog = (op: number): string => `<rect y="${mist}" width="300" height="${420 - mist}" filter="url(#${P}-fumo)" mask="url(#${P}-fumo-m)" opacity="${op}"/>`;
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-luar)"/>` +
    (o.disc ? `<circle cx="${f(mx)}" cy="${f(my)}" r="${f(o.disc)}" fill="url(#${P}-lua)"/><g fill="#7a9a92" fill-opacity=".34" filter="url(#${P}-b1)">${craters}</g>` : '') +
    el(far, `fill="#1c3f3c" fill-opacity=".8" filter="url(#${P}-b1)"`) + fog(0.42);
  const meio =
    el(mid, `fill="#0a1f1d" fill-opacity=".95" filter="url(#${P}-b05)"`) + fog(0.3) +
    el(near, 'fill="#030a09"') +
    (o.ember ? `<rect width="300" height="420" fill="url(#${P}-brasa)"/>` : '') + zones.body;
  return { defs, longe, meio, dust: dust.body };
}

/** Uma pedra de âmbar polida no meio de um engaste: clara do lado contrário ao da luz (ela atravessa), com bolhas e um inseto de sombra. */
export function amber(P: string, id: string, x: number, y: number, rx: number, ry: number, o: { bug?: boolean; glow?: number } = {}): { defs: string; body: string } {
  const r = rng(Math.round(x * 7 + y * 3));
  let bubbles = '';
  for (let i = 0; i < 9; i++) { const a = between(r, 0, 6.28); const q = Math.sqrt(r()) * 0.7; bubbles += `<circle cx="${f(x + Math.cos(a) * rx * q)}" cy="${f(y + Math.sin(a) * ry * q)}" r="${f(between(r, 0.3, 0.9) * Math.max(0.7, rx / 14))}"/>`; }
  const veins = [-0.5, 0.1, 0.5].map((q) => `M${f(x + rx * (q - 0.2))} ${f(y - ry * 0.7)}C${f(x + rx * q)} ${f(y - ry * 0.2)} ${f(x + rx * (q - 0.24))} ${f(y + ry * 0.2)} ${f(x + rx * (q + 0.1))} ${f(y + ry * 0.74)}`).join('');
  const s = rx / 15;
  const bug = o.bug
    ? `<g fill="#2a0c02" fill-opacity=".8" stroke="#2a0c02" stroke-opacity=".75" stroke-width="${f(0.6 * s)}" stroke-linecap="round"><ellipse cx="${f(x)}" cy="${f(y + 2.6 * s)}" rx="${f(1.7 * s)}" ry="${f(3.6 * s)}"/><circle cx="${f(x)}" cy="${f(y - 2.4 * s)}" r="${f(1.5 * s)}"/><path fill="none" d="${[-1, 1].map((k) => `M${f(x)} ${f(y - 0.6 * s)}L${f(x + k * 4.6 * s)} ${f(y - 3.4 * s)}M${f(x)} ${f(y + 1.2 * s)}L${f(x + k * 5.2 * s)} ${f(y + 1.6 * s)}M${f(x)} ${f(y + 3 * s)}L${f(x + k * 4.6 * s)} ${f(y + 6.2 * s)}`).join('')}"/></g>`
    : '';
  const e = (k: number, a: string): string => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx * k)}" ry="${f(ry * k)}" ${a}/>`;
  return {
    defs:
      `<radialGradient id="${P}-${id}" cx=".56" cy=".68" r=".74"><stop offset="0" stop-color="#ffe08a"/><stop offset=".3" stop-color="#ffa62e"/><stop offset=".66" stop-color="#c2560c"/><stop offset="1" stop-color="#4a1602"/></radialGradient>` +
      `<clipPath id="${P}-${id}-c"><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}"/></clipPath>`,
    body:
      ((o.glow ?? 0.5) ? e(2.1, `fill="#ff9a2a" fill-opacity="${f((o.glow ?? 0.5) * 0.6)}" filter="url(#${P}-b6)"`) : '') +
      e(1, `fill="url(#${P}-${id})"`) +
      `<g clip-path="url(#${P}-${id}-c)">${el(veins, `fill="none" stroke="#7a2c04" stroke-opacity=".4" stroke-width="${f(1.6 * s)}" filter="url(#${P}-b05)"`)}${bug}<g fill="#ffe9a8" fill-opacity=".6">${bubbles}</g>` +
      `<path d="M${f(x - rx * 0.72)} ${f(y - ry * 0.18)}C${f(x - rx * 0.66)} ${f(y - ry * 0.66)} ${f(x - rx * 0.2)} ${f(y - ry * 0.86)} ${f(x + rx * 0.3)} ${f(y - ry * 0.76)}C${f(x - rx * 0.1)} ${f(y - ry * 0.6)} ${f(x - rx * 0.44)} ${f(y - ry * 0.42)} ${f(x - rx * 0.72)} ${f(y - ry * 0.18)}Z" fill="#fffbe6" fill-opacity=".82" filter="url(#${P}-b05)"/></g>` +
      e(1, `fill="none" stroke="#2a0c02" stroke-opacity=".7" stroke-width="${f(0.9 * Math.max(0.6, s))}"`),
  };
}

/** Onde um ponto cai ao longo de uma linha: a fração percorrida (contínua) e o desvio para o lado da normal. */
export function track(ks: readonly Knot[]): (x: number, y: number) => { u: number; side: number } {
  return (x, y) => {
    let [best, i] = [1e9, 0];
    ks.forEach((k, j) => { const d = (k.p[0] - x) ** 2 + (k.p[1] - y) ** 2; if (d < best) [best, i] = [d, j]; });
    const k = ks[i]!;
    const [a, b] = [ks[Math.max(0, i - 1)]!, ks[Math.min(ks.length - 1, i + 1)]!];
    const [vx, vy] = [x - k.p[0], y - k.p[1]];
    const gone = (vx * k.t[0] + vy * k.t[1]) / (Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]) || 1);
    return { u: k.u + gone * (b.u - a.u), side: vx * k.n[0] + vy * k.n[1] };
  };
}

export interface Tusk {
  /** Da raiz à ponta, e a meia largura na raiz. */
  line: readonly Pt[];
  w: number;
  seed: number;
  /** Como a largura cai da raiz (0) à ponta (1). Sem ela, a presa engrossa um pouco e afina. */
  taper?: (u: number) => number;
  /** A luz que chega (as presas de trás ficam na sombra) e a que atravessa o osso. */
  open?: Height;
  glow?: Piece['glow'];
  /** Quanto é velha: 0 = marfim limpo, 1 = amarelada e rachada até a ponta. */
  old?: number;
  drop?: number;
  step?: number;
  z?: number;
  scene?: Scene;
}

/** Uma presa: marfim que amarela na raiz, com os veios do comprido, duas rachaduras e a ponta polida. */
export function tusk(shop: Bench, o: Tusk): { body: string; d: string; ks: Knot[]; w: (u: number) => number } {
  const ks = spine(o.line, 150);
  const w = (u: number): number => o.w * (o.taper?.(u) ?? (1 - clamp(u) ** 2.1) * (0.94 + 0.16 * Math.sin(Math.PI * Math.min(1, u * 1.6)))) + 0.25;
  const at = track(ks);
  const vein = fbm(o.seed, 2);
  const old = o.old ?? 0.4;
  const r = rng(o.seed);
  const crack = (from: number, to: number, s0: number): Pt[] => [0, 0.34, 0.68, 1].map((q): Pt => { const k = ks[Math.round((from + (to - from) * q) * 149)]!; const s = w(k.u) * (s0 + between(r, -0.1, 0.1)); return [k.p[0] + k.n[0] * s, k.p[1] + k.n[1] * s]; });
  const d = ribbon(ks, w);
  const body = shop.carve(d, {
    form: rod(ks, (u) => w(u) * 1.04, 0.9),
    grit: (x, y) => { const k = at(x, y); return vein(k.side / 5, k.u * 3) * 0.6; },
    ridges: [{ line: crack(0.04, 0.5, -0.34), width: 0.85, depth: 1.5 }, { line: crack(0.12, 0.72, 0.3), width: 0.75, depth: 1.2 }],
    tint: (x, y) => {
      const k = at(x, y);
      const t = clamp(1.1 - k.u * (2.1 - old) + vein(k.side / 6 + 9, k.u * 2.4) * 0.32);
      return blend(IVORY, blend(OLD_IVORY, [0.2, 0.1, 0.04], clamp(0.5 - k.u * 4)), t);
    },
    matte: (x, y) => 0.78 - 0.3 * at(x, y).u,
    own: 0.45, bevel: 1.5, lip: 0.5, z: o.z ?? 6, step: o.step ?? 1.25, tones: 9, open: o.open, glow: o.glow, drop: o.drop ?? 0.8, fall: [1.6, 2.6], blur: 'b2', scene: o.scene,
  });
  // Os veios do comprido, em linha fina: é o que separa o marfim do plástico.
  let [dark, light] = ['', ''];
  for (let i = 0; i < Math.max(5, Math.round(o.w * 0.8)); i++) {
    const s = between(r, -0.8, 0.8);
    const from = between(r, 0.02, 0.4);
    const to = from + between(r, 0.2, 0.5);
    const wave = between(r, 0, 6);
    const line = Array.from({ length: 9 }, (_, j) => { const u = Math.min(0.96, from + ((to - from) * j) / 8); const k = ks[Math.round(u * 149)]!; const q = w(u) * (s + 0.05 * Math.sin(wave + j * 0.9)); return `${j ? 'L' : 'M'}${f(k.p[0] + k.n[0] * q)} ${f(k.p[1] + k.n[1] * q)}`; }).join('');
    if (i % 3 === 2) light += line; else dark += line;
  }
  const dim = o.open && o.z !== undefined && o.z < 0 ? 0.5 : 1;
  const lines = el(dark, `fill="none" stroke="#4a2a10" stroke-opacity="${f(0.4 * dim)}" stroke-width=".55" stroke-linecap="round"`) + el(light, `fill="none" stroke="#fffaf0" stroke-opacity="${f(0.5 * dim)}" stroke-width=".55" stroke-linecap="round"`);
  return { body: body + lines, d, ks, w };
}

/** O luar no osso: vem do alto à esquerda, forte, e deixa a beira de baixo na sombra. */
export const BONE_LIGHT: Scene = {
  sky: [0.07, 0.1, 0.11],
  ground: [0.05, 0.034, 0.024],
  horizon: 0.3,
  windows: [
    { dir: [-0.78, -0.42, 0.46], wide: 0.5, color: [3.3, 3.3, 3.05] },
    { dir: [0.95, -0.1, 0.05], wide: 0.6, color: [0.5, 0.8, 0.84] },
    { dir: [0.1, 0.9, 0.3], wide: 0.7, color: [0.4, 0.19, 0.06] },
  ],
};

/** Folhas de capim: de cada raiz sobe uma lâmina fina, que pende para `lean`. Devolve as escuras e as que pegam o luar. */
export function blades(seed: number, n: number, root: (r: () => number) => Pt, o: { len: number; lean?: number; w?: number; tones?: readonly [string, string] }): string {
  const r = rng(seed);
  let [dark, lit] = ['', ''];
  for (let i = 0; i < n; i++) {
    const [x, y] = root(r);
    const h = o.len * between(r, 0.5, 1.15);
    const l = (o.lean ?? 0) + between(r, -0.5, 0.5) * h;
    const w = (o.w ?? 0.9) * between(r, 0.7, 1.2);
    const d = `M${f(x - w)} ${f(y)}Q${f(x + l * 0.2 - w * 0.6)} ${f(y - h * 0.6)} ${f(x + l)} ${f(y - h)}Q${f(x + l * 0.3 + w * 0.7)} ${f(y - h * 0.5)} ${f(x + w)} ${f(y)}Z`;
    if (r() < 0.45) lit += d; else dark += d;
  }
  return el(dark, `fill="${o.tones?.[0] ?? '#1a2a10'}"`) + el(lit, `fill="${o.tones?.[1] ?? '#5f7a30'}"`);
}

/**
 * A pedra nítida: a massa pintada (`body`) recortada pela silhueta `d`, com um grão fino por cima, as fendas em linha (fundo escuro, beira de
 * baixo clara) e a quina de cima (`ridge`) acesa pelo luar.
 */
export function rocky(P: string, id: string, o: { d: string; body: string; ridge: string; cracks: readonly string[]; seed: number; shade?: string; glint?: number }): { defs: string; body: string } {
  const cut = o.cracks.join('');
  return {
    defs: `<clipPath id="${P}-${id}-c"><path d="${o.d}"/></clipPath>${grain(`${P}-${id}-g`, 225, o.seed, { freq: '.2 .3', bump: 0.95, octaves: 5 })}`,
    body:
      `<g clip-path="url(#${P}-${id}-c)"><g filter="url(#${P}-${id}-g)">${o.body}</g>` +
      el(cut, `fill="#c8d4c8" fill-opacity="${o.glint ?? 0.34}" transform="translate(.7 1)"`) + el(cut, 'fill="#040605" fill-opacity=".86"') + (o.shade ?? '') +
      el(o.ridge, `fill="none" stroke="#d8ead8" stroke-opacity=".5" stroke-width="1.6" filter="url(#${P}-b05)"`) + '</g>',
  };
}

/** Um tronco ou uma raiz: a massa roliça com limo de um lado e as fibras da casca, em fios escuros e claros, que correm por ela. */
export function bole(shop: Bench, o: { line: readonly Pt[]; w0: number; w1: number; seed: number; dim: number; shade?: Height; sprout?: boolean }): string {
  const ks = spine(o.line, 80);
  // `sprout`: a raiz nasce de dentro do tronco e afina até sumir na terra, sem corte.
  const w = (u: number): number => (o.w0 + (o.w1 - o.w0) * u + 1.4 * Math.sin(u * 14 + o.seed) + 0.7 * Math.sin(u * 37 + o.seed)) * (o.sprout ? clamp(u / 0.34) ** 0.7 * clamp((1 - u) / 0.42) ** 0.75 : 1) + 0.2;
  const at = track(ks);
  const bark = fbm(o.seed, 3);
  const body = shop.carve(ribbon(ks, w), {
    form: rod(ks, (u) => w(u) * 1.04, 0.9), grit: (x, y) => { const k = at(x, y); return -Math.abs(bark(k.side / 5, k.u * 6)) * 5; },
    tint: (x, y) => { const k = at(x, y); return blend(blend([0.15, 0.112, 0.08], [0.06, 0.046, 0.036], Math.abs(bark(k.side / 5, k.u * 6)) * 2.4), [0.085, 0.105, 0.045], clamp(0.1 - (k.side / w(k.u)) * 0.7 + bark(x / 24, y / 24) * 1.4) * 0.6); },
    matte: 0.9, own: 0.4, bevel: 2, lip: 0.6, step: 2.1, tones: Math.max(3, Math.round(8 * o.dim)), z: -20, drop: 0.9, fall: [2, 4], blur: 'b3',
    open: (x, y) => o.dim * (o.shade?.(x, y) ?? 1),
  });
  const q = rng(o.seed * 31);
  let [dark, lit] = ['', ''];
  for (let i = 0; i < Math.round(o.w0 * 1.1); i++) {
    const [s, from, wave] = [between(q, -0.92, 0.92), between(q, 0, 0.7), between(q, 0, 6)];
    const to = Math.min(1, from + between(q, 0.14, 0.4));
    const strand = ks.slice(Math.round(from * 79), Math.round(to * 79) + 1).map((k) => { const e = w(k.u) * (s + 0.07 * Math.sin(k.u * 26 + wave)); return { ...k, p: [k.p[0] + k.n[0] * e, k.p[1] + k.n[1] * e] as Pt }; });
    const d = ribbon(strand, (u) => 0.75 * Math.sin(Math.PI * clamp((u - from) / (to - from), 0.04, 0.96)));
    if (i % 3 === 0) lit += d; else dark += d;
  }
  return `${body}<g opacity="${f(0.35 + o.dim * 0.5)}">${el(dark, 'fill="#040302" fill-opacity=".8"')}${el(lit, `fill="#8a9a80" fill-opacity="${f(0.5 * o.dim)}"`)}</g>`;
}
