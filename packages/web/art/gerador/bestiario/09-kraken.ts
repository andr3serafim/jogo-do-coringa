/**
 * Bestiário 9, o Kraken (faixa 4: colosso). Câmera na altura do mar, no meio da tempestade. O manto cor de vinho sobe atrás de um galeão
 * adernado, maior que ele; o olho gigante, de pupila em fenda, encara de lado; o bico de papagaio abre na linha d'água. Quatro tentáculos com
 * ventosas: um enrola o mastro principal, um abraça o casco, um sobe à direita com a ponta em espiral e um sai da onda da frente. O bicho é um
 * corpo só em massas (`pelo.ts`) com a pele molhada de `molhado.ts`: a luz é a do raio, entre o navio e o manto, e o verde do mar volta por baixo.
 */
import { between, blurs, f, fadeMask, group, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { at, calm, el, film, linear, mix, move, radial, ramp, relief, ribbon, spine, type Matrix } from '../egito/comum.ts';
import { bulk, limb, linearOf, mass, within, type Part, type Vec } from '../pelo.ts';
import { armPart, hide, leather, nearest, oval, streak, suckers, warts, wetLight, type Arm, type WetLamp } from '../molhado.ts';

const P = 'b09';
/** O meio do raio, de onde vem a luz da carta. */
const STRIKE: Vec = [160, 146, 96];
const EYE: Pt = [212, 247];

/** As luzes, em cor linear: o raio, o céu de chumbo, o mar que devolve verde por baixo e a brasa do olho nas pálpebras. */
const LAMPS: WetLamp[] = [
  { at: STRIKE, color: [4.4, 3.8, 3.8], reach: 90, wrap: 0.1, tight: 1.15, gloss: 0.8, shine: 44, glint: [2.6, 3, 3.6], shadow: 0.88 },
  { dir: [-0.1, -0.9, 0.42], color: [0.3, 0.3, 0.38], wrap: 0.25, gloss: 0.16, shine: 22, glint: [0.3, 0.42, 0.56], shadow: 0.4 },
  { dir: [0.62, -0.74, 0.12], color: [0.8, 0.56, 0.76], wrap: 0, tight: 3.4, gloss: 0.12, shine: 20, shadow: 0.3 },
  { at: [128, 392, 118], color: [0.08, 0.95, 0.74], reach: 46, wrap: 0, tight: 1.5, gloss: 0.35, shine: 18, shadow: 0.5 },
  { at: [EYE[0], EYE[1] + 2, 104], color: [2.2, 0.8, 0.08], reach: 13, wrap: 0.2, gloss: 0.3, shadow: 0 },
];
const AMBIENT: Vec = [0.25, 0.17, 0.2];

const make = (pts: Pt[], w: (u: number) => number, z: (u: number) => number, n = 150): Arm => ({ ks: spine(pts, n), w, z });
const ARMS: Arm[] = [
  // Sobe à direita, a ponta enrolada em espiral.
  make([[246, 358], [241, 300], [254, 250], [263, 202], [256, 170], [238, 160], [225, 171], [231, 184], [242, 182], [241, 174]], ramp([[0, 15], [0.35, 12.4], [0.62, 8.4], [0.8, 4.8], [0.93, 2.3], [1, 0.35]]), () => 84),
  // Enrola o mastro principal: sobe junto do casco, cruza a vela pela frente e a ponta dá a volta por trás do mastro, acima da verga.
  make([[146, 352], [157, 302], [160, 258], [139, 221], [108, 204], [83, 190], [73, 171], [78, 154], [92, 148], [105, 155], [106, 168], [97, 174], [91, 168]], ramp([[0, 14], [0.28, 12], [0.55, 8.4], [0.76, 4.8], [0.92, 2.3], [1, 0.35]]), () => 96),
  // Abraça o casco pela frente.
  make([[240, 356], [208, 331], [160, 316], [110, 319], [77, 307], [66, 290], [74, 275], [86, 278], [84, 286]], ramp([[0, 15], [0.35, 11.4], [0.7, 6.6], [0.9, 2.8], [1, 0.35]]), () => 104),
  // Sai da onda da frente, à esquerda.
  make([[122, 440], [100, 384], [70, 347], [41, 322], [27, 294], [33, 273], [45, 269], [50, 278], [44, 284]], ramp([[0, 20], [0.3, 14.6], [0.62, 8.6], [0.85, 4], [0.95, 2], [1, 0.35]]), () => 124),
];
/** Para onde olha a face das ventosas, em graus, ao longo de cada tentáculo: ele torce, e elas passam da borda para a frente (no do mastro,
 * para o lado de dentro da volta, o que agarra). */
const TURN = [
  ramp([[0, 40], [0.3, 62], [0.6, 48], [0.8, 74], [1, 80]]),
  ramp([[0, -66], [0.28, -52], [0.44, -44], [0.6, 40], [0.76, 58], [1, 74]]),
  ramp([[0, 30], [0.25, 58], [0.6, 44], [1, 72]]),
  ramp([[0, -44], [0.3, -62], [0.6, -46], [0.85, -70], [1, -80]]),
];

/** O contorno do manto, com o alto caroçudo; a parte de baixo entra na onda. */
const MANTLE: Pt[] = [[146, 360], [150, 322], [153, 292], [156, 262], [161, 238], [170, 216], [181, 200], [194, 188], [206, 184], [217, 175], [231, 170], [244, 172], [256, 166], [270, 166], [282, 173], [296, 176], [310, 188], [324, 214], [326, 360]];

function draw() {
  const r = rng(9090);
  const zones = calm(P, '#03080a', 0.9);
  const grain = film(`${P}-grao`, 29, 0.1);

  // ---- o corpo: a cúpula do manto, as bossas, a testa sobre o olho, as pálpebras e a bolsa do bico
  const mantleParts: Part[] = [
    mass([256, 252, -14], [98, 84, 74]),
    mass([222, 198, 18], [32, 22, 28], -24),
    mass([276, 196, 12], [38, 24, 32], 14),
    mass([212, 250, 34], [36, 32, 36]),
    limb([[180, 246, 58, 6], [194, 229, 70, 8.6], [214, 220, 76, 9.6], [234, 226, 72, 8.4], [246, 240, 60, 6]]),
    limb([[186, 254, 60, 5], [198, 268, 66, 6.4], [214, 273, 68, 6.8], [230, 268, 64, 6], [242, 254, 58, 4.6]]),
    limb([[176, 276, 46, 7], [196, 272, 58, 8], [218, 280, 56, 8.6], [230, 296, 48, 9], [226, 314, 44, 9]]),
    mass([252, 322, 14], [82, 52, 50]),
  ];
  const twist = (pts: Pt[], width: number, depth: number) => ({ line: pts, width, depth });
  const mantle = bulk(mantleParts, {
    join: 12,
    fold: 8,
    creases: [
      twist([[244, 232], [260, 214], [284, 204], [304, 206]], 3.6, 15),
      twist([[250, 246], [272, 240], [296, 246], [312, 258]], 3.6, 15),
      twist([[246, 262], [264, 270], [286, 284], [304, 304]], 3.2, 9),
      twist([[178, 232], [192, 212], [212, 200], [234, 200], [246, 214]], 3.4, 15),
      twist([[196, 196], [214, 186], [232, 186]], 3, 11),
      twist([[172, 252], [168, 268], [166, 284]], 3, 9),
      twist([[242, 184], [262, 180], [284, 186]], 3, 11),
    ],
  });
  const armBulk = ARMS.map((a) => bulk([armPart(a)], { join: 2, fold: 3 }));
  const everyone = bulk([...mantleParts, ...ARMS.slice(0, 3).map(armPart)], { join: 4 });
  const mantleLight = wetLight(mantle, LAMPS, AMBIENT, everyone);
  const armLight = ARMS.map((_, i) => wetLight(armBulk[i]!, LAMPS, AMBIENT, i === 3 ? armBulk[3]! : everyone));

  // ---- a cor da pele: vinho em manchas, mais clara e rosada na face das ventosas
  const wine = linearOf('#8a1e38');
  const deep = linearOf('#430a1e');
  const rose = linearOf('#a83a4c');
  const pale = linearOf('#cf9284');
  const blend = (a: Vec, b: Vec, k: number): Vec => {
    const t = Math.min(1, Math.max(0, k));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  const mottle = (x: number, y: number, k: number): number => Math.sin(x * 0.19 * k + Math.sin(y * 0.13 * k + 1.3) * 2.1) * Math.sin(y * 0.21 * k + Math.sin(x * 0.11 * k) * 1.8);
  const skinTint = (x: number, y: number): Vec => {
    const m = mottle(x, y, 1) * 0.7 + mottle(x + 40, y, 2.3) * 0.5;
    return m > 0 ? blend(wine, rose, m * 0.55) : blend(wine, deep, -m * 0.95);
  };
  const mantleTint = (x: number, y: number): Vec => blend(skinTint(x, y), deep, 0.16 + 0.26 * Math.min(1, Math.max(0, (x - 208) / 50)));
  const armTint = (i: number) => (x: number, y: number): Vec => {
    const { k, side } = nearest(ARMS[i]!, x, y);
    const th = (Math.asin(Math.min(1, Math.max(-1, side))) * 180) / Math.PI;
    const d = Math.abs(th - TURN[i]!(k.u));
    const c = blend(skinTint(x, y), pale, 0.72 * Math.min(1, Math.max(0, (46 - d) / 16)));
    // O da direita fica na frente da cabeça: mais claro que ela.
    return i === 0 ? [c[0] * 1.35, c[1] * 1.35, c[2] * 1.3] : c;
  };

  // ---- a pele de cada peça
  const outline = smooth(MANTLE, true, 0.9);
  const mantleSkin =
    hide({
      outline,
      clip: `${P}-manto-c`,
      where: (x, y) => [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].some(([a, b]) => within(MANTLE, x + a!, y + b!)),
      box: [142, 160, 304, 352],
      step: 3.2,
      light: mantleLight,
      tint: mantleTint,
      haze: `${P}-junta`,
      grain: `${P}-couro-m`,
    }) +
    warts({ seed: 91, box: [150, 164, 300, 326], gap: 7, size: [0.55, 1.35], where: (x, y) => within(MANTLE, x, y) && mantle.edge(x, y) < -4 && Math.hypot((x - EYE[0]) / 30, (y - EYE[1]) / 24) > 1 && Math.hypot((x - 198) / 26, (y - 297) / 22) > 1, light: mantleLight, tint: mantleTint });
  const ribbons = ARMS.map((a) => ribbon(a.ks.filter((_, i) => i % 2 === 0 || i === a.ks.length - 1), a.w));
  const toLight = (p: Vec): Vec => [STRIKE[0] - p[0], STRIKE[1] - p[1], STRIKE[2] - p[2] + 60];
  const armSkin = (i: number, from = 0, to = 1): string => {
    const a = ARMS[i]!;
    const part: Arm = { ...a, ks: a.ks.filter((k) => k.u >= from && k.u <= to) };
    const xs = part.ks.map((k) => k.p[0]);
    const ys = part.ks.map((k) => k.p[1]);
    const box = [Math.min(...xs) - 22, Math.min(...ys) - 22, Math.max(...xs) + 22, Math.min(424, Math.max(...ys) + 22)] as const;
    const inside = (x: number, y: number, pad: number): boolean => part.ks.some((k) => Math.hypot(k.p[0] - x, k.p[1] - y) < a.w(k.u) + pad);
    const tint = armTint(i);
    const band = (x: number, y: number): number => {
      const { k, side } = nearest(a, x, y);
      return Math.abs((Math.asin(Math.min(1, Math.max(-1, side))) * 180) / Math.PI - TURN[i]!(k.u));
    };
    const tag = `${i}${from ? 'b' : ''}`;
    return (
      hide({ outline: from || to < 1 ? ribbon(part.ks, a.w) : ribbons[i]!, clip: `${P}-braco-${tag}`, where: (x, y) => inside(x, y, 1.6), box, step: 2.35, light: armLight[i]!, tint, haze: `${P}-junta-1`, grain: `${P}-couro-${i === 3 || i === 2 ? 'e' : 'd'}` }) +
      warts({ seed: 95 + i, box, gap: 4.9, size: [0.35, 0.85], where: (x, y) => inside(x, y, -1.6) && band(x, y) > 52, light: armLight[i]!, tint }) +
      el(streak(part, { seed: 910 + i, toLight, width: 0.055, seen: (_, p) => (armLight[i]!(p[0], p[1]).diffuse[0] > 0.6 ? 1 : 0) }), 'fill="#f0f4ff" fill-opacity=".55"') +
      suckers(part, { turn: TURN[i]!, light: armLight[i]!, rim: linearOf('#f0bcb0'), cup: linearOf('#8a2c48'), seed: 920 + i, from: i === 3 ? 0.1 : 0.05 })
    );
  };

  /** Um risco de brilho que nasce e morre em ponta. */
  const gleam = (pts: Pt[], w: number): string => el(ribbon(spine(pts, 14), (u) => w * Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, u)))), `fill="#f6f8ff" fill-opacity=".85" filter="url(#${P}-b03)"`);

  // ---- o olho: globo molhado no fundo da órbita, íris de brasa com fibras, fenda deitada e duas pálpebras grossas
  const OPEN = 'M188.6 249C194 237 204 231 215 231C226 231 233.4 237 237 245.4C232 257 223 263.4 211.6 263.4C201 263.4 193 257.6 188.6 249Z';
  let fibres = '';
  let glow = '';
  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * Math.PI * 2 + between(r, -0.04, 0.04);
    const [k0, k1] = [between(r, 0.26, 0.56), between(r, 0.62, 0.96)];
    const line = `M${f(213 + Math.cos(a) * 18 * k0)} ${f(247 + Math.sin(a) * 15.4 * k0)}L${f(213 + Math.cos(a + 0.05) * 18 * k1)} ${f(247 + Math.sin(a + 0.05) * 15.4 * k1)}`;
    if (i % 2) fibres += line;
    else glow += line;
  }
  const lid = (pts: Pt[], w: number, fill: string): string => el(ribbon(spine(pts, 26), (u) => w * Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, u))) ** 0.55), `fill="${fill}" filter="url(#${P}-carne)"`);
  const eye =
    el('M184 250C190 234 202 227 215 227C229 227 238 235 241.6 245C236 261 225 268.6 211 268.6C198 268.6 189 260 184 250Z', `fill="#12020a" fill-opacity=".85" filter="url(#${P}-b1)"`) +
    `<clipPath id="${P}-olho-c"><path d="${OPEN}"/></clipPath><g clip-path="url(#${P}-olho-c)">` +
    el(OPEN, 'fill="#2a0a08"') +
    `<ellipse cx="213" cy="247" rx="19.4" ry="16.6" fill="url(#${P}-iris)"/>` +
    el(fibres, 'fill="none" stroke="#7a2a04" stroke-width=".5" stroke-opacity=".6"') +
    el(glow, 'fill="none" stroke="#ffe680" stroke-width=".4" stroke-opacity=".6"') +
    `<ellipse cx="213" cy="247" rx="18.6" ry="15.8" fill="none" stroke="#240804" stroke-width="2.6" stroke-opacity=".85" filter="url(#${P}-b05)"/>` +
    el('M197 248C201.6 243 207 245.4 213 244.2C219 243 225 242.4 229.6 246C224.6 251.2 219 249.6 213 250.8C207 252 201.4 252.4 197 248Z', `fill="#ffcf4a" fill-opacity=".8" filter="url(#${P}-b05)" transform="translate(0 .4)"`) +
    el('M198 248C202.4 244 207.4 246 213 244.9C218.6 243.8 224.4 243.4 228.4 246.2C224 250.4 218.8 249 213 250.1C207.4 251.2 202 251.4 198 248Z', 'fill="#070103"') +
    // A sombra da pálpebra de cima no globo, e o raio refletido na água do olho.
    el('M186 250C192 234 204 227 215 227C228 227 236 235 240 246C233 239.6 224 237 214 237.4C204 238 195 242.6 186 250Z', `fill="#0a0104" fill-opacity=".72" filter="url(#${P}-b1)"`) +
    el('M203.6 236.6L206.4 239.4L204.6 241L208 245.4L203.4 241.6L205 240Z', 'fill="#ffffff" fill-opacity=".95"') +
    el('M200 238.6C197.6 240.4 195.8 243 195 245.6C197.4 244.8 199.6 242.4 201.6 240Z', `fill="#eaf4ff" fill-opacity=".75" filter="url(#${P}-b05)"`) +
    el('M203 259.6C209 262 219 261.6 226 257', `fill="none" stroke="#ffe0a0" stroke-width="1.1" stroke-opacity=".5" stroke-linecap="round" filter="url(#${P}-b05)"`) +
    `</g><g filter="url(#${P}-couro-d)">` +
    lid([[176, 238], [190, 225], [206, 217], [222, 216], [238, 221], [249, 231]], 2.2, '#5e1426') +
    lid([[181, 254], [190, 240.4], [203, 231], [216, 228.4], [230, 232.4], [240, 243.6], [244, 252]], 4.4, '#7e1c32') +
    lid([[184, 252], [193, 261], [205, 266.4], [217, 266], [230, 260], [240, 247]], 3.3, '#741a2e') +
    lid([[178, 246], [190, 231.6], [204, 223], [219, 221], [234, 226], [245, 238]], 2.8, '#641426') +
    lid([[186, 263], [198, 271.4], [213, 273.6], [228, 269.4], [240, 259]], 2.3, '#5a1224') +
    '</g>' +
    gleam([[192.6, 251], [196.4, 257.6], [201.4, 261.4], [208, 263]], 0.5) +
    gleam([[213, 263.8], [218, 263.2], [223, 261]], 0.35) +
    `<ellipse cx="213" cy="247" rx="30" ry="24" fill="#ffa030" fill-opacity=".16" filter="url(#${P}-b6)" style="mix-blend-mode:screen"/>`;

  // ---- o bico, de perfil para o navio: as dobras da pele em volta, a goela escura e as duas lâminas de chifre, que abrem na ponta e
  // fecham na dobra, atrás do tentáculo; a de cima desce em gancho por fora da de baixo
  const B: Matrix = [0.82, 0, 0, 0.86, 33.6, 43.6];
  const horn = (d: string, attrs: string): string => el(move(d, B), attrs);
  const shine = (pts: Pt[], w: number): string => gleam(pts.map((p) => at(B, p)), w);
  const UPPER = 'M234 275.6C224 271.8 211 271.4 201.6 275.8C191 280.8 184 290.6 181.4 310C184.6 302 188 297 192.8 293.6L195.8 297.6L199.4 291.8C209 291.2 222 294.4 234 299.4Z';
  const LOWER = 'M234 301.6C223 301.6 213.4 303 205.4 306.2L201.4 305L193.4 300.4C193.8 306.4 196.8 311.6 202 315C211 320.6 223 321 234 319Z';
  const beak =
    // A pele afunda em volta: sem anel, para não parecer outra pálpebra.
    horn('M238 268C214 264 194 268 183 280C174 291 173 309 181 320C195 331 220 331 238 326Z', `fill="#0d0207" fill-opacity=".72" filter="url(#${P}-b2)"`) +
    horn('M234 281C214 284 200 288 192 297C194 306 204 312 234 310Z', `fill="#0a0205" filter="url(#${P}-b05)"`) +
    horn('M234 291C219 290 210 292 205 297C206 303 212 306 234 304Z', `fill="#6a141e" filter="url(#${P}-b2)"`) +
    horn(LOWER, `fill="url(#${P}-chifre-b)" filter="url(#${P}-chifre)"`) +
    horn(UPPER, `fill="#060103" fill-opacity=".8" transform="translate(1 3)" filter="url(#${P}-b1)"`) +
    horn(UPPER, `fill="url(#${P}-chifre-c)" filter="url(#${P}-chifre)"`) +
    horn('M230 274.6C226 281 225.6 288 227 296M223 273C218 279.4 216.6 287 217.8 293.4M214.6 272.6C208.6 279 206.8 286 207.2 291.8M206 274.4C199.6 280.4 197 286.6 196.8 293M197 278.4C191.6 284 189 290 187.8 297M222 320C219.4 314.4 219 309 220 302.6M212 318.4C209.4 314 208.8 309.8 209.6 305.4', `fill="none" stroke="#0c0302" stroke-width=".9" stroke-opacity=".5" filter="url(#${P}-b05)"`) +
    shine([[183, 301], [186, 290.4], [192, 282.6], [201.6, 277.2]], 0.9) +
    shine([[205, 276.2], [213, 274.4], [224, 275]], 0.4) +
    shine([[195.2, 304.6], [198.6, 310], [205, 314]], 0.5) +
    `<g filter="url(#${P}-couro-d)">${[[234, 28], [229.4, 27], [224.8, 26]].map(([x, h], i) => lid([[x! + 4, 298 - h!], [x! + 0.4, 298 - h! * 0.62], [x! - 0.8, 298], [x! + 0.4, 298 + h! * 0.62], [x! + 4, 298 + h!]], 3.7, ['#5e1426', '#6c182c', '#7e1e34'][i]!)).join('')}</g>`;

  // ---- o galeão, em coordenadas dele, adernado para a esquerda
  const tilt = (-9 * Math.PI) / 180;
  const [tc, ts] = [Math.cos(tilt), Math.sin(tilt)];
  const S: Matrix = [tc, ts, -ts, tc, 110 - (tc * 110 - ts * 290), 290 - (ts * 110 + tc * 290)];
  const sm = (d: string): string => move(d, S);
  const sheer = (t: number): Pt => [26 + t * 166, 262 + 9 * Math.sin(Math.PI * Math.min(1, t * 1.05)) - 6 * t ** 4];
  const keel = (t: number): Pt => [44 + t * 138, 284 + 26 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.86)) ** 0.6];
  const hullAt = (t: number, v: number): Pt => {
    const [a, b] = [sheer(t), keel(t)];
    return [a[0] + (b[0] - a[0]) * Math.max(0, v) ** 1.3, a[1] + (b[1] - a[1]) * v];
  };
  const plate = (t0: number, t1: number, v0: number, v1: number, n = 7): string => {
    const up = Array.from({ length: n }, (_, i) => hullAt(t0 + ((t1 - t0) * i) / (n - 1), v0));
    const dn = Array.from({ length: n }, (_, i) => hullAt(t1 - ((t1 - t0) * i) / (n - 1), v1));
    return [...up, ...dn].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z';
  };
  const hull = plate(0, 1, -0.02, 1, 16);
  const planks = ['', '', ''];
  const ROWS = 9;
  for (let j = 0; j < ROWS; j++) {
    let t = 0;
    while (t < 1) {
      const e = Math.min(1, t + between(r, 0.16, 0.34));
      planks[Math.floor(r() * 3)] += plate(t + 0.002, e < 0.94 ? e - 0.002 : 1, j / ROWS + 0.004, (j + 1) / ROWS - 0.006);
      t = e < 0.94 ? e : 1;
    }
  }
  const ports = [0.16, 0.29, 0.42, 0.55, 0.68].map((t) => plate(t, t + 0.036, 0.3, 0.47, 2));
  const spar = (a: Pt, b: Pt, w0: number, w1 = w0): string => el(sm(ribbon(spine([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], 6), (u) => w0 + (w1 - w0) * u)), `fill="#4a3020" filter="url(#${P}-pau)"`);
  // A vela: enfunada, com a barra de baixo em trapos, as costuras e a sombra das dobras.
  const sail = (seed: number, x0: number, x1: number, y0: number, y1: number, belly: number): string => {
    const q = rng(seed);
    const rag: string[] = [];
    const n = 9;
    for (let i = n; i >= 0; i--) {
      const u = i / n;
      const x = x0 - 3 + (x1 - x0 + 6) * u;
      const y = y1 + 5 * Math.sin(Math.PI * u) + (i % 2 ? between(q, -10, -2) : between(q, -1, 5));
      rag.push(`${f(x + between(q, -1.6, 1.6))} ${f(y)}`);
    }
    const shape = `M${x0} ${y0}Q${f((x0 + x1) / 2)} ${f(y0 + 4)} ${x1} ${y0}C${f(x1 + belly)} ${f(y0 + (y1 - y0) * 0.35)} ${f(x1 + belly * 0.7)} ${f(y0 + (y1 - y0) * 0.8)} ${rag[0]}L${rag.slice(1).join('L')}C${f(x0 - belly * 0.7)} ${f(y0 + (y1 - y0) * 0.8)} ${f(x0 - belly * 0.4)} ${f(y0 + (y1 - y0) * 0.35)} ${x0} ${y0}Z`;
    let seams = '';
    let folds = '';
    for (let i = 1; i < 5; i++) {
      const x = x0 + ((x1 - x0) * i) / 5;
      const o = (i - 2.5) * 0.9;
      seams += `M${f(x)} ${f(y0 + 2)}C${f(x + o)} ${f(y0 + 12)} ${f(x + o * 1.4)} ${f(y1 - 14)} ${f(x + o)} ${f(y1 - 6)}`;
      folds += `M${f(x + between(q, -3, 3))} ${f(y0 + 2)}C${f(x + between(q, -5, 5))} ${f(y0 + 10)} ${f(x + between(q, -6, 6))} ${f(y1 - 16)} ${f(x + between(q, -7, 7))} ${f(y1 - 8)}`;
    }
    const [hx, hy] = [x0 + (x1 - x0) * between(q, 0.55, 0.7), y0 + (y1 - y0) * 0.4];
    return (
      el(sm(shape), `fill="url(#${P}-vela)" filter="url(#${P}-pano)"`) +
      el(sm(folds), `fill="none" stroke="#14181a" stroke-width="2.6" stroke-opacity=".42" stroke-linecap="round" filter="url(#${P}-b1)"`) +
      el(sm(seams), 'fill="none" stroke="#2a2a28" stroke-width=".4" stroke-opacity=".6"') +
      el(sm(`M${f(hx)} ${f(hy)}L${f(hx + 2.6)} ${f(hy + 2)}L${f(hx + 1.6)} ${f(hy + 5)}L${f(hx + 2.4)} ${f(hy + 9)}L${f(hx - 0.8)} ${f(hy + 5.6)}L${f(hx - 2.2)} ${f(hy + 2.6)}Z`), 'fill="#131c20"')
    );
  };
  // As enxárcias: os cabos que descem do mastro para a amurada, com os degraus.
  const shroud = (top: Pt, l: number, rr: number, base: number): string => {
    let d = '';
    for (let i = 0; i < 4; i++) d += `M${top[0]} ${top[1]}L${f(l + ((rr - l) * i) / 3)} ${base}`;
    for (let i = 3; i < 13; i++) {
      const u = i / 13;
      const y = top[1] + (base - top[1]) * u;
      d += `M${f(top[0] + (l - top[0]) * u)} ${f(y)}L${f(top[0] + (rr - top[0]) * u)} ${f(y)}`;
    }
    return el(sm(d), 'fill="none" stroke="#0c0a0a" stroke-width=".55" stroke-opacity=".85"');
  };
  const rail = Array.from({ length: 27 }, (_, i) => {
    const [x, y] = sheer(0.02 + i * 0.0285);
    return `M${f(x)} ${f(y)}V${f(y - 5)}`;
  }).join('');
  const railTop = Array.from({ length: 27 }, (_, i) => {
    const [x, y] = sheer(0.02 + i * 0.0285);
    return `${i ? 'L' : 'M'}${f(x)} ${f(y - 5)}`;
  }).join('');
  const CASTLE = 'M148 268L152 254L155 252L157 242L186 236L190 239L188 262C187 270 185 276 181 280L148 276Z';
  const windows = [[162, 247], [168, 245.9], [174, 244.8], [180, 243.7], [164, 259], [170.6, 258], [177.2, 257]].map(([x, y]) => `M${x} ${y}L${f(x! + 3.6)} ${f(y! - 0.7)}V${f(y! + 4.6)}L${x} ${f(y! + 5.3)}Z`).join('');
  const sails = sail(71, 60, 92, 188, 220, 3) + sail(72, 131, 162, 198, 226, 3) + sail(73, 88, 136, 202, 240, 4);
  const topSail = sail(74, 95, 130, 160, 196, 3);
  // O mastro acima da verga e o cesto da gávea: por cima do tentáculo que dá a volta nele.
  const mastTop = spar([112, 159.6], [112, 133], 1.7, 1.2) + el(sm('M106 141H118L116.6 146.6H107.4Z'), `fill="#4a3020" filter="url(#${P}-pau)"`);
  const ship =
    spar([76, 270], [76, 163], 1.9, 1.1) + spar([146, 268], [146, 174], 1.9, 1.1) + spar([112, 272], [112, 133], 2.5, 1.2) +
    spar([30, 263], [6, 250], 1.5, 0.7) +
    shroud([76, 178], 58, 94, 266) + shroud([146, 188], 132, 160, 262) + shroud([112, 152], 92, 132, 268) +
    el(sm('M76 164L10 251M112 138L76 166M146 176L112 200M146 176L186 237'), 'fill="none" stroke="#0c0a0a" stroke-width=".5" stroke-opacity=".9"') +
    el(sm('M112 132C117 134 121 131 127 134.4C122 137.6 118 137 112 139.4Z'), `fill="#a81e22" filter="url(#${P}-pano)"`) +
    topSail + spar([92, 160], [133, 160], 1.2) + sails +
    spar([57, 187], [95, 187], 1.2) + spar([128, 197], [165, 197], 1.2) + spar([84, 201], [140, 201], 1.4) +
    // O casco: o fundo escuro, as tábuas, as portinholas acesas, as cintas e a amurada.
    el(sm(hull), 'fill="#0c0705"') +
    planks.map((d, i) => el(sm(d), `fill="${['#5c3a22', '#4c2e1a', '#6c4428'][i]}" filter="url(#${P}-tabua)"`)).join('') +
    [0.21, 0.56].map((v) => el(sm(plate(0, 1, v, v + 0.055, 16)), `fill="#6e4a2e" filter="url(#${P}-pau)"`)).join('') +
    el(sm(hull), `fill="url(#${P}-casco)"`) +
    el(sm(ports.join('')), 'fill="#050303"') + el(sm(ports.slice(1).join('')), `fill="#ff9a30" fill-opacity=".85" filter="url(#${P}-b05)"`) +
    ports.map((d) => el(sm(d), 'fill="none" stroke="#2a180e" stroke-width=".8"')).join('') +
    // Os cadastes da proa e da popa fecham as pontas das tábuas.
    el(sm(ribbon(spine([hullAt(0, -0.06), hullAt(0.004, 0.4), hullAt(0.01, 0.98)], 9), () => 1.9)), `fill="#5a3a22" filter="url(#${P}-pau)"`) +
    el(sm(ribbon(spine([hullAt(1, 0.1), hullAt(1, 0.5), hullAt(0.99, 1)], 9), () => 2)), `fill="#5a3a22" filter="url(#${P}-pau)"`) +
    el(sm(CASTLE), `fill="#7c4c28" filter="url(#${P}-parede)"`) +
    [[[149, 257.4], [189.6, 251]], [[156, 243.4], [190.6, 236.4]], [[147, 270], [186.4, 266]]].map(([a, b]) => spar(a as unknown as Pt, b as unknown as Pt, 1.3)).join('') +
    el(sm([158, 163, 168, 173, 178, 183, 188].map((x) => `M${x} ${f(236.6 - (x - 158) * 0.2)}V${f(242 - (x - 158) * 0.2)}`).join('')), 'fill="none" stroke="#5a3a24" stroke-width="1.1"') + spar([155, 237], [190.4, 230], 1) +
    el(sm('M185 231V225.6'), 'fill="none" stroke="#1a100a" stroke-width="1"') + el(sm('M182.8 226L183.4 220.6L185 218.6L186.6 220.6L187.2 226Z'), `fill="url(#${P}-janela)" stroke="#1a100a" stroke-width=".8"`) +
    el(sm(windows), 'fill="#1a0c06" stroke="#1a0c06" stroke-width="1.2"') + el(sm(windows), `fill="url(#${P}-janela)"`) +
    el(sm(rail), 'fill="none" stroke="#3a2416" stroke-width=".9"') + el(sm(railTop), 'fill="none" stroke="#7a5436" stroke-width="1.4"') +
    `<ellipse cx="173.6" cy="213" rx="7" ry="7" fill="#ffa040" fill-opacity=".55" filter="url(#${P}-b3)" style="mix-blend-mode:screen"/>`;
  // A sombra dos tentáculos no navio (a luz vem do alto, à direita).
  const onShip =
    `<clipPath id="${P}-navio-c"><path d="${sm(hull)}"/><path d="${sm(CASTLE)}"/><path d="${sm('M84 200H140L144 240H82Z')}"/></clipPath>` +
    `<g clip-path="url(#${P}-navio-c)"><g transform="translate(-5 4)" fill="#020203" fill-opacity=".62" filter="url(#${P}-b2)">${el(ribbons[1]!, '')}${el(ribbons[2]!, '')}</g></g>`;

  // ---- a tempestade: o céu, as nuvens acesas pelo raio e o raio
  const TRUNK: Pt[] = [[171, 13], [164, 36], [171, 54], [157, 88], [165, 106], [155, 140], [160, 170], [157, 196], [147, 236]];
  const jag = (pts: readonly Pt[], n: number, amp: number): Pt[] => {
    let line = [...pts];
    for (let k = 0; k < n; k++) {
      line = line.flatMap((p, i): Pt[] => {
        const q = line[i + 1];
        if (!q) return [p];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const t = between(r, 0.35, 0.65);
        const d = between(r, -1, 1) * l * amp;
        return [p, [p[0] + (q[0] - p[0]) * t - ((q[1] - p[1]) / l) * d, p[1] + (q[1] - p[1]) * t + ((q[0] - p[0]) / l) * d]];
      });
    }
    return line;
  };
  const vein = (pts: readonly Pt[], w0: number, w1: number): string => {
    const side = (s: number): string[] => pts.map((p, i) => {
      const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const w = (w0 + ((w1 - w0) * i) / (pts.length - 1)) * s;
      return `${f(p[0] - ((b[1] - a[1]) / l) * w)} ${f(p[1] + ((b[0] - a[0]) / l) * w)}`;
    });
    return `M${[...side(1), ...side(-1).reverse()].join('L')}Z`;
  };
  const trunkLine = jag(TRUNK, 3, 0.16);
  const forks: Pt[][] = [[[171, 54], [181, 70], [178, 84], [190, 100]], [[157, 88], [146, 100], [148, 112], [138, 124]], [[165, 106], [178, 120], [180, 134], [196, 150], [198, 162]], [[155, 140], [168, 156], [170, 168], [182, 182]], [[160, 170], [149, 182], [150, 192]], [[180, 134], [176, 146], [184, 158]]];
  const strike = vein(trunkLine, 1, 0.6) + forks.map((p, i) => vein(jag(p, 3, 0.18), i === 2 ? 0.55 : 0.4, 0.1)).join('');
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="262" filter="url(#${P}-nuvens)" mask="url(#${P}-nuvens-m)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-clarao)" style="mix-blend-mode:screen"/>` +
    `<rect width="300" height="420" fill="url(#${P}-calmo-v)"/><rect width="300" height="420" fill="url(#${P}-calmo-m)"/>` +
    el(strike, `fill="#5a90ff" fill-opacity=".9" stroke="#5a90ff" stroke-width="5" stroke-opacity=".5" filter="url(#${P}-b6)"`) +
    el(strike, `fill="#a8ccff" stroke="#a8ccff" stroke-width="1.8" stroke-opacity=".8" filter="url(#${P}-b1)"`) +
    el(strike, 'fill="#ffffff"');

  // ---- o mar: as ondas de longe, em fileiras, cada uma com a crista acesa e o cavado escuro
  const crest = (y: number, amp: number, len: number, seed: number): Pt[] => {
    const q = rng(seed);
    const ph = between(q, 0, 6);
    return Array.from({ length: 26 }, (_, i): Pt => {
      const x = -10 + i * 12.8;
      const s = Math.sin(x / len + ph);
      return [x, y - amp * (Math.abs(s) ** 0.7 * Math.sign(s)) - amp * 0.4 * Math.sin(x / (len * 0.41) + ph * 2)];
    });
  };
  const roller = (y: number, amp: number, len: number, seed: number, k: string): string => {
    const line = crest(y, amp, len, seed);
    const top = smooth(line, false);
    return el(`${top}V430H-10Z`, `fill="url(#${P}-onda-${k})" filter="url(#${P}-mar-${k})"`) + el(top, `fill="none" stroke="#cfeee6" stroke-width="${f(amp * 0.42)}" filter="url(#${P}-crista)" stroke-opacity=".8"`);
  };
  const meio =
    roller(249, 2.2, 13, 901, 'l') + roller(262, 4, 21, 902, 'l') + roller(282, 5.4, 29, 903, 'l') +
    // A luz do raio na água, entre o navio e o manto.
    `<ellipse cx="150" cy="262" rx="64" ry="13" fill="#bfe4ff" fill-opacity=".3" filter="url(#${P}-b6)" style="mix-blend-mode:screen"/>`;

  const sombra = `<ellipse cx="236" cy="330" rx="100" ry="26" fill="#020607" fill-opacity=".7" filter="url(#${P}-b12)"/>`;
  const corpo = mantleSkin + eye + beak + `<g clip-path="url(#${P}-manto-c)">${el(ribbons[0]!, `fill="#060108" fill-opacity=".9" stroke="#060108" stroke-opacity=".85" stroke-width="8" transform="translate(4 3)" filter="url(#${P}-b3)"`)}</g>` + armSkin(0) + ship + onShip + armSkin(1) + mastTop + `<g clip-path="url(#${P}-braco-1)">${el(ribbons[2]!, `fill="#060108" fill-opacity=".85" transform="translate(-1 -5)" filter="url(#${P}-b3)"`)}</g>` + armSkin(2);

  // ---- o primeiro plano: a onda grande, o tentáculo que sai dela, a espuma e a chuva
  const FRONT: Pt[] = [[-10, 322], [16, 308], [44, 306], [70, 317], [98, 329], [128, 330], [160, 322], [194, 322], [226, 335], [258, 347], [286, 347], [312, 340]];
  const front = smooth(FRONT, false);
  const LOW: Pt[] = [[-10, 396], [24, 384], [58, 384], [88, 393], [122, 397], [160, 392], [206, 402], [256, 410], [312, 404]];
  const low = smooth(LOW, false);
  const spray = (seed: number, cx: number, cy: number, rx: number, up: number, n: number): string => {
    const q = rng(seed);
    let blades = '';
    let drops = '';
    for (let i = 0; i < n; i++) {
      const u = between(q, -1, 1);
      const [x, y] = [cx + u * rx, cy + between(q, -1.5, 2.5)];
      const h = up * between(q, 0.3, 1) * (0.5 + 0.5 * Math.abs(u));
      const dx = u * h * 0.55 + between(q, -2, 2);
      const w = between(q, 0.8, 2);
      blades += `M${f(x - w)} ${f(y + 3)}Q${f(x + dx * 0.3 - w * 0.5)} ${f(y - h * 0.6)} ${f(x + dx)} ${f(y - h)}Q${f(x + dx * 0.3 + w)} ${f(y - h * 0.5)} ${f(x + w)} ${f(y + 3)}Z`;
      if (q() < 0.4) for (let k = 0; k < 2; k++) drops += oval(x + dx * (1.1 + k * 0.5) + between(q, -3, 3), y - h * (1 + k * 0.3) + between(q, -3, 3), [0.2, 0.98], between(q, 0.25, 0.6), between(q, 0.2, 0.42));
    }
    return el(blades, `fill="#e4f4f0" filter="url(#${P}-crista)"`) + el(drops, 'fill="#dcf0f2" fill-opacity=".7"');
  };
  const foam = (d: string, w: number, o = 0.95): string => el(d, `fill="none" stroke="#e4f4f0" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round" filter="url(#${P}-espuma)"`);
  let rain = '';
  let far = '';
  for (let i = 0; i < 150; i++) {
    const [x, y, l] = [between(r, -20, 320), between(r, 120, 420), between(r, 8, 20)];
    const one = `M${f(x)} ${f(y)}l${f(-l * 0.3)} ${f(l)}`;
    if (i % 3) far += one;
    else rain += one;
  }
  // As marolas: lascas de água com o dorso aceso e o cavado escuro, maiores perto de quem vê.
  const chop = (seed: number, n: number, top: readonly Pt[], y1: number): string => {
    const q = rng(seed);
    const tones = new Map<string, string>();
    let dark = '';
    const list = Array.from({ length: n }, () => {
      const x = between(q, -6, 306);
      const i = Math.min(top.length - 2, Math.max(0, top.findIndex((p) => p[0] > x) - 1));
      const [a, b] = [top[i]!, top[i + 1]!];
      const slope = (b[1] - a[1]) / (b[0] - a[0]);
      const y0 = a[1] + slope * (x - a[0]);
      return { x, y: y0 + 5 + (y1 - y0 - 5) * q() ** 1.15, slope, d: q() };
    }).sort((a, b) => a.y - b.y);
    for (const { x, y, slope, d } of list) {
      const near = Math.max(0, (y - 300) / 110);
      const w = (4 + d * 8) * (0.55 + near * 1.1);
      const h = w * between(q, 0.2, 0.34);
      const s = slope * (1 - near) * w;
      const lens = (o: number, k: number): string => `M${f(x - w)} ${f(y - s + o)}Q${f(x - w * 0.2)} ${f(y - h * k + o)} ${f(x + w)} ${f(y + s + o)}Q${f(x + w * 0.1)} ${f(y - h * 0.15 * k + o)} ${f(x - w)} ${f(y - s + o)}Z`;
      const k = Math.exp(-(((x - 146) / 86) ** 2)) * (1 - near * 0.75) * between(q, 0.5, 1);
      const c = mix('#174a43', '#c4efe8', Math.round(k * 7) / 7);
      dark += lens(h * 0.75, 1.5);
      tones.set(c, (tones.get(c) ?? '') + lens(0, 1));
    }
    return el(dark, `fill="#020c0c" fill-opacity=".34" filter="url(#${P}-b05)"`) + [...tones].map(([c, d]) => el(d, `fill="${c}" fill-opacity=".5" filter="url(#${P}-b05)"`)).join('');
  };
  // O reflexo do raio, partido em lascas que descem a onda e se apagam.
  let glints = '';
  for (let i = 0; i < 64; i++) {
    const v = r() ** 1.5;
    const [x, y, w] = [156 + between(r, -1, 1) * (12 + v * 26), 334 + v * 52, between(r, 2, 7) * (1 - v * 0.45)];
    const h = between(r, 0.35, 0.9);
    glints += `M${f(x - w)} ${f(y)}Q${f(x)} ${f(y - h * 1.6)} ${f(x + w)} ${f(y + 0.3)}Q${f(x)} ${f(y + h * 0.4)} ${f(x - w)} ${f(y)}Z`;
  }
  const primeiroPlano =
    spray(931, 168, 324, 22, 15, 22) + spray(932, 40, 308, 24, 13, 18) +
    el(`${front}V430H-10Z`, `fill="url(#${P}-onda-p)" filter="url(#${P}-mar-p)"`) +
    chop(941, 130, FRONT, 400) +
    el(glints, `fill="#d8f2f4" fill-opacity=".7" filter="url(#${P}-b05)"`) + el(glints, 'fill="#ffffff" fill-opacity=".34"') +
    foam(front, 8) +
    foam('M196 326C214 330 236 342 262 350', 11, 0.7) +
    `<rect width="300" height="420" fill="url(#${P}-calmo-c)" opacity=".8"/>` +
    el(ribbons[3]!, `fill="#000000" fill-opacity=".7" stroke="#000000" stroke-opacity=".8" stroke-width="7" filter="url(#${P}-b6)"`) +
    armSkin(3) + el(ribbons[3]!, `fill="url(#${P}-fundura)"`) +
    el(`${low}V430H-10Z`, `fill="url(#${P}-onda-b)" fill-opacity=".9" filter="url(#${P}-mar-p)"`) +
    chop(942, 60, LOW, 424) + foam(low, 6, 0.85) + foam('M72 396C84 405 124 407 140 396', 12) + spray(933, 104, 396, 24, 20, 30) +
    `<rect width="300" height="420" fill="url(#${P}-calmo-c)" opacity=".3"/>` +
    `<g mask="url(#${P}-abaixo-do-valor)" fill="none" stroke-linecap="round">${el(far, 'stroke="#a8c4d4" stroke-opacity=".2" stroke-width=".45"')}${el(rain, 'stroke="#dcecf4" stroke-opacity=".3" stroke-width=".7"')}</g>`;

  const seaFilter = (id: string, freq: string, scale: number, seed: number, lace: string, foamy: number): string =>
    `<filter id="${P}-mar-${id}" filterUnits="userSpaceOnUse" x="0" y="236" width="300" height="184" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="4" seed="${seed}" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.7 0 0 0 -.35" result="h0"/><feGaussianBlur in="h0" stdDeviation=".7 .35" result="h"/>` +
    `<feDiffuseLighting in="h" surfaceScale="${scale}" diffuseConstant="1.15" lighting-color="#ffffff" result="d"><feDistantLight azimuth="262" elevation="40"/></feDiffuseLighting><feGaussianBlur in="d" stdDeviation=".9 .45" result="d"/><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1=".72" k2=".36" k3="0" k4="0" result="c"/>` +
    `<feSpecularLighting in="h" surfaceScale="${scale}" specularConstant=".85" specularExponent="20" lighting-color="#bfe0ee" result="e"><fePointLight x="158" y="236" z="52"/></feSpecularLighting><feGaussianBlur in="e" stdDeviation="1 .45" result="e"/><feComposite in="c" in2="e" operator="arithmetic" k1="0" k2="1" k3=".36" k4="0" result="s"/>` +
    // A renda de espuma: só as curvas de nível do ruído, e só onde um segundo ruído deixa.
    `<feTurbulence type="fractalNoise" baseFrequency="${lace}" numOctaves="3" seed="${seed + 5}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .86  0 0 0 0 .96  0 0 0 0 .94  1 0 0 0 0" result="l0"/><feComponentTransfer in="l0" result="l1"><feFuncA type="table" tableValues="0 0 0 0 0 0 0 0 0 0 .95 0 0 0 0 0 0 0 0 0 0"/></feComponentTransfer><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 5 0 0 -2.5" result="p"/><feComposite in="l1" in2="p" operator="in" result="l2"/><feComponentTransfer in="l2" result="l3"><feFuncA type="linear" slope="${foamy}"/></feComponentTransfer>` +
    `<feMerge result="m"><feMergeNode in="s"/><feMergeNode in="l3"/></feMerge><feComposite in="m" in2="SourceAlpha" operator="in"/></filter>`;
  const froth = (id: string, freq: string, k: number): string =>
    `<filter id="${P}-${id}" filterUnits="userSpaceOnUse" x="-10" y="230" width="320" height="190" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="5" seed="31" result="t"/><feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="s"/><feComposite in="s" in2="t" operator="arithmetic" k1="${k}" k2="0" k3="0" k4="-.95" result="m"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 1.4 0 0 -.2" result="h"/><feDiffuseLighting in="h" surfaceScale="2.2" diffuseConstant="1.15" lighting-color="#ffffff" result="l"><feDistantLight azimuth="270" elevation="46"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1=".7" k2=".36" k3="0" k4="0" result="c"/><feComposite in="c" in2="m" operator="in"/></filter>`;

  const defs = `
${blurs(P)}
<filter id="${P}-b03" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".28"/></filter>
${zones.defs}${grain.defs}
${linear(`${P}-ceu`, [0, 0], [0, 262], [[0, '#04080b'], [0.42, '#0b161b'], [0.78, '#1b2c33'], [1, '#2c4448']])}
${radial(`${P}-clarao`, [160, 128], 150, [[0, '#9cc0f0', 0.5], [0.3, '#5078a8', 0.24], [1, '#000000', 0]])}
${linear(`${P}-onda-l`, [0, 244], [0, 330], [[0, '#3c7a70'], [0.3, '#1e4c46'], [1, '#081b1b']])}
${linear(`${P}-onda-p`, [0, 304], [0, 410], [[0, '#4a9484'], [0.12, '#246054'], [0.4, '#103834'], [1, '#041010']])}
${linear(`${P}-onda-b`, [0, 382], [0, 424], [[0, '#4a9686'], [0.2, '#1e5a50'], [0.6, '#0c2e2a'], [1, '#030c0c']])}
${linear(`${P}-fundura`, [0, 362], [0, 402], [[0, '#0a2c2a', 0], [1, '#0a2c2a', 0.9]])}
${linear(`${P}-casco`, [112, 262], [118, 314], [[0, '#060303', 0.16], [0.5, '#060303', 0.36], [1, '#04100e', 0.86]])}
${linear(`${P}-vela`, [60, 0], [165, 0], [[0, '#7c786c'], [0.5, '#b0a890'], [1, '#e4d8b8']])}
${linear(`${P}-janela`, [0, 228], [0, 262], [[0, '#ffe08a'], [1, '#ff8a1e']])}
${radial(`${P}-iris`, [213, 247], 19, [[0, '#fff0a0'], [0.32, '#ffc63a'], [0.62, '#ee8a14'], [0.86, '#a03c06'], [1, '#3a0e02']], 0.86)}
${linear(`${P}-chifre-c`, [182, 306], [230, 280], [[0, '#1c0d0a'], [0.26, '#4a281a'], [0.55, '#946038'], [1, '#d09a5c']])}
${linear(`${P}-chifre-b`, [194, 304], [230, 314], [[0, '#1c0d0a'], [0.35, '#54301e'], [1, '#a87444']])}
${relief(`${P}-chifre`, { soft: 1.3, height: 5.4, from: 225, elevation: 40, light: '#e8f0ff', diffuse: 1.7, ambient: 0.14, spec: 0.9, shine: 46, specColor: '#eaf2ff' })}
${relief(`${P}-carne`, { soft: 1.2, height: 4.4, from: 225, elevation: 38, light: '#f0f2ff', diffuse: 1.5, ambient: 0.16, spec: 0.7, shine: 20, specColor: '#e8f0ff' })}
${relief(`${P}-pau`, { soft: 0.8, height: 2.8, from: 315, elevation: 38, light: '#f0ece4', diffuse: 1.5, ambient: 0.18, spec: 0.22, shine: 34 })}
${relief(`${P}-tabua`, { soft: 0.45, height: 1.7, from: 305, elevation: 46, light: '#eef0ee', diffuse: 1.2, ambient: 0.14, spec: 0.16, shine: 30, specColor: '#a8c4dc', grain: { freq: '.03 .55', amount: 0.4, seed: 7 } })}
${relief(`${P}-parede`, { soft: 1.6, height: 4, from: 285, elevation: 46, light: '#fff0dc', diffuse: 1.05, ambient: 0.12, spec: 0, shine: 8, grain: { freq: '.03 .5', amount: 0.36, seed: 11 } })}
${relief(`${P}-pano`, { soft: 3.4, height: 10, from: 325, elevation: 42, light: '#e8f0fa', diffuse: 1.3, ambient: 0.14, spec: 0, shine: 8 })}
${leather(`${P}-couro-d`, { from: 225, seed: 12, freq: '.17 .2', bump: 1.3, spark: 0.62 })}
${leather(`${P}-couro-e`, { from: 310, seed: 13, freq: '.2 .2', bump: 1.2, spark: 0.62 })}
${leather(`${P}-couro-m`, { from: 225, seed: 17, freq: '.1 .12', soft: 0.9, bump: 1.15, spark: 0.3 })}
${seaFilter('l', '.016 .07', 6, 9, '.03 .13', 0.55)}
${seaFilter('p', '.013 .046', 7, 21, '.034 .078', 0.42)}
${froth('espuma', '.12 .16', 3.5)}
${froth('crista', '.14 .3', 3.1)}
<filter id="${P}-junta" filterUnits="userSpaceOnUse" x="130" y="140" width="190" height="230" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.6"/></filter>
<filter id="${P}-junta-1" filterUnits="userSpaceOnUse" x="-10" y="130" width="330" height="300" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.05"/></filter>
<filter id="${P}-nuvens" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="262" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".0085 .019" numOctaves="5" seed="91" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2 0 0 0 -.5" result="h0"/><feGaussianBlur in="h0" stdDeviation="2.2" result="h"/><feDiffuseLighting in="h" surfaceScale="34" diffuseConstant="1.3" lighting-color="#8aaccc" result="d0"><fePointLight x="162" y="118" z="46"/></feDiffuseLighting><feGaussianBlur in="d0" stdDeviation="1.4" result="d"/><feColorMatrix in="d" type="matrix" values=".62 0 0 0 0  0 .66 0 0 .01  0 0 .7 0 .015  0 0 0 0 1" result="c"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 3 0 0 -.9" result="a"/><feComposite in="c" in2="a" operator="in"/></filter>
${fadeMask(`${P}-nuvens-m`, 0, 0, 300, 262, 0.08, 0.02)}
<linearGradient id="${P}-sem-topo" gradientUnits="userSpaceOnUse" x1="0" y1="126" x2="0" y2="164"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="${P}-abaixo-do-valor" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-topo)"/></mask>`;

  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, '') + group(`${P}-criatura-luz`, '');
  return { defs, fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano, efeitos: grain.body };
}

export const kraken: CardSpec = {
  deck: 'bestiario',
  file: '09-kraken',
  key: '09',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'O kraken cor de vinho sobe da tempestade atrás de um galeão adernado, olho gigante, bico aberto e tentáculos com ventosas em volta do navio.',
  draw,
};
