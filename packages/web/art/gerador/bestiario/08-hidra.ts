/**
 * Bestiário 8, a Hidra (faixa 4: colosso). Cinco cabeças em cinco poses sobem de um corpo meio afundado num pântano bioluminescente: a que dá o
 * bote (esquerda, de boca escancarada e chifre no focinho), a velha do chifre quebrado (esquerda, alta), a que urra para o céu (centro), a esguia do
 * pescoço enrolado em S (direita, boca fechada, leque na nuca) e a víbora que sibila (direita, baixa, língua bifurcada). A claridade da névoa vem do
 * alto; o pântano acende por trás e por baixo, em verde; a lanterna, à esquerda, esquenta o que está perto dela. Cada escama é uma peça
 * (`escama.ts`). O canto do naipe do campo fica nos juncos escuros.
 */
import { between, blurs, f, fadeMask, group, motes, rng, sample, type CardSpec, type Pt } from '../lib.ts';
import { at, calm, el, film, linear, off, place, radial, ramp, relief, ribbon, round, move, spine, type Matrix } from '../egito/comum.ts';
import { bulk, hexOf, linearOf, mass, within, type Bulk, type Mass, type Part, type Vec } from '../pelo.ts';
import { armPart, wetLight, type Arm, type WetLamp } from '../molhado.ts';
import { crest, mask, scaly, scute } from '../escama.ts';
import { fbm } from '../natureza.ts';

const P = 'b08';

const LAMPS: WetLamp[] = [
  { dir: [-0.4, -0.72, 0.56], color: [1.02, 1.38, 1.12], wrap: 0.08, gloss: 0.34, shine: 22, shadow: 0.85 },
  { at: [158, 214, -34], color: [0.3, 3.2, 1.9], reach: 90, tight: 1.5, wrap: 0, gloss: 0.3, shine: 16, shadow: 0.2 },
  { dir: [0.08, 0.9, 0.36], color: [0.06, 0.62, 0.38], wrap: 0, tight: 1.5, gloss: 0.2, shadow: 0.5 },
  { at: [50, 300, 42], color: [4.4, 2.05, 0.5], reach: 34, wrap: 0.05, gloss: 0.4, shine: 20, shadow: 0.7 },
];
const AMBIENT: Vec = [0.075, 0.125, 0.11];

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = clamp(k);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const poly = (pts: readonly Pt[]): string => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;

/** A cor de cada cabeça e do pescoço dela: o dorso, o lado e a faixa. */
interface Skin {
  back: Vec;
  side: Vec;
  band: Vec;
  belly: Vec;
}
const skin = (back: string, side: string, band: string, belly: string): Skin => ({ back: linearOf(back), side: linearOf(side), band: linearOf(band), belly: linearOf(belly) });
const OLD = skin('#2c4238', '#56705a', '#7d8a68', '#a5a888');
const SLIM = skin('#17413c', '#2f7466', '#5fa083', '#b4c69a');
const LORD = skin('#1c4634', '#3d8058', '#86a85a', '#c4c890');
const VIPER = skin('#35451f', '#6c7f38', '#a3a24c', '#c9c28a');
const FURY = skin('#1f4230', '#477a4c', '#8b9a4e', '#c2bc86');

interface Head {
  at: Pt;
  deg: number;
  s: number;
  flip: boolean;
  open: number;
  /** Do focinho à nuca; do canto da boca ao focinho; do canto ao queixo; do queixo à garganta. */
  top: Pt[];
  lip: Pt[];
  gum: Pt[];
  chin: Pt[];
  skull: readonly (readonly [number, number, number, number, number, number, number])[];
  jaw: readonly (readonly [number, number, number, number, number, number, number])[];
  eye: Pt;
  brow: string;
  nose: Pt;
  horns: { pts: Pt[]; w: number; back?: boolean; broken?: boolean }[];
  up: readonly (readonly [number, number])[];
  low: readonly (readonly [number, number])[];
  /** Os espinhos da bochecha e do queixo: base, ângulo e tamanho. */
  spikes: readonly (readonly [number, number, number, number, ('jaw' | 'skull')?])[];
  fan?: boolean;
  tongue?: 'fork' | 'curl';
  skin: Skin;
}

