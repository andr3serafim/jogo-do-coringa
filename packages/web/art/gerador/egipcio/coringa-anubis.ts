/**
 * Egípcio Coringa, o Ídolo de Anúbis (faixa 3, escaravelho no topo da moldura). Um busto de basalto polido e ouro sobre o pedestal: a cabeça
 * de chacal de perfil, olhando para a esquerda, sobre ombros de frente, como na arte egípcia. Orelhas altas e pontudas, com o ouro por
 * dentro; focinho longo e fino; o olho de ouro aceso. A peruca listrada nasce na testa, cinge a cabeça com a faixa de ouro, desce por trás do
 * ombro e deixa uma aba na frente do colar largo; dele pende o escaravelho alado, o mesmo da moldura. Aos lados, dois vasos canópicos de alabastro, de tampa de chacal e de falcão.
 * A pedra, o ouro das orelhas e os vasos são formas pintadas pela luz da sala (`pelo.ts` e `molhado.ts`); joias, pano e pedestal, relevo por
 * peça (`egito/comum.ts`). Sem marcas nos cantos: o Coringa não tem valor nem naipe, só o escaravelho no topo.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { el, film, linear, mirror, move, place, radial, ramp, relief, ribbon, spine, type Matrix } from '../egito/comum.ts';
import { hide, wetLight, type WetLamp } from '../molhado.ts';
import { bulk, hexOf, limb, linearOf, mass, type Bulk, type Part, type Vec } from '../pelo.ts';
import { GLYPHS, tomb } from './tumba.ts';

const P = 'ew';

/** O perfil. Da garganta para baixo o pescoço se abre e entra por baixo do colar. */
const HEAD =
  'M84.4 163.4C84 159 88.4 156.6 94 156.4C104 153 114 147.4 123 140.4C131 133 140 124.6 151 119.6C166 113 186 113 196 129C205 146 208 178 206 232H138C144 224 149.6 214 149.4 205C148.4 197 144 191 136 186.8C125 182.6 110 180.6 99 177.6C93 176.4 89.4 174 88.6 170.8C86 169.6 84.6 167 84.4 163.4Z';
/** A orelha da frente nasce do lado do crânio: a raiz se desfaz na pedra (máscara `raiz`). A de trás desce por trás dele. */
const EAR = 'M167 142C164 136 163.4 129 163.6 121C163.6 100 167 72 180 45C193 62 200.6 94 200 121C199.8 129 198.6 136 196 142Z';
const EAR_IN = 'M181.8 132.4C175.4 131 171.4 121 171.4 109C171.6 91 175 74 181 60C188.6 76 193.4 96 192.6 112C192.2 122 188.4 131 181.8 132.4Z';
const EAR_FAR = 'M152 134C146 98 151 76 162 54C171 70 177 96 174 134Z';
const EAR_FAR_IN = 'M156.4 132C154 98 157.6 82 162.6 68C168 82 170.4 100 169.4 132Z';
/**
 * A peruca: um pano só. A frente nasce na testa, passa rente à base da orelha e desce por trás da bochecha; as costas cobrem o crânio, fazem a
 * nuca e somem por trás do ombro. A aba (`LAPPET`) é o mesmo pano, na frente do colar.
 */
const WIG_FRONT: Pt[] = [[150.4, 118.2], [156.4, 121.8], [162, 127.6], [166.4, 135], [169.4, 144], [171.6, 154], [174.2, 166], [177, 180], [179.4, 194], [181.4, 208]];
const WIG = 'M150 118.6C157 113.2 167 109.4 180 108.6C194 108 206 112.6 212 123C217.4 133 219.6 148 221.4 164C222.6 178 224 194 228 208C230.4 215 231.4 222 231 230L226 236H188C184.6 228 182.4 214 181.4 208C179.4 194 177 180 174.2 166C171.6 154 171 148 169.4 144C167.6 137 165 131 162 127.6C158 123 154 120.4 150 118.6Z';
const LAPPET = 'M177.6 184C180.6 202 184 228 190 249.8H214.8C214.4 238 213 226 210 214C208 205 204.6 196 199.6 188Z';
/** A beira de cima dos ombros: as costas da peruca passam por trás dela. */
const SHOULDER = 'M130 90H250V252L235.6 250C235 226 223 214.6 203 214C196 212.6 188 212 180 212H130Z';
/** A abertura por onde a orelha sai do pano. */
const EAR_SLOT = 'M150 30H214V124L200.6 125C196 133.6 189 137.8 181.6 137.8C174 137.8 167.6 134 163 126L150 122Z';
/** Os ombros largos, de frente: o tronco e os dois braços são peças separadas. */
const BUST = 'M150 212C132 212 116 216 106 224V300H217V224C207 216 196 212 180 212Z';
const ARM = 'M120 214C100 214.6 88 226 87.4 250C87 268 87.6 286 89 300H115.6C119.6 284 121 266 118.6 250C122.4 240 124 224 120 214Z';
const ARM_R = mirror(ARM, 161.5);
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];

/**
 * A luz da tumba: o feixe quente que desce do alto à esquerda, o azul da sala à direita e o ouro que volta do colar e do pedestal. O basalto é
 * polido: além da luz que modela, cada uma deixa um reflexo largo e, o feixe, um risco duro.
 */
const KEY: WetLamp[] = [
  { dir: [-0.56, -0.62, 0.55], color: [2.5, 2.6, 2.8], wrap: 0, gloss: 0.034, shine: 16, shadow: 0.85 },
  { dir: [-0.42, -0.72, 0.56], color: [0, 0, 0], glint: [0.92, 0.96, 1], gloss: 0.8, shine: 80, shadow: 0.6 },
];
const FILL: WetLamp[] = [
  { dir: [-0.86, -0.3, -0.2], color: [3.6, 3.2, 2.5], wrap: 0, gloss: 0, shadow: 0.4 },
  { dir: [-0.1, 0.9, 0.3], color: [1.2, 0.72, 0.26], wrap: 0, gloss: 0.016, shine: 12, shadow: 0.4 },
];
const ROOM: WetLamp = { dir: [0.9, -0.16, 0.1], color: [0.36, 0.72, 2.4], wrap: 0, gloss: 0.05, shine: 12, shadow: 0.25 };
/** O feixe tem largura: três raios vizinhos no lugar de um, para a beira da sombra sair macia. */
const broad = (l: WetLamp): WetLamp[] =>
  [-0.13, 0, 0.13].map((a) => ({ ...l, dir: [l.dir![0] + a, l.dir![1] - a, l.dir![2]] as Vec, color: times(l.color, 1 / 3), glint: times(l.glint ?? l.color, 1 / 3) }));
const LAMPS = [...KEY.flatMap(broad), ...FILL, ROOM];
/** No tronco e no braço esquerdo, sem o azul da sala: o braço direito faz sombra. */
const BUST_LAMPS = [...KEY.flatMap(broad), ...FILL];
const AMBIENT: Vec = [0.34, 0.4, 0.58];

type Box = readonly [number, number, number, number];

/** Alisa a forma: pedra polida não tem degrau, e o brilho fino mostraria a malha do relevo. */
function honed(form: Bulk, reach = 2.2): Bulk {
  const ring = Array.from({ length: 8 }, (_, i): Pt => [Math.cos((i * Math.PI) / 4) * reach, Math.sin((i * Math.PI) / 4) * reach]);
  const z = (x: number, y: number): number => (form.z(x, y) * 2 + ring.reduce((s, [a, b]) => s + form.z(x + a / 2, y + b / 2), 0)) / 10;
  return { ...form, z, normal: (x, y) => {
    const n = [form.normal(x, y), ...ring.map(([a, b]) => form.normal(x + a, y + b)), ...ring.map(([a, b]) => form.normal(x + a / 2, y + b / 2))].reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]] as const);
    const l = Math.hypot(...n);
    return [n[0] / l, n[1] / l, n[2] / l];
  } };
}

