/**
 * Raça Bestial, a relíquia do J: a Presa do Ancestral (faixa 3). Um sabre inteiro de marfim: a presa curva de um bicho extinto, com o fio
 * lavrado na barriga da curva, duas garras de guarda, o punho de couro trançado e um âmbar no pomo. Está encostado numa pedra em pé, onde
 * alguém pintou, há muito tempo, o bicho e os caçadores, em ocre.
 *
 * A lâmina é uma peça só, com a quina corrida: de um lado o marfim cru, redondo, com veios e entalhes; do outro a faceta do fio, lisa e clara.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { el, fissure, move, place, radial, ribbon, round, spine } from '../egito/comum.ts';
import { dome, rod } from '../armadura.ts';
import { fbm, stone as boulder } from '../natureza.ts';
import { type Vec } from '../pelo.ts';
import { bench } from '../talha.ts';
import { amber, blades, blend, BONE_LIGHT, BRONZE, glade, NIGHT, OLD_IVORY, rocky, track, tusk } from './comum.ts';

const P = 'bj';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** A linha do sabre: do punho (o pomo pousa no chão) à guarda, e da guarda à ponta. */
const BLADE: readonly Pt[] = [[90, 318], [122, 284], [155, 236], [177, 184], [184, 130], [172, 72]];
const GRIP: readonly Pt[] = [[92, 316], [78, 334], [64, 353], [52, 371]];
const GEM: Pt = [46, 380];

