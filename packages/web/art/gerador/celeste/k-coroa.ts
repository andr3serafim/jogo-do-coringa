/**
 * Raça Celestial, a relíquia do K: a Coroa da Aurora (faixa 3). Uma chapa de prata que sobe em pontas de estrela, com friso de ouro na beira, gotas
 * de gema e um aro de esmalte entre dois fios de pérola. Na frente, um crescente segura a pedra-da-lua. Ela pousa numa nuvem, na noite mais fria: por
 * trás sobem as cortinas da aurora, menta e rosa, que tingem as duas faces de cada ponta.
 */
import { blurs, f, group, motes, star8, type CardSpec, type Pt } from '../lib.ts';
import { el, round, spine } from '../egito/comum.ts';
import { dome, type Height, type Scene } from '../armadura.ts';
import { type Vec } from '../pelo.ts';
import { bench } from '../talha.ts';
import { blend, fbm, GOLD, mist, moonstone, PEARL, plumpStar, sea, SILVER, starForm, vault } from './comum.ts';

const P = 'ck';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const rad = (d: number): number => (d * Math.PI) / 180;

/** O aro: o meio, os dois raios da elipse e a meia altura da parede. */
const [CX, CY, RX, RY, HALF] = [148, 254, 80, 24, 12.5];
const on = (deg: number, up = 0, k = 1): Pt => [CX + RX * k * Math.sin(rad(deg)), CY + RY * k * Math.cos(rad(deg)) - up];
const arc = (from: number, to: number, up = 0, k = 1, n = 40): Pt[] => Array.from({ length: n }, (_, i) => on(from + ((to - from) * i) / (n - 1), up, k));
const path = (pts: readonly Pt[]): string => `${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')}`;
const GEM: Pt = [148, 268];

/** O que a prata reflete: a noite no alto, a menta da aurora de um lado e o rosa do outro. */
const DAWN: Scene = {
  sky: [0.09, 0.16, 0.34],
  ground: [0.07, 0.16, 0.24],
  horizon: 0.62,
  windows: [
    { dir: [-0.62, -0.4, 0.62], wide: 0.42, color: [1.7, 1.9, 1.96] },
    { dir: [0.86, 0.12, 0.4], wide: 0.66, color: [0.62, 0.22, 0.66] },
    { dir: [-0.1, 0.9, 0.3], wide: 0.66, color: [0.3, 0.9, 0.8] },
  ],
};

/** O ouro das peças pequenas: o céu escuro de um lado, o sol do outro. */
const GILT = {
  ...GOLD, matte: 0.2,
  scene: {
    sky: [0.24, 0.3, 0.4], ground: [0.3, 0.16, 0.08], horizon: 0.7,
    windows: [{ dir: [-0.5, -0.56, 0.62], wide: 0.56, color: [2.6, 2.5, 2.3] }, { dir: [0.8, 0.3, 0.4], wide: 0.6, color: [1.1, 0.7, 0.5] }],
  } as Scene,
};

