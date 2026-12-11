/**
 * Humano 4, o Assassino (faixa 2: mais perigoso que o soldado). Visto de baixo, curvado para a frente como quem vai saltar, recortado
 * contra a lua de sangue: o capuz fundo e escuro, de onde só saem os dois olhos vermelhos acesos e as mechas caídas; a máscara de pano
 * carmim cobre o resto do rosto. Couro negro justo, as correias em X com as facas de arremesso, os braçais em gomos, a faixa carmim
 * batendo ao vento. Nas duas mãos, fechadas nos cabos, as lâminas longas e curvas de dorso serrilhado sobem pelos lados como garras,
 * molhadas de sangue que escorre e pinga. Atrás, as torres em ruína, os corvos e a névoa vermelha rente ao chão. A luz vem de trás (a lua)
 * e recorta a figura de vermelho; a frente fica no escuro. Família de cor: negro, carmim e aço.
 */
import { between, blurs, f, group, motes, piecesFill, rimMaskPieces, rng, tube, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { ash, calmShade, glints, grain, silhouette, smokeFilter, strands } from './comum.ts';

const P = 'h04';

const MOON = [150, 176, 84] as const;

/** Espelha um caminho só de comandos absolutos com pares `x y` (M, L, Q, C, Z) na vertical do meio da carta. */
const mirror = (d: string): string => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x: string, y: string) => `${f(300 - Number(x))} ${y}`);

const CLOAK = 'M98 214Q60 262 50 330Q44 380 40 424H260Q256 380 250 330Q240 262 202 214Z';
const HOOD = 'M114 168Q108 116 150 104Q192 116 186 168Q194 196 190 216Q150 228 110 216Q106 196 114 168Z';
const FACE = 'M134 152Q136 136 150 134Q164 136 166 152Q168 172 160 186Q150 194 140 186Q132 172 134 152Z';
const MASK = 'M134 170Q150 165 166 170Q167 180 159 189Q150 196 141 189Q133 180 134 170Z';
const TORSO = 'M92 216Q120 200 150 204Q180 200 208 216Q214 238 198 258L190 302Q150 314 110 302L102 258Q86 238 92 216Z';
const PAULDRON_L = 'M82 224Q84 200 112 198Q130 204 128 224Q116 240 94 240Q82 236 82 224Z';
const PAULDRON_R = mirror(PAULDRON_L);
const LEG_L = 'M112 296Q96 330 92 360Q88 392 84 424L114 424Q116 392 120 366Q128 336 142 306Z';
const LEG_R = mirror(LEG_L);
const ARM_UP_L: readonly Pt[] = [
  [104, 222],
  [86, 240],
  [76, 264],
];
const ARM_LOW_L: readonly Pt[] = [
  [76, 262],
  [78, 288],
  [84, 310],
];
const ARM_UP_R: readonly Pt[] = ARM_UP_L.map(([x, y]) => [300 - x, y] as const);
const ARM_LOW_R: readonly Pt[] = ARM_LOW_L.map(([x, y]) => [300 - x, y] as const);
const UPPER_L = tube(ARM_UP_L, 11, 9.4);
const UPPER_R = tube(ARM_UP_R, 11, 9.4);
const LOWER_L = tube(ARM_LOW_L, 9.4, 8);
const LOWER_R = tube(ARM_LOW_R, 9.4, 8);
const FIST_L = 'M72 308Q73 298 84 298Q95 300 95 311Q95 323 84 325Q72 323 72 308Z';
const FIST_R = mirror(FIST_L);
const SASH = 'M106 292Q150 306 194 292L196 306Q150 320 104 306Z';
const SASH_TAIL = 'M184 304Q216 318 238 350Q250 372 270 384Q244 388 228 366Q208 338 178 316ZM176 310Q200 330 214 362Q222 380 236 398Q214 394 206 372Q194 344 170 318Z';
const SCARF = 'M160 184Q190 186 214 176Q240 166 266 174Q246 160 218 160Q190 164 164 172Z';

const PIECES = [CLOAK, HOOD, TORSO, PAULDRON_L, PAULDRON_R, LEG_L, LEG_R, UPPER_L, UPPER_R, LOWER_L, LOWER_R, FIST_L, FIST_R, SASH, SASH_TAIL, SCARF];

