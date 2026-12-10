/**
 * Bestiário 10: Lusacan, o dragão ancestral da noite, deus antigo (faixa 5: entidade única). É o mesmo ser que dá o golpe do Juízo
 * Final. De frente e simétrico, pousado no alto de ruínas góticas, de asas abertas diante de uma lua cheia de prata. O corpo é de
 * obsidiana. Runas e veios violeta acendem nas asas, nos braços e num selo no peito. Céu de nebulosa violeta, nuvens ao luar, brasas
 * laranja e violeta. A cabeça e os chifres ficam abaixo do "10"; o canto do naipe do campo fica na sombra das ruínas.
 *
 * Desenho original do projeto: a ilustração da marca LUSACAN que o autor mandou foi referência de clima e de pose, não molde.
 * As cores seguem as da logo (`src/assets/lusacan/LEIAME.md`).
 */
import { between, blurs, bolt, f, group, motes, poly, rng, rockFilter, smooth, type CardSpec, type Pt } from '../lib.ts';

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
${rockFilter(`${P}-pedra`, 90, '#8a84b8', 0.22, 51, '.05 .09')}
<linearGradient id="${P}-asa" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="270"><stop offset="0" stop-color="#2a1f4a"/><stop offset=".5" stop-color="${WING}"/><stop offset="1" stop-color="#0c0916"/></linearGradient>
<radialGradient id="${P}-asa-luz" gradientUnits="userSpaceOnUse" cx="150" cy="206" r="130"><stop offset=".3" stop-color="#8a7ad8" stop-opacity=".38"/><stop offset=".7" stop-color="#4a3a86" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-corpo" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="300"><stop offset="0" stop-color="#2a2244"/><stop offset=".35" stop-color="#16112a"/><stop offset="1" stop-color="${NIGHT}"/></linearGradient>
<radialGradient id="${P}-selo" gradientUnits="userSpaceOnUse" cx="150" cy="231" r="16"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#e0c8ff"/><stop offset=".7" stop-color="${VEIN}"/><stop offset="1" stop-color="${VEIN_GLOW}"/></radialGradient>
${rim(`${P}-recorte-a`, 0, 1.3)}
${rim(`${P}-recorte-b`, 1.1, 0.4)}
${rim(`${P}-recorte-c`, -1.1, 0.4)}
<clipPath id="${P}-asas"><path d="${wingL}"/><path d="${wingR}"/></clipPath>
<clipPath id="${P}-corpo-c"><path d="${TORSO}"/><path d="${NECK}"/></clipPath>
<clipPath id="${P}-ruinas"><path d="${PERCH}"/><path d="${SPIRES_LEFT}"/><path d="${SPIRES_RIGHT}"/></clipPath>`;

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
    `<path d="${PERCH}" fill="#121022" filter="url(#${P}-pedra)"/>` +
    `<g clip-path="url(#${P}-ruinas)">` +
    `<rect x="150" y="280" width="150" height="150" fill="#030207" fill-opacity=".75" filter="url(#${P}-b6)"/>` +
    `<path d="M74 302L226 302" stroke="#cfc8ff" stroke-opacity=".25" stroke-width="2" filter="url(#${P}-b2)"/>` +
    `</g>` +
    `<path d="M84 302L85 268L89 250M68 318L70 284L74 270M42 322L46 312" fill="none" stroke="#d8d4ff" stroke-opacity=".45" stroke-width=".6"/>` +
    `<g fill="${VEIN}" fill-opacity=".85">${windows}</g>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a criatura
  const sombra = `<path d="${TORSO}${TAIL}" fill="#000" fill-opacity=".5" filter="url(#${P}-b3)" transform="translate(0 5)"/>`;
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
    `<path d="${TAIL}" fill="${NIGHT}"/>` +
    `<path d="${TAIL_TIP}" fill="${NIGHT}"/>` +
    `<path d="${hindlegs}" fill="#100c1e"/>` +
    `<path d="${HIPS}" fill="#0f0b1d"/>` +
    `<path d="${TORSO}" fill="url(#${P}-corpo)"/>` +
    `<path d="${NECK}" fill="url(#${P}-corpo)"/>` +
    `<g clip-path="url(#${P}-corpo-c)">` +
    `<path d="M120 214Q134 226 150 218Q166 226 180 214M134 250Q150 256 166 250M132 260Q150 266 168 260M134 269Q150 275 166 269M137 200Q150 205 163 200" fill="none" stroke="#3a2d63" stroke-opacity=".7" stroke-width=".7"/>` +
    `<ellipse cx="150" cy="208" rx="22" ry="8" fill="#6a5aa8" fill-opacity=".25" filter="url(#${P}-b3)"/>` +
    `</g>` +
    `<path d="${SPINES}" fill="#16112a"/>` +
    `<path d="${forelegs}" fill="#130f24" stroke="#2a2148" stroke-width=".5"/>` +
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