/** Pinta uma forma com a luz da tumba, recortada pelo contorno. */
const paint = (id: string, d: string, form: Bulk, box: Box, tint: (x: number, y: number) => Vec, o: { step?: number; fine?: number; lamps?: readonly WetLamp[]; hone?: number } = {}): string =>
  hide({ outline: d, clip: `${P}-${id}`, where: (x, y) => form.edge(x, y) < 12, box, step: o.step ?? 1.3, light: wetLight(honed(form, o.hone), o.lamps ?? LAMPS, AMBIENT), tint, haze: `${P}-lisa`, fine: o.fine ?? 7 });

/** A concha da orelha: `rows` traz a altura, o meio e a meia-largura; o fundo afunda `deep`. */
function bowl(rows: readonly (readonly [number, number, number])[], deep: number): Bulk {
  const mid = ramp(rows.map(([y, c]) => [y, c]));
  const half = ramp(rows.map(([y, , w]) => [y, w]));
  const across = (x: number, y: number): number => (x - mid(y)) / Math.max(1, half(y));
  const z = (x: number, y: number): number => -deep * (half(y) / 10) * (1 - clamp(across(x, y) ** 2));
  return { z, edge: (x, y) => (Math.abs(across(x, y)) - 1) * half(y), hollow: () => 0, normal: (x, y) => {
    const [a, b] = [-(z(x + 0.8, y) - z(x - 0.8, y)) / 1.6, -(z(x, y + 0.8) - z(x, y - 0.8)) / 1.6];
    const l = Math.hypot(a, b, 1);
    return [a / l, b / l, 1 / l];
  } };
}
const BASALT = linearOf('#181d25');
const GILT = linearOf('#c98a2c');

/** O busto em basalto: a cabeça (crânio, cana do focinho, arcada, maçã, mandíbula), o pescoço e os ombros, cada um pintado pela luz que chega a ele. */
function basalt(): { bust: string; head: string; over: (x: number, y: number) => boolean } {
  const skull = bulk(
    [
      mass([170, 148, -4], [36, 34, 30]),
      limb([[152, 150, 0, 25], [134, 154, 3, 19], [116, 159, 5, 13.6], [102, 163, 5, 10], [92, 164.6, 4, 8]]),
      limb([[91, 172.6, 0, 3.6], [106, 176.4, 0, 5], [124, 178, 0, 7], [140, 177, 0, 11], [152, 173, 0, 15]]),
      mass([157, 167, 14], [16, 14, 12.6], 24),
      limb([[127, 143, 15, 2.6], [140, 134.6, 18, 3.8], [154, 133.4, 18, 4], [166, 139, 15, 3.6]]),
      limb([[131, 156, 16, 2.6], [146, 156, 18, 3.6], [162, 150, 17, 3.6], [174, 145, 13, 3]]),
      limb([[172, 176, -10, 26], [176, 198, -12, 25], [174, 216, -14, 32], [172, 236, -16, 40]]),
    ],
    {
      join: 9,
      fold: 7,
      creases: [
        { line: [[89.6, 170.4], [103, 174], [118, 176.8], [130, 178], [139, 178]], width: 1.5, depth: 4.6 },
        { line: [[128, 148], [138, 152], [150, 150], [160, 143]], width: 3.4, depth: 4 },
        { line: [[136, 188], [146, 189], [158, 188], [170, 180]], width: 3.4, depth: 3.4 },
        { line: [[98, 162], [109, 161], [120, 158], [129, 153]], width: 3.4, depth: 1.5 },
        { line: [[170, 150], [175, 164], [172, 180], [162, 190]], width: 2.6, depth: 2.6 },
      ],
    },
  );
  // O tronco: os dois peitorais, a clavícula e o esterno.
  const body = bulk([mass([161.5, 268, -20], [66, 62, 34]), mass([138, 254, -2], [28, 26, 15], 10), mass([185, 254, -2], [28, 26, 15], -10), limb([[118, 224, -2, 7], [142, 217, 2, 8], [181, 217, 2, 8], [205, 224, -2, 7]])], {
    join: 8, fold: 7, creases: [{ line: [[161.5, 236], [161.5, 262], [161.5, 296]], width: 3, depth: 5 }, { line: [[116, 276], [130, 283], [146, 281], [158, 273]], width: 4, depth: 1.6 }, { line: [[207, 276], [193, 283], [177, 281], [165, 273]], width: 4, depth: 1.6 }],
  });
  // O braço: o deltoide redondo por cima, o bíceps que desce colado ao corpo.
  const arm = (s: number): Bulk => bulk([[...mass([161.5 - s * 57, 236, 0], [18, 23, 18], s * 14)], limb([[161.5 - s * 59, 250, 0, 14.6], [161.5 - s * 60, 272, 0, 15], [161.5 - s * 59.6, 304, 0, 13.4]])], { join: 7, fold: 5, creases: [{ line: [[161.5 - s * 76, 252], [161.5 - s * 68, 263], [161.5 - s * 57, 268], [161.5 - s * 44, 258]], width: 5, depth: 1.3 }] });
  const foot = (_x: number, y: number): Vec => times(BASALT, 1 - clamp((y - 292) / 9) * 0.5);
  const box = (x: number): Box => [x, 210, x + 40, 302];
  return {
    over: (x, y) => skull.edge(x, y) < 5 || (x > 148 && x < 203 && y > 44 && y < 140) || (x > 176 && x < 238 && y > 106 && y < 250) || (y > 210 && x > 84 && x < 239),
    // O pé do busto escurece só no encosto com o pedestal.
    bust:
      paint('busto', BUST, body, [104, 210, 219, 302], foot, { step: 1.7, lamps: BUST_LAMPS, hone: 3 }) +
      `<g clip-path="url(#${P}-busto)"><path d="${ARM}${ARM_R}" fill="#010204" fill-opacity=".85" filter="url(#${P}-b2)" transform="translate(1 1)"/></g>` +
      paint('braco-e', ARM, arm(1), box(85), foot, { step: 1.6, lamps: BUST_LAMPS, hone: 3 }) +
      paint('braco-d', ARM_R, arm(-1), box(199), foot, { step: 1.6, hone: 3, lamps: [...BUST_LAMPS, { ...ROOM, color: times(ROOM.color, 0.2), gloss: 0.02 }] }),
    head: paint('perfil', HEAD, skull, [81, 110, 187, 234], (_x, y) => times(BASALT, 1 - clamp((y - 196) / 18) * 0.6), { hone: 3 }),
  };
}

/** O colar largo: `u` vai do pescoço (0) à última fileira (1) e `a` dá a volta, da direita (0) à esquerda (π), por cima dos ombros. */
const collarAt = (u: number, a: number): Pt => [177 - u * 16 + Math.cos(a) * (26 + u * (33 + 9 * Math.max(0, Math.cos(a)) ** 2)), 207 + u * (9 + 8 * Math.max(0, Math.cos(a)) ** 3) + Math.sin(a) * (8 + u * 31) + 1.6 * Math.sin(Math.PI * clamp(u)) * Math.max(0, -Math.cos(a)) ** 5];