const HEADS: Head[] = [
  // ---- a velha: focinho grosso de crocodilo, dentes que saem da boca fechada, chifre quebrado
  {
    at: [112, 174], deg: 20, s: 1.1, flip: true, open: 9, skin: OLD,
    top: [[37, -0.4], [37.4, -4.6], [33.4, -7.6], [28, -6.6], [23, -7.4], [19.6, -11], [13, -13.4], [5, -12.8], [-3, -10.6], [-10, -5], [-12, 3]],
    lip: [[2, 4.4], [8, 2], [14, 3.4], [20, 1.4], [26, 3], [32, 1.6], [37, -0.4]],
    gum: [[2, 4.4], [9, 4.6], [16, 5], [24, 4.4], [31, 4.6], [34.6, 3.6]],
    chin: [[34.6, 3.6], [36, 5.6], [34.2, 8.2], [30, 9.6], [22, 9.6], [13, 11.6], [4, 14], [-6, 12]],
    skull: [[2, -3, 0, 12, 10, 10, 0], [21, -2.4, 0, 14, 5, 7, 4], [33, -3.4, 0, 5, 4.6, 6, 0], [14, -9, 4, 7, 3, 4, 14], [4, 1, 3, 9, 6, 8, 0]],
    jaw: [[12, 8, 0, 14, 3.8, 6, 0], [29, 7, 0, 6.6, 3, 5, 0], [2, 7, 2, 8, 6, 7, 0]],
    eye: [15.4, -6.6], nose: [34, -5], brow: 'M8 -8.4C10 -12.6 16 -13.6 21.6 -9.4C22.6 -8.4 22.4 -7 21 -7C17.4 -9 13.4 -9 9.6 -6.4C8 -6.2 7.2 -7 8 -8.4Z',
    horns: [{ pts: [[6, -9], [1, -15], [-5, -20], [-9.4, -22.6]], w: 3.5, broken: true }, { pts: [[11, -11], [8.6, -16], [4.6, -20.4]], w: 1.9, back: true }],
    up: [[0.2, 2.2], [0.34, 3], [0.48, 2.4], [0.62, 3.4], [0.78, 2.6], [0.92, 4.6]], low: [[0.3, 2.4], [0.46, 3.2], [0.62, 2.4], [0.8, 3.8], [0.95, 3]],
    spikes: [[-4, 8, 205, 5, 'jaw'], [2, 11, 170, 4, 'jaw'], [10, 11, 160, 3, 'jaw']],
  },
  // ---- a esguia: focinho longo, boca fechada, leque de pele na nuca, chifres finos e compridos
  {
    at: [215, 187], deg: -12, s: 1.06, flip: false, open: 2, skin: SLIM,
    top: [[39, -0.6], [37.4, -3.4], [32, -4.8], [25, -5.4], [19, -7.6], [13, -10.4], [6, -11], [-1, -9.8], [-7, -6.4], [-10, 0]],
    lip: [[2, 3.4], [9, 3.6], [16, 2.2], [23, 1.8], [30, 2], [36, 1], [39, -0.6]],
    gum: [[2, 3.4], [9, 3.8], [16, 2.6], [23, 2.2], [30, 2.3], [35.6, 1.4]],
    chin: [[35.6, 1.4], [35, 4], [29, 5.4], [20, 6.2], [11, 8.4], [3, 10], [-6, 8.6]],
    skull: [[2, -3, 0, 11, 8, 9, 0], [20, -1.6, 0, 16, 4, 5.4, 4], [34, -1.6, 0, 5, 2.8, 4, 0], [13, -7.4, 4, 6.4, 2.4, 3.4, 18], [4, 1, 3, 8, 5, 7, 0]],
    jaw: [[12, 5, 0, 14, 2.8, 5, -4], [28, 3.4, 0, 8, 2, 4, 0], [2, 6, 2, 7, 4.6, 6, 0]],
    eye: [14.6, -4.8], nose: [35, -2.6], brow: 'M7 -6.8C10 -10 15 -10.8 20.6 -7C21.4 -6.2 21 -5.2 19.8 -5.4C16 -7.2 12.4 -7.4 8.8 -5C7.4 -5 6.4 -5.6 7 -6.8Z',
    horns: [{ pts: [[4, -8], [-3, -14], [-10, -22], [-13, -31], [-11.4, -38]], w: 2.5 }, { pts: [[9, -9.4], [5, -15], [1, -22]], w: 1.5, back: true }],
    up: [[0.5, 1.7], [0.64, 1.9], [0.78, 2.2], [0.92, 3.4]], low: [[0.86, 2]],
    spikes: [], fan: true,
  },
  // ---- a que urra: a maior, boca aberta para o céu, bico de gancho, chifres grossos para trás
  {
    at: [160, 151], deg: -78, s: 1.22, flip: false, open: 38, skin: LORD,
    top: [[36.6, -1.6], [36, -5.6], [31, -8], [25, -7.6], [20, -10], [15, -13.4], [8, -14], [0, -12.2], [-7, -8.4], [-11, -1]],
    lip: [[2, 4], [8, 1.2], [14, 1.8], [20, 0], [27, 0.8], [33, 2.6], [35.4, 4], [36.6, -1.6]],
    gum: [[2, 4], [9, 5.4], [16, 5], [23, 4.6], [29, 3.6], [32.6, 1.8]],
    chin: [[32.6, 1.8], [34.8, 3.4], [33, 6.8], [28, 8.4], [20, 9.4], [11, 12], [2, 13.6], [-8, 11]],
    skull: [[1, -4, 0, 12, 10, 10, 0], [20, -3.4, 0, 14, 5, 7, 4], [32, -3, 0, 5.4, 4.4, 5.6, 10], [13, -10, 4, 7, 3, 4, 20], [3, 1, 3, 9, 6, 8, 0]],
    jaw: [[12, 8, 0, 14, 3.6, 6, -6], [28, 5.4, 0, 6, 2.8, 5, -8], [1, 7, 2, 8, 6, 7, 0]],
    eye: [14.4, -7.2], nose: [32.6, -5.6], brow: 'M6.6 -9.6C9.4 -13.8 16 -14.4 21 -9.4C22 -8.2 21.4 -7 20 -7.4C16.6 -9.8 12.4 -10 8.6 -7.2C7 -7.2 6 -8.2 6.6 -9.6Z',
    horns: [{ pts: [[4, -11], [-4, -16], [-13, -18.6], [-21, -17]], w: 3.6 }, { pts: [[10, -12.4], [4, -18.6], [-3, -22.6]], w: 2.1, back: true }],
    up: [[0.16, 2], [0.28, 2.6], [0.4, 3.2], [0.52, 2.8], [0.64, 3.4], [0.78, 6.6]], low: [[0.24, 2.2], [0.38, 2.8], [0.52, 3], [0.68, 3.2], [0.82, 5.4], [0.95, 3]],
    spikes: [[-6, 9, 200, 6, 'jaw'], [0, 12.6, 178, 5, 'jaw'], [9, 11.8, 165, 3.6, 'jaw'], [-9, -3, 190, 5, 'skull']],
    tongue: 'curl',
  },
  // ---- a víbora: cabeça de cunha, larga na bochecha, língua bifurcada
  {
    at: [239, 257], deg: 18, s: 0.98, flip: false, open: 19, skin: VIPER,
    top: [[35, 0], [34, -3.4], [29, -5], [22, -6.4], [15, -9.4], [7, -11.4], [-1, -11.4], [-9, -9], [-14, -3]],
    lip: [[-1, 5.4], [6, 2.6], [13, 2.8], [20, 1.8], [27, 2], [33, 1.4], [35, 0]],
    gum: [[-1, 5.4], [7, 5.4], [14, 4.8], [21, 4], [28, 3.2], [32, 2]],
    chin: [[32, 2], [32, 4.8], [26, 6.8], [17, 8], [7, 11.4], [-3, 13.4], [-12, 9]],
    skull: [[-2, -3, 0, 12, 9, 9, 0], [18, -2, 0, 15, 4.6, 6, 6], [31, -1.6, 0, 5, 3, 4, 8], [12, -8, 4, 6.6, 2.4, 3.6, 22], [-3, 2, 4, 9, 6, 9, 0]],
    jaw: [[10, 7, 0, 14, 3, 5, -6], [26, 4.4, 0, 7, 2.2, 4, -8], [-2, 8, 3, 9, 5.4, 7, 0]],
    eye: [13.6, -5.4], nose: [31, -3], brow: 'M5.6 -8.4C9 -11 15 -10.6 19.6 -6.4C20.2 -5.4 19.6 -4.8 18.6 -5.2C15 -7.6 11.4 -8.2 7.4 -6.6C5.8 -6.6 5 -7.4 5.6 -8.4Z',
    horns: [{ pts: [[2, -9], [-3, -16], [-6, -24], [-5, -31]], w: 2.4 }, { pts: [[8, -10], [5.4, -15.4], [3.4, -21]], w: 1.4, back: true }],
    up: [[0.22, 1.7], [0.36, 2], [0.5, 1.8], [0.64, 2.2], [0.84, 6]], low: [[0.3, 1.8], [0.48, 2], [0.66, 2], [0.9, 3.4]],
    spikes: [[-12, 5, 196, 6, 'jaw'], [-13, 0, 184, 5, 'skull'], [-8, 10, 176, 5, 'jaw'], [0, 12, 168, 3.6, 'jaw']],
    tongue: 'fork',
  },
  // ---- a do bote: a boca mais aberta, chifre no focinho, presas de sabre
  {
    at: [72, 235], deg: -20, s: 1.16, flip: true, open: 44, skin: FURY,
    top: [[37, -0.6], [36.4, -5], [32, -7.4], [27, -6.8], [21, -8.4], [16, -12], [9, -13], [1, -11.8], [-7, -8.6], [-12, -1]],
    lip: [[1, 4.2], [7, 1.4], [13, 2.4], [20, 0.6], [27, 1.8], [33, 1.4], [35.8, 2.6], [37, -0.6]],
    gum: [[1, 4.2], [8, 5.2], [16, 5], [24, 4.4], [30, 3.2], [33, 1.4]],
    chin: [[33, 1.4], [35.6, 3.2], [33.8, 6.8], [29, 8.8], [21, 9.4], [12, 11.6], [2, 13.6], [-8, 10.6]],
    skull: [[1, -3.4, 0, 12, 9.6, 10, 0], [21, -2.8, 0, 14, 5, 6.6, 4], [33, -2.6, 0, 5, 4.2, 5.4, 6], [14, -9, 4, 7, 2.8, 4, 18], [3, 1, 3, 9, 6, 8, 0]],
    jaw: [[12, 8, 0, 14, 3.4, 6, -5], [29, 5.4, 0, 6, 2.8, 5, -8], [1, 7, 2, 8, 6, 7, 0]],
    eye: [15, -6.4], nose: [33.4, -5], brow: 'M7 -8.6C10 -12.8 16.4 -13 21.6 -8.4C22.4 -7.2 21.6 -6.4 20.4 -6.8C17 -9 13 -9.2 9 -6.4C7.4 -6.4 6.4 -7.4 7 -8.6Z',
    horns: [{ pts: [[4, -10], [-4, -16], [-9, -25], [-8, -34]], w: 3 }, { pts: [[10, -11.6], [5, -17], [2, -24]], w: 1.8, back: true }, { pts: [[27, -6], [28, -10], [26, -14.4]], w: 2 }],
    up: [[0.14, 2], [0.26, 2.6], [0.38, 3], [0.5, 2.6], [0.62, 3.2], [0.77, 7.4], [0.9, 3.2]], low: [[0.22, 2.2], [0.36, 2.8], [0.5, 2.6], [0.66, 3.2], [0.83, 6], [0.95, 2.6]],
    spikes: [[-6, 9, 202, 5.4, 'jaw'], [1, 12.6, 176, 4.4, 'jaw'], [21, 9, 130, 3.4, 'jaw'], [27, 8.4, 115, 3, 'jaw']],
    tongue: 'curl',
  },
];

/** O pescoço de cada cabeça: a espinha (do corpo à nuca), a meia largura e o lado da barriga. */
const NECKS: { pts: Pt[]; w: [number, number][]; turn: number }[] = [
  { pts: [[140, 312], [130, 280], [123, 244], [120, 210], [111, 178]], w: [[0, 18], [0.3, 14], [0.7, 10], [1, 8.6]], turn: -52 },
  { pts: [[176, 314], [193, 282], [194, 256], [183, 230], [188, 204], [212, 187]], w: [[0, 17], [0.3, 12.8], [0.7, 10], [1, 8]], turn: 48 },
  { pts: [[150, 346], [152, 296], [157, 244], [151, 196], [159, 156]], w: [[0, 27], [0.18, 21], [0.4, 15.6], [0.75, 11.4], [1, 10]], turn: 46 },
  { pts: [[178, 350], [190, 310], [214, 289], [232, 274], [238, 260]], w: [[0, 25], [0.25, 18], [0.6, 11.6], [1, 8]], turn: 44 },
  { pts: [[122, 350], [114, 306], [98, 274], [84, 252], [74, 238]], w: [[0, 26], [0.25, 19], [0.6, 12.6], [1, 9.2]], turn: -48 },
];

