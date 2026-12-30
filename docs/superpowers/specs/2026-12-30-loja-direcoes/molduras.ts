/// <reference types="node" />
/**
 * As molduras da vitrine e a figura da conquista Colecionador (E5 da progressão), na forja das insígnias. Cada moldura é uma figura só, grande, que
 * abraça o retrato, numa família de cor. Rascunho do protótipo: na entrega da loja, o desenho aprovado vai para `packages/web/art/gerador/`.
 *
 *   node docs/superpowers/specs/2026-12-30-loja-direcoes/molduras.ts [--rascunho] [nomes]
 *
 * Grava os PNG em `_render/`, ao lado (fora do Git). A geometria é a das insígnias: a foto cobre o raio 71, e a placa do nível fica embaixo, no meio.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AMETHYST, DIAMOND, EMERALD, enamel, flat, flatten, flip, Forge, GOLD, hash, hex, JET, leather, noise, OLD_GOLD, PEARL, png, polar, ramp, ROSE_GOLD, RUBY,
  SAPPHIRE, SILVER, step, stone, turn, WORLD, type Mask, type Material, type Pt, type Rgb,
} from '../../../../packages/web/art/gerador/insignias/forja.ts';
import { at, ball, jewel, tube } from '../../../../packages/web/art/gerador/insignias/patentes.ts';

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

const CREAM = paper('#7a6a4c', '#f6ead0', '#fffaf0');

type V2 = [number, number];
type Ramp = (l: number) => Rgb;
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE: Rgb = [255, 255, 255];
/** Uma curva lisa por pontos (Catmull-Rom). */
function spline(points: readonly Pt[], n = 24): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const q = (j: 0 | 1): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([q(0), q(1)]);
    }
  }
  out.push(points.at(-1)!);
  return out;
}

// ----- A Borboleta -----

/** As asas da esquerda, atrás do retrato, que é o corpo; as da direita são o espelho. */
const FORE = 'M86 78C70 34 24 -14 -20 -26C-30 -27 -31 -16 -29 -4C-26 34 -16 74 8 98C26 112 48 118 64 116Z';
const HIND = 'M62 112C36 104 6 108 -10 124C-26 142 -22 170 -4 184C4 191 6 200 3 214C0 230 2 242 10 248C19 242 20 226 27 214C32 206 40 205 50 206C72 208 94 200 104 186Z';
const FORE_VEINS = ['M80 84Q44 26 -22 -18', 'M70 66Q30 26 -26 6', 'M66 74Q26 44 -24 32', 'M66 84Q24 62 -16 58', 'M66 94Q34 82 -4 82', 'M66 104Q42 100 14 100', 'M48 36Q42 62 50 92'];
const HIND_VEINS = ['M70 122Q30 112 -14 134', 'M70 130Q30 130 -20 156', 'M72 140Q38 148 -8 180', 'M76 150Q46 168 12 246', 'M84 160Q62 180 34 208', 'M92 168Q80 188 66 206', 'M40 116Q36 140 56 170'];

