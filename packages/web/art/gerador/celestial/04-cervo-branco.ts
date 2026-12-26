/**
 * Celestial 4, o Cervo Branco (faixa 2: luz de recorte perolada). Cabeça e peito de frente, a galhada de luz aberta para os dois lados como um
 * par de asas, com folhas e estrelas nas pontas. O sol sai de trás da testa e atravessa a névoa da floresta em raios, entre os troncos. A cabeça
 * e o pescoço são um relevo de massas (`pelo.ts`): a testa, a arcada sobre o olho, o osso do nariz, a bochecha e a gola. A galhada acende por cima;
 * a claridade fria da mata, da esquerda, dá a face do osso do nariz; o resto fica na sombra verde-azulada. Família de cor: esmeralda e ouro.
 */
import { between, blurs, f, group, inCalmZone, motes, rng, smooth, star8, type CardSpec, type Pt } from '../lib.ts';
import { at, calm, el, film, linear, mirror, mix, move, off, place, radial, ramp, relief, ribbon, round, spine, type Matrix } from '../egito/comum.ts';
import { both, bulk, comb, fur, lighting, limb, linearOf, mass, sleek, within, type Lamp, type Vec } from '../pelo.ts';
import { fbm, grain } from '../natureza.ts';
import { calmMask } from './ceu.ts';

const P = 'c04';
/** O sol, atrás da testa. */
const LIGHT: Pt = [150, 206];

const flip = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]): Pt => [300 - x, y]);
const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = clamp(k);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

/** A galhada da esquerda: a haste e as pontas (a da direita é o espelho). */
const BEAM: Pt[] = [[138.4, 208], [130.6, 189], [115, 174], [94, 164], [72, 156], [49, 151], [28, 152]];
const TINES: Pt[][] = [
  [[131, 191], [137, 174], [146, 159]],
  [[117, 176], [112, 157], [116, 136]],
  [[96, 165], [88, 148], [91, 132]],
  [[73, 156], [63, 143], [62, 130]],
  [[51, 151], [40, 141], [33, 134]],
];

/** O olho, a orelha e o nariz, no eixo da carta. */
const EYE: Pt = [126, 237.6];
const EAR: Matrix = place(122, 213, 194, 1, false);
const SHELL = 'M-4 -6C4 -9 13 -14.6 26 -15.4C40 -15.6 52 -7 59 2C50 8 38 13.4 25 13C13 12.4 4 9 -4 6Z';
const CONCHA = 'M7 -1C12 -8 20 -10.6 28 -10.4C39 -10 48 -4.6 54.6 1.4C46 5 36 8.4 26 7.8C16 7 10 4 7 -1Z';

/** A luz: a galhada acesa por cima, a claridade fria da mata da esquerda e o sol que vaza pela beira. */
const LAMPS: Lamp[] = [
  { at: [92, 168, 52], color: [1.3, 1.14, 0.74], reach: 54, wrap: 0.14, gloss: 0.04, shadow: 0.7 },
  { at: [210, 166, 44], color: [0.86, 0.73, 0.44], reach: 52, wrap: 0.1, gloss: 0.04, shadow: 0.7 },
  { dir: [-0.62, -0.34, 0.62], color: [0.68, 0.82, 0.76], wrap: 0.08, gloss: 0.03, shadow: 0.8 },
  { at: [50, 130, -14], color: [7, 5.8, 3.1], reach: 135, wrap: 0.06, tight: 1.2, rim: 6.5, shadow: 0, gloss: 0.03, halo: 0.03 },
  { at: [250, 130, -14], color: [6, 4.9, 2.6], reach: 125, wrap: 0.06, tight: 1.2, rim: 6.5, shadow: 0, gloss: 0.03, halo: 0.03 },
];
const AMBIENT: Vec = [0.13, 0.23, 0.2];

