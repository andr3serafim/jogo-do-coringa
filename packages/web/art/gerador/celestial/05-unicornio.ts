/**
 * Celestial 5, o Unicórnio (faixa 2: recorte perolado). Retrato de perfil, cabeça e pescoço, virado para a direita e de focinho baixo, sob
 * as cortinas de uma aurora boreal. O chifre em espiral é a luz da carta: acende a testa e solta faíscas; a aurora, da direita, dá a face do osso
 * do nariz. A crina e o topete voam para trás em fitas de pérola, magenta e menta, as mesmas cores da aurora. A cabeça e o pescoço são dois
 * relevos (`pelo.ts`), e a sombra de uma cai no outro. Sem asas e de perfil parado: não se confunde com o Pégaso em salto.
 * Família de cor: magenta e menta sobre a noite violeta.
 */
import { between, blurs, f, group, inCalmZone, motes, rng, star8, type CardSpec, type Pt } from '../lib.ts';
import { at, calm, el, film, linear, mix, move, place, radial, ramp, relief, ribbon, spine, type Matrix } from '../egito/comum.ts';
import { bulk, comb, contour, hexOf, hug, lighting, limb, linearOf, sleek, tress, type Lamp, type Lock, type Mass, type Part, type Vec } from '../pelo.ts';
import { fbm } from '../natureza.ts';

const P = 'c05';
const HORN_BASE: Pt = [163, 149];
const HORN_TIP: Pt = [190, 64];

/** A cabeça, no eixo dela: a origem no crânio, +x para o focinho, +y para a ganacha. */
const K = 2.55;
const HEAD: Matrix = place(153, 169, 54, K);
const h = (x: number, y: number): Pt => at(HEAD, [x, y]);
const hs = (pts: readonly Pt[]): Pt[] => pts.map((p) => at(HEAD, p));
const hm = (x: number, y: number, z: number, r: Vec, deg = 0): Mass => ({ at: [...h(x, y), z * K], r: [r[0] * K, r[1] * K, r[2] * K], deg: deg + 54 });
const hl = (pts: readonly (readonly [number, number, number, number])[]): Part => limb(pts.map(([x, y, z, r]) => [...h(x, y), z * K, r * K] as const));

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = clamp(k);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const spot = (x: number, y: number, [cx, cy]: Pt, rx: number, ry = rx): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

/** A crista do pescoço, da nuca à base. */
const CREST: Pt[] = [[134, 143], [116, 158], [102, 181], [92, 210], [84, 244], [77, 284], [71, 326], [67, 370], [64, 424]];

/** As luzes: o chifre em cima, a aurora da direita (menta) e do alto (magenta), o reflexo da crina na nuca e o fio de luz na beira. */
const LAMPS: Lamp[] = [
  { at: [196, 112, 56], color: [3.6, 2.7, 3.3], reach: 62, wrap: 0.12, gloss: 0.06, shadow: 0.6 },
  { dir: [0.82, -0.3, 0.42], color: [0.5, 0.92, 0.86], wrap: 0.08, gloss: 0.05, shadow: 0.7 },
  { dir: [0.1, -0.5, 0.86], color: [0.42, 0.34, 0.52], wrap: 0.1, gloss: 0.03, shadow: 0.5 },
  { dir: [-0.9, -0.1, 0.3], color: [0.34, 0.1, 0.36], wrap: 0.04, gloss: 0.02, shadow: 0.4 },
  { dir: [0.96, 0.16, -0.12], color: [1.1, 2.6, 2.2], wrap: 0, tight: 1.3, rim: 4, shadow: 0, gloss: 0.02, halo: 0 },
];
const AMBIENT: Vec = [0.115, 0.085, 0.23];