function borboleta(g: Forge): void {
  const blue: Ramp = ramp([[0, '#03061f'], [0.18, '#0a1c86'], [0.4, '#1246dc'], [0.62, '#1f8cff'], [0.82, '#63d2ff'], [1, '#e9fdff']]);
  // A luz sai do retrato e corre pela membrana; o azul muda com a inclinação, como na morfo.
  const membrane: Material = (h) => {
    const r = Math.hypot(h.x - 120, h.y - 120);
    const glow = clamp(1 - (r - 86) / 104) ** 1.3;
    const scales = 0.05 * Math.sin(r * 2.6 + 2 * noise(h.x * 0.4, h.y * 0.4)) + (noise(h.x * 2.2, h.y * 2.2) - 0.5) * 0.08;
    const c = blue(clamp(0.2 + glow * 0.66 - h.ny * 0.3 - h.nx * 0.18 + scales));
    return mixRgb(c, WHITE, 0.3 * step(0.9, 1.14, h.env));
  };
  const night: Material = (h) => { const c = JET(h); return mixRgb(c, [20, 40, 130], 0.32); };
  for (const [shape, veins, band] of [[HIND, HIND_VEINS, 9], [FORE, FORE_VEINS, 10]] as const) {
    for (const mirror of [false, true]) {
      const side = (d: string): Pt[][] => { const s = turn(flatten(d), 0, 120, 120, 0.975); return mirror ? flip(s) : s; };
      const wing = g.mix('cut', g.fill(side(shape)), g.disc(120, 120, 72));
      g.put(wing, { form: 'tube', width: 3, height: 3 }, SILVER, 0.6);
      const dark = g.grow(wing, -1.7);
      g.put(dark, { form: 'tube', width: 6, height: 2.6 }, night, 0);
      const cells = g.mix('cut', g.grow(dark, -band), ...veins.map((v) => g.stroke(side(v)[0]!, Array.from({ length: 29 }, (_, k) => 3 - 1.5 * (k / 28)))));
      g.put(cells, { form: 'tube', width: 7, height: 2.6, soft: 0.7 }, membrane, 0);
      // As pintas de luz na margem escura.
      const edge = side(shape)[0]!;
      let run = 0;
      for (let i = 1; i < edge.length; i++) {
        const [a, b] = [edge[i - 1]!, edge[i]!];
        run += Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (run < 15) continue;
        run = 0;
        const [tx, ty] = [b[0] - a[0], b[1] - a[1]];
        const l = Math.hypot(tx, ty) || 1;
        const s = mirror ? -1 : 1;
        const [px, py] = [b[0] + (ty / l) * 7 * s, b[1] - (tx / l) * 7 * s];
        if (Math.hypot(px - 120, py - 120) < 112) continue;
        ball(g, px, py, shape === FORE ? 2.6 : 2.2, PEARL, 0);
      }
    }
  }
  // O aro: noite e prata, com o corpo de joia no alto e as antenas.
  g.put(g.ring(67, 92), { form: 'tube', width: 5, height: 5.4 }, SILVER, 0.75);
  g.put(g.ring(74, 87), { form: 'chamfer', width: 1.4, height: -1 }, enamel('#02051c', '#0a1a6c', '#3f7bff', (x, y) => 0.5 + 0.4 * Math.cos(Math.atan2(y - 120, x - 120) * 72)), 0);
  for (let i = 0; i < 24; i++) if (i % 12) jewel(g, ...polar(i * 15, 80.5), i % 2 ? 2 : 3.6, i % 2 ? DIAMOND : SAPPHIRE, SILVER);
  for (const s of [-1, 1]) {
    const feeler = spline([[120 + s * 3, 26], [120 + s * 9, 6], [120 + s * 20, -11], [120 + s * 33, -20]]);
    g.put(g.stroke(feeler, feeler.map((_, k) => 3 - 1.2 * (k / feeler.length))), { form: 'tube', width: 1.5, height: 1.5 }, SILVER, 0.5);
    ball(g, 120 + s * 34, -20.6, 3.4, SILVER);
  }
  g.put(g.fill('M120 8C130 8 134 17 132 26C131 33 134 42 129 50C126 55 114 55 111 50C106 42 109 33 108 26C106 17 110 8 120 8Z'), { form: 'tube', width: 9, height: 8 }, SILVER, 0.7);
  g.put(g.fill('M120 13C127 13 129 20 128 27C127 34 129 41 125 47C123 50 117 50 115 47C111 41 113 34 112 27C111 20 113 13 120 13Z'), { form: 'chamfer', width: 5, height: 3.4 }, stone(120, 31, 18, SAPPHIRE, 10), 0.3);
  g.glint(116, 21, 11);
  g.glint(-8, -8, 9, 0.8);
  g.glint(238, 146, 8, 0.8);
}

// ----- A Serpente -----

