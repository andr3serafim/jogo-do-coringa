/**
 * Bestiário 3, a Viúva-negra (faixa 1: só luz natural). Pendurada de cabeça para baixo no meio da teia, entre galhos mortos, ela mostra a
 * barriga: o esterno com as oito ancas em volta, o abdome lustroso, a ampulheta vermelha e as fiandeiras no alto. O luar vem de trás, à
 * esquerda, e acende a névoa: é o fundo claro que recorta o bicho preto. Um fio com gotas passa na frente; os cantos ficam no escuro.
 */
import { between, blurs, f, group, inCalmZone, motes, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, f2, film, linear, mirror, off, radial, ramp, relief, ribbon, round, spine } from '../egito/comum.ts';
import { bark, splinters, type Bark } from '../casca.ts';

const P = 'b03';
const HUB: Pt = [150, 232];
const MOON: Pt = [64, 186];

// ---------------------------------------------------------------------------------------------------------------------------------
// A teia: uma moldura de fios presa aos galhos, os raios do centro até ela e a espiral com o orvalho

/** Os cantos da moldura; os marcados com `to` seguem num fio de amarra até lá. */
const FRAME: readonly { at: Pt; to?: Pt }[] = [
  { at: [88, 136] },
  { at: [204, 149] },
  { at: [233, 169] },
  { at: [262, 212], to: [276, 192] },
  { at: [279, 262], to: [286, 266] },
  { at: [226, 328], to: [298, 280] },
  { at: [146, 346], to: [128, 432] },
  { at: [70, 354], to: [66, 364] },
  { at: [42, 292], to: [34, 294] },
  { at: [54, 218], to: [46, 217] },
  { at: [68, 164], to: [60, 166] },
];
const SPOKES = 21;

/** O meio de cada lado da moldura: o fio esticado cede para o centro. */
const sag = (i: number): Pt => {
  const [p, q] = [FRAME[i]!.at, FRAME[(i + 1) % FRAME.length]!.at];
  const [mx, my] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  return [mx + (HUB[0] - mx) * 0.1, my + (HUB[1] - my) * 0.1];
};
const RIM: readonly Pt[] = FRAME.flatMap(({ at: p }, i) => {
  const [c, q] = [sag(i), FRAME[(i + 1) % FRAME.length]!.at];
  return [0, 0.25, 0.5, 0.75].map((t): Pt => [p[0] * (1 - t) ** 2 + 2 * c[0] * t * (1 - t) + q[0] * t * t, p[1] * (1 - t) ** 2 + 2 * c[1] * t * (1 - t) + q[1] * t * t]);
});

/** O ponto da moldura na direção `a`, a partir do centro. */
function edge(a: number): Pt {
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  for (let i = 0; i < RIM.length; i++) {
    const p = RIM[i]!;
    const q = RIM[(i + 1) % RIM.length]!;
    const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
    const det = dx * -ey + dy * ex;
    if (Math.abs(det) < 1e-9) continue;
    const [px, py] = [p[0] - HUB[0], p[1] - HUB[1]];
    const t = (px * -ey + py * ex) / det;
    const s = (dx * py - dy * px) / det;
    if (t > 0 && s >= 0 && s <= 1) return [HUB[0] + dx * t, HUB[1] + dy * t];
  }
  return HUB;
}