function draw() {
  const t = tomb(P, { seed: 15, calm: 0, beam: { top: [140, 166], bottom: [104, 214], floor: 300 }, beamStrength: 0.3 });
  const r = rng(1501);
  const grain = film(`${P}-grao`, 31, 0.12);
  const lit = (id: string, o: Partial<Parameters<typeof relief>[1]>): string =>
    relief(`${P}-${id}`, { soft: 1.6, height: 5, from: 236, elevation: 38, light: '#e8f0ff', diffuse: 1.7, ambient: 0.22, spec: 1, shine: 18, specColor: '#c8d8ff', ...o });

  const defs = `
${blurs(P)}
<filter id="${P}-lisa" filterUnits="userSpaceOnUse" x="-10" y="0" width="320" height="420" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".95"/></filter>
<clipPath id="${P}-colar-vista"><path d="M0 180H240V280H0Z"/></clipPath>
${t.defs}${grain.defs}
${radial(`${P}-aureola`, [128, 142], 158, [[0, '#c4d8ff', 0.86], [0.24, '#84a8fa', 0.6], [0.5, '#4a70dc', 0.32], [0.76, '#2a48b0', 0.12], [1, '#1b2a6b', 0]])}
${linear(`${P}-ouro-c`, [0, 40], [0, 350], [[0, '#ffe7a4'], [0.5, '#dda43c'], [1, '#8a5a18']])}
${linear(`${P}-peito`, [104, 210], [220, 262], [[0, '#ffce74'], [0.5, '#f2b450'], [1, '#c4863a']])}
${linear(`${P}-granito`, [78, 0], [244, 0], [[0, '#4c4268'], [0.3, '#655a80'], [0.7, '#352d4e'], [1, '#191430']])}
${radial(`${P}-olho`, [142, 142.6], 9, [[0, '#fffbe0'], [0.45, '#ffd04a'], [1, '#c87a10']])}
${relief(`${P}-conta`, { soft: 0.5, height: 1.1, from: 236, elevation: 50, light: '#fff6e6', diffuse: 1.3, ambient: 0.24, spec: 0.5, shine: 22, specColor: '#ffffff' })}
${linear(`${P}-lapis`, [168, 190], [230, 172], [[0, '#1c3390'], [0.35, '#3f6ae4'], [0.65, '#2f57cc'], [1, '#142468']])}
${lit('fina', { soft: 1.3, height: 3.4, spec: 0.7, shine: 14 })}
${lit('aurea', { soft: 1.4, height: 4.6, light: '#fff4dc', diffuse: 1.5, spec: 1.1, specColor: '#ffeebc' })}
${lit('listra', { soft: 1.2, height: 2.8, light: '#fff4dc', diffuse: 1.5, ambient: 0.4, spec: 0.9, specColor: '#ffeebc' })}
${relief(`${P}-rocha`, { soft: 1.6, height: 5, from: 236, elevation: 44, light: '#f0e8ff', diffuse: 1.4, ambient: 0.12, spec: 0.35, shine: 10 })}
${relief(`${P}-costas`, { soft: 1.5, height: 5, from: 350, elevation: 12, light: '#000000', diffuse: 0, ambient: 0, spec: 1.1, shine: 14, specColor: '#5a8cff' })}
${relief(`${P}-contra`, { soft: 1.4, height: 5, from: 206, elevation: 14, light: '#000000', diffuse: 0, ambient: 0, spec: 1, shine: 15, specColor: '#ffeac0' })}

${linear(`${P}-espelho-g`, [0, 351], [0, 392], [[0, '#ffffff', 0.72], [1, '#ffffff', 0]])}<mask id="${P}-espelho" maskUnits="userSpaceOnUse" x="0" y="330" width="300" height="90"><rect y="330" width="300" height="90" fill="url(#${P}-espelho-g)"/></mask>
${radial(`${P}-poca`, [128, 352], 120, [[0, '#8fb0ff', 0.55], [0.5, '#4a6ad8', 0.2], [1, '#1b2a6b', 0]], 0.3)}
<clipPath id="${P}-acima"><rect width="300" height="331"/></clipPath>
<clipPath id="${P}-peruca"><path d="${WIG}"/><path d="${LAPPET}"/></clipPath><clipPath id="${P}-aba"><path d="${LAPPET}"/></clipPath><clipPath id="${P}-ombro"><path d="${SHOULDER}"/></clipPath><clipPath id="${P}-ombro-baixo"><path d="M170 187H240V300H170Z"/></clipPath><clipPath id="${P}-orelha"><path d="${EAR_SLOT}"/></clipPath><clipPath id="${P}-pedra-toda">${[HEAD, BUST, ARM, ARM_R].map((d) => `<path d="${d}"/>`).join('')}</clipPath>`;

  const gold = (d: string): string => el(d, `fill="url(#${P}-ouro-c)" filter="url(#${P}-aurea)"`);
  /** O ouro incrustado: um risco que engrossa no meio e afina nas pontas. */
  const inlay = (pts: readonly Pt[], w: number, thin = 0.3): string => ribbon(spine(pts, 26), (u) => w * (thin + (1 - thin) * Math.sin(Math.PI * clamp(u, 0.04, 0.96)) ** 0.6));

  // ---- os vasos canópicos: o de tampa de chacal à esquerda, o de falcão à direita, os dois virados para o ídolo
  const ALABASTER = linearOf('#cdb68c');
  const jar = (x: number, y: number, s: number, lid: 'chacal' | 'falcao'): string => {
    const k: Matrix = place(x, y, 0, s);
    const g = (d: string): string => move(d, k);
    const put = (pts: readonly (readonly [number, number, number, number])[]): Part => limb(pts.map(([a, b, c, e]) => [x + a * s, y + b * s, c * s, e * s] as const));
    const signs = [0, 1, 2].map((i) => `<path d="${GLYPHS[(i * 3 + 1 + (lid === 'falcao' ? 1 : 0)) % GLYPHS.length]}" transform="translate(${f(x - 3.6 * s)} ${f(y + (-35.6 + i * 10.6) * s)}) scale(${f(0.72 * s)})"/>`).join('');
    const pot = bulk([put([[0, -40, 0, 12.6], [0, -30, 0, 15.8], [0, -20, 0, 15.8], [0, -8, 0, 13.6], [0, 2, 0, 12.4]])]);
    // O alabastro tem veios: faixas claras e escuras quase deitadas, que dão a volta no bojo.
    const vein = (a: number, b: number): Vec => {
      const v = Math.sin((b - y) * 0.52 + Math.sin((a - x) * 0.16 + y) * 1.7 + ((a - x) / 16) ** 2 * 1.2) + 0.5 * Math.sin((b - y) * 1.31 + (a - x) * 0.11);
      return times(ALABASTER, 0.72 + v * 0.03);
    };
    const jarBox = (x0: number, y0: number, x1: number, y1: number): Box => [x + x0 * s, y + y0 * s, x + x1 * s, y + y1 * s];
    const body = paint(`vaso-${lid}`, g('M-12 0C-16 -14 -17 -30 -12 -41H12C17 -30 16 -14 12 0Z'), pot, jarBox(-18, -42, 18, 1), vein, { step: 2, fine: 9 });
    // Os veios finos, cor de mel, dão a volta no bojo.
    const rv = rng(lid === 'chacal' ? 1511 : 1512);
    const veins = Array.from({ length: 11 }, (_, i) => {
      const b = -39 + i * 3.4 + between(rv, -1, 1);
      const [w, o] = [between(rv, 0.3, 1.1), between(rv, 0.12, 0.32)];
      return el(g(`M-18 ${f(b - 2.4)}C-10 ${f(b + between(rv, 0.6, 2.6))} -4 ${f(b + between(rv, 0, 2.6))} 1 ${f(b + between(rv, 0.4, 2.4))}S12 ${f(b + between(rv, 0, 2))} 18 ${f(b - 2.4)}`), `fill="none" stroke="#8a5c28" stroke-width="${f(w * s)}" stroke-opacity="${o.toFixed(2)}"`);
    }).join('');
    let head: string;
    if (lid === 'chacal') {
      const form = bulk([put([[-1, -40, 0, 12], [-2, -50, 0, 10.4], [0, -57.6, 0, 9]]), put([[2, -57, 1, 8], [10, -55.4, 1, 5.4], [18, -53.4, 1, 3.4], [21, -53, 1, 2.8]])], { join: 4, fold: 4, creases: [{ line: [[x + 21 * s, y - 51.4 * s], [x + 14 * s, y - 51 * s], [x + 7 * s, y - 52 * s]], width: 1, depth: 2.4 }] });
      const horn = (id: string, d: string, a: Pt, b: Pt): string => paint(id, g(d), bulk([put([[a[0], a[1], 0, 4], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, 3.2], [b[0], b[1], 0, 0.8]])]), jarBox(-12, -84, 14, -58), () => BASALT, { step: 1.4 });
      head =
        horn('vaso-orelha-l', 'M0 -61C-0.6 -70 1 -77 4.4 -82C7.8 -76 9 -69 7.6 -60Z', [4, -61], [4.4, -81]) +
        paint('vaso-chacal-l', g('M-11.6 -45C-13.4 -54 -11.6 -62 -5 -65.4C-0.6 -67.4 5 -66 8.4 -62.4C12.6 -60.4 17.6 -58 21.6 -55.8C23.6 -54.4 23.2 -51.6 21 -50.8C16.6 -49.6 12.6 -49.8 11 -47.6C10.6 -46.6 11 -45 11 -42H-11.4Z'), form, jarBox(-14, -68, 25, -41), () => BASALT, { step: 1.4 }) +
        `<g clip-path="url(#${P}-vaso-chacal-l)">${el(g('M-8.4 -60.6C-9.8 -70 -8 -78 -4 -84C0.2 -78 2 -70 0.8 -61.6C-2 -59.4 -6 -59 -8.4 -60.6Z'), `fill="#010204" fill-opacity=".75" filter="url(#${P}-b1)" transform="translate(1.4 1.6)"`)}</g>` +
        horn('vaso-orelha-p', 'M-8.4 -60.6C-9.8 -70 -8 -78 -4 -84C0.2 -78 2 -70 0.8 -61.6C-2 -59.4 -6 -59 -8.4 -60.6Z', [-4, -61], [-4, -83]) +
        el(g('M-5.8 -62.6C-6.6 -70 -5.8 -75 -3.8 -79C-1.6 -75 -0.8 -70 -1.4 -63Z'), `fill="#8a5a1c" filter="url(#${P}-fina)"`) +
        el(g('M4 -58.6C6.6 -60.8 10 -60.2 11.8 -57.2C9 -56 6 -56.4 4 -58.6Z'), 'fill="#040506"') +
        el(g('M5.4 -58.5C7.4 -59.8 9.6 -59.4 10.8 -57.5C8.8 -56.9 6.8 -57.2 5.4 -58.5Z'), 'fill="#ffc840"') +
        `<circle cx="${f(x + 8.2 * s)}" cy="${f(y - 58.4 * s)}" r="${f(0.75 * s)}" fill="#1a0c02"/>` +
        el(g('M20 -56C22.4 -56 23.8 -54.4 22.8 -52.8C21 -52.4 19.6 -54 20 -56Z'), 'fill="#050607"') +
        el(g('M21.6 -51.8C17 -51 12.4 -50.8 8.6 -51.8'), `fill="none" stroke="#040506" stroke-width="${f(0.9 * s)}" stroke-linecap="round"`);
    } else {
      const form = bulk([put([[1, -40, 0, 12.4], [1.4, -50, 0, 12.4], [0.4, -55.6, 0, 11.4]]), put([[-6, -56, 3, 7], [-10, -55.4, 3, 4.4]])], { join: 5, fold: 4 });
      const edge = (v: number): number => clamp(v * 0.7 + 0.5);
      const [crown, cheek, dark] = [linearOf('#b27a2e'), linearOf('#e2cca2'), linearOf('#2a180c')];
      const blend = (a: Vec, b: Vec, t: number): Vec => [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * t) as unknown as Vec;
      const plumage = (px: number, py: number): Vec => {
        const [a, b] = [(px - x) / s, (py - y) / s];
        // A máscara do falcão: a coroa e a nuca pardas, a face clara e o risco escuro que desce do olho.
        const face = edge(b + 57 - (a + 6) * 0.42) * edge(1.6 - a - (b + 50) * 0.16);
        const tear = edge(1.7 - Math.abs(a + 4.6 + (b + 52) * 0.1) - Math.max(0, b + 48.4) * 0.7) * edge(b + 57);
        const barred = 1 + 0.2 * Math.sin(b * 2.3 + a * 0.5) * edge(a - 1);
        return times(blend(blend(times(crown, barred), cheek, face), dark, tear), 0.72);
      };
      head =
        paint('vaso-falcao-l', g('M13 -45C15.4 -54 13 -63.4 5 -66.4C-1 -68.4 -8 -66.4 -11.4 -61.4C-13.4 -58 -13.6 -54 -12.6 -51C-12 -49 -11.6 -46 -11.6 -42H13Z'), form, jarBox(-15, -69, 16, -41), plumage, { step: 1.2, fine: 9 }) +
        // As penas da coroa e da nuca, em escama.
        `<g clip-path="url(#${P}-vaso-falcao-l)"><path d="${[-64, -61, -58, -55, -52, -49, -46].flatMap((b, row) => Array.from({ length: 6 }, (_, i): Pt => [2 + i * 2.7 + (row % 2) * 1.35 + Math.abs(b + 56) * -0.12, b + i * 0.5]).filter(([a]) => a > 1.6 || b < -61)).map(([a, b]) => g(`M${f(a - 1.35)} ${f(b)}Q${f(a - 0.9)} ${f(b + 2.6)} ${f(a + 0.3)} ${f(b + 2.7)}Q${f(a + 1.4)} ${f(b + 2)} ${f(a + 1.35)} ${f(b)}`)).join('')}" fill="none" stroke="#1c0e04" stroke-width="${f(0.42 * s)}" stroke-opacity=".55"/></g>` +
        el(g('M-10.8 -60.6C-15.4 -61.2 -18.8 -57.8 -18 -51.8C-16.6 -54 -14.4 -54.4 -11.6 -53.4C-10.4 -55.6 -10 -58.4 -10.8 -60.6Z'), `fill="#2a2420" filter="url(#${P}-fina)"`) +
        el(g('M-10.8 -60.6C-12.8 -60.8 -14.4 -60.2 -15.6 -59C-14.6 -57.4 -13 -56.6 -11 -56.8C-10.4 -58 -10.4 -59.4 -10.8 -60.6Z'), `fill="#c8922c" filter="url(#${P}-fina)"`) +
        `<circle cx="${f(x - 5.8 * s)}" cy="${f(y - 58 * s)}" r="${f(2.7 * s)}" fill="#0e0804"/><circle cx="${f(x - 5.8 * s)}" cy="${f(y - 58 * s)}" r="${f(1.9 * s)}" fill="#ffc040"/><circle cx="${f(x - 6.1 * s)}" cy="${f(y - 58 * s)}" r="${f(1.1 * s)}" fill="#120a04"/><circle cx="${f(x - 6.6 * s)}" cy="${f(y - 58.7 * s)}" r="${f(0.4 * s)}" fill="#fff"/>` +
        el(g('M-10.4 -61.4C-7.6 -63.6 -3.4 -62.8 -0.8 -59.6C-3.6 -61 -7 -61.4 -10.4 -60Z'), `fill="#3a200c" filter="url(#${P}-fina)"`);
    }
    return (
      `<ellipse cx="${x + 5}" cy="${y + 1}" rx="${19 * s}" ry="${4 * s}" fill="#020308" fill-opacity=".75" filter="url(#${P}-b1)"/>` +
      body +
      `<g clip-path="url(#${P}-vaso-${lid})">` + veins + el(g('M-10.6 -37C-13 -28 -13 -16 -10.4 -6'), `fill="none" stroke="#fffaf0" stroke-width="${f(2.6 * s)}" stroke-opacity=".55" stroke-linecap="round" filter="url(#${P}-b1)"`) + el(g('M13 -42C18 -30 17 -14 13 1'), `fill="none" stroke="#1a1024" stroke-width="${f(9 * s)}" stroke-opacity=".6" filter="url(#${P}-b3)"`) + '</g>' +
      // A coluna de sinais, gravada: dois fios e os sinais, com o lábio de luz do lado de baixo.
      `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#fff4d8" stroke-width=".7" stroke-opacity=".5" transform="translate(.6 .7)">${el(g('M-6 -37.4V-5M6 -37.4V-5'), '')}${signs}</g><g stroke="#4a2c0c" stroke-width="1.1" stroke-opacity=".9">${el(g('M-6 -37.4V-5M6 -37.4V-5'), 'stroke-width=".7"')}${signs}</g></g>` +
      head +
      gold(g('M-13.4 -46C-8 -43.6 8 -43.6 13.4 -46L12.6 -40C7 -38 -7 -38 -12.6 -40Z')) +
      gold(g('M-13 -3.4C-7 -1.6 7 -1.6 13 -3.4L12.4 1.4C7 3 -7 3 -12.4 1.4Z'))
    );
  };

  // ---- o pedestal, por cima do da tumba: a cornija, o toro de ouro, o corpo com o cartucho e os sinais em ouro, o degrau
  // A cornija tem folhas em pé, de lápis e turquesa, cada uma na sua célula.
  let leaves = '';
  const LEAF = ['#2446a4', '#23857c', '#2446a4', '#8e2f20'];
  for (let i = 0; i < 25; i++) {
    const [a, b] = [(i + 0.12) / 25, (i + 0.88) / 25];
    const [top, foot] = [(u: number): number => 82.6 + u * 154.8, (u: number): number => 88.6 + u * 142.8];
    leaves += el(`M${f(top(a))} 303.6Q${f(top((a + b) / 2))} 301.4 ${f(top(b))} 303.6L${f(foot(b))} 311.6H${f(foot(a))}Z`, `fill="${LEAF[i % 4]}"`);
  }
  const sign = (i: number, x: number, y: number, s: number): string => `<path d="${GLYPHS[i]}" transform="translate(${x} ${y}) scale(${s})"/>`;
  const signs = sign(9, 101, 320.6, 1.6) + sign(0, 122, 320.6, 1.6) + sign(5, 182, 320.6, 1.6) + sign(7, 203, 320.6, 1.6);
  // O granito: cristais claros, escuros e rosados, miúdos, espalhados na face polida.
  const rs = rng(1509);
  const specks = (n: number, box: Box, color: string, o: number): string => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const [x, y, s] = [between(rs, box[0], box[2]), between(rs, box[1], box[3]), between(rs, 0.35, 1)];
      d += `M${f(x)} ${f(y)}l${f(s)} ${f(between(rs, -0.7, 0.5))}l${f(between(rs, -0.4, 0.6))} ${f(s)}l${f(-s)} ${f(between(rs, -0.3, 0.3))}Z`;
    }
    return el(d, `fill="${color}" fill-opacity="${o}"`);
  };
  const crystal = (box: Box, n: number): string => specks(n, box, '#cfc4e8', 0.32) + specks(n, box, '#0c0818', 0.5) + specks(Math.round(n / 2), box, '#c890a8', 0.3);
  const plinth =
    `<ellipse cx="162" cy="351" rx="92" ry="3.4" fill="#020308" fill-opacity=".85" filter="url(#${P}-b1)"/><g id="${P}-plinto">` +
    el('M74 351L78 340H242L246 351Z', `fill="url(#${P}-granito)" filter="url(#${P}-rocha)"`) + crystal([79, 341.6, 241, 349.4], 60) +
    el('M78.4 340.7H241.6', 'stroke="#d8ccf4" stroke-width=".7" stroke-opacity=".5"') +
    el('M88 316H232V341H88Z', `fill="url(#${P}-granito)" filter="url(#${P}-rocha)"`) + crystal([90, 318, 230, 338.6], 130) +
    el('M88 336H232V341H88Z', `fill="#05030c" fill-opacity=".45" filter="url(#${P}-b1)"`) +
    el('M80 299.6H240L233 313H87Z', `fill="#14102a" filter="url(#${P}-rocha)"`) +
    `<g filter="url(#${P}-conta)">${leaves}</g>` +
    gold('M79 298.4H241L240 302.4H80Z') +
    gold('M86 312H234V317H86Z') +
    el('M147 322H173C178 322 180 325 180 329C180 333 178 336 173 336H147C142 336 140 333 140 329C140 325 142 322 147 322Z', 'fill="#0a1238"') +
    `<g filter="url(#${P}-aurea)">${el('M147 322H173C178 322 180 325 180 329C180 333 178 336 173 336H147C142 336 140 333 140 329C140 325 142 322 147 322Z', `fill="none" stroke="url(#${P}-ouro-c)" stroke-width="2"`)}</g>` +
    // No cartucho, só o disco e as duas asas: nada escrito.
    el('M155 327.6C151 325.6 146.4 325.4 143.4 327.4C146 328.4 147 329.2 147.4 330.2C149.6 330 150.6 330.8 151.4 332C153 331.6 154.4 331 155 330.4ZM165 327.6C169 325.6 173.6 325.4 176.6 327.4C174 328.4 173 329.2 172.6 330.2C170.4 330 169.4 330.8 168.6 332C167 331.6 165.6 331 165 330.4Z', `fill="#e2b04a" filter="url(#${P}-conta)"`) +
    `<circle cx="160" cy="329" r="3.8" fill="#b3362b" filter="url(#${P}-aurea)"/></g>` +
    // Os sinais ficam fora do grupo espelhado: no chão, soltos, pareciam rabisco.
    `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#d8c8f4" stroke-width="1.1" stroke-opacity=".5" transform="translate(.5 .6)">${signs}</g><g stroke="#0a0616" stroke-width="1.25" transform="translate(-.25 -.3)">${signs}</g><g stroke="#e0a840" stroke-width=".78" filter="url(#${P}-conta)">${signs}</g></g>`;

  // ---- a sala: cada bloco da parede com o seu tom e o chanfro, a sombra do ídolo e o chão de lajes polidas
  let blocks = '';
  for (let y = 18, row = 0; y < 330; y += 30, row++) {
    for (let x = (row % 2 ? 22 : 52) - 62; x < 300; x += 62) {
      const [v, foot] = [between(rs, -1, 1), Math.min(330, y + 30)];
      blocks += el(`M${x + 0.8} ${y + 0.8}H${x + 61.2}V${foot - 0.6}H${x + 0.8}Z`, `fill="${v > 0 ? '#7f9cff' : '#02030e'}" fill-opacity="${(Math.abs(v) * (v > 0 ? 0.09 : 0.24)).toFixed(3)}"`);
      blocks += el(`M${x + 1.4} ${foot - 1.4}V${y + 1.6}H${x + 60.6}`, 'fill="none" stroke="#a4baff" stroke-width=".7" stroke-opacity=".2"') + el(`M${x + 60.6} ${y + 2}V${foot - 1.2}H${x + 1.6}`, 'fill="none" stroke="#01020a" stroke-width="1.1" stroke-opacity=".4"');
    }
  }
  const rowY = [0, 0.62, 1.2, 2, 3, 4, 5.1].map((k) => 330 + 90 * (k / 5) ** 1.4);
  const colX = (i: number, y: number): number => 150 + i * (14 + 0.56 * (y - 330));
  let slabs = '';
  rowY.slice(0, -1).forEach((y0, row) => {
    const y1 = rowY[row + 1]!;
    for (let i = -13; i < 13; i++) {
      const j = i + (row % 2) * 0.5;
      const [x0, x1] = [colX(j, y1), colX(j + 1, y1)];
      if (Math.max(x1, colX(j + 1, y0)) < -4 || Math.min(x0, colX(j, y0)) > 304) continue;
      const far = Math.hypot((x0 + x1) / 2 - 132, ((y0 + y1) / 2 - 350) * 2.6);
      const k = (0.2 + 0.75 * Math.exp(-((far / 105) ** 2))) * between(rs, 0.8, 1.2);
      slabs += el(`M${f(colX(j, y0) + 0.4)} ${f(y0 + 0.3)}L${f(colX(j + 1, y0) - 0.4)} ${f(y0 + 0.3)}L${f(x1 - 0.5)} ${f(y1 - 0.5)}L${f(x0 + 0.5)} ${f(y1 - 0.5)}Z`, `fill="${hexOf(times(linearOf('#26357e'), k))}"`);
      slabs += el(`M${f(colX(j, y0) + 0.8)} ${f(y0 + 0.8)}H${f(colX(j + 1, y0) - 0.8)}`, `stroke="#9cb4ff" stroke-width=".5" stroke-opacity="${(0.3 * k).toFixed(2)}"`);
    }
  });
  const floor =
    `<rect y="330" width="300" height="90" fill="#04061a"/>${slabs}` +
    `<rect y="326" width="300" height="9" fill="#01020a" fill-opacity=".7" filter="url(#${P}-b2)"/><rect y="330" width="300" height="90" fill="url(#${P}-poca)" style="mix-blend-mode:screen"/>`;
  const wall = `<g mask="url(#${P}-glifo-m)">${blocks}</g>`;
  const cast = `<g clip-path="url(#${P}-acima)"><g fill="#02030e" opacity=".5" filter="url(#${P}-b6)" transform="translate(19 9)">${[BUST, ARM_R, HEAD, EAR, EAR_FAR, WIG].map((d) => el(d, '')).join('')}</g></g>`;

  const jars = jar(42, 340, 1.12, 'chacal') + jar(270, 340, 1.12, 'falcao');
  const mirrored = (id: string, y: number): string => `<use href="#${P}-${id}" transform="matrix(1 0 0 -1 0 ${y})"/>`;
  const fundo =
    group(`${P}-fundo-longe`, t.longe + wall + `<rect width="300" height="420" fill="url(#${P}-aureola)" style="mix-blend-mode:screen"/>` + cast) +
    group(`${P}-fundo-meio`, floor + `<g mask="url(#${P}-espelho)" filter="url(#${P}-b05)">${mirrored('plinto', 703)}<g opacity=".34">${mirrored('vasos', 684)}</g></g>` + plinth + `<g id="${P}-vasos">${jars}</g>`);

  // ---- o busto: os ombros de basalto, o colar em fileiras com as gotas e o escaravelho alado
  const stone3 = basalt();
  const turn = (a: number): number => (0.92 + 0.4 * Math.max(0, Math.cos(a - Math.PI * 0.72))) * (1 - 0.35 * clamp((a - 2.5) / 0.6));
  const tone = (hex: string, k: number): string => hexOf(times(linearOf(hex), k));
  const band = (u0: number, u1: number, a0 = 0, a1 = Math.PI, n = 40): string => {
    const at = (u: number, i: number): Pt => collarAt(u, a0 + ((a1 - a0) * i) / n);
    const pts = [...Array.from({ length: n + 1 }, (_, i) => at(u0, i)), ...Array.from({ length: n + 1 }, (_, i) => at(u1, n - i))];
    return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z';
  };
  const FAIENCE = [['#4a78f0', 0.37, 0.43, 34], ['#ff6a36', 0.47, 0.68, 25], ['#5ceccf', 0.72, 0.91, 30]] as const;
  const beads = new Map<string, string>();
  FAIENCE.forEach(([c, u0, u1, n]) => {
    for (let i = 0; i < n; i++) {
      const [a0, a1] = [((i + 0.06) / n) * Math.PI, ((i + 0.94) / n) * Math.PI];
      const fill = tone(c, Math.round(turn(a0) * between(r, 0.8, 1.2) * 12) / 12);
      beads.set(fill, (beads.get(fill) ?? '') + [collarAt(u0, a0), collarAt(u0, a1), collarAt(u1, a1), collarAt(u1, a0)].map(([x, y], j) => `${j ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z');
    }
  });
  let drops = '';
  let cores = '';
  for (let i = 0; i < 25; i++) {
    const a = Math.PI * (0.035 + (i / 24) * 0.93);
    const [x, y] = collarAt(0.97, a);
    // As gotas pendem: viram para o chão, mais do que para fora.
    const m = place(x, y, ((a * 180) / Math.PI - 90) * 0.62);
    drops += move('M-2.3 -1C-3.2 3.6 -2.2 6.8 0 8.4C2.2 6.8 3.2 3.6 2.3 -1Z', m);
    cores += move('M-1 1C-1.6 3.6 -1.1 5.2 0 6.2C1.1 5.2 1.6 3.6 1 1Z', m);
  }
  const plate = band(0, 1);
  const collar =
    // A sombra do colar no peito.
    `<g clip-path="url(#${P}-pedra-toda)"><path d="${band(0.2, 1.12)}" fill="#010204" fill-opacity=".8" filter="url(#${P}-b2)" transform="translate(3 6)"/></g>` +
    `<g clip-path="url(#${P}-pedra-toda)">${gold(drops)}${el(cores, `fill="#3cb4c4" filter="url(#${P}-conta)"`)}</g>` +
    el(plate, `fill="url(#${P}-peito)" filter="url(#${P}-aurea)"`) + `<g filter="url(#${P}-conta)">${[...beads].map(([c, d]) => el(d, `fill="${c}"`)).join('')}</g>` +
    el(band(0, 0.35), `fill="url(#${P}-peito)" filter="url(#${P}-aurea)"`) + el(band(0.075, 0.095), 'fill="#7a4c10" fill-opacity=".7"') + el(band(0.095, 0.115), 'fill="#fff0b8" fill-opacity=".6"') + gold(band(0.935, 1));
  // O escaravelho do peito: o corpo de lápis, as asas em células de lápis, turquesa e cornalina com aro de ouro, o disco de cornalina.
  let vanes = '';
  let feathers = '';
  let bones = '';
  for (const s of [-1, 1]) {
    const flip = (d: string): string => (s < 0 ? move(d, [-1, 0, 0, 1, 322, 0]) : d);
    const top = spine([[166, 281], [172, 274.6], [182, 271.4], [193, 272], [201, 275.4]], 30);
    for (let i = 7; i >= 0; i--) {
      const u = i / 7;
      const k = top[Math.round(u * 28)]!;
      const len = 11.4 + 5.6 * Math.sin(Math.PI * clamp(u * 0.85 + 0.12));
      const m = place(k.p[0], k.p[1], 4 - u * 66);
      const vane = (w: number, a: number, b: number): string => flip(move(`M${-w * 0.7} ${a}L${-w} ${b - 2.4}C${-w} ${b + 0.4} ${w} ${b + 0.4} ${w} ${b - 2.4}L${w * 0.7} ${a}Z`, m));
      vanes += vane(3.3, -1, len);
      feathers += gold(vane(3.3, -1, len)) + el(vane(2.3, 2.6, len * 0.5), `fill="#ff6a36" filter="url(#${P}-conta)"`) + el(vane(2.4, len * 0.5 + 1.1, len - 1.1), `fill="#5ceccf" filter="url(#${P}-conta)"`);
    }
    bones += flip(ribbon(top, (u) => 2.3 - u * 1.1));
  }
  const legs = [-1, 1].map((s) => [[[161 + s * 6, 277], [161 + s * 9.4, 272], [161 + s * 5.4, 268]], [[161 + s * 6, 290], [161 + s * 10.4, 294], [161 + s * 8, 299]]].map((p) => inlay(p as unknown as Pt[], 1.1, 0.7)).join('')).join('');
  const chain = [-1, 1].map((s) => inlay([[161 + s * 16, 258], [161 + s * 17, 266], [161 + s * 17.4, 273]], 0.9, 0.9)).join('');
  const pectoral =
    `<g clip-path="url(#${P}-busto)"><path d="${vanes}" fill="#010204" fill-opacity=".85" filter="url(#${P}-b1)" transform="translate(2 3)"/></g>` +
    gold(chain) + feathers +
    gold(bones) + gold(legs) +
    // O escaravelho: a cabeça, o tórax e os élitros, num aro de ouro.
    gold('M161 272.4C167.6 272.4 170.6 277 170.4 282.4C171.4 289 168.4 296.4 161 298.4C153.6 296.4 150.6 289 151.6 282.4C151.4 277 154.4 272.4 161 272.4Z') +
    el('M156.4 276.4C157.4 274 164.6 274 165.6 276.4L166.6 278H155.4ZM153.6 282.6C153.4 279.8 154.4 278.8 155.4 278.8H166.6C167.6 278.8 168.6 279.8 168.4 282.6ZM153.4 283.6H160.5V296.4C155 294.4 152.6 289 153.4 283.6ZM161.5 283.6H168.6C169.4 289 167 294.4 161.5 296.4Z', `fill="#2a52c0" filter="url(#${P}-aurea)"`) +
    `<circle cx="161" cy="267.6" r="5.2" fill="url(#${P}-ouro-c)" filter="url(#${P}-aurea)"/><circle cx="161" cy="267.6" r="3.9" fill="#b3301e" filter="url(#${P}-aurea)"/>`;

  // ---- a cabeça: o perfil em planos de basalto, com os traços incrustados em ouro
  /** Um pano entre duas beiras: `t` desce por elas, `v` vai da frente às costas, e o meio pende `sag`. */
  const cloth = (front: readonly Pt[], back: readonly Pt[], sag: (t: number) => number) => {
    const [a, b] = [spine(front, 200), spine(back, 200)];
    return (t: number, v: number): Pt => {
      const k = clamp(t) * 199;
      const [i, w] = [Math.min(198, Math.floor(k)), k - Math.min(198, Math.floor(k))];
      const on = (c: typeof a): Pt => [c[i]!.p[0] + (c[i + 1]!.p[0] - c[i]!.p[0]) * w, c[i]!.p[1] + (c[i + 1]!.p[1] - c[i]!.p[1]) * w];
      const [p, q] = [on(a), on(b)];
      return [p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v + sag(t) * 4 * v * (1 - v)];
    };
  };
  const cap = cloth(WIG_FRONT.slice(1), [[161, 110.6], [174, 106.6], [192, 105.6], [206, 109.6], [215, 121], [220.4, 138], [223, 158], [225.4, 178], [229.6, 198], [236, 217], [240, 229]], ramp([[0, -2], [0.4, 1.4], [1, 2.6]]));
  const flap = cloth([[181.4, 208], [183.4, 220], [186.4, 235], [190, 250]], [[211.4, 220], [213.4, 231], [215, 241], [216, 250]], () => 2.2);
  const VS = [0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1];
  const strip = (at: (t: number, v: number) => Pt, t0: number, t1: number, vs = VS): string =>
    [...vs.map((v) => at(t0, v)), ...vs.map((v) => at(t1, 1 - v))].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z';
  let gilt = '';
  for (let i = 0; i < 11; i++) gilt += strip(cap, i / 11 + 0.012, i / 11 + 0.052);
  for (let i = 0; i < 5; i++) gilt += strip(flap, i / 5 + 0.03, i / 5 + 0.118);
  // As pregas acompanham as beiras do pano, da testa à barra.
  const pleat = (at: (t: number, v: number) => Pt, v: number, n: number): string => ribbon(spine(Array.from({ length: n }, (_, i) => at(i / (n - 1), v)), n * 2), () => 0.34);
  const locks = Array.from({ length: 12 }, (_, i) => pleat(cap, (i + 0.6) / 12.4, 9)).join('') + Array.from({ length: 6 }, (_, i) => pleat(flap, (i + 0.6) / 6.2, 4)).join('');
  const dark = (d: string, w: number, o: number, blur: string): string => el(d, `fill="none" stroke="#02030c" stroke-width="${w}" stroke-opacity="${o}" filter="url(#${P}-${blur})"`);
  const glow = (d: string, color: string, w: number, o: number, blur: string): string => el(d, `fill="none" stroke="${color}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round" filter="url(#${P}-${blur})" style="mix-blend-mode:screen"`);
  const pano =
    `<g id="${P}-pano" clip-path="url(#${P}-peruca)">${el(WIG, `fill="url(#${P}-lapis)"`)}${el(LAPPET, `fill="url(#${P}-lapis)"`)}${el(locks, 'fill="#050b30" fill-opacity=".5"')}${el(locks, 'fill="#8fb0ff" fill-opacity=".28" transform="translate(.8 .1)"')}<g filter="url(#${P}-listra)">${el(gilt, `fill="url(#${P}-peito)"`)}</g></g>`;
  /** As costas: o crânio e a nuca, por trás do ombro. A orelha faz sombra no pano. */
  const wigBack =
    `<g clip-path="url(#${P}-perfil)"><path d="${WIG}" fill="#010204" fill-opacity=".8" filter="url(#${P}-b2)" transform="translate(-3 4)"/></g>` +
    `<g clip-path="url(#${P}-ombro)">${pano}<g clip-path="url(#${P}-peruca)">` +
    // O redondo da cabeça: a luz corre no alto e na nuca; a beira de trás e o pé afundam.
    dark('M214 122C222 142 224 166 227 186C229 200 234 212 240 224', 11, 0.7, 'b3') + dark('M180 213C200 213 224 216 238 246', 9, 0.8, 'b3') + dark('M166 130C171 142 173 158 176 172C179 188 181 200 183 212', 5, 0.55, 'b2') +
    el(EAR, `fill="#010204" fill-opacity=".8" filter="url(#${P}-b2)" transform="translate(4 3)"`) +
    glow('M203 119C209 134 211 154 213 172', '#fff2cc', 8, 0.36, 'b3') + glow('M156 117C160 114.4 164 112.6 169 111.4', '#fff2cc', 3, 0.5, 'b1') +
    glow('M212 124C218 138 220.4 156 222 170C224 186 228 200 233 213', '#4a7cff', 2.6, 0.55, 'b1') + '</g></g>';
  /** A aba: o mesmo pano, por cima do colar, com a barra de ouro. */
  const wigFlap =
    `<g clip-path="url(#${P}-ombro-baixo)"><path d="${LAPPET}" fill="#010204" fill-opacity=".75" filter="url(#${P}-b2)" transform="translate(3.4 4)"/></g>` +
    `<g clip-path="url(#${P}-aba)"><use href="#${P}-pano"/>` +
    dark('M178 180C181 200 184 226 190 250', 6, 0.6, 'b2') + dark('M203 190C209 204 213 224 216 250', 8, 0.72, 'b3') + glow('M190 188C193 206 196 226 200 246', '#fff2cc', 6, 0.34, 'b3') + '</g>' +
    // A faixa de ouro cinge a testa e desce pela frente até a barra.
    gold(ribbon(spine([...WIG_FRONT, [184, 224], [190, 249]], 90), ramp([[0, 1.5], [0.12, 2.5], [0.3, 2.2], [1, 2.2]]))) +
    gold('M188.6 243.8C197 246.2 207 246 215.2 243L216 249.8C207 253 198 253.6 190 251.8Z');
  // A orelha: a casca de basalto e, dentro, a concha de ouro com os pelos gravados de baixo para cima.
  const ear = (id: string, d: string, inner: string, shell: Part, rows: readonly (readonly [number, number, number])[], dim: number): string => {
    const [y0, y1] = [rows[0]![0], rows.at(-1)![0]];
    const [mid, half] = [ramp(rows.map(([y, c]) => [y, c])), ramp(rows.map(([y, , w]) => [y, w]))];
    const box: Box = [mid(y1) - 24, y0 - 18, mid(y1) + 24, y1 + 10];
    let hairs = '';
    for (let i = 0; i < 7; i++) {
      const v = -0.72 + i * 0.24;
      const reach = y0 + (y1 - y0) * (0.2 + 0.32 * Math.abs(v) + (i % 2) * 0.1);
      hairs += ribbon(spine([y1, y1 * 0.6 + reach * 0.4, reach].map((y): Pt => [mid(y) + v * half(y), y]), 14), (u) => 0.62 * (1 - u) + 0.06);
    }
    return (
      paint(id, d, bulk([shell]), box, () => times(BASALT, dim)) +
      `<g style="mix-blend-mode:screen" opacity="${dim}">${el(d, `fill="#000" filter="url(#${P}-contra)" opacity=".6"`)}${el(d, `fill="#000" filter="url(#${P}-costas)"`)}</g>` +
      gold(inner) + `<g transform="translate(${f(mid(y1) * 0.12)} ${f(y1 * 0.1)}) scale(.88 .9)">` + paint(`${id}-concha`, inner, bowl(rows, 5.4), box, () => times(GILT, dim * 0.85), { step: 1.7, fine: 6 }) +
      `<g clip-path="url(#${P}-${id}-concha)">${el(hairs, 'fill="#3a1e06" fill-opacity=".6"')}${el(hairs, 'fill="#ffe2a0" fill-opacity=".35" transform="translate(.7 .2)"')}</g></g>`
    );
  };
  const earFar = ear('orelha-l', EAR_FAR, EAR_FAR_IN, limb([[162, 134, 0, 14], [162, 104, 0, 13], [162, 78, 0, 8.4], [162, 55, 0, 1.6]]), [[68, 162.6, 1], [82, 162.2, 4.6], [100, 162, 7], [132, 163, 6.6]], 0.62);
  const earNear = ear('orelha-p', EAR, EAR_IN, limb([[181, 130, 0, 18.6], [182, 108, 0, 18.4], [181, 76, 0, 11.6], [180, 46, 0, 1.8]]), [[60, 181, 1], [80, 181.3, 7], [104, 182, 10.2], [116, 182, 10.2], [126, 182, 7], [132.4, 181.8, 2]], 1);
  const head =
    stone3.head +
    // O nariz sai da mesma pedra, mais fosco; a boca é um talho que afina para a bochecha.
    el('M84.4 163.4C84 159 88.4 156.4 93.6 156.7C95.6 158.4 96 161 94.6 163.4C93 166 90.4 167.4 88 168.8C86 167.6 84.8 166 84.4 163.4Z', `fill="#0c0e12" filter="url(#${P}-fina)"`) +
    el('M86.6 163C87.4 160.8 90.2 160.6 91.4 162.2C91 163.6 89.8 163.4 88.8 163.4C88 163.6 87.2 164 86.6 163Z', 'fill="#000"') +
    el(inlay([[88.4, 170.4], [103, 174.2], [118, 177], [130, 178.2], [140, 178]], 1, 0), 'fill="#030405"');
  const EYE = 'M129.6 147.4C134 139.4 145 136.6 154 141.6C149 149 138 151 129.6 147.4Z';
  const detalhe =
    el('M126.6 148.6C131.6 136.8 146 132.8 157.4 141C151 151.8 137 154 126.6 148.6Z', 'fill="#030405"') +
    `<clipPath id="${P}-iris"><path d="${EYE}"/></clipPath>` +
    el(EYE, `fill="url(#${P}-olho)"`) +
    `<g clip-path="url(#${P}-iris)"><circle cx="142" cy="143.4" r="5.4" fill="#e8860c"/><circle cx="142" cy="143.4" r="4.5" fill="#ffb62a"/><circle cx="141.6" cy="143.2" r="2.9" fill="#120802"/>` +
    // A pálpebra de cima faz sombra no olho.
    el('M129.6 147.4C134 139.4 145 136.6 154 141.6', `fill="none" stroke="#2a0e02" stroke-width="3.4" stroke-opacity=".75" filter="url(#${P}-b05)"`) + `</g><circle cx="140" cy="141.6" r="1" fill="#fff"/>` +
    // O contorno do olho à egípcia, em ouro: a arcada, a linha que o alonga e a lágrima, mais grossos no meio.
    gold(inlay([[126.6, 141.8], [133, 133.4], [146, 129], [160.4, 133.8]], 1.75)) +
    gold(inlay([[125.4, 148], [133, 152.8], [146, 151.8], [156, 144.4], [167, 141.2]], 1.45)) + gold(inlay([[128.6, 146], [134, 138.4], [145, 135.4], [156.4, 141.6]], 0.85)) +
    gold(inlay([[137, 152], [138.4, 158], [137, 164], [133.6, 168.6]], 1.3)) +
    // Os três fios de contas que descem a cana do focinho.
    `<g filter="url(#${P}-aurea)">${el('M106 154.6C112 152 118 148.4 123 144.4', `fill="none" stroke="url(#${P}-ouro-c)" stroke-width="1.5" stroke-linecap="round" stroke-dasharray=".1 3.6"`)}</g>`;

  // Os recortes: um fio de luz do lado do feixe, no perfil e no braço, e o azul da sala no outro braço. O colar e a peruca passam por cima.
  const rim = (d: string, side: string, o: number): string => `<g style="mix-blend-mode:screen" opacity="${o}">${el(d, `fill="#000" filter="url(#${P}-${side})"`)}</g>`;
  const corpo =
    stone3.bust + rim(ARM, 'contra', 0.6) + rim(ARM_R, 'costas', 0.5) +
    // O lustro que corre no braço polido.
    `<g style="mix-blend-mode:screen" fill="none" stroke-linecap="round" filter="url(#${P}-b2)">${el('M99 238C96.6 254 96.6 274 98.4 292', 'stroke="#c4d4ea" stroke-width="4.4" stroke-opacity=".42"')}${el('M216 254C217.4 266 217.4 280 216.4 292', 'stroke="#a8bce0" stroke-width="3.4" stroke-opacity=".2"')}</g>` + earFar + head + rim(HEAD, 'contra', 0.6) +
    // O queixo faz sombra no pescoço: o brilho dali não disputa com o rosto.
    `<g clip-path="url(#${P}-perfil)"><path d="M128 196C146 200 160 200 200 184V250H128Z" fill="#0a0b10" fill-opacity=".55" filter="url(#${P}-b6)"/></g>` + wigBack + `<g clip-path="url(#${P}-orelha)">${earNear}</g>` + dark('M163.4 126.4C168 134 174 137.8 181.6 137.8C189 137.8 196 133.6 200.4 125.4', 1.6, 0.8, 'b05') +
    `<g clip-path="url(#${P}-colar-vista)">${collar}</g>` + wigFlap + pectoral;

  const luz =
    // O olho aceso.
    `<ellipse cx="142" cy="143" rx="16" ry="9" fill="#ffc840" fill-opacity=".36" filter="url(#${P}-b3)"/>`;
  const artefato =
    group(`${P}-artefato-sombra`, `<ellipse cx="164" cy="300.6" rx="72" ry="5" fill="#020308" fill-opacity=".7" filter="url(#${P}-b1)"/>`) +
    group(`${P}-artefato-corpo`, corpo) +
    group(`${P}-artefato-detalhe`, detalhe) +
    group(`${P}-artefato-luz`, luz);

  let dust = '';
  for (let i = 0; i < 34; i++) {
    const y = between(r, 40, 300);
    const x = 150 - (y / 300) * 52 + between(r, -22, 22);
    if (stone3.over(x, y)) continue;
    dust += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 1))}"/>`;
  }
  const embers: Pt = [160, 180];
  // Nada de poeira em cima da pedra: no focinho parecia sujeira.
  const loose = (body: string): string => body.replace(/<circle cx="([\d.]+)" cy="([\d.]+)"[^>]*\/>/g, (dot, x, y) => (stone3.over(Number(x), Number(y)) ? '' : dot));
  const efeitos = `<g fill="#fff0c8" fill-opacity=".45">${dust}</g><g fill="#ffd890" fill-opacity=".6">${loose(motes(1502, 26, embers[0], embers[1], 120, 110, 0.3, 1))}</g><g fill="#ffc860" filter="url(#${P}-b1)">${loose(motes(1503, 10, 150, 200, 110, 90, 0.7, 1.6))}</g>${grain.body}`;

  return { defs, fundo, figura: artefato, primeiroPlano: '', efeitos };
}

export const anubis: CardSpec = {
  deck: 'egipcio',
  file: 'coringa-anubis',
  key: 'WILD',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  crest: 'escaravelho',
  about: 'O ídolo de Anúbis: busto de basalto e ouro com cabeça de chacal de perfil e olho de ouro aceso, com o escaravelho alado no peito, sobre o pedestal, entre dois vasos canópicos.',
  draw,
};
