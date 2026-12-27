/**
 * Humano 8, o Arquimago (faixa 4). De frente, no alto da escadaria de um templo: o capuz fundo de onde não se vê rosto nenhum, só a
 * sombra, e o manto longo de marfim acinzentado, a estola bordada de espirais e o medalhão de ouro no peito. A mão direita se ergue de
 * palma para cima, com a centelha girando sobre ela, e a boca larga da manga cai do punho; a esquerda pende dentro da outra manga. Atrás,
 * os anéis arcanos de ouro, enormes, como as rodas de um relógio: o aro de dentes, o das marcas com os glifos e as engrenagens menores dos
 * lados. Longe, as colunas do templo na penumbra. Família de cor: marfim e ouro sobre a pedra azul-ardósia.
 *
 * A luz é a centelha, perto e quente, da direita; os anéis acendem as beiras por trás. O lado de cá da lã fica no frio do templo.
 */
import { between, blurs, f, group, inCalmZone, rng, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, mix, move, place, radial, ramp, ribbon, spine, type Matrix } from '../egito/comum.ts';
import { barrel, disc, dome, fabric, forge, rod, type Height, type Metal, type Scene } from '../armadura.ts';
import { clay, flesh, type Clay } from '../escultura.ts';
import { type Vec } from '../pelo.ts';

const P = 'h08';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const pleat = (t: number): number => (Math.cos(t) ** 2 + 0.035) ** 0.4;
const RING: Pt = [150, 176];
const SPARK: Pt = [235, 160];

// ---- as luzes: a centelha perto, os anéis por trás e o azul-ardósia do templo
const SCENE: Scene = {
  sky: [0.27, 0.28, 0.34],
  ground: [0.2, 0.17, 0.16],
  horizon: 0.55,
  windows: [
    { dir: [0.66, -0.36, 0.62], wide: 0.86, color: [1, 0.76, 0.42] },
    { dir: [-0.72, -0.36, 0.46], wide: 0.9, color: [0.46, 0.49, 0.64] },
  ],
  glows: [{ at: [SPARK[0], SPARK[1], 38], color: [11, 7.4, 3], reach: 66, hard: 2.4 }, { at: [RING[0], RING[1], -24], color: [4, 2.7, 1.1], reach: 60, hard: 2 }],
};
const GOLD: Metal = { tint: [1.1, 0.7, 0.21], matte: 0.12, own: 0.6 };
const BROCADE: Metal = { tint: [0.86, 0.5, 0.12], matte: 0.56, own: 0.5 };

/** Espiral de Arquimedes com `turns` voltas, do centro para fora, girada `rot` radianos. */
function spiral(cx: number, cy: number, r: number, turns = 2.2, rot = 0): string {
  return Array.from({ length: 57 }, (_, k) => { const t = k / 56; const a = rot + t * turns * Math.PI * 2; return `${k ? 'L' : 'M'}${f(cx + Math.cos(a) * r * t)} ${f(cy + Math.sin(a) * r * t)}`; }).join('');
}

/** Um glifo do anel: espiral, triângulo com ponto, cruz em losango ou o olho, conforme `kind`. */
function glyph(kind: number, x: number, y: number, s: number, rot: number): string {
  const [c, sn] = [Math.cos(rot), Math.sin(rot)];
  const p = (u: number, v: number): string => `${f(x + u * c - v * sn)} ${f(y + u * sn + v * c)}`;
  if (kind % 4 === 0) return spiral(x, y, s, 1.8, rot);
  if (kind % 4 === 1) return `M${p(0, -s)}L${p(s * 0.9, s * 0.7)}L${p(-s * 0.9, s * 0.7)}ZM${p(0.5, 0.1)}L${p(-0.5, 0.1)}`;
  if (kind % 4 === 2) return `M${p(-s, 0)}L${p(0, -s)}L${p(s, 0)}L${p(0, s)}ZM${p(-s * 0.5, 0)}L${p(s * 0.5, 0)}M${p(0, -s * 0.5)}L${p(0, s * 0.5)}`;
  return `M${p(-s, 0)}Q${p(0, -s)} ${p(s, 0)}Q${p(0, s)} ${p(-s, 0)}M${p(0.7, 0)}L${p(-0.7, 0)}`;
}

