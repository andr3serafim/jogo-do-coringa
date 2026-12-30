/// <reference types="node" />
/**
 * As três molduras da primeira vitrine e a figura da conquista Colecionador (E5 da progressão), na forja das insígnias. Rascunho do protótipo: na
 * entrega da loja, o desenho aprovado vai para `packages/web/art/gerador/`.
 *
 *   node docs/superpowers/specs/2026-12-30-loja-direcoes/molduras.ts [--rascunho] [nomes]
 *
 * Grava os PNG em `_render/`, ao lado (fora do Git). A geometria é a das insígnias: a foto cobre o raio 71, e a placa do nível fica embaixo, no meio.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DIAMOND, EMERALD, enamel, flat, Forge, GOLD, hex, JET, leather, noise, OLD_GOLD, PEARL, png, polar, ramp, SAPPHIRE, velvet, WORLD,
  type Mask, type Material, type Pt,
} from '../../../../packages/web/art/gerador/insignias/forja.ts';
import { at, ball, beads, jewel, tube } from '../../../../packages/web/art/gerador/insignias/patentes.ts';

const INK = hex('#17120f');
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** Papel de seda pintado: quase chapado, com a luz só na dobra. */
const paper = (dark: string, mid: string, light: string): Material => {
  const c = ramp([[0, dark], [0.45, mid], [0.8, light], [1.05, '#fffdf4']]);
  return (h) => c(clamp(0.5 - h.ny * 0.42 - h.nx * 0.3 + (noise(h.x * 0.7, h.y * 0.7) - 0.5) * 0.1));
};
const PAPERS = [
  paper('#5c060e', '#d3242f', '#ff8c7c'),
  paper('#6b4300', '#f2b01e', '#ffe28a'),
  paper('#07285e', '#1f6fd0', '#8cc4ff'),
  paper('#6d5f45', '#f3e8cc', '#fffaf0'),
  paper('#04401f', '#1c9150', '#86e0a4'),
  paper('#5e0a3c', '#d63c8c', '#ffa6cf'),
] as const;
const WOOD = leather('#2c1204', '#8d4f1d', '#d99a55');

/** Bandeirinhas: o aro de madeira, o cordão e as bandeirinhas de São João abertas em volta, com um balão no alto. */
function bandeirinhas(g: Forge): void {
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i * 360) / n;
    if (i === 0 || i === n / 2) continue;
    // Cada uma um pouco torta, como quem está ao vento.
    const lean = 2.4 * Math.sin(i * 2.3);
    const [w, R] = [15.5, 139 + 3 * Math.sin(i * 1.7)];
    const p = (x: number, r: number): Pt => { const [px, py] = polar(a + (lean * (r - 98)) / 40, r); const t = (a * Math.PI) / 180; return [px + x * Math.cos(t), py + x * Math.sin(t)]; };
    g.put(g.fill([[p(-w * 0.94, 97), p(w * 0.94, 97), p(w, R), p(0, R - 17), p(-w, R)]]), { form: 'tube', width: 4, height: 2, bump: (x, y) => 0.5 * Math.sin((x * Math.cos((a * Math.PI) / 180) + y * Math.sin((a * Math.PI) / 180)) * 0.32) }, PAPERS[i % PAPERS.length]!, 0.55);
  }
  // O aro: madeira pintada, com o filete creme e as cavilhas.
  g.put(g.ring(68, 103), { form: 'tube', width: 9, height: 7, bump: (x, y) => (noise(Math.atan2(y - 120, x - 120) * 26, Math.hypot(x - 120, y - 120) * 0.5) - 0.5) * 0.9 }, WOOD);
  g.put(g.ring(78, 92), { form: 'chamfer', width: 1.4, height: -1 }, enamel('#5c060e', '#c3202c', '#ff8c7c', (x, y) => 0.45 + 0.2 * noise(x * 0.5, y * 0.5)), 0);
  for (let i = 0; i < 24; i++) {
    const a = i * 15;
    const [x, y] = polar(a, 85);
    if (i % 2) ball(g, x, y, 2.6, PAPERS[1], 0.3);
    else g.put(g.fill([[polar(a, 90.6), polar(a + 3.6, 85), polar(a, 79.4), polar(a - 3.6, 85)]]), { form: 'chamfer', width: 3, height: 1.6 }, PAPERS[3], 0.3);
  }
  tube(g, 67, 74.5, WOOD);
  // O cordão por cima das bandeirinhas.
  for (let i = 0; i < 90; i++) { const a = i * 4; g.put(g.stroke([polar(a - 1.7, 98.6), polar(a + 1.7, 102.4)], 3.4), { form: 'tube', width: 1.7, height: 1.7, soft: 0.2 }, leather('#6d5433', '#d9c08e', '#fff4d2'), 0.4); }
  // O balão: gomos de papel, a boca e o fogo.
  const balloon = g.fill('M120 -24C146 -16 160 0 158 12C156 26 140 34 134 44L106 44C100 34 84 26 82 12C80 0 94 -16 120 -24Z');
  g.put(balloon, { form: 'tube', width: 22, height: 13 }, PAPERS[1]);
  const gore = (l: number, r: number, m: Material): void => { g.put(g.mix('and', balloon, g.where(70, -30, 170, 50, (x, y) => { const half = 38 * Math.sqrt(clamp(1 - ((y - 10) / 36) ** 2, 0.12)); const u = (x - 120) / half; return u >= l && u < r; })), { form: 'tube', width: 9, height: 5, soft: 0.5 }, m, 0.25); };
  gore(-1.4, -0.62, PAPERS[0]); gore(-0.2, 0.2, PAPERS[0]); gore(0.62, 1.4, PAPERS[0]); gore(-0.62, -0.2, PAPERS[3]); gore(0.2, 0.62, PAPERS[3]);
  g.put(g.fill('M104 40L136 40L133 49L107 49Z'), { form: 'tube', width: 4, height: 3.4 }, PAPERS[2]);
  g.put(g.fill('M120 47C127 53 129 58 126 63C124 67 116 67 114 63C111 58 113 53 120 47Z'), { form: 'tube', width: 6, height: 4 }, paper('#a83200', '#ff9a1a', '#fff09a'), 0.4);
}