type Curve = readonly [Pt, Pt, Pt, Pt];

/** As lâminas: base no punho, dois controles e a ponta (uma cúbica); a direita é o espelho da esquerda. */
const BLADE_L: Curve = [
  [82, 300],
  [52, 268],
  [22, 226],
  [42, 138],
];
const BLADE_R: Curve = [BLADE_L[0], BLADE_L[1], BLADE_L[2], BLADE_L[3]].map(([x, y]) => [300 - x, y] as const) as unknown as Curve;

type Blade = { body: string; edge: string; fuller: string; blood: string; drops: Pt[]; base: Pt; n: Pt };

/** A lâmina longa e curva: corpo (com o dorso serrilhado para fora), o fio de dentro, o sulco, o sangue no fio e as gotas. */
function curvedBlade(c: Curve, w0: number): Blade {
  const [b, c1, c2, t] = c;
  const N = 44;
  const pts: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const k0 = (1 - u) ** 3;
    const k1 = 3 * (1 - u) ** 2 * u;
    const k2 = 3 * (1 - u) * u * u;
    const k3 = u ** 3;
    pts.push([k0 * b[0] + k1 * c1[0] + k2 * c2[0] + k3 * t[0], k0 * b[1] + k1 * c1[1] + k2 * c2[1] + k3 * t[1]]);
  }
  const inner: Pt[] = [];
  const outer: Pt[] = [];
  const mid: Pt[] = [];
  const bloodLine: Pt[] = [];
  let n0: Pt = [1, 0];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)]!;
    const z = pts[Math.min(N, i + 1)]!;
    const dx = z[0] - a[0];
    const dy = z[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    let nx = -dy / l;
    let ny = dx / l;
    // O fio fica do lado de dentro (virado para o corpo, o meio da carta).
    if (nx * (150 - p[0]) < 0) {
      nx = -nx;
      ny = -ny;
    }
    if (i === 0) n0 = [nx, ny];
    const u = i / N;
    const w = w0 * (1 - u) ** 0.55 * (0.75 + 0.55 * Math.sin(Math.PI * u * 0.9)) + 0.2;
    const tooth = i > 6 && i < N - 6 && i % 3 === 0 ? 3.4 : 0;
    inner.push([p[0] + nx * w * 0.55, p[1] + ny * w * 0.55]);
    outer.push([p[0] - nx * (w * 0.45 + tooth), p[1] - ny * (w * 0.45 + tooth)]);
    mid.push([p[0] - nx * w * 0.05, p[1] - ny * w * 0.05]);
    if (u < 0.55) bloodLine.push([p[0] + nx * w * 0.3, p[1] + ny * w * 0.3]);
  });
  const coords = (q: readonly Pt[]): string => q.map(([x, y]) => `${f(x)} ${f(y)}`).join('L');
  const body = `M${coords(inner)}L${coords([...outer].reverse())}Z`;
  const drops = [0.08, 0.2, 0.34, 0.46].map((u) => inner[Math.round(u * N)]!);
  return { body, edge: `M${coords(inner)}`, fuller: `M${coords(mid.slice(3, Math.round(N * 0.62)))}`, blood: `M${coords(bloodLine)}`, drops, base: b, n: n0 };
}

