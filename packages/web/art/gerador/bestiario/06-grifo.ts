/**
 * Bestiário 6, o Grifo (faixa 3: ser ancestral). De perfil, sentado na beira de um penhasco na tempestade, de asas erguidas acima das
 * costas; cabeça, pescoço e patas da frente de águia, corpo, coxa e cauda de leão. O corpo é um relevo de massas (`pelo.ts`): pelo curto no leão,
 * pena em lança no pescoço. A asa nasce do ombro e tem voo, três fileiras de coberteiras e a mão. O raio à direita é a luz da carta e pega o dorso
 * e as pontas das penas; um raio fraco, à esquerda, acende o rosto e o peito; os sinais talhados na pedra devolvem ouro por baixo.
 */
import { between, blurs, f, fadeMask, group, motes, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, mix, move, place, radial, ramp, relief, ribbon, round, spine } from '../egito/comum.ts';
import { bulk, comb, fur, lighting, limb, linearOf, mass, within, type Lamp, type Part, type Vec } from '../pelo.ts';
import { feather, spanTo } from '../pena.ts';
import { fbm, grain, lightning, peak, stone } from '../natureza.ts';

const P = 'b06';
const GROUND = 322;

const LAMPS: Lamp[] = [
  { dir: [0.84, -0.42, 0.28], color: [2.2, 2.35, 2.8], wrap: 0.04, tight: 1.15, gloss: 0.07, shadow: 0.9 },
  { dir: [-0.74, -0.36, 0.56], color: [0.8, 0.83, 0.92], wrap: 0, gloss: 0.05, shadow: 0.9 },
  { dir: [-0.12, 0.94, 0.3], color: [0.62, 0.38, 0.13], wrap: 0.14, tight: 1.2, gloss: 0, shadow: 0.4 },
  { dir: [0.86, -0.48, -0.1], color: [4.2, 4.7, 6], wrap: 0.04, tight: 1.2, gloss: 0.06, shadow: 0, rim: 4.4, halo: 0.05 },
];
const AMBIENT: Vec = [0.12, 0.125, 0.155];

const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = Math.min(1, Math.max(0, k));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const spot = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** O bordo de ataque da asa: ombro, cotovelo, punho, ponta da mão. */
const BONE: Pt[] = [[164, 222], [148, 200], [139, 174], [138, 146], [143, 122], [152, 100], [163, 82]];
/** A direção das penas (graus) ao longo do osso: para trás no ombro, para cima na ponta. */
const ANGLE = ramp([[0, 20], [0.16, 6], [0.33, -11], [0.5, -29], [0.67, -45], [0.84, -58], [1, -70]]);

/** O contorno do alto do penhasco. */
const EDGE: Pt[] = [[-12, 346], [30, 336], [70, 327], [100, GROUND], [140, GROUND - 1], [180, GROUND], [214, 326], [238, 334], [262, 352], [284, 374], [312, 394]];

