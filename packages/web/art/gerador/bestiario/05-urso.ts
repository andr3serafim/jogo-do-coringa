/**
 * Bestiário 5, o Urso-pardo, o berserk (faixa 2: recorte forte). De frente, erguido no meio do rio, os antebraços em pé dos dois lados com as
 * palmas e as garras à mostra, rugindo: o focinho claro avança, os caninos descem por baixo do beiço e a mandíbula cai. Os olhos em brasa no
 * fundo da órbita, sob a testa pesada; três cicatrizes de garra no peito. O corpo é um relevo de massas (`pelo.ts`), e cada tufo recebe a luz na
 * raiz: a tocha da margem esquerda, laranja e de baixo, e o luar do alto à direita, cor de osso. Noite fechada, pinheiros e nuvens escuras.
 */
import { between, blurs, f, group, motes, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, mirror, mix, move, place, radial, relief } from '../egito/comum.ts';
import { both, bulk, comb, fur, lighting, limb, linearOf, mass, within, type Lamp, type Vec } from '../pelo.ts';

const P = 'b05';
/** O coração da chama. */
const TORCH: Pt = [48, 296];
/** A linha d'água na cintura. */
const WATER = 320;

/** Fecha a metade esquerda (do alto do meio até embaixo do meio) com o espelho dela. */
const twin = (half: readonly Pt[]): Pt[] => [...half, ...half.slice(1, -1).reverse().map(([x, y]): Pt => [300 - x, y])];

/** A boca escancarada: em cima, os dois beiços do focinho; dos lados, a bochecha esticada; embaixo, a mandíbula. */
const MOUTH = twin([
  [150, 207],
  [142, 208],
  [134, 205.5],
  [127.4, 205],
  [122.8, 210],
  [122.2, 217.5],
  [124, 226],
  [127.6, 234.6],
  [133.6, 242.4],
  [141.4, 247.4],
  [150, 248.8],
]);
/** O beiço preto em volta dela: some debaixo do focinho e engrossa na mandíbula. */
const LIPS = twin([
  [150, 204],
  [142, 204],
  [134, 202],
  [125.4, 202],
  [120.4, 208],
  [119.8, 217.6],
  [121.6, 227.4],
  [125.4, 236.6],
  [131.8, 245.2],
  [140.4, 250.6],
  [150, 252.2],
]);
/** O focinho visto de frente: do alto do nariz até a beira dos dois beiços. */
const MUZZLE = twin([
  [150, 168],
  [141, 169],
  [133, 175],
  [125.6, 184],
  [120, 194],
  [119.4, 202.4],
  [125, 205],
  [133.4, 205.6],
  [142, 207.4],
  [150, 206],
]);
/** Até onde o pelo da mandíbula entra: a raiz pisa na beira do beiço. */
const GUMLINE = LIPS.map(([x, y], i): Pt => [x * 0.7 + MOUTH[i]![0] * 0.3, y * 0.7 + MOUTH[i]![1] * 0.3]);

/** As luzes da cena, em cor linear: a tocha, o luar por trás à direita e a claridade do céu por cima. */
const LAMPS: Lamp[] = [
  { at: [TORCH[0] - 6, TORCH[1] + 4, 96], color: [8.6, 3.35, 0.95], reach: 82, wrap: 0.2, gloss: 0.05, shadow: 0.74 },
  { dir: [0.74, -0.56, 0.16], color: [2, 2, 1.95], wrap: 0.05, tight: 1.35, gloss: 0.06, shadow: 0.8 },
  { dir: [0.1, -0.95, -0.06], color: [1.5, 1.35, 1.2], wrap: 0.04, tight: 1.2, gloss: 0.06, shadow: 0, rim: 8, halo: 0.02 },
];
const AMBIENT: Vec = [0.3, 0.25, 0.24];

/** O ângulo da luz de `(x, y)` para `(tx, ty)`, de 30 em 30 graus (um filtro por direção). */
const toward = (x: number, y: number, [tx, ty]: Pt): number => (Math.round((Math.atan2(ty - y, tx - x) * 180) / Math.PI / 30) * 30 + 360) % 360;

