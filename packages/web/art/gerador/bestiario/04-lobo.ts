/**
 * Bestiário 4, o Lobo cinzento (faixa 2: recorte forte). Corpo inteiro, sentado numa rocha nevada, de perfil para a esquerda, uivando
 * para a lua cheia que fica à meia altura. O vapor do hálito sobe da boca aberta; o pelo tem direção (dorso escuro, peito claro, a gola
 * mais cheia). O luar à esquerda faz o recorte frio. Serra nevada e pinheiros ao longe, neve fina. O canto do naipe do campo fica na sombra
 * da rocha.
 */
import { between, blurs, f, fadeMask, group, motes, piecesFill, rimMaskPieces, rng, rockFilter, roughFilter, smooth, type CardSpec, type Pt } from '../lib.ts';

const P = 'b04';

/** A cabeça erguida no uivo: o focinho longo para cima e para a esquerda, a testa, a nuca. */
const HEAD: Pt[] = [
  [94, 139],
  [104, 140],
  [116, 145],
  [127, 148],
  [135, 143],
  [144, 144],
  [152, 152],
  [155, 165],
  [149, 177],
  [137, 181],
  [127, 172],
  [116, 165],
  [106, 157],
  [97, 149],
];
const JAW: Pt[] = [
  [99, 154],
  [111, 160],
  [123, 167],
  [128, 176],
  [117, 174],
  [105, 164],
];
const EAR = 'M138 147L147 127L153 151Z';
const EAR_FAR = 'M131 146L135 130L142 146Z';
/** O pescoço e o tronco, da nuca à anca. */
const TRUNK: Pt[] = [
  [140, 150],
  [157, 160],
  [168, 180],
  [188, 205],
  [209, 231],
  [225, 261],
  [233, 289],
  [223, 306],
  [196, 306],
  [172, 300],
  [157, 282],
  [146, 262],
  [136, 240],
  [129, 214],
  [125, 190],
  [129, 170],
];
/** A gola de pelo da garganta e do peito, em tufos. */
const RUFF = 'M127 166L122 173L127 176L120 183L126 187L120 194L127 198L121 205L128 209L124 216L131 219L128 228L135 230L134 239L143 240L146 214L140 186Z';
/** A crina da nuca, em tufos. */
const MANE = 'M144 150L156 154L154 160L166 165L161 171L173 178L167 183L180 192L170 196L158 184L148 168Z';
const LEG_NEAR = 'M133 238Q129 270 134 298L129 306L151 306L148 297Q150 272 155 250Z';
const LEG_FAR = 'M153 254Q157 278 159 299L156 306L173 306L170 297Q168 276 169 260Z';
const HIND_PAW = 'M190 294Q178 298 172 306L206 306L208 296Z';
const TAIL: Pt[] = [
  [214, 292],
  [230, 298],
  [226, 314],
  [200, 321],
  [168, 320],
  [148, 316],
  [166, 310],
  [190, 308],
  [206, 300],
];

/** Tufos de pelo: traços curtos que seguem um campo de direção. */
function fur(seed: number, n: number, x0: number, x1: number, y0: number, y1: number, dir: (x: number, y: number) => number, len: number): string {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = between(r, x0, x1);
    const y = between(r, y0, y1);
    const a = dir(x, y) + between(r, -0.25, 0.25);
    const l = len * between(r, 0.6, 1.3);
    d += `M${f(x)} ${f(y)}q${f(Math.cos(a) * l * 0.5 + 0.8)} ${f(Math.sin(a) * l * 0.5)} ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}`;
  }
  return d;
}