function draw() {
  const r = rng(404);
  const zones = calm(P, '#010806', 0.86, false, 'vm');
  const corner = calm(`${P}-r`, '#010806', 0.86, false, 'c');
  const dust = film(`${P}-grao`, 14, 0.1);
  const mottle = fbm(44, 3);

  // ---- as massas: a cabeça na frente, o pescoço e o peito atrás
  const skull = [
    mass([150, 217, 8], [27, 24, 30]),
    limb([[150, 220, 30, 12], [150, 242, 43, 9.6], [150, 266, 51, 8.4], [150, 288, 56, 9.6]]),
    mass([150, 310, 36], [10, 7.6, 13]),
    ...both([
      mass([128, 227, 20], [11, 8.6, 12], 18),
      mass([127, 247, 4], [11.6, 20, 24], 8),
      limb([[134, 250, 18, 10.4], [139.6, 270, 32, 8.6], [142.4, 288, 43, 7.8]]),
      mass([142.6, 300, 45], [8.6, 8.4, 13], -8),
      limb([[132, 208, 6, 8], [120, 211.6, -4, 7]]),
    ]),
  ];
  const trunk = [
    mass([150, 288, -32], [24, 56, 30]),
    mass([150, 340, -26], [33, 50, 36]),
    mass([150, 420, -14], [64, 62, 42]),
    limb([[150, 310, -8, 14], [150, 352, 4, 18], [150, 410, 12, 26]]),
    ...both([mass([106, 420, -30], [44, 56, 40], 34), limb([[130, 286, -16, 9], [125, 326, -6, 13], [110, 372, 0, 20], [84, 426, 2, 30]])]),
  ];
  const twice = (line: Pt[], width: number, depth: number) => [line, flip(line)].map((l) => ({ line: l, width, depth }));
  const head = bulk(skull, {
    join: 7,
    fold: 6,
    creases: [
      // A órbita por baixo da arcada; o sulco que solta o osso do nariz; o lacrimal; o meio da testa.
      ...twice([[114, 238], [122, 245], [133, 247]], 3, 6),
      ...twice([[140, 238], [140.4, 254], [142, 274]], 2, 4),
      ...twice([[133, 243], [136, 250], [138, 257]], 1.4, 5),
      { line: [[150, 206], [150, 220], [150, 232]], width: 3, depth: 4 },
    ],
  });
  // O peito tem planos: a coluna do pescoço desce entre os dois ombros, com o sulco no meio.
  const torso = bulk(trunk, {
    join: 12,
    creases: [{ line: [[150, 346], [150, 384], [150, 428]], width: 5, depth: 9 }, ...twice([[124, 318], [115, 350], [118, 386], [128, 424]], 5.4, 12)],
  });
  const all = bulk([...skull, ...trunk], { join: 6 });
  // No rosto a contraluz é só um fio: mais larga, ela entra pela emenda da arcada com o nariz.
  const headLight = lighting(head, LAMPS.map((l) => (l.rim ? { ...l, rim: 3.4 } : l)), AMBIENT, all);
  const bodyLight = lighting(torso, LAMPS, AMBIENT, all);

  // ---- as cores do pelo
  const white = linearOf('#f6f8f2');
  const cream = linearOf('#fbf1da');
  const shade = linearOf('#b4c8be');
  const soot = linearOf('#33403c');
  const headTint = (x: number, y: number): Vec => {
    const d = Math.abs(x - 150);
    let c = blend(white, cream, bump(d, y, 0, 210, 22, 16) * 0.7);
    c = blend(c, shade, mottle(x / 13, y / 13) * 0.5 + bump(d, y, 30, 258, 8, 16) * 0.4);
    // O contorno escuro do olho, o lacrimal e a faixa em volta do nariz.
    return blend(c, soot, Math.max(bump(d, y, 150 - EYE[0], EYE[1], 8.8, 6.2) * 0.55, bump(d, y, 14.8, 250, 1.8, 6.4) * 0.66, bump(d, y, 0, 297, 15, 9.4) * 0.94));
  };
  // A cabeça e a queixada fazem sombra no pescoço: é o que as solta dele. Embaixo o peito some no escuro.
  const bodyTint = (x: number, y: number): Vec => {
    const c = blend(blend(white, shade, mottle(x / 22, y / 26) * 0.6), linearOf('#567466'), (y - 362) / 90);
    const fall = 1.64 - 1.62 * clamp((y - 296 + Math.abs(x - 150) * 0.12) / 120) ** 0.8;
    const dark = 0.13 + 0.87 * clamp(Math.min(head.edge(x, y), head.edge(x, y - 14) + 4) / 19) ** 0.9;
    // Na beira do pescoço a sombra da cabeça não chega: ali é a luz de trás.
    const back = clamp(1 + torso.edge(x, y) / 9);
    // O canto do naipe pede o peito mais escuro à direita.
    const k = (dark + (1 - dark) * 0.7 * back) * Math.max(fall, 0.9 * back) * (1 - 0.74 * clamp((x - 160) / 42) * clamp((y - 316) / 44));
    return [c[0] * k, c[1] * (k * 0.96 + 0.04), c[2] * (k * 0.97 + 0.03)];
  };

  // ---- o pelo
  const coat = { haze: `${P}-subpelo`, vary: 0.3 };
  const headComb = comb(
    [
      [[150, 290], [150, 262], [150, 236], [150, 214], [150, 196]],
      [[145, 290], [143, 262], [141, 236], [138, 214], [134, 198]],
      [[139, 294], [135, 274], [128, 256], [119, 238], [113, 218]],
      [[142, 288], [138, 268], [133, 250], [130, 246]],
      [[138, 238], [131, 228], [122, 219], [112, 212]],
      [[134, 302], [131, 286], [124, 268], [117, 252], [112, 236]],
      [[143, 306], [140, 312], [137, 320]],
      [[150, 308], [150, 314], [150, 322]],
    ],
    true,
  );
  const headFur = sleek({
    haze: `${P}-subpelo`,
    seed: 41,
    box: [100, 190, 200, 320],
    where: (x, y) => {
      const d = Math.abs(x - 150);
      return head.edge(x, y) < -0.4 && Math.hypot((d - (150 - EYE[0])) / 7, (y - EYE[1]) / 5) > 1 && !(d < 9.4 && y > 293 && y < 306);
    },
    comb: headComb,
    body: head,
    light: headLight,
    tint: headTint,
    length: (x, y) => 3.4 + 2 * clamp((Math.abs(x - 150) - 14) / 18) + 2.4 * clamp((212 - y) / 14),
    gap: 0.95,
    width: 0.38,
    lift: 0.08,
  });
  const bodyComb = comb([[[150, 296], [150, 350], [150, 430]], [[136, 290], [127, 344], [118, 430]], [[126, 272], [108, 330], [82, 380], [64, 430]], [[122, 262], [98, 322], [62, 376], [40, 430]]], true);
  const bodyFur = fur({
    ...coat,
    seed: 42,
    box: [30, 250, 270, 424],
    where: (x, y) => torso.edge(x, y) < -0.5 && !(head.edge(x, y) < -8),
    comb: bodyComb,
    body: torso,
    light: bodyLight,
    tint: bodyTint,
    length: (x, y) => (12 + 9 * clamp((y - 280) / 50)) * (1 + 1.1 * mottle(x / 9 + 40, y / 11)),
    gap: (_x, y) => 2.7 + 1 * clamp((y - 290) / 60),
    slim: 1 / 11,
    deep: 0.56,
    strands: 6,
    wild: 0.42,
    lift: 0.46,
    vary: 0.34,
  });

  const crown = sleek({
    seed: 45,
    loose: true,
    box: [118, 192, 182, 220],
    where: (x, y) => head.edge(x, y) < -1 && y < 202 + 17 * bump(Math.abs(x - 150), 0, 11.4, 0, 9, 1) && !(Math.abs(Math.abs(x - 150) - 14) < 9 && y < 206.4),
    comb: headComb,
    body: head,
    light: headLight,
    tint: () => cream,
    length: (_x, y) => 5.4 + 3.6 * clamp((206 - y) / 10),
    gap: 0.9,
    width: 0.42,
    wild: 0.26,
    lift: 0.2,
    vary: 0.24,
  });

  // Fios soltos por cima dos tufos: tiram o ar de pena da gola.
  const bodyHair = sleek({
    seed: 46,
    loose: true,
    box: [40, 262, 260, 424],
    where: (x, y) => torso.edge(x, y) < -2 && head.edge(x, y) > 1,
    comb: bodyComb,
    body: torso,
    light: bodyLight,
    tint: (x, y) => bodyTint(x, y).map((v) => v * 1.12) as unknown as Vec,
    length: (_x, y) => 9 + 7 * clamp((y - 280) / 50),
    gap: 1.9,
    width: 0.36,
    wild: 0.16,
    vary: 0.22,
  });

  // ---- as orelhas: a concha virada para a frente, com a raiz no crânio
  const poly = (d: string): Pt[] => {
    const n = (move(d, EAR).match(/-?\d*\.?\d+/g) ?? []).map(Number);
    const p: Pt[] = [];
    for (let i = 0; i + 1 < n.length; i += 2) p.push([n[i]!, n[i + 1]!]);
    // Os nós e as alças, amostrados na própria curva.
    const out: Pt[] = [];
    for (let i = 0; i + 3 < p.length; i += 3) {
      for (let k = 0; k < 10; k++) {
        const t = k / 10;
        const c = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
        out.push([0, 1].map((q) => c.reduce((s, w, j) => s + w * p[i + j]![q]!, 0)) as unknown as Pt);
      }
    }
    return out;
  };
  const [shell, concha] = [poly(SHELL), poly(CONCHA)];
  const e = (x: number, y: number): Pt => at(EAR, [x, y]);
  const near = (x: number, y: number): Pt => (x > 150 ? [300 - x, y] : [x, y]);
  const earMass = bulk(both([limb([[...e(-2, 0), 0, 8], [...e(12, -1), 2, 12], [...e(26, -1), 2, 14], [...e(42, 0), 0, 10], [...e(57, 2), -4, 2]])]), {
    join: 1,
    creases: twice([e(6, -1), e(24, -1), e(40, 0), e(55, 1)], 5, 16),
  });
  const earLight = lighting(earMass, LAMPS, AMBIENT, earMass);
  const earFur = sleek({
    haze: `${P}-subpelo`,
    seed: 43,
    box: [56, 186, 244, 232],
    where: (x, y) => within(shell, ...near(x, y)) && !within(concha, ...near(x, y)),
    comb: comb([[e(-4, -5), e(12, -12), e(28, -14.6), e(44, -11), e(62, 3)], [e(-4, 5), e(12, 10), e(26, 11.6), e(42, 8), e(62, 2)]], true),
    body: earMass,
    light: earLight,
    tint: () => white,
    length: () => 5,
    gap: 0.95,
    width: 0.38,
    lift: 0.2,
  });
  const earHair = sleek({
    seed: 44,
    loose: true,
    box: [60, 190, 240, 230],
    where: (x, y) => within(concha, ...near(x, y)) && Math.hypot(near(x, y)[0] - e(8, 0)[0], y - e(8, 0)[1]) < 19,
    comb: comb([[e(4, -3), e(16, -6), e(32, -7), e(50, -3)], [e(4, 0), e(18, 0), e(36, -1), e(54, 0)], [e(4, 3), e(18, 6), e(34, 6), e(52, 3)]], true),
    body: earMass,
    // Os pelos de dentro apanham o sol que atravessa a concha, e não a sombra do vinco.
    light: () => ({ diffuse: [0.62, 0.66, 0.56], gloss: [0, 0, 0], halo: [0, 0, 0], from: [0, -1] }),
    tint: () => white,
    length: () => 15,
    gap: 2.3,
    width: 0.4,
    wild: 0.1,
    lift: 0,
    vary: 0.24,
  });

  // ---- a galhada: a haste que afina, as pontas, a coroa da base
  const beamW = ramp([[0, 5.6], [0.12, 4.4], [0.5, 3.2], [0.85, 1.8], [1, 0.3]]);
  const tineW = ramp([[0, 3], [0.5, 2], [1, 0.25]]);
  const thick = (k: number): string => {
    const d = ribbon(spine(BEAM, 50), (u) => beamW(u) * k) + TINES.map((t) => ribbon(spine(t, 22), (u) => tineW(u) * k)).join('');
    return d + mirror(d);
  };
  const horn = thick(1);
  let grooves = '';
  let sheen = '';
  for (const [path, w, n] of [[BEAM, beamW, 60], ...TINES.map((t) => [t, tineW, 24] as const)] as const) {
    const ks = spine(path, n);
    for (const [q, s] of [[-0.55, 0], [-0.1, 2], [0.4, 4]] as const) {
      const line = ks.slice(0, -2).map((k) => off(k, w(k.u) * (q + 0.14 * Math.sin(k.u * n * 0.5 + s))));
      const d = line.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
      if (q === -0.1) sheen += d;
      else grooves += d;
    }
  }
  let burr = '';
  for (let i = 0; i < 13; i++) {
    const a = ((i / 12) * 200 - 10) * (Math.PI / 180);
    burr += round(...at(place(135.6, 200, 24), [Math.cos(a) * 5.8, Math.sin(a) * 1.8]), between(r, 0.8, 1.2), between(r, 0.9, 1.5));
  }
  const tips: Pt[] = [...TINES.map((t) => t.at(-1)!), BEAM.at(-1)!];
  const allTips = [...tips, ...flip(tips)];
  // As folhas pendem das hastes, cada uma com a nervura.
  let blades = '';
  let ribs = '';
  const sprig = (x: number, y: number, deg: number, s: number): void => {
    const m = place(x, y, deg, s);
    blades += move('M0 0C3 -3.4 8 -4 13 0C8 3.6 3 3.2 0 0Z', m);
    ribs += move('M0 0C4 -0.4 8 -0.4 12 0', m);
  };
  for (const [x, y] of [[104, 169], [83, 160.4], [60, 154], [38, 152], [114.6, 152], [89.4, 145], [63, 141]] as Pt[]) {
    for (const s of [0, 1]) {
      const deg = between(r, 58, 112);
      const size = between(r, 0.8, 1.16);
      sprig(s ? 300 - x : x, y + 1, deg, size);
      if (r() < 0.5) sprig(s ? 300 - x : x, y + 1, deg + between(r, 34, 60) * (r() < 0.5 ? 1 : -1), size * 0.72);
    }
  }

  // ---- os olhos e o nariz
  const eyeAt = (s: number): Matrix => place(s > 0 ? EYE[0] : 300 - EYE[0], EYE[1], 13 * s, 1, s < 0);
  const eye = (s: number): string => {
    const m = eyeAt(s);
    return (
      el(move('M-7.7 -0.6C-6.4 -5.1 -2.4 -6.6 1.1 -6C4.9 -5.1 7 -1.7 10 3C7.2 3.1 4.6 5.3 0.4 5.5C-3.8 5.5 -6.6 3 -7.7 -0.6Z', m), `fill="#141c1a" filter="url(#${P}-palpebra)"`) +
      el(move('M-7 -0.4C-5.6 -4.6 -2 -6 1 -5.4C4.6 -4.6 6.2 -1.6 7.8 1.8C5.6 4 3.4 5 0.4 5C-3.4 5 -6 3 -7 -0.4Z', m), `fill="url(#${P}-iris)"`) +
      el(move('M-5 -0.4C-3.8 -3.4 3.4 -3.6 5 0.2C3.4 3 -3.8 2.8 -5 -0.4Z', m), 'fill="#020403"') +
      // A pálpebra de cima faz sombra no globo; a mata acende a parte de baixo.
      el(move('M-7 -0.4C-5.6 -4.8 -2 -6.2 1 -5.6C4.6 -4.8 6.4 -1.6 7.8 1.8C5 -1.8 2.6 -3.4 -0.4 -3.6C-3.4 -3.6 -5.6 -2.4 -7 -0.4Z', m), 'fill="#010302" fill-opacity=".7"') +
      el(move('M-4 2.9C-1.6 4.4 2.4 4.4 5.2 2.6C3 3.4 -1.4 3.6 -4 2.9Z', m), 'fill="#9ad0a4" fill-opacity=".4"') +
      el(move('M-3.6 -2.2C-3 -3.8 -1 -4.4 0.2 -3.8C0 -2.4 -1.8 -1.2 -3.6 -2.2Z', m), 'fill="#f8fff0"') +
      el(round(...at(m, [3.4, 1.4]), 0.8, 0.6), 'fill="#dff8d8" fill-opacity=".8"')
    );
  };
  const half = (d: string): string => move(d, place(150, 299.4, 0, 0.86));
  const both2 = (d: string): string => half(d) + mirror(half(d));
  const nose =
    el(half('M0 -8.4C4.4 -9.4 9.4 -8.8 12.4 -5.6C14.6 -3 14.2 0.8 11.8 3.2C9.6 5 6.8 5.2 4.6 6.6C3 7.8 1.4 9 0 9C-1.4 9 -3 7.8 -4.6 6.6C-6.8 5.2 -9.6 5 -11.8 3.2C-14.2 0.8 -14.6 -3 -12.4 -5.6C-9.4 -8.8 -4.4 -9.4 0 -8.4Z'), `fill="#1f2926" filter="url(#${P}-nariz)"`) +
    el(both2('M4.4 -0.6C5.2 -3.6 9.4 -5 12 -3.2C13.6 -1.4 12.6 1.8 10 2.8C10.6 1 9.6 0 8 0.4C6.2 0.9 4.2 1.2 4.4 -0.6Z'), 'fill="#010202"') +
    el(half('M-8.6 -7C-6 -8.4 -2.4 -8.3 0.6 -7.7C-2 -6.6 -6 -5.6 -8.6 -7Z'), `fill="#dff4ea" fill-opacity=".5" filter="url(#${P}-b05)"`) +
    el(half('M0 1.6V10.4'), 'fill="none" stroke="#050908" stroke-width=".8"') +
    // Os beiços caem dos dois lados do sulco e somem na bochecha: boca de cervo não sorri.
    el(both2('M0 10C-3 11.6 -6.6 12 -10.4 12.8C-12 13.4 -13 14.4 -13.4 15.6C-10 14.8 -4.6 14.4 0 12.4Z'), `fill="#0a1311" fill-opacity=".5" filter="url(#${P}-b05)"`) +
    el(both2('M0 10.2C-2.4 11.6 -5.4 12.2 -8.6 12.6'), 'fill="none" stroke="#0a1210" stroke-opacity=".8" stroke-width=".6" stroke-linecap="round"');

  // ---- a floresta
  const sun = rng(4046);
  let rays = '';
  for (let i = 0; i < 13; i++) {
    const a = ((-14 + i * 17.2 + between(sun, -4, 4)) * Math.PI) / 180;
    const w = between(sun, 0.022, 0.056);
    const k = between(sun, 0.62, 1);
    rays += `<path d="M${LIGHT[0]} ${LIGHT[1]}L${f(LIGHT[0] + Math.cos(a - w) * 330)} ${f(LIGHT[1] + Math.sin(a - w) * 330)}L${f(LIGHT[0] + Math.cos(a + w) * 330)} ${f(LIGHT[1] + Math.sin(a + w) * 330)}Z" fill-opacity="${f(k)}"/>`;
  }
  const pole = (x: number, w: number, lean: number): string => {
    const side = (s: number): Pt[] => Array.from({ length: 12 }, (_, i): Pt => [x + lean * (i / 11) + s * w * (1 - 0.35 * (i / 11)) + mottle(x + s * 3, i * 0.7) * w * 0.5, 430 - i * 40]);
    return smooth([...side(-1), ...side(1).reverse()], true);
  };
  const far = [[60, 6, -5], [240, 6.5, 5], [98, 4, -3], [205, 3.6, 3], [78, 3, 4], [222, 3, -3]].map(([x, w, l]) => pole(x!, w!, l!)).join('');
  const mid = [[50, 5, -4], [254, 5.6, 4]].map(([x, w, l]) => pole(x!, w!, l!)).join('');
  const nearL = pole(20, 13, -5);
  const nearR = pole(281, 13.4, 4);
  let bokeh = '';
  for (let i = 0; i < 26; i++) {
    const [x, y] = [between(r, 0, 300), between(r, 130, 380)];
    if (!inCalmZone(x, y)) bokeh += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 3, 9))}" fill="${r() < 0.5 ? '#c8f07a' : '#6ad890'}" fill-opacity="${f(between(r, 0.05, 0.16))}"/>`;
  }

  // ---- as samambaias: a haste curva, as folhas de través e o recorte miúdo de cada uma
  const frond = (base: Pt, tip: Pt, bend: number, seed: number): { lit: string; dim: string; stem: string } => {
    const q = rng(seed);
    const [dx, dy] = [tip[0] - base[0], tip[1] - base[1]];
    const L = Math.hypot(dx, dy);
    const midPt = (t: number, k: number): Pt => [base[0] + dx * t - (dy / L) * k, base[1] + dy * t + (dx / L) * k];
    const N = Math.round(L / 4.4);
    const ks = spine([base, midPt(0.35, bend * 0.8), midPt(0.7, bend), tip], N + 1);
    let [lit, dim] = ['', ''];
    for (let i = 3; i < N; i++) {
      const k = ks[i]!;
      const len = L * 0.29 * Math.sin(Math.PI * (0.16 + 0.84 * k.u)) ** 0.8 * between(q, 0.84, 1.1) + 1.2;
      for (const s of [-1, 1]) {
        const a = Math.atan2(k.t[1], k.t[0]) + s * (1.2 - 0.45 * k.u + between(q, -0.07, 0.07));
        const n = Math.max(4, Math.round(len / 1.9));
        const w = Math.min(2.5, 0.6 + len * 0.13);
        const droop = s * len * 0.1;
        const rib = (t: number): number => droop * t * t;
        // A folha: `n` recortes miúdos de cada lado da nervura, que se curva para a ponta.
        const side = (sg: number): string => {
          const pts: Pt[] = [[0, 0]];
          for (let j = 0; j < n; j++) {
            const h = w * Math.sin(Math.PI * (0.2 + 0.8 * (j / n))) ** 0.7;
            pts.push([(len * (j + 0.7)) / n, rib((j + 0.7) / n) + sg * h], [(len * (j + 1)) / n, rib((j + 1) / n) + sg * h * 0.74]);
          }
          pts.push([len + 0.6, rib(1)]);
          for (const t of [0.66, 0.33]) pts.push([len * t, rib(t)]);
          const m: Matrix = place(k.p[0], k.p[1], (a * 180) / Math.PI);
          return pts.map((p, j) => `${j ? 'L' : 'M'}${at(m, p).map(f).join(' ')}`).join('') + 'Z';
        };
        // A metade que olha para o sol é a clara.
        const up = Math.cos(a) * (LIGHT[1] - k.p[1]) - Math.sin(a) * (LIGHT[0] - k.p[0]) > 0 ? 1 : -1;
        lit += side(up);
        dim += side(-up);
      }
    }
    return { lit, dim, stem: ribbon(ks, (u) => 0.7 * (1 - u) + 0.2) };
  };
  const fern = (a: Pt, b: Pt, bend: number, seed: number, base: string, sun: string): string => {
    const fr = frond(a, b, bend, seed);
    return el(fr.dim, `fill="${mix(base, '#000000', 0.45)}"`) + el(fr.lit, `fill="${base}"`) + el(fr.stem, `fill="${sun}"`);
  };
  const FERNS: readonly (readonly [Pt, Pt, number, string, string])[] = [
    [[0, 440], [22, 312], -10, '#0b2416', '#2c5a34'],
    [[300, 440], [280, 316], 10, '#081b11', '#1c3c24'],
    [[8, 444], [66, 336], -18, '#123a22', '#4c8a48'],
    [[292, 444], [238, 346], 18, '#0a2115', '#1f4428'],
    [[-6, 428], [92, 382], -24, '#1a5030', '#74b05a'],
    [[306, 430], [208, 388], 24, '#0c2718', '#24502e'],
    [[14, 446], [120, 414], -16, '#236238', '#8cc464'],
    [[286, 446], [180, 414], 16, '#0e2c1b', '#2a5a34'],
  ];
  const ferns = FERNS.map(([a, b, k, c, l], i) => fern(a, b, k, 700 + i, c, l)).join('');
  // O sub-bosque ao longe, já comido pela névoa.
  const shrubs =
    `<g filter="url(#${P}-longe)" opacity=".9">` +
    ([[[44, 430], [70, 330], -14], [[70, 432], [104, 344], -12], [[36, 430], [34, 338], 6], [[256, 430], [232, 332], 14], [[232, 432], [200, 348], 12], [[262, 430], [266, 340], -6]] as [Pt, Pt, number][])
      .map(([a, b, k], i) => fern(a, b, k, 760 + i, '#0c3a26', '#0c3a26'))
      .join('') +
    '</g>';

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${zones.defs}${corner.defs}${dust.defs}
${linear(`${P}-ceu`, [0, 0], [0, 420], [[0, '#010806'], [0.4, '#03241a'], [0.72, '#04281a'], [1, '#010a06']])}
${radial(`${P}-luz`, LIGHT, 230, [[0, '#fff8d8'], [0.09, '#eef4a8', 0.96], [0.2, '#a4dc88', 0.72], [0.36, '#3c9a68', 0.42], [0.62, '#0a5a36', 0.18], [1, '#0a5a36', 0]])}
${radial(`${P}-raio`, LIGHT, 300, [[0, '#f6ffcc', 0.95], [0.34, '#e6fbb8', 0.62], [0.56, '#c8f2a8', 0.26], [0.78, '#a8e89a', 0]])}
${radial(`${P}-iris`, [EYE[0], EYE[1] + 1], 8, [[0, '#4a3420'], [0.5, '#23170d'], [1, '#080705']]).replace('gradientUnits="userSpaceOnUse"', 'gradientUnits="objectBoundingBox"').replace(/cx="[^"]*" cy="[^"]*" r="[^"]*"/, 'cx=".5" cy=".7" r=".6"')}
${linear(`${P}-orelha`, e(0, 0), e(56, 0), [[0, '#1a1210'], [0.3, '#4a302c'], [0.65, '#94645a'], [1, '#e8b890']])}
${linear(`${P}-orelha-r`, flip([e(0, 0)])[0]!, flip([e(56, 0)])[0]!, [[0, '#1a1210'], [0.3, '#4a302c'], [0.65, '#94645a'], [1, '#e8b890']])}
${linear(`${P}-haste`, [0, 130], [0, 208], [[0, '#fff4c4'], [0.6, '#ffe48a'], [1, '#ffcf66']])}
${linear(`${P}-folhagem`, [0, 134], [0, 180], [[0, '#d8f486'], [1, '#6cc25a']])}
${relief(`${P}-galho`, { soft: 1.5, height: 4, from: 262, elevation: 58, light: '#fffbe8', diffuse: 0.78, ambient: 0.5, spec: 0.2, shine: 10, specColor: '#fffbe8' })}
${relief(`${P}-ramo`, { soft: 0.7, height: 2.4, from: 240, elevation: 46, light: '#f8ffd8', diffuse: 1.15, ambient: 0.4, spec: 0.2, shine: 14, specColor: '#ffffff' })}
${relief(`${P}-palpebra`, { soft: 0.8, height: 3, from: 235, elevation: 40, light: '#d8f0e0', diffuse: 1.4, ambient: 0.4, spec: 0.5, shine: 18, specColor: '#cfe8d8' })}
${relief(`${P}-nariz`, { soft: 3.4, height: 13, from: 225, elevation: 38, light: '#dcf4e8', diffuse: 1.5, ambient: 0.24, spec: 0.6, shine: 18, specColor: '#dff4e8', grain: { freq: '1.1 1.1', amount: 0.1, seed: 8 } })}
${linear(`${P}-lenho`, [6, 0], [34, 0], [[0, '#050d08'], [0.5, '#122116'], [0.84, '#38502e'], [1, '#86a058']])}
${linear(`${P}-lenho-r`, [295, 0], [267, 0], [[0, '#040b07'], [0.5, '#0e1b12'], [0.84, '#2c4226'], [1, '#6e8a4a']])}
${grain(`${P}-casca-e`, 0, 6, { freq: '.16 .022', bump: 3.4, octaves: 5 })}
${grain(`${P}-casca-d`, 180, 9, { freq: '.16 .022', bump: 3.4, octaves: 5 })}
<filter id="${P}-subpelo" filterUnits="userSpaceOnUse" x="-20" y="150" width="340" height="290" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".8"/></filter>
<filter id="${P}-raios" filterUnits="userSpaceOnUse" x="-40" y="100" width="380" height="330" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="2.4" result="r"/><feTurbulence type="fractalNoise" baseFrequency=".016 .03" numOctaves="4" seed="23"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 3 0 0 -.72" result="n"/><feComposite in="r" in2="n" operator="arithmetic" k1="1" k2="0" k3="0" k4="0"/></filter>
<filter id="${P}-longe" filterUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="470" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.2"/></filter>
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".011 .036" numOctaves="4" seed="44"/><feColorMatrix type="matrix" values="0 0 0 0 .62  0 0 0 0 .95  0 0 0 0 .7  0 2.4 0 0 -1"/></filter>
<filter id="${P}-copa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".15 .19" numOctaves="3" seed="12"/><feColorMatrix type="matrix" values="0 0 0 0 .16  0 0 0 0 .5  0 0 0 0 .3  0 6 0 0 -3.5"/><feGaussianBlur stdDeviation=".9"/></filter>
${linear(`${P}-copa-g`, [0, 0], [0, 190], [[0, '#fff', 0.42], [0.4, '#fff', 0.26], [1, '#fff', 0]])}<mask id="${P}-copa-m" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="190"><rect width="300" height="190" fill="url(#${P}-copa-g)"/></mask>
<linearGradient id="${P}-nevoa-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${P}-nevoa-m" maskUnits="userSpaceOnUse" x="0" y="140" width="300" height="230"><rect y="140" width="300" height="230" fill="url(#${P}-nevoa-g)"/></mask>`;

  const CANOPY = `<g mask="url(#${P}-copa-m)"><rect width="300" height="190" filter="url(#${P}-copa)"/></g>`;
  const MIST = `<rect y="140" width="300" height="230" filter="url(#${P}-nevoa)" mask="url(#${P}-nevoa-m)"`;
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-luz)"/>` +
    el(far, `fill="#0a3424" fill-opacity=".86" filter="url(#${P}-longe)"`) +
    CANOPY + `${MIST} opacity=".3"/>` +
    shrubs +
    `<g fill="url(#${P}-raio)" filter="url(#${P}-raios)">${rays}</g>`;
  const meio =
    el(mid, `fill="#04180f" filter="url(#${P}-b05)"`) +
    `<g filter="url(#${P}-b3)">${bokeh}</g>${MIST} opacity=".16"/>` +
    el(nearL, `fill="url(#${P}-lenho)" filter="url(#${P}-casca-e)"`) + el(nearR, `fill="url(#${P}-lenho-r)" filter="url(#${P}-casca-d)"`) + zones.body +
    `<g mask="url(#${P}-calmo)"><g fill="#e8ff9a" filter="url(#${P}-b05)">${motes(4041, 36, 150, 250, 140, 120, 0.4, 1.3)}</g><g fill="#fffbe8">${motes(4042, 40, 150, 180, 120, 50, 0.3, 0.9)}</g></g>`;
  const fundo = group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio);

  // ---- o cervo, de trás para a frente
  const sombra = `<g filter="url(#${P}-b6)"><ellipse cx="150" cy="252" rx="40" ry="44" fill="#01140c" fill-opacity=".5"/></g>`;
  const ears = el(move(SHELL, EAR) + mirror(move(SHELL, EAR)), 'fill="#5c6f66"') + el(move(CONCHA, EAR), `fill="url(#${P}-orelha)"`) + el(mirror(move(CONCHA, EAR)), `fill="url(#${P}-orelha-r)"`);
  const corpo = bodyFur + bodyHair + ears + earFur + earHair;
  const detalhe = headFur + eye(1) + eye(-1) + nose;
  const glow = `<path d="${horn}" fill="#f0ffb0" fill-opacity=".55" filter="url(#${P}-b6)"/><path d="${horn}" fill="#ffe48a" fill-opacity=".6" filter="url(#${P}-b2)"/>`;
  const luz =
    glow +
    `<g filter="url(#${P}-galho)">${el(horn, `fill="url(#${P}-haste)"`)}${el(burr + mirror(burr), 'fill="#ffe9a4"')}</g>` +
    el(grooves + mirror(grooves), 'fill="none" stroke="#d8922e" stroke-opacity=".55" stroke-width=".4"') +
    el(thick(0.52), `fill="#fffbe4" filter="url(#${P}-b05)"`) +
    el(sheen + mirror(sheen), 'fill="none" stroke="#ffffff" stroke-width=".8" stroke-linecap="round"') +
    crown +
    el(blades, `fill="url(#${P}-folhagem)" filter="url(#${P}-ramo)"`) + el(ribs, 'fill="none" stroke="#2c6a2c" stroke-opacity=".7" stroke-width=".35"') +
    `<g fill="#fff6c8" filter="url(#${P}-b2)">${allTips.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="3.4"/>`).join('')}</g>` +
    `<g fill="#fffbe8">${allTips.map(([x, y]) => `<path d="${star8(x, y, 4.6, 0.9)}"/>`).join('')}</g>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  const primeiroPlano = ferns + corner.body;
  const FIREFLIES: readonly (readonly [number, number, number])[] = [[62, 262, 1.5], [88, 306, 1.1], [44, 318, 1.7], [226, 252, 1.3], [248, 288, 1], [212, 300, 1.2], [74, 214, 1], [238, 212, 1.1], [72, 338, 1.4], [58, 372, 1.2]];
  const efeitos =
    `<g fill="#d8ff7a" fill-opacity=".5" filter="url(#${P}-b2)">${FIREFLIES.map(([x, y, s]) => `<circle cx="${x}" cy="${y}" r="${f(s * 2.6)}"/>`).join('')}</g>` +
    `<g fill="#fbffd8" filter="url(#${P}-b05)">${FIREFLIES.map(([x, y, s]) => `<circle cx="${x}" cy="${y}" r="${s}"/>`).join('')}</g>${dust.body}`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const cervo: CardSpec = {
  deck: 'celestial',
  file: '04-cervo-branco',
  key: '04',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'O cervo branco de frente, cabeça e peito, com a galhada de luz aberta como asas, diante do sol que atravessa a névoa da floresta.',
  draw,
};