function draw() {
  const r = rng(606);
  const zones = calm(P, '#05070a', 0.9, false, 'vm');
  const corner = calm(`${P}-r`, '#04060a', 0.9, false, 'c');
  const dust = film(`${P}-grao`, 26, 0.1);

  // ---- as massas
  const trunk: Part[] = [
    limb([[128, 226, 4, 19], [138, 244, 4, 27]]),
    mass([134, 254, 12], [18, 28, 20], 12),
    mass([172, 252, -2], [42, 29, 28], 34),
    mass([194, 286, -4], [26, 34, 25]),
  ];
  const haunch: Part[] = [mass([197, 285, 18], [21, 30, 20], 8), mass([184, 302, 24], [17, 15, 15], -20), limb([[200, 312, 20, 9], [184, 317, 26, 7.4], [168, 318, 28, 6.8]])];
  const NECK: Part[] = [limb([[117, 186, 8, 14.6], [121, 204, 8, 17], [124, 222, 8, 20.5], [129, 240, 8, 23]])];
  const SKULL: Part[] = [mass([117, 177.4, 12], [16.4, 11.6, 12], 8), mass([109.4, 171.6, 21], [10, 3.8, 7], 6), mass([113, 184, 18], [10.6, 7.6, 9]), mass([126, 182, 8], [11, 13, 11])];
  const pawAt = (x: number, y: number, z: number, k: number): Part[] => [mass([x, y, z], [9.4 * k, 6.2 * k, 8 * k], -4), ...([[-10.6, 2.6, 2], [-6.6, 2.4, 6], [-1.6, 2.8, 7], [3.6, 3.2, 5]] as const).map(([dx, dy, dz]) => mass([x + dx * k, y + dy * k, z + dz], [4.1 * k, 3.7 * k, 5 * k], -8))];
  const trouser = (dx: number, z: number, k: number): Part[] => [limb([[134 + dx, 262, z, 17.4 * k], [123 + dx * 0.92, 281, z + 4, 12.6 * k], [117.6 + dx * 0.86, 294, z + 4, 8.6 * k]])];
  const near = trouser(0, 22, 1);
  const far = trouser(26, -10, 0.94);
  const torso = bulk([...trunk, ...haunch], {
    join: 10,
    creases: [
      { line: [[184, 254], [174, 272], [170, 292], [172, 306]], width: 4.6, depth: 11 },
      { line: [[152, 246], [148, 264], [146, 286]], width: 5, depth: 7 },
      { line: [[158, 268], [160, 284], [164, 298]], width: 4, depth: 4 },
    ],
  });
  const neck = bulk(NECK, { join: 7 });
  const skull = bulk(SKULL, { join: 5, fold: 5, creases: [{ line: [[101, 173.6], [108, 173], [115, 175.6]], width: 2.4, depth: 5 }] });
  const nearLeg = bulk(near, { join: 5 });
  const farLeg = bulk(far, { join: 5 });
  const pawParts = pawAt(167, 317.8, 34, 1);
  const paw = bulk(pawParts, { join: 1.6, fold: 3 });
  const TAIL: Part[] = [limb([[212, 306, -6, 7], [230, 310, -4, 6.2], [243, 322, 0, 5.6], [239, 337, 4, 5.2], [221, 343, 8, 4.8], [203, 342, 10, 4.2]])];
  const tail = bulk(TAIL, { join: 3 });
  const tuftParts: Part[] = [limb([[206, 342.4, 12, 4.2], [195, 341, 13, 6], [184, 340, 13, 3.6]])];
  const tuft = bulk(tuftParts, { join: 3 });
  const all = bulk([...trunk, ...haunch, ...NECK, ...SKULL, ...near, ...pawParts], { join: 6 });
  const lightOf = (b: typeof torso) => lighting(b, LAMPS, AMBIENT, all);
  // A cabeça está longe dos sinais: sem o ouro de baixo, e com mais claridade do céu na sombra.
  const headLight = lighting(skull, LAMPS.filter((_, i) => i !== 2).map((l) => ({ ...l, shadow: (l.shadow ?? 0) * 0.45 })), [0.36, 0.375, 0.42], all);

  // ---- as cores: o leão fulvo, mais escuro no dorso e na barriga; a águia branca, que esquenta até o peito
  const [tawny, umber, sand, soot, white, cream, honey] = ['#84552a', '#351f11', '#ae8048', '#1e130b', '#eee7d6', '#cdbb94', '#94642f'].map(linearOf) as [Vec, Vec, Vec, Vec, Vec, Vec, Vec];
  const mottle = fbm(66, 3);
  const bodyTint = (x: number, y: number): Vec => {
    const back = (x - 150) * 0.62 - (y - 216) * 0.78 + mottle(x / 9, y / 9) * 8;
    let c = blend(tawny, umber, clamp((back - 4) / 22) * 0.7);
    c = blend(c, sand, spot(x, y, 198, 282, 18, 24) * 0.5 + spot(x, y, 136, 268, 14, 26) * 0.5);
    return blend(c, umber, clamp((y - 296) / 16) * 0.4 * clamp((x - 140) / 20) + mottle(x / 5, y / 14 + 7) * 0.4);
  };
  const plumeTint = (x: number, y: number): Vec => blend(blend(white, cream, (y - 196 + mottle(x / 5, y / 5) * 14) / 24), honey, (y - 222 + mottle(x / 6, y / 6 + 9) * 16) / 22);

  // ---- as penas da asa
  const line = spine(BONE, 120);
  const along = (t: number): Pt => line[Math.round(clamp(t) * 119)]!.p;
  const wing = (o: { dx: number; dy: number; k: number; far: boolean; seed: number }): string => {
    const q = rng(o.seed);
    const put = (t: number, off: number, deg: number, len: number, a: Omit<Parameters<typeof feather>[2], 'filter'>): string => {
      const p = along(t);
      const base = spanTo([p[0] + o.dx, p[1] + o.dy], deg, off);
      return feather(base, spanTo(base, deg, len * o.k), { ...a, w: a.w * o.k, filter: `${P}-pena${o.far ? '-t' : ''}`, plain: o.far });
    };
    const night = (c: string): string => (o.far ? mix(c, '#0c0a0c', 0.62) : c);
    let out = '';
    // As de voo: secundárias largas do ombro ao punho, primárias compridas na mão, com a ponta em ouro.
    const n = 22;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const hand = clamp((t - 0.5) / 0.5);
      const len = t < 0.5 ? 55 + t * 24 : 67 + Math.sin(hand * 2.3) * 20 - hand ** 3 * 36;
      const body = mix(mix('#4a2d15', '#5a381b', i % 2), '#6e4522', hand);
      out += put(t * 0.985, 3, ANGLE(t) + between(q, -1.2, 1.2), len, {
        seed: o.seed * 100 + i,
        w: 6.6 - hand * 1.5,
        fill: o.far ? night(body) : t > 0.42 ? `url(#${P}-primaria)` : body,
        bar: night('#24130a'),
        bars: 5,
        shaft: night(mix('#c89a60', '#fff0c0', hand)),
        edge: night(mix('#b08450', '#ffe6a8', hand)),
        sharp: 0.25 + hand * 0.5,
        narrow: -0.62 + hand * 0.12,
        bend: -2 - hand * 4,
        splits: i % 3 === 0 ? 2 : 1,
      });
    }
    // Três fileiras de coberteiras, cada uma mais curta e mais clara, com a ponta debruada.
    const rows = [
      { n: 18, off: 2, len: 36, w: 5.6, to: 0.93, a: '#3e2512', b: '#4c2e17', edge: '#a87c46', end: '#6e4824' },
      { n: 20, off: 1, len: 24, w: 4.8, to: 0.95, a: '#66421f', b: '#583819', edge: '#c89a5c', end: '#8a6032' },
      { n: 22, off: 0, len: 14.6, w: 4, to: 0.97, a: '#835929', b: '#744d23', edge: '#e2bc80', end: '#a87c44' },
    ];
    rows.forEach((row, k) => {
      for (let i = 0; i < row.n; i++) {
        const t = (i / (row.n - 1)) * row.to;
        out += put(t, row.off, ANGLE(t) + between(q, -3, 3) + 4, row.len * (0.92 + 0.2 * Math.sin(t * 3)) * between(q, 0.93, 1.07), { seed: o.seed * 1000 + k * 100 + i, w: row.w, fill: night(i % 2 ? row.a : row.b), end: night(row.end), edge: night(row.edge), shaft: night('#d8b47c'), sharp: 0.12, narrow: -0.8, bend: -1.4, splits: i % 4 === 0 ? 1 : 0 });
      }
    });
    return out;
  };
  // A borda da asa: o osso coberto de penas miúdas, do ombro à ponta da mão.
  const armW = ramp([[0, 12], [0.14, 9.4], [0.3, 6.6], [0.52, 5.6], [0.7, 4.4], [0.9, 3], [1, 2]]);
  const arm: Part[] = [limb(Array.from({ length: 16 }, (_, i) => { const p = along(i / 15); return [p[0] + 1.6, p[1], 26, armW(i / 15)] as const; })), mass([163, 226, 22], [15, 13, 13], 30)];
  const armBody = bulk(arm, { join: 3 });
  const armFur = fur({
    seed: 71,
    box: [124, 76, 184, 246],
    where: (x, y) => armBody.edge(x, y) < -0.3 && !(x < 158 && y > 220),
    comb: comb([[[134, 160], [146, 158], [160, 152]], [[136, 130], [148, 124], [158, 114]], [[150, 98], [156, 90], [162, 80]], [[136, 186], [148, 190], [160, 192]], [[148, 214], [162, 220], [176, 228]], [[152, 230], [168, 238], [184, 246]]]),
    body: armBody,
    light: lighting(armBody, LAMPS, AMBIENT),
    tint: (x, y) => blend(blend(tawny, sand, 0.5 + mottle(x / 4, y / 4)), umber, clamp((y - 214) / 26) * 0.6),
    length: (_x, y) => 5 + 4 * clamp((y - 196) / 30),
    gap: (_x, y) => 1.8 + 0.7 * clamp((y - 196) / 30),
    slim: 1 / 5.6,
    strands: 4,
    wild: 0.2,
    lift: 0.2,
    haze: `${P}-subpelo`,
    vary: 0.3,
  });

  // ---- o leão
  const short = { haze: `${P}-subpelo`, vary: 0.26, slim: 1 / 8.5, strands: 4, wild: 0.2, lift: 0.3 };
  const lionFur = fur({
    ...short,
    seed: 61,
    box: [106, 206, 226, 328],
    where: (x, y) => torso.edge(x, y) < -0.4 && !(neck.edge(x, y) < -9),
    comb: comb([[[140, 214], [168, 222], [196, 240], [216, 268], [220, 300]], [[136, 236], [160, 248], [182, 262], [190, 286]], [[118, 240], [116, 262], [124, 290], [140, 304]], [[140, 250], [146, 276], [158, 304]], [[196, 256], [206, 282], [204, 308], [182, 318], [158, 320]], [[180, 270], [178, 294], [170, 312]]]),
    body: torso,
    light: lightOf(torso),
    tint: bodyTint,
    length: (x, y) => 5.4 + 2.4 * spot(x, y, 130, 262, 18, 30),
    gap: 2,
    strands: 3,
    vary: 0.13,
    wild: 0.12,
  });
  const cold = [{ dir: [0, 0, 1], color: [1.25, 1.42, 1.85], wrap: 1, shadow: 0 }] as Lamp[];
  const backlit = (seed: number, body: typeof torso, box: [number, number, number, number], guides: Pt[][], long: number, ok: (x: number, y: number) => boolean = () => true): string =>
    fur({ ...short, seed, loose: true, box, where: (x, y) => { const e = body.edge(x, y); if (e > 0.1 || e < -1.9 || !ok(x, y)) return false; const m = body.normal(x, y); return m[0] * 0.86 - m[1] * 0.42 > 0.28; }, comb: comb(guides), body, light: lighting(body, cold, [0.1, 0.12, 0.16]), tint: () => linearOf('#a08c74'), length: () => long, gap: 1.5, slim: 1 / 12, strands: 3, wild: 0.26, lift: 0.5 });
  const BACK: Pt[][] = [[[140, 206], [176, 218], [202, 240], [220, 268], [224, 300], [210, 322]]];
  const rimFur = backlit(81, torso, [150, 206, 228, 324], BACK, 4.6, (x) => x > 168) + backlit(82, tail, [206, 296, 252, 350], [[[208, 300], [230, 304], [247, 318], [245, 338], [222, 348], [196, 344]]], 3.8);
  const pawFur = fur({ ...short, seed: 62, box: [148, 306, 186, 328], where: (x, y) => paw.edge(x, y) < -0.3, comb: comb([[[186, 312], [170, 316], [152, 322]], [[182, 318], [168, 321], [156, 326]]]), body: paw, light: lightOf(paw), tint: (x, y) => blend(tawny, sand, 0.34 + mottle(x / 4, y / 4) * 0.5), length: () => 3, gap: 1.2, slim: 1 / 7, strands: 3 });
  const claws = [[-10.6, 2.6], [-6.6, 2.4], [-1.6, 2.8]].map(([dx, dy]) => move('M0.4 -0.9C-1.6 -1 -3.2 0.2 -3.9 2.2C-2.4 1.6 -0.8 1.6 0.6 1Z', place(167 + dx! - 3, 317.6 + dy! + 0.8, -6, 0.9))).join('');
  const cleft = [[-6.6, 2.4], [-1.6, 2.8], [3.6, 3.2]].map(([dx, dy]) => `M${f(167 + dx! - 2.6)} ${f(317.6 + dy! - 3)}q-1.2 2.6 -.5 5.8`).join('');
  const tailComb = comb([[[208, 302], [230, 306], [246, 320], [242, 340], [220, 346], [186, 342]], [[210, 310], [228, 314], [238, 324], [234, 334], [218, 339], [186, 338]]]);
  const tailFur = fur({ ...short, seed: 63, box: [200, 296, 252, 350], where: (x, y) => tail.edge(x, y) < -0.3, comb: tailComb, body: tail, light: lightOf(tail), tint: (x, y) => blend(tawny, umber, 0.3 + mottle(x / 6, y / 6) * 0.7), length: () => 4.6, gap: 1.75, strands: 3 });
  const tuftFur = fur({ ...short, seed: 64, box: [178, 332, 214, 350], where: (x, y) => tuft.edge(x, y) < -0.2, comb: comb([[[214, 342], [198, 340], [178, 334]], [[214, 342], [196, 342], [176, 342]], [[214, 343], [198, 345], [180, 350]]]), body: tuft, light: lightOf(tuft), tint: () => soot, length: () => 11, gap: 2, slim: 1 / 10, strands: 5, wild: 0.3 });

  // ---- a águia: penas em lança, curtas no crânio, longas no pescoço
  const plume = { haze: `${P}-subpelo`, vary: 0.16, strands: 5, wild: 0.12, lift: 0.3 };
  const neckFur = fur({
    ...plume,
    seed: 65,
    box: [96, 176, 158, 268],
    where: (x, y) => neck.edge(x, y) < -0.4 && !(skull.edge(x, y) < -7),
    comb: comb([[[106, 184], [102, 206], [104, 230], [110, 256]], [[118, 180], [118, 206], [120, 232], [126, 262]], [[130, 176], [138, 200], [146, 224], [152, 250]]]),
    body: neck,
    light: lightOf(neck),
    tint: plumeTint,
    length: (_x, y) => 8.4 + 4.4 * clamp((y - 188) / 50),
    gap: (_x, y) => 2.1 + 0.8 * clamp((y - 188) / 50),
    slim: 1 / 6.4,
  });
  const GAPE: Pt[] = [[102.8, 168.6], [107, 173.4], [109, 181], [113.6, 189], [112.4, 194.6], [104, 201], [80, 204], [78, 166]];
  const EYE: Pt = [112, 177];
  const skullFur = fur({
    ...plume,
    seed: 66,
    box: [96, 158, 140, 200],
    where: (x, y) => skull.edge(x, y) < -0.3 && !within(GAPE, x, y) && Math.hypot((x - EYE[0]) / 3.6, (y - EYE[1]) / 2.6) > 1,
    comb: comb([[[102, 168], [112, 163], [124, 165], [134, 174], [138, 190]], [[104, 173], [114, 172], [126, 177], [132, 194]], [[107, 184], [114, 186], [122, 192], [126, 204]], [[106, 192], [112, 196], [118, 206]]]),
    body: skull,
    light: headLight,
    tint: (x, y) => blend(blend(white, cream, clamp((y - 186) / 14) * 0.2 + mottle(x / 4, y / 4) * 0.2), umber, spot(x, y, 107.6, 177, 7, 3.4) * 0.9),
    length: (x) => 3 + 3.4 * clamp((x - 104) / 24),
    gap: (x) => 1.25 + 0.8 * clamp((x - 104) / 24),
    slim: 1 / 5.6,
    strands: 4,
  });
  // O penacho: penas compridas que saem da nuca, para cima e para trás.
  const crest = (far0: boolean): string =>
    ([[121, 167.6, -58, 17, 2.1], [124.6, 169, -46, 25, 2.7], [128, 171.4, -36, 21, 2.5], [130.6, 174.6, -24, 15, 2.1]] as const)
      .map(([x, y, deg, len, w], i) => {
        const b: Pt = [x - (far0 ? 7 : 0), y - (far0 ? 1.4 : 0)];
        return feather(b, spanTo(b, deg - (far0 ? 10 : 0), len * (far0 ? 0.86 : 1)), { seed: 40 + i, w, fill: far0 ? '#6a6254' : i % 2 ? '#e0d6bc' : '#cdbf9c', filter: `${P}-pena${far0 ? '-t' : ''}`, end: far0 ? '#2c2014' : '#5a3a1c', shaft: far0 ? '#8a7e68' : '#fff8e8', sharp: 0.95, narrow: 0.8, bend: 2.4, splits: 1 });
      })
      .join('');

  // ---- o bico: a cera, o gancho, a língua no grito
  const UPPER = 'M103.6 170C97.4 168.2 90 169.6 85.4 174.4C80.4 179.8 78.6 188.4 81.2 199C82 194.6 83.8 191 86.8 189C90.6 187 95.6 187.6 100 188.2C104 188.8 107.4 189.2 111 189.6C110 183 108 175 103.6 170Z';
  const LOWER = 'M116 190.4C109 190.6 102 193 95.6 197.4C94 198.6 93.4 200 94.6 200.2C96.6 200.4 98.4 201.6 101 201.4C107 200.6 112.6 198.4 118 195.2Z';
  const beak =
    el('M114 187C106 186.6 99.6 187 94.6 188.2C97 190.8 98.4 193.6 98.6 196.4C102.6 193.6 108 191.8 114 191.6Z', 'fill="#160404"') +
    el('M110.4 192.4C105.4 190.2 99.4 190.8 94.8 194C94.2 194.9 94.8 195.7 96 195.5C100.6 194.8 105.4 194.8 110 195.8Z', `fill="#9c3c34" filter="url(#${P}-lingua)"`) +
    el(LOWER, `fill="#a06c26" filter="url(#${P}-queixo)"`) +
    // A beira cortante de baixo e a dobra amarela do canto da boca.
    el('M95.6 197.4C102 193 109 190.6 116 190.4L116 191.8C109.4 192.2 103 194.2 97.4 197.8C96.4 198.4 95 198.4 95.6 197.4Z', 'fill="#4a2806" fill-opacity=".75"') +
    el(UPPER, `fill="url(#${P}-bico)" filter="url(#${P}-bico-f)"`) +
    // A linha da boca engrossa a beira do bico, e a ponta escurece.
    el('M81.2 199C82 194.6 83.8 191 86.8 189C90.6 187 95.6 187.6 100 188.2C104 188.8 107.4 189.2 111 189.6L110.6 187.8C105 187.2 100.4 186.2 96.6 185.4C91.6 184.4 87 185.6 84.4 188.4C82 191.4 81 195 81.2 199Z', 'fill="#4a2806" fill-opacity=".7"') +
    // A ponta do gancho é de chifre escuro.
    el('M81.2 199C78.8 189.6 80 181.4 84.4 175.6C83.6 182 84.4 186.4 86.6 189.2C83.8 191 82 194.6 81.2 199Z', `fill="#1c0e04" fill-opacity=".85" filter="url(#${P}-b05)"`) +
    el('M103.6 169.8C100.8 168.6 98 168.8 96 169.6C94.8 174.6 95.2 180.6 96.8 185.4C101 186.4 106 187.6 111 189.4C110.2 183 108 174.6 103.6 169.8Z', `fill="#cc9a38" filter="url(#${P}-bico-f)"`) +
    el('M96 169.6C94.8 174.6 95.2 180.6 96.8 185.4', `fill="none" stroke="#5a3408" stroke-width=".7" stroke-opacity=".8" filter="url(#${P}-b05)"`) +
    el('M98.4 175.2C99.6 173.4 101.8 173.6 102.4 175.2C101.6 176.8 99.4 177 98.2 176.4Z', 'fill="#140903"');
  const browFur = fur({
    ...plume,
    seed: 67,
    loose: true,
    box: [102, 168, 122, 177],
    where: (x, y) => { const k = (x - 103) / 17; return k > 0 && k < 1 && Math.abs(y - (175.8 - k * 3.6 - Math.sin(k * 3) * 0.8)) < 1.1; },
    comb: comb([[[102, 177], [111, 173.6], [123, 172]], [[102, 175], [111, 171], [122, 169.6]]]),
    body: skull,
    light: headLight,
    tint: () => blend(white, cream, 0.3),
    length: () => 5,
    gap: 1.1,
    slim: 1 / 5,
    strands: 4,
  });
  const eyeK = place(EYE[0], EYE[1], 4, 1);
  const eye =
    el(move('M-5.4 1.8C-2.6 -1.4 1.6 -3 5.2 -2.6C5.4 1 2.4 3.6 -0.6 3.6C-3.2 3.4 -5 2.8 -5.4 1.8Z', eyeK), 'fill="#070403"') +
    `<clipPath id="${P}-olho-r"><path d="${move('M-4 1.6C-1.8 -0.6 1.4 -1.9 4 -1.8C4.2 1 2 2.8 -0.6 2.8C-2.6 2.7 -3.8 2.4 -4 1.6Z', eyeK)}"/></clipPath><g clip-path="url(#${P}-olho-r)"><circle cx="${EYE[0]}" cy="${EYE[1] + 0.4}" r="3" fill="url(#${P}-olho)"/><circle cx="${EYE[0] - 0.3}" cy="${EYE[1] + 0.3}" r="1.15" fill="#0a0402"/><circle cx="${EYE[0] - 1.1}" cy="${EYE[1] - 0.2}" r=".45" fill="#fff"/></g>` +
    // A sobrancelha: a crista de penas desce para o bico e faz sombra no alto do olho. É ela que dá o olhar de águia.
    el('M103.4 177.4C107 174.6 113 172.8 119 173.6C114.4 174.6 110 176.4 106.6 179.6C105 179.4 103.8 178.6 103.4 177.4Z', 'fill="#070403" fill-opacity=".92"') +
    browFur;

  // ---- as patas de águia: o tarso em placas, três dedos à frente e um atrás, garras em gancho
  const talons = (ax: number, ay: number, k: number, dim: number, z: string): string => {
    const skin = (c: string): string => mix(c, '#1a1208', dim);
    let out = '';
    const toe = (tip: Pt, up: number, w: number): void => {
      const [tx, ty] = [ax + tip[0] * k, ay + tip[1] * k];
      const mid: Pt = [(ax + tx) / 2, (ay + ty) / 2 - up * k];
      const ks = spine([[ax, ay], mid, [tx, ty]], 30);
      const wide = (u: number): number => k * w * (1.1 - u * 0.36 + 0.2 * Math.exp(-(((u - 0.36) / 0.1) ** 2)) + 0.2 * Math.exp(-(((u - 0.7) / 0.09) ** 2)));
      const end = ks[29]!;
      const deg = (Math.atan2(end.t[1], end.t[0]) * 180) / Math.PI;
      const left = tip[0] < 0;
      // A garra continua o dedo e se crava para baixo.
      const hook = move(left ? 'M-1.4 -1.7C2.6 -2.2 6 -0.6 7.6 -5C8.2 -1 5.4 2.4 0.4 2.2C-0.6 1.8 -1.6 0 -1.4 -1.7Z' : 'M-1.4 1.7C2.6 2.2 6 0.6 7.6 5C8.2 1 5.4 -2.4 0.4 -2.2C-0.6 -1.8 -1.6 0 -1.4 1.7Z', place(end.p[0], end.p[1], deg, k * 0.92));
      out += el(hook, `fill="#1c1a1c" filter="url(#${P}-garra)"`) + el(ribbon(ks, wide), `fill="${skin('#d8a23c')}" filter="url(#${P}-escama${z})"`);
      out += el(ks.filter((_, i) => i > 3 && i < 28 && i % 3 === 0).map((s) => { const h = wide(s.u) * 0.72; return `M${f(s.p[0] + s.n[0] * h)} ${f(s.p[1] + s.n[1] * h)}Q${f(s.p[0] + s.t[0] * 1.2)} ${f(s.p[1] + s.t[1] * 1.2)} ${f(s.p[0] - s.n[0] * h)} ${f(s.p[1] - s.n[1] * h)}`; }).join(''), 'fill="none" stroke="#4a2c08" stroke-width=".5" stroke-opacity=".7"');
    };
    toe([10.6, 7.4], 2, 2.2);
    toe([-17, 6], 4, 2.6);
    toe([3.6, 13], 1.4, 2.6);
    toe([-9.4, 12], 3, 2.8);
    // O tarso.
    const leg = spine([[ax + 3.4 * k, ay - 28 * k], [ax + 0.6 * k, ay - 14 * k], [ax, ay + 1]], 30);
    const lw = ramp([[0, 4.4 * k], [0.4, 3.7 * k], [0.8, 3.9 * k], [1, 4.7 * k]]);
    out += el(ribbon(leg, lw), `fill="${skin('#d09a36')}" filter="url(#${P}-escama${z})"`) + el(round(ax, ay, 4.6 * k, 4.2 * k), `fill="${skin('#d8a23c')}" filter="url(#${P}-escama${z})"`);
    out += el(leg.filter((_, i) => i > 4 && i % 3 === 0).map((s) => { const h = lw(s.u) * 0.8; return `M${f(s.p[0] - h)} ${f(s.p[1] - 0.6)}Q${f(s.p[0])} ${f(s.p[1] + 1.8)} ${f(s.p[0] + h)} ${f(s.p[1] - 0.6)}`; }).join(''), 'fill="none" stroke="#4a2c08" stroke-width=".6" stroke-opacity=".7"');
    return out;
  };
  const trouserFur = (body: typeof torso, seed: number, dx: number, dim: number): string =>
    fur({
      ...plume,
      seed,
      box: [98 + dx, 244, 156 + dx, 306],
      where: (x, y) => body.edge(x, y) < -0.3 && y > 250,
      comb: comb([[[116 + dx, 248], [112 + dx, 272], [110 + dx, 304]], [[134 + dx, 246], [124 + dx, 276], [118 + dx, 306]], [[150 + dx, 250], [138 + dx, 280], [126 + dx, 306]]]),
      body,
      light: lightOf(body),
      tint: (x, y) => { const c = blend(blend(honey, tawny, clamp((y - 262) / 20)), umber, clamp((y - 284) / 16) * 0.5 + mottle(x / 5, y / 5) * 0.4); return [c[0] * dim, c[1] * dim, c[2] * dim]; },
      length: () => 9.6,
      gap: dim < 1 ? 3 : 2.3,
      slim: 1 / 6.6,
    });

  // ---- o penhasco e os sinais
  const rockN = fbm(81, 4);
  const edgePath = smooth(EDGE);
  const top = (x: number): number => {
    const i = Math.max(1, EDGE.findIndex(([a]) => a >= x));
    const [a, b] = [EDGE[i - 1]!, EDGE[i]!];
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  };
  const crag = stone({
    seed: 83,
    where: (x, y) => y > top(x) - 2,
    box: [-4, 316, 304, 424],
    form: (x, y) => {
      const lip = clamp(1 - (y - top(x)) / 12);
      return [(x - 150) / 210 + rockN(x / 30, y / 30) * 0.5, -lip * 1.1 + 0.1, 0.66];
    },
    suns: [{ dir: [0.66, -0.56, 0.46], color: [0.62, 0.67, 0.8] }, { dir: [-0.7, -0.4, 0.5], color: [0.15, 0.165, 0.2] }, { at: [104, 368, 30], reach: 34, color: [0.5, 0.29, 0.08] }],
    ambient: [0.036, 0.04, 0.05],
    tint: (x, y) => blend(linearOf('#6e7680'), linearOf('#565048'), 0.4 + rockN(x / 30, y / 30 + 5) * 0.8),
    cell: 44,
    tall: 1.1,
    tilt: 0.85,
    crack: 1,
    rough: 0.3,
    step: 1.8,
    haze: `${P}-junta`,
  });
  /** Os sinais antigos: espirais, marcas de garra e um círculo cortado. Nada que lembre letra. */
  const spiral = (cx: number, cy: number, rr: number): string => Array.from({ length: 29 }, (_, i) => { const a = i * 0.42; const k = (rr * i) / 28; return `${i ? 'L' : 'M'}${f(cx + Math.cos(a) * k)} ${f(cy + Math.sin(a) * k * 0.8)}`; }).join('');
  const clawMarks = (x: number, y: number): string => [-4, 0, 4].map((o) => `M${f(x + o - 2)} ${f(y - 6)}Q${f(x + o)} ${f(y)} ${f(x + o + 2.5)} ${f(y + 6)}`).join('');
  const marks = spiral(58, 368, 9) + clawMarks(80, 370) + 'M100 362a8 6 0 1 0 0.1 0M94 368h12M100 362v12' + clawMarks(124, 368) + spiral(146, 372, 8);
  const cut = (attrs: string): string => el(marks, `fill="none" stroke-linecap="round" ${attrs}`);
  const sinais =
    cut(`stroke="#ff8a1c" stroke-opacity=".3" stroke-width="6" filter="url(#${P}-b3)"`) +
    `<g filter="url(#${P}-gasto)">` +
    cut('stroke="#9aa8c2" stroke-opacity=".3" stroke-width="2" transform="translate(-.55 .6)"') +
    cut('stroke="#030303" stroke-width="2.3"') +
    cut(`stroke="#e07a18" stroke-width="1.1" transform="translate(-.25 .3)" filter="url(#${P}-b05)"`) +
    cut('stroke="#ffd890" stroke-width=".4" transform="translate(-.35 .42)"') +
    '</g>';

  const defs = `
${blurs(P)}
${zones.defs}${corner.defs}${dust.defs}
${linear(`${P}-ceu`, [0, 0], [0, 330], [[0, '#07090c'], [0.35, '#12171c'], [0.68, '#252d34'], [0.9, '#333c43'], [1, '#161b20']])}
${radial(`${P}-clarao`, [250, 210], 150, [[0, '#c4d2ff', 0.62], [0.3, '#8094c8', 0.3], [0.65, '#48587e', 0.1], [1, '#000000', 0]])}
${radial(`${P}-clarao-e`, [56, 190], 90, [[0, '#a8bce0', 0.26], [0.5, '#5a6a88', 0.1], [1, '#000000', 0]])}
${radial(`${P}-primaria`, [184, 44], 118, [[0, '#fff0b0'], [0.18, '#f8c04c'], [0.36, '#c47c24'], [0.6, '#744820'], [1, '#4a2d15']])}
${linear(`${P}-bico`, [92, 166], [84, 198], [[0, '#d8a444'], [0.45, '#b47826'], [1, '#4a2808']])}
${radial(`${P}-olho`, [109.8, 175.6], 3.2, [[0, '#fff2b0'], [0.4, '#ffbe34'], [1, '#a85a08']])}
${relief(`${P}-pena`, { soft: 1, height: 3.2, from: 325, elevation: 36, light: '#eaf0ff', diffuse: 1.6, ambient: 0.26, spec: 0.2, shine: 20, specColor: '#dfe8ff' })}
${relief(`${P}-pena-t`, { soft: 1, height: 3, from: 325, elevation: 40, light: '#dfe8ff', diffuse: 1.3, ambient: 0.3, spec: 0.08, shine: 18 })}
${relief(`${P}-bico-f`, { soft: 1.5, height: 5, from: 236, elevation: 38, light: '#f4f2f0', diffuse: 1.35, ambient: 0.2, spec: 0.36, shine: 30, specColor: '#eef2ff' })}
${relief(`${P}-queixo`, { soft: 0.9, height: 3, from: 240, elevation: 44, light: '#f4f2f0', diffuse: 1.2, ambient: 0.2, spec: 0.25, shine: 26, specColor: '#eef2ff' })}
${relief(`${P}-lingua`, { soft: 0.8, height: 2.6, from: 240, elevation: 44, light: '#ffffff', diffuse: 1.3, ambient: 0.2, spec: 0.6, shine: 24 })}
${relief(`${P}-osso`, { soft: 1, height: 3.4, from: 250, elevation: 42, light: '#ffffff', diffuse: 1.3, ambient: 0.24, spec: 0.2, shine: 16 })}
${relief(`${P}-escama`, { soft: 1.2, height: 4.4, from: 214, elevation: 42, light: '#fff4e0', diffuse: 1.35, ambient: 0.22, spec: 0.5, shine: 20, specColor: '#fff4dc', grain: { freq: '.5 .5', amount: 0.24, seed: 5 } })}
${relief(`${P}-escama-t`, { soft: 1.2, height: 4.4, from: 214, elevation: 42, light: '#e8ecf4', diffuse: 1.1, ambient: 0.16, spec: 0.2, shine: 20 })}
${relief(`${P}-garra`, { soft: 0.7, height: 3, from: 250, elevation: 40, light: '#eef4ff', diffuse: 1.6, ambient: 0.3, spec: 1, shine: 26, specColor: '#ffffff' })}
${grain(`${P}-pedra`, 325, 9, { freq: '.2 .34', bump: 0.75, octaves: 5 })}
<filter id="${P}-junta" filterUnits="userSpaceOnUse" x="-20" y="300" width="340" height="140" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".55"/></filter>
<filter id="${P}-subpelo" filterUnits="userSpaceOnUse" x="60" y="60" width="220" height="310" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="${P}-longe" filterUnits="userSpaceOnUse" x="-20" y="180" width="340" height="190" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".45"/></filter>
<filter id="${P}-gasto" filterUnits="userSpaceOnUse" x="40" y="350" width="126" height="40" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".28" numOctaves="3" seed="12" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale=".8" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".12" numOctaves="3" seed="31"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 6 0 0 -1.9" result="w"/><feComposite in="d" in2="w" operator="in"/></filter>
<filter id="${P}-nuvens" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="330" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .017" numOctaves="5" seed="37" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2 0 0 0 -.5" result="h0"/><feGaussianBlur in="h0" stdDeviation="2.2" result="h"/><feDiffuseLighting in="h" surfaceScale="34" diffuseConstant="1.2" lighting-color="#a4b0c4" result="d0"><fePointLight x="246" y="168" z="50"/></feDiffuseLighting><feGaussianBlur in="d0" stdDeviation="1.4" result="d"/><feColorMatrix in="d" type="matrix" values=".62 0 0 0 0  0 .64 0 0 .01  0 0 .68 0 .012  0 0 0 0 1" result="c"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 3 0 0 -.9" result="a"/><feComposite in="c" in2="a" operator="in"/></filter>
${fadeMask(`${P}-nuvens-m`, 0, 0, 300, 330, 0.06, 0.12)}
<filter id="${P}-nevoa" filterUnits="userSpaceOnUse" x="0" y="250" width="300" height="100" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .04" numOctaves="4" seed="15"/><feColorMatrix type="matrix" values="0 0 0 0 .5  0 0 0 0 .57  0 0 0 0 .66  0 2.6 0 0 -1"/></filter>
${fadeMask(`${P}-nevoa-m`, 0, 250, 300, 100, 0.1, 0.4)}
${linear(`${P}-face`, [0, 236], [0, 336], [[0, '#3c4650'], [0.5, '#262d34'], [1, '#161b20']])}
<clipPath id="${P}-penhasco"><path d="${edgePath}L312 430L-12 430Z"/></clipPath>`;

  // ---- a tempestade
  const strike = lightning(661, [[266, 108], [256, 120], [257, 138], [262, 152], [249, 160], [256, 176], [243, 188], [260, 206], [246, 222], [256, 232], [248, 248], [236, 258], [241, 268]], [[[257, 138], [248, 146], [242, 155]], [[262, 152], [270, 162], [278, 168], [290, 182]], [[256, 176], [248, 188], [243, 200]], [[246, 222], [238, 230], [232, 238], [214, 248]], [[256, 232], [262, 242], [272, 252]]], [1.05, 0.7]);
  const faint = lightning(662, [[40, 140], [49, 152], [48, 176], [58, 200], [61, 214], [67, 224], [63, 238], [70, 250]], [[[48, 176], [42, 188], [44, 200]], [[61, 214], [72, 222], [76, 234]]], [0.5, 0.25]);
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="330" filter="url(#${P}-nuvens)" mask="url(#${P}-nuvens-m)" opacity=".9"/>` +
    `<rect width="300" height="420" fill="url(#${P}-clarao)" style="mix-blend-mode:screen"/><rect width="300" height="420" fill="url(#${P}-clarao-e)" style="mix-blend-mode:screen"/>` + zones.body +
    el(faint, `fill="#8aa0d8" stroke="#8aa0d8" stroke-width="2.4" stroke-opacity=".4" filter="url(#${P}-b3)"`) + el(faint, 'fill="#dce6ff" fill-opacity=".7"') +
    el(strike, `fill="#7a94ff" fill-opacity=".9" stroke="#7a94ff" stroke-width="5" stroke-opacity=".5" filter="url(#${P}-b6)"`) +
    el(strike, `fill="#c0d0ff" stroke="#c0d0ff" stroke-width="1.8" stroke-opacity=".8" filter="url(#${P}-b1)"`) +
    el(strike, 'fill="#ffffff"');
  const rain = (n: number, y0: number, y1: number, l0: number, l1: number): string => Array.from({ length: n }, () => { const len = between(r, l0, l1); return `M${f(between(r, -20, 320))} ${f(between(r, y0, y1))}l${f(-len * 0.28)} ${f(len)}`; }).join('');
  const serra = [
    { seed: 3, top: [276, 258] as Pt, left: 70, right: 60, base: 344 },
    { seed: 8, top: [48, 252] as Pt, left: 78, right: 92, base: 340 },
    { seed: 6, top: [236, 280] as Pt, left: 60, right: 80, base: 346 },
    { seed: 11, top: [96, 282] as Pt, left: 60, right: 70, base: 344 },
  ]
    .map(peak)
    .map((p, i) => `<g filter="url(#${P}-longe)"><clipPath id="${P}-pico-${i}"><path d="${p.shape}"/></clipPath><g clip-path="url(#${P}-pico-${i})">${el(p.shape, `fill="url(#${P}-face)"`)}${el(p.shade, 'fill="#12171b"')}${el(p.rock, 'fill="#1c2329" fill-opacity=".8"')}${el(p.snow, 'fill="#3a4650" fill-opacity=".5"')}</g></g>`)
    .join('');
  const meio =
    serra + `<g mask="url(#${P}-nevoa-m)" opacity=".5"><rect y="250" width="300" height="100" filter="url(#${P}-nevoa)"/></g>` +
    el(rain(90, -10, 320, 8, 18), 'stroke="#a8b8d8" stroke-opacity=".13" stroke-width=".4"') +
    `<g clip-path="url(#${P}-penhasco)"><g filter="url(#${P}-pedra)">${crag}</g>` +
    `<ellipse cx="160" cy="331" rx="66" ry="7" fill="#020304" fill-opacity=".7" filter="url(#${P}-b3)"/><ellipse cx="210" cy="348" rx="34" ry="5" fill="#020304" fill-opacity=".6" filter="url(#${P}-b3)"/></g>` +
    el(edgePath, `fill="none" stroke="#dfe8ff" stroke-opacity=".5" stroke-width=".8" filter="url(#${P}-b05)"`) +
    corner.body + sinais;
  const fundo = group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio);

  const sombra = `<g fill="#020304" fill-opacity=".55" filter="url(#${P}-b3)"><ellipse cx="164" cy="324" rx="52" ry="4"/></g>`;
  const corpo =
    wing({ dx: -12, dy: -5, k: 0.95, far: true, seed: 7 }) +
    tailFur + tuftFur + talons(139.4, 318.6, 0.88, 0.46, '-t') + trouserFur(farLeg, 73, 26, 0.55) +
    lionFur + rimFur + pawFur + el(cleft, `fill="none" stroke="#0c0603" stroke-width=".9" stroke-opacity=".7" stroke-linecap="round" filter="url(#${P}-b05)"`) + el(claws, 'fill="#14100e"') +
    crest(true) + neckFur + talons(115.4, 319.6, 1, 0, '') + trouserFur(nearLeg, 74, 0, 1) +
    wing({ dx: 0, dy: 0, k: 1, far: false, seed: 9 }) + armFur;
  const detalhe = crest(false) + beak + skullFur + eye;
  const luz = `<g style="mix-blend-mode:screen"><ellipse cx="180" cy="62" rx="22" ry="34" transform="rotate(14 180 62)" fill="#ffb43c" fill-opacity=".32" filter="url(#${P}-b6)"/></g>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);
  const efeitos = `<g fill="#ffd27a">${motes(81, 50, 184, 62, 40, 50, 0.3, 1.1)}</g>` + el(rain(26, 120, 400, 18, 30), `stroke="#d8e2ff" stroke-opacity=".16" stroke-width=".6" filter="url(#${P}-b05)"`) + dust.body;
  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const grifo: CardSpec = {
  deck: 'bestiario',
  file: '06-grifo',
  key: '06',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'Um grifo de perfil, sentado na beira de um penhasco na tempestade, de asas erguidas, recortado por um relâmpago; sinais antigos acesos na rocha.',
  draw,
};
