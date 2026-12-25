/**
 * Bestiário 10: Lusacan, o dragão ancestral da noite, deus antigo (faixa 5: entidade única). É o mesmo ser que dá o golpe do Juízo
 * Final. De frente e simétrico, pousado no alto de ruínas góticas, de asas abertas diante de uma lua cheia de prata. O corpo é de
 * obsidiana. Runas e veios violeta acendem nas asas, nos braços e num selo no peito. Céu de nebulosa violeta, nuvens ao luar, brasas
 * laranja e violeta. A cabeça e os chifres ficam abaixo do "10"; o canto do naipe do campo fica na sombra das ruínas.
 *
 * Desenho original do projeto: a ilustração da marca LUSACAN que o autor mandou foi referência de clima e de pose, não molde.
 * As cores seguem as da logo (`src/assets/lusacan/LEIAME.md`).
 */
import { between, blurs, bolt, f, group, motes, poly, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { el, fissure, linear, ramp, relief, ribbon, spine } from '../egito/comum.ts';
import { bulk, both as twins, hexOf, linearOf, mass, type Part, type Vec } from '../pelo.ts';
import { armPart, lit, wetLight, type Arm, type WetLamp } from '../molhado.ts';
import { mask, scaly, scute, Tiles } from '../escama.ts';
import { fbm } from '../natureza.ts';

const P = 'b10';
const CX = 150;

// A paleta da marca: a noite no dragão, o violeta dos veios, a lua de prata.
const NIGHT = '#0d0a17';
const WING = '#1b1432';
const VEIN = '#b48cff';
const VEIN_GLOW = '#7c4dff';
const MOON_LIGHT = '#fbfaff';

/** Espelha um caminho de comandos absolutos (M, L, Q, C, Z) no eixo da carta. */
function mirror(d: string): string {
  return d.replace(/([MLQCZ])([^MLQCZ]*)/g, (_m, cmd: string, args: string) => {
    const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    return cmd + n.map((v, i) => (i % 2 === 0 ? f(2 * CX - v) : f(v))).join(' ');
  });
}
const both = (d: string): string => d + mirror(d);

/** Um contorno simétrico: a metade esquerda, de cima ao meio de baixo, fechada pela direita espelhada. */
function symmetric(left: readonly Pt[]): Pt[] {
  const right = [...left]
    .reverse()
    .slice(1, -1)
    .map(([x, y]): Pt => [2 * CX - x, y]);
  return [...left, ...right];
}

// ---- o corpo
const HEAD = poly(
  symmetric([
    [150, 145],
    [145, 147],
    [140, 151],
    [130, 147],
    [136, 156],
    [125, 159],
    [135, 163],
    [127, 170],
    [137, 172],
    [140, 181],
    [143, 189],
    [147, 195],
    [150, 197],
  ]),
);
const NECK = 'M140 182L160 182L168 202L132 202Z';
const TORSO = smooth(
  symmetric([
    [150, 196],
    [140, 197],
    [128, 201],
    [117, 210],
    [113, 222],
    [118, 236],
    [126, 249],
    [130, 261],
    [133, 271],
    [141, 278],
    [150, 281],
  ]),
  true,
);
const HORNS = both('M139 154Q127 142 119 128Q131 134 145 151ZM144 151Q139 141 133 133Q143 137 148 150Z') + 'M147 150L150 137L153 150Z';
const FORELEG =
  'M124 207Q103 214 97 235Q93 252 103 266Q109 276 113 284L108 292L103 300L111 296L112 304L117 297L121 304L124 296L130 300L127 290Q122 280 119 268Q113 254 115 242Q119 230 130 221Z';
const HINDLEG = 'M124 254Q100 256 95 274Q93 290 103 296L99 302L106 300L107 306L112 300L117 305L118 298L123 299L119 290Q117 280 131 270Z';
const TAIL =
  'M166 270Q196 280 207 300Q215 318 205 336Q199 348 211 360Q219 366 227 364L225 370Q211 372 201 362Q189 348 197 332Q205 316 197 302Q189 290 164 284Z';
/** O quadril agachado, entre as pernas: fecha o vão por onde a lua aparecia. */
const HIPS = 'M110 262Q106 290 128 298L172 298Q194 290 190 262Q172 248 150 250Q128 248 110 262Z';
const TAIL_TIP = 'M224 360L240 356L232 368L236 380L222 370Z';
const SPINES = both('M129 205L122 194L134 201ZM121 216L111 210L121 222Z');

// ---- as asas: ombro, cotovelo, pulso, as pontas dos dedos e a raiz da membrana (a esquerda; a direita é o espelho)
const SHOULDER: Pt = [134, 210];
const ELBOW: Pt = [100, 177];
const WRIST: Pt = [62, 142];
const TIPS: readonly Pt[] = [
  [19, 151],
  [16, 204],
  [36, 250],
  [80, 264],
];
const ROOT: Pt = [120, 274];

/** Uma borda rasgada de `a` a `b`: duas curvas que cedem para o pulso e um dente no meio. */
function tattered(a: Pt, b: Pt, k: number, r: () => number): string {
  const m: Pt = [(a[0] + b[0]) / 2 + (WRIST[0] - (a[0] + b[0]) / 2) * k, (a[1] + b[1]) / 2 + (WRIST[1] - (a[1] + b[1]) / 2) * k];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  // O dente aponta para fora (para longe do pulso).
  const ox = -(WRIST[0] - m[0]) / Math.hypot(WRIST[0] - m[0], WRIST[1] - m[1]);
  const oy = -(WRIST[1] - m[1]) / Math.hypot(WRIST[0] - m[0], WRIST[1] - m[1]);
  const t = between(r, 3, 6);
  const m1: Pt = [m[0] - ux * 2.4, m[1] - uy * 2.4];
  const m2: Pt = [m[0] + ux * 2.4, m[1] + uy * 2.4];
  const tooth: Pt = [m[0] + ox * t, m[1] + oy * t];
  const c1: Pt = [(a[0] + m1[0]) / 2 + (WRIST[0] - (a[0] + m1[0]) / 2) * 0.08, (a[1] + m1[1]) / 2 + (WRIST[1] - (a[1] + m1[1]) / 2) * 0.08];
  const c2: Pt = [(m2[0] + b[0]) / 2 + (WRIST[0] - (m2[0] + b[0]) / 2) * 0.08, (m2[1] + b[1]) / 2 + (WRIST[1] - (m2[1] + b[1]) / 2) * 0.08];
  return `Q${f(c1[0])} ${f(c1[1])} ${f(m1[0])} ${f(m1[1])}L${f(tooth[0])} ${f(tooth[1])}L${f(m2[0])} ${f(m2[1])}Q${f(c2[0])} ${f(c2[1])} ${f(b[0])} ${f(b[1])}`;
}

function membrane(): string {
  const r = rng(77);
  const [t1, t2, t3, t4] = TIPS as [Pt, Pt, Pt, Pt];
  return (
    `M${f(SHOULDER[0])} ${f(SHOULDER[1])}L${f(ELBOW[0])} ${f(ELBOW[1])}L${f(WRIST[0])} ${f(WRIST[1])}L${f(t1[0])} ${f(t1[1])}` +
    tattered(t1, t2, 0.24, r) +
    tattered(t2, t3, 0.24, r) +
    tattered(t3, t4, 0.28, r) +
    tattered(t4, ROOT, 0.18, r) +
    'Z'
  );
}

/** Um osso afinando de `a` a `b`. */
function bone(a: Pt, b: Pt, w0: number, w1: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  return poly([
    [a[0] + nx * w0, a[1] + ny * w0],
    [b[0] + nx * w1, b[1] + ny * w1],
    [b[0] - nx * w1, b[1] - ny * w1],
    [a[0] - nx * w0, a[1] - ny * w0],
  ]);
}

function wingBones(): string {
  let d = bone(SHOULDER, ELBOW, 5.6, 4.2) + bone(ELBOW, WRIST, 4.2, 3);
  for (const t of TIPS) d += bone(WRIST, t, 2.2, 0.6);
  // A garra do polegar no pulso e o gancho na ponta do primeiro dedo.
  d += 'M60 141Q58 133 63 127Q63 134 66 140Z';
  d += 'M21 150Q13 151 10 158Q16 155 22 154Z';
  return d;
}

/** As runas das asas: anel com ponto, triângulo com ponto, losango, olho, crescente (nada que lembre letra ou número). */
function runes(): string {
  const spots: readonly [number, number, number, number][] = [
    // x, y, tamanho, forma
    [44, 172, 4.2, 0],
    [30, 194, 3.4, 1],
    [58, 196, 3.6, 3],
    [42, 222, 3.2, 2],
    [64, 230, 3.6, 4],
    [86, 216, 3.2, 1],
    [78, 246, 3, 0],
    [104, 232, 2.8, 2],
  ];
  let d = '';
  for (const [x, y, s, kind] of spots) {
    if (kind === 0) {
      d += `M${f(x + s)} ${f(y)}A${f(s)} ${f(s)} 0 1 0 ${f(x - s)} ${f(y)}A${f(s)} ${f(s)} 0 1 0 ${f(x + s)} ${f(y)}`;
      d += `M${f(x + 0.6)} ${f(y)}A.6 .6 0 1 0 ${f(x - 0.6)} ${f(y)}A.6 .6 0 1 0 ${f(x + 0.6)} ${f(y)}`;
    } else if (kind === 1) {
      d += `M${f(x)} ${f(y - s)}L${f(x + s)} ${f(y + s * 0.8)}L${f(x - s)} ${f(y + s * 0.8)}Z`;
      d += `M${f(x + 0.5)} ${f(y + 0.2)}A.5 .5 0 1 0 ${f(x - 0.5)} ${f(y + 0.2)}A.5 .5 0 1 0 ${f(x + 0.5)} ${f(y + 0.2)}`;
    } else if (kind === 2) {
      d += `M${f(x)} ${f(y - s)}L${f(x + s * 0.7)} ${f(y)}L${f(x)} ${f(y + s)}L${f(x - s * 0.7)} ${f(y)}Z`;
    } else if (kind === 3) {
      d += `M${f(x - s)} ${f(y)}Q${f(x)} ${f(y - s * 0.9)} ${f(x + s)} ${f(y)}Q${f(x)} ${f(y + s * 0.9)} ${f(x - s)} ${f(y)}Z`;
      d += `M${f(x + 0.7)} ${f(y)}A.7 .7 0 1 0 ${f(x - 0.7)} ${f(y)}A.7 .7 0 1 0 ${f(x + 0.7)} ${f(y)}`;
    } else {
      d += `M${f(x + s * 0.3)} ${f(y - s)}A${f(s)} ${f(s)} 0 1 0 ${f(x + s * 0.3)} ${f(y + s)}A${f(s * 0.75)} ${f(s * 0.85)} 0 1 1 ${f(x + s * 0.3)} ${f(y - s)}Z`;
    }
  }
  return d;
}

/** Os veios de raio da membrana: do braço da asa até a borda, quebrados e com galhos. */
function wingVeins(): string {
  let d = '';
  const starts: readonly [Pt, Pt, number][] = [
    [[90, 170], [36, 206], 3],
    [[80, 160], [24, 170], 5],
    [[112, 196], [58, 248], 7],
    [[120, 214], [96, 256], 9],
  ];
  for (const [a, b, seed] of starts) {
    const v = bolt(a, b, seed, 8, 4);
    d += v.trunk + v.branches;
  }
  return d;
}

/** O selo do peito: um olho em losango com o coração aceso, e os veios que descem pela barriga. */
const SIGIL = 'M150 218L159 230L150 244L141 230Z';
const SIGIL_INNER = 'M150 224L155 231L150 238L145 231Z';
const BODY_VEINS =
  'M150 244L148 252L151 258L149 266M141 230L134 226L130 219M159 230L166 226L170 219M144 238L136 246L131 248M156 238L164 246L169 248' +
  both('M118 236L113 248L116 258L112 270M126 214L118 220L114 230');

/** A torre e as agulhas góticas: o pico de rocha em que ele pousa e as ruínas dos dois lados. */
const PERCH = 'M86 302L98 292L111 296L123 289L139 294L156 288L172 293L189 289L204 296L216 304L226 430L74 430Z';
const SPIRES_LEFT =
  'M84 302L85 268L89 250L93 268L95 302Z' +
  'M68 318L70 284L74 270L78 284L80 318Z' +
  'M54 340L54 306Q62 294 70 306L70 340Z' +
  'M40 360L42 322L46 312L50 322L52 360Z';
const SPIRES_RIGHT = 'M210 310L212 286L216 276L220 286L222 310Z' + 'M228 330L230 300L233 292L236 300L238 330Z';

// ---- a matéria: obsidiana em placas, dentro dos mesmos contornos
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = clamp(k);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];

