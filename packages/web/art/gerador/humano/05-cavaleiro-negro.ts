/**
 * Humano 5, o Cavaleiro Negro (faixa 2: combatente perigoso). De frente, de armadura completa de aço enegrecido com filetes carmim: o elmo
 * fechado, com a fenda acesa em vermelho e o penacho carmim ao vento; ombreiras em lâminas pontudas, com espinhos; a estrela carmim no peito.
 * As duas manoplas fecham no punho do montante, atravessado no corpo, a ponta para baixo e à esquerda. A capa carmim, em farrapos, atrás.
 * Longe, as ruínas de um castelo sob a tempestade, com um raio à direita. Família de cor: aço negro e carmim.
 *
 * Preto sobre preto: quem separa a figura é o céu, mais claro atrás dos ombros. O raio, à direita, dá o reflexo frio e forte de cada placa; o
 * horizonte em brasa dá o vermelho por baixo; a fenda do elmo é a única luz quente da figura.
 */
import { between, blurs, f, group, inCalmZone, rng, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, mirror, mix, move, place, radial, ramp } from '../egito/comum.ts';
import { add, barrel, disc, dome, flipped, flipPts, fabric, forge, gloves, type Height, type Metal, type PlateLook, type Scene } from '../armadura.ts';
import { hexOf, linearOf, tress, tufts, type Lock, type Vec } from '../pelo.ts';
import { lightning } from '../natureza.ts';
import { cloud, type Puff } from '../nuvem.ts';

const P = 'h05';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Onde o raio cai. */
const FLASH: Pt = [250, 178];

// ---- as luzes
const SCENE: Scene = {
  sky: [0.12, 0.13, 0.19],
  ground: [0.2, 0.045, 0.03],
  horizon: 0.9,
  windows: [
    { dir: [0.72, -0.42, 0.55], wide: 0.87, color: [3.4, 3.8, 4.8] },
    { dir: [-0.78, -0.3, 0.55], wide: 0.9, color: [0.8, 0.72, 0.95] },
    { dir: [-0.1, 0.82, 0.56], wide: 0.88, color: [0.95, 0.16, 0.08] },
  ],
};
const BLACK: Metal = { tint: [0.106, 0.11, 0.138], matte: 0.06 };
const STEEL: Metal = { tint: [0.8, 0.84, 0.95], matte: 0.3 };

// ---- a armadura, do lado esquerdo (o direito é o espelho)
const CAP = 'M133 188C122 176 104 171 87 177C68 185 54 201 45 226C60 219.6 75 217.4 90 219.4C103 221.4 115 226.6 124.6 235C131.6 221 135 203 133 188Z';
const LAME1 = 'M56 219C74 214 102 218 124 231L117.6 248C101 238.6 78 236 42.6 247C47.6 237 52 228 56 219Z';
const LAME2 = 'M56 241C76 235.6 98 238.4 118 247L111 263C95 255 77 253.6 47.6 266C51 256 53.6 249 56 241Z';
const BREAST = 'M112 192C126 200 138 203 150 203C162 203 174 200 188 192L200 208C193 220 192 232 195 244C193 262 187 276 180 288C170 293.4 160 296 150 296C140 296 130 293.4 120 288C113 276 107 262 105 244C108 232 107 220 100 208Z';

/** O montante: o pomo, a direção do cabo e as medidas ao longo dele. */
const LEAN = 38;
const POMMEL: Pt = [203, 209];
const along = (t: number, side = 0): Pt => { const a = (LEAN * Math.PI) / 180; return [POMMEL[0] - Math.sin(a) * t + Math.cos(a) * side, POMMEL[1] + Math.cos(a) * t + Math.sin(a) * side]; };
const TIP = 251;