function draw() {
  const sky = vault(P, {
    sky: [[0, '#02060f'], [0.3, '#061a30'], [0.56, '#0b3448'], [0.74, '#0e4a56'], [1, '#04141e']],
    glow: { at: [148, 240], reach: 170, stops: [[0, '#b8ffe8', 0.6], [0.3, '#4ad0b8', 0.36], [0.66, '#2a6a9a', 0.14], [1, '#0a2040', 0]], squash: 0.9 },
    zones: 'vmc', seed: 3, stars: 190, floor: 250, dark: '#020810',
  });
  // ---- a aurora: três cortinas dobradas, raio por raio, com a barra de baixo mais acesa
  const curtain = (seed: number, line: (u: number) => Pt, H: number, n: number, k: number, fill: string): string => {
    const wave = fbm(seed, 3);
    return Array.from({ length: n }, (_, i) => {
      const [a, b] = [line(i / n), line((i + 1.3) / n)];
      const tall = H * (0.9 + 0.6 * wave(i * 0.11, 17.2));
      const o = clamp(0.62 + 0.8 * wave(i * 0.21, 3.3) + 0.5 * wave(i * 0.05, 9.4), 0.08, 1) * k * (1 - 0.8 * clamp((108 - a[0]) / 60) * clamp((150 - a[1]) / 40));
      return `<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}l${f(tall * 0.05)} ${f(-tall)}L${f(a[0] + tall * 0.05)} ${f(a[1] - tall)}Z" fill="url(#${P}-${fill})" fill-opacity="${f(o)}"/>`;
    }).join('');
  };
  const rosy = curtain(57, (u) => [-20 + 340 * u + 20 * Math.sin(u * 13 + 0.6), 214 + 16 * Math.sin(u * 7 + 2)], 150, 140, 0.62, 'raio-r');
  const mint = curtain(58, (u) => [-20 + 340 * u + 30 * Math.sin(u * 12 + 1.4), 262 + 12 * Math.sin(u * 11 + 2.4)], 150, 180, 1, 'raio-m');
  const shop = bench(P, { scene: DAWN });
  const silver = { ...SILVER, step: 1.05, tones: 6 } as const;

  // ---- a chapa: sobe do aro em pontas de estrela, compridas e curtas, e abre um pouco para fora
  /** A altura do vale entre duas pontas. */
  const LOW = 38;
  const open = (up: number): number => 1 + 0.0012 * Math.max(0, up);
  const at = (deg: number, up: number): Pt => on(deg, up, open(up));
  const PEAKS = [[0, 132, 21], [38, 112, 18], [-38, 112, 18], [71, 90, 15], [-71, 90, 15]] as const;
  const BACK = [[160, 82, 17], [-160, 82, 17], [127, 76, 15], [-127, 76, 15]] as const;
  type Peaks = readonly (readonly [number, number, number])[];
  const top = (peaks: Peaks, deg: number): number => peaks.reduce((h, [d, high, w]) => Math.max(h, LOW + (high - LOW) * clamp(1 - Math.abs(deg - d) / w) ** 1.32), LOW);
  const edgeOf = (peaks: Peaks, from: number, to: number): Pt[] => [...Array.from({ length: Math.round((to - from) * 1.5) + 1 }, (_, i) => from + i / 1.5), ...peaks.map((q) => q[0]).filter((d) => d > from && d < to)].sort((a, b) => a - b).map((d) => at(d, top(peaks, d)));
  /** Desfaz a volta do aro: de um ponto da carta para o grau e a altura na chapa da frente. */
  const unroll = (x: number, y: number): { deg: number; up: number; k: number } => {
    let [up, deg] = [30, 0];
    for (let i = 0; i < 5; i++) { const k = open(up); deg = (Math.asin(clamp((x - CX) / (RX * k), -1, 1)) * 180) / Math.PI; up = CY + RY * k * Math.cos(rad(deg)) - y; }
    return { deg, up, k: open(up) };
  };
  /** A ponta a que um grau pertence: a que está mais alta ali. */
  const nearest = (deg: number): readonly [number, number, number] => { const h = (q: readonly [number, number, number]): number => (q[1] - LOW) * (1 - Math.abs(deg - q[0]) / q[2]); return PEAKS.reduce((b, q) => (h(q) > h(b) ? q : b)); };
  const sheet = shop.carve(`${path([...edgeOf(PEAKS, -90, 90), ...arc(90, -90, 0)])}Z`, {
    ...SILVER, matte: 0.74, own: 0.34,
    form: (x, y) => {
      const { deg, up, k } = unroll(x, y);
      const [d, high, w] = nearest(deg);
      return 30 * Math.sqrt(Math.max(0.04, 1 - ((x - CX) / (RX * k * 1.01)) ** 2)) - 0.1 * high * (1 - (1 - clamp(Math.abs(deg - d) / w)) ** 1.7) * clamp((up - 20) / 40) - 0.0005 * up * up;
    },
    tint: (x, y) => { const { up } = unroll(x, y); return blend([0.6, 0.7, 0.92], [0.97, 0.99, 1], clamp((up - 12) / 50)); },
    // Perto do aro a chapa cai na sombra das pérolas.
    open: (x, y) => { const { deg, up } = unroll(x, y); const band = 0.86 + 0.5 * Math.exp(-(((deg + 32) / 18) ** 2)) + 0.4 * Math.exp(-(((deg - 6) / 11) ** 2)) + 0.4 * Math.exp(-(((deg - 54) / 12) ** 2)); return band * (0.4 + 0.6 * clamp((up - 12) / 20)); },
    glow: (_x, y) => { const e = 0.09 * clamp((y - 200) / 70); return [e * 0.5, e * 1.4, e * 1.3]; },
    bevel: 1.4, lip: 0.6, z: 6, step: 1.05, tones: 6, drop: 0.85, fall: [1.4, 3], blur: 'b3', edge: 0.6,
  });
  const lining = shop.carve(`${path([...edgeOf(BACK.map(([d, h, w]) => [d < 0 ? d + 360 : d, h, w] as const), 90, 270), ...arc(270, 90, 0)])}Z`, {
    ...SILVER, matte: 0.86, form: (x) => 24 - 30 * Math.sqrt(Math.max(0.05, 1 - ((x - CX) / (RX * 1.16)) ** 2)), tint: (x, y) => { const ray = 0.5 + 0.5 * Math.sin(x / 4.2 + 1.4 * Math.sin(x / 13)); const lit = blend([0.5, 0.32, 0.72], [0.36, 0.42, 0.76], clamp((y - 156) / 44)); return blend(lit, blend([0.045, 0.06, 0.22], [0.09, 0.14, 0.36], ray), clamp((y - 172) / 44) ** 0.8); }, open: (x) => 0.56 - 0.18 * clamp((x - CX) / 70),
    glow: (x, y) => { const ray = 0.62 + 0.38 * Math.sin(x / 3.1 + Math.sin(x / 11)); const e = 0.17 * ray * Math.exp(-(((y - 236) / 34) ** 2)); const p = 0.09 * ray * Math.exp(-(((y - 172) / 24) ** 2)); return [e * 0.24 + p, e * 1.1 + p * 0.42, e * 0.92 + p * 0.9]; }, bevel: 2.4, lip: 0.9, z: -20, step: 1.2, tones: 3, drop: 0.6, fall: [0, 2], blur: 'b3', edge: 0.8,
  });
  // O friso de ouro que corre na beira da chapa, e o traço gravado que o acompanha por dentro.
  const wire = (pts: readonly Pt[], w: number, dim = 1): string => {
    // Cada trecho vai de ponta a ponta: assim a quina da ponta fica viva.
    const cuts = pts.flatMap((q, i) => (i && i < pts.length - 1 && q[1] < pts[i - 1]![1] && q[1] < pts[i + 1]![1] ? [i] : []));
    return [0, ...cuts].map((a, i) => { const run = pts.slice(a, (cuts[i] ?? pts.length - 1) + 1); return run.length < 3 ? '' : shop.strap(spine(run, 60), w, { ...GILT, z: 16, step: 0.8, tones: 9, drop: 0.8, fall: [0.5, 1.4], bevel: 0.5, edge: 0.45, open: (x) => dim * (0.45 + 0.55 * clamp((RX * 1.1 - Math.abs(x - CX)) / 20)) }); }).join('');
  };
  const trims = wire(edgeOf(PEAKS, -89, 89), 1.7);
  const backTrim = wire(edgeOf(BACK.map(([d, h, w]) => [d < 0 ? d + 360 : d, h, w] as const), 91, 269), 1.3, 0.62);
  let cuts = '';
  for (const [d, high, w] of PEAKS) {
    // O traço gravado que acompanha a beira por dentro, uma chama em cada ponta.
    for (const k of [0.84, 0.6]) cuts += path(Array.from({ length: 41 }, (_, i) => { const q = (i - 20) / 20; return at(d + q * w * 0.82 * k ** 0.5, 14 + (high * k - 14) * (1 - Math.abs(q)) ** 1.25); }));
  }
  // O avesso repete o traço, mais apagado.
  let backCuts = '';
  for (const [d, high, w] of BACK) for (const k of [0.84, 0.62]) backCuts += path(Array.from({ length: 41 }, (_, i) => { const q = (i - 20) / 20; return at(d + q * w * 0.82 * k ** 0.5, 14 + (high * k - 14) * (1 - Math.abs(q)) ** 1.25); }));
  const etched = el(backCuts, 'fill="none" stroke="#a8c0ff" stroke-opacity=".34" stroke-width=".7" stroke-linecap="round" transform="translate(.5 .4)"') + el(backCuts, 'fill="none" stroke="#050818" stroke-opacity=".7" stroke-width=".7" stroke-linecap="round"');
  const graven = el(cuts, 'fill="none" stroke="#fff" stroke-opacity=".7" stroke-width=".8" stroke-linecap="round" transform="translate(.5 .3)"') + el(cuts, 'fill="none" stroke="#2c2560" stroke-opacity=".75" stroke-width=".7" stroke-linecap="round"');
  // As gotas de gema no meio das pontas grandes, em caixas de ouro; nas pequenas, uma conta.
  const jewels = PEAKS.map(([d, high], i) => {
    const big = high > 80;
    const q = Math.cos(rad(d));
    const [x, y] = at(d, 25 + (high - 25) * 0.4);
    const [rx, ry] = big ? [5.4 * (0.35 + 0.65 * q) * (high / 118) ** 0.6, 9.6 * (high / 118) ** 0.7] : [2.5 * (0.35 + 0.65 * q), 2.6];
    const bezel = shop.carve(round(x, y, rx + 1.7, ry + 1.8), { ...GILT, form: dome([x, y], [rx + 2.6, ry + 2.8], 4), bevel: 1, lip: 0.6, z: 22, step: 0.8, tones: 7, drop: 0.85, fall: [0.6, 1.6], edge: 0.45 });
    const gem = moonstone(P, `gota${i}`, x, y, rx, ry, { glow: big ? 0.36 : 0, tone: big ? ['#fff0fa', '#ff6ec0', '#5a1060'] : ['#ffffff', '#8fb0ff', '#26308a'] });
    return { bezel, gem };
  });
  const vales = [-55.5, -19.6, 19.6, 55.5].map((d) => { const [x, y] = at(d, 31); const q = 3.1 * (0.4 + 0.6 * Math.cos(rad(d))); return shop.carve(round(x, y, q, 3.2), { tint: PEARL, matte: 0.4, own: 0.3, form: dome([x, y], [3.4, 3.4], 3), bevel: 0.2, z: 24, step: 0.75, drop: 0.85, fall: [0.4, 1.2] }); }).join('');
  const gems = vales + jewels.map((j) => j.bezel + j.gem.body).join('');
  // O que coroa as pontas: estrelas de ouro nas grandes, pérolas nas pequenas.
  const crests = PEAKS.map(([d, high]) => {
    const [x, y] = at(d, high);
    if (high < 80) return shop.carve(round(x, y - 1, 2.7, 2.7), { tint: PEARL, matte: 0.4, own: 0.3, form: dome([x, y - 1], [2.8, 2.8], 2.7), bevel: 0.2, z: 24, step: 0.75, drop: 0.8, fall: [0.4, 1] });
    const q = high > 130 ? 11.4 : high > 100 ? 9 : 7.4;
    const lean = -90 + Math.sin(rad(d)) * 14;
    return `<circle cx="${f(x)}" cy="${f(y - 2)}" r="${f(q * 2.8)}" fill="url(#${P}-lume)"/>` + shop.carve(plumpStar(x, y - 2, q, lean, 0.46), { ...GILT, form: starForm(x, y - 2, q, q * 0.52, lean), bevel: 0.6, lip: 0.5, z: 26, step: 0.8, tones: 7, drop: 0.7, fall: [0.6, 1.6] });
  }).join('');

  const backStars = BACK.map(([d, high]) => { const [x, y] = at(d, high); return shop.carve(plumpStar(x, y - 1.4, 5.6, -90, 0.46), { ...GILT, form: starForm(x, y - 1.4, 5.6, 2.8, -90), bevel: 0.5, lip: 0.4, z: 0, step: 0.8, tones: 7, open: () => 0.66, drop: 0.7, fall: [0.5, 1.2] }); }).join('');

  // ---- o aro: a parede de dentro, no escuro, e a da frente, com o friso e as pérolas
  const wall = (from: number, to: number, k: number, up: number, down: number): string => `${path([...arc(from, to, up, k), ...arc(to, from, -down, k)])}Z`;
  const low = (x: number): number => CY + RY * Math.sqrt(Math.max(0, 1 - ((x - CX) / RX) ** 2));
  const inner = shop.carve(wall(90, 270, 0.965, HALF, HALF), { ...silver, tones: 3, matte: 0.86, form: (x) => 30 - 40 * Math.sqrt(Math.max(0.05, 1 - ((x - CX) / (RX * 0.98)) ** 2)), tint: [0.04, 0.17, 0.2], open: () => 0.5, step: 1.6, drop: 0, edge: 0, glow: (x) => { const e = 0.03 * Math.exp(-(((x - CX) / 60) ** 2)); return [e * 0.4, e * 1.4, e * 1.2]; } });
  const curve: Height = (x) => 34 * Math.sqrt(Math.max(0.03, 1 - ((x - CX) / (RX * 1.015)) ** 2));
  const lane = (x: number, y: number): number => (y - low(x)) / HALF;
  const hoop = shop.carve(wall(-90, 90, 1, HALF, HALF), {
    ...silver, form: (x, y) => { const s = Math.abs(lane(x, y)); return curve(x, y) + 2.4 * Math.exp(-(((s - 0.84) / 0.13) ** 2)) - 1.4 * clamp((0.72 - s) / 0.1); }, matte: (x, y) => (Math.abs(lane(x, y)) < 0.66 ? 0.9 : 0.3), own: 0.34, tones: 4, step: 0.95,
    glow: (x, y) => { const s = lane(x, y); const e = Math.abs(s) < 0.62 ? 0.34 * Math.exp(-(((s + 0.3) / 0.16) ** 2)) * (0.25 + Math.exp(-(((x - CX + 40) / 26) ** 2)) + 0.5 * Math.exp(-(((x - CX - 46) / 14) ** 2))) : 0; return [e * 0.5, e * 0.66, e * 1.1]; },
    tint: (x, y) => blend([0.05, 0.08, 0.56], [0.84, 0.92, 1], clamp((Math.abs(lane(x, y)) - 0.6) / 0.1)), open: (x) => 0.3 + 0.7 * clamp((RX - Math.abs(x - CX)) / 20) ** 0.8, bevel: 1.4, lip: 0.6, z: 14, drop: 0.9, fall: [0.6, 3], blur: 'b2',
  });
  // O campo do aro é esmalte anil; nele, estrelas de prata e contas de ouro alternadas.
  const field = [-70, -58, -46, -34, 34, 46, 58, 70].map((d, i) => { const [x, y] = on(d, 0); const q = 5 * (0.5 + 0.5 * Math.cos(rad(d))); return i % 2 ? shop.carve(round(x, y, 2.4 * Math.cos(rad(d * 0.8)), 2.6), { ...GILT, form: dome([x, y], [2.6, 2.8], 2.4), bevel: 0.2, z: 30, step: 0.75, drop: 0.7, fall: [0.4, 0.9] }) : shop.carve(plumpStar(x, y, q + 1.6, -90, 0.42), { ...SILVER, form: starForm(x, y, q + 1.6, 2.6), bevel: 0.4, z: 30, step: 0.75, drop: 0.7, fall: [0.4, 1] }); }).join('');
  const pearls = (up: number, r0: number, n: number): string => Array.from({ length: n }, (_, i) => -84 + (168 * i) / (n - 1)).sort((a, b) => Math.abs(b) - Math.abs(a)).map((d) => { const [x, y] = on(d, up, 1.01); const q = r0 * (0.72 + 0.28 * Math.cos(rad(d))); return shop.carve(round(x, y, q * (0.6 + 0.4 * Math.cos(rad(d))), q), { tint: PEARL, matte: 0.5, own: 0.25, form: dome([x, y], [q * 1.04, q * 1.04], q), bevel: 0.2, z: 28, step: 0.8, tones: 7, open: () => 0.5 + 0.5 * Math.cos(rad(d)), drop: 0.8, fall: [0.4, 1.1], edge: 0.5 }); }).join('');
  // O colar corre só em cima do aro: embaixo, quem fecha é a nuvem.
  const strings = pearls(HALF + 0.6, 2.9, 31);

  // ---- a peça da frente: o crescente deitado que segura a pedra-da-lua
  const [gx, gy] = GEM;
  const horn = `M${gx - 23} ${gy - 15}C${gx - 25} ${gy + 9} ${gx - 12} ${gy + 21} ${gx} ${gy + 21}C${gx + 12} ${gy + 21} ${gx + 25} ${gy + 9} ${gx + 23} ${gy - 15}C${gx + 18} ${gy + 2} ${gx + 10} ${gy + 9} ${gx} ${gy + 9}C${gx - 10} ${gy + 9} ${gx - 18} ${gy + 2} ${gx - 23} ${gy - 15}Z`;
  const cradle = shop.carve(horn, { ...GILT, form: (x, y) => { const s = (Math.hypot(x - gx, (y - gy + 5) * 1.02) - 20) / 7; return 6 * Math.sqrt(Math.max(0.03, 1 - s * s)); }, bevel: 1.4, lip: 0.7, z: 34, step: 0.9, tones: 7, drop: 0.95, fall: [0.8, 3], blur: 'b2' });
  const seat = shop.carve(round(gx, gy - 6, 13.4, 14.2), { ...SILVER, form: dome([gx, gy - 6], [15, 16], 6), bevel: 1.6, lip: 0.8, z: 38, step: 0.9, drop: 0.9, fall: [0.6, 2.4], blur: 'b2' });
  const stone = moonstone(P, 'pedra', gx, gy - 6, 10.6, 11.4, { glow: 0.9 });

  // ---- as nuvens: três bancos na contraluz da aurora, cada um mais escuro que o de trás, e a almofada clara onde ela assenta
  const sun = (z: number, k: number): { at: Vec; color: Vec; reach: number } => ({ at: [148, 262, z], color: [0.9 * k, 2.6 * k, 2.4 * k], reach: 84 });
  const rim = (k: number): { color: Vec; deep: number; at: Pt; reach: number } => ({ color: [0.34 * k, 0.74 * k, 0.95 * k], deep: 3, at: [148, 280], reach: 100 });
  const soft = { curl: 0.45, warp: 2.4 };
  const far = sea(P, { ...soft, seed: 51, line: (x) => 300 + 6 * Math.sin(x / 31) - 18 * Math.exp(-(((x - 24) / 44) ** 2)) - 14 * Math.exp(-(((x - 276) / 40) ** 2)), size: [7, 24], suns: [sun(-14, 0.42), { dir: [0.5, -0.8, 0.4], color: [0.14, 0.08, 0.2] }], ambient: [0.03, 0.07, 0.12], tint: [0.34, 0.48, 0.62], through: rim(0.4), hush: 0.95 });
  const mid = sea(P, { ...soft, step: 1.8, seed: 54, line: (x) => 336 + 6 * Math.sin(x / 25 + 1.4) - 10 * Math.exp(-(((x - 70) / 40) ** 2)), size: [9, 28], suns: [sun(-10, 0.28), { dir: [0.5, -0.8, 0.4], color: [0.07, 0.045, 0.13] }], ambient: [0.018, 0.04, 0.08], tint: [0.3, 0.4, 0.62], through: rim(0.14), hush: 0.95 });
  const near = sea(P, { ...soft, step: 2, seed: 52, line: (x) => 376 + 7 * Math.sin(x / 29 + 2.6) - 10 * Math.exp(-(((x - 40) / 40) ** 2)), size: [11, 32], suns: [sun(-24, 0.24), { dir: [0.4, -0.86, 0.3], color: [0.035, 0.03, 0.08] }], ambient: [0.012, 0.024, 0.055], tint: [0.26, 0.34, 0.58], through: rim(0.06), hush: 0.95 });
  const cushion = sea(P, { ...soft, seed: 53, line: (x) => 304 - 0.0016 * (x - 148) ** 2, from: 66, to: 232, size: [8, 15], bottom: 348, suns: [{ dir: [-0.42, -0.76, 0.5], color: [0.1, 0.14, 0.2] }, { at: [148, 268, 40], color: [0.05, 0.16, 0.2], reach: 46 }], ambient: [0.02, 0.04, 0.08], tint: [0.46, 0.62, 0.84], through: rim(0.2), hush: 0.95 });

  const sill = sea(P, { ...soft, seed: 57, line: (x) => low(x) + HALF + 1.8 + 0.9 * Math.sin(x / 6) - 3 * Math.exp(-(((x - 92) / 12) ** 2)) - 2.4 * Math.exp(-(((x - 208) / 14) ** 2)) - 2.4 * Math.exp(-(((x - 131) / 8) ** 2)), from: 62, to: 236, size: [4, 9.5], bottom: 344, suns: [{ dir: [-0.42, -0.7, 0.56], color: [0.2, 0.27, 0.38] }, { at: [148, 250, 60], color: [0.1, 0.2, 0.3], reach: 50 }], ambient: [0.028, 0.055, 0.11], tint: [0.46, 0.6, 0.84], through: rim(0.1), hush: 0.95 });

  const defs = `
${blurs(P)}${sky.defs}${stone.defs}${jewels.map((j) => j.gem.defs).join('')}<radialGradient id="${P}-lume"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".75"/><stop offset=".3" stop-color="#ffc98a" stop-opacity=".3"/><stop offset="1" stop-color="#ff9a8a" stop-opacity="0"/></radialGradient>${mist(P)}
<radialGradient id="${P}-poco"><stop offset="0" stop-color="#03101c" stop-opacity=".72"/><stop offset=".5" stop-color="#03101c" stop-opacity=".5"/><stop offset="1" stop-color="#03101c" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-raio-m" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#d8fff0" stop-opacity="0"/><stop offset=".07" stop-color="#a8ffe0" stop-opacity=".9"/><stop offset=".3" stop-color="#3ae0b4" stop-opacity=".5"/><stop offset=".7" stop-color="#3a7ad0" stop-opacity=".16"/><stop offset="1" stop-color="#6a4ad0" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-raio-r" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffc8f0" stop-opacity="0"/><stop offset=".1" stop-color="#ff8ad8" stop-opacity=".7"/><stop offset=".45" stop-color="#a04ad0" stop-opacity=".34"/><stop offset="1" stop-color="#4a3ad0" stop-opacity="0"/></linearGradient>
${shop.defs()}`;
  const fundo = group(`${P}-fundo-longe`, sky.body) + group(`${P}-fundo-meio`, `<g filter="url(#${P}-b2)">${rosy}</g><g filter="url(#${P}-b6)" opacity=".8">${mint}</g><g filter="url(#${P}-b05)" opacity=".7">${mint}</g><ellipse cx="148" cy="200" rx="130" ry="112" fill="url(#${P}-poco)"/>` + far);
  const figura =
    group(`${P}-artefato-sombra`, `<ellipse cx="${CX + 3}" cy="${CY + RY + 12}" rx="${RX + 4}" ry="12" fill="#010a10" fill-opacity=".9" filter="url(#${P}-b6)"/>`) +
    group(`${P}-artefato-corpo`, lining + etched + backTrim + backStars + inner + sheet + graven + trims + gems + crests + hoop + field + strings) + group(`${P}-artefato-detalhe`, cradle + seat + stone.body);
  const glint = (x: number, y: number, q: number): string => el(star8(x, y, q, q * 0.07, 4), `fill="#fff" fill-opacity=".9"`);
  const nest = `<path d="${path(arc(-84, 84, -HALF - 8))}" fill="none" stroke="#020a18" stroke-opacity=".6" stroke-width="6" stroke-linecap="round" filter="url(#${P}-b3)"/>`;
  const efeitos = cushion + nest + sill + mid + near + glint(148, 136, 16) + glint(94, 158, 9) + `<g fill="#e8fff6">${motes(921, 26, 148, 200, 100, 80, 0.3, 0.9)}</g>${sky.dust}`;
  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const coroaAurora: CardSpec = {
  deck: 'celeste',
  file: 'k-coroa',
  key: 'K',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A Coroa da Aurora: pontas de esmalte branco com friso e estrelas de ouro, gemas cor-de-rosa e uma pedra-da-lua num crescente, sobre a nuvem.',
  draw,
};