/** A lua, por trás e por cima; a claridade da noite, do alto; o selo, no peito; e o pouco que volta da pedra. */
const LAMPS: WetLamp[] = [
  { at: [150, 176, -46], color: [1.9, 1.85, 2.5], reach: 90, tight: 1.3, wrap: 0, gloss: 0.3, shine: 18, shadow: 0.25 },
  { dir: [-0.34, -0.74, 0.58], color: [1.75, 1.6, 2.5], wrap: 0.06, gloss: 0.26, shine: 22, glint: [0.95, 0.82, 1.7], shadow: 0.7 },
  { at: [150, 231, 40], color: [1.5, 0.66, 3.4], reach: 17, wrap: 0.05, gloss: 0.2, shine: 20, shadow: 0.5 },
  { dir: [0.1, 0.92, 0.3], color: [0.1, 0.07, 0.24], wrap: 0, gloss: 0.1, shadow: 0.4 },
];
const AMBIENT: Vec = [0.08, 0.07, 0.13];

const flipX = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [2 * CX - x, y]);
/** Do punho ao ombro e do pé ao quadril: a ponta livre das escamas olha para o chão. */
const FORE: Pt[] = [[119, 292], [117.4, 282], [114, 272], [109, 262], [105, 250], [107, 236], [115, 222], [127, 211]];
const HIND: Pt[] = [[106, 300], [104, 289], [103, 276], [107, 264], [118, 256]];
const foreArm = (pts: readonly Pt[]): Arm => ({ ks: spine(pts, 70), w: ramp([[0, 8], [0.12, 6.4], [0.25, 7.6], [0.45, 9.6], [0.65, 11.6], [0.85, 13.6], [1, 12]]), z: ramp([[0, 20], [0.4, 14], [0.8, 8], [1, 4]]) });
const hindArm = (pts: readonly Pt[]): Arm => ({ ks: spine(pts, 50), w: ramp([[0, 6], [0.25, 8.6], [0.55, 11], [0.8, 11], [1, 9]]), z: () => -8 });
/** A cauda, da ponta à raiz. */
const TAIL_ARM: Arm = { ks: spine([[226, 367], [214, 365.6], [204, 356], [199.6, 344], [201.6, 332], [206, 317], [202, 301], [188, 287], [165, 277]], 90), w: ramp([[0, 3], [0.12, 4], [0.3, 5.6], [0.7, 6], [1, 7.4]]), z: () => -10 };

