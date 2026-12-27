/**
 * Raça Bestial, a relíquia do K: a Coroa do Alfa (faixa 3). Um aro de osso entalhado, com o forro de pelo de lobo embaixo, amarrado com tiras de
 * couro a sete presas: a do meio é a maior e nasce do âmbar, seguro por garras. Pousa numa pedra com limo, na clareira.
 *
 * O aro é um cilindro visto um pouco do alto: a metade de trás entra na sombra, com três presas menores, e a da frente passa por cima da raiz
 * das outras. A luz é a da raça: a lua do alto, à esquerda, e a brasa do âmbar, que sobe pela raiz das presas do meio.
 */
import { blurs, f, group, motes, type CardSpec, type Pt } from '../lib.ts';
import { el, fissure, ribbon, round, spine, type Knot } from '../egito/comum.ts';
import { dome, rod, type Height } from '../armadura.ts';
import { fbm, stone as boulder } from '../natureza.ts';
import { bulk, comb, fur, lighting, limb, linearOf, type Lamp, type Vec } from '../pelo.ts';
import { bench, type Piece } from '../talha.ts';
import { amber, blades, blend, BONE_LIGHT, BRONZE, glade, NIGHT, OLD_IVORY, rocky, tusk } from './comum.ts';

const P = 'bk';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** O aro: o meio, os dois raios da elipse e a meia altura. */
const [CX, CY, RX, RY, HALF] = [150, 243, 80, 27, 12];
/** Um ponto do aro, em graus a partir da frente (positivo = direita), com `up` acima do meio dele. */
const on = (deg: number, up = 0, k = 1): Pt => { const a = (deg * Math.PI) / 180; return [CX + RX * k * Math.sin(a), CY + RY * k * Math.cos(a) - up]; };
const arc = (from: number, to: number, up = 0, k = 1, n = 9): Pt[] => Array.from({ length: n }, (_, i) => on(from + ((to - from) * i) / (n - 1), up, k));
const GEM: Pt = [150, 269];

