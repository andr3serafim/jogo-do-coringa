/**
 * Humano 9, o Paladino (faixa 4). De frente, da coxa para cima, sereno e duro: o veterano de cabelo prateado comprido jogado para trás,
 * barba branca aparada, o rosto escuro na contraluz do sol de trás, com só a sobrancelha e o nariz na penumbra. Armadura de prata gravada,
 * com o sol de ouro no peito e nas ombreiras de três lâminas; o cachecol branco enrolado no pescoço e a capa branca aberta atrás. As duas
 * mãos, de luva de couro, fecham no punho da espada à altura do peito, uma sobre a outra; a espada desce em pé, de ponta para baixo, a
 * lâmina acesa em branco e ouro, com fios de luz como raios. Atrás da cabeça, o sol de raios ondulados e a mandala de ouro em volta; longe, as torres de um
 * castelo na bruma e as brasas no ar. Família de cor: prata, branco e ouro sobre o céu cinza-azulado.
 *
 * Duas luzes mandam em tudo: o sol, por trás, que só pega nas beiras (cabelo, ombreiras, capa), e a lâmina, que acende de baixo as luvas e o
 * peito, e dos lados o tabardo e as escarcelas. A prata reflete as duas e o céu frio da frente.
 */
import { between, blurs, f, group, inCalmZone, rng, star8, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, mirror, mix, move, place, radial, ramp, ribbon, spine } from '../egito/comum.ts';
import { add, barrel, disc, dome, flipped, flipPts, fabric, forge, gloves, type Height, type Metal, type PlateLook, type Scene } from '../armadura.ts';
import { bulk, contour, hexOf, lighting, limb, linearOf, mass, tress, tufts, type Lock, type Vec } from '../pelo.ts';
import { flatten } from '../insignias/forja.ts';
import { fbm, lightning } from '../natureza.ts';
import { dots, type Box } from '../tecido.ts';

const P = 'h09';
const SUN: Pt = [150, 146];
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---- as luzes
const SCENE: Scene = {
  sky: [0.27, 0.33, 0.44],
  ground: [0.03, 0.03, 0.045],
  horizon: 0.8,
  windows: [
    { dir: [-0.5, -0.58, 0.64], wide: 0.8, color: [0.82, 0.92, 1.1] },
    { dir: [0.74, -0.2, 0.64], wide: 0.9, color: [0.26, 0.31, 0.42] },
  ],
  glows: [
    { at: [SUN[0], SUN[1], -40], color: [3.6, 2.3, 1], reach: 74, hard: 2.4 },
    // A lâmina: acende para os lados; para cima, a guarda tapa quase tudo.
    { at: [150, 306, 24], to: [150, 420, 24], color: [2.5, 2.1, 1.5], reach: 30, hard: 3, veil: (x, y) => (y > 296 ? 1 : 0.4 + 0.6 * clamp((Math.abs(x - 150) - 30) / 18)) },
  ],
};
const SILVER: Metal = { tint: [1.02, 1.05, 1.1], matte: 0.16 };
const GOLD: Metal = { tint: [2.5, 1.5, 0.44], matte: 0.12, own: 0.85 };
const HIDE: Metal = { tint: [0.34, 0.135, 0.054], matte: 0.78, own: 0.7 };

// ---- a armadura, do lado esquerdo (o direito é o espelho)
const BREAST = 'M114 194C126 200 138 203 150 203C162 203 174 200 186 194L197 206C191 217 191 229 195 241C193 257 187 271 181 284C171 289 160 291 150 291C140 291 129 289 119 284C113 271 107 257 105 241C109 229 109 217 103 206Z';
const CAP = 'M133 191C126 177 109 171.4 93 175C75 179 62.6 194 60.6 214C60 221 61.4 227 64 231.4C80 223 104 220.6 125 225.6C131.6 215 135 202 133 191Z';
const LAME1 = 'M62.6 228C80 219.4 105 217.6 126 223.6L121.6 240C103 235 84 236.6 66.6 245.6C62.6 240.6 61.4 234 62.6 228Z';
const LAME2 = 'M65.6 243C83 234.6 103 233 122.6 238.6L116.6 254C101 249.6 86 251 71.6 259C67.4 254.6 65.4 249 65.6 243Z';
const UPPER = 'M72 246L111 242C109 258 103 275 95 292L62 292C63 276 66 260 72 246Z';
const CAPE_HALF = ramp([[190, 40], [214, 74], [236, 97], [280, 112], [326, 124], [380, 137], [430, 146]]);