function draw() {
  const r = rng(5050);
  const zones = calm(P, '#050706', 0.88);
  const grain = film(`${P}-grao`, 25, 0.1);
  const pair = (d: string, attrs: string): string => el(d, attrs) + el(mirror(d), attrs);

  // ---- o corpo em massas (metade esquerda e espelho); a cabeça é outra peça, à frente
  const armPts = [
    [114, 238, 10, 19],
    [90, 246, 16, 17],
    [66, 243, 24, 16.6],
    [51, 227, 30, 15.6],
    [49, 206, 33, 14.4],
    [50.4, 188, 34, 14.6],
    [51.6, 174, 34, 16],
  ] as const;
  const trunk = [
    mass([150, 262, 0], [61, 54, 48]),
    mass([150, 330, 4], [62, 42, 46]),
    ...both([mass([125, 276, 30], [28, 21, 26], 14), mass([107, 270, -2], [19, 30, 28], -10), mass([126, 316, 22], [22, 20, 26]), mass([108, 236, 2], [27, 20, 28], -8), limb(armPts)]),
  ];
  const skull = [
    mass([150, 166, 22], [41, 32, 38]),
    limb([
      [150, 162, 48, 12],
      [150, 176, 74, 17],
      [150, 190, 86, 20],
    ]),
    mass([150, 254, 54], [23, 13, 28]),
    ...both([
      mass([131, 154, 54], [18, 7.5, 13], 24),
      mass([117.6, 194, 14], [23, 33.5, 31], 9),
      mass([135.6, 197, 74], [16, 11.5, 22], -16),
      mass([123.4, 234, 26], [18, 24, 28], -10),
      mass([132, 145, 36], [17, 12, 18]),
    ]),
  ];
  const ear = both([mass([111, 136, 8], [14, 14, 13], -24)]);
  const flip = (line: readonly Pt[]): Pt[] => line.map(([x, y]): Pt => [300 - x, y]);
  const twice = (line: Pt[], width: number, depth: number) => [line, flip(line)].map((l) => ({ line: l, width, depth }));
  const folds = [
    // O sulco que solta o focinho da bochecha; a órbita; o meio da testa.
    ...twice([[137, 170], [127, 180], [118, 191], [114, 206]], 3.6, 20),
    ...twice([[120, 160], [130, 163.6], [140, 168]], 4.6, 17),
    { line: [[150, 132], [150, 146], [150, 158]] as Pt[], width: 3, depth: 6 },
    ...twice([[143, 142], [145, 151], [143, 159]], 1.6, 5),
  ];
  // O meio do peito e a dobra debaixo de cada peitoral.
  const chest = [{ line: [[150, 262], [150, 280], [150, 298]] as Pt[], width: 5, depth: 5 }, ...twice([[142, 301], [130, 303], [114, 298], [103, 287]], 4.2, 9)];
  const torso = bulk(trunk, { join: 10, creases: chest });
  const head = bulk(skull, { join: 8, creases: folds, fold: 7 });
  const earBody = bulk(ear, { join: 2 });
  const all = bulk([...trunk, ...skull], { join: 6 });
  const bodyLight = lighting(torso, LAMPS, AMBIENT, all);
  const headLight = lighting(head, LAMPS, AMBIENT, all);

  // ---- o pente
  const bodyComb = comb(
    [
      [[150, 226], [150, 270], [150, 334]],
      [[134, 226], [127, 262], [126, 334]],
      [[122, 224], [106, 258], [100, 334]],
      [[112, 232], [98, 256], [84, 276], [82, 330]],
      [[112, 212], [92, 220], [74, 222], [64, 208], [60, 186], [62, 166]],
      [[112, 226], [88, 238], [62, 236], [46, 218], [40, 192], [36, 168]],
      [[108, 240], [84, 254], [58, 252], [38, 236], [28, 212]],
    ],
    true,
  );
  const headComb = comb(
    [
      [[150, 170], [150, 150], [150, 122]],
      [[144, 166], [137, 148], [127, 124]],
      [[139, 164], [122, 154], [104, 138]],
      [[134, 170], [114, 170], [86, 170]],
      [[130, 182], [108, 190], [80, 202]],
      [[124, 200], [106, 214], [86, 236]],
      [[122, 222], [110, 238], [100, 262]],
      [[130, 246], [124, 258], [118, 280]],
      [[142, 252], [140, 264], [136, 284]],
      [[150, 253], [150, 264], [150, 286]],
    ],
    true,
  );
  const muzzleComb = comb(
    [
      [[150, 176], [150, 194], [150, 214]],
      [[145, 178], [143, 196], [141, 216]],
      [[141, 180], [133, 196], [128, 214]],
      [[139, 178], [126, 190], [115, 203]],
      [[139, 174], [127, 180], [114, 188]],
    ],
    true,
  );

  // ---- as cores do pelo
  const brown = linearOf('#8c6444');
  const dark = linearOf('#6a4831');
  const pale = linearOf('#bd9873');
  const ash = linearOf('#82694f');
  const blend = (a: Vec, b: Vec, k: number): Vec => {
    const t = Math.min(1, Math.max(0, k));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
  const wet = (c: Vec, x: number, y: number): Vec => blend(c, [c[0] * 0.3, c[1] * 0.31, c[2] * 0.34], (y - 293 + Math.sin(x * 0.42) * 4 + Math.sin(x * 0.17) * 3) / 21);
  const bodyTint = (x: number, y: number): Vec => wet(blend(brown, dark, (Math.abs(x - 150) - 60) / 60), x, y);
  const headTint = (x: number, y: number): Vec => {
    const d = Math.abs(x - 150);
    const base = blend(blend(brown, ash, (166 - y) / 30), pale, Math.max(bump(d, y, 0, 164, 9, 11), bump(d, y, 0, 260, 21, 11) * 0.95, bump(d, y, 26, 196, 7, 14) * 0.25));
    // A máscara escura da órbita e do lado do focinho.
    // A dobra da papada, no canto da mandíbula, compensada: senão o tufo que nasce ali sai escuro no meio dos claros.
    const lift = 1 + 1.7 * bump(d, y, 24, 249, 7, 9);
    return blend([base[0] * lift, base[1] * lift, base[2] * lift], linearOf('#2a1810'), Math.max(bump(d, y, 19, 164, 11, 7), bump(d, y, 31, 188, 5.4, 14) * 0.72) * 0.92);
  };

  const body = fur({
    seed: 51,
    haze: `${P}-subpelo`,
    box: [18, 176, 282, 334],
    where: (x, y) => torso.edge(x, y) < -0.5 && y < WATER + 12 && !(head.edge(x, y) < -9),
    comb: bodyComb,
    body: torso,
    light: bodyLight,
    tint: bodyTint,
    length: (x, y) => 18 - 4.2 * Math.min(1, Math.max(0, (Math.abs(x - 150) - 78) / 14)) - (y > 300 ? 3 : 0),
    gap: 3,
    slim: 1 / 10,
    strands: 6,
    wild: 0.36,
    lift: 0.75,
    vary: 0.34,
  });
  const face = fur({
    seed: 52,
    haze: `${P}-subpelo`,
    box: [74, 116, 226, 276],
    where: (x, y) => head.edge(x, y) < -0.5 && !within(GUMLINE, x, y) && !within(MUZZLE, x, y - 1) && Math.hypot((Math.abs(x - 150) - 18.6) / 8.4, (y - 163.4) / 4.6) > 1,
    comb: headComb,
    body: head,
    light: headLight,
    tint: headTint,
    length: (x, y) => {
      const k = Math.min(1, Math.max(0, (Math.hypot(x - 150, (y - 182) * 0.9) - 18) / 34));
      // Na bochecha, mais curto: é o que deixa aberto o vão até o antebraço.
      return 6.8 + 11 * k * (y < 152 ? 0.5 : 1 - 0.3 * bump(Math.abs(x - 150), y, 60, 196, 16, 30));
    },
    gap: (x, y) => 1.95 + 1.05 * Math.min(1, Math.max(0, (Math.hypot(x - 150, y - 184) - 22) / 26)),
    slim: 1 / 9.5,
    strands: 6,
    wild: 0.34,
    lift: 0.6,
    vary: 0.34,
  });
  const earLight = lighting(earBody, LAMPS, AMBIENT, earBody);
  const earFur = fur({
    seed: 53,
    haze: `${P}-subpelo`,
    box: [94, 116, 206, 156],
    where: (x, y) => earBody.edge(x, y) < -0.5 && Math.hypot((Math.abs(x - 150) - 36.4) / 7.4, (y - 140) / 8.6) > 1,
    comb: comb([[[114, 141], [100, 127]], [[114, 140], [109, 119]], [[114, 143], [93, 143]], [[115, 140], [123, 122]], [[113, 144], [100, 154]]], true),
    body: earBody,
    light: earLight,
    tint: () => brown,
    length: () => 7.4,
    gap: 2.3,
    slim: 1 / 8.5,
    strands: 4,
    lift: 0.7,
  });
  // Os tufos que nascem na raiz da orelha e atravessam a concha.
  const earTuft = fur({
    seed: 54,
    loose: true,
    box: [108, 138, 192, 158],
    where: (x, y) => Math.hypot((Math.abs(x - 150) - 31) / 5, (y - 149) / 3.4) < 1,
    comb: comb([[[124, 152], [112, 134]], [[126, 148], [119, 129]]], true),
    body: head,
    light: headLight,
    tint: () => ash,
    length: () => 7,
    gap: 2.4,
    slim: 1 / 10,
    strands: 3,
  });

  const stoneAngles = new Set<number>();
  const defs = (): string => `
${blurs(P)}
${zones.defs}${grain.defs}
${linear(`${P}-ceu`, [0, 0], [0, 330], [[0, '#05080a'], [0.4, '#0c1213'], [0.7, '#172021'], [0.94, '#26322f'], [1, '#141c1b']])}
${radial(`${P}-luar`, [262, 190], 150, [[0, '#7f949a', 0.32], [0.45, '#46565a', 0.15], [1, '#10181a', 0]])}
${radial(`${P}-brilho`, TORCH, 150, [[0, '#ff9a34', 0.8], [0.18, '#d8641a', 0.42], [0.5, '#6e2c0a', 0.16], [1, '#2a0e04', 0]])}
${radial(`${P}-furia`, [150, 172], 112, [[0, '#a8502c', 0.5], [0.5, '#5c2a1a', 0.26], [1, '#180a06', 0]])}
${linear(`${P}-agua`, [0, 314], [0, 420], [[0, '#2e4146'], [0.16, '#1e3036'], [0.5, '#101b1f'], [1, '#050809']])}
${radial(`${P}-goela`, [150, 220], 34, [[0, '#040001'], [0.42, '#1c0405'], [0.8, '#4c0e10'], [1, '#6e1a18']])}
${linear(`${P}-lingua`, [0, 226], [0, 248], [[0, '#5a1214'], [0.45, '#b83832'], [1, '#d8544a']])}
${linear(`${P}-dente`, [0, 203], [0, 232], [[0, '#8e6c42'], [0.26, '#d9c398'], [0.62, '#f6ecd2'], [1, '#fffaf0']])}
${linear(`${P}-dente-b`, [0, 249], [0, 224], [[0, '#8e6c42'], [0.3, '#d9c398'], [1, '#fffaf0']])}
${linear(`${P}-pau`, [43.6, 0], [51.4, 0], [[0, '#6a4020'], [0.2, '#9a6232'], [0.5, '#4a2c16'], [1, '#160c06']])}
${linear(`${P}-fogo-1`, [0, -46], [0, 12], [[0, '#d8300a'], [0.4, '#f2500c'], [1, '#ff7a1a']])}
${linear(`${P}-fogo-2`, [0, -30], [0, 10], [[0, '#ff7410'], [0.5, '#ff9c26'], [1, '#ffbe4a']])}
${linear(`${P}-fogo-3`, [0, -20], [0, 9], [[0, '#ffb63a'], [0.5, '#ffe080'], [1, '#fff6cc']])}
${relief(`${P}-couro`, { soft: 1.6, height: 5.4, from: 150, elevation: 40, light: '#ffd9b0', diffuse: 1.4, ambient: 0.35, spec: 0.6, shine: 20, specColor: '#ffd0a0' })}
${relief(`${P}-nariz`, { soft: 3.2, height: 11, from: 105, elevation: 42, light: '#ffd8b4', diffuse: 1.7, ambient: 0.16, spec: 0.34, shine: 12, specColor: '#ffcfa4' })}
${relief(`${P}-labio`, { soft: 1.3, height: 4.6, from: 130, elevation: 34, light: '#ffcca0', diffuse: 1.3, ambient: 0.35, spec: 0.5, shine: 18, specColor: '#e0a888' })}
${relief(`${P}-lingua-r`, { soft: 3, height: 10, from: 110, elevation: 46, light: '#ffd8c8', diffuse: 1.3, ambient: 0.16, spec: 0.7, shine: 24, specColor: '#ffd8c8' })}
${relief(`${P}-osso`, { soft: 1.2, height: 4, from: 170, elevation: 42, light: '#fff0d8', diffuse: 1.3, ambient: 0.2, spec: 0.55, shine: 18, specColor: '#ffffff' })}
${relief(`${P}-pata`, { soft: 1.6, height: 5.6, from: 100, elevation: 36, light: '#ffb878', diffuse: 1.6, ambient: 0.26, spec: 0.5, shine: 12, specColor: '#ffb070' })}
${relief(`${P}-palma`, { soft: 3, height: 9, from: 100, elevation: 36, light: '#ffb878', diffuse: 1.6, ambient: 0.24, spec: 0.16, shine: 9, specColor: '#ffa860', grain: { freq: '.34 .42', amount: 0.3, seed: 27 } })}
${relief(`${P}-pata-frio`, { soft: 1.6, height: 5.6, from: 130, elevation: 36, light: '#e0a880', diffuse: 1.25, ambient: 0.3, spec: 0.4, shine: 12, specColor: '#d8b8a0' })}
${relief(`${P}-palma-frio`, { soft: 3, height: 9, from: 130, elevation: 36, light: '#e0a880', diffuse: 1.25, ambient: 0.28, spec: 0.14, shine: 9, specColor: '#d8b8a0', grain: { freq: '.34 .42', amount: 0.3, seed: 27 } })}
${relief(`${P}-garra`, { soft: 0.9, height: 3.4, from: 160, elevation: 42, light: '#ffe4bc', diffuse: 1.4, ambient: 0.3, spec: 0.6, shine: 18, specColor: '#fff0d8' })}
${relief(`${P}-lenho`, { soft: 1, height: 3.2, from: 300, elevation: 38, light: '#ffb060', diffuse: 1.5, ambient: 0.3, spec: 0.1, shine: 8, grain: { freq: '.6 .08', amount: 0.32, seed: 6 } })}
${[...stoneAngles].map((a) => relief(`${P}-pedra-${a}`, { soft: 2.8, height: 10, from: a, elevation: 30, light: '#f2b48a', diffuse: 1.75, ambient: 0.1, spec: 0, shine: 8, grain: { freq: '.2 .28', amount: 0.2, seed: 14 } })).join('')}
<filter id="${P}-longe" filterUnits="userSpaceOnUse" x="-20" y="0" width="340" height="420" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.3"/></filter>
<filter id="${P}-subpelo" filterUnits="userSpaceOnUse" x="-20" y="0" width="340" height="420" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".9"/></filter>
<filter id="${P}-perto" filterUnits="userSpaceOnUse" x="-20" y="0" width="340" height="420" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".5"/></filter>
<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="320" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".009 .026" numOctaves="5" seed="41"/><feColorMatrix type="matrix" values="0 0 0 0 .3  0 0 0 0 .38  0 0 0 0 .4  0 3.4 0 0 -1.62"/></filter>
<filter id="${P}-nevoa" filterUnits="userSpaceOnUse" x="0" y="150" width="300" height="200" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .035" numOctaves="4" seed="15"/><feColorMatrix type="matrix" values="0 0 0 0 .62  0 0 0 0 .7  0 0 0 0 .68  0 2.6 0 0 -1.1"/></filter>
<filter id="${P}-ondas" filterUnits="userSpaceOnUse" x="0" y="314" width="300" height="106" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".018 .15" numOctaves="4" seed="9" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.7 0 0 0 -.35" result="h"/><feSpecularLighting in="h" surfaceScale="5" specularConstant="1" specularExponent="16" lighting-color="#ff9a4a" result="a"><fePointLight x="${TORCH[0] + 10}" y="300" z="46"/></feSpecularLighting><feSpecularLighting in="h" surfaceScale="5" specularConstant=".6" specularExponent="18" lighting-color="#9ab4c0" result="b"><fePointLight x="200" y="292" z="40"/></feSpecularLighting><feComposite in="a" in2="b" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/></filter>
<filter id="${P}-espuma" filterUnits="userSpaceOnUse" x="40" y="286" width="220" height="80" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".15 .22" numOctaves="5" seed="31" result="t"/><feGaussianBlur in="SourceAlpha" stdDeviation="2" result="s"/><feComposite in="s" in2="t" operator="arithmetic" k1="3.6" k2="0" k3="0" k4="-.95" result="m"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 1.4 0 0 -.2" result="h"/><feDiffuseLighting in="h" surfaceScale="2.2" diffuseConstant="1.15" lighting-color="#ffffff" result="l"><feDistantLight azimuth="250" elevation="48"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1=".62" k2=".46" k3="0" k4="0" result="c"/><feComposite in="c" in2="m" operator="in"/></filter>
<filter id="${P}-jato" filterUnits="userSpaceOnUse" x="30" y="270" width="240" height="80" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".16 .1" numOctaves="3" seed="12"/><feDisplacementMap in="SourceGraphic" scale="6" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".3" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".2 .34" numOctaves="4" seed="44"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  5.4 0 0 0 -2.1" result="n"/><feComposite in="d" in2="n" operator="in"/></filter>
<filter id="${P}-tremor" filterUnits="userSpaceOnUse" x="0" y="290" width="300" height="100"><feTurbulence type="fractalNoise" baseFrequency=".05 .12" numOctaves="3" seed="18"/><feDisplacementMap in="SourceGraphic" scale="4" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".45"/></filter>
<filter id="${P}-chama" filterUnits="userSpaceOnUse" x="10" y="236" width="80" height="90"><feTurbulence type="fractalNoise" baseFrequency=".07 .04" numOctaves="2" seed="8"/><feDisplacementMap in="SourceGraphic" scale="4" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".35"/></filter>
<linearGradient id="${P}-some-g" gradientUnits="userSpaceOnUse" x1="0" y1="324" x2="0" y2="333"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${P}-some" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-some-g)"/></mask>
<linearGradient id="${P}-nevoa-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#fff"/><stop offset=".84" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${P}-nevoa-m" maskUnits="userSpaceOnUse" x="0" y="150" width="300" height="180"><rect y="150" width="300" height="180" fill="url(#${P}-nevoa-g)"/></mask>`;

  // ---- a noite: nuvens baixas, os pinheiros em duas distâncias e a névoa entre eles
  const pine = (x: number, y: number, h: number): string => {
    const n = Math.round(h / 7);
    const side = (s: number): Pt[] => {
      const out: Pt[] = [];
      for (let i = 1; i <= n; i++) {
        const k = i / n;
        const yy = y - h + h * 0.94 * k ** 1.08;
        const w = h * 0.19 * k ** 0.85 * between(r, 0.7, 1.25);
        out.push([x + s * w, yy + w * between(r, 0.15, 0.4)], [x + s * w * between(r, 0.28, 0.45), yy + between(r, -1, 0.6)]);
      }
      return out;
    };
    return `M${f(x)} ${f(y - h - 4)}` + [...side(1), [x + 1.4, y], [x - 1.4, y], ...side(-1).reverse()].map(([a, b]) => `L${f(a!)} ${f(b!)}`).join('') + 'Z';
  };
  const row = (n: number, y: number, h0: number, h1: number): string =>
    Array.from({ length: n }, (_, i) => pine(-14 + (328 * (i + between(r, 0.1, 0.9))) / n, y + between(r, -3, 5), between(r, h0, h1))).join('');
  const mist = (o: number): string => `<g mask="url(#${P}-nevoa-m)" opacity="${o}"><rect y="150" width="300" height="180" filter="url(#${P}-nevoa)"/></g>`;
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-luar)"/><rect width="300" height="320" filter="url(#${P}-nuvem)" opacity=".5"/>` +
    el(row(17, 304, 84, 150), `fill="#16201f" filter="url(#${P}-longe)"`) + mist(0.42) +
    `<rect width="300" height="420" fill="url(#${P}-furia)"/>` +
    el(row(15, 316, 60, 120), `fill="#0a1110" filter="url(#${P}-perto)"`) + mist(0.16);
  // A margem de lá: pedras baixas que somem na névoa.
  let shore = 'M-10 326V312';
  for (let x = -6; x < 312; x += between(r, 9, 22)) shore += `Q${f(x + 5)} ${f(between(r, 306, 312))} ${f(x + 11)} ${f(between(r, 312, 316))}`;
  const meio =
    el(shore + 'V326Z', `fill="#080d0c" filter="url(#${P}-perto)"`) +
    `<rect y="316" width="300" height="104" fill="url(#${P}-agua)"/>` +
    // O urso na água: a sombra dele, partida pelas ondas.
    `<ellipse cx="156" cy="350" rx="66" ry="34" fill="#050404" fill-opacity=".7" filter="url(#${P}-b12)"/>` +
    `<ellipse cx="116" cy="348" rx="30" ry="14" fill="#c8641e" fill-opacity=".3" filter="url(#${P}-b12)"/>` +
    // O reflexo do pelo, quebrado em lascas que se estreitam para a frente.
    `<g fill="none" stroke-linecap="round" filter="url(#${P}-tremor)">${Array.from({ length: 46 }, (_, i) => {
      const t = i / 46;
      const y = 337 + t * 54;
      const x = 146 + between(r, -1, 1) * (60 - t * 26);
      const w = between(r, 5, 17) * (1 - t * 0.4);
      return `<path d="M${f(x - w)} ${f(y)}H${f(x + w)}" stroke="${x < 140 ? '#b8622a' : x < 170 ? '#8a5230' : '#7a6650'}" stroke-width="${f(between(r, 0.8, 1.9))}" stroke-opacity="${f(0.6 * (1 - t) + 0.08)}"/>`;
    }).join('')}</g>` +
    `<rect y="314" width="300" height="106" filter="url(#${P}-ondas)" style="mix-blend-mode:screen" opacity=".8"/>` +
    `<rect width="300" height="420" fill="url(#${P}-brilho)"/>` +
    zones.body;

  // ---- as patas: a mão peluda, a almofada larga da palma, os cinco dedos e a almofada do punho
  const TOES = [[-16.6, -4, -52], [-12.6, -14, -30], [-3.8, -19.4, -8], [6.6, -17.8, 14], [13.4, -10.4, 40]] as const;
  const pawOf = (side: 1 | -1): string => {
    const cx = side < 0 ? 51.6 : 248.4;
    const cy = 170;
    const m = place(cx, cy, 0, 1, side > 0);
    const at = (d: string): string => move(d, m);
    const pt = (x: number, y: number): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    const hand = bulk([mass([cx, cy + 4, 34], [19.5, 19, 16]), ...TOES.map(([x, y]) => mass([...pt(x, y), 40], [6.8, 7.6, 10]))], { join: 4, fold: 3 });
    // A pata direita está longe da tocha: lá quem manda é o luar.
    const lamps = LAMPS.map((l, i): Lamp => (side > 0 && i < 2 ? { ...l, color: l.color.map((c) => c * (i ? 1.25 : 0.55)) as unknown as Vec } : l));
    const handLight = lighting(hand, lamps, AMBIENT, hand);
    const cold = side > 0 ? '-frio' : '';
    const inPads = (x: number, y: number): boolean => Math.hypot((x - cx) / 13.6, (y - cy) / 7.6) < 1;
    const coat = fur({
      seed: 60 + side,
      haze: `${P}-subpelo`,
      box: [cx - 32, cy - 32, cx + 32, cy + 30],
      where: (x, y) => hand.edge(x, y) < -0.4 && !inPads(x, y),
      comb: comb([...TOES.map(([x, y]): Pt[] => [pt(x * 0.2, y * 0.2), pt(x, y), pt(x * 1.7, y * 1.7)]), [pt(-3, 3), pt(-14, 9), pt(-30, 17)], [pt(3, 3), pt(14, 9), pt(30, 17)], [pt(0, 4), pt(-3, 16), pt(-6, 32)], [pt(0, 4), pt(4, 16), pt(8, 32)]]),
      body: hand,
      light: handLight,
      tint: () => brown,
      length: (_x, y) => (y > cy ? 9.4 : 7.6),
      gap: 2.5,
      slim: 1 / 8,
      strands: 4,
      wild: 0.36,
      lift: 0.7,
    });
    let claws = '';
    let pads = '';
    const pad = (d: string, kind = 'pata'): string => el(d, `fill="#120907" fill-opacity=".8" transform="translate(0 .9)" filter="url(#${P}-b05)"`) + el(d, `fill="#4a2c20" filter="url(#${P}-${kind}${cold})"`);
    for (const [x, y, a] of TOES) {
      const k = place(x, y, a);
      // A garra sai por trás do dedo, escura na raiz, e se curva até a ponta clara.
      const c = -Math.sign(a) * (0.6 + Math.abs(a) / 26);
      const claw = at(move(`M-2.3 -4C${f(-2.6)} -10 ${f(-1.7 + c * 0.2)} -16 ${f(c)} -23C${f(1.9 + c * 0.6)} -16 2.7 -10 2.3 -4Z`, k));
      const [bx, by] = pt(...([x + Math.sin((a * Math.PI) / 180) * 5, y - Math.cos((a * Math.PI) / 180) * 5] as Pt));
      const [ex, ey] = pt(...([x + Math.sin((a * Math.PI) / 180) * 23, y - Math.cos((a * Math.PI) / 180) * 23] as Pt));
      const id = `${P}-garra-${side < 0 ? 'e' : 'd'}${Math.round(a + 60)}`;
      clawTints += linear(id, [bx, by], [ex, ey], [[0, '#4a3322'], [0.3, '#97795a'], [0.68, '#d8c3a0'], [1, '#fff4e2']]);
      claws += el(claw, `fill="url(#${id})" filter="url(#${P}-garra)"`);
      pads += pad(at(move('M-4 1.4C-4.6 -2.6 -2.6 -6 0 -6C2.6 -6 4.6 -2.6 4 1.4C3 5 -3 5 -4 1.4Z', k)));
    }
    const palm = pad(at('M-15.4 1C-15.6 -4.6 -10 -8.4 -4.6 -8C-1.6 -9.4 2.6 -9.4 5.4 -7.8C11 -7.6 15.8 -3.6 15.2 1.6C14.4 7.6 7 9.6 0 9.4C-7.4 9.4 -14.8 7 -15.4 1Z'), 'palma');
    const heel = pad(at('M-3.4 18.6C-3 15.6 0 14.8 3 15C6.4 15 9 16.4 8.8 18.8C8.4 21.8 5.4 22.6 2.6 22.4C-0.6 22.4 -3.4 21.4 -3.4 18.6Z'));
    // A pele escura por baixo: entre os dedos não passa o céu.
    const skin = el(at('M-17 4C-19 -8 -12 -18 0 -19.4C12 -18 18 -9 16 4C12 14 -12 14 -17 4Z'), `fill="#24130b" filter="url(#${P}-b1)"`);
    return claws + skin + coat + pads + palm + heel;
  };
  let clawTints = '';
  const paws = pawOf(-1) + pawOf(1);

  // ---- a boca
  const mouth = smooth(MOUTH, true);
  const incisors = (y: number, len: number, xs: readonly number[], w: number): string =>
    xs.map((x) => `M${f(150 + x - w)} ${y}C${f(150 + x - w)} ${f(y + len * 0.7)} ${f(150 + x - w * 0.6)} ${f(y + len)} ${f(150 + x)} ${f(y + len)}C${f(150 + x + w * 0.6)} ${f(y + len)} ${f(150 + x + w)} ${f(y + len * 0.7)} ${f(150 + x + w)} ${y}Z`).join('');
  const lips =
    el(smooth(LIPS, true), `fill="#17100e" filter="url(#${P}-labio)"`) +
    // Os nós da beira do beiço de baixo.
    pair('M123.2 231L123.3 231M126.4 237L126.5 237M130.6 242.4L130.7 242.4M136 246.8L136.1 246.8M142 249.4L142.1 249.4M147.8 250.4L147.9 250.4', 'fill="none" stroke="#33211c" stroke-width="2" stroke-linecap="round"');
  const boca =
    `<clipPath id="${P}-boca"><path d="${mouth}"/></clipPath><g clip-path="url(#${P}-boca)">` +
    el(mouth, `fill="url(#${P}-goela)"`) +
    // A bochecha esticada, em pregas, nos dois cantos.
    pair('M117 206C122 206 127 208 128.4 213C130 221 129.4 230 133 240L124 240C119 230 116 218 117 206Z', `fill="#641c1a" fill-opacity=".85" filter="url(#${P}-b05)"`) +
    pair('M121.6 209C121.8 218 124 228 128.4 238M125 208.6C125.6 218 126.8 228 130.6 238', `fill="none" stroke="#3c0a0c" stroke-width="1.1" stroke-opacity=".8" filter="url(#${P}-b05)"`) +
    pair('M123.4 209.6C123.8 218 125.6 227 129.4 236', `fill="none" stroke="#b05046" stroke-width=".7" stroke-opacity=".55" filter="url(#${P}-b05)"`) +
    // Os dentes do fundo, meio na sombra.
    pair('M120.4 206C120.8 211 122 214 123.6 214.6C125 212 125.6 209 125 205.6ZM125.6 205C126 210 127.2 213 128.4 213.4C129.6 211 130 208.6 129.6 205Z', `fill="#b89a6c" filter="url(#${P}-osso)"`) +
    el('M134.6 250C132.8 240 136.4 230.6 143.4 229C147 228.2 149 230 150 230C151 230 153 228.2 156.6 229C163.6 230.6 167.2 240 165.4 250Z', `fill="url(#${P}-lingua)" filter="url(#${P}-lingua-r)"`) +
    el('M150 230.6C149.4 236 150.4 241 150 247', `fill="none" stroke="#6a1416" stroke-width="1.5" stroke-opacity=".7" stroke-linecap="round" filter="url(#${P}-b05)"`) +
    // A gengiva de baixo, escura, e os incisivos miúdos na frente dela.
    el('M130 243.6C138 246 144 245.4 150 245.6C156 245.4 162 246 170 243.6L166 256H134Z', `fill="#4a1414" filter="url(#${P}-b05)"`) +
    el(incisors(251, -6.6, [-6, -1.3, 3.7], 1.12) + incisors(251, -5.8, [-3.6, 1.2, 6.1], 1.08), `fill="#cdb98e" stroke="#2c0e08" stroke-width=".3"`) +
    el('M144 245.4V246.8M148.7 245.2V246.8M153.7 245.4V246.8', `stroke="#fff6e0" stroke-width=".7" stroke-linecap="round" stroke-opacity=".7" filter="url(#${P}-b05)"`) +
    el(incisors(204, 12.6, [-7.6, 7.6], 1.6) + incisors(204, 10.8, [-4.7, 1.5, 4.5], 1.3) + incisors(204, 10.2, [-1.6], 1.25), `fill="#c9b688" filter="url(#${P}-osso)"`) +
    // O escuro do focinho cai sobre a raiz de todos os dentes de cima.
    el('M118 200H182V209C170 214 160 211 150 212C140 211 130 214 118 209Z', `fill="#080202" fill-opacity=".6" filter="url(#${P}-b1)"`) +
    '</g>' +
    // Os caninos: os de cima nascem debaixo do focinho; os de baixo, por trás do beiço.
    pair('M130.2 203C129.2 212 131.4 222.4 135.6 231.6C138.6 223 140 212.6 139.2 203Z', `fill="url(#${P}-dente)" filter="url(#${P}-osso)"`) +
    pair('M134.4 244.6C134.2 237 136.4 230.4 140.4 224.4C142 231 143.4 238.8 142.8 247C140 248 136.4 247 134.4 244.6Z', `fill="url(#${P}-dente-b)" filter="url(#${P}-osso)"`) +
    // O beiço de baixo passa na frente da raiz deles.
    el('M123.4 228C127 238.6 134.4 246.4 150 247.4C165.6 246.4 173 238.6 176.6 228C174.8 240.6 165.4 251.4 150 251.8C134.6 251.4 125.2 240.6 123.4 228Z', 'fill="#1a100e"') +
    el('M131 243.6C136 247.8 142.6 249.4 150 249.6C157.4 249.4 164 247.8 169 243.6', `fill="none" stroke="#8a6656" stroke-width=".8" stroke-opacity=".7" stroke-linecap="round" filter="url(#${P}-b05)"`);
  // ---- o focinho, por cima da boca: claro, curto, aberto em leque a partir do nariz
  const muzzleTint = (x: number, y: number): Vec => blend(pale, blend(brown, dark, 0.4), Math.max(0, (Math.hypot((x - 150) / 27, (y - 194) / 24) - 0.72) * 1.8));
  const muzzle =
    // A sombra do focinho na boca e na bochecha.
    el(smooth(MUZZLE.map(([x, y]): Pt => [150 + (x - 150) * 1.1, 190 + (y - 190) * 1.12]), true), `fill="#0a0403" fill-opacity=".62" filter="url(#${P}-b3)"`) +
    fur({
      seed: 56,
      haze: `${P}-subpelo`,
      box: [116, 166, 184, 212],
      where: (x, y) => within(MUZZLE, x, y) && Math.hypot((x - 150) / 14.5, (y - 183) / 8) > 1,
      comb: muzzleComb,
      body: head,
      light: headLight,
      tint: muzzleTint,
      length: (x) => 6 + Math.abs(x - 150) * 0.1,
      gap: 1.8,
      slim: 1 / 8,
      strands: 4,
      lift: 0.25,
      wild: 0.32,
      vary: 0.3,
    });
  // ---- o nariz e os olhos
  const NOSE = 'M150 174.4C143.4 173 135.4 173.6 133.6 178.6C132.4 183.4 135 188.4 139.4 190.4C143.6 192 146.4 195.4 150 196.4C153.6 195.4 156.4 192 160.6 190.4C165 188.4 167.6 183.4 166.4 178.6C164.6 173.6 156.6 173 150 174.4Z';
  const nose =
    el('M149 193C149.6 197.6 149.2 202 149.4 206.6L150 208L150.6 206.6C150.8 202 150.4 197.6 151 193Z', 'fill="#120806"') +
    el(NOSE, `fill="#0a0504" fill-opacity=".7" transform="translate(0 2)" filter="url(#${P}-b1)"`) +
    el(NOSE, `fill="#2b1b16" filter="url(#${P}-nariz)"`) +
    pair('M145.8 187.6C146.4 183 142.4 180.8 138.8 182.4C135.8 183.8 135 187 137 188.6C138.6 187.4 140.6 187.6 141.8 189C143.4 190.2 145.4 189.8 145.8 187.6Z', 'fill="#060202"') +
    el('M141 176.6C146 175.2 154 175.2 159 176.6', `fill="none" stroke="#c8c0b8" stroke-width="1.3" stroke-opacity=".42" stroke-linecap="round" filter="url(#${P}-b05)"`);
  const eyeK = place(131.6, 163.4, 14, 0.86);
  const LID = 'M-8 0.6C-4.6 -4.6 3.4 -5 7.6 1C4 4.6 -4.4 4.8 -8 0.6Z';
  const eye =
    `<g fill="#0a0302" filter="url(#${P}-b1)"><ellipse cx="131.4" cy="163.4" rx="11" ry="6"/><ellipse cx="168.6" cy="163.4" rx="11" ry="6"/></g>` +
    `<g fill="#ff2e06" fill-opacity=".95" filter="url(#${P}-b1)"><ellipse cx="131.4" cy="163.8" rx="9" ry="5"/><ellipse cx="168.6" cy="163.8" rx="9" ry="5"/></g>` +
    pair(move(LID, eyeK), `fill="#ff5208"`) +
    pair(move('M-4 0.4C-4 -3 -2 -4.4 0.2 -4.4C2.6 -4.4 4.4 -2.6 4.2 0.4C4 3 2.2 4 0 4C-2.4 4 -4 2.8 -4 0.4Z', eyeK), `fill="#ffc22e" filter="url(#${P}-b05)"`) +
    pair(move('M-0.9 0C-0.8 -3.6 0.8 -3.6 0.9 0C0.8 3.4 -0.8 3.4 -0.9 0Z', eyeK), 'fill="#120301"') +
    pair(move('M-9 0.4C-5 -5.4 4 -5.8 8.6 1C4 -2.6 -3.6 -2.6 -9 0.4Z', eyeK), `fill="#0a0302" filter="url(#${P}-b05)"`) +
    `<g fill="#ff3a0a" fill-opacity=".6" filter="url(#${P}-b6)" style="mix-blend-mode:screen"><ellipse cx="130" cy="165" rx="12" ry="7"/><ellipse cx="170" cy="165" rx="12" ry="7"/></g>`;
  // A sobrancelha: o pelo pesado da testa que cai por cima da pálpebra.
  const brow = fur({
    seed: 55,
    loose: true,
    box: [108, 142, 192, 166],
    where: (x, y) => {
      const d = Math.abs(x - 150);
      return d > 7 && d < 34 && Math.abs(y - (161 - (d - 7) * 0.42)) < 2.8;
    },
    comb: comb([[[143, 163], [130, 157], [108, 145]], [[142, 158], [130, 152], [112, 139]]], true),
    body: head,
    light: headLight,
    tint: () => linearOf('#4a3122'),
    length: () => 9,
    gap: 1.8,
    slim: 1 / 10,
    strands: 4,
    lift: 0,
    wild: 0.24,
  });
  // O pelo da mandíbula pisa na beira do beiço.
  const chinFur = fur({
    seed: 59,
    loose: true,
    vary: 0.1,
    box: [108, 212, 192, 258],
    where: (x, y) => y > 214 && within(LIPS, x, y) && !within(GUMLINE, x, y),
    comb: headComb,
    body: head,
    light: headLight,
    tint: headTint,
    length: () => 7,
    gap: 1.9,
    slim: 1 / 10,
    strands: 3,
    lift: 0,
    wild: 0.35,
  });
  const ears = pair('M107 129.4C116 127.4 124 132.4 124 141C124 150 114 152 108 146.8C103 142 102.6 132.4 107 129.4Z', `fill="#1c0b08" filter="url(#${P}-b05)"`) + pair('M110.6 133.4C116.6 132.4 121 136.4 121 141.6C120.4 146.8 114.6 147.8 111 143.8C108.4 140.6 108.2 135.4 110.6 133.4Z', `fill="#6a2a1c" fill-opacity=".8" filter="url(#${P}-b1)"`) + earFur;

  // ---- as cicatrizes: três talhos no peito, com a beira de carne
  const SCARS: Pt[][] = [[[163, 272], [166.6, 291], [174, 309]], [[173.6, 270], [178, 288], [186, 306]], [[184.6, 269], [189, 283], [195, 297]]];
  const scars = SCARS.map((line) => {
    const [a, b, c] = line as [Pt, Pt, Pt];
    const spine = Array.from({ length: 10 }, (_, i): Pt => {
      const t = i / 9;
      return [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1]];
    });
    const rag = spine.map((): Pt => [between(r, 0.55, 1.25), between(r, 0.55, 1.25)]);
    const wide = (i: number): number => Math.sin(Math.PI * Math.min(1, (i + 0.6) / 9.6)) ** 0.8;
    const cut = (w: number): string => {
      const side = (s: 0 | 1): Pt[] => spine.map(([x, y], i): Pt => [x + (s ? 0.5 : -0.5) * w * wide(i) * rag[i]![s], y]);
      return `M${[...side(0), ...side(1).reverse()].map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
    };
    return el(cut(6), `fill="#1a0804" fill-opacity=".85" filter="url(#${P}-b1)"`) + `<g transform="translate(.7 0)">${el(cut(3), `fill="#a8503c" filter="url(#${P}-b05)"`)}</g>` + el(cut(2.7), 'fill="#2a0706"');
  }).join('');
  const nearScar = (x: number, y: number): boolean =>
    SCARS.some((line) => {
      const [a, b, c] = line as [Pt, Pt, Pt];
      return Array.from({ length: 9 }, (_, i) => i / 8).some((t) => {
        const [px, py] = [0, 1].map((k) => (1 - t) ** 2 * a[k]! + 2 * t * (1 - t) * b[k]! + t * t * c[k]!) as [number, number];
        return Math.abs(px - 2.6 - x) < 0.9 && Math.abs(py - y) < 2;
      });
    });
  const scarFur = fur({ seed: 57, loose: true, box: [158, 266, 196, 308], where: nearScar, comb: bodyComb, body: torso, light: bodyLight, tint: bodyTint, length: () => 6.2, gap: 3.4, slim: 1 / 9, strands: 3, wild: 0.6, lift: 0.5 });

  // Por baixo do pelo dos braços, a sombra deles: entre as mechas não passa o fundo.
  const bones = pair('M108 226C88 238 66 240 56 228C49 216 51 198 52 172', 'fill="none" stroke="#1c0f08" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"');

  const figura =
    group(`${P}-criatura-sombra`, bones) +
    group(`${P}-criatura-corpo`, `<g mask="url(#${P}-some)">${body}</g>` + paws + ears +
      // A sombra da cabeça no peito e nos ombros: é ela que põe a mandíbula à frente.
      el('M98 226C104 262 130 284 150 284C170 284 196 262 202 226', `fill="none" stroke="#0c0502" stroke-width="13" stroke-opacity=".6" filter="url(#${P}-b3)"`) + scars + scarFur +
      el('M116 160C122 148 178 148 184 160C190 186 186 210 150 212C114 210 110 186 116 160Z', 'fill="#1c100a"') + lips + face + earTuft) +
    group(`${P}-criatura-detalhe`, boca + chinFur + muzzle + nose) +
    // A sobrancelha vem depois da brasa: é ela que corta a luz do olho.
    group(`${P}-criatura-luz`, eye + brow);
  // ---- a margem da tocha: pedras empilhadas, cada uma acesa do lado da chama
  const boulder = (x: number, y: number, rx: number, ry: number): string => {
    const n = 9;
    const pts = Array.from({ length: n }, (_, i): Pt => {
      const a = (i / n) * Math.PI * 2 + between(r, -0.16, 0.16);
      const k = between(r, 0.84, 1.1);
      return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k * (Math.sin(a) > 0 ? 0.8 : 1)];
    });
    const a = toward(x, y, TORCH);
    stoneAngles.add(a);
    return el(smooth(pts, true, 0.62), `fill="${mix(mix('#b08d66', '#948570', r()), '#3a322a', Math.min(1, Math.hypot(x - TORCH[0], (y - 340) * 1.2) / 74))}" filter="url(#${P}-pedra-${a})"`);
  };
  const bank = (front: boolean): string =>
    front
      ? boulder(14, 377, 23, 13) + boulder(56, 381, 23, 10.5) + boulder(91, 372, 11, 6)
      : `<ellipse cx="40" cy="380" rx="66" ry="12" fill="#020303" fill-opacity=".8" filter="url(#${P}-b3)"/>` + boulder(22, 354, 19, 11.4) + boulder(72, 364, 18, 9.6) + boulder(42, 368, 17, 9);
  const FLAME = `translate(${TORCH[0]} 312)`;
  const flame =
    `<ellipse cx="${TORCH[0]}" cy="${TORCH[1]}" rx="25" ry="30" fill="#ff7a20" fill-opacity=".4" filter="url(#${P}-b6)"/>` +
    `<g filter="url(#${P}-chama)"><g transform="${FLAME}">` +
    el('M-1 6C-10 6 -16 -1 -15.4 -10C-15 -16 -11.6 -19 -12.6 -27C-12.8 -31 -14.4 -34 -16.4 -37C-10.6 -34.6 -7 -29.6 -6.2 -23.6C-3.6 -27.6 -4.2 -33 -3 -38.6C-1.8 -44.6 1.4 -48.4 0.4 -55C6.2 -50.4 8.4 -43 7.2 -35.6C6.6 -31.6 7 -28 9 -25C10.6 -27.6 12.4 -29.8 15.4 -31.4C13.4 -26.6 16.8 -21.6 17 -14.4C17.2 -3.6 10 6 -1 6Z', `fill="url(#${P}-fogo-1)"`) +
    el('M-0.6 5C-8.4 5 -12.6 -1.4 -11.8 -8.4C-11.4 -12.6 -9 -15.8 -10 -22C-6.4 -18.6 -4.8 -14.6 -4.4 -11.2C-1.6 -15.6 -2.4 -22.4 -0.8 -28.6C0.4 -33.4 3.6 -36.6 3.4 -42.6C6.4 -36 6.4 -29.6 4.8 -23.8C4.2 -20 5 -17 7 -14.8C8.6 -16.6 10 -19 12.6 -21C11.4 -16.4 13.8 -12.6 13.6 -7.6C13 0.6 7.4 5 -0.6 5Z', `fill="url(#${P}-fogo-2)" filter="url(#${P}-b05)"`) +
    // As veias da chama: o vermelho que sobe por dentro e o ouro que o corta.
    el('M-12.6 -4C-14 -12 -9.6 -17 -11 -27M6.4 -20C4.6 -28 7 -36 3.6 -46M14.4 -6C15.6 -13 11.6 -18 13 -25', `fill="none" stroke="#c42206" stroke-width="1.5" stroke-opacity=".55" stroke-linecap="round" filter="url(#${P}-b05)"`) +
    el('M-9.6 -2C-11 -9 -7.6 -13 -8.6 -19M1.6 -20C1 -27 4 -32 3 -40M11 -4C12 -10 9.4 -13 10.6 -18', `fill="none" stroke="#ffd873" stroke-width="1" stroke-opacity=".7" stroke-linecap="round" filter="url(#${P}-b05)"`) +
    el('M0 4.4C-6 4.4 -9 -0.4 -8 -5.6C-7.2 -9.4 -6.2 -10.4 -6.4 -14.6C-3.6 -12 -2.4 -9 -1.6 -6.6C0.4 -11 0.4 -18 2.8 -25C5.2 -19 3.6 -13.6 5 -9.6C6.4 -7.6 8 -8.8 9 -11.6C11 -4 7 4.4 0 4.4Z', `fill="url(#${P}-fogo-3)" filter="url(#${P}-b05)"`) +
    el('M0.6 3.6C-3 3.6 -4 0 -2.8 -3C-1.6 -5.4 0.4 -7 1.6 -10.6C3.6 -6.6 5.4 -4 5 -0.8C4.6 2 3 3.6 0.6 3.6Z', `fill="#fffdf0" filter="url(#${P}-b05)"`) +
    '</g></g>' +
    `<g fill="#ff8a2a">${motes(5053, 12, 50, 262, 18, 26, 0.3, 0.8)}</g>`;
  const torch =
    el('M44.4 374L44 322H50.8L51.6 374Z', `fill="url(#${P}-pau)" filter="url(#${P}-lenho)"`) +
    el('M40.6 314.6C44 312.6 52 312.6 55.4 314.6L53.8 323.4C51 325.6 45 325.6 42.2 323.4Z', `fill="#7a4a26" filter="url(#${P}-lenho)"`) +
    el('M41.6 318.4C45 320.4 51 320.4 54.6 318.4M42.4 322C45.4 324 50.6 324 53.8 322', 'fill="none" stroke="#1c0e06" stroke-width=".9" stroke-opacity=".8"') +
    flame;
  // ---- a água que o urso levantou: a espuma colada na cintura, os lençóis que sobem dos lados e as gotas
  const rim = (a: number, k = 1): Pt => [150 + Math.cos(a) * 68 * k, 320 + Math.sin(a) * 9 * k];
  let sheets = '';
  let threads = '';
  let drops = '';
  for (let i = 0; i < 92; i++) {
    const a = between(r, -0.12, 1.12) * Math.PI;
    // Dos lados a água sobe alto; na frente do ventre, só um pouco.
    const wide = Math.abs(Math.cos(a)) ** 1.4;
    const [x, y] = rim(a, between(r, 0.98, 1.08));
    const out = Math.cos(a) * between(r, 6, 24);
    const up = between(r, 0.3, 1) * (i % 2 ? 4 + 11 * wide : 5 + 21 * wide);
    const [tx, ty] = [x + out, y - up];
    const w = i % 2 ? between(r, 0.6, 1.8) : between(r, 0.4, 0.95);
    const one = `M${f(x - w)} ${f(y + 4)}C${f(x + out * 0.1 - w)} ${f(y - up * 0.5)} ${f(x + out * 0.5 - w * 0.4)} ${f(y - up * 0.95)} ${f(tx)} ${f(ty)}C${f(x + out * 0.6 + w * 0.5)} ${f(y - up * 0.8)} ${f(x + out * 0.3 + w)} ${f(y - up * 0.4)} ${f(x + w)} ${f(y + 4)}Z`;
    if (i % 2) sheets += one;
    else if (wide > 0.42) threads += one;
    // As gotas saem da ponta do jato e seguem o arco dele, cada vez menores.
    for (let k = 1; k <= 2; k++) {
      const [vx, vy] = [out * 0.4 * k + between(r, -2, 2), -between(r, 0.1, 0.5) * up * k];
      const l = Math.hypot(vx, vy) || 1;
      const s = between(r, 0.05, 1) ** 2 * 1.6;
      drops += `M${f(tx + vx)} ${f(ty + vy)}l${f((vx / l) * s)} ${f((vy / l) * s)}`;
    }
  }
  const spray = (d: string, o: number, extra = ''): string => el(d, `fill="url(#${P}-gota)" fill-opacity="${o}"${extra}`);
  const arc = (k: number, y: number): string => `M${f(150 - 72 * k)} ${f(320 + y)}C${f(150 - 58 * k)} ${f(320 + y + 14 * k)} ${f(150 - 24 * k)} ${f(320 + y + 17 * k)} 150 ${f(320 + y + 17 * k)}C${f(150 + 24 * k)} ${f(320 + y + 17 * k)} ${f(150 + 58 * k)} ${f(320 + y + 14 * k)} ${f(150 + 72 * k)} ${f(320 + y)}`;
  // A crista: a beira de baixo segue a roda da cintura; a de cima sobe e desce, mais alta dos lados.
  const low: Pt[] = [];
  const high: Pt[] = [];
  for (let i = 0; i <= 46; i++) {
    const a = Math.PI * (1.09 - (i / 46) * 1.18);
    const [x, y] = [150 + Math.cos(a) * 74, 321 + Math.sin(a) * 12];
    low.push([x, y + between(r, 3, 7)]);
    high.push([150 + Math.cos(a) * 71, y - between(r, 0.5, 6) - 9 * Math.abs(Math.cos(a)) ** 3 * between(r, 0.3, 1)]);
  }
  const crest = smooth([...low, ...high.reverse()], true, 0.8);
  const splash =
    // As ondas em roda, quebradas, que se afastam da cintura.
    [[1.24, 2, 0.34, '22 7 40 12 9 14'], [1.46, 5, 0.18, '34 16 14 9 52 20']].map(([k, y, o, dash]) => el(arc(k as number, y as number), `fill="none" stroke="url(#${P}-gota)" stroke-width="1.3" stroke-opacity="${o}" stroke-dasharray="${dash}" stroke-linecap="round" filter="url(#${P}-tremor)"`)).join('') +
    // O leite da água batida, a crista irregular da espuma e a névoa de borrifo dos lados.
    el(arc(1, 2), `fill="none" stroke="url(#${P}-gota)" stroke-width="10" stroke-opacity=".5" filter="url(#${P}-b3)"`) +
    `<g fill="url(#${P}-gota)" fill-opacity=".2" filter="url(#${P}-b6)"><ellipse cx="74" cy="308" rx="13" ry="13"/><ellipse cx="228" cy="308" rx="14" ry="14"/></g>` +
    spray(sheets, 0.4, ` filter="url(#${P}-jato)"`) + spray(threads, 0.5, ` filter="url(#${P}-b05)"`) +
    `<g filter="url(#${P}-espuma)">${el(crest, `fill="url(#${P}-gota)"`)}</g>` +
    el(drops, `fill="none" stroke="url(#${P}-gota)" stroke-width=".7" stroke-linecap="round" stroke-opacity=".8"`);
  const primeiroPlano =
    splash + bank(false) + torch + bank(true) +
    `<rect width="300" height="420" fill="url(#${P}-calmo-c)"/>`;
  const efeitos = `<g fill="#ffb060">${motes(5051, 26, 62, 270, 44, 60, 0.3, 0.9)}</g><g fill="#ff6a24" filter="url(#${P}-b05)">${motes(5052, 14, 150, 190, 104, 76, 0.4, 0.9)}</g>` + grain.body;
  return { defs: defs() + clawTints + linear(`${P}-gota`, [70, 0], [230, 0], [[0, '#ffb878'], [0.35, '#e0c8b0'], [0.6, '#b4c2c6'], [1, '#8fa4ac']]), fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano, efeitos };
}

export const urso: CardSpec = {
  deck: 'bestiario',
  file: '05-urso',
  key: '05',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'O urso berserk, de frente no meio do rio, braços abertos e garras à mostra, rugindo com os olhos em brasa; a tocha o acende por baixo e o luar faz o recorte.',
  draw,
};