const CREAM = paper('#7a6a4c', '#f6ead0', '#fffaf0');
const CANVAS = velvet('#45030a', '#c91d2b', '#ff8d86');
const BULB: Material = (h) => { const d = Math.hypot(h.nx + 0.25, h.ny + 0.3); const c = ramp([[0, '#fffef0'], [0.35, '#fff0a8'], [0.7, '#ffc53d'], [1, '#c97a08']]); return c(clamp(d)); };

/** Picadeiro: o toldo listrado em volta, as lâmpadas acesas e a lona com a flâmula no alto. */
function picadeiro(g: Forge): void {
  const n = 20;
  // O babado do toldo: gomos vermelhos e creme.
  for (let i = 0; i < n; i++) {
    const a = (i * 360) / n;
    const half = 180 / n;
    const edge = Array.from({ length: 13 }, (_, k) => { const u = (k / 12) * 2 - 1; return polar(a + u * half * 0.98, 118 + 13 * Math.sqrt(Math.max(0, 1 - u * u))); });
    const m = g.fill([[polar(a - half * 0.98, 84), ...edge, polar(a + half * 0.98, 84)]]);
    g.put(m, { form: 'tube', width: 3, height: 2.6 }, GOLD, 0.5);
    g.put(g.grow(m, -2.6), { form: 'tube', width: 9, height: 5 }, i % 2 ? CREAM : CANVAS, 0.2);
  }
  g.put(g.ring(68, 106), { form: 'tube', width: 5, height: 5.4 }, GOLD);
  g.put(g.ring(76, 99.5), { form: 'chamfer', width: 1.6, height: -1.2 }, enamel('#0a0f3a', '#24348c', '#8fa4ff', (x, y) => 0.42 + 0.16 * Math.cos(Math.atan2(y - 120, x - 120) * 40)), 0);
  tube(g, 67, 75, GOLD);
  for (let i = 0; i < 22; i++) {
    const a = (i * 360) / 22;
    const [x, y] = polar(a, 87.6);
    g.put(g.disc(x, y, 8.2), { form: 'tube', width: 2, height: 1.8 }, OLD_GOLD, 0.4);
    g.put(g.disc(x, y, 6.4), { form: 'tube', width: 6.4, height: 5.4, soft: 0.3 }, BULB, 0.2);
  }
  // A lona do circo.
  g.put(g.stroke([[120, 2], [120, -27]], 3.4), { form: 'tube', width: 1.7, height: 1.7 }, GOLD);
  g.put(g.fill('M121 -27C130 -31 136 -22 146 -26L140 -18L147 -10C137 -7 131 -15 121 -11Z'), { form: 'tube', width: 4, height: 3 }, paper('#07285e', '#1f6fd0', '#8cc4ff'), 0.4);
  const roof = 'M120 -6C112 14 88 30 62 38L178 38C152 30 128 14 120 -6Z';
  const tent = g.fill(roof);
  g.put(tent, { form: 'tube', width: 4, height: 4 }, GOLD);
  const inner = g.grow(tent, -2.4);
  g.put(inner, { form: 'tube', width: 14, height: 8 }, CREAM, 0.2);
  for (const k of [-3, -1, 1, 3]) {
    const s = 0.143;
    const wedge = g.fill([[[120, -8], [120 + 58 * 1.1 * (k * 2 * s - s) * 1.02, 40], [120 + 58 * 1.1 * (k * 2 * s + s) * 1.02, 40]]]);
    g.put(g.mix('and', inner, wedge), { form: 'tube', width: 8, height: 5 }, CANVAS, 0.15);
  }
  // O babado da lona, em meias-luas.
  for (let i = 0; i < 8; i++) {
    const x = 69 + i * 14.6;
    const flap = g.fill(`M${x - 7.6} 35L${x + 7.6} 35L${x + 7.6} 45C${x + 7.6} 57 ${x - 7.6} 57 ${x - 7.6} 45Z`);
    g.put(flap, { form: 'tube', width: 2.2, height: 2.2 }, GOLD, 0.5);
    g.put(g.grow(flap, -2), { form: 'tube', width: 6, height: 4 }, i % 2 ? CREAM : CANVAS, 0.2);
  }
  g.put(g.stroke([[59, 36], [181, 36]], 6), { form: 'tube', width: 3, height: 3 }, GOLD);
  ball(g, 120, -5, 5, GOLD);
  g.glint(120, -7, 9);
}

