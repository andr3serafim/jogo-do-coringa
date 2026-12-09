/**
 * Celestial 7, o Leão Alado (faixa 3: o poder visível). Sentado num rochedo de cristal que brilha por dentro, em ¾ para a esquerda, nobre
 * e calmo. As asas meio dobradas sobem dos ombros para trás. A juba é de ouro, com fios de luz estelar; o rosto é de leão de verdade
 * (focinho largo, nariz, olhos âmbar com as linhas de lágrima). A luz vem do rochedo e do centro do céu; o lado direito cai no índigo.
 */
import { between, blurs, f, group, leaf, motes, rimMaskPieces, rng, smooth, star8, tube, type CardSpec, type Pt } from '../lib.ts';
import { AQUA, AURORA, LILAC, PEARL, sky, WHITE_GOLD } from './ceu.ts';

const P = 'c07';

const TORSO = smooth(
  [
    [112, 318],
    [106, 280],
    [110, 238],
    [124, 210],
    [154, 206],
    [176, 224],
    [196, 258],
    [210, 292],
    [206, 322],
    [170, 330],
  ],
  true,
);
const HAUNCH = 'M160 330C150 300 166 268 194 266C220 266 232 292 226 316C222 330 200 336 160 330Z';
const LEG_FAR = tube([[142, 258], [146, 296], [150, 328]], 8, 6);
const LEG_NEAR = tube([[118, 258], [114, 298], [112, 330]], 10.5, 7.5);
const TAIL = 'M210 320Q238 336 220 352Q196 366 140 360Q100 356 84 348Q78 340 86 336Q100 344 140 348Q190 352 210 340Q218 332 206 326Z';

/** A asa meio dobrada: sobe do ombro ao pulso e as primárias caem para trás. */
function foldedWing(): { feathers: string; coverts: string; outline: string } {
  const S: Pt = [168, 214];
  const W: Pt = [226, 146];
  let feathers = '';
  let coverts = '';
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const b: Pt = [S[0] + (W[0] - S[0]) * t, S[1] + (W[1] - S[1]) * t];
    const a = ((40 + t * 30) * Math.PI) / 180;
    const len = 50 + t * 74;
    feathers += leaf(b, [b[0] + Math.cos(a) * len, b[1] + Math.sin(a) * len], 7 + t * 2, -0.3);
    if (i % 2 === 0) coverts += leaf([b[0] - 2, b[1] + 2], [b[0] + Math.cos(a) * len * 0.42, b[1] + Math.sin(a) * len * 0.42], 7.5, -0.2);
  }
  const outline = `M${S[0]} ${S[1]}Q${f((S[0] + W[0]) / 2 - 6)} ${f((S[1] + W[1]) / 2 - 10)} ${W[0]} ${W[1]}`;
  return { feathers, coverts, outline };
}