/** O corpo em placas. Cada parte sai recortada pelo contorno de sempre. */
function obsidian(): { tail: string; hind: string; hips: string; torso: string; fore: string; defs: string } {
  const [foreL, foreR, hindL, hindR] = [foreArm(FORE), foreArm(flipX(FORE)), hindArm(HIND), hindArm(flipX(HIND))];
  const trunk: Part[] = [mass([150, 222, -2], [30, 32, 20]), mass([150, 262, -4], [20, 24, 18]), ...twins([mass([136, 215, 5], [13, 13, 12])]), mass([150, 286, -14], [40, 20, 14])];
  const legs: Part[] = [armPart(foreL), armPart(foreR), armPart(hindL), armPart(hindR)];
  const all = bulk([...trunk, ...legs], { join: 5, fold: 7 });
  const mottle = fbm(101, 3);
  // Os músculos por baixo do couro: o ombro redondo, o braço, o antebraço e o punho; na perna de trás, a coxa.
  const flex = (flip: boolean): Part[] => {
    const m = (x: number, y: number, z: number, a: number, b: number, c: number, deg: number): Part => mass([flip ? 2 * CX - x : x, y, z], [a, b, c], flip ? -deg : deg);
    return [m(114, 221, 6, 14, 12, 15, -28), m(104, 242, 7, 8.6, 14, 12, 8), m(112, 262, 9, 7, 13, 11, -22), m(117.6, 281, 10, 6, 9, 9, -8)];
  };
  const thigh = (flip: boolean): Part[] => [mass([flip ? 2 * CX - 104 : 104, 275, -8], [12, 20, 15], flip ? -8 : 8)];
  const lightOf = (parts: Part[]) => wetLight(bulk(parts, { join: 6 }), LAMPS, AMBIENT, all);
  const [glass, deep, warm] = [linearOf('#322d4a'), linearOf('#1c1830'), linearOf('#2e2552')];
  const tone = (x: number, y: number): Vec => times(blend(blend(glass, deep, 0.35 + mottle(x / 9, y / 9) * 0.9), warm, clamp(1 - Math.hypot(x - 150, y - 231) / 34) * 0.6), 1 - clamp((y - 272) / 40) * 0.35);
  const NIGHT_ONLY = LAMPS.slice(1);
  const plate = `filter="url(#${P}-placa)"`;
  // Um caminho por peça: dois sentidos opostos no mesmo caminho abririam um buraco onde se cruzam.
  const clip = (id: string, ...ds: string[]): string => `<clipPath id="${P}-${id}">${ds.map((d) => `<path d="${d}"/>`).join('')}</clipPath>`;
  const inside = (id: string, art: string): string => `<g clip-path="url(#${P}-${id})">${art}</g>`;
  const coat = (arm: Arm, flesh: Part[], size: (u: number) => number, k = 1, from = 0): string => {
    const light = wetLight(bulk(flesh, { join: 4, fold: 5 }), LAMPS, AMBIENT, all);
    const { scales, over } = scaly({ arm, light, tint: (_u, _d, x, y) => times(tone(x, y), k), belly: glass, turn: 0, wide: 0, size, from, fine: 5, flesh: true, vary: 0.2, fit: 1.06, split: true });
    return `<g ${plate}>${scales}</g><g ${plate}>${over}</g>`;
  };

  // A cauda: escamas nas costas e placas largas no lado de baixo.
  const tailCoat = scaly({ arm: TAIL_ARM, light: lightOf([armPart(TAIL_ARM)]), tint: (_u, _d, x, y) => times(tone(x, y - 60), 1.15), belly: times(glass, 0.8), turn: 52, wide: 30, size: (u) => 3.6 + u * 1.6, fine: 5, vary: 0.16, fit: 1.04, split: true });
  // Cada membro é redondo: a beira afunda na sombra, e um fio de luz o separa do que está atrás.
  const round = (d: string, w: number): string =>
    `<path d="${d}" fill="none" stroke="url(#${P}-beira)" stroke-width="${w}" filter="url(#${P}-b1)"/><path d="${d}" fill="none" stroke="url(#${P}-fio)" stroke-width=".8" filter="url(#${P}-b05)"/>`;
  const tail =
    inside('cauda', `<g ${plate}>${tailCoat.plates}</g><g ${plate}>${tailCoat.scales}</g><g ${plate}>${tailCoat.over}</g>` + round(TAIL, 2.6).replace(`url(#${P}-beira)`, '#04020a').replace(`url(#${P}-fio)`, '#8d82c4')) +
    el('M223.4 360.4L239.4 356.4L231.4 367.8L223.4 364.8Z', `fill="#322c4c" ${plate}`) + el('M223 364.6L231.6 367.8L235.4 379L222.2 369.8Z', `fill="#1e1932" ${plate}`) +
    // As varetas do leque da ponta.
    `<g fill="none" stroke-linecap="round"><path d="M224 362.6L236.4 357.6M224 363.6L233.4 362.4M223.6 366.6L232.6 372M223.4 367.6L234 377.4" stroke="#07050e" stroke-width="1" stroke-opacity=".8"/><path d="M224 362L236.4 357M224 363L233.4 361.8M223.6 366L232.8 371.2M223.4 367L234.2 376.6" stroke="#8d84b4" stroke-width=".4" stroke-opacity=".7"/></g>`;

  const hind = [hindL, hindR].map((a, i) => coat(a, thigh(i === 1), (u) => 5.4 + u * 1.4, 0.62)).join('') + el(both('M100.4 292Q100 298 99.4 301.8Q104.4 299.6 106 292ZM105.6 292Q105.6 301 107 305.8Q111.6 301 112.4 292ZM111.8 292Q113.6 301 116.9 304.8Q118.6 299 118.4 292Z'), `fill="#40395c" filter="url(#${P}-garra)"`) +
    `<g ${plate}>${[1, -1].map((s) => [[103.4, 292.6, -0.3], [109, 293.6, 0], [115.2, 293.4, 0.15]].map(([x, y, t]) => el(scute(CX + s * (x! - CX), y!, [s * t!, 1], 3.6, 3), 'fill="#2c2645"')).join('')).join('')}</g>` +
    // O braço faz sombra na coxa.
    el(both(FORELEG), `fill="#000" fill-opacity=".7" filter="url(#${P}-b2)"`) + round(HINDLEG, 4) + round(mirror(HINDLEG), 4);

  // As placas do ventre: do pescoço ao quadril, em V, cada uma por cima da de baixo.
  const lane = ramp([[0, 8], [0.16, 13.4], [0.3, 17], [0.45, 17.4], [0.62, 14.6], [0.8, 13], [1, 11]]);
  const belly = (y0: number, y1: number, k: number): string => {
    const light = wetLight(bulk(trunk, { join: 6 }), NIGHT_ONLY, AMBIENT, all);
    const bands: string[] = [];
    for (let y = y0; y < y1; ) {
      const u = clamp((y - 184) / 112);
      const [w, h] = [lane(u), 5 + 2.2 * Math.sin(Math.PI * clamp(u, 0, 1))];
      const w1 = lane(clamp((y + h - 184) / 112));
      const drop = 3.4;
      // A lua às costas deixa o pescoço no escuro; o peito é que olha para a noite.
      const dim = k * (0.62 + 0.38 * clamp((y - 188) / 24));
      const c = lit(times(tone(150, y + drop + 6), dim), light(143, y + drop + h * 0.4), 1, 0.4);
      bands.push(el(`M${f(150 - w)} ${f(y - 1.4)}Q150 ${f(y + drop * 1.7)} ${f(150 + w)} ${f(y - 1.4)}L${f(150 + w1 - 0.6)} ${f(y + h - 2)}Q150 ${f(y + h + drop * 1.7 - 0.6)} ${f(150 - w1 + 0.6)} ${f(y + h - 2)}Z`, `fill="${c}"`));
      y += h;
    }
    // A barriga é redonda: as placas escurecem para os flancos.
    return `<g ${plate}>${bands.reverse().join('')}</g><rect x="128" y="${y0 - 4}" width="44" height="${y1 - y0 + 12}" fill="url(#${P}-ventre)"/>`;
  };
  const sides = (from: number, to: number, size: number, reach: number, k: number): string => {
    const light = wetLight(bulk(trunk, { join: 6 }), NIGHT_ONLY, AMBIENT, all);
    return `<g ${plate}>${mask({ from: -from, to: -to, ys: [-reach, reach], mid: 0, size: () => size, map: ([x, y]) => [150 + y, -x + Math.abs(y) * 0.12], where: (x, y) => Math.abs(x - 150) > lane(clamp((y - 184) / 112)) - 0.4, light, tint: (x, y) => times(tone(x, y), k), gloss: 0.3, fine: 5, vary: 0.22, fit: 0.94 })}</g>`;
  };
  const hips = inside('quadril', sides(256, 300, 4, 42, 0.45) + belly(279, 298, 0.62));
  const torso = inside('tronco', sides(190, 284, 4, 38, 0.72) + belly(184, 281, 1) +
    // A cabeça faz sombra no pescoço.
    el(HEAD, `fill="#000" fill-opacity=".9" filter="url(#${P}-b1)" transform="translate(0 2.2)"`) + el(both(FORELEG), `fill="#000" fill-opacity=".6" filter="url(#${P}-b2)"`));

  // A mão: dedos em nós, do punho à raiz de cada garra; a garra é polida.
  const TOES: [Pt, Pt, Pt, Pt, Pt][] = [
    [[113.6, 281], [108.8, 292], [107.4, 291.4], [103.2, 299.6], [110.4, 294.6]],
    [[116.6, 281], [114.2, 294.6], [111.8, 294.8], [112.1, 303.6], [116.4, 295.4]],
    [[119.4, 281], [120.4, 294.8], [118, 295.4], [121, 303.6], [122.8, 295]],
    [[121.6, 281], [125.6, 291.6], [124.4, 294.2], [129.6, 299.8], [127, 290.2]],
  ];
  const hand = (flip: boolean): string => {
    const X = (p: Pt): Pt => (flip ? [2 * CX - p[0], p[1]] : p);
    // Os quatro dedos olham para a mesma luz: só um pouco mais escuros para fora.
    const by = lightOf([armPart(flip ? foreR : foreL)]);
    const mid = X([118.4, 0])[0];
    const light = (x: number, y: number): ReturnType<typeof by> => by(mid + (x - mid) * 0.35, y - 3);
    let [toes, knobs, claws] = ['', '', ''];
    for (const [a, b, c0, tip, c1] of TOES) {
      const ks = spine([X(a), X([(a[0] + b[0]) / 2 + (b[0] - 118.6) * 0.12, (a[1] + b[1]) / 2 - 0.6]), X(b)], 12);
      toes += el(ribbon(ks, (u) => 1.5 + 1.1 * u), `fill="${lit(times(tone(...b), 1.1), light(...X(b)), 1, 0.4)}"`);
      const tiles = new Tiles();
      for (const u of [0.94, 0.62, 0.32]) {
        const k = ks[Math.round(u * 11)]!;
        tiles.add(lit(times(tone(...k.p), 1.7), light(k.p[0], k.p[1]), 1, 0.6), scute(k.p[0], k.p[1], k.t, 2 + u * 0.7, 1.5 + u * 1.15));
      }
      knobs += tiles.toString();
      const [p0, t, p1] = [X(c0), X(tip), X(c1)];
      claws += `M${p0.map(f).join(' ')}Q${f((p0[0] + t[0]) / 2 + (b[0] - 118.6) * (flip ? -0.05 : 0.05))} ${f((p0[1] + t[1]) / 2)} ${t.map(f).join(' ')}Q${f((p1[0] + t[0]) / 2)} ${f((p1[1] + t[1]) / 2)} ${p1.map(f).join(' ')}Z`;
    }
    return `<g ${plate}>${toes}</g>` + el(claws, `fill="#7d769e" filter="url(#${P}-garra)"`) + `<g ${plate}>${knobs}</g>`;
  };
  // Os vincos entre os músculos e a luz no alto de cada um: é o que separa o ombro do braço, e o braço do antebraço.
  const muscle = (flip: boolean): string => {
    const g = (d: string): string => (flip ? mirror(d) : d);
    const e = (x: number, y: number, a: number, b: number, deg: number, o: number): string => `<ellipse cx="0" cy="0" rx="${a}" ry="${b}" transform="translate(${flip ? 2 * CX - x : x} ${y}) rotate(${flip ? -deg : deg})" fill="#b7a9ff" fill-opacity="${o}"/>`;
    return (
      `<path d="${g('M95 233Q106 240 119 229M97 257Q106 259 117 250M108 274Q114 277 121 273')}" fill="none" stroke="#030108" stroke-width="3.4" stroke-opacity=".78" stroke-linecap="round" filter="url(#${P}-b1)"/>` +
      `<g filter="url(#${P}-b3)" style="mix-blend-mode:screen">${e(111, 219, 7.5, 5, -38, 0.42)}${e(103.4, 245, 3.4, 6.4, 6, 0.36)}${e(110, 263.6, 2.8, 6, -24, 0.3)}</g>`
    );
  };
  const fore = `<path d="${both(FORELEG)}" fill="#130f22"/>` + inside('braco-e', hand(false) + coat(foreL, flex(false), (u) => 3 + u * 5.6, 1.9, 0.075) + muscle(false) + round(FORELEG, 5)) + inside('braco-d', hand(true) + coat(foreR, flex(true), (u) => 3 + u * 5.6, 1.9, 0.075) + muscle(true) + round(mirror(FORELEG), 5));

  const defs =
    clip('cauda', TAIL) + clip('quadril', HIPS) + clip('tronco', TORSO, NECK) + clip('braco-e', FORELEG) + clip('braco-d', mirror(FORELEG)) + clip('coxas', HINDLEG, mirror(HINDLEG)) +
    // A beira dos membros some antes das patas: ali quem desenha são os dedos.
    linear(`${P}-beira`, [0, 266], [0, 284], [[0, '#04020a', 0.75], [1, '#04020a', 0]]) +
    linear(`${P}-fio`, [0, 214], [0, 282], [[0, '#a99ee0', 0], [0.3, '#a99ee0', 0.5], [0.7, '#a99ee0', 0.4], [1, '#a99ee0', 0]]) +
    linear(`${P}-ventre`, [130, 0], [170, 0], [[0, '#05030c', 0.72], [0.26, '#05030c', 0.12], [0.42, '#05030c', 0], [0.7, '#05030c', 0.22], [1, '#05030c', 0.8]]) +
    relief(`${P}-placa`, { soft: 0.5, height: 2, from: 240, elevation: 46, light: '#f2eeff', diffuse: 1.35, ambient: 0.05, spec: 0.3, shine: 20, specColor: '#d8ccff' }) +
    relief(`${P}-garra`, { soft: 0.7, height: 2.8, from: 250, elevation: 44, light: '#f6f2ff', diffuse: 1.25, ambient: 0.1, spec: 0.6, shine: 26, specColor: '#ffffff' });
  return { tail, hind: inside('coxas', hind), hips, torso, fore, defs };
}