function draw() {
  const r = rng(808);
  const zones = calm(P, '#080a10', 0.94, false, 'vmc');
  const dust = film(`${P}-grao`, 8, 0.12);
  const smith = forge(P, { scene: SCENE, metal: GOLD, from: 338, dent: 0.14, gold: ['#fff4cc', '#eeb850', '#7a4a14'], stone: ['#fff6d8', '#f0a830', '#5a2c06'] });
  const { plate, gold } = smith;
  let defs0 = '';
  const soft = (d: string, c: string, o: number, blur: string): string => el(d, `fill="${c}" fill-opacity="${o}" filter="url(#${P}-${blur})"`);
  const line = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
  const put = (m: Matrix, x: number, y: number): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  /** O galão: uma fita de ouro com a espiral bordada, que segue a dobra do pano. */
  const braid = (pts: readonly Pt[], w: number, o: { gap?: number; z?: number; from?: number; to?: number } = {}): string => {
    const ks = spine(pts, 64);
    const tape = plate(ribbon(ks, () => w), { form: rod(ks, () => w * 1.7, 0.5), bevel: 0.8, lip: 0.9, z: o.z ?? 16, step: 1, drop: 0.8, fall: [0, 1.2] });
    const long = ks.slice(1).reduce((s, k, i) => s + Math.hypot(k.p[0] - ks[i]!.p[0], k.p[1] - ks[i]!.p[1]), 0);
    const n = o.gap === 0 ? 0 : Math.round(long / (o.gap ?? w * 3));
    let [d, done, i] = ['', 0, 0];
    ks.forEach((k, j) => {
      if (!j) return;
      const q = ks[j - 1]!;
      const step = Math.hypot(k.p[0] - q.p[0], k.p[1] - q.p[1]);
      for (; i < n && ((i + 0.5) / n) * long <= done + step; i++) { const u = (i + 0.5) / n; if (u < (o.from ?? 0) || u > (o.to ?? 1)) continue; const t = (u * long - done) / step; d += spiral(q.p[0] + (k.p[0] - q.p[0]) * t, q.p[1] + (k.p[1] - q.p[1]) * t, w * 0.68, 1.5, i * 1.1); }
      done += step;
    });
    return tape + el(d, 'fill="none" stroke="#3a1c04" stroke-width=".75" stroke-linecap="round"') + el(d, 'fill="none" stroke="#ffe9a8" stroke-width=".35" stroke-opacity=".8" transform="translate(.3 .4)"');
  };

  // ---- os anéis arcanos: o aro de dentes, o das marcas e as engrenagens
  const [rx, ry] = RING;
  const at = (a: number, d: number, c: Pt = RING): Pt => [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d];
  const hole = (c: Pt, d: number): string => move(disc(0, 0, d), [-1, 0, 0, 1, c[0], c[1]]);
  const hoop = (c: Pt, r0: number, r1: number, high: number): Height => { const [mid, half] = [(r0 + r1) / 2, (r1 - r0) / 2 + 0.6]; return (x, y) => high * Math.sqrt(Math.max(0, 1 - ((Math.hypot(x - c[0], y - c[1]) - mid) / half) ** 2)); };
  const cog = (c: Pt, r1: number, teeth: number, h: number, rot: number): string => { const pts: Pt[] = []; for (let i = 0; i < teeth; i++) { const a = rot + (i / teeth) * Math.PI * 2; const q = (Math.PI * 2) / teeth; pts.push(at(a, r1, c), at(a + q * 0.1, r1 + h, c), at(a + q * 0.42, r1 + h, c), at(a + q * 0.52, r1, c)); for (let k = 1; k < 4; k++) pts.push(at(a + q * (0.52 + 0.12 * k), r1, c)); } return line(pts) + 'Z'; };
  const RINGS: Metal = { tint: [0.92, 0.56, 0.16], matte: 0.16, own: 0.6 };
  const gear = (c: Pt, rad: number, teeth: number, rot: number): string => {
    let spokes = '';
    for (let i = 0; i < 5; i++) { const a = rot + (i / 5) * Math.PI * 2; const w = rad * 0.075; const [p, q] = [at(a, rad * 0.2, c), at(a, rad * 0.78, c)]; const [nx, ny] = [-Math.sin(a) * w, Math.cos(a) * w]; spokes += `M${f(p[0] + nx)} ${f(p[1] + ny)}L${f(q[0] + nx * 1.5)} ${f(q[1] + ny * 1.5)}L${f(q[0] - nx * 1.5)} ${f(q[1] - ny * 1.5)}L${f(p[0] - nx)} ${f(p[1] - ny)}Z`; }
    return plate(spokes, { metal: RINGS, form: () => 0, bevel: 0.7, z: -30, step: 1.1, drop: 0.7 }) + plate(cog(c, rad, teeth, rad * 0.17, rot) + hole(c, rad * 0.72), { metal: RINGS, form: hoop(c, rad * 0.72, rad * 1.17, 2.4), bevel: 0.8, lip: 0.9, z: -28, step: 1.2, drop: 0.8 }) + plate(disc(c[0], c[1], rad * 0.26) + hole(c, rad * 0.1), { metal: RINGS, form: dome(c, [rad * 0.3, rad * 0.3], 3), bevel: 0.7, z: -26, step: 1, drop: 0.7 });
  };
  let marks = '';
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; const l = i % 6 === 0 ? 7 : 3.4; const [p, q] = [at(a, 118), at(a, 118 - l)]; marks += `M${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}`; }
  let glyphs = '';
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.1; const [x, y] = at(a, 104); glyphs += glyph(i, x, y, 5, a + Math.PI / 2); }
  const arc = (a0: number, a1: number, d: number): Pt[] => Array.from({ length: 21 }, (_, i) => at(a0 + ((a1 - a0) * i) / 20, d));
  const arcs = [[-2.36, -0.94], [0.42, 1.1], [2.06, 2.84]].map(([a, b]) => ribbon(spine(arc(a!, b!, 132), 40), () => 1.3)).join('') + disc(rx, ry, 132.4) + hole(RING, 131.8);
  const thread = el(marks + disc(rx, ry, 120) + disc(rx, ry, 116.6) + glyphs, 'fill="none" stroke="#ffd98a" stroke-width="1"');
  const wheel = plate(cog(RING, 87, 48, 6, 0) + hole(RING, 80), { metal: RINGS, form: hoop(RING, 80, 93, 3.4), bevel: 1, lip: 0.9, z: -20, step: 1.4, drop: 0.9 }) + el(disc(rx, ry, 83.6), 'fill="none" stroke="#2a1404" stroke-width=".9" stroke-opacity=".7"') + el(disc(rx, ry, 74), 'fill="none" stroke="#ffd98a" stroke-width=".9" stroke-opacity=".7"');
  const rings =
    `<g filter="url(#${P}-b3)" opacity=".8">${thread}${el(arcs, 'fill="#ffb648"')}</g>` + `<g opacity=".86">${thread}</g>` + el(arcs, 'fill="#fff0c4"') + `<circle cx="${rx}" cy="${ry}" r="88" fill="none" stroke="#ffae40" stroke-width="16" stroke-opacity=".3" filter="url(#${P}-b6)"/>` + wheel + gear([50, 254], 24, 14, 0.2) + gear([41, 303], 14, 10, 0.1) + gear([252, 284], 19, 12, 0.5);

  // ---- o templo: colunas de ardósia e a escadaria
  const column = (x: number, w: number, top: number, dim: number): string => {
    const s = x < 150 ? 1 : -1;
    const n = 7;
    let out = `<rect x="${f(x - w / 2)}" y="${top}" width="${w}" height="${382 - top}" fill="#0d1018"/>`;
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * 2 - 1;
      const [cx, fw] = [x + Math.sin((t * Math.PI) / 2.15) * w * 0.5, (w / n) * Math.cos((t * Math.PI) / 2.4) * 0.92];
      const lit = clamp(0.5 + 0.56 * t * s) ** 1.6 * dim;
      out += `<rect x="${f(cx - fw / 2)}" y="${top}" width="${f(fw)}" height="${382 - top}" fill="${mix('#141822', '#66687a', lit)}"/><rect x="${f(cx - fw / 2 + (s > 0 ? 0 : fw * 0.55))}" y="${top}" width="${f(fw * 0.45)}" height="${382 - top}" fill="#05070c" fill-opacity=".6"/><rect x="${f(cx + (s > 0 ? fw * 0.34 : -fw * 0.44))}" y="${top}" width="${f(fw * 0.1)}" height="${382 - top}" fill="#ffd9a0" fill-opacity="${f(0.45 * lit)}"/>`;
    }
    const slab = (y: number, h: number, e: number): string => `<rect x="${f(x - w / 2 - e)}" y="${y}" width="${f(w + e * 2)}" height="${h}" fill="url(#${P}-laje-${s > 0 ? 'e' : 'd'})" fill-opacity="${dim}"/><rect x="${f(x - w / 2 - e)}" y="${y + h - 1.4}" width="${f(w + e * 2)}" height="1.4" fill="#04060a" fill-opacity=".8"/><rect x="${f(x - w / 2 - e)}" y="${y}" width="${f(w + e * 2)}" height=".7" fill="#ffdca8" fill-opacity="${f(0.3 * dim)}"/>`;
    return out + slab(top - 7, 7, 2.6) + slab(top - 15, 8, 5) + slab(374, 9, 3);
  };
  let steps = '';
  for (let k = 0; k < 4; k++) { const y = 380 + k * 11; steps += `<rect y="${y}" width="300" height="11" fill="${mix('#22242e', '#12141b', k / 3)}"/><rect y="${y}" width="300" height="2.6" fill="url(#${P}-quina)" fill-opacity="${f(0.8 - k * 0.16)}"/><rect y="${y + 9.6}" width="300" height="1.4" fill="#04050a" fill-opacity=".8"/>`; }
  const temple = `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` + column(74, 17, 96, 0.5) + column(226, 17, 96, 0.5) + column(24, 30, 70, 0.8) + column(276, 30, 70, 0.8) + steps + `<rect width="300" height="420" fill="url(#${P}-brilho)" style="mix-blend-mode:screen"/><rect width="300" height="420" filter="url(#${P}-pedra-g)" style="mix-blend-mode:overlay" opacity=".2"/>`;

  // ---- o manto: justo nos ombros, preso na cinta, e daí em pregas até o chão
  const HW = ramp([[176, 34], [190, 42], [214, 45], [240, 43], [256, 41], [280, 48], [320, 60], [370, 74], [430, 90]]);
  const flank = (s: 1 | -1): Pt[] => Array.from({ length: 27 }, (_, i): Pt => { const y = 172 + i * 9.8; return [150 + s * (HW(y) + Math.sin(y / 19 + s) * 1.4 * clamp((y - 280) / 40)), y]; });
  const ROBE = line([...flank(-1), ...flank(1).reverse()]) + 'Z';
  const U = (x: number, y: number): number => (x - 150) / HW(y);
  const ply = (u: number, v: number): number => u * 7.6 + 1.3 * Math.sin(u * 3.4 + 0.6) + Math.sin(v * 2.8 + u * 2) * 0.5 + 0.4;
  const chest = (u: number, y: number): number => u * 6.2 + 0.4 + 0.5 * Math.sin(u * 4 + y / 30);
  const inRobe = (x: number, y: number): readonly [number, number] => { const u = U(x, y); if (y < 256) return [pleat(chest(u, y)), 1.4 + 1.4 * clamp((y - 200) / 40)]; const v = clamp((y - 256) / 150); return [pleat(ply(u, v)), 2.2 + 11 * v]; };
  const robe = fabric({
    id: `${P}-manto`, d: ROBE, box: [58, 170, 242, 430], scene: SCENE,
    height: (x, y) => { const u = U(x, y); const [p, a] = inRobe(x, y); const v = clamp((y - 256) / 150); return p * a + (y > 256 ? pleat(u * 15 + v) * (1 + 2.6 * v) : 0) + Math.cos(clamp(u, -1.1, 1.1) * 1.45) * (15 + 10 * v); },
    tint: (x, y) => {
      const p = clamp(inRobe(x, y)[0] * 1.9 - 0.75);
      const low = clamp((y - 256) / 150);
      const k = (0.44 + 0.56 * p) * (1 - 0.26 * low) * (0.5 + 0.5 * clamp((y - 188) / 20)) * (1 - 0.5 * clamp((x - 178) / 24) * clamp((y - 292) / 24));
      const c = blend([0.62, 0.57, 0.54], [1.12, 1.03, 0.86], p);
      return [c[0] * k, c[1] * k, c[2] * k];
    },
    step: 1.9, tones: 11, haze: `${P}-pano`,
  });
  defs0 += robe.defs;

  // ---- a estola: duas faixas de brocado, um tom abaixo do manto, com as espirais bordadas
  const stole = ([-1, 1] as const).map((s) => {
    const mid = (y: number): number => 150 + s * (8.6 + 5.4 * clamp((y - 200) / 220) + 5 * clamp((206 - y) / 30));
    const w = (y: number): number => 5.6 + 2.6 * clamp((y - 200) / 220);
    const ys = Array.from({ length: 27 }, (_, i) => 176 + i * 9.8);
    const d = line([...ys.map((y): Pt => [mid(y) - w(y), y]), ...ys.map((y): Pt => [mid(y) + w(y), y]).reverse()]) + 'Z';
    let sp = '';
    for (let y = 222, i = 0; y < 420; y += 14.6, i++) { if (y > 246 && y < 268) continue; sp += spiral(mid(y), y, w(y) * 0.72, 2, i * 1.3 + (s > 0 ? 1.5 : 0)); }
    return plate(d, { metal: BROCADE, form: (x, y) => 4 - ((x - mid(y)) / w(y)) ** 2 * 1.6 + Math.sin(y / 13 + s) * 0.9, bevel: 1, trim: 0.9, z: 18, step: 1.2, drop: 0.9 }) + el(sp, 'fill="none" stroke="#1c0c02" stroke-width="1.7" stroke-opacity=".8" transform="translate(-.2 .7)"') + el(sp, 'fill="none" stroke="#ffd884" stroke-width="1" stroke-linecap="round"');
  }).join('');

  // ---- a cinta de ouro e os cordões com as borlas
  const belt = braid([[108, 252], [126, 258.6], [150, 261], [174, 258.6], [192, 252]], 5.4, { gap: 10 });
  const tassel = (s: 1 | -1): string => {
    const x = 150 + s * 26;
    const ks = spine([[x, 262], [x + s * 3, 280], [x + s * 1, 300], [x + s * 2, 314]], 40);
    const twist = ks.filter((_, i) => i % 2 === 0).map((k) => { const [a, b] = [[k.p[0] + k.n[0] * 1.3 - k.t[0] * 0.9, k.p[1] + k.n[1] * 1.3 - k.t[1] * 0.9], [k.p[0] - k.n[0] * 1.3 + k.t[0] * 0.9, k.p[1] - k.n[1] * 1.3 + k.t[1] * 0.9]]; return `M${f(a[0]!)} ${f(a[1]!)}L${f(b[0]!)} ${f(b[1]!)}`; }).join('');
    const [c, top] = [x + s * 2, 318];
    const threads = [-3.4, -2, -0.7, 0.7, 2, 3.4].map((t) => `M${f(c + t * 0.62)} ${top + 4}L${f(c + t * 1.3)} ${top + 21}`).join('');
    return plate(ribbon(ks, () => 1.5), { form: rod(ks, () => 2), bevel: 0.5, z: 20, step: 0.9, drop: 0.8 }) + el(twist, 'fill="none" stroke="#3a1c04" stroke-width=".7" stroke-opacity=".85"') +
      plate(`M${f(c - 2.6)} ${top}C${f(c - 3.6)} ${top + 8} ${f(c - 4.6)} ${top + 15} ${f(c - 5)} ${top + 21.4}Q${f(c)} ${top + 24} ${f(c + 5)} ${top + 21.4}C${f(c + 4.6)} ${top + 15} ${f(c + 3.6)} ${top + 8} ${f(c + 2.6)} ${top}Z`, { form: (a) => -((a - c) ** 2) / 7, bevel: 0.6, z: 20, step: 0.8, drop: 0.8 }) + el(threads, 'fill="none" stroke="#3a1c04" stroke-width=".6" stroke-opacity=".8"') + plate(`M${f(c - 3.4)} ${top + 2}L${f(c + 3.4)} ${top + 2}L${f(c + 3.8)} ${top + 5}L${f(c - 3.8)} ${top + 5}Z`, { form: (a) => -((a - c) ** 2) / 5, bevel: 0.6, z: 22, step: 0.8, drop: 0.7 }) + gold(disc(c, 316.4, 3.2), 0.8);
  };
  const cords = tassel(-1) + tassel(1);

  // ---- as mangas: o pano assenta no braço e cai solto abaixo dele
  const cloth = (id: string, d: string, box: readonly [number, number, number, number], o: { t: (x: number, y: number) => number; arm: Height; depth: (y: number) => number; dim: (x: number, y: number) => number; step?: number; low?: number }): string => {
    const taut = (x: number, y: number): number => clamp(o.arm(x, y) / 8);
    const art = fabric({
      id: `${P}-${id}`, d, box, scene: SCENE,
      height: (x, y) => { const k = taut(x, y); return Math.max(0, o.arm(x, y)) * 1.5 + (pleat(o.t(x, y)) * o.depth(y) * 0.6 + pleat(o.t(x, y) * 2.3 + y / 37) * 0.9) * (1 - 0.72 * k); },
      tint: (x, y) => { const p = clamp(pleat(o.t(x, y)) * 1.9 - 0.75); const low = o.low ?? 0.44; const k = Math.max(low + (1 - low) * p, 0.8 * taut(x, y)) * o.dim(x, y); const c = blend([0.62, 0.57, 0.54], [1.14, 1.05, 0.88], p); return [c[0] * k, c[1] * k, c[2] * k]; },
      step: o.step ?? 1.6, tones: 11, haze: `${P}-linho`,
    });
    defs0 += art.defs;
    return art.body;
  };
  const SL = 'M121 178C104 181 91 192 85 212C77 238 72 270 68.6 303C67.6 309 68.6 313.6 72 315.6C84 321.4 104 321.6 116.6 315C120.8 296 117.4 276 119.4 254C121 236 117.8 208 121 178Z';
  const sleeveL = cloth('manga-e', SL, [66, 176, 123, 322], { t: (x, y) => ((x - 100 + (y - 200) * 0.07) / (13 + (y - 190) * 0.05)) * 2.9 + 0.7 + Math.sin(y / 31) * 0.5, arm: (x, y) => barrel([106, 194], [96, 252], 13, 11)(x, y) * clamp((262 - y) / 40), depth: (y) => 3 + 6 * clamp((y - 210) / 80), dim: (x, y) => 0.94 - 0.34 * clamp((94 - x) / 26) - 0.2 * clamp((y - 280) / 40) });
  // A manga erguida: do ombro ao cotovelo, do cotovelo ao punho, e a boca que cai.
  const SR = 'M178 177C194 178.6 205.4 188 209.4 203C211.4 211 211.6 218.6 211.4 226C214.6 219.6 218 212.8 221.6 206C223 216 224 226 226.4 237C230 256 236 279 245.6 302C239 305.4 233 302.6 227.6 304.6C221 306.6 215.6 300 209.6 299C202.6 297.4 200.4 289 195.6 282C189 272 186.6 258 184 244C181 226 179.4 200 178 177Z';
  const MOUTHR = 'M221.6 206C226.6 210.4 234 211 240 207.4C247 216 252.4 231 255 249C257.6 268 255.4 287 245.6 302C236 279 230 256 226.4 237C224 226 223 216 221.6 206Z';
  const hang = (x: number, y: number): number => (x - 224 - (y - 210) * 0.27) / 4.4 + 0.5 * Math.sin(y / 31 + x / 30);
  const UPPER = barrel([192, 192], [203, 250], 14, 12);
  const FORE = barrel([202, 252], [227, 214], 11.5, 9);
  /** Quanto o ponto está abaixo do antebraço, onde o pano já cai solto. */
  const below = (x: number, y: number): number => clamp((y - (252 - (x - 202) * 1.5)) / 30);
  const sleeveR = cloth('manga-d', SR, [175, 175, 248, 308], {
    t: hang, arm: (x, y) => Math.max(UPPER(x, y) * (1 - 0.7 * below(x, y)), FORE(x, y) * (1 - 0.5 * below(x, y))), depth: (y) => 1.2 + 5.4 * clamp((y - 236) / 46), low: 0.5,
    dim: (x, y) => (1 - 0.4 * clamp((y - 268) / 40)) * (1 - 0.6 * Math.exp(-(((x - 212) / 5) ** 2) - ((y - 230) / 9) ** 2)) * (1 - 0.34 * Math.exp(-(((x - 196 - (y - 236) * 0.1) / 4) ** 2)) * clamp((y - 240) / 20)),
  });
  const lining = el(MOUTHR, `fill="url(#${P}-forro)"`) + el('M230 230C234 252 239 272 246 291M239 221C244.6 238 248 257 249 277', `fill="none" stroke="#05060a" stroke-width="2.6" stroke-opacity=".7" stroke-linecap="round" filter="url(#${P}-b1)"`);
  const gloom = `<g clip-path="url(#${P}-boca)"><path d="${MOUTHR}" fill="url(#${P}-breu)"/></g>`;
  const cuffR = braid([[240.4, 207.6], [248, 219], [254, 240], [256.2, 264], [253, 286], [245.2, 302.4]], 1.7, { gap: 0, z: 6 }) + braid([[221.2, 205.4], [223.6, 223], [227.8, 243], [235, 270], [245.2, 302]], 3.1, { gap: 9, z: 22 });
  const cuffL = `<g clip-path="url(#${P}-manga-e)">${braid([[62, 304], [74, 311.4], [94, 315.4], [112, 312.6], [124, 305]], 4.4, { gap: 9.6 })}</g>`;

  // ---- as mãos
  const HANDS = [
    { at: [SPARK[0], SPARK[1], 20] as Vec, color: [6.4, 4.3, 1.9] as Vec, reach: 42, wrap: 0.24, gloss: 0.3, shine: 16, shadow: 0.6 },
    { dir: [-0.5, -0.44, 0.74] as Vec, color: [0.3, 0.32, 0.42] as Vec, wrap: 0.12, gloss: 0.2, shine: 16, shadow: 0.5 },
    { dir: [0.6, -0.5, 0.6] as Vec, color: [0.62, 0.44, 0.24] as Vec, wrap: 0.1, shadow: 0.5 },
  ];
  const skinOf = (c: Clay, id: string, dim = 1): string => el(c.outline, `transform="translate(-.6 1.8)" fill="#05060a" fill-opacity=".8" filter="url(#${P}-b2)"`) + flesh(c, { id: `${P}-${id}`, lamps: HANDS, ambient: [0.11, 0.1, 0.12], tint: () => [0.58 * dim, 0.36 * dim, 0.25 * dim], haze: `${P}-dedo`, step: 0.72, fine: 6 });
  /** A mão erguida: a palma para cima e para quem olha, os quatro dedos abertos em volta da luz, o polegar do lado da cabeça. */
  const palmM = place(234.6, 194, 7, 1.12);
  const palm = clay({
    mid: [230, 200], zoom: 4, at: palmM, join: 1.4, fold: 2.4, level: -0.35,
    parts: ({ L, M }) => [
      L([-5, 50, -7, 7.6], [-3, 30, -4, 6.2], [-1.4, 16, -2, 5.5], [-0.4, 9, -1, 6.6]), M(-0.2, 2, -0.6, 9, 7.8, 4.6), M(-5.6, 4.4, 2, 4, 5.4, 4), M(5.4, 4.2, 1.6, 3.6, 5.2, 3.6),
      ...([[7.2, -2, 37, 13.2, 2.1, -13], [3, -4.8, 15, 16.2, 2.35, -6], [-1.9, -5.2, -5, 17, 2.4, 2], [-6.4, -3, -25, 15, 2.3, 10]] as const).flatMap(([x, y, deg, l, w, bend]) => {
        // O dedo abre na base e fecha na ponta, como quem segura uma bola que não toca.
        const q = (t: number, z: number, k: number): readonly [number, number, number, number] => { const a = ((deg + bend * 1.6 * t * t) * Math.PI) / 180; return [x + Math.sin(a) * l * t, y - Math.cos(a) * l * t, z, w * k]; };
        return [L(q(-0.24, 0.4, 0.96), q(0.26, 1.2, 1.02), q(0.38, 1.6, 0.96)), L(q(0.4, 1.8, 0.98), q(0.7, 3.6, 0.92)), L(q(0.73, 4, 0.92), q(1, 6.4, 0.76))];
      }),
      L([-6.4, 6, 2, 3.3], [-12.6, 3, 4, 2.8]), L([-13, 2.6, 4.2, 2.7], [-17, -3.6, 6.4, 2.2]),
    ],
    creases: ({ C }) => [C(0.8, 0.7, [6.6, 0.6], [1, -0.6], [-4.4, -1.8]), C(0.8, 0.9, [-3.6, -1.6], [-1, 3], [-1.6, 9])],
  });
  const handR = skinOf(palm, 'mao-d');
  /** A mão que pende: as costas para quem olha, os dedos um pouco dobrados, o polegar para o corpo. */
  const rest = clay({
    mid: [94, 326], zoom: 4, at: place(93.6, 326, 4, 1.14), join: 1.4, fold: 2.4, level: -0.35,
    parts: ({ L, M }) => [
      L([0, -18, -2, 5.6], [0, -9, -1, 6.4]), M(0, 0, 0, 8, 9.4, 4.8),
      ...([[5.8, 6.4, -5, 16, 2.15], [2, 7.8, -1, 18.6, 2.3], [-2, 7.4, 3, 17.4, 2.25], [-5.8, 5.6, 8, 14, 1.95]] as const).flatMap(([x, y, deg, l, w]) => {
        const q = (t: number, z: number, k: number): readonly [number, number, number, number] => { const a = (deg * Math.PI) / 180; return [x - Math.sin(a) * l * t, y + Math.cos(a) * l * t, z, w * k]; };
        return [L(q(-0.3, 1.4, 0.9), q(0, 3, 1.12), q(0.4, 2.4, 0.94)), L(q(0.42, 2.6, 1), q(0.72, 1, 0.92)), L(q(0.75, 0.8, 0.92), q(1, -1.6, 0.78))];
      }),
      L([5.6, -6, 0.4, 3], [9, 1.4, 1.8, 2.6]), L([9.3, 1.8, 1.9, 2.5], [10.4, 7, 1.4, 2.2]), L([10.5, 7.4, 1.4, 2.1], [9.6, 12.2, 0.6, 1.7]),
    ],
    creases: ({ C }) => [C(0.8, 1.6, [3.9, 4], [3.9, 11]), C(0.8, 1.6, [0, 5], [0.1, 12]), C(0.8, 1.5, [-3.9, 4], [-4.2, 10])],
  });
  const handL = skinOf(rest, 'mao-e', 0.86);
  // O bracelete que prende o pano de dentro no punho erguido.
  const wrist = place(230.6, 212.6, 14, 1.02);
  const bangle = plate(move('M-7 -2.4C-3 -0.8 3 -0.8 7 -2.4L7.4 2.6C3 4.4 -3 4.4 -7.4 2.6Z', wrist), { form: barrel(put(wrist, 0, -5), put(wrist, 0, 5), 7.8, 7.8), bevel: 0.8, z: 24, step: 0.85, drop: 0.8 });

  // ---- a centelha: o núcleo, a espiral de luz e as duas órbitas
  const [sx, sy] = SPARK;
  const orbit = (deg: number, a: number, b: number, back: boolean): string => { const ks = spine(Array.from({ length: 25 }, (_, i): Pt => { const t = (back ? Math.PI : 0) + (i / 24) * Math.PI; const [u, v] = [Math.cos(t) * a, Math.sin(t) * b]; const q = (deg * Math.PI) / 180; return [sx + u * Math.cos(q) - v * Math.sin(q), sy + u * Math.sin(q) + v * Math.cos(q)]; }), 40); return ribbon(ks, () => (back ? 0.4 : 0.75)); };
  const spark =
    `<circle cx="${sx}" cy="${sy}" r="86" fill="url(#${P}-fulgor)" style="mix-blend-mode:screen"/>` + el(orbit(-18, 21, 6.6, true) + orbit(34, 17.6, 5.8, true), 'fill="#ffd27a" fill-opacity=".8"') + `<circle cx="${sx}" cy="${sy}" r="12.5" fill="url(#${P}-nucleo)"/>` + el(spiral(sx, sy, 9.6, 2.1, 0.4), `fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" filter="url(#${P}-b05)"`) + `<circle cx="${sx}" cy="${sy}" r="2.6" fill="#fff"/>` + el(orbit(-18, 21, 6.6, false) + orbit(34, 17.6, 5.8, false), 'fill="#fff4cc"');

  // ---- o capuz: a beira grossa que dobra para fora, e dentro o vazio
  const COWL = 'M150 80C133 84 121.6 99 118 121C115.6 138 116.4 152 112.6 164C110.6 170.6 107 176.4 102 181.6C109 187 116 189.4 122 193.6C131 198.6 140 196.6 150 199.6C160 196.6 169 198.6 178 193.6C184 189.4 191 187 198 181.6C193 176.4 189.4 170.6 187.4 164C183.6 152 184.4 138 182 121C178.4 99 167 84 150 80Z';
  const VOID = 'M150 100.6C136.6 102 129.4 114 128.6 131C128 148 134 163 144 175L150 180L156 175C166 163 172 148 171.4 131C170.6 114 163.4 102 150 100.6Z';
  /** Quanto se está para fora da boca do capuz: 1 na beira dela. */
  const out = (x: number, y: number): number => Math.hypot((x - 150) / 21.6, (y - 136) / (y < 136 ? 35 : 43));
  const furl = (x: number, y: number): number => out(x, y) * 7.4 + 0.9 * Math.sin(Math.atan2(x - 150, 136 - y) * 2.5) + 0.6;
  const loose = (x: number, y: number): number => clamp((y - 104) / 44) * 0.66 + 0.34;
  const hood = fabric({
    id: `${P}-capuz`, d: COWL, box: [100, 78, 200, 200], scene: SCENE,
    height: (x, y) => dome([150, 142], [44, 66], 30)(x, y) + pleat(furl(x, y)) * 3.2 * loose(x, y) + Math.sin(x / 5 + y / 21) * 0.8 * loose(x, y),
    tint: (x, y) => { const p = clamp(pleat(furl(x, y)) * 1.9 - 0.75); const k = (1 - loose(x, y) * 0.52 * (1 - p)) * (0.94 - 0.24 * clamp((134 - x) / 22)); const c = blend([0.62, 0.57, 0.54], [1.14, 1.05, 0.88], p); return [c[0] * k, c[1] * k, c[2] * k]; },
    step: 1.35, tones: 11, haze: `${P}-linho`,
  });
  defs0 += hood.defs;
  const RIM: readonly Pt[] = [[150, 184], [140, 174.6], [131.4, 160.6], [126.6, 144], [126.6, 126], [131, 110.6], [139.4, 100.4], [150, 97], [160.6, 100.4], [169, 110.6], [173.4, 126], [173.4, 144], [168.6, 160.6], [160, 174.6], [150, 184]];
  const cave = el(VOID, 'fill="#030306"') + `<g clip-path="url(#${P}-vao)"><path d="${VOID}" fill="none" stroke="#6a5a48" stroke-width="9" stroke-opacity=".5" filter="url(#${P}-b3)"/><path d="M170 118C172 136 168 154 158 170" fill="none" stroke="#e0a050" stroke-width="3.4" stroke-opacity=".5" filter="url(#${P}-b2)"/></g>`;
  const HEM: readonly Pt[] = [[103.4, 181.6], [111, 186.4], [122, 191.8], [136, 195.4], [150, 197.4], [164, 195.4], [178, 191.8], [189, 186.4], [196.6, 181.6]];
  const hem = `<g clip-path="url(#${P}-capuz)">${braid(HEM, 2.5, { gap: 7, z: 26 })}</g>`;
  const brim = hem + braid(RIM, 2.7, { gap: 8.4, z: 30, from: 0.05, to: 0.95 }) + gold(disc(150, 183, 4.6), 0.9) + el(disc(150, 183, 2.7), `fill="url(#${P}-topazio)"`) + el('M148 182.4L149.6 180.8L150.6 181.8L149 183.4Z', 'fill="#fff" fill-opacity=".85"');

  // ---- o medalhão: o disco com a espiral em relevo, na corrente
  const MED: Pt = [150, 211];
  const chainPts: Pt[] = [[124, 188], [131, 197], [140, 204], [150, 206], [160, 204], [169, 197], [176, 188]];
  const necklace = spine(chainPts, 25).filter((_, i) => i < 11 || i > 13).map((k) => gold(disc(k.p[0], k.p[1], 1.5), 0.5)).join('');
  const coil = spiral(MED[0], MED[1], 7.6, 2.4, 0.6);
  const medal = plate(disc(MED[0], MED[1], 12.6), { form: (x, y) => { const d = Math.hypot(x - MED[0], y - MED[1]); return d > 9.4 ? 3.2 * Math.sqrt(Math.max(0, 1 - ((d - 11) / 1.9) ** 2)) : 1.2 * (1 - (d / 9.4) ** 2); }, bevel: 0.9, z: 30, step: 0.8, drop: 0.95 }) + el(coil, 'fill="none" stroke="#341a04" stroke-width="2.1" stroke-linecap="round" transform="translate(-.2 .7)"') + el(coil, 'fill="none" stroke="#ffd87c" stroke-width="1.15" stroke-linecap="round"') + gold(disc(MED[0], MED[1], 2), 0.6);

  const defs = `
${blurs(P)}
${zones.defs}${dust.defs}${smith.defs()}${defs0}
<clipPath id="${P}-boca"><path d="${MOUTHR}"/></clipPath>
${linear(`${P}-breu`, [231, 218], [240, 262], [[0, '#08060a', 0], [0.5, '#08060a', 0.6], [1, '#08060a', 0.96]])}
<clipPath id="${P}-vao"><path d="${VOID}"/></clipPath>
${linear(`${P}-ceu`, [0, 0], [0, 420], [[0, '#080a11'], [0.34, '#161a28'], [0.66, '#242838'], [1, '#0c0e15']])}
${radial(`${P}-brilho`, RING, 178, [[0, '#ffe0a0', 0.86], [0.3, '#eeaa4c', 0.58], [0.5, '#a8682a', 0.3], [0.72, '#5a3a20', 0.12], [1, '#5a3a20', 0]])}
<linearGradient id="${P}-laje-e"><stop offset="0" stop-color="#12151e"/><stop offset="1" stop-color="#565868"/></linearGradient><linearGradient id="${P}-laje-d"><stop offset="0" stop-color="#565868"/><stop offset="1" stop-color="#12151e"/></linearGradient>
${linear(`${P}-quina`, [0, 0], [300, 0], [[0, '#5a5a68'], [0.4, '#e0b880'], [0.62, '#8a7460'], [1, '#2a2c38']])}
${linear(`${P}-forro`, [226, 214], [246, 300], [[0, '#6a5034'], [0.3, '#2a2220'], [1, '#0a0a10']])}
${radial(`${P}-fulgor`, SPARK, 86, [[0, '#fff4cc', 1], [0.16, '#ffdc8a', 0.78], [0.4, '#ffb044', 0.34], [1, '#ff9a30', 0]])}
${radial(`${P}-nucleo`, SPARK, 12.5, [[0, '#ffffff'], [0.5, '#fff0b8', 0.95], [1, '#ffb840', 0.2]])}
<radialGradient id="${P}-topazio" cx=".62" cy=".7" r=".8"><stop offset="0" stop-color="#ffd070"/><stop offset=".45" stop-color="#d87a14"/><stop offset="1" stop-color="#3a1602"/></radialGradient>
${radial(`${P}-quieto`, [250, 356], 104, [[0, '#080a10', 0.88], [0.62, '#080a10', 0.72], [1, '#080a10', 0]])}
<filter id="${P}-pedra-g" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".05 .07" numOctaves="5" seed="18"/><feColorMatrix type="matrix" values="1.5 0 0 0 -.25  1.5 0 0 0 -.25  1.5 0 0 0 -.25  0 0 0 0 1"/></filter>
<filter id="${P}-pano" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.2"/></filter>
<filter id="${P}-linho" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".85"/></filter>
<filter id="${P}-dedo" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".42"/></filter>
${radial(`${P}-perto`, RING, 200, [[0, '#fff'], [0.45, '#fff', 0.9], [0.72, '#fff', 0.45], [1, '#fff', 0]])}<mask id="${P}-m-perto" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-perto)"/></mask>
<filter id="${P}-beira" primitiveUnits="userSpaceOnUse" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceAlpha" result="a"><feFuncA type="linear" slope="14" intercept="-13"/></feComponentTransfer><feOffset in="a" dx="-1.2" dy="1" result="b"/><feComposite in="a" in2="b" operator="out"/><feGaussianBlur stdDeviation=".45"/><feComposite in2="a" operator="in" result="c"/><feFlood flood-color="#fff0c8" flood-opacity=".85"/><feComposite in2="c" operator="in"/></filter>`;

  const fundo = group(`${P}-fundo-longe`, temple) + group(`${P}-fundo-meio`, rings + zones.body);

  // ---- a figura
  let layer = 0;
  /** Um grupo com a beira que a centelha e os anéis acendem. */
  const lit = (d: string, o = 1): string => { const id = `${P}-luz${layer++}`; return `<g id="${id}">${d}</g><g mask="url(#${P}-m-perto)" opacity="${o}"><use href="#${id}" filter="url(#${P}-beira)"/></g>`; };
  const cast = (d: string, o = 0.7): string => el(d, `transform="translate(-1.6 2.6)" fill="#05060b" fill-opacity="${o}" filter="url(#${P}-b2)"`);
  const corpo =
    soft(ROBE, '#030408', 0.8, 'b6') + soft(COWL, '#030408', 0.6, 'b6') + lit(robe.body, 0.5) + stole + belt + cords + cast(SL) + handL + lit(sleeveL, 0.6) + cuffL + cast(SR + MOUTHR) + lining + handR + gloom + bangle + lit(sleeveR, 0.8) + cuffR + necklace + medal +
    cast(COWL, 0.75) + lit(hood.body, 0.8) + cave + brim;
  const detalhe = spark;
  const figura = group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe);
  const primeiroPlano = `<rect x="140" y="250" width="160" height="170" fill="url(#${P}-quieto)"/>`;

  let motes = '';
  for (let i = 0; i < 80; i++) { const near = i % 3 === 0; const [x, y] = near ? [sx + between(r, -26, 26), sy + between(r, -34, 16)] : [between(r, 14, 286), between(r, 70, 390)]; if (inCalmZone(x, y) || (Math.abs(x - 150) < 40 && y > 80 && y < 260)) continue; motes += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, near ? 1.1 : 0.9))}" fill="${mix('#ffcf70', '#fff6d8', r())}" fill-opacity="${f(between(r, 0.3, 0.9))}"/>`; }
  return { defs, fundo, figura, primeiroPlano, efeitos: motes + dust.body };
}

export const arquimago: CardSpec = {
  deck: 'humano',
  file: '08-arquimago',
  key: '08',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'Um arquimago sem rosto sob o capuz, de manto marfim com espirais de ouro e medalhão, a palma erguida com a centelha, diante dos anéis arcanos de ouro como as rodas de um relógio.',
  draw,
};
