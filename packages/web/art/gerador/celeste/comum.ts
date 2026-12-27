/**
 * O que as cinco cartas da raça Celestial dividem: o céu (o degradê, a nebulosa, as estrelas fora das zonas calmas), o mar de nuvens pintado pela
 * luz e as matérias: prata polida, ouro claro, pérola e pedra-da-lua. Cada carta tem a sua hora e a sua cor, como as nove do deck.
 */
import { between, f, inCalmZone, rng, star8, type Pt } from '../lib.ts';
import { calm, el, film, linear, radial, round, type Knot } from '../egito/comum.ts';
import { type Metal, type Scene } from '../armadura.ts';
import { type Vec } from '../pelo.ts';
import { fbm, type Sun } from '../natureza.ts';
import { bank, cloud, type Puff } from '../nuvem.ts';

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const blend = (a: Vec, b: Vec, t: number): Vec => { const k = clamp(t); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };

/** As cores (lineares) da matéria. */
export const PEARL: Vec = [0.9, 0.88, 0.94];
export const SILVER: Metal = { tint: [0.84, 0.89, 1], matte: 0.12, own: 0.5 };
export const GOLD: Metal = { tint: [1, 0.68, 0.26], matte: 0.12, own: 0.58 };

/** O que a prata reflete no alto do céu: o azul frio de cima, a luz da nuvem embaixo e duas janelas claras. */
export const HEAVEN: Scene = {
  sky: [0.24, 0.3, 0.52],
  ground: [0.2, 0.15, 0.32],
  horizon: 0.5,
  windows: [
    { dir: [-0.52, -0.6, 0.6], wide: 0.6, color: [1.7, 1.78, 1.9] },
    { dir: [0.84, -0.2, 0.4], wide: 0.6, color: [0.5, 0.6, 1] },
    { dir: [0.1, 0.86, 0.4], wide: 0.7, color: [0.8, 0.6, 0.7] },
  ],
};

export interface Vault {
  /** O céu, de cima para baixo. */
  sky: readonly (readonly [number, string])[];
  /** O clarão: onde nasce, até onde vai e as cores, do meio para fora. */
  glow?: { at: Pt; reach: number; stops: readonly (readonly [number, string, number?])[]; squash?: number };
  /** A nebulosa: o meio, a inclinação, a cor da névoa e a do fio claro (em `rgb` de 0 a 1), e a força. */
  nebula?: { at: Pt; deg: number; mist: Vec; thread: Vec; wide?: number; o?: number };
  zones?: string;
  seed?: number;
  stars?: number;
  /** Onde o céu acaba e a nuvem começa: abaixo daqui não há estrela. */
  floor?: number;
  /** A cor da sombra das zonas calmas. */
  dark?: string;
}