function web(claws: readonly Pt[]): { frame: string; glue: string; spokes: string; rings: string; held: string; drops: Pt[] } {
  const r = rng(303);
  const ends = Array.from({ length: SPOKES }, (_, i) => edge((i / SPOKES) * Math.PI * 2 + 0.1 + between(r, -0.07, 0.07)));
  const on = (i: number, k: number): Pt => {
    const e = ends[(i + SPOKES) % SPOKES]!;
    return [HUB[0] + (e[0] - HUB[0]) * k, HUB[1] + (e[1] - HUB[1]) * k];
  };
  const spokes = ends.map(([x, y]) => `M${f(HUB[0])} ${f(HUB[1])}L${f(x)} ${f(y)}`).join('');
  let rings = '';
  const drops: Pt[] = [];
  for (let k = 0.16; k < 0.95; k += 0.052) {
    for (let i = 0; i < SPOKES; i++) {
      const a = on(i, k + between(r, -0.006, 0.006));
      const b = on(i + 1, k + between(r, -0.006, 0.006));
      const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const c: Pt = [mx + (HUB[0] - mx) * 0.07, my + (HUB[1] - my) * 0.07 + 0.9];
      if (k > 0.62 && r() < 0.022) {
        // Um fio rompido: as duas pontas pendem dos raios.
        for (const [p, q] of [[a, b], [b, a]] as const) {
          const e: Pt = [p[0] + (q[0] - p[0]) * 0.3, p[1] + (q[1] - p[1]) * 0.3 + 4.6];
          rings += `M${f2(p[0])} ${f2(p[1])}Q${f2(p[0] + (q[0] - p[0]) * 0.24)} ${f2(p[1] + (q[1] - p[1]) * 0.24 + 0.6)} ${f2(e[0])} ${f2(e[1])}`;
        }
        continue;
      }
      rings += `M${f2(a[0])} ${f2(a[1])}Q${f2(c[0])} ${f2(c[1])} ${f2(b[0])} ${f2(b[1])}`;
      if (r() < 0.2) drops.push([(a[0] + c[0] * 2 + b[0]) / 4, (a[1] + c[1] * 2 + b[1]) / 4]);
    }
  }
  let frame = '';
  let glue = '';
  FRAME.forEach(({ at: p, to }, i) => {
    const q = FRAME[(i + 1) % FRAME.length]!.at;
    frame += `M${f(p[0])} ${f(p[1])}Q${sag(i).map(f2).join(' ')} ${f(q[0])} ${f(q[1])}`;
    if (!to) return;
    // O fio de amarra abre em leque onde cola na casca.
    const l = Math.hypot(to[0] - p[0], to[1] - p[1]);
    const [ux, uy] = [(to[0] - p[0]) / l, (to[1] - p[1]) / l];
    const root: Pt = [to[0] - ux * 3.4, to[1] - uy * 3.4];
    frame += `M${f(p[0])} ${f(p[1])}L${f2(root[0])} ${f2(root[1])}`;
    for (const s of [-1.5, -0.6, 0.5, 1.4]) glue += `M${f2(root[0])} ${f2(root[1])}L${f2(to[0] - uy * s)} ${f2(to[1] + ux * s)}`;
  });
  // Os fios que cada garra segura: repuxados dos dois raios vizinhos até a ponta da pata.
  let held = '';
  for (const [x, y] of claws) {
    const a = Math.atan2(y - HUB[1], x - HUB[0]);
    const i = ends.reduce((best, e, n) => {
      const d = (a - Math.atan2(e[1] - HUB[1], e[0] - HUB[0]) + Math.PI * 4) % (Math.PI * 2);
      return d < best.d ? { d, n } : best;
    }, { d: 9, n: 0 }).n;
    for (const s of [0, 1]) {
      const e = ends[(i + s) % SPOKES]!;
      const k = Math.hypot(x - HUB[0], y - HUB[1]) / Math.hypot(e[0] - HUB[0], e[1] - HUB[1]);
      for (const g of [-0.05, 0.04]) held += `M${f2(x)} ${f2(y)}L${on(i + s, Math.min(1, k + g)).map(f2).join(' ')}`;
    }
  }
  return { frame, glue, spokes, rings, held, drops };
}

/** Uma gota: o corpo translúcido, a luz que ela junta embaixo e o ponto do luar. */
const dew = (x: number, y: number, s: number): string =>
  `<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(s)}" ry="${f2(s * 1.12)}" fill="url(#${P}-gota)"/><circle cx="${f2(x - s * 0.36)}" cy="${f2(y - s * 0.42)}" r="${f2(s * 0.26)}" fill="#fff"/>`;

// ---------------------------------------------------------------------------------------------------------------------------------
// A aranha

