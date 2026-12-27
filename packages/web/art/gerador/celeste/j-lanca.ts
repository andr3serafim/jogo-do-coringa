/**
 * Raça Celestial, a relíquia do J: a Lança do Amanhecer (faixa 3). A folha de aço polido, que devolve o horizonte, sobe de um sol de ouro com uma
 * opala de fogo no meio; a haste branca, com um fio de ouro embutido, cruza a carta na diagonal até a ponteira. A flâmula de seda branca, com um
 * sol bordado em anil, nasce de uma bainha costurada na haste e voa para a direita. O sol nasce por trás dela: ali o corpo é sombra e a beira
 * acende.
 */
import { blurs, f, group, motes, star8, type CardSpec, type Pt } from '../lib.ts';
import { el, off, round, spine, type Knot } from '../egito/comum.ts';
import { dome, rod, type Scene } from '../armadura.ts';
import { type Vec } from '../pelo.ts';
import { drape } from '../tecido.ts';
import { bench } from '../talha.ts';
import { blend, fbm, GOLD, mist, moonstone, sea, SILVER, track, vault } from './comum.ts';

const P = 'cj';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const path = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');

/** Onde a folha nasce, e o eixo da lança: `t` para a ponta, `n` para a direita dela. */
const ROOT: Pt = [145, 162];
const AXIS = ((): { t: Pt; n: Pt } => { const [x, y] = [30, -108]; const l = Math.hypot(x, y); return { t: [x / l, y / l], n: [-y / l, x / l] }; })();
const LONG = 132;
/** Um ponto da lança: `q` adiante da raiz da folha e `s` para a direita do eixo. */
const at = (q: number, s = 0): Pt => [ROOT[0] + AXIS.t[0] * q + AXIS.n[0] * s, ROOT[1] + AXIS.t[1] * q + AXIS.n[1] * s];
const local = (x: number, y: number): { q: number; s: number } => { const [a, b] = [x - ROOT[0], y - ROOT[1]]; return { q: a * AXIS.t[0] + b * AXIS.t[1], s: a * AXIS.n[0] + b * AXIS.n[1] }; };
const SUN: Pt = [96, 322];

/** O que o metal reflete: a noite que ainda está no alto, o clarão do horizonte e a janela fria do céu. */
const DAWN: Scene = {
  sky: [0.13, 0.12, 0.36],
  ground: [0.62, 0.24, 0.14],
  horizon: 0.62,
  windows: [
    { dir: [-0.66, -0.36, 0.6], wide: 0.44, color: [1.5, 1.5, 1.75] },
    { dir: [0.3, 0.86, 0.36], wide: 0.6, color: [1.7, 0.86, 0.4] },
    { dir: [0.9, -0.1, 0.36], wide: 0.7, color: [0.26, 0.16, 0.5] },
  ],
};
const GILT = { ...GOLD, tint: [1, 0.66, 0.2] as Vec, matte: 0.3, scene: { sky: [0.46, 0.28, 0.16], ground: [0.56, 0.2, 0.05], horizon: 0.7, windows: [{ dir: [-0.5, -0.56, 0.62], wide: 0.5, color: [2.7, 2.2, 1.5] }, { dir: [0.5, 0.7, 0.4], wide: 0.6, color: [1.6, 0.74, 0.26] }] } as Scene };