function draw() {
  const scene = glade(P, { moon: [146, 196], reach: 190, bright: 1, ember: { at: [150, 290], reach: 130, o: 0.3 }, zones: 'vmc', seed: 11, mist: 262 });
  const shop = bench(P, { scene: NIGHT });
  const mottle = fbm(17, 4);

  /** A brasa do âmbar que chega a um ponto, e atravessa o osso. */
  const warm = (reach: number, k: number): NonNullable<Piece['glow']> => (x, y) => { const q = Math.hypot(x - GEM[0], (y - GEM[1] + 8) * 0.8) / reach; const e = k * Math.exp(-q * q); return [e * 1.5, e * 0.56, e * 0.1]; };

  // ---- a pedra, com o limo e a sombra da coroa
  const rough = fbm(29, 3);
  // O alto da pedra é um tampo visto de cima (a coroa assenta nele); em `lip` ele quebra e vira a face da frente.
  const chipped = (x: number): number => { const n = Math.abs(x - 150) - 72; const q = rough(x / 3.1, 50) * 7; return clamp(n / 18) * (Math.round(q / 1.7) * 1.7 + rough(x / 1.3, 60) * 1.6); };
  const top = (x: number): number => chipped(x) + 250 + 0.085 * Math.max(0, Math.abs(x - 150) - 84) ** 1.7 + rough(x / 26, 3) * 8 + rough(x / 7, 9) * 4 * clamp((Math.abs(x - 150) - 70) / 20);
  const lip = (x: number): number => 318 - 0.0016 * (x - 150) ** 2 + rough(x / 22, 30) * 12 + rough(x / 6, 40) * 3;
  const moss = fbm(37, 4);
  const mossy = (x: number, y: number): number => clamp((y < lip(x) ? 0.55 : 0.75 - (y - lip(x)) / 15) + moss(x / 12, y / 7) * 2.6);
  const ground = boulder({
    seed: 41, haze: `${P}-pedra`, box: [0, 240, 302, 422], where: (x, y) => y > top(x) - 1.6 * mossy(x, y) * (1 + moss(x / 1.7, 5)),
    form: (x, y) => (y < lip(x) ? [(x - 150) / 300, -0.9, 0.36] : [(x - 150) / 120, -Math.max(0, 1 - (y - lip(x)) / 9) * 0.8 + 0.26, 0.74]),
    suns: [
      { dir: [-0.42, -0.76, 0.5], color: [0.66, 0.74, 0.72] },
      { at: [150, 268, 46], reach: 60, color: [1.5, 0.6, 0.14] },
    ],
    ambient: [0.05, 0.062, 0.064],
    tint: (x, y) => {
      const c = blend(blend([0.24, 0.25, 0.23], [0.13, 0.13, 0.125], moss(x / 24, y / 24) + 0.4), blend([0.1, 0.16, 0.035], [0.22, 0.28, 0.07], moss(x / 2.4, y / 2.4) + 0.4), mossy(x, y));
      // O tampo recebe a lua e a sombra da coroa; a face da frente cai no escuro logo abaixo da quina.
      const k = (1 - 0.94 * clamp(1.42 - Math.hypot((x - 158) / 88, (y - 276) / 25)) ** 0.7) * (y < lip(x) ? 1 : 0.86 - 0.5 * clamp((y - lip(x)) / 26)) * (1 - 0.42 * clamp((x - 190) / 60));
      return [c[0] * k, c[1] * k, c[2] * k];
    },
    cell: 44, tall: 0.9, tilt: 0.34, crack: 1, rough: 0.45, step: 1.7,
  });
  // As quatro garras do alfa riscadas na face da pedra: o sulco escuro e a beira de baixo clara.
  const chip = fbm(47, 3);
  const scratch = [0, 1, 2, 3].map((i) => { const x = 66 + i * 15.5; const y = 342 - [0, 7, 6, -3][i]!; const l = [40, 54, 52, 36][i]!; return ribbon(spine([[x + 9, y], [x + 5, y + l * 0.35], [x - 1, y + l * 0.7], [x - 9, y + l]], 46), (u) => Math.max(0.3, 2.8 * Math.sin(Math.PI * clamp(u * 0.94 + 0.03)) ** 0.8 + chip(u * 16, i * 5) * 1.5)); }).join('');
  const line = (a: number, b: number, at: (x: number) => number): string => Array.from({ length: 230 }, (_, i) => a + ((b - a) * i) / 229).map((x, i) => `${i ? 'L' : 'M'}${f(x)} ${f(at(x))}`).join('');
  const rockFace = rocky(P, 'rocha', {
    d: `${line(-4, 304, top)}L304 424L-4 424Z`, ridge: '', seed: 14,
    // O risco entra antes do grão: a beira dele lasca como a pedra.
    body: ground + el(scratch, `fill="#a8b4a8" fill-opacity=".5" transform="translate(1.5 1.7)" filter="url(#${P}-b05)"`) + el(scratch, `fill="#020303" fill-opacity=".94"`) + el(scratch, `fill="#3a2c1e" fill-opacity=".6" filter="url(#${P}-b05)" transform="translate(.9 .9) scale(1)"`),
    glint: 0.12, cracks: [fissure(5, [158, 318], 78, 74, 3), fissure(9, [222, 312], 98, 66, 2.4), fissure(12, [34, 326], 60, 44, 2)],
  });
  const grass = blades(33, 34, (r) => { const x = 44 + r() * 212; return [x, lip(x) + 2 + r() * 5]; }, { len: 12 }) + blades(35, 34, (r) => { const x = r() < 0.55 ? 6 + r() * 60 : 234 + r() * 60; return [x, top(x) + 3 + r() * 6]; }, { len: 13, w: 0.9 }) + blades(34, 26, (r) => [r() < 0.5 ? r() * 70 : 232 + r() * 68, 412 + r() * 8], { len: 40, w: 1.3 });

  // ---- as presas. As de trás, na sombra e menores; as da frente, com a do meio maior
  const fang = (deg: number, high: number, w: number, lean: number, o: { back?: boolean; seed: number; hook?: number }): { body: string; ks: Knot[]; w: (u: number) => number } => {
    const [x, y] = on(deg, HALF - 4, o.back ? 0.9 : 0.93 - 0.05 * Math.abs(Math.sin((deg * Math.PI) / 180)));
    const hook = o.hook ?? 0.4;
    return tusk(shop, {
      line: [[x, y + 12], [x + lean * 0.42, y - high * 0.34], [x + lean * 0.9, y - high * 0.7], [x + lean * (1.06 - hook * 0.4), y - high]],
      w, seed: o.seed, old: o.back ? 0.7 : 0.42, z: o.back ? -10 : 8, scene: BONE_LIGHT, step: o.back ? 1.6 : 1.2,
      open: o.back ? (): number => 0.4 : (_x, b) => 0.42 + 0.58 * clamp((y - b) / 26),
      glow: warm(o.back ? 40 : 46, o.back ? 0.3 : 0.42), drop: 0.7,
    });
  };
  const back = ([[164, 62, 4, 75], [-163, 58, -5, 76], [141, 56, 11, 71], [-143, 60, -11, 72], [119, 48, 13, 77], [-121, 52, -13, 78], [98, 50, 14, 73], [-98, 46, -14, 74]] as const).map(([deg, high, lean, seed]) => fang(deg, high, 7.2, lean, { back: true, seed }));
  const front = [
    fang(63, 64, 7.4, 16, { seed: 81, hook: 0.9 }), fang(-63, 68, 7.4, -16, { seed: 82, hook: 0.9 }),
    fang(42, 84, 9.4, 14, { seed: 83, hook: 0.9 }), fang(-42, 94, 10.2, -12, { seed: 84, hook: 0.7 }),
    fang(22.6, 104, 11.8, 7, { seed: 85, hook: 0.7 }), fang(-22.6, 94, 11, -8, { seed: 86, hook: 0.5 }),
  ];
  const chief = fang(0, 122, 15, 1, { seed: 87, hook: 0 });

  // ---- a amarra de couro na raiz de cada presa: três voltas
  const lash = (t: { ks: Knot[]; w: (u: number) => number }, from: number, turns: number, w: number): string =>
    Array.from({ length: turns }, (_, i) => {
      const k = t.ks[Math.round((from + i * 0.036) * (t.ks.length - 1))]!;
      const q = t.w(k.u) + 1.5 - 0.3 * Math.abs(i - 1);
      const tilt = i % 2 ? 0.9 : -1;
      return shop.strap(spine([[k.p[0] - k.n[0] * q, k.p[1] - k.n[1] * q - tilt], [k.p[0] - k.t[0] * 3, k.p[1] - k.t[1] * 3], [k.p[0] + k.n[0] * q, k.p[1] + k.n[1] * q + tilt]], 14), w, { tint: (x, y) => blend([0.3, 0.13, 0.05], [0.5, 0.25, 0.1], mottle(x / 3, y / 3) + 0.4), matte: 0.42, bevel: 0.7, lip: 0.4, z: 16, step: 0.85, drop: 0.9, fall: [0.4, 1.8], edge: 0.5 });
    }).join('');

  // ---- o aro: a parede de dentro, no escuro, e a da frente, de osso entalhado
  const wall = (from: number, to: number, k: number, up: number, down: number): string => [...arc(from, to, up, k, 40), ...arc(to, from, -down, k, 40)].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z';
  const hoopBack = shop.carve(wall(90, 270, 0.96, HALF, HALF), {
    form: (x) => 30 - 40 * Math.sqrt(Math.max(0.05, 1 - ((x - CX) / (RX * 0.98)) ** 2)), grit: (x, y) => mottle(x / 4, y / 4) * 0.8, tint: (x, y) => blend(OLD_IVORY, [0.2, 0.1, 0.045], mottle(x / 8, y / 8) + 0.7), matte: 0.8,
    open: (x, y) => 0.42 - 0.36 * clamp((y - (CY - RY * Math.sqrt(Math.max(0, 1 - ((x - CX) / RX) ** 2)) - HALF)) / 17), glow: warm(60, 0.1), step: 1.6, drop: 0,
  });
  const plate: Height = (x) => { const a = (x - CX) / (RX * 1.02); return 58 * Math.sqrt(Math.max(0.04, 1 - a * a)) * 0.55; };
  const edges: Height = (x, y) => { const k = near(x, y); const s = Math.abs(k.side) / HALF; return 2.6 * Math.exp(-(((s - 0.82) / 0.16) ** 2)) - 0.9 * s * s; };
  const near = (x: number, y: number): { side: number } => ({ side: y - CY - RY * Math.sqrt(Math.max(0, 1 - ((x - CX) / RX) ** 2)) });
  // O entalhe: dentes em zigue-zague de ponta a ponta, com um furo em cada vão, interrompidos pelo âmbar.
  const teeth: { line: Pt[]; width: number; depth: number }[] = [];
  const pits: Pt[] = [];
  for (let d = -56; d < 56; d += 8) {
    const hide = Math.abs(d + 4) < 18;
    if (hide) continue;
    teeth.push({ line: [on(d, -5.4), on(d + 4, 4.6)], width: 0.95, depth: 2 }, { line: [on(d + 4, 4.6), on(d + 8, -5.4)], width: 0.95, depth: 2 });
    pits.push(on(d + 4, -3.6));
  }

  // O traço do entalhe é linha, para sair nítido: o fundo escuro e a beira de baixo clara.
  const notch = teeth.map((t) => { const [a, b] = t.line as [Pt, Pt]; return `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`; }).join('');
  const rims = [-8.4, 8.6].map((up) => [[-60, -17], [17, 60]].map(([a, b]) => arc(a!, b!, up, 1, 24).map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')).join('')).join('');
  const holes = pits.map(([x, y]) => round(x, y, 1.15, 1.35)).join('');
  const graven =
    el(notch + rims, 'fill="none" stroke="#fff4d8" stroke-opacity=".5" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" transform="translate(.5 .9)"') + el(holes, 'fill="#fff4d8" fill-opacity=".5" transform="translate(.4 .7)"') +
    el(notch, 'fill="none" stroke="#2a1206" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"') + el(rims, 'fill="none" stroke="#2a1206" stroke-width=".8" stroke-opacity=".8"') + el(holes, 'fill="#1a0a04"');
  const hoop = shop.carve(wall(-90, 90, 1, HALF, HALF), {
    form: (x, y) => plate(x, y) + edges(x, y), open: (x) => 0.2 + 0.8 * clamp((RX - Math.abs(x - CX)) / 17) ** 0.8, grit: (x, y) => mottle(x / 6, y / 3) * 0.7,
    tint: (x, y) => { const s = near(x, y).side / HALF; return blend([0.88, 0.74, 0.5], OLD_IVORY, mottle(x / 9, y / 7) * 1.1 + 0.26 + 0.5 * s * s); },
    matte: 0.6, own: 0.45, bevel: 1.8, lip: 0.7, z: 20, step: 1.1, tones: 10, scene: BONE_LIGHT, glow: warm(30, 0.12), drop: 0.9, fall: [0.6, 3], blur: 'b2',
  });

  // A espessura do osso: um anel claro que dá a volta inteira por cima, na frente e atrás. É ele que fecha o aro.
  const brim = (from: number, to: number): string => `${[...arc(from, to, HALF, 1.004, 40), ...arc(to, from, HALF + 0.3, 1, 40).map(([x, y]): Pt => [CX + (x - CX) * 0.945, y - 2.6 * Math.sign(y + HALF - CY)])].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')}Z`;
  const lipOf = (from: number, to: number, dim: number, more = 0): string => shop.carve(brim(from, to), { glow: () => [0.4 * more, 0.34 * more, 0.24 * more], form: (x) => 4 * Math.sin((x - 70) / 26), tint: (x, y) => blend([0.95, 0.83, 0.6], OLD_IVORY, mottle(x / 7, y / 5) + 0.3), matte: 0.7, own: 0.45, bevel: 1, lip: 0.5, z: 22, step: 1, open: () => dim, drop: 0, scene: BONE_LIGHT, edge: 0 });
  const [lipBack, lipFront] = [lipOf(88, 272, 0.9, 0.8), lipOf(-71, 71, 0.95)];

  // Dos dois lados o aro é enrolado em couro: as voltas passam por cima da beira e seguem para trás.
  const wraps = ([-1, 1] as const).map((s) => [96, 88, 80, 72, 64.5].map((d, i) => {
    // As voltas correm enviesadas: retas, pareciam ripas em pé.
    const [a, m, b] = [on(s * (d + 5.4), HALF + 2.6, 0.985), on(s * d, 0, 1.03), on(s * (d - 5.4), -HALF - 1.6, 1.012)];
    return shop.strap(spine([a, [m[0], m[1]], b], 16), [1.7, 2, 2.4, 2.7, 2.9][i]!, { tint: (x, y) => blend([0.28, 0.12, 0.05], [0.5, 0.26, 0.11], mottle(x / 3, y / 3) + 0.4), matte: 0.44, bevel: 0.8, lip: 0.45, z: 26, step: 0.9, drop: 0.9, fall: [s * -0.8, 1.4], edge: 0.5, open: () => [0.55, 0.7, 0.85, 1, 1][i]! });
  }).join('')).join('');

  // ---- o forro de lobo: escapa por baixo do aro
  const LAMPS: Lamp[] = [
    { dir: [-0.6, -0.5, 0.62], color: [1.3, 1.34, 1.26], wrap: 0.12, gloss: 0.05, shadow: 0.6 },
    { at: [150, 262, 60], color: [1.5, 0.62, 0.16], reach: 46, wrap: 0.2, gloss: 0.04, shadow: 0 },
    { at: [262, 220, 10], color: [0.7, 0.95, 0.95], reach: 70, wrap: 0.06, tight: 1.4, gloss: 0.04, shadow: 0 },
  ];
  const [ash, char, frost] = ['#8d8376', '#2e2824', '#e6dcc8'].map(linearOf) as [Vec, Vec, Vec];
  const roll = bulk([limb(arc(-100, 100, -HALF - 1.5, 1.01, 13).map(([x, y]) => [x, y, 0, 6.4] as const))], { join: 2 });
  const wool = fur({
    haze: `${P}-subpelo`, seed: 91, box: [58, 244, 242, 300], where: (x, y) => roll.edge(x, y) < -0.4,
    comb: comb([[on(0, 0), [150, 304]], [on(-40, 0), [86, 296]], [on(-85, 0), [54, 268]], [on(40, 0), [214, 296]], [on(85, 0), [246, 268]]]),
    body: roll, light: lighting(roll, LAMPS, [0.14, 0.16, 0.16]), tint: (x, y) => blend(blend(ash, char, mottle(x / 6, y / 6) + 0.35), frost, clamp(mottle(x / 4 + 20, y / 4) * 1.6 - 0.1)),
    length: () => 12, gap: 2.7, slim: 1 / 9, strands: 5, wild: 0.44, lift: 0.4, vary: 0.4, deep: 0.4,
  });

  // ---- o âmbar no engaste de garras
  const stone = amber(P, 'ambar', GEM[0], GEM[1], 12.4, 14, { bug: true, glow: 0.6 });
  const seat = shop.carve(round(GEM[0], GEM[1], 16.4, 17.6), { ...BRONZE, form: dome(GEM, [18, 19], 8), ridges: [], bevel: 2.6, lip: 1, z: 24, step: 1, drop: 1, fall: [0.6, 3], blur: 'b2' });
  const claw = (deg: number): string => {
    const a = (deg * Math.PI) / 180;
    const p = (q: number, s: number): Pt => [GEM[0] + Math.cos(a) * q * 0.94 - Math.sin(a) * s, GEM[1] + Math.sin(a) * q * 1.04 + Math.cos(a) * s];
    // Garras de lobo, pretas e polidas, cada uma presa ao engaste por uma cinta de bronze.
    const ks = spine([p(21.4, -2), p(17, 1.6), p(11.6, 2), p(5, -1.2)], 30);
    const w = (u: number): number => 4 * (1 - u ** 1.9) ** 0.9 + 0.2;
    return shop.carve(ribbon(ks, w), { form: rod(ks, (u) => w(u) * 1.04), tint: (x, y) => blend([0.1, 0.075, 0.06], [0.42, 0.3, 0.2], clamp(1.2 - Math.hypot(x - GEM[0], y - GEM[1]) / 13)), matte: 0.16, bevel: 0.6, lip: 0.3, z: 30, step: 0.8, drop: 0.95, fall: [0.8, 1.8] }) +
      shop.strap(spine([p(17.4, -4.6), p(18.6, 1), p(16.6, 6.2)], 14), 1.7, { ...BRONZE, bevel: 0.6, z: 34, step: 0.8, drop: 0.8, fall: [0.5, 1.4] });
  };
  const jewel = seat + stone.body + [88, 214, 326].map(claw).join('');

  // O fundo do aro: o forro escuro, com a brasa que passa por trás das presas.
  const floor = `${[...arc(90, 270, -HALF, 0.98, 40), ...arc(-90, 90, -HALF + 6, 0.98, 40)].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')}Z`;
  const lining = el(floor, 'fill="#1a100a"') + el(floor, `fill="url(#${P}-forro)"`);

  // As peças da bancada nascem antes dos `defs`, que guardam os recortes delas.
  const spikes = front.map((t) => t.body + lash(t, 0.13, 4, 1.7)).join('') + chief.body + lash(chief, 0.115, 4, 2);

  const defs = `
${blurs(P)}${scene.defs}${stone.defs}${rockFace.defs}
<radialGradient id="${P}-forro" gradientUnits="userSpaceOnUse" cx="150" cy="262" r="62"><stop offset="0" stop-color="#e07a24" stop-opacity=".62"/><stop offset=".55" stop-color="#8a4212" stop-opacity=".3"/><stop offset="1" stop-color="#3a1c0a" stop-opacity="0"/></radialGradient>
<filter id="${P}-pedra" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".56"/></filter>
<filter id="${P}-subpelo" filterUnits="userSpaceOnUse" x="30" y="220" width="240" height="110" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".8"/></filter>
${shop.defs()}`;
  const fundo = group(`${P}-fundo-longe`, scene.longe) + group(`${P}-fundo-meio`, scene.meio + rockFace.body + grass);
  const figura =
    group(`${P}-artefato-sombra`, `<ellipse cx="156" cy="273" rx="80" ry="22" fill="#010302" fill-opacity=".8" filter="url(#${P}-b3)"/>` + el(ribbon(spine(arc(-90, 90, -HALF - 6), 30), () => 6), `fill="#020403" filter="url(#${P}-b2)"`)) +
    group(`${P}-artefato-corpo`, lining + hoopBack + lipBack + back.map((t) => t.body).join('') + spikes) +
    group(`${P}-artefato-detalhe`, wool + lipFront + hoop + graven + wraps) +
    group(`${P}-artefato-luz`, jewel);
  const efeitos = `<g fill="#ffc46a" filter="url(#${P}-b05)">${motes(611, 26, 150, 240, 90, 60, 0.4, 1.1)}</g><g fill="#e8fff4">${motes(612, 18, 140, 180, 100, 60, 0.3, 0.7)}</g>${scene.dust}`;
  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const coroaAlfa: CardSpec = {
  deck: 'bestial',
  file: 'k-coroa',
  key: 'K',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A Coroa do Alfa: presas amarradas com couro num aro de osso entalhado, forrado de pelo de lobo, com um âmbar entre garras.',
  draw,
};