function draw() {
  const r = rng(404);
  const [mx, my, mr] = MOON;
  const bl = curvedBlade(BLADE_L, 9);
  const br = curvedBlade(BLADE_R, 9);

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, 0, 3)}
${silhouette(`${P}-silhueta`, PIECES)}
${grain(`${P}-lua-tex`, 0.05, 0.05, 41, 1.6, [0.25, 0.02, 0.02], 4)}
${grain(`${P}-couro-tex`, 1, 0.6, 42, 1.1)}
${grain(`${P}-pano-tex`, 0.08, 0.8, 43, 1.2)}
${grain(`${P}-aco-tex`, 1.8, 0.2, 45, 1)}
${smokeFilter(`${P}-nevoa`, 44, [0.55, 0.12, 0.12], 0.01, 0.04)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060104"/><stop offset=".45" stop-color="#2a060a"/><stop offset=".75" stop-color="#1a0306"/><stop offset="1" stop-color="#060103"/></linearGradient>
<radialGradient id="${P}-lua" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#ffb08a"/><stop offset=".45" stop-color="#e8442a"/><stop offset="1" stop-color="#7a0c0c"/></radialGradient>
<radialGradient id="${P}-luar" gradientUnits="userSpaceOnUse" cx="${mx}" cy="${my}" r="210"><stop offset="0" stop-color="#ff5a3a" stop-opacity=".55"/><stop offset=".45" stop-color="#8a1010" stop-opacity=".22"/><stop offset="1" stop-color="#8a1010" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-couro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2e2228"/><stop offset=".5" stop-color="#120c10"/><stop offset="1" stop-color="#040204"/></linearGradient>
<linearGradient id="${P}-capa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1014"/><stop offset=".6" stop-color="#0a0608"/><stop offset="1" stop-color="#020102"/></linearGradient>
<linearGradient id="${P}-carmim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e02a3a"/><stop offset=".5" stop-color="#8a0e1c"/><stop offset="1" stop-color="#2a0206"/></linearGradient>
<linearGradient id="${P}-aco" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a0e10"/><stop offset=".35" stop-color="#f4e4e0"/><stop offset=".5" stop-color="#9a8888"/><stop offset=".75" stop-color="#e8c8c0"/><stop offset="1" stop-color="#1a0a0c"/></linearGradient>
<linearGradient id="${P}-prata" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0e8ec"/><stop offset=".5" stop-color="#8a8090"/><stop offset="1" stop-color="#2a2430"/></linearGradient>
<linearGradient id="${P}-sombra-capuz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#010001" stop-opacity="1"/><stop offset=".75" stop-color="#010001" stop-opacity=".85"/><stop offset="1" stop-color="#010001" stop-opacity=".3"/></linearGradient>
<radialGradient id="${P}-brasa-olho" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe0a0"/><stop offset=".35" stop-color="#ff3a1a"/><stop offset="1" stop-color="#ff1a0a" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-sangue" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff5a5a"/><stop offset=".4" stop-color="#9a0010"/><stop offset="1" stop-color="#2a0004"/></radialGradient>
<linearGradient id="${P}-nevoa-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#fff"/></linearGradient>
<mask id="${P}-nevoa-m" maskUnits="userSpaceOnUse" x="0" y="300" width="300" height="120"><rect y="300" width="300" height="120" fill="url(#${P}-nevoa-g)"/></mask>
<clipPath id="${P}-tronco-clip"><path d="${TORSO}"/></clipPath>
<clipPath id="${P}-lua-clip"><circle cx="${mx}" cy="${my}" r="${mr}"/></clipPath>
<clipPath id="${P}-rosto-clip"><path d="${FACE}"/></clipPath>
<clipPath id="${P}-capa-clip"><path d="${CLOAK}"/></clipPath>`;

  // ---- fundo: o céu de sangue, a lua vermelha, as torres em ruína e os corvos
  let craters = '';
  for (let i = 0; i < 10; i++) {
    const a = between(r, 0, Math.PI * 2);
    const d = between(r, 0, mr * 0.82);
    craters += `<circle cx="${f(mx + Math.cos(a) * d)}" cy="${f(my + Math.sin(a) * d)}" r="${f(between(r, 3, 13))}"/>`;
  }
  const crow = (x: number, y: number, s: number): string =>
    `M${f(x - 7 * s)} ${f(y - 2 * s)}Q${f(x - 3 * s)} ${f(y - 5 * s)} ${f(x)} ${f(y)}Q${f(x + 3 * s)} ${f(y - 5 * s)} ${f(x + 7 * s)} ${f(y - 2 * s)}Q${f(x + 3 * s)} ${f(y - 2 * s)} ${f(x)} ${f(y + 1.6 * s)}Q${f(x - 3 * s)} ${f(y - 2 * s)} ${f(x - 7 * s)} ${f(y - 2 * s)}Z`;
  const crows = (
    [
      [160, 72, 1],
      [178, 92, 0.8],
      [146, 100, 0.7],
      [196, 64, 0.6],
      [236, 150, 0.9],
      [70, 140, 0.7],
    ] as const
  )
    .map(([x, y, s]) => crow(x, y, s))
    .join('');
  // As torres em ruína, longe, dos dois lados.
  const towers =
    'M0 330V250L8 246V230L14 226L18 232V246L26 250L30 276L36 280V330Z' +
    'M300 330V262L292 258V238L286 232L282 240V256L272 262L270 290L262 296V330Z' +
    'M40 330V300L52 296L58 304V330ZM236 330V306L248 300L256 310V330Z';
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-luar)"/>` +
    `<circle cx="${mx}" cy="${my}" r="${mr}" fill="url(#${P}-lua)"/>` +
    `<g clip-path="url(#${P}-lua-clip)"><g fill="#5a0606" fill-opacity=".35">${craters}</g><rect x="${mx - mr}" y="${my - mr}" width="${mr * 2}" height="${mr * 2}" fill="#fff" filter="url(#${P}-lua-tex)" opacity=".5"/></g>` +
    `<path d="M40 150Q100 140 160 150T290 146M10 210Q80 200 140 208T280 206" fill="none" stroke="#1a0206" stroke-width="5" stroke-opacity=".6" filter="url(#${P}-b2)"/>` +
    `<path d="${towers}" fill="#0c0204"/>` +
    `<path d="${crows}" fill="#060102"/>`;
  const fundoMeio =
    `<path d="M-10 330Q80 320 150 326T310 322V430H-10Z" fill="#0a0204"/>` +
    `<rect width="300" height="420" fill="#060103" fill-opacity=".84" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o assassino
  const sombra = `<g filter="url(#${P}-b6)" fill="#000" fill-opacity=".5">${piecesFill(PIECES, '#000')}</g>`;
  const capa =
    `<path d="${CLOAK}" fill="url(#${P}-capa)"/>` +
    `<path d="${CLOAK}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".16"/>` +
    `<g clip-path="url(#${P}-capa-clip)"><path d="M70 280Q60 340 54 430M230 280Q240 340 246 430M92 300Q86 360 84 430M208 300Q214 360 216 430" fill="none" stroke="#2a141a" stroke-width="2" stroke-opacity=".8"/></g>`;
  const pernas =
    `<path d="${LEG_L}" fill="url(#${P}-couro)"/><path d="${LEG_R}" fill="url(#${P}-couro)"/>` +
    `<path d="M98 352Q108 348 118 354M202 352Q192 348 182 354" fill="none" stroke="#3a2a30" stroke-width="2"/>` +
    `<path d="M92 376H116M208 376H184M90 392H114M210 392H186" stroke="#2a1a20" stroke-width="1.6"/>`;
  // O tronco: couro justo, as correias em X com as facas de arremesso e a fivela.
  let knives = '';
  for (const [x, y, a] of [
    [118, 228, 38],
    [128, 242, 38],
    [182, 228, -38],
    [172, 242, -38],
  ] as const) {
    knives += `<path d="M0 -7L2 -2V5H-2V-2Z" transform="translate(${x} ${y}) rotate(${a})" fill="url(#${P}-prata)" stroke="#1a1014" stroke-width=".4"/>`;
  }
  const tronco =
    `<path d="${TORSO}" fill="url(#${P}-couro)"/>` +
    `<path d="${TORSO}" fill="#fff" filter="url(#${P}-couro-tex)" opacity=".2"/>` +
    `<g clip-path="url(#${P}-tronco-clip)">` +
    `<path d="M150 206V306" stroke="#000" stroke-width="2" stroke-opacity=".5"/>` +
    `<path d="M112 258Q130 266 148 262M188 258Q170 266 152 262M114 280Q132 288 148 284M186 280Q168 288 152 284" fill="none" stroke="#3a2a30" stroke-width="1.4"/>` +
    `<path d="M104 216L196 300M196 216L104 300" stroke="#2a1a1e" stroke-width="7"/>` +
    `<path d="M104 216L196 300M196 216L104 300" stroke="#4a3238" stroke-width="1" stroke-dasharray="3 3"/>` +
    `<rect width="300" height="420" fill="#000" fill-opacity=".35"/>` +
    `</g>` +
    `<rect x="144" y="252" width="12" height="12" rx="2" fill="none" stroke="url(#${P}-prata)" stroke-width="2"/>` +
    knives;
  const ombreiras =
    `<path d="${PAULDRON_L}" fill="url(#${P}-couro)"/><path d="${PAULDRON_R}" fill="url(#${P}-couro)"/>` +
    `<path d="M86 216Q104 206 126 212M86 228Q104 218 124 224M214 216Q196 206 174 212M214 228Q196 218 176 224" fill="none" stroke="#4a3238" stroke-width="1.2"/>` +
    `<path d="M92 204l3 -6l3 6ZM104 200l3 -7l3 7ZM208 204l-3 -6l-3 6ZM196 200l-3 -7l-3 7Z" fill="url(#${P}-prata)"/>`;
  // Os braços: o couro, e os braçais em gomos nos antebraços.
  const gomos = (a: Pt, b: Pt): string => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy);
    const nx = -dy / l;
    const ny = dx / l;
    let d = '';
    for (const u of [0.22, 0.4, 0.58, 0.76]) {
      const x = a[0] + dx * u;
      const y = a[1] + dy * u;
      d += `M${f(x - nx * 9)} ${f(y - ny * 9)}Q${f(x + dx * 0.06)} ${f(y + dy * 0.06)} ${f(x + nx * 9)} ${f(y + ny * 9)}`;
    }
    return d;
  };
  const ridges = gomos(ARM_LOW_L[0]!, ARM_LOW_L[2]!) + gomos(ARM_LOW_R[0]!, ARM_LOW_R[2]!);
  const bracos =
    `<path d="${UPPER_L}" fill="url(#${P}-couro)"/><path d="${UPPER_R}" fill="url(#${P}-couro)"/>` +
    `<path d="${LOWER_L}" fill="#1a1014"/><path d="${LOWER_R}" fill="#1a1014"/>` +
    `<path d="${ridges}" fill="none" stroke="#5a4048" stroke-width="1.4"/>` +
    `<path d="${ridges}" fill="none" stroke="#000" stroke-width="1" transform="translate(0 2)"/>`;
  // A faixa carmim: as pontas batendo ao vento (atrás das pernas), a volta na cintura e o lenço da máscara voando.
  const cauda =
    `<path d="${SASH_TAIL}" fill="url(#${P}-carmim)"/>` +
    `<path d="M188 312Q216 330 234 360M180 318Q198 340 208 368" fill="none" stroke="#2a0206" stroke-width="1.4" stroke-opacity=".7"/>`;
  const faixa =
    `<path d="${SASH}" fill="url(#${P}-carmim)"/>` +
    `<path d="M106 298Q150 312 194 298" fill="none" stroke="#2a0206" stroke-width="1.6"/>` +
    `<path d="${SCARF}" fill="url(#${P}-carmim)"/><path d="M168 178Q200 176 236 168" fill="none" stroke="#2a0206" stroke-width="1"/>`;
  // A cabeça: o capuz fundo, a sombra que engole o rosto, os olhos acesos, as mechas caindo e a máscara.
  const cabeca =
    `<path d="${HOOD}" fill="url(#${P}-capa)"/>` +
    `<path d="${HOOD}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".18"/>` +
    `<path d="M118 172Q114 124 150 112Q186 124 182 172" fill="none" stroke="#3a1a20" stroke-width="1.4"/>` +
    `<path d="M120 186Q116 202 118 216M128 196Q126 208 128 220M180 186Q184 202 182 216M172 196Q174 208 172 220" fill="none" stroke="#2e161c" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M122 190Q120 204 122 216M178 190Q180 204 178 216" fill="none" stroke="#5a2a30" stroke-width=".7" stroke-opacity=".7"/>` +
    `<path d="M110 216Q150 228 190 216" fill="none" stroke="#4a2228" stroke-width="1.4"/>` +
    `<path d="${FACE}" fill="#2a1a18"/>` +
    `<g clip-path="url(#${P}-rosto-clip)">` +
    `<rect x="128" y="130" width="44" height="64" fill="url(#${P}-sombra-capuz)"/>` +
    `<ellipse cx="143" cy="160" rx="9" ry="5" fill="#ff2a0a" fill-opacity=".35" filter="url(#${P}-b2)"/><ellipse cx="157" cy="160" rx="9" ry="5" fill="#ff2a0a" fill-opacity=".35" filter="url(#${P}-b2)"/>` +
    `<path d="M136 154L148 158.6M164 154L152 158.6" stroke="#5a1a10" stroke-width="1.6" stroke-linecap="round"/>` +
    `</g>` +
    `<circle cx="143" cy="160" r="9" fill="url(#${P}-brasa-olho)"/><circle cx="157" cy="160" r="9" fill="url(#${P}-brasa-olho)"/>` +
    `<path d="M136.6 157Q142.6 154 148.6 160.6Q142.4 162.4 136.6 157ZM163.4 157Q157.4 154 151.4 160.6Q157.6 162.4 163.4 157Z" fill="#fff2c0"/><path d="M134.6 152.6Q141 151 149 157.4L148 159Q141 154.6 135.4 155Z M165.4 152.6Q159 151 151 157.4L152 159Q159 154.6 164.6 155Z" fill="#0a0204"/><path d="M135.4 152.4Q141 150.8 148.6 156.6M164.6 152.4Q159 150.8 151.4 156.6" fill="none" stroke="#ff5a3a" stroke-width=".5" stroke-opacity=".7"/>` +
    `<circle cx="144.6" cy="159.4" r=".9" fill="#ff2a0a"/><circle cx="155.4" cy="159.4" r=".9" fill="#ff2a0a"/>` +
    `<path d="${strands(4041, 4, [133, 138], [139, 140], -1, 30, 3)}${strands(4045, 4, [161, 140], [167, 138], 1, 30, 3)}${strands(4046, 2, [146, 137], [154, 137], 0, 14, 2)}" fill="none" stroke="#0a0406" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="${MASK}" fill="url(#${P}-carmim)"/><path d="${MASK}" fill="#0a0204" fill-opacity=".5"/>` +
    `<path d="M137 178Q150 174 163 178M140 185Q150 182 160 185" fill="none" stroke="#1a0104" stroke-width=".9" stroke-opacity=".8"/>` +
    `<path d="M136 171Q150 166 164 171" fill="none" stroke="#ff6a5a" stroke-width=".6" stroke-opacity=".6"/>`;

  // As lâminas: aço avermelhado pela lua, o fio claro, o sulco, o sangue no fio e as gotas; a guarda, o cabo e o pomo.
  const lamina = (b: Blade): string => {
    const [bx, by] = b.base;
    const [nx, ny] = b.n;
    let drops = '';
    for (const [x, y] of b.drops) drops += `<ellipse cx="${f(x)}" cy="${f(y + 1.6)}" rx="1.2" ry="2" fill="url(#${P}-sangue)"/>`;
    const guard = `M${f(bx + nx * 11)} ${f(by + ny * 11 + 2)}Q${f(bx)} ${f(by - 3)} ${f(bx - nx * 11)} ${f(by - ny * 11 + 2)}`;
    return (
      `<path d="${b.body}" fill="#000" fill-opacity=".5" transform="translate(2 3)" filter="url(#${P}-b1)"/>` +
      `<path d="${b.body}" fill="url(#${P}-aco)" stroke="#1a0a0c" stroke-width=".7"/>` +
      `<path d="${b.body}" fill="#fff" filter="url(#${P}-aco-tex)" opacity=".25"/>` +
      `<path d="${b.fuller}" fill="none" stroke="#2a1418" stroke-width="1.1" stroke-opacity=".8"/>` +
      `<path d="${b.edge}" fill="none" stroke="#fff6f0" stroke-width=".9"/>` +
      `<path d="${b.blood}" fill="none" stroke="#8a0010" stroke-width="2.6" stroke-linecap="round" filter="url(#${P}-b05)"/>` +
      `<path d="${b.blood}" fill="none" stroke="#ff4a4a" stroke-width=".6" stroke-opacity=".6"/>` +
      drops +
      `<path d="${guard}" fill="none" stroke="#1a1014" stroke-width="4.4" stroke-linecap="round"/>` +
      `<path d="${guard}" fill="none" stroke="url(#${P}-prata)" stroke-width="2.6" stroke-linecap="round"/>` +
      `<path d="M${f(bx - 2)} ${f(by + 2)}L${f(bx + 1)} 330L${f(bx + 4)} 330L${f(bx + 3)} ${f(by + 2)}Z" fill="#1a1014"/>` +
      `<path d="M${f(bx + 2.5)} 330l-3 4l3 8l3 -8Z" fill="url(#${P}-prata)"/>`
    );
  };
  // Os punhos fechados nos cabos: os dedos em gomos, o polegar por cima, a luva de couro manchada.
  const punho = (d: string, side: number): string => {
    const x0 = side < 0 ? 73 : 205;
    let fingers = '';
    for (const y of [304, 309.4, 314.8, 320]) fingers += `M${x0} ${y}Q${x0 + 11} ${y + 2.4} ${x0 + 22} ${y}`;
    const thumb = side < 0 ? 'M86 302Q94 298 96 306' : 'M214 302Q206 298 204 306';
    return (
      `<path d="${d}" fill="#24181c"/>` +
      `<path d="${fingers}" fill="none" stroke="#050203" stroke-width="1.1"/>` +
      `<path d="${fingers}" fill="none" stroke="#5a4048" stroke-width=".5" transform="translate(0 -1)"/>` +
      `<path d="${thumb}" fill="none" stroke="#3a2a30" stroke-width="3.6" stroke-linecap="round"/>` +
      `<path d="M${x0 + 3} 324Q${x0 + 11} 330 ${x0 + 19} 324" fill="none" stroke="#8a0010" stroke-width="1.4"/>`
    );
  };
  // O sangue que escorre do punho e pinga.
  let pingos = '';
  for (const x of [86, 214]) {
    for (let i = 0; i < 3; i++) {
      const y = 348 + i * 13 + between(r, -2, 2);
      pingos += `<path d="M${f(x)} ${f(y - 3)}Q${f(x + 1.8)} ${f(y + 0.6)} ${f(x)} ${f(y + 1.6)}Q${f(x - 1.8)} ${f(y + 0.6)} ${f(x)} ${f(y - 3)}Z" fill="url(#${P}-sangue)"/>`;
    }
  }

  const corpo =
    capa + cauda + pernas + tronco + ombreiras + bracos + faixa + cabeca + lamina(bl) + lamina(br) + punho(FIST_L, -1) + punho(FIST_R, 1) + pingos;
  const luz =
    `<g mask="url(#${P}-recorte)">${piecesFill(PIECES, '#ff6a4a')}</g>` +
    `<path d="M118 172Q114 124 150 112Q186 124 182 172" fill="none" stroke="#ff8a6a" stroke-width="1.6" stroke-opacity=".7" filter="url(#${P}-b05)"/>` +
    `<circle cx="143" cy="160" r="14" fill="#ff2a0a" fill-opacity=".25" filter="url(#${P}-b3)"/><circle cx="157" cy="160" r="14" fill="#ff2a0a" fill-opacity=".25" filter="url(#${P}-b3)"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: a névoa vermelha rente ao chão, as poças de sangue e a sombra das zonas calmas
  const primeiroPlano =
    `<ellipse cx="86" cy="392" rx="10" ry="2.4" fill="#5a0008" fill-opacity=".8"/><ellipse cx="214" cy="394" rx="12" ry="2.6" fill="#5a0008" fill-opacity=".8"/>` +
    `<rect x="0" y="300" width="300" height="120" fill="#fff" filter="url(#${P}-nevoa)" mask="url(#${P}-nevoa-m)" opacity=".7"/>` +
    `<rect x="0" y="380" width="300" height="40" fill="#0a0204" fill-opacity=".5" filter="url(#${P}-b6)"/>` +
    calmShade(`${P}-calmo`, '#060103', 0.55);

  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    `<g fill="#5a0a0c">${ash(4042, 40, 10, 100, 290, 400)}</g>` +
    `<g fill="#ff8a6a">${motes(4043, 30, 150, 240, 140, 160, 0.3, 0.9)}</g>` +
    `<path d="${glints(4044, 4, 150, 200, 110, 70, 2, 4)}" fill="#fff0e8"/>` +
    `</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const assassino: CardSpec = {
  deck: 'humano',
  file: '04-assassino',
  key: '04',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'Um assassino encapuzado de olhos vermelhos acesos, curvado para o bote, com uma lâmina longa e curva ensanguentada em cada mão, contra a lua de sangue.',
  draw,
};