function draw() {
  const sky = vault(P, {
    sky: [[0, '#0b0826'], [0.26, '#25124c'], [0.46, '#5e2260'], [0.62, '#b8485e'], [0.73, '#f08258'], [0.8, '#ffc27a'], [1, '#5a2a4c']],
    glow: { at: SUN, reach: 210, stops: [[0, '#fff6d0', 1], [0.14, '#ffd98a', 0.86], [0.36, '#ff9a5a', 0.46], [0.7, '#e0486a', 0.16], [1, '#6a1a60', 0]] },
    nebula: { at: [170, 150], deg: -14, mist: [0.98, 0.5, 0.56], thread: [1, 0.76, 0.62], wide: 74, o: 0.62 },
    zones: 'vmc', seed: 6, stars: 110, floor: 170, dark: '#0a0620',
  });
  const shop = bench(P, { scene: DAWN });
  /** A contraluz: a beira de cada peça acende, mais quanto mais perto do sol. */
  const warm = (k: number) => (x: number, y: number, e: number): Vec => { const q = k * (0.06 + 0.9 * Math.exp(-(((x - SUN[0]) ** 2 + (y - SUN[1]) ** 2) / 24000))) * Math.exp(-e / 1.1); return [q * 1.6, q * 0.8, q * 0.3]; };
  const mottle = fbm(37, 4);

  // ---- a folha: duas faces, o fio lavrado e o sulco no meio
  const wide = (q: number): number => { const u = clamp(q / LONG); return u < 0.1 ? 6 + 2 * (u / 0.1) : u < 0.3 ? 8 + 15 * Math.sin(((u - 0.1) / 0.2) * Math.PI * 0.5) ** 1.5 : 23 * (1 - ((u - 0.3) / 0.7) ** 1.35) + 0.2; };
  const rows = Array.from({ length: 90 }, (_, i) => (i / 89) * LONG);
  const leaf = `${path([...rows.map((q) => at(q, wide(q))), ...[...rows].reverse().map((q) => at(q, -wide(q)))])}Z`;
  const REFLEX: readonly (readonly [number, Vec])[] = [[0, [1, 0.42, 0.16]], [20, [1, 0.66, 0.34]], [30, [1, 0.9, 0.74]], [44, [0.24, 0.13, 0.42]], [58, [0.34, 0.3, 0.7]], [84, [0.74, 0.8, 1]], [104, [1, 1, 1]]];
  const mirror = (t: number): Vec => { for (let i = 1; i < REFLEX.length; i++) { const [a, b] = [REFLEX[i - 1]!, REFLEX[i]!]; if (t < b[0]) return blend(a[1], b[1], (t - a[0]) / (b[0] - a[0])); } return REFLEX.at(-1)![1]; };
  const blade = shop.carve(leaf, {
    ...SILVER, matte: 0.66, own: 0.34,
    form: (x, y) => { const { q, s } = local(x, y); const w = wide(q); const k = Math.abs(s) / w; const h = k < 0.62 ? k * 0.34 : 0.2108 + (k - 0.62) * 1.3; return -h * w; },
    // O aço polido devolve a cena: embaixo o clarão do sol, uma linha firme no horizonte, a noite roxa e, no alto, a luz fria. Cada face pega o
    // reflexo numa altura.
    tint: (x, y) => {
      const { q, s } = local(x, y);
      const k = s / wide(q);
      const t = q + (k < 0 ? 0.5 : -0.4) * s;
      return k < -0.62 ? blend(mirror(t + 12), [1, 1, 1], 0.6) : k < 0 ? mirror(t) : k < 0.62 ? blend(mirror(t - 9), [0.05, 0.03, 0.2], 0.5) : blend(mirror(t + 4), [1, 0.96, 1], 0.4);
    },
    bevel: 0.7, lip: 0.4, z: 20, step: 0.85, tones: 5, drop: 0, edge: 0.6, open: () => 1.16,
    // O sol pega o fio de baixo da folha.
    glow: (x, y, e) => { const { q } = local(x, y); const k = 1.2 * Math.exp(-q / 46) * Math.exp(-e / 1.8); return [k * 1.5, k * 0.7, k * 0.26]; },
  });
  const line = (from: number, to: number, side: (q: number) => number): string => path(Array.from({ length: 40 }, (_, i) => { const q = from + ((to - from) * i) / 39; return at(q, side(q)); }));
  const bevels = line(6, LONG - 6, (q) => wide(q) * 0.62) + line(6, LONG - 6, (q) => -wide(q) * 0.62);
  const edges = line(12, LONG - 1, (q) => wide(q) - 0.6) + line(12, LONG - 1, (q) => 0.6 - wide(q));
  // Os raios de ouro embutidos na folha, que sobem do sol e param em estrelas.
  const rays = [[0, LONG - 8, 8], [-0.34, 62, 9], [0.34, 62, 9]] as const;
  const inlay = rays.map(([k, to, from]) => line(from, to, (q) => k * wide(q) * (1 - 0.1 * (q / to)))).join('');
  const [sx, sy] = at(LONG - 42, 0);
  const sparks = star8(sx, sy, 7.4, 1.5, 4);
  const chased =
    el(bevels, 'fill="none" stroke="#1c1440" stroke-opacity=".55" stroke-width=".7"') + el(bevels, 'fill="none" stroke="#fff" stroke-opacity=".75" stroke-width=".6" transform="translate(.7 .2)"') +
    el(inlay, 'fill="none" stroke="#3a1830" stroke-opacity=".7" stroke-width="2" stroke-linecap="round" transform="translate(.3 .5)"') + el(inlay, 'fill="none" stroke="#ffc65a" stroke-width="1.2" stroke-linecap="round"') + el(inlay, 'fill="none" stroke="#fff2c0" stroke-opacity=".8" stroke-width=".4" stroke-linecap="round" transform="translate(-.3 -.2)"') +
    el(sparks, 'fill="#3a1830" fill-opacity=".7" transform="translate(.4 .7)"') + el(sparks, 'fill="#ffd880"') + el(edges, 'fill="none" stroke="#fff" stroke-opacity=".9" stroke-width=".7"');

  // ---- o sol: raios de ouro compridos e curtos em volta da raiz, e a opala
  const heading = Math.atan2(AXIS.t[1], AXIS.t[0]);
  const beam = (deg: number, r0: number, r1: number, w: number): string => {
    const a = heading + (deg * Math.PI) / 180;
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    const p = (r: number, s: number): Pt => [ROOT[0] + dx * r - dy * s, ROOT[1] + dy * r + dx * s];
    const belly = r0 + (r1 - r0) * 0.3;
    return shop.carve(`${path([p(r0, -w * 0.7), p(belly, -w), p(r1, 0), p(belly, w), p(r0, w * 0.7)])}Z`, { ...GILT, form: (x, y) => { const s = Math.abs((x - ROOT[0]) * -dy + (y - ROOT[1]) * dx); return -s * 0.9; }, bevel: 0.6, lip: 0.4, z: 26, step: 0.85, tones: 7, drop: 0.3, fall: [0.4, 1.4], blur: 'b1', edge: 0.5, glow: (x, y, e) => { const [r, g, b] = warm(2.6)(x, y, e); const low = clamp(0.35 + (y - ROOT[1]) / 22); return [r * low, g * low, b * low]; } });
  };
  const LONGS = [-112, -76, -42, 42, 76, 112] as const;
  const burst = [-128, -94, -59, 59, 94, 128].map((d) => beam(d, 9, 25, 3)).join('') + LONGS.map((d) => beam(d, 9, Math.abs(d) === 76 ? 39 : 32, 4)).join('');
  const disc = shop.carve(round(ROOT[0], ROOT[1], 15.4, 15.4), { ...GILT, form: dome(ROOT, [17, 17], 8), bevel: 2, lip: 0.9, z: 32, step: 0.9, tones: 7, drop: 0.95, fall: [0.8, 2.6], blur: 'b2' });
  const beads = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; const p: Pt = [ROOT[0] + Math.cos(a) * 12.6, ROOT[1] + Math.sin(a) * 12.6]; return shop.carve(round(p[0], p[1], 1.5, 1.5), { ...GILT, form: dome(p, [1.6, 1.6], 1.6), bevel: 0.2, z: 38, step: 0.75, drop: 0.7, fall: [0.3, 0.7], edge: 0.4 }); }).join('');
  const seat = shop.carve(round(ROOT[0], ROOT[1], 10.6, 10.6), { ...GILT, form: dome(ROOT, [12.6, 12.6], 4), bevel: 1.2, lip: 0.8, z: 36, step: 0.85, drop: 0.7, fall: [0.4, 1.2] });
  const opal = moonstone(P, 'opala', ROOT[0], ROOT[1], 8.8, 8.8, { glow: 1, tone: ['#fffbe4', '#ffae4a', '#a8203e'] });

  // ---- a haste: laca branca com um fio de ouro em espiral, o punho de couro anil e os anéis
  const FOOT = -200;
  const pole = (from: number, to: number, n = 60): Knot[] => spine([at(from), at((from + to) / 2), at(to)], n);
  /** O quanto a peça está na frente do sol: ali o corpo é sombra e só a beira acende. */
  const shade = (x: number, y: number): number => Math.exp(-(((x - SUN[0]) ** 2 + (y - SUN[1]) ** 2) / 3000));
  const flame = (c: Vec, x: number, y: number, half: number): Vec => blend(c, [1, 0.36, 0.07], 0.95 * Math.exp(-(((x - SUN[0]) ** 2 + (y - SUN[1]) ** 2) / 17000)) * clamp((Math.abs(local(x, y).s) / half - 0.42) / 0.3));
  const shaft = shop.strap(pole(FOOT, -14, 90), 4.7, {
    tint: (x, y) => flame(blend(blend([0.86, 0.8, 0.88], [0.66, 0.56, 0.74], mottle(x / 5, y / 14) + 0.3), [0.2, 0.1, 0.32], 0.85 * shade(x, y)), x, y, 4.7), matte: 0.42, own: 0.2, form: rod(pole(FOOT, -14, 90), () => 5), z: 6, step: 0.9, tones: 6, drop: 0, bevel: 0.6, glow: warm(2.2),
  });
  // O fio de ouro embutido: a volta de uma hélice, que chega deitada na beira.
  const twine = (from: number, to: number, pitch: number): string => { let out = ''; for (let q = from; q + pitch * 0.5 < to; q += pitch) out += path(Array.from({ length: 15 }, (_, k) => { const a = -Math.PI / 2 + (k / 14) * Math.PI; return at(q + (pitch * (a + Math.PI / 2)) / (Math.PI * 2), 4.35 * Math.sin(a)); })); return out; };
  const helix = twine(FOOT + 2, -156, 11) + twine(-101, -69, 10);
  const spiral = el(helix, 'fill="none" stroke="#2c1030" stroke-opacity=".75" stroke-width="2.3" transform="translate(.3 .8)"') + el(helix, 'fill="none" stroke="#c8862c" stroke-width="1.8"') + el(helix, 'fill="none" stroke="#ffe39a" stroke-width=".7" transform="translate(-.3 -.35)"');
  const ring = (q: number, half: number, w: number, metal: typeof GILT | (typeof SILVER & { scene?: Scene }) = GILT): string => shop.strap(spine([at(q - 1, -half), at(q - 2.6, 0), at(q - 1, half)], 16), w, { ...metal, z: 22, step: 0.8, tones: 7, drop: 0.4, fall: [0.3, 1.2], bevel: 0.7, edge: 0.5, glow: warm(0.9) });
  const grip = shop.strap(pole(-152, -106), 5.8, { tint: (x, y) => flame(blend(blend([0.045, 0.045, 0.24], [0.1, 0.11, 0.42], mottle(x / 4, y / 4) + 0.5), [0.04, 0.02, 0.12], 0.8 * shade(x, y)), x, y, 5.8), matte: 0.78, own: 0.16, form: rod(pole(-152, -106), () => 6.1), ridges: Array.from({ length: 11 }, (_, i) => { const q = -150 + i * 4.2; return { line: [at(q, -6.4), at(q + 1.6, 0), at(q + 3.2, 6.4)], width: 0.8, depth: 1.5 }; }), z: 12, step: 0.8, tones: 3, drop: 0, glow: warm(1.3) });
  const laps = Array.from({ length: 10 }, (_, i) => { const q = -149.4 + i * 4.3; return path([at(q, -5.7), at(q + 1.7, -2), at(q + 2.7, 2), at(q + 3.6, 5.7)]); }).join('');
  const wound = el(laps, 'fill="none" stroke="#05031c" stroke-opacity=".8" stroke-width="1"') + el(laps, 'fill="none" stroke="#8f8cff" stroke-opacity=".55" stroke-width=".8" transform="translate(-.3 -1.15)"');
  const socket = shop.strap(pole(-40, -10, 40), (u) => 6.4 + 4.4 * u ** 1.6, { ...SILVER, matte: 0.2, own: 0.26, z: 18, step: 0.9, tones: 5, drop: 0.4, fall: [0.6, 1.6], blur: 'b2', bevel: 0.7, glow: warm(0.8) });
  // A ponteira: a gota de ouro que faz o contrapeso, com a ponta para baixo.
  const drop = (q: number): number => { const u = clamp((FOOT - q) / 28); return u < 0.22 ? 5 + 2.8 * Math.sin((u / 0.22) * Math.PI * 0.5) : 7.8 * (1 - ((u - 0.22) / 0.78) ** 1.25) + 0.3; };
  const fall = Array.from({ length: 40 }, (_, k) => FOOT - (k / 39) * 28);
  const butt = shop.carve(`${path([...fall.map((q) => at(q, drop(q))), ...[...fall].reverse().map((q) => at(q, -drop(q)))])}Z`, { ...GILT, form: (x, y) => { const { q, s: side } = local(x, y); const w = drop(q); return w * 0.9 * Math.sqrt(Math.max(0.03, 1 - (side / (w * 1.04)) ** 2)); }, bevel: 0.5, lip: 0.4, z: 20, step: 0.8, tones: 7, drop: 0, edge: 0.5, glow: warm(1.6) });
  // A bainha: o pano dá a volta na haste e é costurado nele mesmo; dois galões fecham as pontas.
  const sleeve = shop.strap(pole(-68, -41, 40), 6.7, { tint: (x, y) => flame(blend([0.95, 0.94, 1], [0.7, 0.66, 0.86], mottle(x / 3, y / 9) + 0.2), x, y, 6.7), matte: 0.9, own: 0.2, form: (x, y) => rod(pole(-68, -41, 40), () => 7)(x, y) + 0.5 * Math.sin(local(x, y).q * 1.5 + 0.5 * local(x, y).s), z: 16, step: 0.9, tones: 6, drop: 0.5, fall: [0.8, 1.2], blur: 'b1', bevel: 0.5, edge: 0.5 }) + ring(-68, 7.3, 1.5) + ring(-41, 7.6, 1.5);
  const seamed = el(line(-65, -44, () => 5), 'fill="none" stroke="#b8862e" stroke-opacity=".9" stroke-width=".8" stroke-dasharray="2.4 1.5"');
  const fittings = ring(-153, 6.7, 2) + ring(-157, 6, 1.4) + ring(-105, 6.7, 2) + ring(-101, 6, 1.4) + butt + ring(FOOT + 1, 6.6, 2) + ring(-29, 7.6, 1.5) + ring(-14, 10.6, 2);

  // ---- a flâmula: seda branca com duas línguas, presa logo abaixo do sol
  const FLY = spine([at(-54), [158, 211], [194, 214], [230, 210], [268, 194]], 160);
  const phase = (u: number): number => 0.9 + u * 17.5 - 3 * u * u;
  /** A altura da onda: nasce apertada no laço e cresce para a ponta. */
  const wave = (u: number): number => 9 * (Math.sin(phase(u)) + 0.26 * Math.sin(2 * phase(u) + 0.8)) * clamp(0.3 + u * 2.4);
  /** A prega corre na diagonal: na beira de baixo ela chega depois. As beiras e o bordado leem a mesma conta. */
  const LEAN = 0.0042;
  const swing = (u: number, side = 0): number => 0.62 * wave(u + side * LEAN);
  const hem = (s: 1 | -1, u: number): number => s * (25 - 4 * u) * (0.42 + 0.58 * clamp(u * 4.6) ** 0.7) + swing(u, s * 22);
  const upper = FLY.map((k) => off(k, hem(-1, k.u)));
  const lower = FLY.map((k) => off(k, hem(1, k.u)));
  // As duas línguas: o corte em bico entra até quatro quintos do pano.
  const notch = off(FLY[120]!, swing(FLY[120]!.u));
  const cloth = `${path([...upper, ...[0.2, 0.4, 0.6, 0.8, 1].map((t): Pt => { const e = upper.at(-1)!; return [e[0] + (notch[0] - e[0]) * t, e[1] + (notch[1] - e[1]) * t + 3 * Math.sin(Math.PI * t)]; }), ...[0.2, 0.4, 0.6, 0.8].map((t): Pt => { const e = lower.at(-1)!; return [notch[0] + (e[0] - notch[0]) * t, notch[1] + (e[1] - notch[1]) * t - 3 * Math.sin(Math.PI * t)]; }), ...[...lower].reverse()])}Z`;
  const along = track(FLY);
  const xs = [...upper, ...lower].map((q) => q[0]);
  const ys = [...upper, ...lower].map((q) => q[1]);
  const silk = drape({
    id: `${P}-seda`, d: cloth, box: [Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2], seed: 5, step: 1.25, haze: `${P}-talha`,
    // As pregas nascem no laço e abrem para as pontas.
    height: (x, y) => { const { u, side } = along(x, y); return wave(u + side * LEAN) * 1.5 + 2.2 * Math.sin((6.4 * side) / (9 + 60 * u) + 0.8) * (1 - clamp(u * 2.7)) + 0.8 * Math.sin(u * 46 + side * 0.14); },
    lamps: [{ dir: [-0.78, -0.34, 0.46], color: [1.26, 1.26, 1.32] }, { dir: [0.74, 0.56, 0.26], color: [0.95, 0.42, 0.22] }], ambient: [0.36, 0.25, 0.44],
    // Seda branca, com o bordado em anil: é o que solta a flâmula do céu, também em cinza.
    tint: (x, y) => { const { u } = along(x, y); return blend([0.94, 0.95, 1], [1, 0.9, 0.84], u); },
    // O sol atravessa a seda, mais forte embaixo e perto da haste.
    through: (x, y) => { const e = 0.3 * Math.exp(-Math.hypot(x - SUN[0], y - SUN[1]) / 80) * clamp(0.6 + (y - 190) / 60); const low = 0.5 * clamp((along(x, y).side - swing(along(x, y).u) - 10) / 14) ** 2 * Math.exp(-Math.hypot(x - SUN[0], y - SUN[1]) / 170); return [e * 1.6 + low * 1.5, e * 0.5 + low * 0.6, e * 0.5 + low * 0.1]; },
  });
  const trim = (pts: readonly Pt[], w: number): string => shop.strap(spine(pts.filter((_, i) => i % 4 === 0 || i === pts.length - 1), 150), w, { ...GILT, z: 10, step: 0.8, tones: 8, drop: 0.6, fall: [0.3, 1], bevel: 0.5, edge: 0.4 });
  const braid = trim(upper, 1.05) + trim(lower, 1.05) + trim([upper.at(-1)!, [(upper.at(-1)![0] + notch[0]) / 2, (upper.at(-1)![1] + notch[1]) / 2 + 3], notch], 0.95) + trim([lower.at(-1)!, [(lower.at(-1)![0] + notch[0]) / 2, (lower.at(-1)![1] + notch[1]) / 2 - 3], notch], 0.95);
  // O sol bordado, que acompanha as pregas.
  const sewn = (at0: number, side: number): Pt => { const u = at0 + 0.004 * Math.cos(phase(at0 + side * LEAN)); const t = clamp(u) * 159; const i = Math.min(158, Math.floor(t)); const [a, b] = [FLY[i]!, FLY[i + 1]!].map((k) => off(k, side + swing(u, side * 0.6))) as [Pt, Pt]; return [a[0] + (b[0] - a[0]) * (t - i), a[1] + (b[1] - a[1]) * (t - i)]; };
  const HUB = 0.425;
  const crest = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; const [r0, r1, w] = [7.4, i % 2 ? 11.4 : 14, 0.2]; const p = (t: number, q: number): string => sewn(HUB + (Math.cos(t) * q) / 150, Math.sin(t) * q).map(f).join(' '); return `M${p(a - w, r0)}L${p(a, r1)}L${p(a + w, r0)}Z`; }).join('') + `${path(Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return sewn(HUB + (Math.cos(a) * 5.8) / 150, Math.sin(a) * 5.8); }))}Z`;
  const seam = ([1, -1] as const).map((k) => path(FLY.filter((_, i) => i > 6 && i < 132).map((q) => off(q, hem(k, q.u) - k * 4.6)))).join('');
  const sprig = [[0.2, 0, 3], [0.6, 0, 3], [0.7, -7, 2.4], [0.7, 8, 2.4], [0.3, -13, 2.2], [0.3, 13, 2.2], [0.5, -13, 2.2], [0.5, 13, 2.2]].map(([u, side, q]) => { const [x, y] = sewn(u!, side!); return star8(x, y, q!, q! * 0.34, 4); }).join('');
  const valley = Array.from({ length: 34 }, (_, i) => { const u = HUB - 0.11 + (i / 33) * 0.22; const dip = clamp(-wave(u) / 9 + 0.1); return dip < 0.04 ? '' : `<path d="${path([sewn(u, -16), sewn(u, 16)])}" stroke-opacity="${f(dip * 0.62)}"/>`; }).join('');
  const stitched = el(seam, 'fill="none" stroke="#b8862e" stroke-opacity=".9" stroke-width=".8" stroke-dasharray="3 1.6"') + el(sprig, 'fill="#3a3f9e"') + el(crest, 'fill="#ffffff" fill-opacity=".7" transform="translate(.5 .7)"') + el(crest, 'fill="#2c3192"') + el(crest, 'fill="none" stroke="#e8b45a" stroke-width=".7"') + `<clipPath id="${P}-bordado"><path d="${crest}"/></clipPath><g clip-path="url(#${P}-bordado)"><g fill="none" stroke="#0c0e40" stroke-width="1.5">${valley}</g></g>`;
  const backlit = el(cloth, `fill="#ffb060" fill-opacity=".7" transform="translate(-1.4 1.8)" filter="url(#${P}-b3)"`);
  // O laço: três voltas de cordão e duas pontas com borla.
  const cords = [-50, -54, -58].map((q) => ring(q, 7.9, 1.8)).join('');
  const tail = (pts: readonly Pt[]): string => { const ks = spine(pts, 30); const e = ks[29]!; const tassel = spine([e.p, [e.p[0] + e.t[0] * 7, e.p[1] + e.t[1] * 7 + 1], [e.p[0] + e.t[0] * 14, e.p[1] + e.t[1] * 14 + 2]], 14); return shop.strap(ks, 1.2, { ...GILT, z: 18, step: 0.8, tones: 8, drop: 0.3, fall: [0.4, 1], bevel: 0.4, edge: 0.4, glow: warm(1) }) + shop.strap(tassel, (u) => 1.8 + 2 * u, { ...GILT, matte: 0.6, form: (x, y) => 1.4 * Math.sin((x * 0.9 - y * 0.2) * 3), z: 18, step: 0.8, tones: 8, drop: 0.3, fall: [0.4, 1], glow: warm(1.2) }) + shop.carve(round(e.p[0], e.p[1], 2.5, 2.3), { ...GILT, form: dome(e.p, [2.6, 2.4], 2.4), bevel: 0.2, z: 22, step: 0.75, drop: 0.8, fall: [0.4, 1] }); };
  const [k1, k2] = [at(-55, 6), at(-59, 5)];
  const tails = tail([k1, [k1[0] + 9, k1[1] + 13], [k1[0] + 11, k1[1] + 28], [k1[0] + 22, k1[1] + 41]]) + tail([k2, [k2[0] + 3, k2[1] + 18], [k2[0] + 3, k2[1] + 36], [k2[0] + 12, k2[1] + 51]]);

  // ---- o sol por nascer, os raios dele e as nuvens
  const shafts = Array.from({ length: 17 }, (_, i) => { const a = ((-168 + i * 9.8) * Math.PI) / 180; const [w, l] = [i % 2 ? 0.018 : 0.03, i % 3 ? 210 : 270]; const p = (t: number, q: number): string => `${f(SUN[0] + Math.cos(a + t) * q)} ${f(SUN[1] + Math.sin(a + t) * q)}`; return `M${p(-w, 38)}L${p(-w, l)}L${p(w, l)}L${p(w, 38)}Z`; }).join('');
  const orb = `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="52" fill="#ffd890" fill-opacity=".6" filter="url(#${P}-b12)"/><circle cx="${SUN[0]}" cy="${SUN[1]}" r="33" fill="url(#${P}-sol)"/>`;
  const sun = (z: number, k: number): { at: Vec; color: Vec; reach: number } => ({ at: [SUN[0], SUN[1] - 6, z], color: [4 * k, 1.9 * k, 0.86 * k], reach: 76 });
  const rim = (k: number): { color: Vec; deep: number; at: Pt; reach: number } => ({ color: [1.7 * k, 0.82 * k, 0.42 * k], deep: 3, at: SUN, reach: 74 });
  const soft = { curl: 0.8, warp: 3.2 };
  const far = sea(P, { ...soft, seed: 61, line: (x) => 330 + 5 * Math.sin(x / 29 + 1) - 16 * Math.exp(-(((x - 250) / 60) ** 2)) - 8 * Math.exp(-(((x - 14) / 30) ** 2)), size: [7, 22], suns: [sun(-12, 1), { dir: [-0.2, -0.8, 0.5], color: [0.13, 0.06, 0.24] }], ambient: [0.055, 0.024, 0.11], tint: [0.8, 0.46, 0.5], through: rim(0.7), hush: 0.96, dusk: 0.6 });
  const mid = sea(P, { ...soft, seed: 62, line: (x) => 354 + 6 * Math.sin(x / 24) - 8 * Math.exp(-(((x - 190) / 40) ** 2)), size: [9, 26], suns: [sun(-10, 0.56), { dir: [-0.2, -0.8, 0.5], color: [0.08, 0.04, 0.16] }], ambient: [0.04, 0.018, 0.085], tint: [0.66, 0.36, 0.5], through: rim(0.28), hush: 0.96, dusk: 0.6 });
  const near = sea(P, { ...soft, seed: 63, line: (x) => 386 + 6 * Math.sin(x / 28 + 2) - 8 * Math.exp(-(((x - 60) / 40) ** 2)), size: [11, 30], suns: [sun(-22, 0.3), { dir: [-0.2, -0.86, 0.4], color: [0.04, 0.022, 0.09] }], ambient: [0.022, 0.012, 0.055], tint: [0.5, 0.28, 0.5], through: rim(0.08), hush: 0.96, dusk: 0.6 });

  const defs = `
${blurs(P)}${sky.defs}${mist(P)}${opal.defs}${silk.defs}
<radialGradient id="${P}-sol"><stop offset="0" stop-color="#fffef4"/><stop offset=".6" stop-color="#fff0b4"/><stop offset="1" stop-color="#ffcf74"/></radialGradient>
<radialGradient id="${P}-feixe" gradientUnits="userSpaceOnUse" cx="${SUN[0]}" cy="${SUN[1]}" r="250"><stop offset="0" stop-color="#fff0c0" stop-opacity=".7"/><stop offset=".4" stop-color="#ffb070" stop-opacity=".26"/><stop offset="1" stop-color="#ff7080" stop-opacity="0"/></radialGradient>
${shop.defs()}`;
  const fundo = group(`${P}-fundo-longe`, sky.body + el(shafts, `fill="url(#${P}-feixe)" filter="url(#${P}-b3)"`) + orb) + group(`${P}-fundo-meio`, far + mid + near);
  const tip = at(LONG - 2);
  const figura =
    group(`${P}-artefato-sombra`, el(leaf, `fill="#c8d0ff" fill-opacity=".4" filter="url(#${P}-b12)"`) + backlit) +
    group(`${P}-artefato-corpo`, shaft + spiral + grip + wound + silk.body + stitched + braid + sleeve + seamed + socket + fittings + cords + tails) +
    group(`${P}-artefato-detalhe`, burst + blade + chased + disc + beads + seat + opal.body);
  const efeitos =
    `<circle cx="${f(tip[0])}" cy="${f(tip[1])}" r="9" fill="#fff" fill-opacity=".6" filter="url(#${P}-b3)"/>` + el(star8(tip[0], tip[1], 17, 1.1, 4), 'fill="#fff" fill-opacity=".95"') +
    `<g fill="#ffe8b8">${motes(931, 16, 200, 292, 60, 22, 0.3, 1)}</g>${sky.dust}`;
  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const lancaAmanhecer: CardSpec = {
  deck: 'celeste',
  file: 'j-lanca',
  key: 'J',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A Lança do Amanhecer: a folha de aço polido que sobe de um sol de ouro, a haste branca com um fio embutido e uma flâmula de seda branca.',
  draw,
};
