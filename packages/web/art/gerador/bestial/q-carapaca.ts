/**
 * Raça Bestial, a relíquia do Q: o Escudo de Carapaça (faixa 3). Um escudo de brasão feito do casco claro de um bicho enorme, num aro de couro
 * costurado e cravado de bronze; no meio, a pata da fera em cinco âmbares fundos. Está encostado no pé de uma árvore, com a ponteira de bronze
 * na terra.
 *
 * As placas são as do casco de verdade: uma fila pela espinha e as costelas dos dois lados. Cada uma é uma peça entalhada; os anéis de
 * crescimento são linha, para saírem nítidos. A forma sai de uma beira só (`rim`): o aro, a costura e o corte das placas medem a distância até ela.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { el, move, place, ribbon, round, spine } from '../egito/comum.ts';
import { dome, type Height, type Scene } from '../armadura.ts';
import { fbm, grain } from '../natureza.ts';
import { feather } from '../pena.ts';
import { bench, contour } from '../talha.ts';
import { blades, blend, bole, BONE_LIGHT, BRONZE, glade, NIGHT, rocky } from './comum.ts';

const P = 'bq';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** O meio do escudo, a inclinação dele e a grossura do aro. */
const [CX, CY, TILT, BAND] = [143, 216, -5, 13];
const turned = ([x, y]: Pt): Pt => { const a = (TILT * Math.PI) / 180; return [CX + x * Math.cos(a) - y * Math.sin(a), CY + x * Math.sin(a) + y * Math.cos(a)]; };
/** A beira, em volta, a partir do meio do alto. */
const HALF: readonly Pt[] = [[0, -87], [30, -84.4], [58, -81.6], [74, -80.6], [81.6, -76], [84, -67], [84.4, -42], [81.6, -8], [74, 25], [59, 57], [39, 84], [18, 104.5], [5, 117], [0, 121]];
const { rim: RIM, depth, on, ring } = contour(spine(HALF, 200).map((k) => k.p), turned);
const path = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
const SHELL_LIGHT: Scene = { ...BONE_LIGHT, windows: [{ dir: [-0.6, -0.56, 0.6], wide: 0.72, color: [1.75, 1.7, 1.55] }, ...(BONE_LIGHT.windows ?? []).slice(1)] };

/** O capim desta carta, mais apagado: quem brilha é o escudo. */
const DUSK = ['#101a0c', '#3e5026'] as const;