const VANE = (a: number): Material => {
  // As barbas saem da haste: a listra acompanha o eixo da pena.
  const t = (a * Math.PI) / 180;
  const c = ramp([[0, '#04301c'], [0.28, '#0b7a45'], [0.5, '#2fc06a'], [0.72, '#b4ec62'], [0.95, '#fbfbb4']]);
  return (h) => {
    const u = (h.x - 120) * Math.cos(t) + (h.y - 120) * Math.sin(t);
    const v = (h.x - 120) * Math.sin(t) - (h.y - 120) * Math.cos(t);
    return c(clamp(0.42 - h.ny * 0.3 - h.nx * 0.22 + 0.17 * Math.sin((v - Math.abs(u) * 1.15) * 1.7)));
  };
};

/** Pavão: a cauda aberta em leque atrás do aro, com os olhos de esmalte, e a cabeça coroada no alto. */
function pavao(g: Forge): void {
  const feather = (a: number, R: number, s: number): void => {
    const p = (x: number, r: number): Pt => { const t = (a * Math.PI) / 180; const [px, py] = polar(a, r); return [px + x * Math.cos(t), py + x * Math.sin(t)]; };
    const w = 17 * s;
    const top = R;
    const neck = R - 58 * s;
    const outline: Pt[] = [];
    for (let k = 0; k <= 26; k++) { const q = k / 26; const r = 84 + (top - 84) * q; const f = r < neck ? 0.42 + 0.3 * ((r - 84) / Math.max(1, neck - 84)) : 0; const e = (r - neck) / (top - neck); outline.push(p(-(r < neck ? w * f : w * Math.max(0.72 * (1 - e) ** 0.5, Math.sqrt(Math.max(0, 1 - (2 * e - 1) ** 2)))), r)); }
    const back = outline.map((_, k) => { const q = k / 26; const r = 84 + (top - 84) * q; const f = r < neck ? 0.42 + 0.3 * ((r - 84) / Math.max(1, neck - 84)) : 0; const e = (r - neck) / (top - neck); return p(r < neck ? w * f : w * Math.max(0.72 * (1 - e) ** 0.5, Math.sqrt(Math.max(0, 1 - (2 * e - 1) ** 2))), r); }).reverse();
    // O filete de ouro separa a pena do pano verde da abertura.
    const plume = g.fill([[...outline, ...back]]);
    g.put(plume, { form: 'tube', width: 2.4, height: 2.6 }, GOLD, 0.6);
    g.put(g.grow(plume, -2.3), { form: 'tube', width: 6, height: 4 }, VANE(a), 0.15);
    g.put(g.stroke([p(0, 84), p(0, R - 34 * s)], 1.8), { form: 'tube', width: 0.9, height: 1 }, GOLD, 0.2);
    // O olho: ouro, turquesa, azul e a pupila em coração.
    const eye = (r: number, ex: number, ey: number, m: Material, h: number, dy = 0): void => {
      g.put(g.fill([Array.from({ length: 36 }, (_, k) => { const t = (k / 36) * Math.PI * 2; return p(ex * r * Math.sin(t), R - 21 * s + dy + ey * r * Math.cos(t)); })]), { form: 'tube', width: 5, height: h }, m, 0.25);
    };
    eye(12.6 * s, 1, 1.16, OLD_GOLD, 2.6);
    eye(10.4 * s, 1, 1.12, enamel('#003c44', '#0fb0b4', '#a8fff2'), 2.4);
    eye(7 * s, 1, 1.06, enamel('#050a3c', '#1b36c4', '#86a4ff'), 2.4, -1.6 * s);
    eye(3 * s, 1, 1, JET, 1.4, -3.4 * s);
  };
  for (const a of [-126, 126, -108, 108, -90, 90, -72, 72, -54, 54, -36, 36, -18, 18, 0]) feather(a, a === 0 ? 146 : 144, 1);
  for (const a of [-135, 135, -117, 117, -99, 99, -81, 81, -63, 63, -45, 45, -27, 27, -9, 9]) feather(a, 122, 0.8);
  g.put(g.ring(68, 103), { form: 'tube', width: 5, height: 5.4 }, GOLD);
  g.put(g.ring(75.5, 96.5), { form: 'chamfer', width: 1.8, height: 1.2 }, enamel('#030a3a', '#1740c0', '#7fb2ff', (x, y) => { const [d, t] = [Math.hypot(x - 120, y - 120), Math.atan2(y - 120, x - 120)]; const row = Math.floor(d / 5.4); const u = ((t / (Math.PI * 2)) * 60 + (row % 2) * 0.5) % 1; return 0.3 + 0.45 * Math.hypot((u + 1) % 1 - 0.5, (d / 5.4) % 1 - 0.5) * 1.6; }), 0.4);
  tube(g, 67, 74.5, GOLD);
  beads(g, 40, 99.6, 2.5, GOLD, (d) => d > 165 && d < 195);
  for (const a of [45, 90, 135, 225, 270, 315]) jewel(g, ...polar(a, 86), a % 90 ? 4.6 : 6.4, a % 90 ? DIAMOND : EMERALD, GOLD);
  // A cabeça: a crista, o pescoço azul, o olho e o bico.
  for (const [dx, dy] of [[-15, -21], [-8, -26], [0, -28], [8, -26], [15, -21]] as const) {
    g.put(g.stroke([[120, 8], [120 + dx * 0.9, 8 + dy * 0.82]], 1.7), { form: 'tube', width: 0.9, height: 0.9 }, GOLD, 0.4);
    g.put(g.fill(at('M0 -6C4 -2 4 3 0 5C-4 3 -4 -2 0 -6Z', 120 + dx, 8 + dy, 0.92, (Math.atan2(dx, -dy) * 180) / Math.PI)), { form: 'tube', width: 3, height: 2.4 }, enamel('#003c44', '#0fb0b4', '#a8fff2'), 0.4);
  }
  const body = g.fill('M120 -2C130 -2 135 5 134 14C133 23 131 28 136 38C141 47 142 54 138 60C128 55 112 55 102 60C98 54 99 47 104 38C109 28 107 23 106 14C105 5 110 -2 120 -2Z');
  g.put(body, { form: 'tube', width: 14, height: 11, bump: (x, y) => (y > 22 ? 0.45 * Math.cos(x * 1.25 + (Math.floor(y / 4) % 2) * Math.PI) * Math.cos(y * 1.57) : 0) }, velvet('#030a3c', '#1b48d8', '#8fc0ff'), 0.7);
  for (const s of [-1, 1]) { g.put(g.fill(at('M-4.6 0C-2 -3.6 2 -3.6 4.6 0C2 3.6 -2 3.6 -4.6 0Z', 120 + s * 6.4, 9.5, 1)), { form: 'tube', width: 2, height: 1 }, PEARL, 0.2); ball(g, 120 + s * 6, 9.6, 2.1, JET, 0); }
  g.put(g.fill('M115.4 13C118 11.4 122 11.4 124.6 13C124 18 121.6 22.6 120 24.6C118.4 22.6 116 18 115.4 13Z'), { form: 'tube', width: 4, height: 4 }, OLD_GOLD, 0.6);
  jewel(g, 120, 47, 5.4, SAPPHIRE, GOLD);
}