function draw() {
  const r = rng(8080);
  const zones = calm(P, '#020604', 0.9);
  const corner = calm(`${P}-r`, '#020604', 0.8, false, 'c');
  const dust = film(`${P}-grao`, 31, 0.1);
  const mottle = fbm(83, 3);

  // ---- as formas
  const arms: Arm[] = NECKS.map((n) => ({ ks: spine(n.pts, 90), w: ramp(n.w), z: () => 14 }));
  const BODY: Pt[] = sample([[58, 344], [64, 318], [80, 296], [104, 284], [150, 278], [196, 283], [222, 295], [238, 318], [244, 344]], 8);
  const trunk: Part[] = [mass([112, 330, -20], [52, 48, 40]), mass([190, 330, -20], [52, 48, 40]), mass([150, 326, -14], [70, 48, 40])];
  const armBulk = arms.map((a) => bulk([armPart(a)], { join: 4 }));
  const all = bulk([...trunk, ...arms.map(armPart)], { join: 12 });
  const armLight = armBulk.map((b, i) => wetLight(b, LAMPS, AMBIENT, i < 2 ? b : all));
  const trunkBulk = bulk(trunk, { join: 10 });
  const bodyLight = wetLight(trunkBulk, LAMPS, AMBIENT, all);

  // ---- um pescoço: a crista, o couro escuro por baixo, as escamas e as placas, os pontos de luz
  const GLOW = '#7dffb8';
  const neck = (i: number): string => {
    const a = arms[i]!;
    const n = NECKS[i]!;
    const c = HEADS[i]!.skin;
    const side = n.turn > 0 ? -1 : 1;
    const deep = [0.7, 0.95, 1, 1, 1][i]!;
    const size = (u: number): number => 4.75 - 2.1 * clamp(u * 1.15);
    const hd = HEADS[i]!;
    const nape = at(place(hd.at[0], hd.at[1], hd.deg, hd.s, hd.flip), [0, 0]);
    const skinAt = (u: number, deg: number, x: number, y: number): Vec => {
      const spine0 = clamp((deg * -Math.sign(n.turn) + 20) / 80);
      const band = Math.sin(u * 40 + mottle(x / 14, y / 14) * 3) > 0.45 ? 0.5 * (1 - spine0 * 0.5) : 0;
      const wet = clamp((y - 312) / 30);
      const v = blend(blend(blend(c.side, c.back, spine0 * 0.9 + mottle(x / 7, y / 7) * 0.5), c.band, band), linearOf('#0a1c18'), wet * 0.7);
      return [v[0] * deep, v[1] * deep, v[2] * deep];
    };
    const belly: Vec = [c.belly[0] * deep * 0.72, c.belly[1] * deep * 0.72, c.belly[2] * deep * 0.72];
    let [halo, core, ring] = ['', '', ''];
    const q = rng(840 + i);
    for (const [deg, gap, s0] of [[n.turn > 0 ? n.turn - 50 : n.turn + 50, 11, 1.25], [n.turn > 0 ? n.turn - 82 : n.turn + 82, 8, 0.8]] as const) {
      let next = 14 + between(q, 0, 6);
      let s = 0;
      a.ks.forEach((k, j) => {
        if (j) s += Math.hypot(k.p[0] - a.ks[j - 1]!.p[0], k.p[1] - a.ks[j - 1]!.p[1]);
        if (s < next || k.u > 0.93 || k.p[1] > 326) return;
        next = s + gap * between(q, 0.8, 1.25);
        const th = (deg * Math.PI) / 180;
        const [x, y] = off(k, Math.sin(th) * a.w(k.u));
        const z = s0 * between(q, 0.8, 1.2) * (1.1 - k.u * 0.35);
        halo += round(x, y, z * 2.6);
        ring += round(x, y, z * 1.3 * Math.max(0.5, Math.cos(th)), z * 1.5);
        core += round(x, y, z * 0.7 * Math.max(0.5, Math.cos(th)), z * 0.86);
      });
    }
    const spines = crest(a, { side, seed: 85 + i, from: 0.16, to: 0.97, tall: (u) => 5.2 - 2.4 * u, gap: 5.6 });
    const shape = ribbon(a.ks, a.w);
    const coat = scaly({ arm: a, light: armLight[i]!, tint: skinAt, belly, turn: n.turn, wide: 34, size, skip: (x, y) => y > 337 || (i < 2 && y > 292) || [2, 3, 4].some((j) => j > i && armBulk[j]!.edge(x, y) < -3.5) || Math.hypot(x - nape[0], y - nape[1]) < 7.4 * hd.s });
    return (
      el(spines, `fill="${['#3f5344', '#2a5a4e', '#3a6a4a', '#5a6832', '#47683f'][i]}" filter="url(#${P}-espinho)"`) +
      el(shape, 'fill="#050d0a"') +
      `<g filter="url(#${P}-escama-${n.turn > 0 ? 'd' : 'e'})">${coat.plates}</g><g filter="url(#${P}-escama-${n.turn > 0 ? 'd' : 'e'})">${coat.scales}</g>` +
      el(halo, `fill="#2affa0" fill-opacity=".5" filter="url(#${P}-b2)"`) + el(ring, 'fill="#0f7a52"') + el(core, `fill="${GLOW}"`) + el(core, `fill="#eafff4" fill-opacity=".8" transform="translate(-.15 -.2)" filter="url(#${P}-b05)"`)
    );
  };

  // ---- o dorso: escamas grandes em arcos e a fileira de placas da espinha
  const plates = Array.from({ length: 17 }, (_, i) => {
    const p = BODY[Math.round(((i + 1.4) / 19) * (BODY.length - 1))]!;
    if ([0, 1].some((j) => armBulk[j]!.edge(p[0], p[1] - 5) < 5)) return '';
    const deg = -90 + ((p[0] - 150) / 95) * 58;
    const h = 7 + 4 * Math.sin((i / 16) * Math.PI) + between(r, -1, 1);
    return move(`M-5 3C-4.4 -1 -2.4 ${f(-h * 0.6)} ${f(p[0] < 150 ? 2 : -2)} ${f(-h)}C1.8 ${f(-h * 0.5)} 4.2 -1 5 3Z`, place(p[0], p[1] + 1, deg + 90, 1));
  }).join('');
  const bodyTint = (x: number, y: number): Vec => {
    const moss = blend(linearOf('#2c6440'), linearOf('#17402e'), 0.4 + mottle(x / 12, y / 12));
    return blend(blend(moss, linearOf('#1e2c08'), clamp((116 - x) / 24) * 0.85), linearOf('#081812'), clamp((y - 306) / 34) * 0.85).map((v) => v * (x < 150 ? 1.1 + 0.5 * clamp((96 - x) / 20) : 1.3)) as unknown as Vec;
  };
  const dome = ([x, y]: Pt): Pt => { const a = y / 190; const r = 190 + x; return [150 + Math.sin(a) * r, 469 - Math.cos(a) * r]; };
  const sparks = [-12, -24, -37].flatMap((d, k) => Array.from({ length: 15 }, (_, j): [number, number, number] => { const [x, y] = dome([d, (j - 7) * 13.4 + (k % 2) * 6.7]); return [x, y, between(r, 0.75, 1.15)]; })).filter(([x, y]) => y < 328 && within(BODY, x + (x < 150 ? -4 : 4), y - 5) && ![2, 3, 4].some((i) => armBulk[i]!.edge(x, y) < 2.5));
  const body =
    el(plates, `fill="#3c6248" filter="url(#${P}-espinho)"`) +
    el(poly(BODY), 'fill="#050d0a"') +
    `<g filter="url(#${P}-escama-c)">${mask({ from: 4, to: -62, ys: [-124, 124], mid: 0, size: () => 5, map: dome, where: (x, y) => y < 337 && within(BODY, x + (150 - x) * 0.015, y + 1.3) && ![2, 3, 4].some((i) => armBulk[i]!.edge(x, y) < -3.5), light: bodyLight, tint: bodyTint, gloss: 0.4 })}</g>` +
    `<g clip-path="url(#${P}-massa)">${el(`M${BODY.filter(([x]) => x > 60 && x < 114).map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`, `fill="none" stroke="#ffb860" stroke-width="3" stroke-opacity=".4" filter="url(#${P}-b1)"`)}${el(`M${BODY.filter(([x]) => x > 186 && x < 240).map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`, `fill="none" stroke="#5affb8" stroke-width="3.4" stroke-opacity=".5" filter="url(#${P}-b1)"`)}</g>` +
    el(sparks.map(([x, y, z]) => round(x, y, z * 2.6)).join(''), `fill="#2affa0" fill-opacity=".5" filter="url(#${P}-b2)"`) + el(sparks.map(([x, y, z]) => round(x, y, z * 1.3, z * 1.5)).join(''), 'fill="#0f7a52"') + el(sparks.map(([x, y, z]) => round(x, y, z * 0.7, z * 0.86)).join(''), `fill="${GLOW}"`);

  // ---- uma cabeça
  const heads: { bulk: Bulk; jaw: Bulk }[] = [];
  let defsHeads = '';
  const head = (i: number): string => {
    const h = HEADS[i]!;
    const q = rng(860 + i);
    const m: Matrix = place(h.at[0], h.at[1], h.deg, h.s, h.flip);
    const T = (p: Pt): Pt => at(m, p);
    const D = ([x, y]: Pt): Pt => [m[0] * x + m[2] * y, m[1] * x + m[3] * y];
    const det = m[0] * m[3] - m[1] * m[2];
    const back = (x: number, y: number): Pt => { const [dx, dy] = [x - m[4], y - m[5]]; return [(m[3] * dx - m[2] * dy) / det, (m[0] * dy - m[1] * dx) / det]; };
    const H = h.lip[0]!;
    const a = (h.open * Math.PI) / 180;
    /** A mandíbula gira em volta do canto da boca. */
    const J = ([x, y]: Pt, k = 1): Pt => { const [c, s] = [Math.cos(a * k), Math.sin(a * k)]; return [H[0] + (x - H[0]) * c - (y - H[1]) * s, H[1] + (x - H[0]) * s + (y - H[1]) * c]; };
    const lip = sample(h.lip, 6);
    const gum = sample(h.gum, 6).map((p) => J(p));
    const upper = [...lip, ...sample(h.top, 6)].map(T);
    const lower = [...sample(h.gum, 6), ...sample(h.chin, 6)].map((p) => T(J(p)));
    const solid = (list: Head['skull'], jaw: boolean): Part[] => [list.map(([x, y, z, rx, ry, rz, deg]): Mass => {
      const p = T(jaw ? J([x, y]) : [x, y]);
      const t = (deg * Math.PI) / 180 + (jaw ? a : 0);
      const [ux, uy] = D([Math.cos(t), Math.sin(t)]);
      return { at: [p[0], p[1], z + 14], r: [rx * h.s, ry * h.s, rz * h.s], deg: (Math.atan2(uy, ux) * 180) / Math.PI };
    })];
    const skullB = bulk(solid(h.skull, false), { join: 5, fold: 5 });
    const jawB = bulk(solid(h.jaw, true), { join: 5, fold: 5 });
    const both = bulk([...solid(h.skull, false), ...solid(h.jaw, true)], { join: 3 });
    heads[i] = { bulk: skullB, jaw: jawB };
    const lightU = wetLight(skullB, LAMPS, AMBIENT, both);
    const lightL = wetLight(jawB, LAMPS, AMBIENT, both);
    const c = h.skin;
    const near = (pts: readonly Pt[], x: number, y: number): number => Math.min(...pts.map((p) => Math.hypot(p[0] - x, p[1] - y)));
    const tintU = (x: number, y: number): Vec => { const [lx, ly] = back(x, y); return blend(blend(c.side, c.back, clamp((-ly - 4) / 7) * 0.8 + mottle(x / 5, y / 5) * 0.5), c.band, clamp(1 - Math.abs(ly + 1) / 3) * 0.55 * clamp((lx + 4) / 12)); };
    const tintL = (x: number, y: number): Vec => blend(c.belly, c.side, 0.45 + mottle(x / 5, y / 5) * 0.5);
    const EYE = T(h.eye);
    const CHEEK = sample(([[1.6, 4], [1, 9], [-4, 12.6], [-10, 11], [-14, 5], [-13.4, -2], [-8, -6], [-2, -3], [1.6, 4]] as Pt[]).map(([x, y]) => J(h.fan ? [x * 0.62 - 1, 3 + (y - 3) * 0.7] : [x, y], 0.5)), 5).map(T);
    const hideOf = (pts: Pt[], jaw: boolean): string => {
      const [light, tint] = jaw ? [lightL, tintL] : [lightU, tintU];
      const size = (lx: number): number => (1.62 + 1.3 * clamp((24 - lx) / 28)) * (jaw ? 0.94 : 1);
      return (
        el(poly(pts), `fill="${hexOf([c.side[0] * 0.3, c.side[1] * 0.3, c.side[2] * 0.3])}"`) +
        `<g filter="url(#${P}-escama-${h.flip ? 'e' : 'd'})">${mask({ from: 38, to: -14, ys: [-16, 16], mid: jaw ? 7 : -3, size, map: (p) => T(jaw ? J(p) : p), where: (x, y) => within(pts, x, y) && near(pts, x, y) > 0.3 * h.s && !(within(CHEEK, x, y) && near(CHEEK, x, y) > 3) && (jaw || Math.hypot(x - EYE[0], y - EYE[1]) > 3.2 * h.s), light, tint })}</g>`
      );
    };
    // As placas do lábio, uma ao lado da outra.
    const labials = (pts: readonly Pt[], jaw: boolean): string => {
      const ks = spine(pts, Math.round(20));
      const out = ks.slice(1, -1).map((k) => { const n: Pt = [k.n[0] * (jaw ? 1 : -1), k.n[1] * (jaw ? 1 : -1)]; const p = T([k.p[0] + n[0] * 1.05, k.p[1] + n[1] * 1.05]); const t = D([-n[0], -n[1]]); const l = Math.hypot(t[0], t[1]); return scute(p[0], p[1], [t[0] / l, t[1] / l], 1.35 * h.s, 0.92 * h.s); });
      return el(out.join(''), `fill="${jaw ? '#8d9a70' : '#7f9468'}" filter="url(#${P}-escama-${h.flip ? 'e' : 'd'})"`);
    };
    // Um dente curvo, com a raiz escondida na gengiva.
    const tooth = (pts: readonly Pt[], u: number, len: number, jaw: boolean): string => {
      const j = clamp(u) * (pts.length - 1);
      const p = pts[Math.round(j)]!;
      const dir = jaw ? J([H[0] + 0.12, H[1] - 1]).map((v, k) => v - H[k]!) as unknown as Pt : ([0.06, 1] as Pt);
      const side: Pt = [-dir[1], dir[0]];
      const s = jaw ? 1 : -1;
      const w = 0.62 + len * 0.13;
      const g = (o: number, d: number): Pt => T([p[0] + side[0] * o * s + dir[0] * d, p[1] + side[1] * o * s + dir[1] * d]);
      const [b0, c0, tip, c1, b1] = [g(-w, -1), g(-w * 1.05, len * 0.55), g(w * 0.9, len), g(w * 1.1, len * 0.45), g(w, -1)];
      const xy = (v: Pt): string => `${f(v[0])} ${f(v[1])}`;
      return `M${xy(b0)}Q${xy(c0)} ${xy(tip)}Q${xy(c1)} ${xy(b1)}Z`;
    };
    const far = (list: readonly (readonly [number, number])[], pts: readonly Pt[], jaw: boolean): string => el(list.map(([u, l]) => tooth(pts, u - 0.07, l * 0.8, jaw)).join(''), 'fill="#8a7a5c"');
    const upTeeth = el(h.up.map(([u, l]) => tooth(lip, u, l * between(q, 0.94, 1.06), false)).join(''), `fill="#ece2c0" filter="url(#${P}-dente)"`);
    const lowTeeth = el(h.low.map(([u, l]) => tooth(gum, u, l * between(q, 0.94, 1.06), true)).join(''), `fill="#e6dab6" filter="url(#${P}-dente)"`);
    // Os chifres: anéis de crescimento na base, ponta lisa.
    const horn = (o: Head['horns'][number]): string => {
      const ks = spine(o.pts.map(T), 26);
      const w = (u: number): number => o.w * h.s * (o.broken ? 1 - u * 0.36 : 1 - u ** 1.5) + 0.12;
      let d = ribbon(ks, w);
      if (o.broken) {
        const k = ks[25]!;
        const e = w(1);
        d += poly([off(k, e, -0.4), off(k, e * 0.7, 2.6), off(k, e * 0.42, 0.8), off(k, e * 0.05, 3.8), off(k, -e * 0.3, 1), off(k, -e * 0.66, 2), off(k, -e, -0.4)]);
      }
      const rings = ks.filter((k, j) => j > 1 && j % 2 === 0 && k.u < (o.broken ? 0.95 : 0.66)).map((k) => { const [p0, p1, p2] = [off(k, w(k.u) * 0.96), off(k, 0, 1.1), off(k, -w(k.u) * 0.96)]; return `M${f(p0[0])} ${f(p0[1])}Q${f(p1[0])} ${f(p1[1])} ${f(p2[0])} ${f(p2[1])}`; }).join('');
      const inner = o.broken ? el(poly([off(ks[25]!, w(1) * 0.6, 0.2), off(ks[25]!, w(1) * 0.1, 2.4), off(ks[25]!, -w(1) * 0.6, 0.4), off(ks[25]!, 0, -0.8)]), 'fill="#5a4632"') : '';
      return el(d, `fill="${o.back ? '#6d634a' : '#b3a37a'}" filter="url(#${P}-chifre-${h.flip ? 'e' : 'd'})"`) + el(rings, `fill="none" stroke="#2a2214" stroke-width=".45" stroke-opacity="${o.back ? 0.5 : 0.7}"`) + inner;
    };
    const horns = (b: boolean): string => h.horns.filter((o) => !!o.back === b).map(horn).join('');
    const spikes = el(
      h.spikes.map(([x, y, deg, len, on]) => { const p: Pt = on === 'jaw' ? J([x, y]) : [x, y]; const t = (deg * Math.PI) / 180 + (on === 'jaw' ? a : 0); const [cx, sx] = [Math.cos(t), Math.sin(t)]; const g = (u: number, v: number): Pt => T([p[0] + cx * u - sx * v, p[1] + sx * u + cx * v]); return poly([g(-2, -1.5), g(len * 0.5, -0.9), g(len, 0.4), g(len * 0.4, 1), g(-2, 1.5)]); }).join(''),
      `fill="#8d8460" filter="url(#${P}-chifre-${h.flip ? 'e' : 'd'})"`,
    );
    // O leque da nuca: raios de osso com a pele esticada entre eles.
    let fan = '';
    if (h.fan) {
      const O: Pt = [-3, 0];
      const rays = [206, 186, 166, 146, 126].map((deg, k): Pt => { const t = (deg * Math.PI) / 180; const l = [13, 17, 18, 16, 12][k]!; return [O[0] + Math.cos(t) * l, O[1] + Math.sin(t) * l]; });
      let web = `M${T(O).map(f).join(' ')}L${T(rays[0]!).map(f).join(' ')}`;
      for (let k = 1; k < rays.length; k++) { const [p0, p1] = [rays[k - 1]!, rays[k]!]; const mid: Pt = [(p0[0] + p1[0]) / 2 * 0.8 + O[0] * 0.2, (p0[1] + p1[1]) / 2 * 0.8 + O[1] * 0.2]; web += `Q${T(mid).map(f).join(' ')} ${T(p1).map(f).join(' ')}`; }
      fan = el(`${web}Z`, `fill="url(#${P}-leque)" filter="url(#${P}-espinho)"`) + el(rays.map((p) => ribbon(spine([T(O), T([(O[0] + p[0]) / 2, (O[1] + p[1]) / 2 - 0.8]), T(p)], 8), (u) => 0.95 * (1 - u) + 0.16)).join(''), `fill="#7fae90" filter="url(#${P}-espinho)"`);
    }
    // ---- a bochecha: um músculo coberto de escamas, por cima do canto da mandíbula e do começo do pescoço
    const cheek = (): string => {
      const tint = (x: number, y: number): Vec => blend(tintU(x, y), c.side, 0.25);
      const scales = mask({ from: 4, to: -17, ys: [-9, 15], mid: 3, size: (x) => 2.3 + 0.5 * clamp((4 - x) / 10), map: (p) => T(J(p, 0.5)), where: (x, y) => within(CHEEK, x, y) && near(CHEEK, x, y) > 0.5 * h.s, light: wetLight(both, LAMPS, AMBIENT, both), tint });
      return el(poly(CHEEK), `fill="#06100c" fill-opacity=".9" filter="url(#${P}-junta)"`) + `<g filter="url(#${P}-escama-${h.flip ? 'e' : 'd'})">${scales}</g>`;
    };
    // ---- a boca
    const throat = T([H[0] + 3, H[1]]);
    defsHeads += radial(`${P}-goela-${i}`, throat, 34 * h.s, [[0, '#0a0206'], [0.24, '#2c0510'], [0.6, '#6a1722'], [1, '#a3483f']]);
    const wide = h.open > 15;
    // De lado, a boca aberta só tem carne perto do canto; na frente dela se vê o pântano.
    const [e0, e1] = [lip.filter((p) => p[0] < 33).length, gum.filter((_, k) => k < gum.length * 0.9).length];
    const [m0, m1] = [lip[e0 - 1]!, gum[e1 - 1]!];
    const bay = Array.from({ length: 13 }, (_, k): Pt => { const t = k / 12; const c = J([H[0] + 7, H[1]], 0.5); const c0: Pt = [c[0] + 3, c[1] - 1]; return [(1 - t) ** 2 * m0[0] + 2 * t * (1 - t) * c0[0] + t * t * m1[0], (1 - t) ** 2 * m0[1] + 2 * t * (1 - t) * c0[1] + t * t * m1[1]]; });
    const cavity = (wide ? [...lip.slice(0, e0), ...bay, ...gum.slice(0, e1).reverse()] : [...lip, ...[...gum].reverse()]).map(T);
    const strip = (pts: readonly Pt[], o: number, w: number): string => ribbon(spine(pts.filter((p, k) => k % 3 === 0 && p[0] < 100 && k < pts.length * 0.88).map((p) => [p[0], p[1] + o] as Pt).map(T), 18), (u) => w * h.s * Math.sin(Math.PI * clamp(u, 0.06, 0.94)) ** 0.5);
    let mouth = el(poly(cavity), `fill="url(#${P}-goela-${i})"`);
    if (wide) {
      // As pregas do céu da boca e a pele do canto, esticada entre os maxilares.
      const folds = [0.3, 0.42, 0.54, 0.66, 0.78].map((u) => { const [p0, p1] = [lip[Math.round(u * (lip.length - 1))]!, J([H[0] + 34 * u, H[1]], 0.36)]; const e: Pt = [p0[0] + (p1[0] - p0[0]) * 0.62 + 1.6, p0[1] + (p1[1] - p0[1]) * 0.62]; return `M${T(p0).map(f).join(' ')}Q${T([p0[0] + 2.4, (p0[1] + e[1]) / 2]).map(f).join(' ')} ${T(e).map(f).join(' ')}`; }).join('');
      mouth += `<clipPath id="${P}-boca-${i}"><path d="${poly(cavity)}"/></clipPath><g clip-path="url(#${P}-boca-${i})">` + el(folds, `fill="none" stroke="#3c0812" stroke-width="1.3" stroke-opacity=".7" filter="url(#${P}-b05)"`) + el(folds, 'fill="none" stroke="#d8766a" stroke-width=".4" stroke-opacity=".5" transform="translate(.5 -.3)"') + '</g>';
      const [u0, u1] = [lip[8]!, gum[7]!];
      const web = `M${T(H).map(f).join(' ')}L${T(u0).map(f).join(' ')}Q${T(J([H[0] + 3, H[1]], 0.5)).map(f).join(' ')} ${T(u1).map(f).join(' ')}Z`;
      mouth += far(h.up, lip, false) + far(h.low, gum, true) + el(web, 'fill="#54161f"') + el(`M${T(u0).map(f).join(' ')}Q${T(J([H[0] + 3, H[1]], 0.5)).map(f).join(' ')} ${T(u1).map(f).join(' ')}`, 'fill="none" stroke="#b85a54" stroke-width=".7"');
    }
    mouth += el(strip(lip, 0.5, 1.15), `fill="#a8424a" filter="url(#${P}-carne)"`) + el(strip(gum, -0.4, 1.1), `fill="#9a3842" filter="url(#${P}-carne)"`);
    let tongue = '';
    if (h.tongue === 'curl') {
      const ks = spine([[H[0] + 5, H[1] + 0.6], [H[0] + 12, H[1] + 1.4], [H[0] + 19, H[1] + 0.2], [H[0] + 25, H[1] - 3.6]].map((p) => T(J([p[0]!, p[1]!], 0.62))), 22);
      const w = ramp([[0, 2.2], [0.5, 2.7], [0.85, 1.9], [1, 0.3]]);
      tongue = el(ribbon(ks, (u) => w(u) * h.s), `fill="#c2404c" filter="url(#${P}-carne)"`) + el(ribbon(ks.slice(2, 18), (u) => 0.32 * (1 - u)), 'fill="#5a0c18" fill-opacity=".8"');
    } else if (h.tongue === 'fork') {
      const stem = spine([[H[0] + 8, H[1]], [H[0] + 20, H[1] - 0.6], [H[0] + 33, H[1] + 0.8], [H[0] + 39, H[1] - 1]].map((p) => T(J([p[0]!, p[1]!], 0.55))), 24);
      const e = stem[23]!;
      const prong = (s: number): string => ribbon(spine([e.p, off(e, s * 1.8, 3), off(e, s * 5, 6.4)], 10), (u) => 0.8 * (1 - u) + 0.12);
      tongue = el(ribbon(stem, (u) => 1.5 - u * 0.6) + prong(1) + prong(-1), `fill="#e0525c" filter="url(#${P}-carne)"`);
    }
    // ---- o olho, sob a placa da sobrancelha
    const turn = place(h.eye[0], h.eye[1], 14);
    const loc = (d: string): string => move(move(d, turn), m);
    const eye =
      el(loc('M-4.4 0.6C-3 -2.8 2.6 -3.2 4.6 -0.4C3.4 2.8 -2.4 3.2 -4.4 0.6Z'), 'fill="#030806"') +
      el(round(EYE[0], EYE[1], 5 * h.s), `fill="#b8ff3a" fill-opacity=".34" filter="url(#${P}-b2)"`) +
      el(loc('M-3.2 0.5C-2 -1.9 2 -2.2 3.4 -0.3C2.4 2 -1.6 2.3 -3.2 0.5Z'), `fill="url(#${P}-iris)"`) +
      el(loc('M-0.4 -2C0.5 -0.9 0.5 1.1 -0.2 2.1C-0.9 1.1 -1 -0.9 -0.4 -2Z'), 'fill="#050a02"') +
      el(round(EYE[0] - 0.9 * h.s, EYE[1] - 0.7 * h.s, 0.42 * h.s), 'fill="#ffffff"');
    const brow = el(move(h.brow, m), `fill="#000" fill-opacity=".6" transform="translate(0 1)" filter="url(#${P}-b05)"`) + el(move(h.brow, m), `fill="${['#6f8066', '#4c9078', '#5c9a62', '#8b9446', '#6d9358'][i]}" filter="url(#${P}-placa-${h.flip ? 'e' : 'd'})"`) + el([0.9, 0.7, 0.5, 0.3, 0.1].map((u) => { const [x, y] = [8.4 + 12.4 * u, h.eye[1] - 1.5 - Math.sin(Math.PI * (0.12 + u * 0.72)) * 3.5]; const s = 1 - Math.abs(u - 0.55) * 0.5; const p = T([x, y]); const [tx, ty] = D([-1, 0.42 - u * 0.9]); const l = Math.hypot(tx, ty); return scute(p[0], p[1], [tx / l, ty / l], 2.3 * s * h.s, 1.35 * s * h.s); }).map((d) => `${d}`).join(''), `fill="${['#83957a', '#5cae8a', '#70b474', '#a5ae58', '#82ab68'][i]}" filter="url(#${P}-placa-${h.flip ? 'e' : 'd'})"`);
    const [nx, ny] = h.nose;
    const nose = el(move(`M${nx - 1.7} ${ny + 0.5}C${nx - 0.8} ${ny - 1.1} ${nx + 1.2} ${ny - 1} ${nx + 1.4} ${ny + 0.3}C${nx + 0.6} ${ny + 1} ${nx - 0.8} ${ny + 1.1} ${nx - 1.7} ${ny + 0.5}Z`, m), 'fill="#020605"') + el(move(`M${nx - 1.9} ${ny + 0.1}C${nx - 0.8} ${ny - 1.6} ${nx + 1.4} ${ny - 1.5} ${nx + 1.8} ${ny + 0.1}C${nx + 0.8} ${ny - 0.9} ${nx - 0.6} ${ny - 0.9} ${nx - 1.9} ${ny + 0.1}Z`, m), 'fill="#b7d8a6" fill-opacity=".55"');
    return horns(true) + spikes + mouth + (h.tongue === 'curl' ? tongue : '') + lowTeeth + hideOf(lower, true) + labials(h.gum.map((p) => J(p)), true) + fan + (h.tongue === 'fork' ? tongue : '') + upTeeth + horns(false) + hideOf(upper, false) + labials(h.lip, false) + cheek() + nose + eye + brow;
  };

  // ---- fundo: céu, névoa acesa, árvores mortas em dois planos, musgo pendurado
  const tree = (x: number, w: number, lean: number, seed: number): { wood: string; moss: string } => {
    const q = rng(seed);
    const pts: Pt[] = [[x, 336], [x + lean * 0.3 + between(q, -3, 3), 270], [x + lean * 0.7 + between(q, -3, 3), 190], [x + lean, 110], [x + lean * 1.2, 50]];
    const ks = spine(pts, 40);
    let wood = ribbon(ks, (u) => w * (1 - u * 0.55) * (1 + 0.9 * Math.exp(-u * 16)));
    let moss = '';
    for (let j = 0; j < 4; j++) {
      const k = ks[Math.round(between(q, 9, 27))]!;
      const s = j % 2 ? -1 : 1;
      const L = between(q, 22, 44);
      const b = spine([k.p, [k.p[0] + s * L * 0.4, k.p[1] - between(q, 6, 14)], [k.p[0] + s * L * 0.75, k.p[1] - between(q, 10, 20)], [k.p[0] + s * L, k.p[1] - between(q, 8, 30)]], 20);
      wood += ribbon(b, (u) => w * 0.34 * (1 - u) + 0.3);
      const t = b[11]!;
      wood += ribbon(spine([t.p, [t.p[0] + s * 6, t.p[1] - 9], [t.p[0] + s * 8, t.p[1] - 19]], 10), (u) => w * 0.15 * (1 - u) + 0.2);
      for (let z = 3; z < 19; z += 1) {
        if (q() < 0.55) continue;
        const [mx, my] = b[z]!.p;
        const l = between(q, 8, 34) * Math.sin((z / 20) * Math.PI) + 5;
        for (let n = 0; n < 7; n++) {
          const o = between(q, -2.2, 2.2);
          const k = Math.min(l * between(q, 0.25, 1) * (1 - Math.abs(o) * 0.18), x > 200 && mx + o < 262 ? Math.max(4, 158 - my) : 99);
          const strand = `M${f(mx + o)} ${f(my - 0.6)}q${f(between(q, -0.7, 0.7))} ${f(k * 0.5)} ${f(between(q, -0.6, 0.6) - o * 0.35)} ${f(k)}`;
          // Ao longe, quatro fios bastam.
          if (w > 6 || n < 4) moss += strand;
        }
      }
    }
    return { wood, moss };
  };
  const farTrees = [tree(66, 4.4, 5, 2), tree(104, 3, -4, 6), tree(198, 3.6, -4, 5), tree(236, 4.6, 6, 3)];
  const nearTrees = [tree(17, 9, -5, 1), tree(284, 9.5, -5, 4)];
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-aura)"/>` +
    `<g mask="url(#${P}-abaixo)"><g filter="url(#${P}-longe)">${el(farTrees.map((t) => t.wood).join(''), 'fill="#0b2a1f"')}${el(farTrees.map((t) => t.moss).join(''), 'fill="none" stroke="#0d3024" stroke-width=".7" stroke-opacity=".8"')}</g>` +
    `<rect y="120" width="300" height="230" filter="url(#${P}-nevoa)" mask="url(#${P}-nevoa-m)" opacity=".5"/>` +
    `${el(nearTrees.map((t) => t.wood).join(''), `fill="#1c3228" filter="url(#${P}-casca)"`)}${el(nearTrees.map((t) => t.moss).join(''), `fill="none" stroke="#0b2117" stroke-width=".9" stroke-linecap="round" transform="translate(.35 .3)"`)}${el(nearTrees.map((t) => t.moss).join(''), `fill="none" stroke="#24503a" stroke-width=".34" stroke-linecap="round"`)}</g>`;

  // ---- a água: escura, com a luz do pântano em volta do corpo e a da lanterna à esquerda
  const mirrored = [...BODY.slice(6, -6).map(([x, y]): Pt => [x, 672 - y]), [236, 334] as Pt, [66, 334] as Pt];
  const mirror = [2, 3, 4].map((i) => { const base = i === 2 ? 341 : 337; const a = arms[i]!; const low = a.ks.filter((k, j) => j % 3 === 0 && k.p[1] > base - 44 && k.p[1] < base + 2); const flip = low.map((k) => ({ ...k, p: [k.p[0], 2 * base - k.p[1]] as Pt, n: [k.n[0], -k.n[1]] as Pt })); const s = HEADS[i]!.skin; const side = NECKS[i]!.turn > 0 ? 1 : -1; return el(ribbon(flip, a.w), `fill="${hexOf(s.side)}"`) + el(ribbon(flip.map((k) => ({ ...k, p: off(k, side * a.w(k.u) * 0.62) })), (u) => a.w(u) * 0.3), `fill="${hexOf(s.belly)}"`); }).join('');
  const COLLARS: [number, number, number][] = [[117, 336, 25], [152, 340.5, 28], [186, 336, 24], [82, 333, 23], [224, 333, 21]];
  const collars = COLLARS.map(([cx, cy, rx], i) => {
    const q = rng(870 + i);
    // Junto da pele, um fio de luz; em volta, uma onda mais larga e mais fraca.
    return [[1, 0.6, 0.62, 0.7], [1.22, 2, 0.3, 0.95]].map(([k, drop, a, w]) => {
      const p = (g: number): Pt => [cx + Math.cos((g * Math.PI) / 180) * rx * k!, cy + drop! + Math.sin((g * Math.PI) / 180) * rx * k! * 0.17];
      const [t0, t1] = [between(q, 8, 22), between(q, 74, 104)];
      const [t2, t3] = [t1 + between(q, 6, 16), between(q, 152, 172)];
      const arc = (from: number, to: number): string => ribbon(spine([0, 0.33, 0.67, 1].map((v) => p(from + (to - from) * v)), 12), (u) => w! * Math.sin(Math.PI * clamp(u, 0.02, 0.98)));
      return el(arc(t0, t1) + arc(t2, t3), `fill="#a8f4d4" fill-opacity="${f(a! * (i > 2 ? 0.55 : 1))}" filter="url(#${P}-b05)"`);
    }).join('');
  }).join('');
  const water = (y: number, body = false): string =>
    `<rect x="-10" y="${y}" width="320" height="${430 - y}" fill="url(#${P}-agua)"/>` +
    (body ? el(poly(mirrored), `fill="#020c08" fill-opacity=".75" filter="url(#${P}-treme)"`) + `<g opacity=".34" mask="url(#${P}-espelho-m)"><g filter="url(#${P}-espelho)">${mirror}</g></g>` : '') +
    `<g style="mix-blend-mode:screen"><g mask="url(#${P}-brilho-m)"><rect x="-10" y="${y}" width="320" height="${430 - y}" filter="url(#${P}-ondas)"/><rect x="-10" y="${y}" width="320" height="${430 - y}" filter="url(#${P}-lume-a)"/></g><g mask="url(#${P}-lume-m)"><rect x="-10" y="${y}" width="320" height="${430 - y}" fill="#8a4a10" fill-opacity=".5"/><rect x="-10" y="${y}" width="320" height="${430 - y}" filter="url(#${P}-ondas-l)"/></g></g>`;
  const fundoMeio = water(318) + zones.body;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  const sombra = `<ellipse cx="152" cy="330" rx="104" ry="12" fill="#000" fill-opacity=".6" filter="url(#${P}-b6)"/>`;
  const cast = (i: number): string => `<g clip-path="url(#${P}-massa)">${el(ribbon(arms[i]!.ks, (u) => arms[i]!.w(u) * 1.05), `fill="#000" fill-opacity=".7" transform="translate(${i === 4 ? -4 : 3} 3)" filter="url(#${P}-b3)"`)}</g>`;
  const corpo = neck(0) + head(0) + neck(1) + head(1) + body + cast(2) + neck(2) + head(2) + cast(3) + neck(3) + head(3) + cast(4) + neck(4) + head(4);

  // ---- primeiro plano: a água na frente do corpo, os anéis, os nenúfares, o escudo, a lanterna e os juncos
  const rings = [[152, 343, 112, 10], [150, 347, 130, 14]].map(([cx, cy, rx, ry], i) => {
    let d = '';
    const q = rng(88 + i);
    for (let t = 8; t < 172; t += between(q, 9, 20)) { const e = t + between(q, 8, 22); const p = (g: number): Pt => [cx! + Math.cos((g * Math.PI) / 180) * rx!, cy! + Math.sin((g * Math.PI) / 180) * ry!]; d += ribbon(spine([p(t), p((t + e) / 2), p(e)], 8), (u) => 0.7 * Math.sin(Math.PI * clamp(u, 0.02, 0.98)) ** 1.6); }
    return el(d, `fill="#8affcc" fill-opacity="${[0.32, 0.2][i]}" filter="url(#${P}-b05)"`);
  }).join('');
  const PADS: [number, number, number, number][] = [[66, 354, 7, 10], [26, 362, 6, 200], [174, 351, 9.6, 30], [64, 385, 7.6, 160], [128, 396, 8, 80], [188, 390, 8, 300], [208, 372, 6.6, 220], [148, 372, 6, 120]];
  const pads = PADS.map(([x, y, w, deg]) => {
    const t0 = (deg * Math.PI) / 180;
    const pts = Array.from({ length: 27 }, (_, k): Pt => { const t = t0 + 0.24 + (k / 26) * (Math.PI * 2 - 0.48); return [x + Math.cos(t) * w, y + Math.sin(t) * w * 0.36]; });
    const veins = [1, 2, 3, 4, 5].map((k) => { const t = t0 + 0.5 + k * 0.9; return `M${f(x)} ${f(y)}L${f(x + Math.cos(t) * w * 0.8)} ${f(y + Math.sin(t) * w * 0.29)}`; }).join('');
    return el(poly([[x, y], ...pts]), `fill="#000" fill-opacity=".5" transform="translate(.6 1.3)" filter="url(#${P}-b1)"`) + el(poly([[x, y], ...pts]), `fill="#2c5c36" filter="url(#${P}-folha)"`) + el(veins, 'fill="none" stroke="#6fa860" stroke-width=".3" stroke-opacity=".6"');
  }).join('');
  // O escudo: disco de bronze deitado, com a dentada na beira de baixo.
  const S = (rad: number, deg: number): Pt => { const t = (deg * Math.PI) / 180; const [x, y] = [Math.cos(t) * rad, Math.sin(t) * rad * 0.5]; const g = (-14 * Math.PI) / 180; return [99 + x * Math.cos(g) - y * Math.sin(g), 369 + x * Math.sin(g) + y * Math.cos(g)]; };
  const bite: Record<number, number> = { 2: 25, 8: 18, 14: 20.6, 22: 12, 30: 15.4, 37: 8.6, 48: 12.6, 58: 7.4, 68: 12.8, 76: 9.6, 86: 16.4, 93: 14, 100: 22, 106: 25.4 };
  const rim = [...Array.from({ length: 52 }, (_, k) => 100 + k * 5.2).filter((d) => d < 376).map((d) => S(27, d)), ...Object.entries(bite).map(([d, rad]) => S(rad, Number(d)))];
  const disc = (rad: number): Pt[] => Array.from({ length: 52 }, (_, k) => 100 + k * 5.2).filter((d) => d < 376).map((d) => S(rad, d));
  const rivets = [120, 150, 180, 210, 240, 270, 300, 330, 356].map((d) => round(...S(24.4, d), 1, 0.7)).join('');
  const shield =
    el(poly(rim), `fill="#000" fill-opacity=".7" transform="translate(1 4)" filter="url(#${P}-b3)"`) +
    el(poly(rim), `fill="#5c5136" filter="url(#${P}-bronze)"`) +
    `<clipPath id="${P}-escudo"><path d="${poly(rim)}"/></clipPath><g clip-path="url(#${P}-escudo)">` +
    el(poly(disc(27)) + poly([...disc(22)].reverse()), `fill="#8f7c4c" fill-rule="evenodd" filter="url(#${P}-bronze)"`) +
    [140, 200, 260, 320].map((d) => el(poly([S(7, d - 14), S(22, d - 5), S(22, d + 5), S(7, d + 14)]), `fill="#7a6a42" filter="url(#${P}-bronze)"`)).join('') +
    el(poly(Array.from({ length: 20 }, (_, k) => S(8, k * 18))), `fill="#a08c56" filter="url(#${P}-bronze)"`) + el(poly(Array.from({ length: 16 }, (_, k) => { const p = S(4, k * 22.5); return [p[0], p[1] - 1.4] as Pt; })), `fill="#c4ae72" filter="url(#${P}-bronze)"`) +
    el(rivets, `fill="#c0aa70" filter="url(#${P}-bronze)"`) +
    el(`M${S(26, 232).map(f).join(' ')}L${S(18, 240).map(f).join(' ')}L${S(14, 230).map(f).join(' ')}L${S(8, 238).map(f).join(' ')}`, 'fill="none" stroke="#0c0a06" stroke-width=".9"') +
    `<ellipse cx="86" cy="378" rx="22" ry="8" fill="#0a2a20" fill-opacity=".75" filter="url(#${P}-b3)" transform="rotate(-10 86 378)"/></g>` +
    el(ribbon(spine([S(28, 176), S(28.6, 140), S(28.4, 104)], 14), (u) => 0.6 * Math.sin(Math.PI * clamp(u, 0.03, 0.97))), 'fill="#8affcc" fill-opacity=".55"');
  // A lanterna: poste de madeira torta, gancho de ferro, gaiola com vidro e chama.
  const post = ribbon(spine([[19.4, 399], [24, 372], [31, 330], [39.6, 281]], 40), (u) => 3.6 - 1.3 * u + Math.sin(u * 31) * 0.18);
  const lantern =
    `<ellipse cx="48" cy="301" rx="58" ry="52" fill="url(#${P}-lanterna)" style="mix-blend-mode:screen"/>` +
    `<ellipse cx="20" cy="399.6" rx="9" ry="2" fill="#020a07" fill-opacity=".8" filter="url(#${P}-b1)"/>` + `<g mask="url(#${P}-pe)">${el(post, `fill="#4a3220" filter="url(#${P}-madeira)"`)}</g>` + el(ribbon(spine([[11, 399.4], [15, 401.2], [20, 401.8], [26, 401], [30, 399.2]], 14), (u) => 0.6 * Math.sin(Math.PI * clamp(u, 0.03, 0.97))), `fill="#e8b070" fill-opacity=".34" filter="url(#${P}-b05)"`) +
    el('M39 284C43 279.6 49.6 280.6 48.6 288', `fill="none" stroke="#2c2a26" stroke-width="1.7" stroke-linecap="round"`) + el('M39 283.6C43 279.2 49.2 280 48.4 286.6', 'fill="none" stroke="#b08a50" stroke-width=".4"') +
    el(round(48.4, 289.2, 1.4) + round(48.4, 289.2, 0.8), 'fill="#2c2a26" fill-rule="evenodd"') +
    el('M43.4 295.4L53.4 295.4L52.4 309L44.4 309Z', `fill="url(#${P}-vidro)"`) +
    `<ellipse cx="48.4" cy="303.6" rx="6" ry="7" fill="#ffd070" fill-opacity=".6" filter="url(#${P}-b2)"/>` +
    el('M48.4 298C50.6 301 51 303.6 50 305.4C49.2 306.8 47.6 306.8 46.8 305.4C45.8 303.4 47.4 301.4 48.4 298Z', 'fill="#fffbe0"') +
    el('M42.4 295.8C43.8 293 46.2 291.4 48.4 290.4C50.6 291.4 53 293 54.4 295.8Z M43.6 308.4L53.2 308.4L53.8 311.2L43 311.2Z M42.9 295.4L44.1 295.4L45 308.8L43.9 308.8Z M52.7 295.4L53.9 295.4L52.9 308.8L51.8 308.8Z M48 295.4L48.8 295.4L48.8 308.8L48 308.8Z M43.6 301.6L53.2 301.6L53.1 302.4L43.7 302.4Z', `fill="#3e362a" filter="url(#${P}-bronze)"`);
  let reeds = '';
  let tufts = '';
  for (let i = 0; i < 46; i++) {
    const left = i < 14;
    const x = left ? between(r, -4, 44) : between(r, 232, 306);
    const h = between(r, 36, 104) * (left ? 0.72 : 1);
    const b = between(r, -12, 12);
    const w = between(r, 0.7, 1.7);
    reeds += `M${f(x - w)} 424Q${f(x + b * 0.3)} ${f(424 - h * 0.6)} ${f(x + b)} ${f(424 - h)}Q${f(x + b * 0.3 + w)} ${f(424 - h * 0.6)} ${f(x + w)} 424Z`;
    if (!left && i % 7 === 0) tufts += move('M0 0C1.8 -2 1.8 -10 0 -12C-1.8 -10 -1.8 -2 0 0Z', place(x + b, 424 - h + 5, b * 1.6));
  }
  const primeiroPlano =
    `<g mask="url(#${P}-frente-m)">${water(318, true)}</g>` +
    rings + collars + `<rect y="300" width="300" height="60" filter="url(#${P}-nevoa)" mask="url(#${P}-bafo-m)" opacity=".55"/>` + pads + shield + lantern +
    el(reeds + tufts, 'fill="#06120c"') + corner.body;

  const efeitos =
    `<g fill="${GLOW}" filter="url(#${P}-b05)">${motes(8082, 46, 150, 290, 140, 90, 0.35, 1)}</g><g fill="#e4ff8a">${motes(8083, 18, 150, 210, 130, 90, 0.3, 0.65)}</g>` + dust.body;

  const waves = (id: string, freq: string, rgb: [number, number, number], k: number, b: number, seed: number): string =>
    `<filter id="${P}-${id}" filterUnits="userSpaceOnUse" x="-10" y="314" width="320" height="116" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="4" seed="${seed}"/><feColorMatrix type="matrix" values="0 0 0 0 ${rgb[0]}  0 0 0 0 ${rgb[1]}  0 0 0 0 ${rgb[2]}  0 ${k} 0 0 ${b}"/></filter>`;
  const defs = `
${blurs(P)}
${zones.defs}${corner.defs}${dust.defs}${defsHeads}
${linear(`${P}-ceu`, [0, 0], [0, 340], [[0, '#020605'], [0.35, '#06120e'], [0.7, '#0e2a20'], [1, '#143a2c']])}
${radial(`${P}-aura`, [158, 214], 150, [[0, '#4affb8', 0.27], [0.3, '#1c9a6a', 0.19], [0.65, '#0c4a36', 0.13], [1, '#000000', 0]])}
${linear(`${P}-agua`, [0, 318], [0, 420], [[0, '#123528'], [0.25, '#0a2019'], [1, '#020806']])}
${radial(`${P}-iris`, [0.5, 0.5], 0.6, [[0, '#ffffc8'], [0.45, '#d8ff52'], [1, '#5a9a12']]).replace('gradientUnits="userSpaceOnUse"', '')}
${radial(`${P}-olho`, [0.5, 0.5], 0.5, [[0, '#c8ff50', 0.04], [0.24, '#c8ff50', 0.12], [0.44, '#8ae030', 0.34], [1, '#000000', 0]]).replace('gradientUnits="userSpaceOnUse"', '')}
${linear(`${P}-leque`, [196, 190], [216, 186], [[0, '#7fd0a0'], [0.5, '#2f7a5e'], [1, '#12382e']])}
${linear(`${P}-vidro`, [0, 295], [0, 309], [[0, '#c86a14'], [0.55, '#ffc04a'], [1, '#e08a20']])}
${radial(`${P}-lanterna`, [48, 301], 58, [[0, '#ffb040', 0.8], [0.25, '#e07a1c', 0.4], [0.6, '#7a3a0a', 0.16], [1, '#000000', 0]])}
${radial(`${P}-brilho`, [152, 344], 150, [[0, '#ffffff', 1], [0.45, '#ffffff', 0.55], [1, '#ffffff', 0.12]], 0.42)}
<mask id="${P}-brilho-m" maskUnits="userSpaceOnUse" x="-10" y="310" width="320" height="120"><rect x="-10" y="310" width="320" height="120" fill="url(#${P}-brilho)"/></mask>
${radial(`${P}-lume`, [48, 344], 40, [[0, '#ffffff', 1], [0.25, '#ffffff', 0.74], [0.5, '#ffffff', 0.34], [0.75, '#ffffff', 0.1], [1, '#ffffff', 0]], 1.7)}
<mask id="${P}-lume-m" maskUnits="userSpaceOnUse" x="-10" y="310" width="320" height="120"><rect x="-10" y="310" width="320" height="120" fill="url(#${P}-lume)"/></mask>
${linear(`${P}-pe-g`, [0, 390], [0, 401], [[0, '#ffffff'], [1, '#000000']])}
<mask id="${P}-pe" maskUnits="userSpaceOnUse" x="0" y="270" width="60" height="140"><rect y="270" width="60" height="140" fill="url(#${P}-pe-g)"/></mask>
${linear(`${P}-frente`, [0, 326], [0, 340], [[0, '#000000'], [1, '#ffffff']])}
<mask id="${P}-frente-m" maskUnits="userSpaceOnUse" x="-10" y="314" width="320" height="116"><rect x="-10" y="314" width="320" height="116" fill="url(#${P}-frente)"/></mask>
${waves('ondas', '.011 .075', [0.1, 0.46, 0.34], 3, -1.3, 18)}${waves('lume-a', '.022 .2', [0.5, 1, 0.82], 6, -3.6, 21)}${waves('ondas-l', '.03 .17', [1, 0.66, 0.24], 5, -2.3, 24)}
<filter id="${P}-treme" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".02 .16" numOctaves="2" seed="5" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="14" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="3.4 1.6"/></filter>
<filter id="${P}-espelho" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".02 .3" numOctaves="2" seed="9" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="15" xChannelSelector="R" yChannelSelector="A" result="d"/><feGaussianBlur in="d" stdDeviation=".9 .35"/></filter>
${linear(`${P}-espelho-g`, [0, 338], [0, 378], [[0, '#ffffff'], [0.5, '#8a8a8a'], [1, '#000000']])}
<mask id="${P}-espelho-m" maskUnits="userSpaceOnUse" x="0" y="330" width="300" height="60"><rect y="330" width="300" height="60" fill="url(#${P}-espelho-g)"/></mask>
<filter id="${P}-nevoa" filterUnits="userSpaceOnUse" x="0" y="110" width="300" height="250" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".009 .026" numOctaves="5" seed="8" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 .3  0 0 0 0 .78  0 0 0 0 .58  0 2.3 0 0 -.95"/></filter>
${fadeMask(`${P}-nevoa-m`, 0, 120, 300, 230, 0.5, 0.05)}${fadeMask(`${P}-bafo-m`, 0, 306, 300, 50, 0.45, 0.2)}
<filter id="${P}-longe" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="${P}-junta" filterUnits="userSpaceOnUse" x="20" y="90" width="270" height="240" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".7"/></filter>
<linearGradient id="${P}-topo" gradientUnits="userSpaceOnUse" x1="0" y1="104" x2="0" y2="176"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>
<mask id="${P}-abaixo" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-topo)"/></mask>
<clipPath id="${P}-massa"><path d="${poly(BODY)}"/></clipPath>
${(['e', 'd', 'c'] as const).map((k) => relief(`${P}-escama-${k}`, { soft: 0.42, height: 1.7, from: { e: 232, d: 248, c: 262 }[k], elevation: 48, light: '#f2fff6', diffuse: 1.32, ambient: 0.06, spec: 0.22, shine: 14, specColor: '#c8ffe4' })).join('\n')}
${(['e', 'd'] as const).map((k) => relief(`${P}-chifre-${k}`, { soft: 1.1, height: 4.4, from: k === 'e' ? 236 : 250, elevation: 42, light: '#f6fff2', diffuse: 1.4, ambient: 0.12, spec: 0.3, shine: 18, specColor: '#e8ffe8', grain: { freq: '.3 .3', amount: 0.2, seed: 7 } }) + relief(`${P}-placa-${k}`, { soft: 0.9, height: 3.4, from: k === 'e' ? 236 : 250, elevation: 42, light: '#f2fff6', diffuse: 1.4, ambient: 0.1, spec: 0.3, shine: 18, specColor: '#d8ffe8' })).join('\n')}
${relief(`${P}-espinho`, { soft: 0.7, height: 2.8, from: 250, elevation: 42, light: '#eafff2', diffuse: 1.3, ambient: 0.14, spec: 0.16, shine: 14, specColor: '#c8ffe4' })}
${relief(`${P}-dente`, { soft: 0.6, height: 2, from: 235, elevation: 48, light: '#fffdf0', diffuse: 1.25, ambient: 0.16, spec: 0.35, shine: 22, specColor: '#ffffff' })}
${relief(`${P}-carne`, { soft: 0.8, height: 2.6, from: 240, elevation: 44, light: '#fff0ea', diffuse: 1.3, ambient: 0.18, spec: 0.55, shine: 24, specColor: '#ffe8e0' })}
${relief(`${P}-casca`, { soft: 2.2, height: 7, from: 10, elevation: 36, light: '#8affc8', diffuse: 1.1, ambient: 0.3, spec: 0, grain: { freq: '.22 .03', amount: 0.55, seed: 3 } })}
${relief(`${P}-madeira`, { soft: 1.2, height: 4.6, from: 320, elevation: 36, light: '#ffc078', diffuse: 1.5, ambient: 0.16, spec: 0, grain: { freq: '.5 .05', amount: 0.5, seed: 5 } })}
${relief(`${P}-bronze`, { soft: 0.7, height: 2.6, from: 215, elevation: 40, light: '#ffe8c0', diffuse: 1.3, ambient: 0.16, spec: 0.5, shine: 20, specColor: '#ffe2b0', grain: { freq: '.2 .2', amount: 0.24, seed: 11 } })}
${relief(`${P}-folha`, { soft: 0.6, height: 1.6, from: 250, elevation: 50, light: '#d8ffe0', diffuse: 1.2, ambient: 0.1, spec: 0.2, shine: 14 })}`;

  const DROPS: { head: number; from: Pt; falls: number[] }[] = [{ head: 0, from: [34, 9.4], falls: [3.4, 11, 22] }, { head: 4, from: [35, -0.4], falls: [12, 21] }];
  const drops = DROPS.map((d) => { const h = HEADS[d.head]!; return { at: at(place(h.at[0], h.at[1], h.deg, h.s, h.flip), d.from), falls: d.falls }; });
  const detalhe = el(drops.map(({ at: [x, y], falls }) => falls.map((d, k) => move('M0 -2.6C0.4 -1 1 -0.2 1 0.6C1 1.3 0.55 1.7 0 1.7C-0.55 1.7 -1 1.3 -1 0.6C-1 -0.2 -0.4 -1 0 -2.6Z', place(x + k * 0.3, y + d, 0, 0.85 - k * 0.17))).join('')).join(''), `fill="#a8f0d0" fill-opacity=".8" filter="url(#${P}-dente)"`);
  const luz = `<g style="mix-blend-mode:screen">${HEADS.map((h) => { const [x, y] = at(place(h.at[0], h.at[1], h.deg, h.s, h.flip), h.eye); return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(8 * h.s)}" fill="url(#${P}-olho)"/>`; }).join('')}</g>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);
  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const hidra: CardSpec = {
  deck: 'bestiario',
  file: '08-hidra',
  key: '08',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'A hidra de cinco cabeças em cinco poses sobe de um pântano bioluminescente; uma lanterna num poste e um escudo partido dão a escala.',
  draw,
};