function draw() {
  const r = rng(6601);
  const jig = (k: number): number => between(r, -k, k);
  const scene = glade(P, { moon: [146, 176], reach: 200, bright: 0.95, ember: { at: [146, 300], reach: 130, o: 0.24 }, zones: 'vmc', seed: 23, mist: 268 });
  const shop = bench(P, { scene: NIGHT });
  const mottle = fbm(27, 4);
  const blotch = fbm(28, 3);

  // ---- o casco: a fila da espinha e as costelas dos dois lados
  const sites: Pt[] = ([[0, 0], [0, -62], [0, 54], [0, 98], [-54, -56], [54, -56], [-60, -4], [60, -4], [-46, 46], [46, 46]] as const).map(([x, y]) => turned([x + jig(1.6), y + jig(1.6)]));
  /** A placa: o quadrado cortado pela mediatriz com cada vizinha. */
  const cells = sites.map((s, i) => {
    let poly: Pt[] = [[-20, 60], [320, 60], [320, 360], [-20, 360]];
    sites.forEach((q, j) => {
      if (j === i) return;
      const [nx, ny] = [q[0] - s[0], q[1] - s[1]];
      const c = (q[0] ** 2 + q[1] ** 2 - s[0] ** 2 - s[1] ** 2) / 2;
      const side = (p: Pt): number => p[0] * nx + p[1] * ny - c;
      poly = poly.flatMap((p, k): Pt[] => {
        const n = poly[(k + 1) % poly.length]!;
        const [d0, d1] = [side(p), side(n)];
        const cut: Pt = [p[0] + ((n[0] - p[0]) * d0) / (d0 - d1), p[1] + ((n[1] - p[1]) * d0) / (d0 - d1)];
        return [...(d0 <= 0 ? [p] : []), ...(d0 < 0 !== d1 < 0 ? [cut] : [])];
      });
    });
    // O que passa da beira volta para baixo do aro.
    const dense = poly.flatMap((p, k): Pt[] => { const n = poly[(k + 1) % poly.length]!; return Array.from({ length: 24 }, (_, t): Pt => [p[0] + ((n[0] - p[0]) * t) / 24, p[1] + ((n[1] - p[1]) * t) / 24]); });
    return dense.map(([x, y]): Pt => { const d = depth(x, y); return d.in > 7 ? [x, y] : [d.k.p[0] + d.k.n[0] * 7, d.k.p[1] + d.k.n[1] * 7]; });
  });
  /** O bico de cada placa. */
  const beak = sites;
  /** A mesma placa, encolhida para o bico, com os cantos arredondados (a média dos vizinhos). */
  const scute = (i: number, k: number, soft = 3): string => {
    const [bx, by] = beak[i]!;
    const pts = cells[i]!;
    const n = pts.length;
    return `${path(pts.map((_, j): Pt => { let [x, y] = [0, 0]; for (let q = -soft; q <= soft; q++) { const p = pts[(j + q + n) % n]!; x += p[0]; y += p[1]; } const w = soft * 2 + 1; return [bx + (x / w - bx) * k, by + (y / w - by) * k]; }))}Z`;
  };
  const bowl: Height = (x, y) => { const [u, v] = [(x - CX) / 100, (y - CY) / 126]; return 60 * Math.sqrt(Math.max(0.05, 1 - 0.8 * (u * u + v * v))); };
  /** O calor da pata que chega às placas. */
  const warmth = (x: number, y: number): number => ([[0, 20, 40], [-37, -12, 24], [-14, -36, 25], [14, -36, 25], [37, -12, 24]] as const).reduce((m, [a, b, w]) => { const q = turned([a, b]); return Math.max(m, Math.exp(-(((x - q[0]) ** 2 + (y - q[1]) ** 2) / w ** 2))); }, 0);
  const plates = cells.map((_, i) => shop.carve(scute(i, 0.965), {
    form: (x, y) => bowl(x, y) + 6 * Math.exp(-(Math.hypot(x - beak[i]![0], y - beak[i]![1]) ** 2) / 420),
    grit: (x, y) => mottle(x / 4, y / 4) * 0.2,
    // O casco polido: mel que a luz atravessa; a beira de cada placa é escura e os raios finos abrem do bico para ela.
    tint: (x, y) => {
      const [dx, dy] = [x - beak[i]![0], y - beak[i]![1]];
      const a = Math.atan2(dy, dx);
      const d = Math.hypot(dx, dy) / 27;
      const ray = clamp(blotch(Math.cos(a) * 7 + i * 3, Math.sin(a) * 7) * 1.6 + 0.2) * clamp((d - 0.25) / 0.5);
      return blend(blend([1, 0.9, 0.68], [0.9, 0.74, 0.47], mottle(x / 9, y / 9) * 0.9 + 0.3), [0.46, 0.24, 0.08], clamp(ray * 0.24 + clamp((d - 0.8) / 0.9) * 0.5));
    },
    matte: 0.66, own: 0.62, bevel: 3.4, lip: 1.3, z: 4, step: 1.25, tones: 8, drop: 0.95, fall: [0.8, 1.8], edge: 0.7, scene: SHELL_LIGHT,
    glow: (x, y) => { const e = 0.1 * warmth(x, y) ** 1.4; return [e * 1.3, e * 0.6, e * 0.14]; },
    // O aro joga sombra na beira; a direita e o pé caem na penumbra.
    open: (x, y) => 1.24 - 0.62 * clamp((20 - depth(x, y).in) / 8) - 0.34 * clamp((x - CX) / 150 + (y - CY) / 190 + 0.02),
  })).join('');
  let rings = '';
  cells.forEach((_, i) => { if (i) for (const k of [0.5, 0.72]) rings += scute(i, k + jig(0.02), 5); });
  const shell =
    el(ring(6), 'fill="#080402"') + plates +
    el(rings, 'fill="none" stroke="#fff8e4" stroke-opacity=".6" stroke-width=".7" transform="translate(.4 .8)"') + el(rings, 'fill="none" stroke="#7a4a20" stroke-opacity=".5" stroke-width=".7"');

  // ---- o aro de couro, em gomos, e a espessura à direita
  const side = shop.carve(ring(0), { form: bowl, tint: [0.16, 0.085, 0.04], matte: 0.8, open: () => 0.5, step: 2.2, drop: 0.95, fall: [5, 8], blur: 'b3' });
  const across = (x: number, y: number): number => (depth(x, y).in - BAND / 2) / (BAND / 2);
  const hide = shop.carve(ring(0) + ring(BAND, true), {
    form: (x, y) => 8.4 * Math.sqrt(Math.max(0.02, 1 - across(x, y) ** 2 * 0.96)), grit: (x, y) => mottle(x / 3, y / 3) * 1.1 + mottle(x / 1.6, y / 1.6) * 0.5,
    tint: (x, y) => blend([0.16, 0.066, 0.03], [0.34, 0.15, 0.065], mottle(x / 8, y / 8) * 0.9 + 0.4),
    matte: 0.5, own: 0.3, bevel: 1.4, lip: 0.6, z: 12, step: 1.1, tones: 5, drop: 0.95, fall: [1.4, 3], blur: 'b2',
  });
  // A costura das duas beiras, em tendão claro.
  const loop = (q: number): string => `${path(RIM.map((k): Pt => [k.p[0] + k.n[0] * q, k.p[1] + k.n[1] * q]).filter(([x, y]) => depth(x, y).in > q - 0.3))}Z`;
  const seams = loop(BAND - 2.6);
  const stitches = el(seams, 'fill="none" stroke="#0a0402" stroke-opacity=".8" stroke-width="1.7" stroke-dasharray="4 2.6" stroke-linecap="round" transform="translate(.3 .7)"') + el(seams, 'fill="none" stroke="#c09a62" stroke-width=".9" stroke-dasharray="3.6 3" stroke-linecap="round"');
  /** Os cravos: um em cada canto, maior, e os outros a passos iguais. */
  const CORNERS = [0.143, 0.857];
  const STUDS = [0, 0.07, 0.216, 0.289, 0.362, 0.435, 0.565, 0.638, 0.711, 0.784, 0.93];
  const stud = (t: number, q: number): string => { const c = on(t, BAND / 2 - 1); return shop.carve(round(c[0], c[1], q, q), { ...BRONZE, form: dome(c, [q * 1.05, q * 1.05], q), bevel: 0.3, z: 20, step: 0.75, tones: 6, drop: 0.95, fall: [0.6, 1.6] }); };
  const pegs = STUDS.map((t) => stud(t, 3.2)).join('') + CORNERS.map((t) => stud(t, 5.2)).join('');

  // ---- a ponteira de bronze, que fecha o aro embaixo e entra na terra
  const [hipL, hipR] = [on(0.549, BAND + 1.6), on(0.451, BAND + 1.6)];
  const heel = turned([0, 97]);
  const shoe = [...Array.from({ length: 33 }, (_, i) => on(0.451 + (0.098 * i) / 32, -1.8)), ...Array.from({ length: 17 }, (_, i): Pt => { const t = i / 16; const m = (j: 0 | 1): number => hipL[j] * (1 - t) ** 2 + 2 * heel[j] * t * (1 - t) + hipR[j] * t * t; return [m(0), m(1)]; })];
  const cap = shop.carve(`${path(shoe)}Z`, { ...BRONZE, tones: 6, form: (x, y) => 9 * Math.sqrt(Math.max(0.02, 1 - across(x, y) ** 2 * 0.94)), bevel: 1.6, lip: 0.8, z: 22, step: 0.95, drop: 0.95, fall: [0.8, -1.4], blur: 'b1' });
  const rivets = [0.464, 0.536].map((c) => { const q = on(c, 8); return shop.carve(round(q[0], q[1], 2.6, 2.6), { ...BRONZE, form: dome(q, [2.7, 2.7], 2.6), bevel: 0.2, z: 26, step: 0.75, drop: 0.8, fall: [0.4, 1] }); }).join('');

  // ---- a pata da fera: a almofada e os quatro dedos, cinco âmbares acesos em caixas de bronze
  const pad = (k: number): string => { const q = (x: number, y: number): string => { const [a, b] = turned([x * k, 18 + (y - 12) * k]); return `${f(a)} ${f(b)}`; }; return `M${q(0, -12)}C${q(13, -12)} ${q(20, 2)} ${q(28, 13)}C${q(35, 23)} ${q(30, 36)} ${q(18, 35)}C${q(11, 34.4)} ${q(7, 31)} ${q(0, 31)}C${q(-7, 31)} ${q(-11, 34.4)} ${q(-18, 35)}C${q(-30, 36)} ${q(-35, 23)} ${q(-28, 13)}C${q(-20, 2)} ${q(-13, -12)} ${q(0, -12)}Z`; };
  const TOES = [[-37, -12, -26, 8.6, 12.6], [-14, -36, -8, 9.4, 14.4], [14, -36, 8, 9.4, 14.4], [37, -12, 26, 8.6, 12.6]] as const;
  const toe = ([x, y, deg, rx, ry]: (typeof TOES)[number], k: number, plus: number): string => { const [cx, cy] = turned([x, y]); return move(round(0, 0, rx * k + plus, ry * k + plus), place(cx, cy, deg + TILT)); };
  const HEART = turned([0, 20]);
  const cradle = (d: string, c: Pt, w: number): string => shop.carve(d, { ...BRONZE, tint: [0.2, 0.1, 0.045], form: dome(c, [w * 1.3, w * 1.3], w * 0.5), bevel: 2.4, lip: 1, z: 22, step: 0.95, tones: 8, drop: 1, fall: [1, 2.6], blur: 'b2', edge: 0.7 });
  const toeAt = TOES.map(([x, y]) => turned([x, y]));
  const bronze = cradle(pad(1.17), HEART, 34) + TOES.map((t, i) => cradle(toe(t, 1, 3.6), toeAt[i]!, 16)).join('');
  const veil = rng(77);
  const gem = (id: string, d: string, c: Pt, w: number): string => {
    const bubbles = Array.from({ length: Math.round(w * 0.5) }, () => `<circle cx="${f(c[0] + between(veil, -0.8, 0.8) * w)}" cy="${f(c[1] + between(veil, -0.6, 0.6) * w)}" r="${f(between(veil, 0.35, 1))}"/>`).join('');
    const smoke = [-0.5, 0.1, 0.6].map((q) => `M${f(c[0] + w * (q - 0.3))} ${f(c[1] - w)}C${f(c[0] + w * q)} ${f(c[1] - w * 0.3)} ${f(c[0] + w * (q - 0.3))} ${f(c[1] + w * 0.3)} ${f(c[0] + w * (q + 0.1))} ${f(c[1] + w)}`).join('');
    return (
      `<clipPath id="${P}-${id}-c"><path d="${d}"/></clipPath>` + el(d, `fill="url(#${P}-${id})"`) +
      `<g clip-path="url(#${P}-${id}-c)">${el(smoke, `fill="none" stroke="#8a3a06" stroke-opacity=".4" stroke-width="${f(w * 0.12)}" filter="url(#${P}-b1)"`)}<g fill="#fff0b8" fill-opacity=".7">${bubbles}</g>` +
      // A sombra da caixa na beira de cima e a luz que se junta embaixo.
      el(d, `fill="none" stroke="#6a2404" stroke-opacity=".75" stroke-width="${f(w * 0.2)}" filter="url(#${P}-b1)" transform="translate(.6 1.2)"`) + '</g>' + el(d, 'fill="none" stroke="#2a0c02" stroke-opacity=".8" stroke-width=".9"')
    );
  };
  const sheen = (x: number, y: number, w: number, h: number, deg: number): string => el(move(`M${f(-w)} ${f(h * 0.6)}C${f(-w * 0.8)} ${f(-h * 0.6)} ${f(-w * 0.1)} ${f(-h)} ${f(w * 0.7)} ${f(-h * 0.7)}C${f(w * 0.1)} ${f(-h * 0.3)} ${f(-w * 0.5)} ${f(h * 0.1)} ${f(-w)} ${f(h * 0.6)}Z`, place(x, y, deg + TILT)), `fill="#fffbe6" fill-opacity=".85" filter="url(#${P}-b05)"`);
  const paw =
    `<g fill="#5a1a06" fill-opacity=".5" filter="url(#${P}-b3)">${el(pad(1.25) + TOES.map((t) => toe(t, 1.1, 3)).join(''), '')}</g>` + bronze +
    gem('palma', pad(0.98), HEART, 26) + TOES.map((t, i) => gem(`dedo${i}`, toe(t, 1, 0), toeAt[i]!, t[3])).join('') +
    sheen(HEART[0] - 8, HEART[1] - 14, 9, 7, -34) + TOES.map((t, i) => sheen(toeAt[i]![0] - 2.4, toeAt[i]![1] - 6.4, 4, 4, t[2] - 14)).join('');
  const hotStops = '<stop offset="0" stop-color="#ff9a3a"/><stop offset=".2" stop-color="#e0480e"/><stop offset=".52" stop-color="#8e1a06"/><stop offset="1" stop-color="#360703"/>';
  const pawDefs = `<radialGradient id="${P}-palma" gradientUnits="userSpaceOnUse" cx="${f(HEART[0] + 2)}" cy="${f(HEART[1] + 10)}" r="37">${hotStops}</radialGradient>` + toeAt.map((c, i) => `<radialGradient id="${P}-dedo${i}" gradientUnits="userSpaceOnUse" cx="${f(c[0] + 1)}" cy="${f(c[1] + 6)}" r="18">${hotStops}</radialGradient>`).join('');

  // ---- as penas presas no aro, do lado esquerdo: pendem no ar, longe do chão
  const tie = on(0.75, 2);
  const plume = (tip: Pt, seed: number, w: number): string => feather([tie[0], tie[1] + 9], tip, { seed, w, fill: `url(#${P}-pena)`, filter: `${P}-lamina`, bend: 3, sharp: 0.5, narrow: 0.6, shaft: '#e8d2a4', edge: '#c8a878', bar: '#140c06', bars: 4, end: '#f0e4cc', splits: 2, barb: { color: '#0a0604', opacity: 0.35, gap: 2 } });
  const bead = (y: number, w: number, h: number, red: boolean): string => shop.carve(round(tie[0], y, w, h), { ...(red ? { tint: [0.4, 0.05, 0.035] as const, matte: 0.4 } : BRONZE), form: dome([tie[0], y], [w * 1.06, h * 1.06], w * 0.84), bevel: 0.3, z: 24, step: 0.8 });
  const feathers =
    el(ribbon(spine([[tie[0] + 6, tie[1] + 22], [tie[0] + 4, tie[1] + 44], [tie[0] + 6, tie[1] + 66]], 12), (u) => 5 + 13 * Math.sin(Math.PI * clamp(u * 0.8 + 0.1))), `fill="#010302" fill-opacity=".95" filter="url(#${P}-b3)" transform="translate(5 4)"`) +
    plume([tie[0] - 21, tie[1] + 50], 5, 6.4) + plume([tie[0] + 13, tie[1] + 54], 7, 6.4) + plume([tie[0] - 3, tie[1] + 62], 6, 7) +
    shop.strap(spine([[tie[0] + 2, tie[1] - 4], [tie[0] + 0.6, tie[1] + 3], [tie[0], tie[1] + 9]], 16), 1.5, { tint: [0.36, 0.17, 0.07], matte: 0.5, z: 20, step: 0.9 }) + bead(tie[1] + 9.6, 3.6, 3, true) + bead(tie[1] + 14.6, 3, 2.5, false);

  // ---- a árvore: o tronco grosso e as raízes, com a casca em fibras que descem por elas
  const shade: Height = (x, y) => clamp((y - 24) / 110, 0.1, 1) * (1 - 0.72 * clamp((x - 184) / 40) * clamp((y - 284) / 24)) * (1 - 0.6 * clamp(1.2 - Math.hypot((x - CX - 10) / 88, (y - CY - 8) / 104)));
  const root = (pts: readonly Pt[], w0: number, w1: number, seed: number, dim: number): string => bole(shop, { line: pts, w0, w1, seed, dim, shade });
  // O tronco fica na penumbra: quem brilha é o escudo.
  const trunk =
    root([[232, -30], [216, 90], [222, 196], [252, 280], [306, 322]], 26, 13, 3, 0.14) + root([[106, -30], [118, 90], [104, 196], [64, 280], [-8, 318]], 25, 14, 5, 0.24) +
    root([[168, -30], [165, 100], [168, 210], [204, 296], [250, 338]], 40, 10, 7, 0.16) + root([[150, 200], [128, 268], [88, 312], [24, 338]], 17, 9, 9, 0.42);

  // ---- o chão: terra escura com musgo, folhas caídas e o capim por cima da beira do escudo, que assim pesa
  const soil = Array.from({ length: 78 }, (_, i): Pt => [i * 4 - 4, 297 + 5 * Math.sin(i * 0.17 + 1) + mottle(i / 5, 3) * 9 + 9 * clamp((i * 4 - 210) / 60)]);
  const patches = Array.from({ length: 46 }, () => `<ellipse cx="${f(r() * 300)}" cy="${f(298 + r() ** 1.4 * 118)}" rx="${f(between(r, 7, 26))}" ry="${f(between(r, 2, 7))}" fill="${r() < 0.4 ? '#28351a' : '#2c2015'}" fill-opacity="${f(between(r, 0.3, 0.6))}"/>`).join('');
  const earth = rocky(P, 'chao', {
    d: `${path(soil)}L304 424L-4 424Z`, ridge: '', seed: 33, cracks: [],
    body: `<rect y="270" width="300" height="152" fill="url(#${P}-terra)"/><g filter="url(#${P}-b3)">${patches}</g><rect y="270" width="300" height="152" fill="url(#${P}-breu)"/>`,
  });
  const leaf = (x: number, y: number, deg: number, s: number, tone: string): string => {
    const m = place(x, y, deg, s);
    const d = move('M0 0C4 -6 12 -7 20 0C12 6 4 5 0 0Z', m);
    return el(d, `fill="#010302" fill-opacity=".7" transform="translate(1 2)" filter="url(#${P}-b1)"`) + el(d, `fill="${tone}" filter="url(#${P}-lamina)"`) + el(move('M-3 0.6C5 -0.6 13 -0.6 19 0M5 -0.4L9 -4M9 -0.4L13 -3.6M5 0L9 3.4M9 0L13 3', m), 'fill="none" stroke="#1a0c04" stroke-width=".6" stroke-opacity=".7"');
  };
  const litter = leaf(40, 366, -18, 1.2, '#8a5424') + leaf(86, 392, 24, 1.1, '#6a4420') + leaf(150, 372, -8, 1, '#7a3a1c') + leaf(24, 398, 40, 1, '#5a4424') + leaf(208, 340, 14, 0.8, '#4a3018') + leaf(112, 353, 160, 0.8, '#6a4a22');
  const reeds = blades(41, 40, (q) => [8 + q() * 92, 336 + q() * 16], { len: 32, w: 1.1, lean: 3, tones: DUSK }) + blades(43, 20, (q) => [236 + q() * 60, 350 + q() * 14], { len: 24, w: 1, lean: -4, tones: DUSK }) + blades(44, 40, (q) => [q() < 0.6 ? q() * 90 : 210 + q() * 90, 412 + q() * 8], { len: 26, w: 1.2, tones: DUSK });
  const edge = blades(45, 60, (q) => { const x = q() * 300; const s = soil[Math.round((x + 4) / 4)]!; return [x, s[1] + 4 + q() * 4]; }, { len: 12, w: 0.8, tones: DUSK });
  // A terra em que a ponta afunda: só o fim dela entra, e o bico do escudo se lê. O montinho some no degradê (`cova`) antes de acabar.
  const TIP = turned([0, 121]);
  const heap = [...Array.from({ length: 31 }, (_, i): Pt => { const q = (i - 15) / 15; return [TIP[0] + q * 40, TIP[1] - 1 - 1.8 * Math.exp(-(((Math.abs(q) - 0.4) / 0.2) ** 2)) + 4 * q * q + mottle(i / 2.4, 8) * 3]; }), [TIP[0] + 40, TIP[1] + 34], [TIP[0] - 40, TIP[1] + 34]] as Pt[];
  const hug =
    // A sombra da terra na ponteira: ela entra no chão, não encosta nele.
    el(path(heap.slice(4, 27)), `fill="none" stroke="#050302" stroke-width="4" stroke-opacity=".8" stroke-linecap="round" filter="url(#${P}-b1)" transform="translate(0 -.4)"`) +
    `<g mask="url(#${P}-cova)"><g filter="url(#${P}-chao-g)">${el(`${path(heap)}Z`, `fill="#33291a" filter="url(#${P}-b05)"`)}</g></g>` + blades(42, 64, (q) => { const k = (q() < 0.5 ? -1 : 1) * (0.3 + 0.7 * q()); return [TIP[0] + k * 40, TIP[1] - 1 + 4 * k * k + q() * 6]; }, { len: 13, w: 0.95, tones: DUSK });

  const defs = `
${blurs(P)}${scene.defs}${pawDefs}${earth.defs}
<linearGradient id="${P}-terra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e2a1c"/><stop offset=".5" stop-color="#1e1810"/><stop offset="1" stop-color="#100d09"/></linearGradient>
<radialGradient id="${P}-cova-g" gradientUnits="userSpaceOnUse" cx="${f(TIP[0])}" cy="${f(TIP[1] - 2)}" r="42" gradientTransform="translate(0 ${f(TIP[1] * 0.4)}) scale(1 .6)"><stop offset=".34" stop-color="#fff"/><stop offset=".68" stop-color="#6c6c6c"/><stop offset="1" stop-color="#000"/></radialGradient><mask id="${P}-cova" maskUnits="userSpaceOnUse" x="90" y="290" width="130" height="90"><rect x="90" y="290" width="130" height="90" fill="url(#${P}-cova-g)"/></mask>${grain(`${P}-casca`, 225, 63, { freq: '.16 .035', bump: 1.3, octaves: 4 })}
<linearGradient id="${P}-breu" x1="0" y1="0" x2="1" y2="0"><stop offset=".45" stop-color="#030504" stop-opacity=".1"/><stop offset=".66" stop-color="#030504" stop-opacity=".62"/><stop offset="1" stop-color="#030504" stop-opacity=".78"/></linearGradient>
<linearGradient id="${P}-pena" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5634"/><stop offset=".7" stop-color="#4a3220"/><stop offset="1" stop-color="#d8c4a0"/></linearGradient>
<filter id="${P}-lamina" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="h"/><feDiffuseLighting in="h" surfaceScale="3" diffuseConstant="1" lighting-color="#ffffff" result="d"><feDistantLight azimuth="225" elevation="46"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.4" k2=".15" k3="0" k4="0" result="c"/><feComposite in="c" in2="SourceAlpha" operator="in"/></filter>
${shop.defs()}`;
  const fundo = group(`${P}-fundo-longe`, scene.longe) + group(`${P}-fundo-meio`, scene.meio + `<g filter="url(#${P}-casca)">${trunk}</g>` + earth.body + edge + litter + reeds);
  const figura =
    group(`${P}-artefato-sombra`, el(ring(0), `fill="#010302" fill-opacity=".85" transform="translate(15 3)" filter="url(#${P}-b6)"`) + `<ellipse cx="${f(TIP[0] + 26)}" cy="${f(TIP[1] - 4)}" rx="58" ry="9" fill="#010302" fill-opacity=".9" filter="url(#${P}-b6)"/><g transform="translate(5.5 3)">${side}</g>`) +
    group(`${P}-artefato-corpo`, shell + hide + stitches + pegs + cap + rivets) +
    group(`${P}-artefato-detalhe`, hug + feathers + paw);
  const efeitos = `<g fill="#ffc46a" filter="url(#${P}-b05)">${motes(811, 22, 146, 250, 90, 70, 0.4, 1.1)}</g><g fill="#e8fff4">${motes(812, 18, 150, 190, 100, 80, 0.3, 0.7)}</g>${scene.dust}`;
  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const carapaca: CardSpec = {
  deck: 'bestial',
  file: 'q-carapaca',
  key: 'Q',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'O Escudo de Carapaça: um casco de placas claras num aro de couro cravado de bronze, com a pata da fera em cinco âmbares fundos no meio.',
  draw,
};