function draw() {
  const r = rng(505);
  const zones = calm(P, '#060409', 0.94, false, 'vm');
  const corner = calm(`${P}-r`, '#060409', 0.86, false, 'c');
  const dust = film(`${P}-grao`, 5, 0.12);
  const smith = forge(P, { scene: SCENE, metal: BLACK, from: 330, dent: 0.16, gold: ['#d8343c', '#90101f', '#2c0208'], stone: ['#ffb0a0', '#e01828', '#3a0208'] });
  const { plate, gold } = smith;
  let defs0 = '';
  const soft = (d: string, c: string, o: number, blur: string): string => el(d, `fill="${c}" fill-opacity="${o}" filter="url(#${P}-${blur})"`);
  const pair = (d: string, o: PlateLook = {}): string =>
    plate(d, o) + plate(mirror(d), { ...o, form: o.form && flipped(o.form), grooves: o.grooves && mirror(o.grooves), ridges: o.ridges?.map((c) => ({ ...c, line: flipPts(c.line) })), open: o.open && flipped(o.open) });

  // ---- a capa em farrapos, empurrada para a direita pelo vento
  const rip = rng(515);
  const LEFT: Pt[] = [[112, 196], [88, 214], [74, 246], [64, 284], [54, 320], [40, 356]];
  const RIGHT: Pt[] = [[188, 196], [212, 212], [234, 244], [252, 282], [270, 318], [292, 346]];
  let cape = `M${LEFT.map(([x, y]) => `${x} ${y}`).join('L')}`;
  const tongues = 11;
  for (let i = 0; i < tongues; i++) {
    const t0 = i / tongues;
    const t1 = (i + 1) / tongues;
    const at = (t: number): Pt => [40 + 252 * t, 356 - 10 * t + Math.sin(t * Math.PI) * 30];
    const [a, b] = [at(t0), at(t1)];
    const drop = between(rip, 22, 58) * (0.8 + 0.4 * Math.sin(t0 * 3));
    const tip: Pt = [(a[0] + b[0]) / 2 + between(rip, -4, 14) + 6 * t0, Math.max(a[1], b[1]) + drop];
    const cut = between(rip, 8, 34);
    cape += `C${f(a[0] + 1)} ${f(a[1] + drop * 0.5)} ${f(tip[0] - 5)} ${f(tip[1] - drop * 0.3)} ${f(tip[0])} ${f(tip[1])}C${f(tip[0] + 2)} ${f(tip[1] - drop * 0.4)} ${f(b[0] - 3)} ${f(b[1] + 4)} ${f(b[0])} ${f(b[1] - (i < tongues - 1 ? cut : 0))}`;
  }
  cape += `L${[...RIGHT].reverse().map(([x, y]) => `${x} ${y}`).join('L')}Z`;
  const half = (y: number): number => ramp([[196, 40], [240, 78], [300, 104], [360, 126], [430, 150]])(y);
  const pleat = (t: number): number => (Math.cos(t) ** 2 + 0.035) ** 0.4;
  const sway = (y: number): number => 10 * clamp((y - 220) / 180) ** 1.4;
  const ply = (x: number, y: number): number => ((x - 150 - sway(y)) / half(y)) * 13 + 0.6 + Math.sin(y / 46 + x / 60) * 0.36;
  const capeArt = fabric({
    id: `${P}-capa`, d: cape, box: [30, 192, 302, 426], scene: SCENE,
    height: (x, y) => (pleat(ply(x, y)) * 0.75 + pleat(ply(x, y) * 2.1 + 1) * 0.16) * (6 + 12 * clamp((y - 200) / 150)),
    tint: (x, y) => {
      const v = clamp(pleat(ply(x, y)) * 1.35 - 0.12) ** 1.4;
      const near = 0.24 + 0.76 * clamp((Math.abs(x - 152) - 40 - (y - 260) * 0.05) / 34);
      const k = near * (0.2 + 0.8 * v) * (1 - 0.5 * clamp((y - 330) / 90)) * (1 - 0.35 * clamp((x - 190) / 50) * clamp((y - 290) / 60));
      return [0.3 * k, 0.006 * k, 0.014 * k];
    },
    through: (x, y) => { const e = clamp((x - 150 - half(y) * 0.72) / 26); const k = e * e * Math.exp(-(((y - 236) / 60) ** 2)); return [0.6 * k, 0.05 * k, 0.07 * k]; },
    step: 2.1, tones: 8, haze: `${P}-pano`,
  });
  defs0 += capeArt.defs;

  // ---- as pernas: coxote, joelheira e greva
  const legs =
    pair('M108 330L104 384L147 384L149 330Z', { form: barrel([128, 330], [126, 384], 22, 20), bevel: 1.4 }) +
    pair('M106 398L108 428L143 428L146 398Z', { form: add(barrel([126, 396], [126, 430], 20, 18), (x) => -Math.abs(x - 126) * 0.5), bevel: 1.4 }) +
    pair('M103 366C112 372 138 372 147 367L147.6 380C138 384 112 384 102.6 379Z', { form: barrel([125, 366], [125, 384], 23, 23), z: 6 }) +
    pair('M125 376C136 376.6 146.4 383 148.4 391C147 401 137 410 125.6 412C114 410 104 401 101.6 391C104 383 114 376.6 125 376Z', { form: add(dome([125, 393], [25, 20], 14), (x) => -Math.abs(x - 125) * 0.55), trim: 0.9, z: 12, bevel: 2.4, open: () => 0.62, grooves: 'M125 380L125 408M107 391C114 395 119 396 125 396C131 396 137 395 144 391' });

  // ---- a saia de lâminas, em bico, e as duas escarcelas
  const hoop = (y: number, w0: number, w1: number, h: number, dip: number): string => `M${f(150 - w0)} ${f(y)}C${f(150 - w0 * 0.5)} ${f(y + 5)} ${f(150 - 12)} ${f(y + 6)} 150 ${f(y + 6)}C${f(150 + 12)} ${f(y + 6)} ${f(150 + w0 * 0.5)} ${f(y + 5)} ${f(150 + w0)} ${f(y)}L${f(150 + w1)} ${f(y + h)}C${f(150 + w1 * 0.55)} ${f(y + h + 6)} ${f(150 + 14)} ${f(y + h + 6)} 150 ${f(y + h + 6 + dip)}C${f(150 - 14)} ${f(y + h + 6)} ${f(150 - w1 * 0.55)} ${f(y + h + 6)} ${f(150 - w1)} ${f(y + h)}Z`;
  const skirt = [[318, 46, 49, 15, 9], [304, 42, 46.4, 17, 8], [290, 37, 42.6, 17, 7]].map(([y, a, b, h, d], i) => plate(hoop(y!, a!, b!, h!, d!), { form: add(barrel([150, y! - 10], [150, y! + 40], b! + 6, b! + 6, 0.7), (x) => -Math.abs(x - 150) * 0.22), z: 8 + i * 3, bevel: 2.6 })).join('');
  const tassets = pair('M99 320C109 325 122 328 134 328.6L138 334C139 348 134.6 361 125 372C112 367 100.6 358 94 345C94.6 336 96 328 99 320Z', { form: add(barrel([117, 320], [116, 372], 24, 24), (x, y) => -Math.abs(x - (120 + (y - 320) * 0.08)) * 0.35), trim: 1.1, z: 12, bevel: 2.8, grooves: 'M102.6 329C112 333.4 123 336 133 336.4M99.4 343C104.6 353 113 360 123.4 365C129.4 357.6 132.8 348 132.6 338' });

  // ---- o peito: a quina no meio, os sulcos que abrem em leque e a estrela carmim
  const STAR = 'M150 209L154.2 225.4L170 231L154.2 236.6L150 256L145.8 236.6L130 231L145.8 225.4Z';
  const breast = plate(BREAST, {
    form: add(dome([150, 250], [60, 82], 34), (x) => -Math.abs(x - 150) * 0.36),
    bevel: 3.2, lip: 1.1, trim: 1.2, z: 6,
    ridges: [[[110, 210], [124, 236], [128, 262]], [[121, 204], [134, 232], [138, 262]]].flatMap((l) => [l as unknown as Pt[], flipPts(l as unknown as Pt[])]).map((line) => ({ line, width: 1.5, depth: 1.7 })),
  });
  const plackart = plate('M105 250C119 262 136 266 150 257C164 266 181 262 195 250L189 274L180 288C170 293.4 160 296 150 296C140 296 130 293.4 120 288L111 274Z', { form: add(dome([150, 272], [56, 46], 20), (x) => -Math.abs(x - 150) * 0.34), trim: 1, bevel: 3, z: 9 });
  const star = el(STAR, `transform="translate(-.8 1.6)" fill="#000" fill-opacity=".8" filter="url(#${P}-b1)"`) + el(STAR, `fill="url(#${P}-astro)" stroke="#2a0006" stroke-width=".5" filter="url(#${P}-debrum)"`) + el('M150 209L150 256M130 231L170 231', 'stroke="#3a0208" stroke-width=".6" stroke-opacity=".8"') + el('M150 209L154.2 225.4L170 231L150 231Z', 'fill="#ff9a94" fill-opacity=".4"') + el('M150 256L145.8 236.6L130 231L150 231Z', 'fill="#2a0006" fill-opacity=".4"');

  // ---- os ombros: a concha e duas lâminas, todas em ponta para fora, com os espinhos
  const spike = (x: number, y: number, tx: number, ty: number, w: number): string => {
    const [dx, dy] = [tx - x, ty - y];
    const l = Math.hypot(dx, dy);
    const [nx, ny] = [-dy / l, dx / l];
    const d = `M${f(x + nx * w)} ${f(y + ny * w)}Q${f(x + dx * 0.4 + nx * w * 0.5)} ${f(y + dy * 0.4 + ny * w * 0.5)} ${f(tx)} ${f(ty)}Q${f(x + dx * 0.4 - nx * w * 0.5)} ${f(y + dy * 0.4 - ny * w * 0.5)} ${f(x - nx * w)} ${f(y - ny * w)}Q${f(x - dx * 0.08)} ${f(y - dy * 0.08)} ${f(x + nx * w)} ${f(y + ny * w)}Z`;
    const ring = `M${f(x + nx * (w + 2))} ${f(y + ny * (w + 2))}Q${f(x - dx * 0.1)} ${f(y - dy * 0.1)} ${f(x - nx * (w + 2))} ${f(y - ny * (w + 2))}L${f(x - nx * (w + 1.4) + dx * 0.1)} ${f(y - ny * (w + 1.4) + dy * 0.1)}Q${f(x + dx * 0.02)} ${f(y + dy * 0.02)} ${f(x + nx * (w + 1.4) + dx * 0.1)} ${f(y + ny * (w + 1.4) + dy * 0.1)}Z`;
    return plate(d, { metal: { tint: [0.36, 0.37, 0.43], matte: 0.1 }, form: barrel([x, y], [tx, ty], w, 0.8), bevel: 0.7, step: 0.9, z: 18, drop: 0 }) + gold(ring, 0.6);
  };
  const spikes = (s: 1 | -1): string => { const X = (x: number): number => 150 + s * (150 - x); return spike(X(72), 189, X(50), 160, 5) + spike(X(91), 179, X(80), 146, 5.4) ; };
  const shoulder = dome([94, 214], [52, 45], 34);
  const pauldrons =
    pair(LAME2, { form: dome([86, 228], [46, 46], 20), z: 8, bevel: 7, lip: 0.9 }) + pair(LAME1, { form: dome([90, 218], [50, 46], 24), z: 12, bevel: 7, lip: 0.9 }) + spikes(-1) + spikes(1) +
    pair(CAP, { form: shoulder, trim: 1.5, bevel: 3, z: 16, ridges: [{ line: [[56, 214], [74, 197], [96, 189], [124, 190]], width: 1.8, depth: 1.6 }, { line: [[66, 214], [84, 204], [104, 203], [126, 211]], width: 1.7, depth: 1.5 }] }) +
    [[62, 214.6], [82, 212.4], [103, 214.6], [121, 224]].flatMap(([x, y]) => [x!, 300 - x!].map((q) => el(disc(q, y! + 0.8, 1.7), 'fill="#000" fill-opacity=".8"') + el(disc(q, y!, 1.3), 'fill="#aab0c4"') + el(disc(q + 0.4, y! - 0.4, 0.5), 'fill="#fff"'))).join('');

  // ---- os braços: braçal, cotoveleira com a asa, avambraço e o canhão da manopla
  const tube = (a: Pt, b: Pt, w0: number, w1: number, o: PlateLook = {}): string => {
    const deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const m = place(a[0], a[1], deg);
    return plate(move(`M0 ${f(-w0)}C${f(L * 0.35)} ${f(-w0 * 1.06)} ${f(L * 0.7)} ${f(-w1 * 1.14)} ${f(L)} ${f(-w1)}C${f(L + w1 * 0.4)} ${f(-w1 * 0.5)} ${f(L + w1 * 0.4)} ${f(w1 * 0.5)} ${f(L)} ${f(w1)}C${f(L * 0.7)} ${f(w1 * 1.14)} ${f(L * 0.35)} ${f(w0 * 1.06)} 0 ${f(w0)}Z`, m), { form: barrel(a, b, w0 + 1.4, w1 + 1.4), ...o, grooves: move(`M${f(L * 0.1)} 0C${f(L * 0.4)} ${f(-w0 * 0.2)} ${f(L * 0.7)} ${f(-w1 * 0.2)} ${f(L * 0.94)} 0`, m) });
  };
  const HAND_U = along(29);
  const HAND_D = along(60);
  const S = 0.98;
  const wrist = (at: Pt, side: 1 | -1, back: number): Pt => { const m = place(at[0], at[1], LEAN, S, side > 0); return [m[0] * -back + m[4], m[1] * -back + m[5]]; };
  const [WL, WR] = [wrist(HAND_D, -1, 18), wrist(HAND_U, 1, 18)];
  const [EL, ER]: [Pt, Pt] = [[68, 270], [233, 281]];
  const upper = tube([84, 232], [70, 266], 14.6, 12.6, { z: 4, bevel: 1.6 }) + tube([216, 232], [231, 276], 14.6, 12.6, { z: 4, bevel: 1.6 });
  const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const fores = tube(EL, lerp(EL, WL, 0.86), 12.4, 9.6, { z: 20, bevel: 1.8 }) + tube(ER, lerp(ER, WR, 0.9), 12, 10, { z: 20, bevel: 1.8 });
  const elbow = (x: number, y: number, deg: number, right: boolean): string => {
    const m = place(x, y, right ? -deg : deg, 1, right);
    const T = (d: string): string => move(d, m);
    return (
      plate(T('M-4 -13C-14 -14 -22 -20 -29 -29C-30.6 -15 -27 -2 -18 8L-4 13Z'), { form: dome([x, y], [32, 24], 12), trim: 0.8, z: 20, bevel: 2 }) +
      plate(T('M-9 -12.4C-2 -15 8 -12.4 11.6 -5C14 1 13 8.4 8.6 12.4C2 15.6 -7 15 -12 10.2C-15.6 6 -16 -2 -14 -7C-13 -9.6 -11.4 -11.4 -9 -12.4Z'), { form: add(dome([x, y], [18, 17.6], 14), (a, b) => -Math.abs((b - y) - (a - x) * Math.tan(((right ? -deg : deg) * Math.PI) / 180)) * 0.3), trim: 1.3, z: 26, bevel: 2 })
    );
  };
  const elbows = elbow(EL[0], EL[1], -6, false) + elbow(ER[0], ER[1], -10, true);

  // ---- as manoplas: a luva de couro negro, a chapa das costas da mão, as lâminas dos dedos e o canhão
  const fists = [{ at: HAND_D, side: -1 as const, deg: LEAN, s: S }, { at: HAND_U, side: 1 as const, deg: LEAN, s: S }];
  const hands = gloves(P, {
    fists, mid: [176, 246],
    lamps: [
      { dir: [0.66, -0.56, 0.5], color: [1.5, 1.7, 2.2], wrap: 0, gloss: 0.8, shine: 26, shadow: 0.5, glint: [1.2, 1.35, 1.7] },
      { dir: [-0.7, -0.3, 0.6], color: [0.7, 0.62, 0.8], wrap: 0, gloss: 0.4, shine: 14, shadow: 0.4 },
      { dir: [-0.1, 0.8, 0.5], color: [0.8, 0.18, 0.1], wrap: 0, shadow: 0.3, gloss: 0.2 },
    ],
    ambient: [0.12, 0.12, 0.16], tint: [0.032, 0.031, 0.04], haze: `${P}-junta`, step: 0.95, bare: true,
  });
  const HANDS: Metal = { tint: [0.2, 0.205, 0.25], matte: 0.12 };
  const mail = fists.map((h) => {
    const m = place(h.at[0], h.at[1], h.deg, h.s, h.side > 0);
    const T = (d: string): string => move(d, m);
    const c = (x: number, y: number): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    let lames = '';
    for (const [y, k, q] of [[-8.2, -1.7, 2.7], [-2.7, -1.2, 2.8], [2.8, -2, 2.7], [7.8, -3.4, 2.2]] as const) lames += plate(T(`M${k - 1.8} ${f(y - q)}C${k + 0.6} ${f(y - q * 1.1)} ${k + 2} ${f(y - q * 0.8)} ${k + 3} ${f(y - q * 0.7)}C${k + 3.8} ${f(y)} ${k + 3.6} ${f(y + q * 0.4)} ${k + 3} ${f(y + q * 0.7)}C${k + 2} ${f(y + q * 0.9)} ${k + 0.6} ${f(y + q * 1.1)} ${k - 1.8} ${f(y + q)}C${k - 2.6} ${f(y + q * 0.4)} ${k - 2.6} ${f(y - q * 0.4)} ${k - 1.8} ${f(y - q)}Z`), { metal: HANDS, form: dome(c(k + 0.6, y), [3.8, 3.2], 3.4, LEAN), bevel: 0.7, step: 0.7, z: 34, drop: 0.5, fall: [0, 0.6] }) + plate(T(`M${k + 4.6} ${f(y - q * 0.84)}C${k + 6.4} ${f(y - q)} ${k + 8.6} ${f(y - q)} ${k + 10} ${f(y - q * 0.76)}C${k + 11} ${f(y)} ${k + 11} ${f(y + q * 0.4)} ${k + 10} ${f(y + q * 0.8)}C${k + 8.6} ${f(y + q)} ${k + 6.4} ${f(y + q)} ${k + 4.6} ${f(y + q * 0.84)}C${k + 5.2} ${f(y + q * 0.3)} ${k + 5.2} ${f(y - q * 0.3)} ${k + 4.6} ${f(y - q * 0.84)}Z`), { metal: HANDS, form: dome(c(k + 7.4, y), [4.4, 3.2], 3.4, LEAN), bevel: 0.7, step: 0.7, z: 36, drop: 0.5, fall: [0, 0.6] });
    const curl = el(T('M7.6 -11.4C9.6 -10 10.4 -5 10.2 0C10 5 8 9.4 5.6 10.6L12 12L14 -12Z'), `fill="#020104" fill-opacity=".78" filter="url(#${P}-b1)" clip-path="url(#${P}-punhos)"`);
    return (
      lames + curl +
      plate(T('M-20 -8.6C-14 -10.4 -8 -10.6 -4.4 -10.2C-2.6 -7 -2.6 -3 -3 0.4C-3.4 4 -4.4 7.6 -6 10C-10 10.6 -15 10 -20 8.6C-21.6 4 -21.6 -4 -20 -8.6Z'), { metal: HANDS, form: dome(c(-12, 0), [15, 14], 8, LEAN), bevel: 1.4, trim: 0.5, step: 0.8, z: 32, grooves: T('M-17 -4.4C-13 -5 -9 -5.2 -5.4 -5.2M-17 0.4L-5.4 0.4M-17 4.8C-13 5.4 -10 5.6 -6.4 5.6') })
    );
  }).join('');
  const cuffs = [[EL, WL, 15.4, 11.6], [ER, WR, 15, 11]].map(([e, w, a, b]) => {
    const [p, q] = [lerp(e as Pt, w as Pt, (w as Pt)[0] > 170 ? 0.42 : 0.7), w as Pt];
    const deg = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) + 2;
    const m = place(p[0], p[1], deg);
    const [A, B] = [a as number, b as number];
    return plate(move(`M0 ${-A}C${A * 0.5} ${-A * 0.6} ${A * 0.5} ${A * 0.6} 0 ${A}Q${L * 0.5} ${B * 0.94} ${L} ${B}C${L + 4} ${B * 0.5} ${L + 4} ${-B * 0.5} ${L} ${-B}Q${L * 0.5} ${-B * 0.94} 0 ${-A}Z`, m), { form: barrel(p, q, A + 1, B + 1), trim: 1.3, bevel: 1.6, z: 30, step: 1, drop: 0.85 });
  }).join('');

  // ---- o montante, numa peça só
  const sm = place(POMMEL[0], POMMEL[1], LEAN);
  const W = (d: string): string => move(d, sm);
  const G = 80;
  const BLADE = W(`M-8 ${G}L8 ${G}C7 ${G + 60} 6.4 ${TIP - 60} 5.4 ${TIP - 18}L0 ${TIP}L-5.4 ${TIP - 18}C-6.4 ${TIP - 60} -7 ${G + 60} -8 ${G}Z`);
  const across = (x: number, y: number): number => { const [dx, dy] = [x - POMMEL[0], y - POMMEL[1]]; const a = (LEAN * Math.PI) / 180; return dx * Math.cos(a) + dy * Math.sin(a); };
  const bladeForm: Height = (x, y) => { const q = Math.abs(across(x, y)); return q < 2 ? -0.7 + q * 0.1 : q < 3 ? -0.5 + (q - 2) * 0.5 : -(q - 3) * 0.62; };
  const blade =
    soft(BLADE, '#000', 0.85, 'b3') +
    plate(BLADE, { metal: STEEL, form: bladeForm, bevel: 0.9, lip: 0.5, z: 26, step: 1, drop: 0.9, fall: [-2, 2] }) +
    el(W(`M-1.5 ${G + 6}L1.5 ${G + 6}L0.9 ${TIP - 52}L0 ${TIP - 46}L-0.9 ${TIP - 52}Z`), 'fill="#12080c"') + el(W(`M-0.6 ${G + 8}L0.6 ${G + 8}L0.3 ${TIP - 56}L-0.3 ${TIP - 56}Z`), 'fill="#ff2a34"') + el(W(`M-0.9 ${G + 8}L0.9 ${G + 8}L0.5 ${TIP - 56}L-0.5 ${TIP - 56}Z`), `fill="#ff2a34" fill-opacity=".8" filter="url(#${P}-b1)"`) +
    el(W(`M7.6 ${G + 2}C6.8 ${G + 60} 6.1 ${TIP - 60} 5.1 ${TIP - 18}L0 ${TIP}`), 'fill="none" stroke="#f2f6ff" stroke-width=".9" stroke-opacity=".95"') + el(W(`M-7.6 ${G + 2}C-6.8 ${G + 60} -6.1 ${TIP - 60} -5.1 ${TIP - 18}L0 ${TIP}`), 'fill="none" stroke="#c8d0e4" stroke-width=".6" stroke-opacity=".8"');
  const GRIP = W(`M-4.8 4L4.8 4L5.6 ${G}L-5.6 ${G}Z`);
  let wire = '';
  for (let y = 6; y < G; y += 3.6) wire += `M-5.4 ${f(y)}C-2 ${f(y + 1.9)} 2 ${f(y + 2.9)} 5.4 ${f(y + 2.4)}`;
  const QUILLON = `M0 ${G - 5}C7 ${G - 5.4} 14 ${G - 4} 20 ${G - 5}C25 ${G - 6} 29 ${G - 10} 32 ${G - 16}C35 ${G - 8} 34.4 ${G} 29 ${G + 4.6}C23 ${G + 7.6} 12 ${G + 6.4} 0 ${G + 9}C-12 ${G + 6.4} -23 ${G + 7.6} -29 ${G + 4.6}C-34.4 ${G} -35 ${G - 8} -32 ${G - 16}C-29 ${G - 10} -25 ${G - 6} -20 ${G - 5}C-14 ${G - 4} -7 ${G - 5.4} 0 ${G - 5}Z`;
  const [gc, pc] = [along(G + 1), along(-2)];
  const guard = plate(W(QUILLON), { form: (x, y) => { const [dx, dy] = [x - gc[0], y - gc[1]]; const a = (LEAN * Math.PI) / 180; const v = -dx * Math.sin(a) + dy * Math.cos(a); return 5 * Math.sqrt(Math.max(0.04, 1 - (v / 9) ** 2)); }, trim: 1.1, bevel: 1.4, z: 34, step: 1, drop: 0.95, fall: [-1, 2.4] }) + smith.gem(gc[0], gc[1], 3.8);
  const pommel = plate(W('M0 -10C5.6 -10 8.4 -6 8.2 -1.6C8 3 4.6 6 0 6C-4.6 6 -8 3 -8.2 -1.6C-8.4 -6 -5.6 -10 0 -10Z'), { form: dome(pc, [9, 9], 7), trim: 1, bevel: 1.2, z: 30, step: 0.9 }) + smith.gem(pc[0], pc[1], 2.6);
  const sword = blade + el(GRIP, `fill="url(#${P}-cabo)" stroke="#000" stroke-width=".8"`) + el(W(wire), 'fill="none" stroke="#000" stroke-width="1.6"') + el(W(wire), 'fill="none" stroke="#f0c0a8" stroke-width=".7"') + pommel + guard;

  // ---- o elmo: a calota com a crista, a viseira em quilha, a fenda acesa, os respiros e o queixo em lâminas
  const keel = (k: number): Height => (x) => -Math.abs(x - 150) * k;
  const gorget =
    plate('M118 190C126 200 138 205.6 150 205.6C162 205.6 174 200 182 190L187 199.6C178 207.6 164 211.4 150 211.4C136 211.4 122 207.6 113 199.6Z', { form: barrel([150, 180], [150, 220], 42, 46, 0.6), trim: 1.2, z: 12 }) +
    plate('M123 178C129 190 139 196.6 150 196.6C161 196.6 171 190 177 178L182.6 192C174 202 162 206.6 150 206.6C138 206.6 126 202 117.4 192Z', { form: barrel([150, 170], [150, 210], 34, 38, 0.7), trim: 1, z: 16 });
  const BEVOR = 'M125.4 160C127 176 137 188 150 193.4C163 188 173 176 174.6 160L178.4 176C174 191 163 200 150 203.4C137 200 126 191 121.6 176Z';
  const VISOR = 'M123.6 146.4C132 142 141 140 150 139.6C159 140 168 142 176.4 146.4L177 158C174.6 172 164 184.6 150 193.4C136 184.6 125.4 172 123 158Z';
  const SKULL = 'M123 150C120.6 125 131 107.6 150 102.4C169 107.6 179.4 125 177 150C169 145.6 160 143.4 150 143C140 143.4 131 145.6 123 150Z';
  const SLIT = 'M127.6 149C135 150.8 143 152.8 150 154.8L150 157C143 155.4 135 153.6 128.4 151.8Z';
  let vents = '';
  for (let i = 0; i < 5; i++) vents += `M${f(155 + i * 3.9)} ${f(165.6 - i * 1.1)}L${f(156.7 + i * 3.9)} ${f(165.2 - i * 1.1)}L${f(155.9 + i * 3.2)} ${f(176.6 - i * 2.9)}L${f(154.6 + i * 3.2)} ${f(177 - i * 2.9)}Z`;
  const helm =
    plate(BEVOR, { form: add(dome([150, 170], [32, 40], 22), keel(0.5)), trim: 1.2, bevel: 2, z: 20 }) +
    plate(SKULL, { form: add(dome([150, 146], [30, 46], 26), (x) => 2 * Math.exp(-(((x - 150) / 5) ** 2))), trim: 0, open: () => 0.8, bevel: 2.4, z: 20, step: 1.1, grooves: 'M137.6 108.6C132.6 118 130 130 130.4 143.6M162.4 108.6C167.4 118 170 130 169.6 143.6' }) +
    plate(VISOR, { form: add(dome([150, 158], [31, 38], 18), keel(0.62)), trim: 1.4, bevel: 2.2, z: 26, step: 1.1, ridges: [{ line: [[125.4, 161], [137, 163.6], [148.6, 167]], width: 1.6, depth: -1.6 }, { line: [[174.6, 161], [163, 163.6], [151.4, 167]], width: 1.6, depth: -1.6 }] }) +
    el(vents + mirror(vents), 'fill="#020104"') + el(vents + mirror(vents), 'fill="none" stroke="#9aa4c0" stroke-width=".4" stroke-opacity=".5" transform="translate(-.5 .4)"') +
    [125.4, 174.6].map((x) => plate(disc(x, 150.6, 4.4), { form: dome([x, 150.6], [5, 5], 3), trim: 0.9, bevel: 1, z: 30, step: 0.8 })).join('');
  const slits = SLIT + mirror(SLIT);
  const glare =
    el(slits, `fill="#ff1e12" stroke="#ff1e12" stroke-width="8" stroke-opacity=".6" fill-opacity=".7" filter="url(#${P}-b6)" style="mix-blend-mode:screen"`) +
    el(slits, 'fill="#1a0004" stroke="#040002" stroke-width="2.6"') + el(slits, `fill="#ff3a20" filter="url(#${P}-b1)"`) + el(slits, `fill="url(#${P}-fenda)"`) +
    el('M132 151.2C138 152.6 144 154.4 150 155.9C156 154.4 162 152.6 168 151.2', `fill="none" stroke="#ffd8b8" stroke-width=".9" filter="url(#${P}-b05)"`);

  // O penacho nasce num bocal atrás da crista, sobe e o vento o deita para a direita.
  const [R0, R1, R2] = [linearOf('#3a0408'), linearOf('#c01a2c'), linearOf('#ffa8a0')];
  const red = (x: number, y: number, k: number): string => { const q = clamp(k * (0.68 + 0.4 * clamp((x - 150) / 70))); return hexOf(q < 0.55 ? blend(R0, R1, q / 0.55) : blend(R1, R2, (q - 0.55) / 0.45)); };
  const plumeLane = (t: number, q: () => number): Pt[] => { const v = q(); return [[149 + t * 5, 106], [151 + t * 7, 90 + t * 8], [166 + t * 7, 78 + t * 18], [189 + t * 5, 80 + t * 22 + Math.sin(t * 9) * 1.8], [212 - t * 6, 93 + t * 22 + v * 3], [226 - t * 14 + v * 6, 106 + t * 24 + v * 6], [238 - t * 30 + v * 10, 126 + t * 14 + v * 12]]; };
  const plumeLocks: Lock[] = tufts(551, { n: 9, per: 7, span: 0.16, w: 2.7, gather: 0.75, lit: 1, lane: plumeLane, order: (t) => t });
  const PLUME = 'M148 108C149 90 158 78 175 77.4C196 77.6 216 92 228 112C220 116 212 120 204 124C194 111 182 104 168 102C162 102.6 158 105 155 109Z';
  const plume = soft(PLUME, '#000', 0.6, 'b2') + el(PLUME, 'fill="#4a060e"') + tress(552, plumeLocks, red, { strands: 4, width: 0.55, lit: 1 }) + plate('M145.6 100C148 98.4 153 98.4 156 100L157.6 109C153 111 148 111 144.4 109Z', { form: barrel([151, 98], [151, 112], 7, 7), trim: 0.9, bevel: 1, z: 30, step: 0.8 });

  // ---- o fundo: a tempestade, acesa pelo raio à direita e pela brasa do horizonte
  const puffs: Puff[] = [];
  const q = rng(531);
  for (let i = 0; i < 64; i++) { const x = between(q, -10, 310); const y = between(q, 112, 262); puffs.push([x, y, between(q, 15, 34) * (0.7 + 0.5 * clamp((y - 100) / 120))]); }
  const veil = (x: number, y: number): number => clamp((y - 92) / 60) * (0.55 + 0.45 * Math.exp(-(((x - 214) / 110) ** 2)));
  const storm = cloud({
    seed: 53, puffs, box: [-4, 96, 304, 300],
    suns: [{ at: [FLASH[0], FLASH[1], 46], color: [5.4, 5.8, 7.4], reach: 46 }, { dir: [0.1, 0.9, 0.36], color: [0.46, 0.08, 0.05] }, { dir: [0.4, -0.8, 0.4], color: [0.2, 0.21, 0.3] }],
    ambient: [0.07, 0.064, 0.095], tint: (x, y) => { const k = veil(x, y) * (0.62 + 0.38 * clamp((x - 90) / 90)); return [0.5 * k, 0.5 * k, 0.6 * k]; }, warp: 4.6, curl: 1.8, step: 2.5, haze: `${P}-nuvem`,
  });
  const boltD = lightning(58, [[259, 121], [264, 130], [261, 142], [248, 160], [253, 182], [242, 204]], [[[261, 142], [276, 152], [280, 172]], [[248, 160], [232, 170], [224, 188]], [[253, 182], [266, 196]]], [1.7, 1]);
  const flash = el(boltD, `fill="#9fb2ff" stroke="#9fb2ff" stroke-width="5" stroke-opacity=".5" filter="url(#${P}-b3)"`) + el(boltD, `fill="#d4deff" stroke="#d4deff" stroke-width="1.2" filter="url(#${P}-b1)"`) + el(boltD, 'fill="#fff"');

  /** Uma torre em ruína: o alto quebrado, a sombra do lado de cá e o fio de luz do lado do raio. */
  const tower = (x: number, w: number, top: number, seed: number, jagged: number): { shape: string; lit: string } => {
    const t = rng(seed);
    const [a, b] = [x - w / 2, x + w / 2];
    let d = `M${f(a - 1)} 360L${f(a)} ${f(top + between(t, 4, jagged))}`;
    const n = 6;
    for (let i = 1; i < n; i++) { const px = a + (w * i) / n; d += `L${f(px - between(t, 0, 1.4))} ${f(top + between(t, 0, jagged))}L${f(px)} ${f(top + between(t, 0, jagged))}`; }
    const right = top + between(t, 0, jagged * 0.6);
    d += `L${f(b)} ${f(right)}L${f(b + 1)} 360Z`;
    let edge = '';
    for (let y = right; y < 296; y += between(t, 7, 15)) edge += `M${f(b - 0.3 + ((y - right) / 150) * 0.8)} ${f(y)}l${f(between(t, -0.8, 0.4))} ${f(between(t, 3, 8))}`;
    return { shape: d, lit: edge };
  };
  const ruin = [tower(36, 30, 206, 1, 16), tower(66, 18, 246, 2, 12), tower(8, 22, 240, 3, 14), tower(240, 28, 204, 4, 14), tower(272, 22, 236, 5, 14), tower(296, 18, 222, 6, 12)];
  const WALL = 'M-4 286L18 284L26 290L50 282L70 290L90 286L96 300L204 300L212 284L226 288L246 280L262 290L286 282L304 288L304 380L-4 380Z';
  const lancet = (x: number, y: number, w: number, h: number): string => `M${x - w} ${y}L${x - w} ${y - h}Q${x} ${y - h - w * 1.8} ${x + w} ${y - h}L${x + w} ${y}Z`;
  const windows = lancet(37, 236, 2.4, 7) + lancet(239, 238, 2.4, 7) + lancet(66, 270, 1.6, 5) + lancet(271, 262, 1.6, 5);
  let courses = '';
  for (const [x, w, y0] of [[36, 30, 224], [240, 28, 220], [8, 22, 256], [272, 22, 252]] as const) for (let y = y0; y < 330; y += 7) { courses += `M${f(x - w / 2)} ${y}L${f(x + w / 2)} ${y}`; for (let i = 0; i < 3; i++) { const bx = x - w / 2 + (w / 3) * (i + ((y / 7) % 2 < 1 ? 0.3 : 0.75)); courses += `M${f(bx)} ${y}L${f(bx)} ${y + 7}`; } }
  const castle =
    el(ruin.map((t) => t.shape).join('') + WALL, 'fill="#110b12"') + `<g clip-path="url(#${P}-ruina)">${el(courses, 'fill="none" stroke="#2e2230" stroke-width=".7"')}<rect y="190" width="300" height="180" fill="url(#${P}-baixo)"/></g>` +
    el(ruin.map((t) => t.lit).join(''), 'fill="none" stroke="#b8c4ec" stroke-width=".8" stroke-opacity=".45"') +
    el(windows, `fill="#ff5a20" stroke="#ff5a20" stroke-width="4" stroke-opacity=".5" filter="url(#${P}-b3)"`) + el(windows, 'fill="#ff9a48"') + el(windows, 'fill="none" stroke="#050204" stroke-width=".8"');
  defs0 += `<clipPath id="${P}-ruina"><path d="${ruin.map((t) => t.shape).join('')}${WALL}"/></clipPath>`;

  // O chão: lajes molhadas que guardam o céu e o vermelho da fenda.
  let sheen = '';
  for (let i = 0; i < 70; i++) { const y = 334 + 90 * (i / 70) ** 1.3; const x = between(q, 0, 300); const w = between(q, 6, 26) * (0.5 + (y - 330) / 70); sheen += `<path d="M${f(x - w)} ${f(y)}Q${f(x)} ${f(y - 0.9)} ${f(x + w)} ${f(y)}Q${f(x)} ${f(y + 0.9)} ${f(x - w)} ${f(y)}Z" fill="${mix(x > 170 ? '#8c98c4' : '#8a4450', '#3a2a38', r())}" fill-opacity="${f(between(r, 0.12, 0.5))}"/>`; }
  let rubble = '';
  for (let i = 0; i < 46; i++) { const [x, y, w] = [between(q, -4, 304), between(q, 322, 338), between(q, 3, 10)]; const h = w * between(q, 0.4, 0.9); rubble += `M${f(x - w)} ${f(y + 3)}L${f(x - w * 0.7)} ${f(y - h * 0.5)}L${f(x - w * 0.1)} ${f(y - h)}L${f(x + w * 0.6)} ${f(y - h * 0.6)}L${f(x + w)} ${f(y + 3)}Z`; }
  const ground = `<rect y="326" width="300" height="94" fill="url(#${P}-chao)"/>` + sheen + el(rubble, 'fill="#0c070b"') + `<rect y="286" width="300" height="80" fill="url(#${P}-bruma)"/>`;

  /** A beira acesa pelo raio: o que sobra da silhueta quando ela anda para a esquerda, macio e só por dentro. */
  const rim = (n: number, o: number, dx: number): string =>
    `<filter id="${P}-beira${n}" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceAlpha" result="a"><feFuncA type="linear" slope="14" intercept="-13"/></feComponentTransfer>` +
    `<feOffset in="a" dx="${dx}" dy=".9" result="b"/><feComposite in="a" in2="b" operator="out"/><feGaussianBlur stdDeviation=".5"/><feComposite in2="a" operator="in" result="c"/><feFlood flood-color="#e6ecff" flood-opacity="${o}"/><feComposite in2="c" operator="in" result="d"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="d"/></feMerge></filter>`;
  const lit = (n: number, d: string): string => `<g filter="url(#${P}-beira${n})">${d}</g>`;

  const defs = `
${blurs(P)}
${zones.defs}${corner.defs}${dust.defs}${smith.defs()}${defs0}
${rim(1, 0.5, -1.4)}${rim(2, 0.95, -1.8)}
${linear(`${P}-ceu`, [0, 0], [0, 420], [[0, '#07060c'], [0.3, '#1c1826'], [0.52, '#3a2632'], [0.68, '#6a2620'], [0.76, '#3a1416'], [1, '#08050a']])}
${radial(`${P}-clarao`, FLASH, 150, [[0, '#dfe6ff', 0.85], [0.2, '#a4b0e4', 0.5], [0.55, '#5c608e', 0.22], [1, '#5c608e', 0]])}
${radial(`${P}-brasa`, [120, 292], 170, [[0, '#e0402a', 0.62], [0.4, '#a02420', 0.34], [1, '#701818', 0]], 0.42)}
${linear(`${P}-baixo`, [0, 200], [0, 340], [[0, '#0a070c', 0], [0.7, '#4a1418', 0.5], [1, '#0a0508', 0.9]])}
<clipPath id="${P}-punhos"><path d="${hands.outline}"/></clipPath>
${linear(`${P}-bruma`, [0, 286], [0, 366], [[0, '#6a4450', 0], [0.5, '#6a4450', 0.42], [1, '#6a4450', 0]])}
${linear(`${P}-chao`, [0, 326], [0, 420], [[0, '#3c1a20'], [0.24, '#1c1118'], [1, '#060408']])}
${radial(`${P}-quieto`, [246, 356], 92, [[0, '#050308', 0.5], [0.6, '#050308', 0.36], [1, '#050308', 0]])}
<linearGradient id="${P}-astro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6a6a"/><stop offset=".5" stop-color="#d01a30"/><stop offset="1" stop-color="#5c0614"/></linearGradient>
<linearGradient id="${P}-fenda" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e01410"/><stop offset=".5" stop-color="#ff4a28"/><stop offset="1" stop-color="#c80a08"/></linearGradient>
${linear(`${P}-cabo`, along(30, -4), along(30, 4), [[0, '#3a0a10'], [0.45, '#a02434'], [0.78, '#e8707a'], [1, '#5a101c']])}
<filter id="${P}-pano" filterUnits="userSpaceOnUse" x="-10" y="150" width="330" height="290" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1"/></filter>
<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="-10" y="80" width="320" height="240" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.25"/></filter>`;

  const fundoLonge = `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` + storm + `<rect width="300" height="420" fill="url(#${P}-clarao)"/><rect width="300" height="420" fill="url(#${P}-brasa)" style="mix-blend-mode:screen"/>` + flash;
  // Os anéis da chuva na poça, atrás da figura.
  let rings = '';
  for (let i = 0; i < 18; i++) { const [x, y] = [between(r, 16, 284), between(r, 352, 408)]; const w = between(r, 3, 8) * (0.4 + (y - 330) / 90); rings += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(w)}" ry="${f(w * 0.24)}" fill="none" stroke="#c0cbee" stroke-width=".5" stroke-opacity="${f(between(r, 0.2, 0.5))}"/>`; }
  const fundoMeio = castle + ground + rings + zones.body;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a figura
  const sombra = soft('M100 176C64 186 44 220 52 266L80 300L96 420H204L214 300L246 282C254 226 234 188 200 176Z', '#020104', 0.5, 'b6');
  const corpo =
    lit(1, capeArt.body) + soft('M106 220L194 220L212 300L206 426L94 426L88 300Z', '#020104', 0.75, 'b6') + lit(1, legs + skirt + tassets) + lit(1, upper) + breast + plackart + star +
    soft('M116 190L184 190L196 210L150 222L104 210Z', '#000', 0.5, 'b3') + lit(2, pauldrons) + gorget + lit(1, plume) + lit(2, helm) + glare;
  const detalhe = soft('M60 262L150 232L188 236L244 284L230 298L190 272L160 286L70 290Z', '#020104', 0.6, 'b3') + lit(1, fores + elbows) + lit(1, sword) + el(hands.outline, `transform="translate(-1 2)" fill="#000" fill-opacity=".85" filter="url(#${P}-b1)"`) + lit(1, hands.body + mail) + lit(1, cuffs);
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe);

  // ---- o primeiro plano: a poça com o vermelho da fenda e o escuro do naipe
  const primeiroPlano = `<rect x="140" y="250" width="160" height="170" fill="url(#${P}-quieto)"/>`;

  // ---- a chuva, inclinada pelo vento, e o respingo onde ela bate no aço
  let [rain, near] = ['', ''];
  for (let i = 0; i < 230; i++) {
    const [x, y, l] = [between(r, -10, 330), between(r, 60, 416), between(r, 7, 17)];
    if (inCalmZone(x, y) || (Math.abs(x - 150) < 34 && y > 96 && y < 200)) continue;
    const d = `M${f(x)} ${f(y)}l${f(-l * 0.3)} ${f(l)}`;
    if (i % 5) rain += d; else near += d;
  }
  const efeitos = el(rain, 'fill="none" stroke="#c4cef2" stroke-width=".5" stroke-opacity=".34"') + el(near, 'fill="none" stroke="#e2e8ff" stroke-width=".8" stroke-opacity=".42"') + dust.body;

  return { defs: defs + hands.defs, fundo, figura, primeiroPlano, efeitos };
}

export const cavaleiroNegro: CardSpec = {
  deck: 'humano',
  file: '05-cavaleiro-negro',
  key: '05',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'Um cavaleiro de armadura negra com filetes carmim e a fenda do elmo acesa, segurando o montante atravessado, sob a tempestade.',
  draw,
};