// ---- a torre: alvenaria gótica dentro do mesmo contorno
/** O alto quebrado da torre, ponto a ponto, como no contorno. */
const CROWN: Pt[] = [[86, 302], [98, 292], [111, 296], [123, 289], [139, 294], [156, 288], [172, 293], [189, 289], [204, 296], [216, 304]];

function tower(): { art: string; defs: string } {
  const q = rng(1020);
  const [L, R] = [(y: number): number => 86 - ((y - 302) * 12) / 128, (y: number): number => 216 + ((y - 304) * 10) / 126];
  const patch = fbm(103, 3);
  const [cold, stone, ink] = [linearOf('#3f3a5e'), linearOf('#2f2a4a'), linearOf('#1a1630')];
  /** A cor de um bloco: a noite vem da esquerda e do alto; à direita e embaixo tudo afunda no escuro. */
  const paint = (x: number, y: number, k = 1): string => {
    const left = clamp((214 - x) / 130);
    const high = clamp((420 - y) / 120);
    const v = (0.24 + 0.9 * left ** 1.3) * (0.42 + 0.58 * high) * (1 + patch(x / 13, y / 11) * 0.5) * between(q, 0.8, 1.2) * k;
    return hexOf(times(blend(blend(stone, cold, between(q, 0, 1)), ink, 0.35 + patch(x / 20 + 5, y / 20) * 0.7), v * 1.5));
  };
  const wob = (v: number): number => between(q, -v, v);
  /** Um bloco talhado: cantos fora do esquadro e, às vezes, um canto lascado. */
  const block = (x0: number, y0: number, x1: number, y1: number, k = 1): string => {
    const g = 0.3;
    const p: Pt[] = [[x0 + g + wob(0.25), y0 + g + wob(0.25)], [x1 - g + wob(0.25), y0 + g + wob(0.25)], [x1 - g + wob(0.25), y1 - g + wob(0.25)], [x0 + g + wob(0.25), y1 - g + wob(0.25)]];
    const n = q() < 0.3 ? Math.floor(q() * 4) : -1;
    const pts = p.flatMap((c, i): Pt[] => {
      if (i !== n) return [c];
      const [a, b] = [p[(i + 3) % 4]!, p[(i + 1) % 4]!];
      const s = between(q, 1, 2.4);
      const to = (t: Pt): Pt => { const l = Math.hypot(t[0] - c[0], t[1] - c[1]); return [c[0] + ((t[0] - c[0]) / l) * s, c[1] + ((t[1] - c[1]) / l) * s]; };
      return [to(a), to(b)];
    });
    return el(poly(pts), `fill="${paint((x0 + x1) / 2, (y0 + y1) / 2, k)}"`);
  };
  const cut = `filter="url(#${P}-bloco)"`;

  // ---- a parede em fiadas, com as juntas desencontradas, e os contrafortes
  let [wall, butt, holes] = ['', '', ''];
  const HOLES: Pt[] = [[112, 340], [166, 366]];
  for (let row = 0, y = 320; y < 430; row++) {
    const H = between(q, 7.6, 11.6);
    const [a, b] = [L(y + H / 2) + 15, R(y + H / 2) - 15];
    let x = a - (row % 2 ? 8 : 1);
    while (x < b) {
      const w = between(q, 9, 19);
      const x0 = Math.max(a, x);
      // O que sobraria como lasca entra no bloco do lado.
      const x1 = b - x - w < 6 ? b : x + w;
      x = x1;
      if (x1 - x0 < 2.5) continue;
      const [mx, my] = [(x0 + x1) / 2, y + H / 2];
      if (HOLES.some(([hx, hy]) => Math.abs(hx - mx) < 7 && Math.abs(hy - my) < H / 2)) {
        // A pedra que caiu deixou o fundo à vista e um resto quebrado no pé e na quina.
        holes += poly([[x0, y], [x1, y], [x1, y + H], [x0, y + H]]);
        const w0 = x1 - x0;
        const shard = (pts: readonly Pt[], k: number): string => el(poly(pts.map(([u, v]): Pt => [x0 + 0.3 + u * (w0 - 0.6), y + 0.3 + v * (H - 0.6)])), `fill="${paint(mx, my, k)}"`);
        wall += shard([[0, 0.34], [0.12, 0.5], [0.2, 0.46], [0.33, 0.72], [0.52, 0.66], [0.6, 0.84], [0.74, 0.8], [0.8, 1], [0, 1]], 0.95) + shard([[0.7, 0], [1, 0], [1, 0.62], [0.9, 0.5], [0.86, 0.24], [0.76, 0.2]], 0.8);
        continue;
      }
      wall += block(x0, y, x1, y + H, 1);
    }
    for (const s of [0, 1]) {
      const [e0, e1] = s ? [R(y + H / 2) - 16, R(y + H / 2) + 1] : [L(y + H / 2) - 1, L(y + H / 2) + 16];
      const m = e0 + (e1 - e0) * (row % 2 ? 0.36 : 0.64);
      butt += block(e0, y, m, y + H, 1.95) + block(m, y, e1, y + H, 1.7);
    }
    y += H;
  }
  // A chuva de séculos: escorridos escuros que nascem embaixo da cornija e em cada fenda.
  let stains = '';
  for (let x = 90; x < 214; x += between(q, 5, 13)) {
    const [w, h] = [between(q, 1.2, 3.4), between(q, 22, 84)];
    stains += `M${f(x - w)} 319C${f(x - w * 0.6)} ${f(319 + h * 0.5)} ${f(x + wob(1.6) - 0.3)} ${f(319 + h * 0.8)} ${f(x + wob(1.4))} ${f(319 + h)}C${f(x + w * 0.5)} ${f(319 + h * 0.7)} ${f(x + w)} ${f(319 + h * 0.4)} ${f(x + w)} 319Z`;
  }
  // O ressalto do contraforte: a pedra inclinada que joga a água para fora, com a sombra embaixo.
  const ledges = [0, 1].map((s) => { const y = 353; const [a, b] = s ? [R(y) - 18, R(y) + 2] : [L(y) - 2, L(y) + 18]; return `<path d="M${f(a)} ${y + 4}H${f(b)}V${y + 9}H${f(a)}Z" fill="#000" fill-opacity=".7" filter="url(#${P}-b1)"/><g ${cut}>${el(poly([[a + 1.6, y - 3], [b - 1.6, y - 3], [b, y + 2.4], [a, y + 2.4]]), `fill="${paint((a + b) / 2, y, 2)}"`)}${el(poly([[a, y + 2.8], [b, y + 2.8], [b - 1, y + 5], [a + 1, y + 5]]), `fill="${paint((a + b) / 2, y, 1.2)}"`)}</g>`; }).join('');
  // ---- a cornija: a laje, a sombra embaixo dela e a fileira de arquinhos
  let [slab, corbel, eyes] = ['', '', ''];
  /** Onde a cornija caiu: a laje parte torta, e os arquinhos vão junto. */
  const GAPS: [number, number][] = [[130, 151], [186, 199]];
  const lost = (x: number): boolean => GAPS.some(([a, b]) => x > a && x < b);
  for (const [from, to] of [[83.6, 130], [151, 186], [199, 219]] as const) {
    for (let x: number = from; x < to; ) {
      let w = between(q, 13, 21);
      if (to - x - w < 7) w = to - x;
      const [l, r] = [x === from && from > 90 ? between(q, 1.6, 3.4) : 0, x + w >= to && to < 210 ? between(q, 1.8, 4) : 0];
      slab += l || r ? el(poly([[x + 0.3 + l, 305.7], [x + w - 0.3 - r * 0.3, 305.7], [x + w - 0.3, 307.4], [x + w - r, 308.6], [x + w - 0.5 - r * 0.6, 310.1], [x + 0.3, 310.1], [x + l * 0.5, 308]]), `fill="${paint(x + w / 2, 308, 1.75)}"`) : block(x, 305.4, x + w, 310.4, 1.75);
      x += w;
    }
  }
  // Atrás do que caiu aparece a fiada de dentro, recuada e no escuro.
  let inner = '';
  for (const [a, b] of GAPS) for (let y = 305, k = 0; y < 320; y += 5.2, k++) for (let x = a - 4 - (k % 2) * 3; x < b + 4; x += 7.4) inner += block(x, y, x + 7.4, y + 5.2, 0.7);
  for (let i = 0; i < 17; i++) {
    const x = 85.4 + i * 7.66;
    if (lost(x + 3.83)) continue;
    corbel += block(x, 311.6, x + 7.66, 320.6, 1.15);
    eyes += `M${f(x + 1.5)} 321L${f(x + 1.5)} 316.4Q${f(x + 1.7)} 314 ${f(x + 3.83)} 312.8Q${f(x + 5.96)} 314 ${f(x + 6.16)} 316.4L${f(x + 6.16)} 321Z`;
  }
  // O alto quebrado: um bloco por trecho do contorno, com a segunda fiada à vista nas quebras.
  let crown = '';
  CROWN.slice(1).forEach((b, i) => {
    const a = CROWN[i]!;
    const m = Math.min(302.6, Math.max(a[1], b[1]) + between(q, 2.2, 4));
    crown += el(poly([[a[0] + 0.4, a[1] + 0.2], [b[0] - 0.4, b[1] + 0.2], [b[0] - 0.4 + wob(0.4), m], [a[0] + 0.4 + wob(0.4), m]]), `fill="${paint((a[0] + b[0]) / 2, 296, 1.6)}"`);
    const c = (a[0] + b[0]) / 2 + wob(2.5);
    if (m < 303.4) crown += block(a[0], m, c, 306, 1.25) + block(c, m, b[0], 306, 1.25);
  });

  const cracks = fissure(1031, [101, 322], 78, 44, 1.1, 2) + fissure(1032, [178, 322], 104, 36, 1, 2) + fissure(1033, [82, 366], 84, 30, 0.9, 1) + fissure(1034, [128, 306], 96, 13, 0.8, 1) + fissure(1035, [212, 340], 92, 34, 0.9, 1);
  const top = `M${CROWN.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`;
  const art =
    `<g clip-path="url(#${P}-torre)"><path d="${PERCH}" fill="#06050c"/>` +
    `<path d="${holes}" fill="#030206"/><g ${cut}>${wall}</g>` +
    // Os contrafortes ficam à frente da parede e jogam sombra nela.
    `<path d="M97 320L105 320L99 430L86 430Z M203 320L199 320L205 430L212 430Z" fill="#000" fill-opacity=".7" filter="url(#${P}-b2)"/><g ${cut}>${butt}</g><path d="${stains}" fill="#04030a" fill-opacity=".5" filter="url(#${P}-b1)"/>${ledges}` +
    `<g ${cut}>${inner}</g><path d="M84 311H220V326H84Z" fill="#000" fill-opacity=".5" filter="url(#${P}-b2)"/><g ${cut}>${corbel}</g><path d="${eyes}" fill="#04030a"/>` +
    `<path d="M82 309.4H129V312.6H82ZM152 309.4H185V312.6H152ZM200 309.4H220V312.6H200ZM129 304L133 304L131 320L127 320ZM186 304L190 304L188 320L185 320Z" fill="#000" fill-opacity=".7" filter="url(#${P}-b05)"/><g ${cut}>${slab}</g><g ${cut}>${crown}</g>` +
    el(cracks, 'fill="#030207"') + el(cracks, 'fill="none" stroke="#8a82b8" stroke-width=".25" stroke-opacity=".4" transform="translate(.4 .4)"') +
    // A lua acende a beira de cima da pedra.
    el(top, `fill="none" stroke="#b8b0e8" stroke-width="2.6" stroke-opacity=".35" filter="url(#${P}-b1)"`) + el(top, 'fill="none" stroke="#e4deff" stroke-width=".7" stroke-opacity=".55"') +
    `<rect x="60" y="286" width="180" height="144" fill="url(#${P}-funda)"/></g>`;
  const defs =
    `<clipPath id="${P}-torre"><path d="${PERCH}"/></clipPath>` +
    linear(`${P}-funda`, [118, 300], [232, 340], [[0, '#030207', 0], [0.5, '#030207', 0.34], [1, '#030207', 0.72]]) +
    relief(`${P}-bloco`, { soft: 0.8, height: 3.4, from: 232, elevation: 42, light: '#ece6ff', diffuse: 1.4, ambient: 0.06, spec: 0.08, shine: 10, specColor: '#c8c0ff', grain: { freq: '.16 .2', amount: 0.55, seed: 27 } });
  return { art, defs };
}