function serpente(g: Forge): void {
  // O corpo dá a volta enroscado no aro: r e a profundidade giram juntos, e ele passa ora na frente, ora atrás.
  const turns = 5;
  const wave = (a: number): number => ((a - 52) / 360) * turns * Math.PI * 2;
  const path: Pt[] = [];
  const angle: number[] = [];
  for (let a = 52; a <= 338; a += 0.75) { path.push(polar(a, 94 + 9.5 * Math.sin(wave(a)))); angle.push(a); }
  const neck = spline([path.at(-6)!, path.at(-1)!, [90, 10], [112, -9], [140, -15], [166, -6]], 20);
  for (const p of neck.slice(21)) { path.push(p); angle.push(400); }
  const width = path.map((_, i) => { const t = i / (path.length - 1); return 3 + 23.5 * step(0, 0.32, t) - 7.5 * step(0.8, 1, t); });
  const along = [0];
  for (let i = 1; i < path.length; i++) along.push(along[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]));
  let hint = 0;
  /** O ponto na pele: quanto se andou da cauda à cabeça, e de que lado da espinha (-1 a 1). */
  const skin = (x: number, y: number): V2 => {
    let best = Infinity;
    let at = 0;
    const scan = (from: number, to: number, by: number): void => { for (let i = Math.max(0, from); i < Math.min(path.length, to); i += by) { const d = (path[i]![0] - x) ** 2 + (path[i]![1] - y) ** 2; if (d < best) { best = d; at = i; } } };
    scan(hint - 6, hint + 7, 1);
    if (best > 160) { best = Infinity; scan(0, path.length, 6); scan(at - 6, at + 7, 1); } else { const near = at; scan(0, path.length, 12); if (at !== near) scan(at - 12, at + 13, 1); }
    hint = at;
    const [p, q] = [path[Math.max(0, at - 1)]!, path[Math.min(path.length - 1, at + 1)]!];
    const [tx, ty] = [q[0] - p[0], q[1] - p[1]];
    const l = Math.hypot(tx, ty) || 1;
    const [dx, dy] = [x - path[at]![0], y - path[at]![1]];
    return [along[at]! + (dx * tx + dy * ty) / l, ((dy * tx - dx * ty) / l) / (width[at]! / 2)];
  };
  const frac = (v: number): number => v - Math.floor(v);
  const scale = (s: number, v: number): number => { const w = Math.asin(clamp(v, -1, 1)) * 1.9; return Math.max(Math.abs(frac(s / 6.4 + w) - 0.5), Math.abs(frac(s / 6.4 - w) - 0.5)) * 2; };
  const mark = (s: number, v: number): number => Math.abs(frac(s / 25) - 0.5) * 2 / 0.72 + Math.abs(v) / 0.62;
  const green: Ramp = ramp([[0, '#00140a'], [0.3, '#005a34'], [0.58, '#12b56a'], [0.82, '#7df0b0'], [1.05, '#f0fff6']]);
  const hide: Material = (h) => {
    const [s, v] = skin(h.x, h.y);
    const m = mark(s, v);
    if (m < 1) return green(clamp(h.env * 0.85 + 0.1 - 0.2 * step(0.75, 1, scale(s, v))));
    const c = GOLD({ ...h, env: h.env * (1 - 0.42 * step(0.72, 1, scale(s, v))) });
    return m < 1.22 ? mixRgb(c, [40, 18, 2], 0.72) : c;
  };
  const body = g.stroke(path, width);
  const bezel = { form: 'tube', width: 12, height: 10.5, soft: 0.35, bump: (x: number, y: number): number => { const [s, v] = skin(x, y); return 0.75 * (1 - step(0.45, 1, scale(s, v))) * (1 - Math.abs(v) ** 4); } } as const;
  g.put(g.ring(70, 97), { form: 'chamfer', width: 2, height: 1.4 }, enamel('#010805', '#06251a', '#1c6b4a', (x, y) => 0.42 + 0.4 * Math.cos(Math.atan2(y - 120, x - 120) * 48)), 0);
  tube(g, 67, 76, GOLD);
  g.put(body, bezel, hide, 0.75);
  // O aro de ônix passa por cima do corpo onde ele está atrás.
  const front = g.where(-30, -30, 270, 270, (x, y) => { const a = (Math.atan2(x - 120, 120 - y) * 180) / Math.PI; const deg = a < 0 ? a + 360 : a; return deg < 50 ? false : deg > 330 || Math.cos(wave(deg)) > 0; });
  const hoop = (r0: number, r1: number): Mask => g.mix('cut', g.ring(r0, r1), g.grow(g.mix('and', body, front), 0.8));
  g.put(hoop(88, 101), { form: 'tube', width: 6.5, height: 5.6 }, GOLD, 0.8);
  g.put(hoop(91, 98), { form: 'tube', width: 3, height: 1.4 }, JET, 0);
  // A cabeça, vista de cima, e a língua.
  const [hx, hy, deg] = [178, 1, 32];
  const head = (d: string): Pt[][] => turn(flatten(d), deg, 0, 0, 1, 1, hx, hy);
  const spot = (x: number, y: number): V2 => { const p = turn([[[x, y]]], deg, 0, 0, 1, 1, hx, hy)[0]![0]!; return [p[0], p[1]]; };
  const tongue: Material = enamel('#4a0010', '#d3163a', '#ff93a0');
  g.put(g.stroke(spline([spot(24, 0), spot(36, 2), spot(45, -1)]), 2.8), { form: 'tube', width: 1.4, height: 1.4 }, tongue, 0.4);
  for (const s of [-1, 1]) g.put(g.stroke(spline([spot(44, -1), spot(50, s * 3 - 1), spot(57, s * 8 - 1)]), 2), { form: 'tube', width: 1, height: 1 }, tongue, 0.4);
  g.put(g.fill(head('M-20 -8C-14 -9 -11 -17 -2 -18C9 -18 17 -12 24 -8C30 -5 30 5 24 8C17 12 9 18 -2 18C-11 17 -14 9 -20 8Z')), { form: 'tube', width: 13, height: 11, soft: 0.6 }, GOLD, 0.8);
  // As placas da cabeça e o losango de esmeralda.
  for (const s of [-1, 1]) {
    g.put(g.fill(head(`M8 ${s * 3}C13 ${s * 8} 19 ${s * 7} 25 ${s * 2.6}C20 ${s * 1.4} 12 ${s * 1.2} 8 ${s * 3}Z`)), { form: 'tube', width: 3, height: 1.6 }, OLD_GOLD, 0.35);
    g.put(g.fill(head(`M-10 ${s * 12}C-6 ${s * 15.6} 0 ${s * 16} 4 ${s * 14.4}C0 ${s * 12} -5 ${s * 11} -10 ${s * 12}Z`)), { form: 'tube', width: 2, height: 1.2 }, OLD_GOLD, 0.35);
    jewel(g, ...spot(7, s * 10.6), 3.7, RUBY, JET);
    g.put(g.stroke([spot(3.6, s * 10.8), spot(10.4, s * 10.2)], 1.1), { form: 'tube', width: 0.5, height: 0.3 }, JET, 0);
    ball(g, ...spot(24, s * 3.6), 0.9, JET, 0);
  }
  const crest = g.fill(head('M-15 0L-3 -8.4L8 0L-3 8.4Z'));
  g.put(g.grow(crest, 1.7), { form: 'tube', width: 1.5, height: 1.5 }, OLD_GOLD, 0.5);
  g.put(crest, { form: 'chamfer', width: 4, height: 2.6 }, stone(...spot(-3, 0), 10, EMERALD, 6), 0.3);
  g.glint(...spot(-5, -4), 9);
  g.glint(...polar(282, 100), 9, 0.8);
  g.glint(...polar(140, 101), 8, 0.7);
}