/** Cada perna: anca, trocanter, fêmur, joelho, tíbia, metatarso e a ponta. Da frente (embaixo) para trás. */
const LEFT: readonly (readonly Pt[])[] = [
  [[145, 267], [138, 273], [112, 285], [105, 293], [94, 323], [88, 341], [86, 351]],
  [[142, 262], [133, 264], [99, 255], [90, 260], [71, 280], [57, 295], [51, 303]],
  [[142, 256], [133, 253], [108, 235], [100, 229], [84, 216], [71, 205], [64, 198]],
  [[144, 251], [137, 245], [103, 206], [98, 196], [94, 170], [91, 152], [91, 143]],
];
const RIGHT: readonly (readonly Pt[])[] = [
  [[155, 267], [162, 273], [187, 282], [193, 290], [198, 307], [196, 321], [193, 328]],
  [[158, 262], [167, 264], [201, 258], [209, 264], [225, 284], [237, 296], [242, 301]],
  [[158, 256], [167, 253], [194, 231], [202, 225], [219, 212], [233, 199], [240, 193]],
  [[156, 251], [163, 245], [196, 208], [201, 198], [206, 174], [205, 157], [203, 150]],
];
const WIDTH: readonly (readonly [number, number])[] = [[4.6, 4.2], [3.5, 3.3], [3.4, 3.1], [2.7, 2.2], [1.9, 1.4], [1.2, 0.35]];

const ABD: readonly Pt[] = [[150, 171], [168, 175], [181, 189], [184.5, 208], [178, 229], [165, 244], [150, 249.5], [135, 244], [122, 229], [115.5, 208], [119, 189], [132, 175]];
const ABDOMEN = smooth(ABD.slice(), true);
const HOURGLASS =
  'M140.2 197.4C144 195.4 147.4 196.2 150.2 195.6C153.4 195.2 157 195.8 160 197.6C158.6 203.8 154.4 207.6 152.4 212C154.2 216 159.4 220.4 160.2 226.8C157 229.8 153.6 229.2 150 229.8C146.4 229.4 143 229.8 139.8 226.6C140.8 220.6 145.6 216.2 147.6 212.2C145.8 207.8 141.2 203.8 140.2 197.4Z';

/** A direção do luar vista de um ponto, em graus, arredondada: um filtro por direção serve a várias peças. */
const toMoon = ([x, y]: Pt): number => (Math.round((Math.atan2(MOON[1] - y, MOON[0] - x) * 180) / Math.PI / 30) * 30 + 360) % 360;

interface Piece {
  d: string;
  from: number;
}