function draw() {
  const r = rng(1010);
  const wingL = membrane();
  const wingR = mirror(wingL);
  const bonesL = wingBones();
  const bonesR = mirror(bonesL);
  const runesL = runes();
  const veinsL = wingVeins();
  const forelegs = both(FORELEG);
  const hindlegs = both(HINDLEG);
  // A silhueta em peças separadas: um caminho só com as metades espelhadas abriria buracos na máscara (sentidos opostos).
  const pieces = [wingL, wingR, bonesL, bonesR, TAIL, TAIL_TIP, hindlegs, HIPS, TORSO, NECK, forelegs, HEAD, HORNS, SPINES];
  const silhouette = (fill: string, extra = ''): string => pieces.map((d) => `<path d="${d}" fill="${fill}"${extra}/>`).join('');
  const rim = (id: string, dx: number, dy: number): string =>
    `<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="460">${silhouette('#fff')}<g transform="translate(${f(dx)} ${f(dy)})">${silhouette('#000')}</g></mask>`;

  const body = obsidian();
  const keep = tower();
  const defs = `
${blurs(P)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06050d"/><stop offset=".3" stop-color="#0e0b20"/><stop offset=".55" stop-color="#1b1432"/><stop offset=".8" stop-color="#120d24"/><stop offset="1" stop-color="#07060e"/></linearGradient>
<radialGradient id="${P}-lua" gradientUnits="userSpaceOnUse" cx="140" cy="194" r="80"><stop offset="0" stop-color="${MOON_LIGHT}"/><stop offset=".6" stop-color="#e4e2f2"/><stop offset=".92" stop-color="#b9b7d2"/><stop offset="1" stop-color="#9f9dbd"/></radialGradient>
<radialGradient id="${P}-luar" gradientUnits="userSpaceOnUse" cx="150" cy="206" r="150"><stop offset=".45" stop-color="#cfc8ff" stop-opacity=".42"/><stop offset=".7" stop-color="#8a74e0" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-sem-topo" gradientUnits="userSpaceOnUse" x1="0" y1="112" x2="0" y2="136"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>
<mask id="${P}-abaixo-do-valor" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-topo)"/></mask>
<radialGradient id="${P}-sem-canto" gradientUnits="userSpaceOnUse" cx="262" cy="392" r="100"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
<mask id="${P}-fora-do-naipe" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-canto)"/></mask>
<clipPath id="${P}-lua-c"><circle cx="150" cy="206" r="76"/></clipPath>
<filter id="${P}-crateras" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="12"/><feColorMatrix type="matrix" values="0 0 0 0 .45  0 0 0 0 .44  0 0 0 0 .6  0 0 0 2.4 -1.05"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-nebulosa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".011 .02" numOctaves="5" seed="31"/><feColorMatrix type="matrix" values="0 0 0 0 .42  0 0 0 0 .22  0 0 0 0 .95  0 0 0 2.6 -1.3"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-nuvens" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".014 .034" numOctaves="5" seed="44"/><feColorMatrix type="matrix" values="0 0 0 0 .58  0 0 0 0 .56  0 0 0 0 .72  0 0 0 3 -1.45"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-nuvens-escuras" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".016 .04" numOctaves="4" seed="46"/><feColorMatrix type="matrix" values="0 0 0 0 .05  0 0 0 0 .04  0 0 0 0 .1  0 0 0 3 -1.3"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<linearGradient id="${P}-neb-g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="360"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".33" stop-color="#fff" stop-opacity=".14"/><stop offset=".55" stop-color="#fff" stop-opacity=".6"/><stop offset=".8" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-neb-m" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="360"><rect width="300" height="360" fill="url(#${P}-neb-g)"/></mask>
<linearGradient id="${P}-faixa-nuvem" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".35" stop-color="#fff"/><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-asa" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="270"><stop offset="0" stop-color="#2a1f4a"/><stop offset=".5" stop-color="${WING}"/><stop offset="1" stop-color="#0c0916"/></linearGradient>
<radialGradient id="${P}-asa-luz" gradientUnits="userSpaceOnUse" cx="150" cy="206" r="130"><stop offset=".3" stop-color="#8a7ad8" stop-opacity=".38"/><stop offset=".7" stop-color="#4a3a86" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-corpo" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="300"><stop offset="0" stop-color="#2a2244"/><stop offset=".35" stop-color="#16112a"/><stop offset="1" stop-color="${NIGHT}"/></linearGradient>
<radialGradient id="${P}-selo" gradientUnits="userSpaceOnUse" cx="150" cy="231" r="16"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#e0c8ff"/><stop offset=".7" stop-color="${VEIN}"/><stop offset="1" stop-color="${VEIN_GLOW}"/></radialGradient>
${rim(`${P}-recorte-a`, 0, 1.3)}
${rim(`${P}-recorte-b`, 1.1, 0.4)}
${rim(`${P}-recorte-c`, -1.1, 0.4)}
<clipPath id="${P}-asas"><path d="${wingL}"/><path d="${wingR}"/></clipPath>
${body.defs}${keep.defs}
<clipPath id="${P}-ruinas"><path d="${SPIRES_LEFT}"/><path d="${SPIRES_RIGHT}"/></clipPath>`;

  // ---- fundo longe: o céu, a nebulosa, as estrelas, a lua e o luar
  let stars = '';
  for (let i = 0; i < 140; i++) {
    const x = between(r, 4, 296);
    const y = between(r, 4, 300);
    const calm = (x < 195 && y < 126) || (x > 204 && y < 118);
    const o = calm ? between(r, 0.08, 0.22) : between(r, 0.25, 0.9);
    stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.25, calm ? 0.5 : 0.9))}" fill-opacity="${f(o)}"/>`;
  }
  const craters = [
    [126, 178, 11],
    [172, 220, 15],
    [132, 236, 7],
    [178, 178, 6],
    [150, 262, 5],
  ]
    .map(([x, y, rr]) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="#8f8db0" fill-opacity=".14" filter="url(#${P}-b1)"/>`)
    .join('');
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect x="0" y="0" width="300" height="360" fill="#fff" filter="url(#${P}-nebulosa)" mask="url(#${P}-neb-m)"/>` +
    `<g fill="#e8e4ff">${stars}</g>` +
    // O luar e o halo somem para cima de y 126: a zona calma do "10" fica escura.
    `<g mask="url(#${P}-abaixo-do-valor)">` +
    `<circle cx="150" cy="206" r="150" fill="url(#${P}-luar)"/>` +
    `<circle cx="150" cy="206" r="92" fill="#cfc8ff" fill-opacity=".28" filter="url(#${P}-b12)"/>` +
    `<circle cx="150" cy="206" r="76" fill="url(#${P}-lua)"/>` +
    `<g clip-path="url(#${P}-lua-c)"><rect x="70" y="126" width="160" height="160" fill="#fff" filter="url(#${P}-crateras)" opacity=".6"/>${craters}</g>` +
    `<circle cx="150" cy="206" r="76" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width=".8"/>` +
    `</g>`;

  // ---- fundo meio: as nuvens ao luar, as ruínas góticas
  const windows = [
    [88.4, 276],
    [73.4, 292],
    [61, 316],
    [45.4, 334],
  ]
    .map(([x, y]) => `<rect x="${x}" y="${y}" width="1.2" height="2.6" rx=".5"/>`)
    .join('');
  const fundoMeio =
    `<g opacity=".9"><rect x="0" y="236" width="300" height="130" fill="#fff" filter="url(#${P}-nuvens)" mask="url(#${P}-faixa)"/></g>` +
    `<rect x="0" y="300" width="300" height="120" fill="#fff" filter="url(#${P}-nuvens-escuras)"/>` +
    `<path d="${SPIRES_RIGHT}" fill="#0a0814"/>` +
    `<path d="${SPIRES_LEFT}" fill="#0c0a18"/>` +
    `<g clip-path="url(#${P}-ruinas)">` +
    `<rect x="150" y="280" width="150" height="150" fill="#030207" fill-opacity=".75" filter="url(#${P}-b6)"/>` +
    `<path d="M74 302L226 302" stroke="#cfc8ff" stroke-opacity=".25" stroke-width="2" filter="url(#${P}-b2)"/>` +
    `</g>` +
    `<path d="M84 302L85 268L89 250M68 318L70 284L74 270M42 322L46 312" fill="none" stroke="#d8d4ff" stroke-opacity=".45" stroke-width=".6"/>` +
    `<g fill="${VEIN}" fill-opacity=".85">${windows}</g>` +
    keep.art;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a criatura
  const sombra = `<path d="${TORSO}${TAIL}" fill="#000" fill-opacity=".5" filter="url(#${P}-b3)" transform="translate(0 5)"/>` +
    // O peso do corpo e da cauda na pedra.
    `<g clip-path="url(#${P}-torre)"><ellipse cx="150" cy="300" rx="52" ry="5" fill="#000" fill-opacity=".6" filter="url(#${P}-b3)"/><path d="${TAIL}" fill="#000" fill-opacity=".75" filter="url(#${P}-b2)" transform="translate(-4 3)"/></g>`;
  const asas =
    `<path d="${wingL}" fill="url(#${P}-asa)"/><path d="${wingR}" fill="url(#${P}-asa)"/>` +
    `<path d="${wingL}" fill="url(#${P}-asa-luz)"/><path d="${wingR}" fill="url(#${P}-asa-luz)"/>` +
    `<g clip-path="url(#${P}-asas)">` +
    `<path d="${wingL}" fill="none" stroke="#4a3a86" stroke-width="2.4" stroke-opacity=".7" filter="url(#${P}-b1)"/>` +
    `<path d="${wingR}" fill="none" stroke="#4a3a86" stroke-width="2.4" stroke-opacity=".7" filter="url(#${P}-b1)"/>` +
    `</g>` +
    `<path d="${bonesL}" fill="#0f0b1c"/><path d="${bonesR}" fill="#0f0b1c"/>` +
    `<path d="${bonesL}" fill="none" stroke="#3a2d63" stroke-width=".6"/><path d="${bonesR}" fill="none" stroke="#3a2d63" stroke-width=".6"/>`;
  const corpo =
    asas +
    `<path d="${TAIL}" fill="#171229"/><path d="${TAIL_TIP}" fill="#0b0815"/>` + body.tail +
    `<path d="${hindlegs}" fill="#0b0815"/>` + body.hind +
    `<path d="${HIPS}" fill="#0b0815"/>` + body.hips +
    `<path d="${TORSO}" fill="#0b0815"/><path d="${NECK}" fill="#0b0815"/>` + body.torso +
    `<path d="${SPINES}" fill="#16112a"/>` +
    body.fore +
    `<path d="${HORNS}" fill="#1c1630"/>` +
    `<path d="${HEAD}" fill="#17122a"/>`;
  const detalhe =
    // O rosto: a crista do focinho, as maçãs, as narinas, as presas.
    `<path d="M150 152L150 186M141 160L146 172M159 160L154 172" fill="none" stroke="#3a2d63" stroke-width=".7"/>` +
    `<path d="M144 149L150 156L156 149" fill="none" stroke="#5a4a96" stroke-width=".6"/>` +
    `<path d="${both('M133 158L146 163L144 170L137 168Z')}" fill="#06040c"/>` +
    `<path d="${both('M132 157Q140 158 147 162')}" fill="none" stroke="#6a5aa8" stroke-width=".7"/>` +
    `<circle cx="147" cy="189" r=".9" fill="#000"/><circle cx="153" cy="189" r=".9" fill="#000"/>` +
    both('M146.5 193L147.6 197.6L148.6 193.4Z') +
    // Os olhos acesos.
    `<path d="${both('M135 162L145 166L141 169Z')}" fill="${VEIN_GLOW}" filter="url(#${P}-b2)"/>` +
    `<path d="${both('M136 162.6L144.4 166L141 168.2Z')}" fill="#e6d6ff"/>` +
    // As runas e os veios das asas, com o brilho embaixo.
    `<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${veinsL}${mirror(veinsL)}" stroke="${VEIN_GLOW}" stroke-width="1.8" stroke-opacity=".55" filter="url(#${P}-b1)"/>` +
    `<path d="${veinsL}${mirror(veinsL)}" stroke="${VEIN}" stroke-width=".45" stroke-opacity=".9"/>` +
    `<g transform="translate(300 0) scale(-1 1)"><path d="${runesL}" stroke="${VEIN_GLOW}" stroke-width="2" stroke-opacity=".7" filter="url(#${P}-b1)"/><path d="${runesL}" stroke="#d8c4ff" stroke-width=".55"/></g>` +
    `<path d="${runesL}" stroke="${VEIN_GLOW}" stroke-width="2" stroke-opacity=".7" filter="url(#${P}-b1)"/><path d="${runesL}" stroke="#d8c4ff" stroke-width=".55"/>` +
    // Os veios do corpo e o selo do peito.
    `<path d="${BODY_VEINS}" stroke="${VEIN_GLOW}" stroke-width="2" stroke-opacity=".6" filter="url(#${P}-b1)"/>` +
    `<path d="${BODY_VEINS}" stroke="${VEIN}" stroke-width=".55"/>` +
    `</g>` +
    `<circle cx="150" cy="231" r="18" fill="${VEIN_GLOW}" fill-opacity=".45" filter="url(#${P}-b6)"/>` +
    `<path d="${SIGIL}" fill="#2a1a5a" stroke="${VEIN}" stroke-width=".8"/>` +
    `<path d="${SIGIL_INNER}" fill="url(#${P}-selo)"/>`;
  // A luz da lua atrás: o recorte frio em cima e dos lados; some na zona do naipe do campo.
  const luz =
    `<g mask="url(#${P}-fora-do-naipe)">` +
    `<g mask="url(#${P}-recorte-a)" filter="url(#${P}-b05)" opacity=".7">${silhouette('#eeeaff')}</g>` +
    `<g mask="url(#${P}-recorte-b)" filter="url(#${P}-b05)" opacity=".45">${silhouette('#cfc8ff')}</g>` +
    `<g mask="url(#${P}-recorte-c)" filter="url(#${P}-b05)" opacity=".45">${silhouette('#cfc8ff')}</g>` +
    `</g>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) +
    group(`${P}-criatura-corpo`, corpo) +
    group(`${P}-criatura-detalhe`, detalhe) +
    group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: a fumaça violeta que sobe dos ombros, a névoa ao pé das ruínas
  const smoke = both('M128 216Q116 200 122 186Q128 174 120 160Q114 152 118 144M134 206Q128 190 134 178Q138 170 134 162');
  const primeiroPlano =
    `<path d="${smoke}" fill="none" stroke="#8a5cff" stroke-opacity=".28" stroke-width="2.6" stroke-linecap="round" filter="url(#${P}-b2)"/>` +
    `<path d="${smoke}" fill="none" stroke="#c9a8ff" stroke-opacity=".2" stroke-width=".7" stroke-linecap="round" filter="url(#${P}-b05)"/>` +
    `<rect x="0" y="330" width="300" height="60" fill="#3a2d63" fill-opacity=".22" filter="url(#${P}-b12)"/>` +
    `<g fill="#020106" filter="url(#${P}-b3)">` +
    `<path d="M310 430V356C292 366 276 380 266 396C252 404 244 418 240 430Z"/>` +
    `<path d="M-10 430V392C8 388 24 396 34 408C40 416 44 424 46 430Z"/>` +
    `</g>`;

  // ---- efeitos: brasas laranja e faíscas violeta subindo
  const embers = motes(1011, 70, 150, 260, 160, 170, 0.3, 1.1);
  const sparks = motes(1012, 70, 150, 230, 150, 160, 0.3, 1);
  const efeitos = `<g fill="#ff9a5a">${embers}</g><g fill="#c49cff">${sparks}</g>`;

  return {
    defs: defs + `<mask id="${P}-faixa" maskUnits="userSpaceOnUse" x="0" y="236" width="300" height="130"><rect x="0" y="236" width="300" height="130" fill="url(#${P}-faixa-nuvem)"/></mask>`,
    fundo,
    figura,
    primeiroPlano,
    efeitos,
  };
}

/** A prata e o violeta da marca, no lugar do ouro da faixa 5 do Bestiário. */
const LUSACAN_METAL = { stops: ['#141020', '#4a4468', '#bdb8d6', '#fbfaff'], gem: ['#3a1a8a', '#c49cff'] } as const;

export const dragao: CardSpec = {
  deck: 'bestiario',
  file: '10-dragao',
  key: '10',
  tier: 5,
  prefix: P,
  figure: 'criatura',
  about:
    'Lusacan, o dragão ancestral da noite, de frente e de asas abertas diante da lua cheia, pousado em ruínas góticas, com runas e veios violeta acesos nas asas e um selo no peito.',
  metal: LUSACAN_METAL,
  draw,
};