function draw() {
  const r = rng(4040);
  const head = smooth(HEAD, true, 0.9);
  const jaw = smooth(JAW, true);
  const trunk = smooth(TRUNK, true, 0.9);
  const tail = smooth(TAIL, true);
  const pieces = [tail, LEG_FAR, trunk, MANE, HIND_PAW, LEG_NEAR, RUFF, jaw, head, EAR, EAR_FAR];
  // O pelo corre do focinho para trás no pescoço e desce no dorso e nas pernas.
  const dorso = fur(41, 260, 130, 232, 150, 306, (x, y) => Math.atan2(1.2, 0.9) + (y > 260 ? 0.5 : 0) - (x < 150 ? 0.4 : 0), 7);
  const peito = fur(42, 120, 120, 160, 186, 300, (_x, y) => Math.PI / 2 + (y < 230 ? 0.35 : 0.1), 6);

  const defs = `
${blurs(P)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07090b"/><stop offset=".45" stop-color="#151b20"/><stop offset=".7" stop-color="#222a30"/><stop offset="1" stop-color="#0a0d10"/></linearGradient>
<radialGradient id="${P}-luar" gradientUnits="userSpaceOnUse" cx="74" cy="196" r="170"><stop offset="0" stop-color="#c9d4dc" stop-opacity=".45"/><stop offset=".3" stop-color="#8a9aa6" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-lua" cx=".4" cy=".38" r=".65"><stop offset="0" stop-color="#fbfdff"/><stop offset=".75" stop-color="#dde6ec"/><stop offset="1" stop-color="#a8b6c0"/></radialGradient>
<linearGradient id="${P}-pelo" gradientUnits="userSpaceOnUse" x1="110" y1="150" x2="230" y2="300"><stop offset="0" stop-color="#9aa0a6"/><stop offset=".35" stop-color="#5e646b"/><stop offset=".7" stop-color="#3a3f45"/><stop offset="1" stop-color="#1c1f22"/></linearGradient>
<linearGradient id="${P}-peito" gradientUnits="userSpaceOnUse" x1="0" y1="180" x2="0" y2="306"><stop offset="0" stop-color="#e8e4da"/><stop offset=".6" stop-color="#b8b2a4"/><stop offset="1" stop-color="#6a665e"/></linearGradient>
<linearGradient id="${P}-gola" gradientUnits="userSpaceOnUse" x1="120" y1="0" x2="146" y2="0"><stop offset="0" stop-color="#d8d4ca"/><stop offset=".55" stop-color="#c4c0b6"/><stop offset="1" stop-color="#7a7e82"/></linearGradient>
<linearGradient id="${P}-neve" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef4f8"/><stop offset=".4" stop-color="#b8c6d0"/><stop offset="1" stop-color="#4a5660"/></linearGradient>
${rockFilter(`${P}-pedra`, 200, '#a8b6c0', 0.32, 61, '.035 .08')}
${roughFilter(`${P}-aspero`, 0.9, 2.4, 4)}
${rimMaskPieces(`${P}-recorte`, pieces, 2.4, 1.2)}
${rimMaskPieces(`${P}-recorte-fino`, pieces, 1, 0.4)}
${fadeMask(`${P}-nevoa-m`, 0, 260, 300, 110, 0.35, 0.05)}
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .05" numOctaves="4" seed="14"/><feColorMatrix type="matrix" values="0 0 0 0 .75  0 0 0 0 .8  0 0 0 0 .85  0 0 0 2.2 -1.2"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<clipPath id="${P}-gola-c"><path d="${RUFF}"/><path d="${LEG_NEAR}"/></clipPath>
<linearGradient id="${P}-focinho" gradientUnits="userSpaceOnUse" x1="96" y1="140" x2="128" y2="152"><stop offset="0" stop-color="#d8d4cc"/><stop offset=".7" stop-color="#b8b4ac" stop-opacity=".7"/><stop offset="1" stop-color="#9aa0a6" stop-opacity="0"/></linearGradient>
<clipPath id="${P}-corpo"><path d="${trunk}"/><path d="${head}"/></clipPath>
<radialGradient id="${P}-sem-canto" gradientUnits="userSpaceOnUse" cx="264" cy="392" r="104"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
<mask id="${P}-fora-do-naipe" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-canto)"/></mask>`;

  // ---- fundo longe: o céu, a lua à meia altura, a serra nevada
  const ridge = (y0: number, amp: number, seed: number): string => {
    const rr = rng(seed);
    const pts: Pt[] = [[-10, 430]];
    for (let x = -10; x <= 320; x += 18) pts.push([x, y0 - Math.abs(Math.sin(x * 0.021 + seed)) * amp - between(rr, 0, amp * 0.3)]);
    pts.push([320, 430]);
    return smooth(pts, true, 0.6);
  };
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-luar)"/>` +
    `<circle cx="74" cy="196" r="46" fill="#dde6ec" fill-opacity=".22" filter="url(#${P}-b12)"/>` +
    `<circle cx="74" cy="196" r="34" fill="url(#${P}-lua)"/>` +
    `<g fill="#a8b6c0" fill-opacity=".25"><circle cx="64" cy="186" r="6"/><circle cx="84" cy="206" r="8"/><circle cx="70" cy="212" r="3.4"/></g>` +
    `<path d="${ridge(286, 60, 3)}" fill="#2c353c"/>` +
    `<path d="${ridge(286, 60, 3)}" fill="none" stroke="#dfe8ee" stroke-opacity=".35" stroke-width=".8"/>`;
  let pines = '';
  for (let i = 0; i < 26; i++) {
    const x = between(r, -6, 306);
    const h = between(r, 14, 34);
    const y = 328 + between(r, -10, 10);
    pines += `M${f(x)} ${f(y - h)}L${f(x + h * 0.22)} ${f(y - h * 0.55)}L${f(x + h * 0.14)} ${f(y - h * 0.55)}L${f(x + h * 0.3)} ${f(y)}L${f(x - h * 0.3)} ${f(y)}L${f(x - h * 0.14)} ${f(y - h * 0.55)}L${f(x - h * 0.22)} ${f(y - h * 0.55)}Z`;
  }
  const rock = 'M60 430L74 344Q92 316 126 306L150 302L196 304Q232 306 254 320Q280 336 290 360L300 430Z';
  const snowCap = 'M86 330Q104 312 128 306L150 302L196 304Q232 306 254 320Q262 326 268 334Q240 322 214 318Q186 314 160 316Q124 318 100 330Q92 336 86 340Z';
  const fundoMeio =
    `<path d="${ridge(318, 22, 7)}" fill="#1a2025"/>` +
    `<path d="${pines}" fill="#0c1013"/>` +
    `<rect x="0" y="260" width="300" height="110" fill="#fff" filter="url(#${P}-nevoa)" mask="url(#${P}-nevoa-m)" opacity=".5"/>` +
    `<path d="${rock}" fill="#2a2f34" filter="url(#${P}-pedra)"/>` +
    `<path d="${snowCap}" fill="url(#${P}-neve)"/>` +
    `<path d="M200 304Q232 306 254 320Q280 336 290 360L300 430L200 430Z" fill="#06080a" fill-opacity=".55" filter="url(#${P}-b6)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o lobo
  const sombra = `<ellipse cx="186" cy="310" rx="54" ry="6" fill="#000" fill-opacity=".55" filter="url(#${P}-b3)"/>`;
  const corpo =
    `<path d="${tail}" fill="#2a2e33" filter="url(#${P}-aspero)"/>` +
    `<path d="M150 315Q166 311 190 309" fill="none" stroke="#c8ccd0" stroke-opacity=".35" stroke-width="1.2" filter="url(#${P}-b05)"/>` +
    `<path d="${LEG_FAR}" fill="#2c3035" filter="url(#${P}-aspero)"/>` +
    `<path d="${trunk}" fill="url(#${P}-pelo)" filter="url(#${P}-aspero)"/>` +
    `<path d="${MANE}" fill="#4a5056" filter="url(#${P}-aspero)"/>` +
    `<path d="${HIND_PAW}" fill="#33383d" filter="url(#${P}-aspero)"/>` +
    `<g clip-path="url(#${P}-corpo)">` +
    `<ellipse cx="204" cy="272" rx="27" ry="32" fill="#1a1d20" fill-opacity=".5" filter="url(#${P}-b6)"/>` +
    `<path d="M200 246Q180 268 186 302" fill="none" stroke="#111315" stroke-opacity=".7" stroke-width="3" filter="url(#${P}-b2)"/>` +
    `<path d="${dorso}" fill="none" stroke="#c8ccd0" stroke-opacity=".2" stroke-width=".5"/>` +
    `<path d="${dorso}" fill="none" stroke="#14171a" stroke-opacity=".35" stroke-width=".45" transform="translate(.7 .8)"/>` +
    `</g>` +
    `<path d="${LEG_NEAR}" fill="#6a7076" filter="url(#${P}-aspero)"/>` +
    `<path d="M136 250Q133 276 137 300" fill="none" stroke="#c8c4bc" stroke-opacity=".5" stroke-width="2" filter="url(#${P}-b1)"/>` +
    `<path d="${RUFF}" fill="#8a8a86" filter="url(#${P}-b1)" opacity=".7"/>` +
    `<path d="${RUFF}" fill="url(#${P}-gola)" filter="url(#${P}-aspero)"/>` +
    `<g clip-path="url(#${P}-gola-c)"><path d="${peito}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width=".5"/></g>` +
    `<path d="${EAR_FAR}" fill="#2a2e33"/>` +
    `<path d="${jaw}" fill="#8a8e92" filter="url(#${P}-aspero)"/>` +
    `<path d="${head}" fill="url(#${P}-pelo)" filter="url(#${P}-aspero)"/>` +
    `<path d="M94 139Q110 142 128 148L126 158Q110 153 97 149Z" fill="url(#${P}-focinho)" filter="url(#${P}-b05)"/>` +
    `<path d="M127 172Q136 178 148 176Q140 182 132 182Z" fill="#c8c4bc" fill-opacity=".7"/>` +
    `<path d="${EAR}" fill="#3a3f45"/><path d="M141 147L146 133L150 149Z" fill="#7a6a62"/>`;
  const detalhe =
    // A boca aberta: o céu da boca escuro, a língua, os caninos.
    `<path d="M101 155Q110 158 119 163Q111 163 104 160Z" fill="#2a0e0e"/>` +
    `<path d="M104 159Q110 161 116 164Q110 164 106 162Z" fill="#a04a4a"/>` +
    `<path d="M106 156.2L107 159.4L108 156.6ZM110 163.2L111 160.4L112 163.6Z" fill="#f4f0e8"/>` +
    `<circle cx="95" cy="140.6" r="1.9" fill="#141414"/>` +
    // O olho âmbar, meio fechado no uivo, e a linha da testa.
    `<path d="M125.6 153.4Q131 149.6 137 151.4Q132 155.6 125.6 153.4Z" fill="#1a1208"/>` +
    `<path d="M127 153.2Q131 150.6 135.6 151.6Q132 154.4 127 153.2Z" fill="#e8a83a"/>` +
    `<circle cx="131.2" cy="152.4" r=".9" fill="#1a0c02"/><circle cx="130.4" cy="151.9" r=".35" fill="#fff"/>` +
    // As patas e os dedos.
    `<path d="M146 300Q148 306 144 307M152 301Q153 306 151 307M158 301Q160 306 157 307" fill="none" stroke="#2a2e33" stroke-width=".7"/>`;
  const luz =
    `<g mask="url(#${P}-fora-do-naipe)">` +
    `<g mask="url(#${P}-recorte)" filter="url(#${P}-b1)" opacity=".5">${piecesFill(pieces, '#eef4f8')}</g>` +
    `<g mask="url(#${P}-recorte-fino)" opacity=".8">${piecesFill(pieces, '#ffffff')}</g>` +
    `</g>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: o vapor do hálito, neve desfocada no canto de baixo à esquerda
  const breath = [
    [92, 138, 7, 5],
    [86, 130, 9, 6],
    [82, 140, 6, 4.4],
    [78, 128, 8, 5],
  ]
    .map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`)
    .join('');
  const primeiroPlano =
    `<g fill="#e8eef2" fill-opacity=".2" filter="url(#${P}-b3)">${breath}</g>` +
    `<path d="M-10 430V384Q20 380 40 396Q50 408 54 430Z" fill="#0a0d10" filter="url(#${P}-b3)"/>` +
    `<path d="M310 430V384Q290 386 276 400Q268 414 266 430Z" fill="#05070a" filter="url(#${P}-b3)"/>`;

  // ---- efeitos: neve fina caindo
  const efeitos = `<g fill="#eef4f8">${motes(4041, 160, 150, 260, 160, 200, 0.3, 1.1)}</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const lobo: CardSpec = {
  deck: 'bestiario',
  file: '04-lobo',
  key: '04',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'Um lobo cinzento de corpo inteiro, sentado numa rocha nevada, uiva para a lua cheia; o hálito sobe em vapor e o luar faz o recorte.',
  draw,
};