/** O céu da carta: devolve o fundo inteiro e o grão que passa por cima de tudo. */
export function vault(P: string, o: Vault): { defs: string; body: string; dust: string } {
  const seed = o.seed ?? 1;
  const r = rng(7000 + seed);
  const zones = calm(P, o.dark ?? '#03040f', 0.82, false, o.zones ?? 'vmc');
  const dust = film(`${P}-grao`, 40 + seed, 0.09);
  const floor = o.floor ?? 330;
  let [dots, flares] = ['', ''];
  for (let i = 0; i < (o.stars ?? 150); i++) {
    const [x, y] = [r() * 300, r() * floor];
    const quiet = inCalmZone(x, y);
    if (!quiet && i % 19 === 0) flares += `<path d="${star8(x, y, between(r, 2.2, 3.8), 0.5, 4)}"/>`;
    else dots += `<circle cx="${f(x)}" cy="${f(y)}" r="${(quiet ? between(r, 0.2, 0.42) : between(r, 0.24, 0.85)).toFixed(2)}" fill-opacity="${between(r, 0.3, quiet ? 0.5 : 0.95).toFixed(2)}"/>`;
  }
  const n = o.nebula;
  const wide = n?.wide ?? 60;
  const noise = (id: string, freq: string, s: number, c: Vec, row: string): string => `<filter id="${P}-${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="6" seed="${s + seed}"/><feColorMatrix type="matrix" values="0 0 0 0 ${c[0]}  0 0 0 0 ${c[1]}  0 0 0 0 ${c[2]}  ${row}"/></filter>`;
  const defs =
    zones.defs + dust.defs + linear(`${P}-ceu`, [0, 0], [0, 420], o.sky) +
    (o.glow ? radial(`${P}-clarao`, o.glow.at, o.glow.reach, o.glow.stops, o.glow.squash ?? 1) : '') +
    (n
      ? `<linearGradient id="${P}-via" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".34" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#fff"/><stop offset=".68" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
        `<mask id="${P}-via-m" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><g transform="translate(${n.at[0]} ${n.at[1]}) rotate(${n.deg})"><rect x="-280" y="${-wide}" width="560" height="${wide * 2}" fill="url(#${P}-via)"/></g></mask>` +
        noise('nevoa', '.012 .02', 19, n.mist, '0 2.8 0 0 -1') + noise('fio', '.03 .046', 99, n.thread, '0 0 2.6 0 -1.24') + noise('fenda', '.02 .034', 57, [0.02, 0.02, 0.1], '3.6 0 0 0 -1.95')
      : '');
  const body =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` + (o.glow ? `<rect width="300" height="420" fill="url(#${P}-clarao)"/>` : '') +
    (n ? `<g mask="url(#${P}-via-m)" opacity="${n.o ?? 0.8}"><g transform="translate(${n.at[0]} ${n.at[1]}) rotate(${n.deg})">${['nevoa', 'fio', 'fenda'].map((q) => `<rect x="-250" y="${-wide}" width="500" height="${wide * 2}" filter="url(#${P}-${q})"/>`).join('')}</g></g>` : '') +
    zones.body + `<g fill="#f0f4ff">${dots}</g><g fill="#fff">${flares}</g>`;
  return { defs, body, dust: dust.body };
}

export interface Sea {
  seed: number;
  line: (x: number) => number;
  /** O tamanho das bolas, da menor à maior. */
  size: readonly [number, number];
  suns: readonly Sun[];
  ambient: Vec;
  tint: Vec;
  /** A luz que atravessa a beira. */
  through?: { color: Vec; deep: number; at: Pt; reach: number };
  extra?: readonly Puff[];
  from?: number;
  to?: number;
  step?: number;
  /** Quanto a nuvem escurece debaixo do naipe do campo (1 = apaga). */
  hush?: number;
  bottom?: number;
  /** O quanto a superfície se encrespa (muito vira grão). */
  curl?: number;
  /** O quanto a parte calada puxa para o azul (0 a 1): sem isso, a luz quente apagada vira marrom. */
  dusk?: number;
  /** O quanto as bolas se amassam. */
  warp?: number;
}

/** Um banco de nuvens da carta. Pede o filtro `${P}-nuvem` (`mist`). */
export function sea(P: string, o: Sea): string {
  const hush = o.hush ?? 0.7;
  const dusk = o.dusk ?? 0;
  const tint = (x: number, y: number): Vec => { const soft = (v: number): number => { const t = clamp(v); return t * t * (3 - 2 * t); }; const k = 1 - hush * soft((x - 132) / 72) * soft((y - 270) / 44); return [o.tint[0] * k, o.tint[1] * k ** (1 - 0.5 * dusk), o.tint[2] * k ** (1 - dusk)]; };
  const tops = Array.from({ length: 41 }, (_, i) => o.line(-10 + i * 8));
  return cloud({
    seed: o.seed, puffs: [...bank(o.seed, o.line, { rmin: o.size[0], rmax: o.size[1], heap: 6, from: o.from, to: o.to }), ...(o.extra ?? [])],
    box: [Math.max(-4, (o.from ?? -4) - 30), Math.min(...tops) - o.size[1] * 1.5, Math.min(304, (o.to ?? 304) + 30), o.bottom ?? 424],
    floor: o.from === undefined && o.to === undefined ? (x) => o.line(x) + o.size[1] * 0.5 : undefined,
    suns: o.suns, ambient: o.ambient, tint, through: o.through, warp: o.warp ?? 3.4, curl: o.curl ?? 1, step: o.step ?? 1.6, haze: `${P}-nuvem`,
  });
}

/** O desfoque que junta os pontos da nuvem: `q` é o quanto. */
export const mist = (P: string, q = 0.85): string => `<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="-20" y="80" width="340" height="360" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${String(q).replace(/^0/, '')}"/></filter>`;

/** Uma pedra-da-lua polida: leitosa, com o clarão azul que corre por dentro dela. Pede os desfoques da carta. */
export function moonstone(P: string, id: string, x: number, y: number, rx: number, ry: number, o: { glow?: number; tone?: readonly [string, string, string] } = {}): { defs: string; body: string } {
  const [core, mid, rim] = o.tone ?? ['#ffffff', '#a8c4ff', '#2c3c8c'];
  const e = (k: number, a: string): string => el(round(x, y, rx * k, ry * k), a);
  return {
    defs: `<radialGradient id="${P}-${id}" cx=".58" cy=".68" r=".72"><stop offset="0" stop-color="${core}"/><stop offset=".34" stop-color="${mid}"/><stop offset="1" stop-color="${rim}"/></radialGradient>`,
    body:
      ((o.glow ?? 0.5) ? e(2, `fill="${mid}" fill-opacity="${f((o.glow ?? 0.5) * 0.6)}" filter="url(#${P}-b6)"`) : '') + e(1, `fill="url(#${P}-${id})"`) +
      el(`M${f(x - rx * 0.7)} ${f(y + ry * 0.2)}C${f(x - rx * 0.2)} ${f(y + ry * 0.7)} ${f(x + rx * 0.4)} ${f(y + ry * 0.62)} ${f(x + rx * 0.72)} ${f(y + ry * 0.06)}C${f(x + rx * 0.4)} ${f(y + ry * 0.4)} ${f(x - rx * 0.2)} ${f(y + ry * 0.46)} ${f(x - rx * 0.7)} ${f(y + ry * 0.2)}Z`, `fill="#ffffff" fill-opacity=".6" filter="url(#${P}-b05)"`) +
      el(`M${f(x - rx * 0.7)} ${f(y - ry * 0.16)}C${f(x - rx * 0.62)} ${f(y - ry * 0.66)} ${f(x - rx * 0.16)} ${f(y - ry * 0.84)} ${f(x + rx * 0.3)} ${f(y - ry * 0.74)}C${f(x - rx * 0.1)} ${f(y - ry * 0.58)} ${f(x - rx * 0.42)} ${f(y - ry * 0.42)} ${f(x - rx * 0.7)} ${f(y - ry * 0.16)}Z`, `fill="#fff" fill-opacity=".85" filter="url(#${P}-b05)"`) +
      e(1, `fill="none" stroke="#141a3a" stroke-opacity=".6" stroke-width="${f(Math.max(0.6, rx * 0.06))}"`),
  };
}

/** Uma estrela de cinco pontas gordinha, em caminho. */
export function plumpStar(x: number, y: number, R: number, deg = -90, waist = 0.5, n = 5): string {
  const p = (i: number, q: number): Pt => { const a = ((deg + (i * 180) / n) * Math.PI) / 180; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; };
  let d = '';
  for (let i = 0; i < n * 2; i += 2) {
    const [a, tip, b] = [p(i - 1, R * waist), p(i, R), p(i + 1, R * waist)];
    const k = 0.2;
    const [l, q] = [[tip[0] + (a[0] - tip[0]) * k, tip[1] + (a[1] - tip[1]) * k], [tip[0] + (b[0] - tip[0]) * k, tip[1] + (b[1] - tip[1]) * k]] as const;
    d += `${i ? 'L' : 'M'}${f(a[0])} ${f(a[1])}L${f(l[0])} ${f(l[1])}Q${f(tip[0])} ${f(tip[1])} ${f(q[0])} ${f(q[1])}`;
  }
  return `${d}Z`;
}

/** A altura de uma estrela facetada: a aresta de cada ponta desce do meio. */
export function starForm(x: number, y: number, R: number, high: number, deg = -90, n = 5): (px: number, py: number) => number {
  return (px, py) => {
    const [dx, dy] = [px - x, py - y];
    const step = (Math.PI * 2) / n;
    const a = Math.atan2(dy, dx) - (deg * Math.PI) / 180;
    const t = a - Math.round(a / step) * step;
    return high * (1 - Math.hypot(dx, dy) / R) - Math.abs(Math.sin(t)) * Math.hypot(dx, dy) * 0.62;
  };
}

/** Onde um ponto cai ao longo de uma linha: a fração percorrida e o desvio para o lado da normal. */
export function track(ks: readonly Knot[]): (x: number, y: number) => { u: number; side: number } {
  return (x, y) => {
    let [best, i] = [1e9, 0];
    ks.forEach((k, j) => { const d = (k.p[0] - x) ** 2 + (k.p[1] - y) ** 2; if (d < best) [best, i] = [d, j]; });
    const k = ks[i]!;
    const [a, b] = [ks[Math.max(0, i - 1)]!, ks[Math.min(ks.length - 1, i + 1)]!];
    const [vx, vy] = [x - k.p[0], y - k.p[1]];
    return { u: k.u + ((vx * k.t[0] + vy * k.t[1]) / (Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]) || 1)) * (b.u - a.u), side: vx * k.n[0] + vy * k.n[1] };
  };
}

export { fbm };