// ----- O Sol e a Lua -----

function eclipse(g: Forge): void {
  // Os raios: uma labareda comprida, um raio reto e curto.
  for (let i = 0; i < 17; i++) {
    const a = 4 + i * 10.75;
    const long = i % 2 === 0;
    const [w, R] = long ? [11, 146] : [7, 127];
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      const [x, y] = polar(a + (long ? 4.6 * Math.sin(t * Math.PI * 1.9) * t : 0), 90 + (R - 90) * t);
      const c = (a * Math.PI) / 180;
      const half = w * (long ? (1 - t) ** 0.75 : 1 - t);
      left.push([x - half * Math.cos(c), y - half * Math.sin(c)]);
      right.push([x + half * Math.cos(c), y + half * Math.sin(c)]);
    }
    g.put(g.fill([[...left, ...right.reverse()]]), { form: long ? 'tube' : 'chamfer', width: 6, height: long ? 5 : 4 }, long ? GOLD : ROSE_GOLD, 0.6);
  }
  g.put(g.ring(66, 106), { form: 'tube', width: 6, height: 6 }, GOLD, 0.7);
  // A noite em volta do retrato, com as estrelas.
  g.put(g.ring(75, 99), { form: 'chamfer', width: 1.6, height: -1.4 }, enamel('#04051f', '#141c6a', '#5a6fe6', (x, y) => 0.36 + 0.5 * noise(x * 0.06, y * 0.06) + 0.2 * noise(x * 0.3, y * 0.3)), 0);
  tube(g, 67, 74, GOLD);
  const star = (x: number, y: number, r: number, m: Material, points = 4, inner = 0.34, deg = 0): void => { g.put(g.fill([Array.from({ length: points * 2 }, (_, i) => polar(deg + (i * 180) / points, i % 2 ? r * inner : r, x, y))]), { form: 'chamfer', width: r * 0.5, height: r * 0.34, soft: 0.2 }, m, 0.3); };
  for (let i = 0; i < 9; i++) star(...polar(16 + i * 18.4, 87), i % 2 ? 4.2 : 7.4, SILVER, 4, 0.3);
  for (let i = 0; i < 22; i++) ball(g, ...polar(8 + i * 7.6, 80.5 + 13 * hash(i, 5)), 0.8 + 0.5 * hash(i, 9), PEARL, 0);
  // A lua: madrepérola com crateras, o filete de prata e o fio de diamantes na beira de dentro.
  const crescent = g.mix('cut', g.disc(107, 120, 128), g.disc(151, 120, 109));
  g.put(crescent, { form: 'tube', width: 4, height: 4.4 }, SILVER, 0.9);
  const craters = Array.from({ length: 26 }, (_, i) => { const a = 200 + 140 * hash(i, 1); return [...polar(a, 94 + 38 * hash(i, 2), 112, 120), 2 + 6.5 * hash(i, 3) ** 2] as const; });
  const moon: Ramp = ramp([[0, '#2c3566'], [0.3, '#7f8cc0'], [0.55, '#d3d8ee'], [0.78, '#fbf7f2'], [1.05, '#ffffff']]);
  g.put(g.grow(crescent, -3.6), {
    form: 'tube', width: 26, height: 15, soft: 1,
    bump: (x, y) => craters.reduce((z, [cx, cy, r]) => { const d = Math.hypot(x - cx, y - cy) / r; return z + (d < 1.35 ? r * 0.2 * (d < 1 ? d * d - 1 : 0) + r * 0.09 * Math.exp(-(((d - 1.08) / 0.16) ** 2)) : 0); }, (noise(x * 0.16, y * 0.16) - 0.5) * 1.6 + (noise(x * 0.9, y * 0.9) - 0.5) * 0.24),
  }, (h) => { const c = moon(clamp(0.5 - h.ny * 0.44 - h.nx * 0.42 + 0.24 * step(0.8, 1.1, h.env))); const tide = clamp((h.x - 60) / 130); return mixRgb(c, [70, 84, 190], 0.34 * tide); }, 0.2);
  // As estrelas penduradas nas pontas da lua, e a grande no encontro dos dois.
  for (const [x, y, r] of [[186, 6, 15], [186, 234, 11]] as const) {
    star(x, y, r + 2.6, GOLD, 4, 0.36);
    g.put(g.fill([Array.from({ length: 8 }, (_, i) => polar(i * 45, i % 2 ? r * 0.34 : r, x, y))]), { form: 'chamfer', width: 5, height: 3 }, stone(x, y, r * 0.7, DIAMOND, 8), 0.3);
    g.glint(x, y, r * 1.5);
  }
  g.glint(22, 62, 12, 0.9);
  g.glint(248, 112, 9, 0.8);
}