function draw() {
  const r = rng(505);
  const zones = calm(P, '#05021a', 0.92, false, 'vm');
  const corner = calm(`${P}-r`, '#05021a', 0.7, false, 'c');
  const dust = film(`${P}-grao`, 15, 0.1);
  const mottle = fbm(55, 3);

  // ---- a cabeça: o crânio, a ganacha, o osso do nariz, a crista da face, a narina, os dois beiços e o queixo
  const skull: Part[] = [
    [hm(1, 0, 4, [11, 10.6, 11])],
    [hm(10.6, 6.4, 7, [12, 10.6, 8.4])],
    [hm(3, 4.6, 5, [10.4, 10.2, 9.6])],
    hl([[6, -1, 6, 10], [18, -0.9, 6, 8.3], [30, -0.2, 6, 6.5], [38, 0.9, 6, 6], [44, 2.2, 5.4, 5.4]]),
    hl([[18, 7.4, 3, 5.4], [29, 7.2, 3, 3.8], [36, 8, 3, 3.3]]),
    [hm(40.6, 9, 3.4, [4.4, 2.9, 3.4], -6)],
    [hm(45.4, 3.6, 6, [3.8, 4.3, 4.6])],
    [hm(41, -0.6, 9.2, [4.8, 3.3, 3.4], 14)],
    [hm(9.4, -6.6, 10.8, [6, 2.3, 4], 8)],
    [hm(20, 2.6, 10, [11, 1.7, 3.8], 5)],
    hl([[12, -6.6, 6.6, 2.4], [24, -5.4, 6, 2], [35, -4, 5.6, 1.7]]),
    [hm(0.4, 4.6, 9, [4.6, 3.6, 4])],
  ];
  const line = (pts: readonly Pt[], width: number, depth: number) => ({ line: hs(pts), width: width * K, depth: depth * K });
  const head = bulk(skull, {
    join: 11,
    fold: 9,
    creases: [
      line([[-1.4, 10.6], [4, 17], [12, 17.2], [19, 11]], 1.5, 2.6),
      line([[5, -2.6], [10, -0.9], [15.4, -3]], 1.5, 3.4),
      line([[2.6, -6.6], [5.6, -7.8]], 1.7, 2.2),
      line([[25, 4.6], [32, 4.4], [38, 5.8]], 1.3, 1.5),
      line([[48.6, 6.4], [44, 7], [39.6, 6.6]], 0.55, 1.9),
      line([[36.6, 0.6], [38.6, 3], [43, 3.4]], 1, 1.2),
      line([[16, -4], [26, -2.6], [35, -1.4]], 1.4, 1.1),
      // As veias da face: crista fina, e não vinco.
      line([[31, 3], [26, 5.4], [21, 9]], 0.32, -0.5),
      line([[27, 4.8], [23, 5.4], [18.6, 5.2]], 0.28, -0.42),
      line([[34, 1.4], [30.4, 3]], 0.28, -0.4),
    ],
  });

  // ---- o pescoço: a crista, o músculo que desce de trás da ganacha, a goteira e a garganta
  const girth: [number, number, number][] = [[137, 164, 22], [127, 186, 29], [120, 212, 32.6], [117, 246, 34], [115.6, 286, 38], [115, 330, 44], [116, 380, 50], [118, 436, 56]];
  const thick = spine(girth.map(([x, y]): Pt => [x, y]), 26);
  const wide = ramp(girth.map(([, , w], i): [number, number] => [i / (girth.length - 1), w]));
  const neckParts: Part[] = [
    thick.map((k): Mass => ({ at: [k.p[0], k.p[1], -14], r: [wide(k.u), wide(k.u), 15 + wide(k.u) * 0.36] })),
    limb([[136, 214, 4, 10], [136, 250, 4, 14], [141, 300, 4, 21], [154, 352, 4, 33], [176, 430, 4, 54]]),
    limb([[122, 176, 0, 12], [106, 220, 0, 13], [98, 270, 0, 15], [94, 330, 0, 18], [92, 430, 0, 24]]),
  ];
  const cut = (pts: readonly Pt[], width: number, depth: number) => ({ line: pts, width, depth });
  const neck = bulk(neckParts, {
    join: 14,
    fold: 12,
    creases: [
      cut([[127, 226], [121, 262], [123, 306], [133, 356], [152, 430]], 8, 2),
      cut([[104, 196], [95, 226], [88, 262], [82, 306]], 5, 2),
      cut([[139, 238], [128, 246], [118, 258]], 3, 2.4),
    ],
  });
  const all = bulk([...skull, ...neckParts], { join: 8 });

  // ---- o pelo: branco de pérola, cinza-rosado no focinho, e o pescoço que some na noite
  const pearl = linearOf('#faf6ff');
  const lilac = linearOf('#c6b4e6');
  const rose = linearOf('#a4789e');
  const night = linearOf('#5a3a96');
  const headTint = (x: number, y: number): Vec => {
    let c = blend(pearl, lilac, 0.06 + mottle(x / 20, y / 20) * 0.42);
    c = blend(c, rose, Math.max(spot(x, y, h(45, 4), 15, 14) * 0.66, spot(x, y, h(41, 9), 13, 9) * 0.55));
    return blend(c, night, spot(x, y, h(10.4, -3.4), 13, 11) * 0.42);
  };
  const neckTint = (x: number, y: number): Vec => {
    const c = blend(blend(pearl, lilac, 0.2 + mottle(x / 24, y / 28) * 0.5), night, (y - 240) / 130);
    const k = 1 - 0.92 * clamp((y - 236) / 170) ** 0.85;
    return [c[0] * k, c[1] * k, c[2] * k];
  };
  const headComb = hug(comb([
    hs([[-9, -5], [2, -11], [14, -8.6], [28, -6], [48, 0]]),
    hs([[-8, 0], [6, -3], [18, -1], [30, 0], [48, 4]]),
    hs([[-6, 6], [4, 7], [16, 6], [28, 6], [42, 8]]),
    hs([[-6, 10], [2, 15], [10, 18.4], [20, 12], [36, 11]]),
  ]), head, 6);
  const neckComb = hug(comb([
    CREST.map(([x, y]): Pt => [x + 4, y]),
    [[128, 170], [112, 220], [104, 280], [98, 350], [94, 430]],
    [[136, 200], [128, 250], [124, 310], [124, 370], [126, 430]],
    [[146, 240], [148, 290], [154, 350], [166, 430]],
  ]), neck, 6);
  const EYE: Pt = h(10.4, -3.5);
  const coat = { haze: `${P}-subpelo`, width: 0.4, lift: 0.02, wild: 0.09, vary: 0.1, patchy: 0.05 };
  const headFur = sleek({ ...coat, seed: 51, box: [104, 128, 246, 300], where: (x, y) => head.edge(x, y) < -0.6, comb: headComb, body: head, light: lighting(head, LAMPS, AMBIENT, all), tint: headTint, length: (x, y) => 3.4 - 1.4 * spot(x, y, h(44, 4), 26), gap: 1.35 });
  const neckFur = sleek({ ...coat, seed: 52, box: [40, 140, 238, 424], where: (x, y) => neck.edge(x, y) < -0.6 && !(head.edge(x, y) < (y < 214 ? -17 : -5)), comb: neckComb, body: neck, light: lighting(neck, LAMPS, AMBIENT, all), tint: neckTint, length: () => 4.4, gap: 1.9 });

  // ---- as orelhas: a concha virada para a frente, com a raiz no crânio
  const SHELL = 'M-8 4C-10.6 -8 -8 -25 2.6 -42C9.6 -32 12 -15 8 3C4 7 -4 7.4 -8 4Z';
  const CONCHA = 'M-3.4 1C-5 -10 -2.6 -24 3 -35C7.4 -25 7.8 -12 5 0C2.6 3 -1.4 3 -3.4 1Z';
  const near = place(144, 146.6, 7, 1.02);
  const far = place(133, 153, -7, 1);
  const lobe = (m: Parameters<typeof at>[0], seed: number, tint: Vec) => {
    const b = bulk([limb(([[0, 3, 8.4], [-0.6, -8, 9.6], [0, -18, 8.8], [1, -27, 6.8], [2, -35, 4], [2.6, -42, 1.2]] as const).map(([x, y, w]): [number, number, number, number] => [...at(m, [x, y]), 6, w]))]);
    const grow = comb([[at(m, [-6, 4]), at(m, [-8, -12]), at(m, [-4, -28]), at(m, [2.4, -42])], [at(m, [6, 4]), at(m, [8.6, -12]), at(m, [6, -28]), at(m, [2.8, -42])]]);
    return sleek({ ...coat, seed, box: [104, 96, 172, 162], where: (x, y) => b.edge(x, y) < 1.6, comb: grow, body: b, light: lighting(b, LAMPS, AMBIENT, b), tint: () => tint, length: () => 2.8, gap: 1.05 });
  };
  let tuft = '';
  const q = rng(551);
  for (let i = 0; i < 15; i++) {
    const o = i / 14 - 0.5;
    const [a, b] = [at(near, [o * 8 - 0.4, 2 - Math.abs(o) * 3]), at(near, [o * 5 + 2.4, -15 - between(q, 0, 11) + Math.abs(o) * 8])];
    tuft += `<path d="${ribbon(spine([a, [(a[0] + b[0]) / 2 + o * 3, (a[1] + b[1]) / 2], b], 8), (u) => 0.62 * (1 - u) + 0.05)}" fill="${i % 3 ? '#efdcf6' : '#b48cc8'}" fill-opacity=".8"/>`;
  }
  const earFar = `<g clip-path="url(#${P}-orelha-l)">${el(move(SHELL, far), 'fill="#54449a"')}${lobe(far, 553, linearOf('#8f7cc8'))}</g>`;
  const earNear =
    `<g clip-path="url(#${P}-orelha-p)">${el(move(SHELL, near), 'fill="#cfc0ea"')}${lobe(near, 554, linearOf('#efe6fc'))}</g>` + el(move(CONCHA, near), `fill="url(#${P}-concha)" filter="url(#${P}-b05)"`) + tuft + el(move('M2.6 -42C9.6 -32 12 -15 8 3L7 3C10.6 -14 8.4 -30 2.6 -42Z', near), 'fill="#e8fff8" fill-opacity=".8"');

  // ---- o olho, a narina e a boca
  const E = place(EYE[0], EYE[1], 26, 0.84);
  const LID = 'M-10.4 2.4C-8.6 -4 -3.4 -7.4 2 -6.6C6.6 -5.8 9.6 -2 11.4 3.6C8 5 4.8 7 0.4 7C-4.6 7 -8.4 5.6 -10.4 2.4Z';
  const BALL = 'M-8 1.8C-6.6 -2.8 -2.8 -5.2 1.4 -4.6C5.2 -4 7.4 -1 8.8 2.8C6.2 4 3.8 5.2 0.4 5.2C-3.6 5.2 -6.4 4.2 -8 1.8Z';
  let lashes = '';
  for (let i = 0; i < 7; i++) {
    const t = 0.25 + (i / 6) * 0.75;
    const b: Pt = [-5 + t * 14, -5.2 - Math.sin(t * Math.PI * 0.8) * 1.6 + t * t * 6.4];
    lashes += el(ribbon(spine([at(E, b), at(E, [b[0] + 1.6 + t * 1.2, b[1] - 1.4 + t]), at(E, [b[0] + 3.4 + t * 1.8, b[1] - 1.8 + t * 2.2])], 8), (u) => 0.36 * (1 - u) + 0.05), 'fill="#1c1030"');
  }
  const eye =
    el(move(LID, E), `fill="#5e4684" filter="url(#${P}-palpebra)"`) + el(move(BALL, E), `fill="url(#${P}-iris)"`) +
    el(move('M-3.6 0.6C-2.4 -1.4 3 -1.4 4.4 0.8C3 2.8 -2.4 2.6 -3.6 0.6Z', E), 'fill="#050210"') +
    el(move('M-8 1.8C-6.6 -2.8 -2.8 -5.2 1.4 -4.6C5.2 -4 7.4 -1 8.8 2.8C6 -0.6 3.8 -2.2 0.8 -2.5C-3 -2.8 -6 -1 -8 1.8Z', E), 'fill="#050112" fill-opacity=".72"') +
    el(move('M-5 3.4C-2 4.9 3 4.8 6.4 3C3.4 3.6 -1.6 4 -5 3.4Z', E), 'fill="#ff9ad8" fill-opacity=".6"') +
    el(move('M1.8 -3.4C3.2 -3.8 5 -2.8 5.2 -1.4C4 -0.4 1.8 -1 1.8 -3.4Z', E), 'fill="#ffffff"') + el(move('M-4.4 1.4L-3 0.8L-2.6 2L-4 2.6Z', E), 'fill="#b8ffe8" fill-opacity=".8"') + lashes;
  const face =
    el(move('M38.8 -0.6C39.2 -2.7 41.8 -3.5 43.2 -2.2C44.2 -1.2 43.5 0.5 42 0.6C41.2 0.6 40.6 0.1 39.9 0.3C39.3 0.5 38.7 0.2 38.8 -0.6Z', HEAD), `fill="url(#${P}-narina)" filter="url(#${P}-b05)"`) +
    el(move('M38 -1.9C39.2 -4.2 43 -4.6 44.4 -2.2C43 -3.7 39.8 -3.6 38 -1.9Z', HEAD), 'fill="#fff0fa" fill-opacity=".6"') +
    el(move('M49 6.2C46 7.3 42.6 7.5 38.8 6.7C42.4 7 45.6 6.7 49 5.6Z', HEAD), 'fill="#2c1448"');

  // ---- o chifre: um cone de nácar torcido, banda por banda
  const hv: Pt = [HORN_TIP[0] - HORN_BASE[0], HORN_TIP[1] - HORN_BASE[1]];
  const L = Math.hypot(...hv);
  const hw = (t: number): number => 6.9 * (1 - t) ** 0.94 + 0.25;
  const on = (t: number, v: number): string => { const w = hw(Math.min(1, Math.max(0, t))) * v; return `${f(HORN_BASE[0] + hv[0] * t - (hv[1] / L) * w)} ${f(HORN_BASE[1] + hv[1] * t + (hv[0] / L) * w)}`; };
  const cone = `M${on(-0.03, -1)}L${on(1, 0)}L${on(-0.03, 1)}Q${on(-0.07, 0)} ${on(-0.03, -1)}Z`;
  const N = 14;
  const turn = (i: number): number => 1 - (1 - i / N) ** 1.22;
  let bands = '';
  for (let i = -1; i < N; i++) {
    const [a, b] = [turn(Math.max(i, -1)), turn(i + 1)];
    const s = 0.1 * (1 - a) + 0.014;
    const m = (a + b) / 2;
    const d = `M${on(a, -1)}Q${on(a + s * 0.5 - 0.022 * (1 - a), 0)} ${on(a + s, 1)}Q${on(m + s, 1.2)} ${on(Math.min(1, b + s), 0.96)}Q${on(b + s * 0.5 - 0.022 * (1 - b), 0)} ${on(b, -0.96)}Q${on(m, -1.2)} ${on(a, -1)}Z`;
    bands += el(d, `fill="${mix(i % 2 ? '#ee86cc' : '#ffd6f0', '#fff4fc', clamp(0.1 + a * 1.05))}"`);
  }
  const horn = el(cone, 'fill="#7a2a78"') + `<g filter="url(#${P}-nacar)">${bands}</g>` + el(`M${on(0.02, 0.55)}L${on(0.97, 0.3)}L${on(0.02, 0.15)}Z`, `fill="#ffffff" fill-opacity=".4" filter="url(#${P}-b1)"`);

  // ---- a crina: fitas que nascem na crista e voam para trás, cada uma feita de mechas que se juntam na ponta
  const crest = spine(CREST, 80);
  const FAMILY = [['#ffc6ea', '#ff8cd4', '#e63aac'], ['#f0a0dc', '#c844b6', '#5e1c92'], ['#d2fff0', '#8cf2d2', '#2cc49c']] as const;
  const [TONES, BANDS] = [7, 6];
  let inks = '';
  const inkHex = (kind: number, band: number, tone: number, stop: number): string => {
    const base = linearOf(FAMILY[kind]![stop]!);
    const k = tone / (TONES - 1);
    const v = k < 0.5 ? blend(blend(linearOf('#4a0f86'), base, 0.34), base, k * 2) : blend(base, linearOf('#ffffff'), (k * 2 - 1) * 0.66);
    // Embaixo, longe do chifre, a crina escurece com o pescoço.
    const dim = 1 - 0.78 * clamp((band - 1.6) / (BANDS - 1.6));
    return hexOf([v[0] * dim, v[1] * dim, v[2] * dim]);
  };
  const crestX = (y: number): number => 134 - 70 * clamp((y - 140) / 190) ** 0.62;
  for (let kind = 0; kind < 3; kind++) {
    for (let band = 0; band < BANDS; band++) {
      const x0 = crestX(150 + band * 48) + 8;
      for (let tone = 0; tone < TONES; tone++) {
        inks += linear(`${P}-c${kind}${band}${tone}`, [x0, 0], [x0 - 128, 0], [[0, inkHex(kind, band, tone, 0)], [0.4, inkHex(kind, band, tone, 1)], [1, inkHex(kind, band, tone, 2)]]);
      }
    }
  }
  const hair = (kind: number) => (_x: number, y: number, k: number): string => `url(#${P}-c${kind}${Math.round(clamp((y - 140) / 260) * (BANDS - 1))}${Math.round(clamp(k * 1.3 + 0.07) * (TONES - 1))})`;
  let [mane, veil, over] = ['', '', ''];
  const s = rng(5055);
  const RIBBONS = 17;
  // De baixo para cima: a fita de cima cobre a raiz da de baixo.
  for (let i = RIBBONS - 1; i >= 0; i--) {
    const t = i / (RIBBONS - 1);
    const kind = [0, 1, 2, 0, 1, 2, 0][i % 7]!;
    const len = between(s, 104, 156) * (1 - t * 0.26);
    const drop = between(s, 0.02, 0.14) + t * 0.3;
    const main = i % 3 === 1;
    const wave = main ? between(s, 9, 12) : between(s, 6, 9);
    const phase = 0.9 + t * 3.4 + between(s, -0.35, 0.35) + (i % 5 === 3 ? 1.5 : 0);
    const W = main ? between(s, 27, 33) : between(s, 9, 16);
    const per = 10;
    const locks: Lock[] = [];
    const lane = (o: number, l: number, from = 0, to = 1, n = 9): Pt[] => {
      const k = crest[Math.round(clamp(t + o * 0.055) * 79)]!;
      return Array.from({ length: n }, (_, j): Pt => {
        const u = from + ((to - from) * j) / (n - 1);
        const lift = -8.5 * Math.sin(Math.PI * Math.min(1, u * 3.2)) * (u < 0.32 ? 1 : 0);
        const sway = wave * Math.sin(u * 6.6 + phase) * Math.min(1, u * 2.4);
        // A fita abre no meio e fecha na ponta; de lado, ela se torce.
        const open = Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * u)) ** 0.9 * (0.62 + 0.38 * Math.cos(u * 6.6 + phase));
        return [k.p[0] + 16 - (l + 8) * u, k.p[1] + 7 + lift + l * drop * u ** 1.25 + sway + o * W * open];
      });
    };
    // Os fios da frente nascem no pelo do pescoço e entram na fita, por cima da beira.
    const rise: Lock[] = Array.from({ length: main ? 16 : 10 }, (_, j) => ({ path: lane((j + between(s, 0, 1)) / (main ? 16 : 10) - 0.5, len, between(s, 0.02, 0.1), between(s, 0.24, 0.4), 6), w: between(s, 0.35, 0.8), tone: between(s, -0.7, 0.9) }));
    over += tress(620 + i, rise, hair(kind), { strands: 1, width: 0.4, lit: -1 });
    for (let j = 0; j < per; j++) {
      const o = j / (per - 1) - 0.5;
      locks.push({ path: lane(o, len * (1 - 0.16 * Math.abs(o) * 2) * between(s, 0.95, 1.04)), w: between(s, 1.7, 2.3), tone: clamp(-o * 2 + between(s, -0.35, 0.35), -1, 1) });
    }
    veil += el(ribbon(spine(lane(0, len), 24), (u) => 8 * Math.sin(Math.PI * (0.18 + 0.8 * u)) ** 0.8), `fill="${['#7a2478', '#3a1470', '#166a6c'][kind]}" fill-opacity="${f(0.55 * (1 - t * 0.6))}"`);
    mane += tress(560 + i, locks, hair(kind), { strands: 5, width: 0.5, lit: -1 });
  }
  // A crina sai de trás da crista: só um fio de sombra a separa do pescoço.
  const crestShade = el(ribbon(crest, (u) => 5 + 2 * u, 1), `fill="#4a1a80" fill-opacity=".55" filter="url(#${P}-b3)"`);
  // O topete: cai da nuca, passa por trás do chifre e acaba antes do olho.
  const strand = (o: number, k: number): Lock => {
    const m = between(s, 0.72, 1.06);
    const line: Pt[] = [[137 + o * 13, 150 - o * 4], [145 + o * 11, 143 + o * 3], [152 + o * 9, 152 + k], [151 + o * 10 - k * 4, 168 + k * 4], [155 + o * 6 - k * 8, 184 + k * 7], [165 - k * 20, 196 + k * 12]];
    return { path: line.map(([x, y], i): Pt => [line[0]![0] + (x - line[0]![0]) * (i > 3 ? m : 1), line[0]![1] + (y - line[0]![1]) * (i > 3 ? m : 1)]), w: between(s, 1, 1.7), tone: clamp((o - 0.45) * 2 + between(s, -0.6, 0.6), -1.2, 1.4) };
  };
  const lockInk = (a: string, b: string) => (_x: number, _y: number, k: number): string => (k < 0.4 ? mix(a, b, clamp(k * 2.5)) : mix(b, '#fff2fb', clamp((k - 0.4) * 1.5)));
  const forelock =
    tress(602, Array.from({ length: 9 }, (_, i) => strand(i / 8, 1)), lockInk('#5a1a86', '#cc4ab8'), { strands: 5, width: 0.4 }) +
    tress(603, Array.from({ length: 6 }, (_, i) => strand(i / 5, 0.55)), lockInk('#1f7a7a', '#8cf2d2'), { strands: 5, width: 0.4 }) +
    tress(604, Array.from({ length: 12 }, (_, i) => strand(i / 11, 0)), lockInk('#9a2a8c', '#ff94d6'), { strands: 5, width: 0.4 });
  // O pelo que sobe em volta do pé do chifre.
  const collar = tress(605, Array.from({ length: 22 }, (_, i): Lock => {
    const o = (i / 21) * 2 - 1;
    const b: Pt = [HORN_BASE[0] + o * 9.4 + 0.6, HORN_BASE[1] + 4.6 + o * 2.6];
    const l = between(s, 7, 11) * (1 - 0.3 * Math.abs(o));
    return { path: [[b[0], b[1] + 2], [b[0] + 0.6 - o, b[1] - l * 0.5], [b[0] + 2.2 - o * 2.4, b[1] - l]], w: between(s, 0.8, 1.2), tone: between(s, -0.6, 0.8) };
  }), (_x, _y, k) => mix('#b48ad0', '#ffffff', clamp(k * 1.5)), { strands: 1, width: 0.4 });

  // ---- a aurora: cortinas dobradas, raio por raio, com a barra de baixo mais acesa
  const curtain = (seed: number, path: (u: number) => Pt, H: number, n: number, k: number, fill: string): string => {
    const wave = fbm(seed, 3);
    let out = '';
    for (let i = 0; i < n; i++) {
      const [p, q2] = [path(i / n), path((i + 1.25) / n)];
      const ray = clamp(0.68 + 0.75 * wave(i * 0.21, 3.3) + 0.5 * wave(i * 0.05, 9.4), 0.1, 1);
      const tall = H * (0.9 + 0.6 * wave(i * 0.11, 17.2));
      out += `<path d="M${f(p[0])} ${f(p[1])}L${f(q2[0])} ${f(q2[1])}l${f(tall * 0.07)} ${f(-tall)}L${f(p[0] + tall * 0.07)} ${f(p[1] - tall)}Z" fill="url(#${P}-${fill})" fill-opacity="${f(ray * k)}"/>`;
    }
    return out;
  };
  const auroraFar = curtain(57, (u) => [-30 + 360 * u + 16 * Math.sin(u * 15), 186 + 14 * Math.sin(u * 7 + 2)], 150, 150, 0.5, 'raio-m');
  const auroraNear = curtain(58, (u) => [-30 + 360 * u + 26 * Math.sin(u * 13 + 1), 222 + 7 * Math.sin(u * 13 + 2.4) - 10 * u], 124, 210, 1, 'raio-v');
  let stars = '';
  for (let i = 0; i < 80; i++) {
    const [x, y, b] = [between(r, 4, 296), between(r, 4, 300), r()];
    stars += b < 0.07 ? `<path d="${star8(x, y, 2.8, 0.6, 4)}" fill-opacity=".9"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.25, 0.8))}" fill-opacity="${f(between(r, 0.25, 0.85))}"/>`;
  }
  // A mata de pinheiros, muito ao longe, na névoa.
  const pines = (seed: number, y0: number, tall: number, step: number): string => {
    const g = rng(seed);
    let d = `M-4 424L-4 ${y0 - 2}L304 ${y0 - 2}L304 424Z`;
    for (let x = -4; x < 304; x += step * between(g, 0.7, 1.3)) {
      const H = tall * between(g, 0.35, 1.1);
      const w = H * between(g, 0.17, 0.23);
      const n = 11;
      let [l, rr] = ['', ''];
      for (let j = 0; j < n; j++) {
        const u = (j + 1) / n;
        const [a, b] = [between(g, 0.72, 1.12), between(g, 0.72, 1.12)];
        const yj = y0 - H * (1 - u) * 0.94;
        l = `L${f(x - w * u * a)} ${f(yj)}L${f(x - w * u * 0.6)} ${f(yj - H * 0.022)}` + l;
        rr += `L${f(x + w * u * 0.6)} ${f(yj - H * 0.022)}L${f(x + w * u * b)} ${f(yj)}`;
      }
      d += `M${l.slice(1)}L${f(x)} ${f(y0 - H)}${rr}Z`;
    }
    return d;
  };

  const trail = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
  const jaw = trail(spine(hs([[-5, 14], [2, 20], [12, 20.6], [21, 15], [32, 13]]), 20).map((k) => k.p));
  // Da nuca à articulação a cabeça e o pescoço são um pelo só: o contorno só aparece na ganacha.
  const nape = trail(spine(hs([[-11, -8], [-12.4, 0], [-11, 8], [-8.4, 13]]), 16).map((k) => k.p));
  const headLine = contour(head, [100, 124, 250, 304]);
  const defs = `
${blurs(P)}
${inks}${zones.defs}${corner.defs}${dust.defs}
<mask id="${P}-raiz" maskUnits="userSpaceOnUse" x="-20" y="100" width="300" height="340"><rect x="-20" y="100" width="300" height="340" fill="#fff"/><path d="${trail(crest.map((k): Pt => [k.p[0] + 6, k.p[1] + 5]))}L300 440L300 100Z" fill="#000" fill-opacity=".94" filter="url(#${P}-b3)"/></mask><clipPath id="${P}-orelha-l"><path d="${move(SHELL, far)}"/></clipPath><clipPath id="${P}-orelha-p"><path d="${move(SHELL, near)}"/></clipPath><mask id="${P}-emenda" maskUnits="userSpaceOnUse" x="90" y="110" width="170" height="200"><path d="${headLine}" fill="#fff"/><path d="${nape}" fill="none" stroke="#000" stroke-width="17" stroke-linecap="round" filter="url(#${P}-b3)"/></mask><clipPath id="${P}-pescoco-c"><path d="${contour(neck, [40, 140, 250, 430])}"/></clipPath>
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05021a"/><stop offset=".4" stop-color="#170a3e"/><stop offset=".7" stop-color="#2a0f4a"/><stop offset="1" stop-color="#07031a"/></linearGradient>
<linearGradient id="${P}-raio-v" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6af0c4" stop-opacity="0"/><stop offset=".12" stop-color="#c8ffe8" stop-opacity=".8"/><stop offset=".22" stop-color="#6cf0c2" stop-opacity=".8"/><stop offset=".42" stop-color="#4ac0b4" stop-opacity=".42"/><stop offset=".7" stop-color="#e05ac8" stop-opacity=".26"/><stop offset="1" stop-color="#ff5ac8" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-raio-m" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff7ad4" stop-opacity="0"/><stop offset=".1" stop-color="#ff8ad8" stop-opacity=".7"/><stop offset=".45" stop-color="#d848c0" stop-opacity=".42"/><stop offset="1" stop-color="#8a2ab0" stop-opacity="0"/></linearGradient>
${radial(`${P}-luz`, [184, 104], 150, [[0, '#ffe8fa', 0.62], [0.28, '#ff8ad8', 0.3], [1, '#ff8ad8', 0]])}
${linear(`${P}-serra`, [0, 336], [0, 410], [[0, '#150c3e'], [1, '#06021a']])}
${linear(`${P}-concha`, at(near, [4, -34]), at(near, [0, 2]), [[0, '#f0c0e4'], [0.5, '#a05a9a'], [1, '#3a1a50']])}
${linear(`${P}-narina`, h(38, -4), h(43, 2), [[0, '#12061e'], [0.7, '#2c1038'], [1, '#8a4478']])}
${radial(`${P}-iris`, at(E, [0.4, 2.4]), 8.6, [[0, '#a85ac0'], [0.45, '#4a2080'], [1, '#0c0424']])}
${relief(`${P}-orelha`, { soft: 2.4, height: 8, from: 330, elevation: 46, light: '#f6f0ff', diffuse: 0.8, ambient: 0.56, spec: 0.1 })}
${relief(`${P}-palpebra`, { soft: 1.2, height: 4.6, from: 300, elevation: 44, light: '#fbeaff', diffuse: 1.4, ambient: 0.36, spec: 0.3, shine: 14, specColor: '#ffe8fa' })}
${relief(`${P}-nacar`, { soft: 1.1, height: 4.4, from: 335, elevation: 50, light: '#fff4fc', diffuse: 0.62, ambient: 0.6, spec: 0.3, shine: 18, specColor: '#e8fff8' })}
<filter id="${P}-subpelo" filterUnits="userSpaceOnUse" x="20" y="110" width="250" height="330" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".95"/></filter>`;

  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><g fill="#fff">${stars}</g>` +
    `<g filter="url(#${P}-b2)">${auroraFar}</g><g filter="url(#${P}-b3)" opacity=".7">${auroraNear}</g><g filter="url(#${P}-b05)">${auroraNear}</g>`;
  const meio =
    el(pines(71, 366, 40, 7), `fill="#241a58" filter="url(#${P}-b1)"`) + `<rect y="326" width="300" height="50" fill="#4ac0b4" fill-opacity=".16" filter="url(#${P}-b12)"/>` +
    el(pines(72, 398, 58, 11), `fill="url(#${P}-serra)"`) +
    `<rect width="300" height="420" fill="url(#${P}-luz)"/>` + zones.body;
  const fundo = group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio);

  const sombra = `<g filter="url(#${P}-b6)"><path d="M150 150C200 170 240 240 236 280L170 300L160 420H80L100 200Z" fill="#060218" fill-opacity=".5"/></g>`;
  const corpo =
    `<g filter="url(#${P}-b2)">${veil}</g>` + mane + earFar + crestShade + `<g clip-path="url(#${P}-pescoco-c)">${neckFur}<path d="${jaw}" fill="none" stroke="#220a50" stroke-width="20" stroke-opacity=".7" filter="url(#${P}-b6)"/></g>` + `<g mask="url(#${P}-raiz)">${over}</g>` + earNear + `<g mask="url(#${P}-emenda)">${headFur}</g>`;
  const detalhe = eye + face;
  const luz =
    el(cone, `fill="#ff9ae0" fill-opacity=".8" filter="url(#${P}-b6)"`) + horn + collar + forelock +
    `<circle cx="${HORN_TIP[0]}" cy="${HORN_TIP[1]}" r="9" fill="#ffd8f4" fill-opacity=".85" filter="url(#${P}-b3)"/><path d="${star8(HORN_TIP[0], HORN_TIP[1], 12, 1.2, 4)}" fill="#fff"/><path d="${star8(HORN_TIP[0], HORN_TIP[1], 5.4, 0.9, 4)}" fill="#fff" transform="rotate(45 ${HORN_TIP[0]} ${HORN_TIP[1]})"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  const primeiroPlano = `<ellipse cx="96" cy="424" rx="130" ry="26" fill="#7ae0d0" fill-opacity=".12" filter="url(#${P}-b12)"/>` + corner.body;
  let sparks = '';
  for (let i = 0; i < 34; i++) {
    const [x, y, v] = [between(r, 176, 268), between(r, 70, 210), between(r, 0.4, 1.4)];
    if (!inCalmZone(x, y)) sparks += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(v)}"/>`;
  }
  const efeitos = `<g fill="#fff0fa" filter="url(#${P}-b05)">${sparks}</g><g fill="#bfffe8">${motes(5052, 30, 150, 270, 130, 120, 0.3, 0.9)}</g>${dust.body}`;
  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const unicornio: CardSpec = {
  deck: 'celestial',
  file: '05-unicornio',
  key: '05',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'O unicórnio de perfil, cabeça e pescoço, de chifre aceso e crina em fitas de aurora magenta e menta, sob as cortinas da aurora boreal.',
  draw,
};