/** A figura da medalha: a prateleira cheia, com uma estrela que já não cabe. Coordenadas a partir do centro, como nas outras figuras. */
function colecionador(g: Forge): void {
  const piece = (m: Mask, material: Material, w = 5, h = 4.4, ink = 2.6): void => {
    if (ink > 0) g.put(g.grow(m, ink), { form: 'tube', width: 1, height: 0 }, flat('#17120f'), 0.5);
    g.put(m, { form: 'tube', width: w, height: h }, material, 0);
  };
  const shape = (d: string, x = 0, y = 0, k = 1, deg = 0): Mask => g.fill(at(d, 120 + x, 120 + y, k, deg));
  const board = leather('#2a1206', '#8a4f22', '#e0a868');
  piece(shape('M-58 -62L58 -62L58 64L-58 64Z'), leather('#120703', '#3a1c0a', '#6b3a1a'), 3, 2);
  // Em cima: o ovo, o guizo e o livro; embaixo: a máscara e a taça.
  piece(shape('M0 -20C10 -20 17 -6 17 4C17 14 10 20 0 20C-10 20 -17 14 -17 4C-17 -6 -10 -20 0 -20Z', -34, -27, 1), CREAM, 12, 8);
  piece(shape('M-7 -21L7 -21L7 21L-7 21Z', -5, -28), PAPERS[2], 3, 2.6);
  piece(shape('M-7 -17L7 -17L7 17L-7 17Z', 10, -24), PAPERS[4], 3, 2.6);
  piece(g.disc(120 + 36, 120 - 23, 16), GOLD, 12, 10);
  piece(shape('M-14 -3C-6 3 6 3 14 -3L14 1.6C6 7 -6 7 -14 1.6Z', 36, -24), OLD_GOLD, 2, 1.4, 0);
  piece(shape('M-20 -18C-8 -22 8 -22 20 -18C22 6 12 20 0 22C-12 20 -22 6 -20 -18Z', -30, 33), PAPERS[0], 9, 6);
  for (const s of [-1, 1]) piece(shape('M-6 0C-3 -5 3 -5 6 0C3 3 -3 3 -6 0Z', -30 + s * 9, 28), JET, 2, -1, 0);
  piece(shape('M-9 0C-4 6 4 6 9 0C5 10 -5 10 -9 0Z', -30, 40), JET, 2, -1, 0);
  piece(shape('M-20 -24L20 -24C20 -6 14 4 4 7L4 14L13 20L13 24L-13 24L-13 20L-4 14L-4 7C-14 4 -20 -6 -20 -24Z', 26, 32), GOLD, 7, 6);
  for (const y of [-64, 0, 62]) piece(shape('M-66 -6L66 -6L66 6L-66 6Z', 0, y), board, 5, 4.4);
  // A que não coube, equilibrada na beira.
  piece(g.fill([Array.from({ length: 10 }, (_, i) => polar(14 + i * 36, i % 2 ? 11 : 25, 120 + 42, 120 - 78))]), GOLD, 9, 6);
}

const MOLDURAS = { 'moldura-bandeirinhas': bandeirinhas, 'moldura-picadeiro': picadeiro, 'moldura-pavao': pavao } as const;
const PIECES = { ...MOLDURAS, colecionador } as const;
type Piece = keyof typeof PIECES;

const args = process.argv.slice(2);
const draft = args.includes('--rascunho');
const asked = args.filter((a): a is Piece => a in PIECES);
const out = join(import.meta.dirname, '_render');
mkdirSync(out, { recursive: true });
for (const name of asked.length ? asked : (Object.keys(PIECES) as Piece[])) {
  const side = WORLD * 2;
  const g = new Forge(draft ? 4 : 8);
  PIECES[name](g);
  if (name in MOLDURAS) g.outline(2.6, INK);
  writeFileSync(join(out, `${name}.png`), png(g.export(side), side));
}