function draw() {
  const r = rng(707);
  const s = sky(P, {
    cx: 140,
    cy: 220,
    r: 240,
    seed: 7,
    tones: [PEARL, WHITE_GOLD, AURORA, LILAC],
    ribbons: [
      { d: 'M-20 150Q80 100 170 130Q240 150 320 100', color: AQUA, width: 16 },
      { d: 'M-20 260Q60 220 120 240', color: AURORA, width: 14 },
    ],
  });
  const wing = foldedWing();
  const pieces = [TORSO, HAUNCH, LEG_FAR, LEG_NEAR];

  // A juba: mechas afinando, irradiando do centro da cabeça, em duas camadas.
  const HC: Pt = [140, 176];
  const strands = (n: number, r0: number, r1: number, w: number, seed: number): string => {
    const rr = rng(seed);
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + ((i / n) * 2 - 1) * Math.PI * 0.98 + between(rr, -0.08, 0.08);
      const len = between(rr, r0, r1) * (Math.sin(a) > 0.3 ? 1.25 : 1);
      const b: Pt = [HC[0] + Math.cos(a) * 14, HC[1] + Math.sin(a) * 14];
      const t: Pt = [HC[0] + Math.cos(a) * len + between(rr, -4, 4), Math.max(130, HC[1] + Math.sin(a) * len)];
      d += leaf(b, t, w * between(rr, 0.8, 1.2), between(rr, -0.4, 0.4));
    }
    return d;
  };
  const maneBack = strands(34, 40, 54, 9, 71);
  const maneFront = strands(26, 30, 42, 7, 72);
  // Fios de luz estelar na juba.
  const rs = rng(73);
  let threads = '';
  let threadStars = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + between(rs, -1.6, 1.6);
    const len = between(rs, 34, 52);
    const x = HC[0] + Math.cos(a) * len;
    const y = Math.max(132, HC[1] + Math.sin(a) * len);
    threads += `M${f(HC[0] + Math.cos(a) * 18)} ${f(HC[1] + Math.sin(a) * 18)}Q${f(HC[0] + Math.cos(a + 0.2) * len * 0.6)} ${f(HC[1] + Math.sin(a + 0.2) * len * 0.6)} ${f(x)} ${f(y)}`;
    if (i % 2 === 0) threadStars += `<path d="${star8(x, y, 3, 0.8)}"/>`;
  }

  const defs = `
${blurs(P)}
${s.defs}
<linearGradient id="${P}-pelo" gradientUnits="userSpaceOnUse" x1="110" y1="200" x2="220" y2="340"><stop offset="0" stop-color="#f4dcaa"/><stop offset=".55" stop-color="#d8b480"/><stop offset="1" stop-color="#7a6488"/></linearGradient>
<radialGradient id="${P}-juba" gradientUnits="userSpaceOnUse" cx="140" cy="176" r="56"><stop offset=".2" stop-color="#e8a848"/><stop offset=".65" stop-color="#f6cf80"/><stop offset="1" stop-color="${WHITE_GOLD}"/></radialGradient>
<radialGradient id="${P}-juba-fundo" gradientUnits="userSpaceOnUse" cx="140" cy="176" r="62"><stop offset=".2" stop-color="#9a6a3a"/><stop offset=".7" stop-color="#c08a50"/><stop offset="1" stop-color="${LILAC}"/></radialGradient>
<radialGradient id="${P}-rosto" gradientUnits="userSpaceOnUse" cx="136" cy="176" r="30"><stop offset="0" stop-color="#f6e2b8"/><stop offset="1" stop-color="#d0a670"/></radialGradient>
<linearGradient id="${P}-pena" gradientUnits="userSpaceOnUse" x1="170" y1="150" x2="250" y2="300"><stop offset="0" stop-color="#fffaf0"/><stop offset=".6" stop-color="#f0e2f0"/><stop offset="1" stop-color="#8a7ab0"/></linearGradient>
<linearGradient id="${P}-rocha" gradientUnits="userSpaceOnUse" x1="60" y1="320" x2="250" y2="420"><stop offset="0" stop-color="#cfeef0"/><stop offset=".35" stop-color="#7a8ac8"/><stop offset=".7" stop-color="#2a2a64"/><stop offset="1" stop-color="#10122e"/></linearGradient>
${rimMaskPieces(`${P}-recorte`, pieces, -1.4, -1)}`;

  // ---- fundo
  const fundo = group(`${P}-fundo-longe`, s.longe) + group(`${P}-fundo-meio`, `<path d="M-10 360Q70 340 140 350Q220 360 310 344L310 430L-10 430Z" fill="#14163a"/>`);

  // ---- o rochedo de cristal (primeiro na figura, por baixo do leão)
  const rock =
    `<path d="M40 430L52 352L84 330L132 326L190 334L236 340L258 372L270 430Z" fill="url(#${P}-rocha)"/>` +
    `<path d="M52 352L96 360L132 326M96 360L120 430M96 360L176 372L190 334M176 372L236 340M176 372L200 430" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".7"/>` +
    `<path d="M52 352L84 330L132 326L190 334" fill="none" stroke="${AQUA}" stroke-width="1.6" stroke-opacity=".8" filter="url(#${P}-b1)"/>` +
    `<path d="M70 380L90 370L104 390M140 380L150 396" fill="none" stroke="${AQUA}" stroke-opacity=".6" stroke-width="1" filter="url(#${P}-b05)"/>`;

  // ---- o leão
  const face =
    `<g transform="translate(136 180)">` +
    `<path d="M-24 -18Q-2 -28 20 -20Q28 -4 22 16Q12 30 -4 32Q-20 28 -27 10Q-30 -6 -24 -18Z" fill="url(#${P}-rosto)"/>` +
    // As orelhas, meio escondidas na juba.
    `<path d="M-24 -18Q-30 -30 -20 -32Q-14 -28 -14 -22Z M14 -22Q16 -34 26 -30Q28 -22 22 -18Z" fill="#c8985e"/>` +
    // O focinho largo, mais claro, e o queixo.
    `<path d="M-9 -2Q-4 -4 1 -2L4 10Q-4 8 -12 10Z" fill="#e4c48e"/>` +
    `<path d="M-19 14Q-18 6 -10 8Q-4 10 2 8Q10 6 11 14Q10 24 -4 26Q-18 24 -19 14Z" fill="#fbecc8"/>` +
    `<ellipse cx="-4" cy="29" rx="7" ry="3.4" fill="#f2dcb0"/>` +
    // O nariz e a boca.
    `<path d="M-11 8Q-4 5 3 8L-1 14Q-4 16 -7 14Z" fill="#7a3e30"/>` +
    `<path d="M-4 15.5V19.6M-4 19.6Q-7.5 22.4 -11.5 21.4M-4 19.6Q-0.5 22.4 3.5 21.4" fill="none" stroke="#5a2a1a" stroke-width=".9" stroke-linecap="round"/>` +
    `<g fill="#6a4a3a">${[-14, -16, -12, 4, 6, 2].map((x, i) => `<circle cx="${x}" cy="${15 + (i % 3) * 2.4}" r=".5"/>`).join('')}</g>` +
    // Os olhos âmbar, as pálpebras, as linhas de lágrima e a testa.
    `<path d="M-20 -4Q-14 -7 -8 -4Q-13 -1 -20 -4Z" fill="#e8a020"/><circle cx="-13.4" cy="-4" r="1.4" fill="#1a0e06"/><circle cx="-14" cy="-4.5" r=".45" fill="#fff"/>` +
    `<path d="M3 -5Q9 -8 15 -6Q9 -2.4 3 -5Z" fill="#e8a020"/><circle cx="9" cy="-5.4" r="1.3" fill="#1a0e06"/><circle cx="8.4" cy="-5.9" r=".45" fill="#fff"/>` +
    `<path d="M-21 -4.4Q-14 -7.6 -7 -4.6M2 -5.4Q9 -8.6 16 -6.4" fill="none" stroke="#3a1e0e" stroke-width="1.1"/>` +
    `<path d="M-20 -6.4Q-14 -9.6 -8 -7M3 -7.6Q9 -10.4 15 -8.6" fill="none" stroke="#a87a4a" stroke-width=".7"/>` +
    `<path d="M-8 -3Q-9 4 -11 8M3 -4Q2 3 1 7" fill="none" stroke="#7a4a2a" stroke-width=".8" stroke-opacity=".8"/>` +
    `<path d="M-6 -16Q-4 -10 -4 -4M-10 -14Q-8 -9 -7 -6M0 -15Q0 -10 -1 -6" fill="none" stroke="#b08050" stroke-width=".6" stroke-opacity=".7"/>` +
    `</g>`;
  const corpo =
    rock +
    // A asa de longe, só a ponta atrás do corpo.
    `<path d="${leaf([150, 220], [206, 136], 16, 0.2)}" fill="#c8b8e0" opacity=".85"/>` +
    `<path d="${TAIL}" fill="url(#${P}-pelo)"/>` +
    `<path d="M84 344Q76 340 80 334Q86 330 92 336Q90 344 84 344Z" fill="#9a6a3a"/>` +
    `<path d="${HAUNCH}" fill="url(#${P}-pelo)"/>` +
    `<path d="${LEG_FAR}" fill="#c8a070"/>` +
    `<path d="${TORSO}" fill="url(#${P}-pelo)"/>` +
    `<path d="${LEG_NEAR}" fill="url(#${P}-pelo)"/>` +
    `<path d="M129 268Q126 300 123 326M136 270Q140 300 144 324" fill="none" stroke="#8a6238" stroke-width="2.4" stroke-opacity=".45" stroke-linecap="round" filter="url(#${P}-b1)"/>` +
    `<ellipse cx="152" cy="331" rx="9" ry="5" fill="#c8a070"/><ellipse cx="110" cy="334" rx="11" ry="6" fill="#e0c08c"/>` +
    `<path d="M103 335v3M108 336v3M113 336v3M118 335v3M147 332v3M151 333v3M155 333v3" stroke="#6a4a3a" stroke-width=".6"/>` +
    // A asa de perto, meio dobrada.
    `<path d="${wing.feathers}" fill="url(#${P}-pena)" stroke="#9a8ac0" stroke-opacity=".4" stroke-width=".4"/>` +
    `<path d="${wing.coverts}" fill="#fffaf0" stroke="#b8a8d0" stroke-opacity=".45" stroke-width=".35"/>` +
    `<path d="${wing.outline}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>` +
    // A juba e o rosto.
    `<path d="${maneBack}" fill="url(#${P}-juba-fundo)"/>` +
    `<path d="${maneFront}" fill="url(#${P}-juba)"/>` +
    face;
  const detalhe =
    `<path d="${threads}" fill="none" stroke="#fff" stroke-width=".6" stroke-opacity=".85" stroke-linecap="round"/>` +
    `<path d="${threads}" fill="none" stroke="${WHITE_GOLD}" stroke-width="2" stroke-opacity=".3" filter="url(#${P}-b1)"/>` +
    `<g fill="#fff">${threadStars}</g>`;
  const luz =
    `<g mask="url(#${P}-recorte)" filter="url(#${P}-b1)" opacity=".7">${pieces.map((d) => `<path d="${d}" fill="${WHITE_GOLD}"/>`).join('')}</g>` +
    `<ellipse cx="130" cy="332" rx="70" ry="10" fill="${AQUA}" fill-opacity=".07" filter="url(#${P}-b6)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, `<ellipse cx="140" cy="332" rx="70" ry="6" fill="#0b0e26" fill-opacity=".45" filter="url(#${P}-b3)"/>`) +
    group(`${P}-criatura-corpo`, corpo, ` transform="translate(-20 -4)"`) +
    group(`${P}-criatura-detalhe`, detalhe, ` transform="translate(-20 -4)"`) +
    group(`${P}-criatura-luz`, luz, ` transform="translate(-20 -4)"`);

  const primeiroPlano =
    `<path d="M200 430L230 380L262 372L290 392L310 430Z" fill="#0c0e26"/>` + `<path d="M-10 430L20 396L52 404L64 430Z" fill="#141a44"/>`;
  const efeitos =
    `<g mask="url(#${P}-calmo)"><g fill="${PEARL}" fill-opacity=".3">${motes(7071, 35, 150, 230, 140, 150, 0.3, 1.1)}</g>` +
    `<g fill="${AQUA}">${motes(7072, 20, 140, 350, 90, 30, 0.4, 1)}</g></g>`;
  void r;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const leaoAlado: CardSpec = {
  deck: 'celestial',
  file: '07-leao-alado',
  key: '07',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'Um leão alado sentado num rochedo de cristal aceso, em ¾, de asas meio dobradas; a juba tem fios de luz estelar.',
  draw,
};