// ----- As Rosas -----

const petal = (x: number, y: number, R: number): Material => {
  const c: Ramp = ramp([[0, '#1d0006'], [0.26, '#6e0018'], [0.5, '#c30f30'], [0.74, '#f4506a'], [1, '#ffd2d4']]);
  return (h) => {
    const d = Math.hypot(h.x - x, h.y - y) / R;
    const rim = step(3, 0.4, h.inside) * 0.2;
    return c(clamp(0.16 + d * 0.3 - h.ny * 0.36 - h.nx * 0.24 + rim + (noise(h.x * 1.3, h.y * 1.3) - 0.5) * 0.05 + 0.2 * step(0.9, 1.15, h.env)));
  };
};
function rose(g: Forge, x: number, y: number, R: number, turned = 0): void {
  const leaf = 'M-0.42 0.2C-0.98 -0.18 -0.86 -0.86 -0.3 -0.96C-0.12 -0.99 -0.04 -0.93 0.06 -0.97C0.7 -1.02 1 -0.24 0.42 0.2Z';
  const lip: Ramp = ramp([[0, '#8d0a24'], [0.4, '#e0314f'], [0.7, '#ff8794'], [1, '#fff0ee']]);
  for (const [k, n, off] of [[1, 5, 0], [0.79, 5, 34], [0.6, 4, 12], [0.42, 3, 50], [0.26, 3, 105]] as const) {
    for (let i = 0; i < n; i++) {
      const deg = turned + off + (i * 360) / n + 12 * (hash(i, n + 1) - 0.5);
      const size = R * k * (0.94 + 0.1 * hash(i, 7));
      const m = g.fill(turn(flatten(leaf), deg, 0, 0, size, size, x, y));
      g.put(m, { form: 'tube', width: size * 0.42, height: R * 0.12, soft: 0.7 }, petal(x, y, size * 1.08), 0.85);
      // A beira da pétala dobra para fora e pega a luz.
      const inner = g.fill(turn(flatten(leaf), deg - 5, 0, 0, size * 0.87, size * 0.87, x, y));
      g.put(g.mix('cut', m, inner), { form: 'tube', width: size * 0.07, height: size * 0.06, soft: 0.3 }, (h) => lip(clamp(0.4 - h.ny * 0.42 - h.nx * 0.28 + 0.2 * step(0.8, 1.1, h.env))), 0);
    }
  }
  g.put(g.disc(x, y, R * 0.09), { form: 'tube', width: R * 0.09, height: R * 0.07 }, petal(x, y, R * 0.6), 0.8);
}
function rosas(g: Forge): void {
  const strand = (phase: number, from: number, to: number, w: number): void => {
    const p: Pt[] = [];
    for (let a = from; a <= to; a += 1.5) p.push(polar(a, 90 + 8 * Math.sin((a / 360) * Math.PI * 2 * 7 + phase) + 1.6 * Math.sin((a / 360) * Math.PI * 2 * 3)));
    g.put(g.stroke(p, p.map((_, i) => w * (0.86 + 0.18 * Math.sin(i * 0.33 + phase)))), { form: 'tube', width: w / 2, height: w * 0.46, bump: (x, y) => (noise(x * 0.8, y * 0.8) - 0.5) * 0.6 }, GOLD, 0.7);
  };
  const thorn = (a: number, r: number, lean: number, s = 1): void => { g.put(g.fill([[polar(a - 4.6, r), polar(a - 1.4 + lean * 0.4, r + 11 * s), polar(a + lean, r + 24 * s), polar(a + 2.6 + lean * 0.3, r + 9 * s), polar(a + 4.6, r)]]), { form: 'chamfer', width: 4, height: 4 }, GOLD, 0.6); };
  for (const [a, l, s] of [[18, 6, 0.9], [44, -6, 1.1], [68, 6, 0.9], [92, -5, 1.15], [198, 6, 0.8], [222, -6, 1.1], [246, 6, 1], [268, -5, 1.15], [352, -6, 0.9]] as const) thorn(a, 92, l, s);
  tube(g, 67, 77, GOLD);
  strand(0, 0, 360, 9.5);
  strand(Math.PI, 0, 360, 9.5);
  const leafy = enamel('#021a0e', '#0d6a3c', '#6fe0a0');
  const leaf = (x: number, y: number, s: number, deg: number): void => {
    const place = (d: string): Pt[][] => turn(flatten(d), deg, 0, 0, s, s, x, y);
    const m = g.fill(place('M0 6C-12 -2 -16 -18 -10 -30C-7 -37 -2 -42 0 -48C2 -42 7 -37 10 -30C16 -18 12 -2 0 6Z'));
    g.put(m, { form: 'tube', width: 2.2, height: 2.2 }, GOLD, 0.65);
    g.put(g.grow(m, -1.7), { form: 'tube', width: 8 * s, height: 4 }, leafy, 0);
    g.put(g.stroke(place('M0 4L0 -42')[0]!, [2, 0.8]), { form: 'tube', width: 0.9, height: 0.9 }, GOLD, 0);
    for (const k of [-6, -15, -24, -32]) for (const q of [-1, 1]) g.put(g.stroke(place(`M0 ${k}L${q * 9} ${k - 7}`)[0]!, [1.2, 0.5]), { form: 'tube', width: 0.5, height: 0.5 }, GOLD, 0);
  };
  // Dois ramos em diagonal: o grande no alto, à esquerda; o menor embaixo, à direita.
  for (const [x, y, s, d] of [[20, 70, 0.9, -108], [30, 88, 0.86, -152], [74, 22, 0.9, -6], [100, 22, 0.86, 50], [22, 30, 0.92, -66], [40, 18, 0.9, -34], [216, 164, 0.84, 72], [222, 192, 0.86, 112], [196, 216, 0.84, 172], [176, 222, 0.74, 214]] as const) leaf(x, y, s, d);
  rose(g, 22, 78, 25, 10);
  rose(g, 84, 20, 25, 40);
  rose(g, 43, 38, 37, 0);
  rose(g, 217, 170, 23, 25);
  rose(g, 191, 200, 30, 5);
  // Os botões e o orvalho.
  for (const [x, y] of [[29, 27], [60, 52], [201, 190], [77, 12], [224, 178]] as const) { ball(g, x, y, 1.9, PEARL, 0.4); }
  for (const a of [30, 56, 80, 208, 234, 257]) jewel(g, ...polar(a, 90), 4, RUBY, GOLD);
  g.glint(36, 20, 9, 0.7);
  g.glint(...polar(80, 100), 9, 0.8);
}