/** Uma perna em seis peças, cada uma engrossando no músculo e afinando na junta; e os pelos dela. */
function leg(pts: readonly Pt[], r: () => number): { pieces: Piece[]; hair: string } {
  const pieces: Piece[] = [];
  let hair = '';
  for (let i = pts.length - 2; i >= 0; i--) {
    const b = pts[i + 1]!;
    const [wa, wb] = WIDTH[i]!;
    const reach = Math.hypot(b[0] - pts[i]![0], b[1] - pts[i]![1]);
    const a: Pt = [pts[i]![0] - ((b[0] - pts[i]![0]) / reach) * 1.5, pts[i]![1] - ((b[1] - pts[i]![1]) / reach) * 1.5];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const bow = i === 2 || i === 4 ? 0.04 : 0.02;
    const mid: Pt = [(a[0] + b[0]) / 2 + dy * bow * (a[0] < 150 ? 1 : -1), (a[1] + b[1]) / 2 - dx * bow * (a[0] < 150 ? 1 : -1)];
    const ks = spine([a, mid, b], 14);
    const w = (u: number): number => (wa + (wb - wa) * u) * (0.76 + 0.36 * Math.sin(Math.PI * Math.min(1, 0.1 + u * 0.92)));
    pieces.push({ d: ribbon(ks, w), from: toMoon(mid) });
    if (i < 1) continue;
    for (const k of ks.slice(1, -1)) {
      for (const s of [-1, 1]) {
        if (r() < 0.62) continue;
        const [x0, y0] = off(k, s * w(k.u) * 0.9);
        const [x1, y1] = off(k, s * (w(k.u) + between(r, 0.4, 1)), between(r, 1.2, 2.2));
        hair += `M${f2(x0)} ${f2(y0)}L${f2(x1)} ${f2(y1)}`;
      }
    }
  }
  return { pieces, hair };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// O bosque

/** Uma árvore morta ao longe: o tronco torto e uns poucos galhos, em silhueta. */
function deadTree(x: number, w: number, lean: number, seed: number): string {
  const r = rng(seed);
  const pts: Pt[] = [440, 320, 210, 100, -20].map((y, i) => [x + lean * i + between(r, -3, 3), y]);
  const ks = spine(pts, 40);
  let d = ribbon(ks, (u) => w * (1.25 - u * 0.75) * (1 + 0.1 * Math.sin(u * 40 + seed)));
  for (let i = 0; i < 6; i++) {
    const k = ks[Math.round(between(r, 12, 36))]!;
    const s = r() < 0.5 ? -1 : 1;
    const l = between(r, 16, 34);
    const rise = l * between(r, 0.4, 0.8);
    const tip: Pt = [k.p[0] + s * l, k.p[1] - rise];
    const elbow: Pt = [k.p[0] + s * l * 0.55, k.p[1] - rise * 0.42];
    d += ribbon(spine([k.p, elbow, tip], 12), (u) => w * 0.36 * (1 - u * 0.88)) + ribbon(spine([elbow, [elbow[0] + s * l * 0.2, elbow[1] - rise * 0.7]], 6), (u) => w * 0.16 * (1 - u * 0.8));
  }
  return d;
}

function draw() {
  const r = rng(3030);
  const w = web([...LEFT, ...RIGHT].map((pts) => pts.at(-1)!));
  const zones = calm(P, '#040807', 0.9);
  const grain = film(`${P}-grao`, 5, 0.1);
  const legs = [...LEFT, ...RIGHT].map((pts) => leg(pts, r));
  const dirs = [...new Set(legs.flatMap((l) => l.pieces.map((p) => p.from)))];
  const shell = { light: '#dfeaf0', diffuse: 1.9, ambient: 0.35, specColor: '#e6f2f6' };

  const defs = `
${blurs(P)}
${zones.defs}${grain.defs}
${radial(`${P}-nevoa-luz`, [118, 214], 178, [[0, '#a9bdb8', 0.95], [0.3, '#6f8883', 0.85], [0.58, '#36494a', 0.7], [0.82, '#14201f', 0.5], [1, '#060b0a', 0]], 0.94)}
${radial(`${P}-nevoa-d`, [216, 268], 92, [[0, '#6d8782', 0.6], [0.5, '#4a625e', 0.32], [1, '#24322f', 0]])}
${radial(`${P}-halo`, MOON, 74, [[0, '#dce8e8', 0.5], [0.24, '#bccfcf', 0.38], [0.6, '#9db4b2', 0.16], [1, '#9db4b2', 0]])}
${radial(`${P}-lua`, [59, 181], 24, [[0, '#ffffff'], [0.55, '#e8f0f0'], [1, '#a9bcbf']])}
${radial(`${P}-globo`, [138, 196], 58, [[0, '#1f282b'], [0.24, '#0f1517'], [0.5, '#060809'], [0.8, '#020303'], [1, '#030505']])}
${radial(`${P}-borda`, [150, 210], 39.5, [[0, '#8fb0a8', 0], [0.8, '#8fb0a8', 0], [0.94, '#8fb0a8', 0.07], [1, '#b8d0ca', 0.26]], 1.16)}
${radial(`${P}-rubor`, [150, 213], 27, [[0, '#b01018', 0.3], [0.6, '#800a10', 0.12], [1, '#800a10', 0]])}
${linear(`${P}-ampulheta`, [138, 196], [160, 232], [[0, '#ff4a30'], [0.4, '#dc1c1a'], [1, '#7e0814']])}
<radialGradient id="${P}-gota" cx=".58" cy=".68" r=".62"><stop offset="0" stop-color="#f6fcfc" stop-opacity=".95"/><stop offset=".3" stop-color="#b4cac8" stop-opacity=".75"/><stop offset=".72" stop-color="#2e4240" stop-opacity=".65"/><stop offset="1" stop-color="#dcebea" stop-opacity=".7"/></radialGradient>
${relief(`${P}-globo-r`, { soft: 5, height: 11, from: 200, elevation: 36, ...shell, diffuse: 1.3, ambient: 0.4, spec: 0.3, shine: 34 })}
${relief(`${P}-placa`, { soft: 1.7, height: 4.4, from: 200, elevation: 34, ...shell, spec: 0.7, shine: 20 })}
${relief(`${P}-vermelho`, { soft: 2.6, height: 4, from: 200, elevation: 48, light: '#ffffff', diffuse: 1.05, ambient: 0.2, spec: 0.16, shine: 12, specColor: '#ffc4b4' })}
${dirs.map((a) => relief(`${P}-perna-${a}`, { soft: 1.05, height: 3.2, from: a, elevation: 32, ...shell, spec: 1.05, shine: 20 })).join('\n')}
${relief(`${P}-verde`, { soft: 1.3, height: 3.6, from: 12, elevation: 26, light: '#000000', diffuse: 0, ambient: 0, spec: 0.8, shine: 14, specColor: '#5c9484' })}
${relief(`${P}-verde-g`, { soft: 5.5, height: 11, from: 14, elevation: 22, light: '#000000', diffuse: 0, ambient: 0, spec: 0.42, shine: 15, specColor: '#5c9484' })}
${relief(`${P}-casca`, { soft: 0.6, height: 2, from: 340, elevation: 42, light: '#ffffff', diffuse: 1.4, ambient: 0.1, spec: 0.1, shine: 8, grain: { freq: '.5 .2', amount: 0.5, seed: 6 } })}
${relief(`${P}-lenho`, { soft: 3.4, height: 7, from: 340, elevation: 36, light: '#ffffff', diffuse: 1.2, ambient: 0.2, spec: 0 })}
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .026" numOctaves="4" seed="8"/><feColorMatrix type="matrix" values="0 0 0 0 .62  0 0 0 0 .72  0 0 0 0 .7  0 0 0 2.4 -1.05"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-longe" filterUnits="userSpaceOnUse" x="-20" y="-40" width="340" height="500" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="2"/></filter>
<filter id="${P}-perto" filterUnits="userSpaceOnUse" x="-20" y="-40" width="340" height="500" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.1"/></filter>
<filter id="${P}-crateras" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" seed="15"/><feColorMatrix type="matrix" values="0 0 0 0 .48  0 0 0 0 .58  0 0 0 0 .6  0 0 0 2.6 -1.2"/><feComposite in2="SourceGraphic" operator="in"/></filter>
${linear(`${P}-faixa-a`, [0, 110], [0, 400], [[0, '#fff', 0], [0.35, '#fff'], [0.7, '#fff'], [1, '#fff', 0]])}
${linear(`${P}-faixa-b`, [0, 230], [0, 430], [[0, '#fff', 0], [0.5, '#fff'], [1, '#fff', 0.3]])}
<radialGradient id="${P}-sem-canto" gradientUnits="userSpaceOnUse" cx="262" cy="390" r="110"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
<mask id="${P}-fora-do-naipe" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-canto)"/></mask>
<clipPath id="${P}-abd"><path d="${ABDOMEN}"/></clipPath>`;

  // ---- o fundo: a névoa acesa pela lua, as árvores mortas em camadas e o escuro dos cantos
  const far = [
    [26, 5, 2, 1],
    [104, 5.5, -3, 2],
    [140, 3.6, 2, 3],
    [178, 5, 3, 4],
    [214, 4.2, -2, 5],
  ] as const;
  const near = [
    [240, 7, 4, 6],
    [266, 6, -2, 9],
    [286, 11, -3, 7],
  ] as const;
  const mist = (band: string, o: number): string => `<rect width="300" height="420" fill="url(#${P}-faixa-${band})" filter="url(#${P}-nevoa)" opacity="${o}"/>`;
  const longe =
    `<rect width="300" height="420" fill="#060b0a"/>` +
    `<rect width="300" height="420" fill="url(#${P}-nevoa-luz)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-nevoa-d)"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="74" fill="url(#${P}-halo)"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="15" fill="url(#${P}-lua)"/><circle cx="${MOON[0]}" cy="${MOON[1]}" r="15" fill="#fff" filter="url(#${P}-crateras)" opacity=".75"/>` +
    el(far.map(([x, w0, lean, seed]) => deadTree(x, w0, lean, seed)).join(''), `fill="#1b2826" fill-opacity=".6" filter="url(#${P}-longe)"`) +
    mist('a', 0.42) +
    el(near.map(([x, w0, lean, seed]) => deadTree(x, w0, lean, seed)).join(''), `fill="#0b1211" fill-opacity=".85" filter="url(#${P}-perto)"`) +
    mist('b', 0.3);

  // ---- os galhos, de casca em placas, com a ponta quebrada
  const wood = (seed: number, cols: number, plate: number): Bark => ({ seed, light: MOON, lift: 9, dark: '#1a1712', lit: '#e4e8dc', gap: '#080706', cols, plate, filter: `${P}-casca`, body: `${P}-lenho`, reach: 88 });
  const end = (pts: readonly Pt[], half: number, seed: number, len: number): string => splinters(pts, half, { seed, len, dark: '#2a231a', lit: '#a8987c', filter: `${P}-casca` });
  const trunk: Pt[] = [[-2, 436], [14, 362], [28, 300], [36, 250], [44, 206], [55, 169], [70, 145], [84, 133]];
  const right: Pt[] = [[316, 198], [284, 193], [256, 183], [237, 169]];
  const right2: Pt[] = [[318, 288], [297, 277], [283, 263]];
  const twig: Pt[] = [[33, 330], [48, 341], [60, 354], [67, 368]];
  const twig2: Pt[] = [[42, 226], [28, 216], [12, 211], [-6, 212]];
  const meio =
    zones.body +
    bark(twig2, ramp([[0, 4.6], [1, 2.6]]), wood(41, 5, 9)) +
    end(twig, 2.6, 42, 8) + bark(twig, ramp([[0, 5], [1, 2.6]]), wood(43, 5, 9)) +
    end(trunk, 5.2, 44, 13) + bark(trunk, ramp([[0, 19], [0.35, 13], [0.7, 8.4], [1, 5.4]]), wood(45, 11, 17)) +
    end(right, 4.6, 46, 11) + bark(right, ramp([[0, 8.4], [1, 5]]), wood(47, 8, 13)) +
    end(right2, 2.8, 48, 8) + bark(right2, ramp([[0, 5.4], [1, 3]]), wood(49, 6, 10));

  // ---- a teia: fio fino, as contas miúdas do orvalho na espiral e as gotas maiores
  const drops = w.drops.filter(([x, y]) => !inCalmZone(x, y)).map(([x, y]) => { const s = between(r, 0.7, 1.8); return dew(x, y + s * 0.7, s); }).join('');
  const teia =
    `<g mask="url(#${P}-fora-do-naipe)" fill="none" stroke-linecap="round">` +
    `<path d="${w.frame}" stroke="#eef6f6" stroke-opacity=".75" stroke-width=".6"/>` +
    `<path d="${w.spokes}" stroke="#e6f0f0" stroke-opacity=".62" stroke-width=".42"/>` +
    `<path d="${w.rings}" stroke="#e6f0f0" stroke-opacity=".4" stroke-width=".3"/>` +
    `<path d="${w.rings}" stroke="#ffffff" stroke-opacity=".7" stroke-width=".72" stroke-dasharray=".01 2.7"/>` +
    `<path d="${w.glue}" stroke="#e6f0f0" stroke-opacity=".6" stroke-width=".3"/>` +
    `<path d="${w.held}" stroke="#f4fafa" stroke-opacity=".8" stroke-width=".42"/>` +
    `<g stroke="none">${drops}</g></g>`;

  // ---- a aranha: as pernas de trás, o corpo de baixo com as ancas, o abdome por cima
  const paintLeg = (l: { pieces: Piece[]; hair: string }): string =>
    el(l.hair, 'fill="none" stroke="#0a0e0e" stroke-width=".26" stroke-linecap="round"') + l.pieces.map((p) => el(p.d, `fill="#0f1415" filter="url(#${P}-perna-${p.from})"`)).join('');
  const plate = (d: string, fill = '#101617'): string => el(d, `fill="${fill}" filter="url(#${P}-placa)"`);
  const palp = (pts: readonly Pt[]): string => pts.slice(0, -1).map((a, i) => plate(ribbon(spine([a, pts[i + 1]!], 10), (u) => (2.5 - i * 0.32) * Math.min(1, 0.72 + 1.6 * u, 0.6 + 2.2 * (1 - u))))).reverse().join('');
  const fang = 'M143.8 288.4C142.4 292.6 143.6 296.6 148.4 298.8C146.8 295.6 146.8 292.6 148 289.8Z';
  const jaw = 'M149.6 275C145.4 275 142.8 278.4 143 283C143.2 287.6 145 291.4 147.6 291.8C149.6 291.8 149.8 289 149.7 285Z';
  const front =
    plate('M150 245C159.6 245 165.6 253 165 262C164.4 271 158 278.6 150 279.6C142 278.6 135.6 271 135 262C134.4 253 140.4 245 150 245Z');
  const palps = palp([[145, 275], [138.6, 279], [135, 285.4], [136.2, 291], [138.6, 294.4]]) + palp([[155, 275], [161.4, 279], [165, 285.4], [163.8, 291], [161.4, 294.4]]);
  const jaws = [fang, mirror(fang)].map((d) => plate(d, '#1c1210')).join('') + plate(jaw, '#151b1c') + plate(mirror(jaw), '#151b1c');
  const sternum =
    plate('M150 252C156.6 251.6 159.4 256 158.6 261.4C157.6 267 154 271 150 273.4C146 271 142.4 267 141.4 261.4C140.6 256 143.4 251.6 150 252Z', '#141b1c') +
    plate(round(150, 275.4, 2.6, 2.1), '#1a2223');
  const spinnerets = plate('M144 174C144 169.6 146.4 167.4 150 167.2C153.6 167.4 156 169.6 156 174Z') + plate(round(147.8, 167.8, 1.9, 2.4)) + plate(round(152.2, 167.8, 1.9, 2.4)) + plate(round(150, 166.4, 1.6, 2.4));
  const green = (at: readonly number[]): string =>
    `<g style="mix-blend-mode:screen" mask="url(#${P}-fora-do-naipe)">${at.flatMap((i) => legs[i]!.pieces).map((p) => el(p.d, `fill="#000" filter="url(#${P}-verde)"`)).join('')}</g>`;
  const hindLegs = [3, 7, 2, 6].map((i) => paintLeg(legs[i]!)).join('');
  const foreLegs = [1, 5, 0, 4].map((i) => paintLeg(legs[i]!)).join('');
  const corpo =
    teia +
    `<path d="M150 164L150.6 147" stroke="#f4fafa" stroke-opacity=".8" stroke-width=".7"/>` +
    front + hindLegs + green([3, 7, 2, 6]) + foreLegs + green([1, 5, 0, 4]) + palps + jaws + sternum + spinnerets +
    el(ABDOMEN, `fill="url(#${P}-globo)" filter="url(#${P}-globo-r)"`);

  // ---- o detalhe: a barriga (o vinco), a ampulheta e o reflexo do luar
  let fuzz = '';
  for (const k of spine([...ABD, ABD[0]!], 150)) {
    if (r() < 0.55) continue;
    const a = Math.atan2(k.p[1] - 210, k.p[0] - 150) + between(r, -0.35, 0.35);
    const l = between(r, 0.5, 1.2);
    fuzz += `M${f2(k.p[0])} ${f2(k.p[1])}l${f2(Math.cos(a) * l)} ${f2(Math.sin(a) * l - l * 0.5)}`;
  }
  const detalhe =
    `<g clip-path="url(#${P}-abd)">` +
    `<path d="${ABDOMEN}" fill="url(#${P}-borda)"/>` +
    el('M130 236.4C139 233.4 161 233.4 170 236.4', `fill="none" stroke="#000" stroke-width="1.6" stroke-opacity=".7" filter="url(#${P}-b05)"`) +
    el('M137 236.4C143 235 157 235 163 236.4', `fill="none" stroke="#7f9894" stroke-width=".5" stroke-opacity=".22" filter="url(#${P}-b05)"`) +
    `<circle cx="150" cy="213" r="27" fill="url(#${P}-rubor)"/>` +
    `<path d="M124 199C125 189 131 181 140 178C136 184 132.6 191 131.4 200C129.6 206 124 206 124 199Z" fill="#dcecee" fill-opacity=".62" filter="url(#${P}-b1)"/>` +
    `<path d="M127 196C128.4 189.4 132 184.4 137 181.8C133.8 186.4 131.4 191 130.4 196.4C129.4 199.6 126.6 199.4 127 196Z" fill="#ffffff" fill-opacity=".92" filter="url(#${P}-b05)"/>` +
    `</g>` +
    el(fuzz, 'fill="none" stroke="#0a0e0e" stroke-width=".24" stroke-linecap="round"') +
    el(HOURGLASS, `fill="#2a0206" stroke="#160104" stroke-width="1.2" stroke-linejoin="round" filter="url(#${P}-b05)"`) +
    el(HOURGLASS, `fill="url(#${P}-ampulheta)" filter="url(#${P}-vermelho)"`);

  // ---- a luz: o verde frio da névoa do lado de lá
  const back = legs.flatMap((l) => l.pieces.map((p) => p.d));
  const luz = `<g style="mix-blend-mode:screen">${el(ABDOMEN, `fill="#000" filter="url(#${P}-verde-g)"`)}</g>`;
  const sombra = `<g transform="translate(4 5)" opacity=".5">${el(back.join('') + ABDOMEN, `fill="#0a1211" filter="url(#${P}-b3)"`)}</g>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: o fio com gotas grandes, do canto de baixo à esquerda até a amarra da teia
  const knot: Pt = [139.2, 378.6];
  const line = spine([[-10, 420], [44, 402], [96, 389], knot], 60);
  const beads = [[25, 4.6], [31, 2.6], [36, 4], [43, 2.6], [50, 2]].map(([i, s]) => dew(line[i!]!.p[0], line[i!]!.p[1] + s! * 0.8, s!)).join('');
  const primeiroPlano =
    `<path d="${line.map((k, i) => `${i ? 'L' : 'M'}${f(k.p[0])} ${f(k.p[1])}`).join('')}" fill="none" stroke="#e6f0f0" stroke-opacity=".7" stroke-width=".7"/>` +
    `<circle cx="${knot[0]}" cy="${knot[1]}" r=".9" fill="#e6f0f0" fill-opacity=".8"/>` +
    beads;

  const efeitos = `<g fill="#e4f0f0">${motes(3031, 46, 116, 230, 120, 130, 0.25, 0.7)}</g>` + grain.body;
  return { defs, fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano, efeitos };
}

export const aranha: CardSpec = {
  deck: 'bestiario',
  file: '03-aranha',
  key: '03',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Uma viúva-negra pendurada de cabeça para baixo no meio da teia, entre galhos mortos, com a ampulheta vermelha à vista e orvalho ao luar.',
  draw,
};