function draw() {
  const r = rng(5501);
  const scene = glade(P, { moon: [96, 150], reach: 190, bright: 0.8, ember: { at: [60, 384], reach: 120, o: 0.34 }, zones: 'vmc', seed: 17, mist: 280 });
  const shop = bench(P, { scene: NIGHT });
  const mottle = fbm(19, 4);

  // ---- a pedra em pé, com a pintura
  const rough = fbm(43, 3);
  const [left, right] = [(y: number): number => 52 - 0.1 * (y - 240) + rough(y / 24, 2) * 9 + rough(y / 7, 8) * 2.4, (y: number): number => 252 + 0.07 * (y - 240) + rough(y / 26, 20) * 10 + rough(y / 7, 28) * 2.4];
  const crown = (x: number): number => 52 + 0.0036 * (x - 168) ** 2 + rough(x / 20, 50) * 8 + rough(x / 6, 60) * 2.4;
  const inside = (x: number, y: number): boolean => x > left(y) && x < right(y) && y > crown(x);
  const lichen = fbm(47, 4);
  const sword = spine(BLADE, 60);
  const cast = (x: number, y: number): number => { let best = 1e9; for (const k of sword) best = Math.min(best, (k.p[0] + 9 - x) ** 2 + (k.p[1] + 11 - y) ** 2); return Math.exp(-best / 190); };
  const slab = boulder({
    seed: 53, haze: `${P}-pedra`, box: [30, 38, 272, 412], where: inside,
    form: (x, y) => { const [a, b] = [left(y), right(y)]; const s = clamp((x - a) / (b - a)); return [-1.1 * Math.max(0, 1 - s / 0.14) + 1.1 * Math.max(0, 1 - (1 - s) / 0.14), -1.1 * Math.max(0, 1 - (y - crown(x)) / 18), 0.9]; },
    suns: [
      { dir: [-0.66, -0.42, 0.62], color: [0.7, 0.78, 0.76] },
      { at: [52, 372, 50], reach: 70, color: [1.5, 0.62, 0.15] },
    ],
    ambient: [0.05, 0.064, 0.066],
    tint: (x, y) => {
      const moss = clamp(1 - (y - crown(x)) / 14 + lichen(x / 9, y / 9) * 2) * 0.9 + clamp(lichen(x / 16 + 7, y / 16) * 3 - 1.1) + clamp(1.1 - (396 - y) / 24 + lichen(x / 8, y / 8) * 1.4);
      const c = blend(blend([0.25, 0.25, 0.225], [0.145, 0.14, 0.13], lichen(x / 24, y / 24) + 0.45), blend([0.09, 0.14, 0.035], [0.2, 0.25, 0.07], lichen(x / 2.4, y / 2.4) + 0.4), clamp(moss));
      // Apaga onde pousam o valor e os naipes, e na sombra que o sabre joga na pedra.
      const k = 0.88 * (1 - 0.84 * clamp((150 - x) / 40 + 0.5) * clamp((148 - y) / 40)) * (1 - 0.7 * clamp((x - 186) / 40) * clamp((136 - y) / 40)) * (1 - 0.66 * clamp((x - 160) / 40) * clamp((y - 280) / 40)) * (1 - 0.72 * cast(x, y));
      return [c[0] * k, c[1] * k, c[2] * k];
    },
    cell: 58, tall: 1.5, tilt: 0.45, crack: 0.8, rough: 0.4, step: 1.9,
  });
  const span = (a: number, b: number, n: number, at: (v: number) => Pt): Pt[] => Array.from({ length: n }, (_, i) => at(a + ((b - a) * i) / (n - 1)));
  const [topY, footY] = [60, 402];
  const [xa, xb] = [left(topY), right(topY)];
  const flat = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
  // Os ombros da pedra: a linha dos lados sobe até encontrar a do alto.
  const sideL = span(footY, topY, 90, (y): Pt => [Math.max(left(y), 0), y]).filter(([x, y]) => y > crown(x));
  const sideR = span(topY, footY, 90, (y): Pt => [right(y), y]).filter(([x, y]) => y > crown(x));
  const over = span(Math.min(xa, sideL.at(-1)![0]), Math.max(xb, sideR[0]![0]), 60, (x): Pt => [x, crown(x)]).filter(([x]) => x > sideL.at(-1)![0] && x < sideR[0]![0]);
  const ledge = flat([...sideL, ...over, ...sideR]);
  const menhir = rocky(P, 'rocha', {
    d: `${ledge}Z`, body: slab, ridge: flat([...sideL, ...over]), seed: 21,
    cracks: [fissure(3, [94, 70], 74, 70, 2.4), fissure(7, [236, 128], 112, 80, 2.4), fissure(11, [62, 262], 24, 54, 2), fissure(13, [232, 300], 120, 70, 2), fissure(16, [120, 392], -70, 60, 2)],
  });
  const grass = blades(35, 30, (r2) => [36 + r2() * 226, 396 + r2() * 8], { len: 22, w: 1.1 }) + blades(36, 24, (r2) => [r2() * 300, 414 + r2() * 6], { len: 34, w: 1.3 });
  // A pintura: o bicho das presas e dois caçadores. É ocre soprado e riscado: falha onde a pedra é funda.
  const beast = place(62, 150, 2, 0.8);
  const BODY = 'M6 34C12 21 34 17 50 14C55 14 59 17 62 17C64 5 78 1 86 12C91 21 92 32 94 43C95 51 99 55 104 51C104 60 92 61 89 50C87 42 85 37 81 35C79 38 78 40 77 42L78 67L67 67L65 50C62 54 60 50 58 54C55 50 52 55 49 51C46 55 43 50 40 53C37 50 35 52 33 49L32 67L20 67L19 49C12 47 7 42 6 34Z';
  const TUSKS = 'M82 34C90 46 108 46 112 28C108 40 93 40 85 31ZM78 37C84 51 102 54 110 40C102 48 90 46 82 35Z';
  const FUR = 'M22 24L20 33M30 21L28 31M38 19L36 30M46 18L45 29M54 18L54 30M28 36L26 46M37 35L36 46M46 34L46 46M56 34L57 46M68 22L67 32M73 14L70 22M80 10L78 18';
  const man = (x: number, y: number, s: number): string => {
    const m = place(x, y, 0, s);
    return move('M0 -18C2.4 -18 3 -14 0 -13.6C-3 -14 -2.4 -18 0 -18Z', m) + move('M-1.4 -13L1.6 -13L2 -3L7 8L4.6 9L0.4 0.6L-3 9.4L-5.6 8.6L-1.6 -3Z', m) + move('M-1 -12L-11 -8L-10.6 -6.4L-0.6 -9.6ZM1 -12L10 -15L10.4 -13.4L1.2 -9.6Z', m) + move('M-20 -3L16 -17.6L16.4 -16.6L-19.4 -1.8Z', m);
  };
  const paint = el(move(BODY, beast), 'fill="#9c3d16" fill-opacity=".62"') + el(move(TUSKS, beast), 'fill="#e0b070" fill-opacity=".62"') + el(move(FUR, beast), 'fill="none" stroke="#3a1206" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round"') + el(man(214, 236, 1), 'fill="#9c3d16" fill-opacity=".6"') + el(man(228, 262, 0.92), 'fill="#9c3d16" fill-opacity=".5"');

  // ---- a lâmina
  const ks = spine(BLADE, 170);
  const at = track(ks);
  const w = (u: number): number => (13 + 4.4 * Math.sin(Math.PI * clamp(u * 1.1)) ** 1.2) * (1 - clamp(u) ** 3.6) ** 0.8 + 0.2;
  const nicks = [[0.24, 1.5], [0.41, 1.1], [0.57, 1.7], [0.73, 1]] as const;
  const edgeW = (u: number): number => w(u) - nicks.reduce((m, [a, b]) => m + b * Math.exp(-(((u - a) / 0.006) ** 2)), 0);
  const outline = [...ks.map((k): Pt => [k.p[0] + k.n[0] * edgeW(k.u), k.p[1] + k.n[1] * edgeW(k.u)]), ...[...ks].reverse().map((k): Pt => [k.p[0] - k.n[0] * w(k.u), k.p[1] - k.n[1] * w(k.u)])].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z';
  const vein = fbm(61, 2);
  /** Onde corre a quina: dela para a beira de fora é a faceta do fio. */
  const quina = (u: number): number => 0.3 - 0.1 * u + 0.05 * Math.sin(u * 17);
  const where = (x: number, y: number): { u: number; s: number } => { const k = at(x, y); return { u: k.u, s: k.side / w(k.u) }; };
  const CUTS: string[] = [];
  const onBlade = (u: number, s: number): Pt => { const k = ks[Math.round(clamp(u) * 169)]!; return [k.p[0] + k.n[0] * s * w(k.u), k.p[1] + k.n[1] * s * w(k.u)]; };
  const stroke = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
  // O entalhe perto da raiz: três faixas de dentes entre duas linhas, e uma espiral.
  for (const [a, b] of [[0.1, 0.135], [0.17, 0.205], [0.24, 0.275]] as const) {
    for (const u of [a - 0.008, b + 0.008]) CUTS.push(stroke([-0.84, -0.4, 0.04, 0.2].map((s) => onBlade(u, s))));
    CUTS.push(stroke(Array.from({ length: 10 }, (_, i) => onBlade(i % 2 ? b : a, -0.84 + i * 0.114))));
  }
  CUTS.push(stroke(Array.from({ length: 26 }, (_, i) => { const a = i * 0.46; const q = 0.09 + i * 0.0185; return onBlade(0.375 + Math.cos(a) * q * 0.085, -0.28 + Math.sin(a) * q); })));
  const cuts = CUTS.join('');
  const blade = shop.carve(outline, {
    form: (x, y) => { const { u, s } = where(x, y); const q = quina(u); const h = w(u); return s < q ? h * 0.95 * Math.sqrt(Math.max(0.02, 1 - ((q - s) / (1.02 + q)) ** 2)) + (s * h) * 0.28 : h * (0.95 + 0.28 * q) * (1 - 0.55 * ((s - q) / (1 - q))) + 0.9 * Math.sin(u * 21) + 0.5 * Math.sin(u * 47); },
    grit: (x, y) => { const { u, s } = where(x, y); return vein((s * w(u)) / 4.6, u * 5) * (s < quina(u) ? 0.7 : 0.16); },
    tint: (x, y) => {
      const { u, s } = where(x, y);
      const raw = clamp(1.02 - u * 2.1 + vein((s * w(u)) / 6 + 9, u * 5) * 0.7 + 0.24 * clamp(-s));
      const ivory: Vec = [0.66, 0.55, 0.38];
      return s < quina(u) ? blend(ivory, blend(OLD_IVORY, [0.24, 0.12, 0.045], clamp(0.7 - u * 5)), raw) : blend([0.92, 0.74, 0.52], OLD_IVORY, raw * 0.4);
    },
    matte: (x, y) => (where(x, y).s < quina(where(x, y).u) ? 0.7 : 0.34), own: 0.7, bevel: 0.9, lip: 0.4, z: 22, step: 1.15, tones: 11, scene: BONE_LIGHT, drop: 0,
    // O corpo escurece até a quina; a faceta pega a luz em manchas compridas, como osso polido.
    open: (x, y) => { const { u, s } = where(x, y); const q = quina(u); return s < q ? 1.06 - 0.5 * clamp((s + 0.55) / (q + 0.55)) ** 1.4 : 0.86 + 0.3 * Math.sin(u * 13 + s * 1.6) * Math.sin(u * 31 + 1) + 0.24 * clamp((s - q) / (1 - q)); },
    glow: (x, y) => { const e = 0.24 * Math.exp(-(((x - 84) ** 2 + (y - 330) ** 2) / 1500)); return [e * 1.5, e * 0.56, e * 0.1]; },
  });
  // Os veios finos, a quina acesa e o entalhe esfregado com ocre.
  let grain = '';
  for (let i = 0; i < 15; i++) { const s = between(r, -0.88, 0.12); const a = between(r, 0.04, 0.7); const len = between(r, 0.08, 0.24); grain += stroke(Array.from({ length: 8 }, (_, j) => onBlade(Math.min(0.95, a + (len * j) / 7), s + 0.03 * Math.sin(i + j)))); }
  const keen = stroke(ks.filter((k) => k.u > 0.03 && k.u < 0.96).map((k) => onBlade(k.u, quina(k.u))));
  const shine = stroke(ks.filter((k) => k.u > 0.05 && k.u < 0.985).map((k) => [k.p[0] + k.n[0] * (edgeW(k.u) - 0.7), k.p[1] + k.n[1] * (edgeW(k.u) - 0.7)]));
  const bladeLines =
    el(grain, 'fill="none" stroke="#4a2a10" stroke-opacity=".4" stroke-width=".6" stroke-linecap="round"') + el(keen, 'fill="none" stroke="#fffdf2" stroke-opacity=".75" stroke-width=".9"') +
    el(cuts, 'fill="none" stroke="#fff4d8" stroke-opacity=".5" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" transform="translate(.6 .9)"') + el(cuts, 'fill="none" stroke="#5a1a08" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round"') +
    el(shine, 'fill="none" stroke="#ffffff" stroke-opacity=".9" stroke-width=".9"');

  // ---- a guarda: duas garras que saem do aro de bronze e se curvam para a ponta
  const root = ks[4]!;
  const g = (side: number, along: number): Pt => [root.p[0] + root.n[0] * side + root.t[0] * along, root.p[1] + root.n[1] * side + root.t[1] * along];
  const claw = (s: 1 | -1): string => tusk(shop, { line: [g(s * 5, -1), g(s * 17, -3), g(s * 29, 2), g(s * 37, 14)], w: 6.8, seed: 70 + s, old: 0.9, z: 26, step: 1, drop: 0.85, scene: BONE_LIGHT }).body;
  const collar = (along: number, half: number, wide: number): string => shop.strap(spine([g(-half, along + 1.4), g(0, along - 2.2), g(half, along + 1.4)], 24), wide, { ...BRONZE, z: 30, step: 0.9, drop: 0.85, fall: [0.6, 2], bevel: 0.9 });
  const lashes = [-7, -3.4, 0.2, 3.8].map((a, i) => shop.strap(spine([g(-9.6, a + (i % 2 ? 2.4 : -2.4)), g(0, a - 1), g(9.6, a + (i % 2 ? -2.4 : 2.4))], 16), 2, { tint: (x, y) => blend([0.26, 0.11, 0.045], [0.44, 0.22, 0.09], mottle(x / 3, y / 3) + 0.4), matte: 0.44, z: 32, step: 0.85, drop: 0.9, fall: [0.5, 1.6], bevel: 0.7, lip: 0.4, edge: 0.5 })).join('');
  const guard = claw(-1) + claw(1) + collar(9, 15, 2.6) + collar(-10, 9.6, 2.4) + lashes;

  // ---- o punho: couro torcido em espiral por cima da raiz do osso
  const gs = spine(GRIP, 80);
  const core = shop.carve(ribbon(gs, (u) => 7.4 + 1.2 * Math.sin(Math.PI * u)), { form: rod(gs, () => 8.4, 0.9), tint: [0.1, 0.045, 0.02], matte: 0.8, z: 20, step: 1.3, drop: 0.8, fall: [2, 3], blur: 'b2' });
  let wrap = '';
  for (let u = 0.03; u < 0.98; u += 0.088) {
    const k = gs[Math.round(u * 79)]!;
    const q = 8 + 1.2 * Math.sin(Math.PI * u);
    const e = (side: number, along: number): Pt => [k.p[0] + k.n[0] * side + k.t[0] * along, k.p[1] + k.n[1] * side + k.t[1] * along];
    wrap += shop.strap(spine([e(-q, -3.4), e(-q * 0.4, -0.6), e(q * 0.4, 1.8), e(q, 3.2)], 18), (t) => 2.7 - 0.6 * Math.abs(2 * t - 1), { tint: (x, y) => blend([0.2, 0.078, 0.032], [0.38, 0.17, 0.07], mottle(x / 3, y / 3) + 0.42), matte: 0.4, z: 26, step: 0.9, drop: 0.85, fall: [0.4, 1.6], bevel: 0.8, lip: 0.4, edge: 0.5 });
  }

  // ---- o pomo: o âmbar num copo de bronze, seguro por três garras pretas
  const stone = amber(P, 'ambar', GEM[0], GEM[1], 10.4, 10.4, { bug: true, glow: 0.8 });
  const cup = shop.carve(round(GEM[0] + 1.4, GEM[1] - 1.8, 13, 13), { ...BRONZE, form: dome(GEM, [14, 14], 8), bevel: 2.2, lip: 0.9, z: 24, step: 1, drop: 0.9, fall: [1, 3], blur: 'b2' });
  const talon = [22, 128, 236].map((deg) => {
    const a = (deg * Math.PI) / 180;
    const p = (q: number, s: number): Pt => [GEM[0] + Math.cos(a) * q - Math.sin(a) * s, GEM[1] + Math.sin(a) * q + Math.cos(a) * s];
    const cs = spine([p(15.6, -1.4), p(12.4, 1.2), p(8.4, 1.5), p(3.8, -0.9)], 24);
    const cw = (u: number): number => 3 * (1 - u ** 1.9) ** 0.9 + 0.2;
    return shop.carve(ribbon(cs, cw), { form: rod(cs, (u) => cw(u) * 1.04), tint: [0.16, 0.11, 0.08], matte: 0.16, bevel: 0.6, lip: 0.3, z: 30, step: 0.8, drop: 0.95, fall: [0.6, 1.6] });
  }).join('');
  const pommel = cup + stone.body + talon;

  // ---- o cordão da guarda, com contas e dois dentes
  const cord = (pts: readonly Pt[], teeth: number): string => {
    const c = spine(pts, 40);
    const end = c.at(-1)!.p;
    return (
      el(ribbon(c, () => 0.95), `fill="#050302" fill-opacity=".6" filter="url(#${P}-b1)" transform="translate(1.6 2.4)"`) + el(ribbon(c, () => 0.95), 'fill="#5a3218"') + el(ribbon(c, () => 0.35), 'fill="#b07a48" fill-opacity=".7" transform="translate(-.3 -.2)"') +
      [0.55, 0.68].map((u, i) => { const p = c[Math.round(u * 39)]!.p; return shop.carve(round(p[0], p[1], 3, 2.6), { ...(i ? BRONZE : { tint: [0.4, 0.05, 0.035] as Vec, matte: 0.4 }), form: dome(p, [3.1, 2.8], 2.8), bevel: 0.3, z: 26, step: 0.8, drop: 0.7 }); }).join('') +
      tusk(shop, { line: [[end[0], end[1] - 2], [end[0] + 0.8, end[1] + teeth * 0.4], [end[0] - 0.4, end[1] + teeth * 0.75], [end[0] - 2.6, end[1] + teeth]], w: 3.2, seed: 90 + teeth, old: 0.5, z: 26, step: 0.9, drop: 0.7, scene: BONE_LIGHT }).body +
      shop.strap(spine([[end[0] - 3, end[1] + 0.6], [end[0], end[1] + 1.4], [end[0] + 3, end[1] + 0.6]], 10), 1.4, { ...BRONZE, z: 28, step: 0.8 })
    );
  };
  const hang = g(12, -6);
  const charms = cord([hang, [hang[0] + 1, hang[1] + 12], [hang[0] + 3, hang[1] + 26], [hang[0] + 3.4, hang[1] + 36]], 17) + cord([[hang[0] + 2, hang[1] - 1], [hang[0] + 7, hang[1] + 9], [hang[0] + 12, hang[1] + 17], [hang[0] + 13, hang[1] + 23]], 14);

  // ---- o chão: limo escuro, onde o pomo se apoia
  const floor = `M0 420V${f(392)}C40 384 80 392 120 396C180 402 240 392 300 398V420Z`;

  const defs = `
${blurs(P)}${scene.defs}${stone.defs}${menhir.defs}
<filter id="${P}-pedra" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".6"/></filter>
<filter id="${P}-ocre" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".34" numOctaves="3" seed="12" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.4" xChannelSelector="R" yChannelSelector="G" result="d"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 5 0 0 -1.35" result="m"/><feComposite in="d" in2="m" operator="in"/></filter>
${radial(`${P}-pousa`, GEM, 60, [[0, '#020302', 0.9], [0.5, '#020302', 0.5], [1, '#020302', 0]], 0.36)}
${shop.defs()}`;
  const fundo = group(`${P}-fundo-longe`, scene.longe) + group(`${P}-fundo-meio`, scene.meio + menhir.body + `<g filter="url(#${P}-ocre)">${paint}</g>` + el(floor, `fill="#050a07" filter="url(#${P}-b2)"`) + grass);
  const figura =
    group(`${P}-artefato-sombra`, `<ellipse cx="${GEM[0] + 6}" cy="${GEM[1] + 13}" rx="26" ry="6" fill="url(#${P}-pousa)"/>` + el(outline, `fill="#020403" fill-opacity=".62" transform="translate(5 7)" filter="url(#${P}-b3)"`)) +
    group(`${P}-artefato-corpo`, blade + bladeLines + core + wrap + guard) +
    group(`${P}-artefato-detalhe`, charms + pommel);
  const efeitos = `<g fill="#ffc46a" filter="url(#${P}-b05)">${motes(711, 24, 70, 340, 60, 60, 0.4, 1.1)}</g><g fill="#e8fff4">${motes(712, 18, 150, 190, 90, 90, 0.3, 0.7)}</g>${scene.dust}`;
  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const presa: CardSpec = {
  deck: 'bestial',
  file: 'j-presa',
  key: 'J',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A Presa do Ancestral: um sabre curvo de marfim com guarda de garras, encostado numa pedra com pintura rupestre.',
  draw,
};