// ----- A Ametista -----

const VIOLET: Ramp = ramp([[0, '#12032c'], [0.2, '#35108a'], [0.42, '#6d2be0'], [0.62, '#a566ff'], [0.82, '#dbb8ff'], [1, '#ffffff']]);
/** Um prisma de ametista: três faces à vista e as três da ponta, claro onde nasce e fundo na ponta. */
function prism(g: Forge, a: number, r0: number, r1: number, w: number, lean: number, seed: number): void {
  const [bx, by] = polar(a, r0);
  const [tx, ty] = polar(a + lean, r1);
  const L = Math.hypot(tx - bx, ty - by);
  const [ux, uy] = [(tx - bx) / L, (ty - by) / L];
  const P = (v: number, u: number): Pt => [bx + ux * u - uy * v * w, by + uy * u + ux * v * w];
  const [k1, k2, tip] = [-0.42 + 0.3 * hash(seed, 1), 0.3 + 0.3 * hash(seed, 2), -0.35 + 0.7 * hash(seed, 3)];
  const [sl, sc, sr] = [L - w * (1.5 + 0.5 * hash(seed, 4)), L - w * (1 + 0.4 * hash(seed, 5)), L - w * (1.4 + 0.7 * hash(seed, 6))];
  const sm = (sc + sr) / 2 - w * 0.3;
  const all: Pt[] = [P(-1, 0), P(-1, sl), P(tip, L), P(1, sr), P(1, 0)];
  g.put(g.fill([all]), { form: 'chamfer', width: 1, height: 0.6 }, flat('#1a0840'), 0.75);
  // A luz do estúdio em cada face, pela direção para onde ela olha.
  const face = (points: Pt[], v: number, up: number): void => {
    const [nx, ny] = [-uy * v + ux * up, ux * v + uy * up];
    const base = 0.4 + 0.34 * (-nx * 0.56 - ny * 0.8);
    g.put(g.fill([points]), { form: 'chamfer', width: 0.9, height: 0.5, soft: 0.2 }, (h) => {
      const [px, py] = [h.x - bx, h.y - by];
      const u = (px * ux + py * uy) / L;
      const across = (-px * uy + py * ux) / w;
      const veil = (noise(across * 5 + seed * 9, u * 2.4) - 0.5) * 0.2 + (noise(h.x * 0.35 + seed, h.y * 0.35) - 0.5) * 0.1;
      const core = 0.5 * (1 - clamp(u * 1.35)) ** 1.6;
      const edge = 0.34 * step(1.1, 0.25, h.inside);
      const flash = 0.36 * step(0.09, 0.02, Math.abs(across * 0.5 + u * 0.8 - 0.42 - 0.2 * hash(seed, 8))) * (v < 0.2 ? 1 : 0.3);
      return VIOLET(clamp(base + veil + core + edge + flash));
    }, 0);
  };
  face([P(-1, 0), P(-1, sl), P(k1, sc), P(k1, 0)], -0.85, 0);
  face([P(k1, 0), P(k1, sc), P(k2, sm), P(k2, 0)], 0.05, 0);
  face([P(k2, 0), P(k2, sm), P(1, sr), P(1, 0)], 0.9, 0);
  face([P(-1, sl), P(tip, L), P(k1, sc)], -0.7, 0.55);
  face([P(k1, sc), P(tip, L), P(k2, sm)], 0.05, 0.75);
  face([P(k2, sm), P(tip, L), P(1, sr)], 0.75, 0.5);
}
function ametista(g: Forge): void {
  // Três fileiras, de trás para a frente. Os maiores sobem à esquerda e descem à direita: a coroa é torta de propósito.
  const reach = (a: number): number => { const t = (a * Math.PI) / 180; return 121 + 18 * Math.cos(t + 0.62) + 13 * Math.cos(2 * (t + 0.62)); };
  for (const [n, k, w, from] of [[17, 1, 12.5, 4], [21, 0.86, 10, 12], [25, 0.72, 7.5, 2]] as const) {
    for (let i = 0; i < n; i++) {
      const a = from + (i * 360) / n + 7 * (hash(i, n) - 0.5);
      const R = (90 + (reach(a) - 90) * k * (0.78 + 0.5 * hash(i, n + 3)));
      prism(g, a, 78, Math.min(R + 10, 145), w * (0.75 + 0.5 * hash(i, n + 1)), 9 * (hash(i, n + 2) - 0.5), i * 7 + n);
    }
  }
  // O aro de ônix e prata, com a veia de luz.
  g.put(g.ring(67, 90), { form: 'tube', width: 5, height: 5.4 }, SILVER, 0.85);
  g.put(g.ring(73.5, 85.5), { form: 'chamfer', width: 1.4, height: -1 }, (h) => {
    const t = Math.atan2(h.y - 120, h.x - 120);
    const r = Math.hypot(h.x - 120, h.y - 120) - 79.5;
    const vein = Math.exp(-(((r - 3.2 * Math.sin(t * 7 + 1.4 * Math.sin(t * 3))) / 1.1) ** 2)) + 0.5 * Math.exp(-(((r + 3 * Math.sin(t * 11 + 2)) / 0.7) ** 2));
    return mixRgb(JET(h), VIOLET(0.95), clamp(vein));
  }, 0);
  for (const a of [0, 90, 270]) jewel(g, ...polar(a, 79.5), 6.4, AMETHYST, SILVER, 10);
  g.glint(...polar(326, 128), 13);
  g.glint(...polar(142, 124), 11, 0.9);
  g.glint(...polar(48, 112), 8, 0.8);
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

const MOLDURAS = { 'moldura-borboleta': borboleta, 'moldura-serpente': serpente, 'moldura-eclipse': eclipse, 'moldura-rosas': rosas, 'moldura-ametista': ametista } as const;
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