function draw() {
  const r = rng(909);
  const [sx, sy] = SUN;
  const zones = calm(P, '#0d1119', 0.93, false, 'vm');
  // O número pede mais escuro do que a zona comum dá: a mandala e os raios passam por trás dele.
  const quiet = radial(`${P}-quieto`, [54, 76], 86, [[0, '#0d1119', 0.84], [0.66, '#0d1119', 0.74], [1, '#0d1119', 0]]) + radial(`${P}-quieto-d`, [246, 76], 86, [[0, '#0d1119', 0.42], [0.62, '#0d1119', 0.34], [1, '#0d1119', 0]]);
  const corner = calm(`${P}-r`, '#0b0e15', 0.9, false, 'c');
  const dust = film(`${P}-grao`, 9, 0.1);
  const smith = forge(P, { scene: SCENE, metal: SILVER, from: 262, dent: 0.14 });
  const { plate, gold, gem } = smith;
  let defs0 = '';

  /** A placa e o espelho dela. */
  const pair = (d: string, o: PlateLook = {}): string =>
    plate(d, o) + plate(mirror(d), { ...o, form: o.form && flipped(o.form), grooves: o.grooves && mirror(o.grooves), ridges: o.ridges?.map((c) => ({ ...c, line: flipPts(c.line) })), open: o.open && flipped(o.open) });
  const soft = (d: string, c: string, o: number, blur: string): string => el(d, `fill="${c}" fill-opacity="${o}" filter="url(#${P}-${blur})"`);

  // ---- a capa: o pano preso nos ombros, em pregas que abrem para baixo
  const across = (x: number, y: number): number => (x - 150) / CAPE_HALF(y);
  // Cada prega é um dorso redondo entre dois vales estreitos.
  const pleat = (t: number): number => (Math.cos(t) ** 2 + 0.035) ** 0.4;
  const ply = (u: number, v: number): number => u * 9.4 + 0.5 + Math.sin(v * 2.4 + u * 2) * 0.42;
  const folds = (u: number, v: number): number => pleat(ply(u, v)) * 0.7 + pleat(u * 19 + 1.2 - v * 0.8) * 0.14 * (0.4 + v) + Math.cos(u * 3.1 - 0.9) * 0.34;
  const edge = (s: 1 | -1): Pt[] => Array.from({ length: 26 }, (_, i): Pt => { const y = 190 + i * 9.6; return [150 + s * (CAPE_HALF(y) + Math.sin(y / 19 + s) * 1.8 * clamp((y - 240) / 60)), y]; });
  const capeD = [...edge(-1), ...edge(1).reverse()].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z';
  const valley = (x: number, y: number): number => pleat(ply(across(x, y), clamp((y - 200) / 200)));
  const cape = fabric({
    id: `${P}-capa`,
    d: capeD,
    box: [2, 188, 298, 424],
    scene: SCENE,
    height: (x, y) => folds(across(x, y), clamp((y - 200) / 200)) * (6 + 11 * clamp((y - 200) / 150)),
    // Junto do corpo a capa está na sombra dele, e o vale da prega é escuro; à direita, embaixo, ela escurece para o naipe.
    tint: (x, y) => {
      const near = 0.2 + 0.8 * clamp((Math.abs(x - 150) - 44 - (y - 260) * 0.05) / 34);
      const suit = 1 - 0.62 * clamp((x - 180) / 40) * clamp((y - 278) / 50);
      const k = near * suit * (1 - 0.42 * clamp((y - 330) / 90)) * (0.26 + 0.74 * clamp(valley(x, y) * 1.25)) * 0.98;
      return [k, k * 0.97, k * 0.93];
    },
    // O sol atravessa o pano perto da beira.
    through: (x, y) => { const k = clamp((Math.abs(across(x, y)) - 0.88) / 0.12) ** 2 * Math.exp(-(((y - 232) / 56) ** 2)); return [1.3 * k, 0.86 * k, 0.36 * k]; },
    step: 2.2,
    tones: 8,
    haze: `${P}-pano`,
  });
  defs0 += cape.defs;

  const seam = (s: 1 | -1, inner: number): Pt[] => Array.from({ length: 24 }, (_, i): Pt => { const y = 214 + i * 9.4; return [150 + s * (CAPE_HALF(y) - inner + Math.sin(y / 19 + s) * 1.8 * clamp((y - 240) / 60)), y]; });

  // ---- as pernas, o tabardo e as escarcelas
  const thigh: Height = barrel([110, 340], [106, 430], 19, 18);
  const legs = pair('M92 344L88 426L126 426L128 344Z', { form: thigh, metal: { tint: [0.72, 0.76, 0.84], matte: 0.2 }, grooves: 'M89 392C101 397 114 397 127 392' });
  const tabD = 'M125 292C123 330 119 376 115 426L185 426C181 376 177 330 175 292Z';
  const tabard = fabric({
    id: `${P}-tab`,
    d: tabD,
    box: [112, 290, 188, 426],
    scene: SCENE,
    height: (x, y) => pleat((x - 150) / (0.8 + (y - 290) / 420) * 0.17 + 0.5) * (2 + 4 * clamp((y - 292) / 110)),
    tint: (x, y) => { const k = (0.3 + 0.7 * clamp((y - 300) / 34)) * (0.35 + 0.65 * clamp(pleat((x - 150) / (0.8 + (y - 290) / 420) * 0.17 + 0.5) * 1.4)) * 0.36; return [k, k * 0.94, k * 0.82]; },
    step: 1.6,
    haze: `${P}-pano`,
  });
  defs0 += tabard.defs;
  const hemL: Pt[] = [[126.4, 292], [125, 320], [122.6, 352], [120, 386], [117, 426]];
  const braid = (pts: readonly Pt[], w: number): string => el(ribbon(spine(pts, 40), () => w + 0.6), 'fill="#0c0806" fill-opacity=".7"') + el(ribbon(spine(pts, 40), () => w), `fill="url(#${P}-ouro)" filter="url(#${P}-debrum)"`);
  const orfrey = `<g clip-path="url(#${P}-capa)">${([-1, 1] as const).map((k) => braid(seam(k, 6), 1) + el(ribbon(spine(seam(k, 9.4), 60), () => 0.35), 'fill="#d9a54a" fill-opacity=".85"')).join('')}</g>`;
  const cloth = `<g clip-path="url(#${P}-tab)">${braid(hemL, 1.3)}${braid(flipPts(hemL), 1.3)}</g>`;
  // Cada escarcela: quatro lâminas, a de cima por cima.
  const tasset = [3, 2, 1, 0]
    .map((i) => {
      const y = 296 + i * 16.4;
      const [a, b] = [103 - i * 3.4, 128 - i * 0.9];
      return pair(`M${f(a)} ${f(y)}C${f(a + 8)} ${f(y + 3)} ${f(b - 8)} ${f(y + 3.6)} ${f(b)} ${f(y + 2)}L${f(b - 0.8)} ${f(y + 20.4)}C${f(b - 9)} ${f(y + 23.4)} ${f(a + 5)} ${f(y + 22)} ${f(a - 4)} ${f(y + 17.4)}Z`, {
        form: barrel([116 - i * 2, y], [113 - i * 2, y + 20], 19, 20),
        trim: i === 3 ? 1.5 : 0.9,
        lip: 0.9,
        z: 6,
      });
    })
    .join('');

  // ---- o cinto, com as fivelas, a bolsa e o pingente presos nele
  const BELT = 'M106 285C121 292 135 295 150 295C165 295 179 292 194 285L197 298.6C181 305.6 165 308.4 150 308.4C135 308.4 119 305.6 103 298.6Z';
  const belt = plate(BELT, { metal: HIDE, form: (x) => -((x - 150) ** 2) / 90, bevel: 2, lip: 0.8, grooves: 'M105.4 288.6C121 295.4 136 298 150 298C164 298 179 295.4 194.6 288.6M103.8 295.4C120 302 136 305 150 305C164 305 180 302 196.2 295.4' });
  const buckle = (x: number, deg: number): string => {
    const m = place(x, 297.4, deg);
    return gold(move('M-6 -7.6L6 -7.6L6 7.6L-6 7.6ZM-3.6 -5.2L-3.6 5.2L3.6 5.2L3.6 -5.2Z', m).replace('Z', 'Z')) + gold(move('M-4.4 -0.9L5.4 -0.9L5.4 0.9L-4.4 0.9Z', m), 0.4);
  };
  const pouch =
    plate('M92 303C98 301.4 106 302.4 111 305L112 322C106 327.6 96 327 91 321.6Z', { metal: HIDE, form: dome([101, 315], [14, 15], 7), bevel: 2.4, z: 12 }) +
    plate('M91.4 301.6C98 299.4 106 300.4 112 303.4L111.6 311.4C106 316.6 97 316 91 310Z', { metal: { ...HIDE, tint: [0.36, 0.15, 0.06] }, form: dome([101, 306], [15, 12], 6), bevel: 2, z: 14, grooves: 'M93 309C98 313.6 105.4 314 110 310' }) +
    gold(disc(101.6, 313.4, 2)) +
    el('M96 296L95.4 303M108 299L107.6 304', 'stroke="#2a150a" stroke-width="3.4" stroke-linecap="round"') + el('M95.6 296L95 303M107.6 299L107.2 304', 'stroke="#8a5630" stroke-width="1" stroke-linecap="round" stroke-opacity=".8"');
  const pendant =
    el('M187 297C188 304 188.6 309 188.4 314', 'fill="none" stroke="#1a0e06" stroke-width="2.2" stroke-opacity=".8"') + el('M187 297C188 304 188.6 309 188.4 314', 'fill="none" stroke="#e8b455" stroke-width="1.1" stroke-dasharray="1.5 .7"') +
    gold(star8(188.4, 319.6, 6.4, 2.8, 8)) + gem(188.4, 319.6, 1.7);

  // ---- o peito: a quina no meio, a gravura e o sol de ouro atrás do pomo
  const breast = plate(BREAST, {
    form: add(dome([150, 252], [58, 78], 32), (x) => -Math.abs(x - 150) * 0.2),
    bevel: 3.4,
    lip: 1.1,
    trim: 1.7,
    ridges: [{ line: [[114, 212], [124, 236], [121, 268]], width: 1.7, depth: 1.5 }, { line: [[186, 212], [176, 236], [179, 268]], width: 1.7, depth: 1.5 }, { line: [[122, 276], [150, 283], [178, 276]], width: 1.6, depth: 1.3 }],
    grooves: 'M118 207C129 211 140 213 150 213M182 207C171 211 160 213 150 213',
    z: 4,
  });
  const ray = (x: number, y: number, n: number, ro: number, ri: number, w: number): string => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const [c, s, long] = [Math.cos(a), Math.sin(a), i % 2 ? 0.76 : 1];
      const at = (q: number, side: number): string => `${f(x + c * q - s * side)} ${f(y + s * q + c * side)}`;
      d += `M${at(ri, w * 0.7)}Q${at(ri + (ro - ri) * 0.4, w * 1.2)} ${at(ro * long, 0)}Q${at(ri + (ro - ri) * 0.4, -w * 1.2)} ${at(ri, -w * 0.7)}Z`;
    }
    return d;
  };
  // A cinta de baixo do peitoral, com o debrum que sobe em bico por trás das mãos.
  const plackart = plate('M107 251C120 259.6 136 262 150 255C164 262 180 259.6 193 251L187.6 271L181 284C171 289 160 291 150 291C140 291 129 289 119 284L112.4 271Z', { form: add(dome([150, 268], [56, 44], 20), (x) => -Math.abs(x - 150) * 0.2), trim: 1.4, bevel: 3, z: 6 });
  const crest = gold(ray(150, 222, 16, 28, 9, 2.4)) + plate(disc(150, 222, 11), { form: dome([150, 222], [12, 12], 4), bevel: 1.6, trim: 1.5 });

  // ---- os ombros: a concha e duas lâminas por baixo; o sol de ouro com a safira
  const shoulder = dome([99, 212], [44, 43], 34);
  const flutes = 'M71 209C78 194 92 185 110 184M66 222C82 213.4 104 211.6 127 216.4M83 213C76.6 211.6 74.6 204.6 78.8 200.8C82.6 198 86.6 200.8 85.4 204.2C84.4 206.4 81.6 205.8 81.8 203.6M111 210.6C117.4 210 121.6 204 118.6 199.4C115.8 195.6 111 197.4 111.4 201C111.8 203.2 114.6 203.4 114.8 201.2M92 190C95 187.6 99 187.6 102 190';
  const pauldrons =
    pair(LAME2, { form: dome([97, 224], [38, 46], 20), trim: 1.2, z: 8, bevel: 8, lip: 0.9 }) +
    pair(LAME1, { form: dome([98, 216], [42, 46], 24), trim: 1.3, z: 12, bevel: 8, lip: 0.9 }) +
    pair(CAP, { form: shoulder, trim: 2, bevel: 3.2, z: 14, ridges: [{ line: [[70, 212], [80, 195], [94, 186], [112, 183]], width: 1.8, depth: 1.3 }, { line: [[66, 222], [84, 213], [104, 211], [127, 216]], width: 1.8, depth: 1.4 }], grooves: flutes });
  const sunMark = (x: number, y: number): string => gold(ray(x, y, 16, 12.6, 4.4, 1.35)) + gem(x, y, 3.6);
  const rivets = [[70, 236.4], [118.4, 230.6], [73, 250.4], [113.4, 245.4]].flatMap(([x, y]) => [x!, 300 - x!].map((q) => gold(disc(q, y!, 1.15), 0.6))).join('');
  const marks = rivets + sunMark(97, 203) + sunMark(203, 203);

  // ---- os braços: braçal, cotoveleira, avambraço e o canhão da luva
  const upperArm = pair(UPPER, { form: barrel([93, 246], [79, 292], 17, 14.5), metal: { tint: [0.92, 0.96, 1.05], matte: 0.2 }, open: (_, y) => 0.4 + 0.6 * clamp((y - 255) / 9), bevel: 1.6 }) + pair('M66 269.6C75 274 90 273.4 103 267.4L98.4 281C89 285.6 74 286.4 64.4 283Z', { form: barrel([92, 262], [82, 288], 19, 16.5), trim: 1, z: 10, bevel: 2 });
  const foreArm = (x: number, y: number, deg: number, right: boolean, long: number): [string, string] => {
    const m = place(x, y, right ? -deg : deg, 1, right);
    const T = (d: string): string => move(d, m);
    const q = (px: number, py: number): Pt => [m[0] * px + m[2] * py + m[4], m[1] * px + m[3] * py + m[5]];
    const L = long;
    return [
      plate(T(`M0 -11C${f(L * 0.35)} -11.6 ${f(L * 0.7)} -9.6 ${f(L)} -7.8L${f(L)} 8C${f(L * 0.7)} 10.4 ${f(L * 0.35)} 12.4 0 11.4Z`), {
        form: barrel(q(0, 0), q(L, 0), 13.4, 9.4),
        trim: 1.2,
        z: 18,
        ridges: [{ line: [q(5, -2.6), q(L * 0.5, -2.4), q(L - 3, -1.6)], width: 1.5, depth: -1.6 }],
        grooves: T(`M6 5.6C${f(L * 0.4)} 6.6 ${f(L * 0.7)} 5.4 ${f(L - 2)} 4M${f(L - 14)} -9.6C${f(L - 12.6)} -4 ${f(L - 12.6)} 4 ${f(L - 14)} 10M${f(L - 16.4)} -9.9C${f(L - 15)} -4 ${f(L - 15)} 4 ${f(L - 16.4)} 10.3`),
      }),
      plate(T(`M${f(L - 6)} -11C${f(L - 2)} -9.2 ${f(L + 2)} -7.8 ${f(L + 7)} -7.2L${f(L + 7)} 7.4C${f(L + 2)} 8.2 ${f(L - 2)} 9.8 ${f(L - 6)} 11.8C${f(L - 8)} 5 ${f(L - 8)} -4 ${f(L - 6)} -11Z`), {
        metal: { ...HIDE, tint: [0.24, 0.092, 0.036] },
        form: barrel(q(L - 6, 0), q(L + 7, 0), 13, 8.8),
        bevel: 1.8,
        lip: 1.4,
        z: 22,
        grooves: T(`M${f(L - 4.4)} -9.8C${f(L - 6)} -4 ${f(L - 6)} 5 ${f(L - 4.4)} 10.6`),
      }) + el(T(`M${f(L + 4.8)} -6.4C${f(L + 4)} -2 ${f(L + 4)} 3 ${f(L + 4.8)} 6.8`), 'fill="none" stroke="#e0a870" stroke-width=".6" stroke-dasharray="1.5 1" stroke-opacity=".8"'),
    ];
  };
  // A cotoveleira: a concha redonda na dobra, com a asa para fora.
  const elbow = (x: number, y: number, deg: number, right: boolean): string => {
    const m = place(x, y, right ? -deg : deg, 1, right);
    const T = (d: string): string => move(d, m);
    const put = (px: number, py: number): Pt => [m[0] * px + m[2] * py + m[4], m[1] * px + m[3] * py + m[5]];
    return (
      plate(T('M9 -11C16.6 -6.4 19 4 15.6 12L8.6 12.4C11 5 10 -2 4.6 -7Z'), { form: dome([x, y], [21, 20], 10), trim: 0.9, z: 18 }) +
      plate(T('M-9.6 -11.4C-3 -13.8 6 -11.8 10.4 -5.2C13.2 0.4 12.4 7.6 8.4 11.6C2 14.8 -6 14.2 -11 9.8C-14.6 6 -15.4 0 -14 -5C-13 -8.2 -11.8 -10.4 -9.6 -11.4Z'), { form: dome([x, y], [21, 16.5], 12), trim: 1.4, z: 22, ridges: [{ line: [put(-14, 3), put(-4, 1.6), put(9.6, 3.6)], width: 1.5, depth: -1.8 }] }) +
      gold(star8(...put(-1, 1.4), 5.2, 1.9, 8), 0.7)
    );
  };
  const [left, right] = [foreArm(78, 289, -43, false, 57), foreArm(222, 291, -33, true, 48)];
  const arms = left[0] + right[0] + elbow(77, 291, -26, false) + elbow(223, 293, -19, true);

  // ---- a espada, numa peça só: pomo, punho, guarda e lâmina
  const BLADE = 'M140 288L160 288L157 426L143 426Z';
  const vein = lightning(47, [[150, 312], [150.6, 340], [149.4, 368], [150.4, 396], [150, 426]], [], [0.75, 0.5]);
  const blade =
    el('M140 288L143.4 288L145.4 426L143 426Z', 'fill="#ffd27c"') + el('M143.4 288L150 288L150 426L145.4 426Z', `fill="url(#${P}-gume-e)"`) + el('M150 288L156.6 288L154.6 426L150 426Z', `fill="url(#${P}-gume-d)"`) + el('M156.6 288L160 288L157 426L154.6 426Z', 'fill="#fffbea"') +
    el('M143.4 296L145.4 426M156.6 296L154.6 426', 'fill="none" stroke="#b87420" stroke-width=".5" stroke-opacity=".7"') + el('M150 296L150 426', 'fill="none" stroke="#a8641a" stroke-width=".5" stroke-opacity=".6"') +
    el(vein, `fill="#ff9a2a" filter="url(#${P}-b05)"`) + el(vein, 'fill="#fff6d8" fill-opacity=".9"') +
    el('M140 296L143 426M160 296L157 426', 'fill="none" stroke="#7c420c" stroke-width=".9"');
  const glow =
    el(BLADE, `fill="#ffdf96" fill-opacity=".75" filter="url(#${P}-b6)"`) + el(BLADE, `fill="#fff4cc" stroke="#ffd98a" stroke-width="1.6" stroke-opacity=".6" filter="url(#${P}-b1)"`);
  const GRIP = 'M145.8 214L154.2 214L154.2 284L145.8 284Z';
  let wrap = '';
  for (let y = 216; y < 282; y += 3.4) wrap += `M145.8 ${f(y)}C148 ${f(y + 1.6)} 152 ${f(y + 2.6)} 154.2 ${f(y + 2.4)}`;
  const QUILLON = 'M143 281.6C133 282.2 124 282.6 117.6 281.2C112.4 280 108.6 276.6 106.8 272.4C104.6 277 103.6 282 104.4 286.8C103.8 291.4 105 296.4 107.4 300.8C109 296.4 112.8 293.4 118 292.4C124.4 291.2 133 291.8 143 292.2Z';
  const quillon: Height = (x, y) => { const h = 5.6 + 8 * clamp((Math.abs(x - 150) - 30) / 15) ** 2; const q = (y - 286.8) / h; return 5 * Math.sqrt(Math.max(0.04, 1 - q * q)); };
  const tips = [103.4, 196.6].map((x) => gold(disc(x, 286.8, 3.2))).join('') + [121.6, 124.8, 178.4, 175.2].map((x) => gold(`M${x - 1.1} 280.4C${x + 0.6} 284 ${x + 0.6} 289.6 ${x - 1.1} 293.2L${x + 1.1} 293.2C${x + 2.6} 289.6 ${x + 2.6} 284 ${x + 1.1} 280.4Z`, 0.6)).join('');
  const SHIELD = 'M150 272.6C157.4 273.2 162.4 277 164 282.6C165 289 162.6 294.6 158.8 299.4C155.6 303.4 152.8 307.4 150 312.6C147.2 307.4 144.4 303.4 141.2 299.4C137.4 294.6 135 289 136 282.6C137.6 277 142.6 273.2 150 272.6Z';
  const guard =
    plate(QUILLON, { metal: GOLD, form: quillon, bevel: 1.2, lip: 0.6, z: 26, drop: 0.9, fall: [0, 2.4] }) + plate(mirror(QUILLON), { metal: GOLD, form: flipped(quillon), bevel: 1.2, lip: 0.6, z: 26, drop: 0.9, fall: [0, 2.4] }) + tips +
    plate(SHIELD, { metal: GOLD, form: dome([150, 287], [17, 24], 9), bevel: 1.6, trim: 1.2, z: 28, drop: 0.9, fall: [0, 2.4] }) + gold(ray(150, 287, 12, 11.4, 4.6, 1.3), 0.6);
  const pommel = plate('M150 203.4C154.2 203.4 157.4 206.4 157.4 210.4C157.4 214.4 154.4 217.6 150 217.6C145.6 217.6 142.6 214.4 142.6 210.4C142.6 206.4 145.8 203.4 150 203.4Z', { metal: GOLD, form: dome([150, 210.4], [8, 7.6], 6.4), bevel: 1, z: 24 }) + gold(star8(150, 210.2, 4.8, 1.7, 8), 0.5) + plate('M144.6 217L155.4 217L155 220.6L145 220.6Z', { metal: GOLD, form: barrel([150, 214], [150, 224], 5.6, 5.6), bevel: 0.8, z: 24 });
  const sword =
    glow + blade + el(GRIP, `fill="url(#${P}-cabo)" stroke="#0c0604" stroke-width=".8"`) + el(wrap, 'fill="none" stroke="#1c0c05" stroke-width="1.5" transform="translate(0 .5)"') + el(wrap, 'fill="none" stroke="#e0a850" stroke-width=".8"') + pommel + `<g transform="translate(0 3)">${guard}${gem(150, 287, 4.2)}</g>`;

  // ---- as mãos de luva
  const hands = gloves(P, {
    fists: [{ at: [149.4, 256.6], side: 1, deg: 8, s: 0.9 }, { at: [150.6, 236], side: -1, deg: -10, s: 0.9, thumb: true }],
    mid: [150, 246],
    lamps: [
      { dir: [-0.5, -0.66, 0.56], color: [0.9, 0.98, 1.15], wrap: 0.1, gloss: 0.6, shine: 18, shadow: 0.4, glint: [0.75, 0.82, 0.95] },
      { at: [150, 316, 26], color: [2.6, 1.9, 1.1], reach: 34, wrap: 0.1, gloss: 0.2, shine: 10, shadow: 0.2 },
    ],
    ambient: [0.16, 0.17, 0.2],
    tint: linearOf('#4e3020'),
    haze: `${P}-junta`,
    step: 0.9,
  });

  // ---- o cachecol: três voltas de linho, uma por cima da outra, com as rugas correndo por elas
  const coil = (pts: readonly Pt[], rad: number, z: number, ph: number) => ({ ks: spine(pts, 40), rad, z, ph });
  const taper = (u: number): number => 0.7 + 0.3 * Math.sin(Math.PI * clamp(u, 0.02, 0.98)) ** 0.7;
  const coils = [
    coil([[132, 156], [128, 171], [136, 182.6], [150, 186], [164, 182.6], [172, 171], [168, 156]], 8, 0, 0),
    coil([[129, 158], [118, 176], [129, 192], [150, 197], [171, 191], [182, 176], [171, 158]], 8.6, 5, 2),
    coil([[127, 162], [111, 180], [123, 200], [149, 207.4], [176, 200], [189, 180], [173, 162]], 9, 10, 4),
    coil([[121, 172], [122, 187], [142, 199], [166, 203], [182, 197]], 7, 20, 1),
  ];
  const scarfD = coils.map((c) => ribbon(c.ks, (u) => c.rad * taper(u))).join('');
  const crease = fbm(311, 3);
  const wound = (x: number, y: number): { z: number; open: number } => {
    let [z, own, crest] = [-9, -1, 1];
    const gaps: number[] = [];
    coils.forEach((c, i) => {
      let [best, side, u] = [1e9, 0, 0];
      for (const k of c.ks) {
        const [dx, dy] = [x - k.p[0], y - k.p[1]];
        const q = dx * dx + dy * dy;
        if (q < best) [best, side, u] = [q, dx * k.n[0] + dy * k.n[1], k.u + (dx * k.t[0] + dy * k.t[1]) / 92];
      }
      const rad = c.rad * taper(u);
      const q = Math.sqrt(best) / rad;
      gaps.push(Math.sqrt(best) - rad);
      if (q >= 1) return;
      const pipe = pleat(side * 0.4 + c.ph + Math.sin(u * 4.4 + c.ph) * 1.5);
      const wrinkle = (pipe - 0.6) * 3.4 + crease(u * 2.4 + c.ph * 3, side / 14) * 0.8;
      const h = c.z + Math.sqrt(1 - q * q) * rad * 0.9 + wrinkle * Math.min(1, (1 - q) * 3);
      if (h > z) [z, own, crest] = [h, i, pipe];
    });
    // A volta de cima joga sombra na de baixo, rente a ela.
    let open = 0.3 + 0.7 * clamp(crest * 1.25);
    coils.forEach((c, i) => { if (own >= 0 && i !== own && c.z > coils[own]!.z && gaps[i]! > 0) open = Math.min(open, 0.2 + 0.8 * clamp(gaps[i]! / 4.6)); });
    return { z, open };
  };
  const scarf = fabric({
    id: `${P}-cachecol`,
    d: scarfD,
    box: [98, 156, 202, 222],
    scene: SCENE,
    height: (x, y) => wound(x, y).z,
    tint: (x, y) => { const k = wound(x, y).open * (0.35 + 0.65 * clamp((Math.hypot((x - 150) * 0.8, y - 160) - 14) / 16)) * 2; return [k, k * 0.98, k * 0.94]; },
    z: 10,
    step: 1.12,
    tones: 7,
    haze: `${P}-linho`,
  });
  defs0 += scarf.defs;
  const scarfAll = el(scarfD, `transform="translate(0 2.4)" fill="#05060c" fill-opacity=".8" filter="url(#${P}-b2)"`) + scarf.body;

  // ---- a cabeça: o rosto é um relevo no escuro (arcada, nariz, faces), sem olho nem boca, recortado pela luz de trás
  const FZ = 3.2;
  const up = (x: number, y: number): Pt => [(x - 150) * FZ + 150, (y - 142) * FZ + 210];
  const lump = (x: number, y: number, z: number, rx: number, ry: number, rz: number, deg = 0) => mass([...up(x, y), z * FZ], [rx * FZ, ry * FZ, rz * FZ], deg);
  const bone = (...pts: readonly (readonly [number, number, number, number])[]) => limb(pts.map(([x, y, z, q]) => [...up(x, y), z * FZ, q * FZ] as const));
  const crinkle = (width: number, depth: number, ...line: readonly Pt[]) => ({ line: line.map(([x, y]) => up(x, y)), width: width * FZ, depth: depth * FZ });
  const face = bulk(
    [
      lump(150, 130, -3, 15, 18, 15),
      bone([150, 146, 1, 13.2], [150, 156, 1, 11], [150, 164, 2, 8]),
      lump(142.2, 146, 6.6, 4.6, 2.6, 5, -28),
      lump(157.8, 146, 6.6, 4.6, 2.6, 5, 28),
      bone([138.6, 136, 8, 1.8], [143, 133.6, 11.4, 2.3], [147.6, 134.8, 13.2, 1.9]),
      bone([161.4, 136, 8, 1.8], [157, 133.6, 11.4, 2.3], [152.4, 134.8, 13.2, 1.9]),
      bone([150, 134.6, 12.6, 1.9], [150, 141, 15.4, 1.7], [150, 147.4, 18, 2.4]),
      bone([146.8, 149, 13.6, 1.5], [150, 149.6, 15.6, 1.6], [153.2, 149, 13.6, 1.5]),
    ],
    { join: 5, fold: 12, creases: [crinkle(1.5, 2.2, [139.8, 138.6], [143.4, 139.4], [147, 139.8]), crinkle(1.5, 2.2, [160.2, 138.6], [156.6, 139.4], [153, 139.8]), crinkle(0.8, 0.9, [146, 149], [143, 152.4], [141.6, 156]), crinkle(0.8, 0.9, [154, 149], [157, 152.4], [158.4, 156]), crinkle(0.6, 0.7, [149, 130], [148.6, 133], [149, 136]), crinkle(0.7, 0.5, [142, 126], [150, 125], [158, 126])] },
  );
  const faceBox: Box = [130, 108, 170, 176];
  const faceD = move(contour(face, [-6, -6, 306, 426], -0.8, 3), [1 / FZ, 0, 0, 1 / FZ, 150 - 150 / FZ, 142 - 210 / FZ]);
  const faceLight = lighting(
    face,
    [
      { dir: [-0.97, -0.14, -0.05], color: [2.2, 1.7, 1.2], wrap: 0, tight: 2, rim: 2 * FZ, shadow: 0 },
      { dir: [0.97, -0.14, -0.05], color: [2.2, 1.7, 1.2], wrap: 0, tight: 2, rim: 2 * FZ, shadow: 0 },
      { dir: [-0.62, -0.56, 0.5], color: [0.25, 0.27, 0.34], wrap: 0, shadow: 0.7 },
      { dir: [0, 0.9, 0.4], color: [0.13, 0.1, 0.07], wrap: 0, shadow: 0.4 },
    ],
    [0.022, 0.023, 0.034],
  );
  const SKIN = linearOf('#a87f68');
  const faceDots = dots({ box: faceBox, step: 0.8, tones: 5, haze: `${P}-pele`, at: (x, y) => { const [a, b] = up(x, y); if (face.edge(a, b) > 3) return undefined; const d = faceLight(a, b, 0).diffuse; return [SKIN[0] * d[0], SKIN[1] * d[1], SKIN[2] * d[2]]; } });
  defs0 += `<clipPath id="${P}-rosto-c"><path d="${faceD}"/></clipPath>`;

  // O cabelo e a barba: prata fria na sombra e, na beira de fora, o fio de luz do sol que está atrás.
  const HAIR = 'M150 95.4C136.6 95.2 126 103 122.6 117.6C120 131 120.4 146 117.4 160C115 172 112 183 108 193L134 190L139 160L161 160L166 190L192 193C188 183 185 172 182.6 160C179.6 146 180 131 177.4 117.6C174 103 163.4 95.2 150 95.4Z';
  const BEARD = 'M135.6 140C134.4 150 134.6 160 137.4 167.4C140 174.6 144.6 179.6 150 180.6C155.4 179.6 160 174.6 162.6 167.4C165.4 160 165.6 150 164.4 140C163 149 158 152.6 150 152.6C142 152.6 137 149 135.6 140Z';
  const rimOf = (d: string): Height => {
    const ring = flatten(d)[0]!;
    return (x, y) => {
      let best = 1e9;
      ring.forEach(([ax, ay], i) => {
        const [bx, by] = ring[(i + 1) % ring.length]!;
        const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1));
        best = Math.min(best, Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y));
      });
      return best;
    };
  };
  const hairRim = rimOf(HAIR);
  const silver = (rim: (x: number, y: number) => number) => (x: number, y: number, k: number): string => {
    const o = rim(x, y);
    const deep = blend(linearOf('#4a4d58'), linearOf('#d8ccb4'), o);
    const mid = blend(linearOf('#a9adb6'), linearOf('#fff6e2'), o);
    const top = blend(linearOf('#ffffff'), linearOf('#fffdf4'), o);
    return hexOf(k < 0.5 ? blend(deep, mid, k * 2) : blend(mid, top, k * 2 - 1));
  };
  // A risca fica um pouco para a esquerda, e não no meio exato: o alto do cabelo inteiro anda com ela.
  const lean = (y: number): number => 2.6 * clamp((122 - y) / 20);
  const part = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [x - lean(y), y]);
  // A beira só conta do lado de fora e acima dos ombros.
  const outer = (x: number, y: number): number => clamp(1 - hairRim(x + lean(y), y) / 4.4) * clamp(clamp((Math.abs(x - 150) - 14) / 10) + clamp((114 - y) / 8)) * clamp((190 - y) / 20);
  const sides = (seed: number, n: number, per: number, w: number, lane: (t: number, q: number) => Pt[]): Lock[] => [
    ...tufts(seed, { n, per, span: 0.24, w, lit: -1, lane: (t, q) => part(lane(t, q())) }),
    ...tufts(seed + 1, { n, per, span: 0.24, w, lit: 1, lane: (t, q) => part(flipPts(lane(t, q() * 0.8 + 0.1))) }),
  ];
  // Por baixo dos fios, a massa do cabelo e a da barba: nenhuma fresta deixa ver o sol.
  const lining = el(HAIR, `fill="url(#${P}-forro)"`) + el('M129 146L171 146L176 198L124 198Z', `fill="#0d0e15" filter="url(#${P}-b1)"`);
  const beardUnder = el(BEARD, `transform="translate(0 1.6)" fill="#05060a" fill-opacity=".7" filter="url(#${P}-b1)"`) + el(BEARD, `fill="#23252f" filter="url(#${P}-b05)"`);
  // Cada mecha nasce na linha da testa, sobe para trás, vira e desce: a da têmpora corre rente ao rosto; a do meio dá a volta por fora.
  const NEAR: readonly Pt[] = [[137.4, 129], [136.6, 126], [135.4, 127], [134.6, 133], [134, 144], [132.4, 158], [129, 174], [124, 190]];
  const FAR: readonly Pt[] = [[149.8, 119], [150.2, 104], [148.4, 96], [138, 95], [127, 104.4], [121.8, 124], [117.4, 157], [108.6, 190]];
  const lane = (t: number, q: number): Pt[] => NEAR.map(([x, y], i): Pt => { const [a, b] = FAR[i]!; const sway = Math.sin(i * 1.45 + t * 6) * 2.5 * (i / 7); return [x + (a - x) * t + sway, y + (b - y) * t - (i ? 0 : Math.sin(t * Math.PI) * 2.4) + (i > 6 ? q * 12 - 7 : 0)]; });
  // Os fios do alto passam por cima da cabeça e somem atrás dela: quem os corta é a cúpula, não a ponta deles.
  const crown = tufts(765, { n: 4, per: 7, span: 0.4, w: 2, gather: 0.2, lit: 1, order: (t) => -Math.abs(t - 0.56), lane: (t, q) => { const v = t * 2 - 1.08; return part([[150.4 + v * 3.4, 119.4 + (q() - 0.5) * 2], [150.4 + v * 5, 110], [150.2 + v * 8, 101.4 + v * v], [150 + v * 12, 93], [150 + v * 15, 86]]); } });
  const bangs = [
    ...tufts(791, { n: 1, per: 5, span: 0.6, w: 1, lit: 1, lane: (t, q) => [[144.4 + t * 2, 118], [140.6 + t * 1.6, 121.4], [138.2 + t, 128], [137.4 + t * 1.4, 137 + q() * 3]] }),
    ...tufts(793, { n: 1, per: 4, span: 0.6, w: 0.9, lit: 1, lane: (t, q) => [[157 - t * 2, 118.4], [160.4 - t * 1.4, 122], [162.4 - t, 128], [162.8 - t * 1.4, 134.6 + q() * 3]] }),
  ];
  const hair = `<g clip-path="url(#${P}-cabelo)">${tress(77, crown, silver(outer), { strands: 3, width: 0.45 })}</g>` + tress(75, sides(751, 11, 6, 1.6, lane), silver(outer), { strands: 3, width: 0.45 }) + tress(79, bangs, silver(() => 0), { strands: 2, width: 0.4 });
  defs0 += `<clipPath id="${P}-cabelo"><path d="${HAIR}"/></clipPath>`;
  const beardRim = rimOf(BEARD);
  const beard = tress(
    78,
    [
      ...sides(781, 6, 7, 1.25, (t, q) => { const x = 135.4 + t * 13.8; return [[x, 139 + 15 * t ** 0.6], [x - 0.8 + t * 0.6, 151 + t * 9], [x + 0.6 - t * 0.2, 161.6 + t * 8], [x + 5 - t * 4.6, 171 + t * 9 + q * 2]]; }),
      ...tufts(785, { n: 2, per: 6, span: 0.5, w: 1.1, lit: 1, lane: (t, q) => [[147.8 + t * 4.4, 151.6], [147.6 + t * 4.8, 160], [148.4 + t * 3.2, 168], [149.2 + t * 1.6, 177.6 + q() * 2]] }),
      ...sides(787, 3, 6, 1.25, (t, q) => [[149.8 - t * 1.4, 151 + t * 2.4], [146.4 - t * 1.4, 151.6 + t * 3.4], [142.4 - t * 0.2, 154.6 + t * 4.4], [139.4 + t * 2, 159.6 + t * 6 + q]]),
    ],
    silver((x, y) => clamp(1 - beardRim(x, y) / 3.4) * clamp((Math.abs(x - 150) - 8) / 6) * 0.3),
    { strands: 3, width: 0.42 },
  );
  const head = `<g clip-path="url(#${P}-rosto-c)">${faceDots}</g>`;

  // ---- o fundo: o céu, o sol de raios ondulados, a mandala e o castelo na bruma
  const flame = (a: number, r0: number, len: number, w: number, phase: number): string => {
    const [l, q]: [string[], string[]] = [[], []];
    const [nx, ny] = [-Math.sin(a), Math.cos(a)];
    for (let k = 0; k <= 18; k++) {
      const t = k / 18;
      const rr = r0 + len * t;
      const bend = Math.sin(t * Math.PI * 2.3 + phase) * 6.4 * t;
      const ww = w * (1 - t) ** 0.9 * (0.75 + 0.25 * Math.sin(t * 7 + phase));
      const [cx, cy] = [sx + Math.cos(a) * rr + nx * bend, sy + Math.sin(a) * rr + ny * bend];
      l.push(`${f(cx + nx * ww)} ${f(cy + ny * ww)}`);
      q.push(`${f(cx - nx * ww)} ${f(cy - ny * ww)}`);
    }
    return `M${l.join('L')}L${q.reverse().join('L')}Z`;
  };
  let [flames, cores, wisps] = ['', '', ''];
  const q = rng(919);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + 0.05;
    const [len, ph] = [i % 2 ? between(q, 52, 66) : between(q, 84, 104), between(q, 0, 6)];
    flames += flame(a, 28, len, i % 2 ? 5.6 : 8.4, ph);
    cores += flame(a, 28, len * 0.86, i % 2 ? 2.8 : 4.4, ph);
    wisps += flame(a + between(q, 0.05, 0.16), 34, len * between(q, 0.8, 1.2), 1, ph + 1);
  }
  const spot = (a: number, d: number): string => `${f(sx + Math.cos(a) * d)} ${f(sy + Math.sin(a) * d)}`;
  let lattice = '';
  for (let i = 0; i < 48; i++) {
    const [a, b, c] = [(i / 48) * Math.PI * 2, ((i + 0.5) / 48) * Math.PI * 2, ((i + 1) / 48) * Math.PI * 2];
    lattice += `M${spot(a, 124)}L${spot(b, 131)}L${spot(c, 124)}M${spot(a, 138)}L${spot(b, 131)}L${spot(c, 138)}`;
  }
  let small = '';
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; small += ray(sx + Math.cos(a) * 118, sy + Math.sin(a) * 118, 8, 9, 3, 1.3); }
  const ring = (d: number): string => `<circle cx="${sx}" cy="${sy}" r="${d}"/>`;
  const mandala =
    `<g fill="none" stroke="#ffcf70" stroke-opacity=".35" stroke-width="3.4" filter="url(#${P}-b2)">${ring(116)}${ring(140)}</g>` +
    `<g fill="none" stroke="url(#${P}-aro)"><g stroke-width="1.5">${ring(116)}${ring(140)}</g><g stroke-width=".6">${ring(120)}${ring(143)}</g><path d="${lattice}" stroke-width=".75"/></g>` +
    el(small, `fill="url(#${P}-aro)"`);
  // As torres: um plano longe, quase bruma, e um perto, com ameias, telhado em cone e janelas acesas.
  const tower = (x: number, w: number, top: number, roof: number): string => {
    const h = w / 2;
    let d = `M${f(x - h)} 380L${f(x - h)} ${f(top + 6)}L${f(x - h - 1.6)} ${f(top + 4)}L${f(x - h - 1.6)} ${f(top)}`;
    const n = Math.max(3, Math.round(w / 3.4)) * 2 - 1;
    for (let i = 0; i < n; i++) { const [a, b] = [x - h - 1.6 + ((w + 3.2) * i) / n, x - h - 1.6 + ((w + 3.2) * (i + 1)) / n]; const y = i % 2 ? top + 2 : top; d += `L${f(a)} ${f(y)}L${f(b)} ${f(y)}`; }
    d += `L${f(x + h + 1.6)} ${f(top + 4)}L${f(x + h)} ${f(top + 6)}L${f(x + h)} 380Z`;
    return d + (roof ? `M${f(x - h * 0.8)} ${f(top + 1)}Q${f(x - h * 0.2)} ${f(top - roof * 0.45)} ${f(x)} ${f(top - roof)}Q${f(x + h * 0.2)} ${f(top - roof * 0.45)} ${f(x + h * 0.8)} ${f(top + 1)}Z` : '');
  };
  const farTowers = tower(60, 8, 274, 18) + tower(8, 10, 236, 20) + tower(74, 6, 296, 12) + tower(238, 8, 280, 16) + tower(292, 10, 232, 22) + tower(226, 6, 298, 12) + 'M-4 300L90 312L90 380L-4 380ZM210 312L304 296L304 380L210 380Z';
  const nearTowers = tower(24, 15, 262, 26) + tower(46, 11, 292, 0) + tower(276, 15, 256, 28) + tower(254, 11, 288, 0) + 'M-4 312L60 318L60 420L-4 420ZM242 316L304 308L304 420L242 420Z';
  let lamps = '';
  for (const [x, y] of [[24, 280], [22, 296], [46, 304], [276, 274], [278, 290], [254, 300]] as const) lamps += `M${x - 0.9} ${y}L${x - 0.9} ${y - 3}Q${x} ${y - 4.6} ${x + 0.9} ${y - 3}L${x + 0.9} ${y}Z`;

  const defs = `
${blurs(P)}
${zones.defs}${quiet}${corner.defs}${dust.defs}${smith.defs()}${defs0}
${radial(`${P}-ceu`, SUN, 300, [[0, '#fff0c0'], [0.13, '#e8bc68'], [0.27, '#8d8272'], [0.44, '#4d5868'], [0.7, '#28313f'], [1, '#10151e']])}
${radial(`${P}-halo`, SUN, 118, [[0, '#fffbe6'], [0.3, '#ffe7a0', 0.95], [0.6, '#f2ae44', 0.42], [1, '#e89a30', 0]])}
${radial(`${P}-chama`, SUN, 134, [[0.2, '#fff0b8'], [0.45, '#ffcc50'], [0.78, '#e8982a', 0.9], [1, '#b86a18', 0.3]])}
${radial(`${P}-miolo`, SUN, 118, [[0.2, '#ffffff'], [0.6, '#ffe89a', 0.9], [1, '#ffc850', 0.1]])}
${radial(`${P}-transborda`, SUN, 104, [[0, '#ffc860', 0], [0.2, '#ffc860', 0], [0.4, '#ffcf78', 0.34], [0.62, '#f0a848', 0.16], [1, '#e89a30', 0]])}
${linear(`${P}-aro`, [150, 6], [150, 290], [[0, '#7a5a26'], [0.35, '#ffe09a'], [0.7, '#e0a94c'], [1, '#8a6a34']])}
${linear(`${P}-bruma`, [0, 250], [0, 350], [[0, '#9a9ca0', 0], [0.5, '#8d9198', 0.62], [1, '#4a505a', 0.9]])}
${linear(`${P}-forro`, [0, 100], [0, 190], [[0, '#d8ccb0'], [0.22, '#a4a7b0'], [0.6, '#7c7f8a'], [1, '#464954']])}
${linear(`${P}-cabo`, [145.8, 0], [154.2, 0], [[0, '#4a2814'], [0.3, '#a0623a'], [0.7, '#5a3018'], [1, '#1e0e06']])}
${linear(`${P}-gume-e`, [140, 0], [150, 0], [[0, '#fff2cc'], [0.5, '#fffef6'], [1, '#ffffff']])}
${linear(`${P}-gume-d`, [150, 0], [160, 0], [[0, '#fbd388'], [0.45, '#ffe2a6'], [1, '#fff0ca']])}
<filter id="${P}-pele" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".42"/></filter>
<filter id="${P}-linho" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".78"/></filter>
<filter id="${P}-pano" filterUnits="userSpaceOnUse" x="-10" y="150" width="320" height="290" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.05"/></filter>
<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".011 .026" numOctaves="5" seed="94"/><feColorMatrix type="matrix" values="0 0 0 0 .78  0 0 0 0 .76  0 0 0 0 .74  2.6 0 0 0 -1.05"/></filter>`;

  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" filter="url(#${P}-nuvem)" opacity=".4" style="mix-blend-mode:soft-light"/>` +
    el(farTowers, 'fill="#59616d" fill-opacity=".75"') + `<rect y="230" width="300" height="190" fill="url(#${P}-bruma)" fill-opacity=".7"/>` + el(nearTowers, 'fill="#2c333f"') + el(lamps, 'fill="#ffc870"') + `<rect y="250" width="300" height="170" fill="url(#${P}-bruma)" fill-opacity=".55"/>` +
    mandala;
  const fundoMeio =
    `<circle cx="${sx}" cy="${sy}" r="118" fill="url(#${P}-halo)"/>` +
    el(flames, `fill="url(#${P}-chama)" fill-opacity=".6" filter="url(#${P}-b3)"`) + el(flames, `fill="url(#${P}-chama)"`) + el(wisps, `fill="url(#${P}-miolo)" fill-opacity=".55"`) + el(cores, `fill="url(#${P}-miolo)" filter="url(#${P}-b05)"`) +
    `<circle cx="${sx}" cy="${sy}" r="42" fill="#fffbe8" filter="url(#${P}-b6)"/>` + zones.body + `<rect width="170" height="190" fill="url(#${P}-quieto)"/><rect x="130" width="170" height="190" fill="url(#${P}-quieto-d)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a figura
  const sombra = soft('M96 190C70 200 56 226 60 262L84 300L84 420H216L216 300L240 262C244 226 230 200 204 190Z', '#04050a', 0.6, 'b6');
  const corpo =
    cape.body + orfrey + soft('M112 236L188 236L206 300L204 424L96 424L94 300Z', '#04050a', 0.7, 'b6') + legs + tabard.body + cloth + tasset + upperArm + breast + plackart + crest + belt + buckle(124, 12) + buckle(176, -12) + pouch + pendant +
    lining + pauldrons + marks + scarfAll + head + beardUnder + beard + hair;
  const detalhe = soft('M72 284L120 240L150 226L178 250L226 282L222 304L176 278L150 280L122 262L82 304Z', '#05060c', 0.5, 'b3') + arms + sword + el(hands.outline, `transform="translate(0 2)" fill="#05030a" fill-opacity=".8" filter="url(#${P}-b1)"`) + hands.body + left[1] + right[1];
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, `<circle cx="${sx}" cy="${sy}" r="104" fill="url(#${P}-transborda)" style="mix-blend-mode:screen"/>`);

  // ---- o primeiro plano: o escuro do naipe e, por cima dele, a lâmina com os fios de luz
  const threads =
    lightning(41, [[150.6, 318], [160, 325], [168, 338], [166, 358]], [[[165, 330], [174, 336]]], [0.75, 0.1]) + lightning(42, [[149.6, 336], [140, 342], [131, 354], [133, 374]], [[[134, 346], [126, 350]]], [0.75, 0.1]) +
    lightning(43, [[150, 372], [159, 378], [166, 388], [163, 404]], [], [0.65, 0.1]) + lightning(44, [[150, 386], [141, 391], [134, 400], [136, 414]], [], [0.65, 0.1]);
  const tip = `<g mask="url(#${P}-ponta-m)">${el(BLADE, `fill="#ffdf96" fill-opacity=".6" filter="url(#${P}-b3)"`)}${blade}</g>`;
  const bolts = el(threads, `fill="#ffd27a" filter="url(#${P}-b1)"`) + el(threads, 'fill="#fffbe6"');
  const primeiroPlano = corner.body + tip + bolts;
  const mask = `${linear(`${P}-ponta-g`, [0, 306], [0, 326], [[0, '#000'], [1, '#fff']])}<mask id="${P}-ponta-m" maskUnits="userSpaceOnUse" x="120" y="296" width="60" height="130"><rect x="120" y="296" width="60" height="130" fill="url(#${P}-ponta-g)"/></mask>`;

  // As brasas: poucas, miúdas, longe do rosto, das mãos e da lâmina.
  let embers = '';
  for (let i = 0; i < 46; i++) {
    const [x, y] = [between(r, 12, 288), between(r, 120, 400)];
    if (inCalmZone(x, y) || Math.abs(x - 150) < 66) continue;
    embers += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.4, 1.2))}" fill="${mix('#ff9a3a', '#fff0b8', r())}" fill-opacity="${f(between(r, 0.5, 1))}"/>`;
  }
  const efeitos = `<g filter="url(#${P}-b1)" opacity=".8">${embers}</g>${embers}${dust.body}`;

  return { defs: defs + mask + hands.defs, fundo, figura, primeiroPlano, efeitos };
}

export const paladino: CardSpec = {
  deck: 'humano',
  file: '09-paladino',
  key: '09',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'Um paladino veterano de cabelo prateado e rosto na contraluz, armadura de prata com sóis de ouro e capa branca, com as duas mãos na espada acesa de ponta para baixo, diante do sol.',
  draw,
};
