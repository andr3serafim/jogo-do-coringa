/**
 * Celestial 5, o Unicórnio (faixa 2: recorte perolado). Corpo inteiro, empinando no alto de um morro contra cortinas de aurora lilás,
 * virado para a direita, de cabeça jogada para cima. O chifre aponta para o alto e solta um feixe de luz pela faixa do meio, entre o valor
 * e o naipe. Crina e cauda ao vento em fitas de pérola e lilás. Fica na terra e sem asas: assim não se confunde com o Pégaso.
 */
import { blurs, f, group, leaf, motes, rimMaskPieces, rng, between, smooth, star8, tube, type CardSpec, type Pt } from '../lib.ts';
import { AQUA, AURORA, LILAC, PEARL, sky, WHITE_GOLD } from './ceu.ts';

const P = 'c05';

const BARREL: Pt[] = [
  [96, 298],
  [102, 276],
  [126, 252],
  [164, 216],
  [190, 220],
  [196, 242],
  [176, 266],
  [150, 286],
  [128, 304],
  [108, 312],
];
const NECK: Pt[] = [
  [178, 230],
  [186, 202],
  [188, 178],
  [184, 160],
];
/** A cabeça, de focinho para +x, com a nuca em (0, 0); posta em (184, 158) e girada −58°. */
const HEAD_AT = 'translate(184 158) rotate(-58)';
const HEAD = 'M-6 -10C6 -15 22 -11 34 -7C41 -5 44 1 42 6C38 10 28 10 20 9C10 9 0 12 -7 7C-11 3 -10 -6 -6 -10Z';
const EAR = 'M-2 -10Q-10 -22 -8 -28Q0 -22 4 -12Z';
const HORN: [Pt, Pt] = [
  [12, -11],
  [44, -40],
];
const LEGS: { pts: Pt[]; far: boolean; w: [number, number] }[] = [
  { pts: [[130, 298], [138, 324], [148, 342], [144, 364]], far: true, w: [9, 3.4] },
  { pts: [[176, 232], [196, 242], [214, 228], [222, 242]], far: true, w: [7.5, 3.2] },
  { pts: [[112, 302], [104, 328], [116, 346], [110, 366]], far: false, w: [10, 3.6] },
  { pts: [[184, 238], [198, 258], [220, 250], [214, 270]], far: false, w: [8, 3.4] },
];

/** Um ponto da cabeça, em coordenadas da carta. */
function headPt([x, y]: Pt): Pt {
  const a = (-58 * Math.PI) / 180;
  return [184 + x * Math.cos(a) - y * Math.sin(a), 158 + x * Math.sin(a) + y * Math.cos(a)];
}

function hoof(pts: readonly Pt[]): string {
  const [x, y] = pts[pts.length - 1];
  const [px, py] = pts[pts.length - 2];
  const a = Math.atan2(y - py, x - px);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const pt = (u: number, v: number): string => `${f(x + u * c - v * s)} ${f(y + u * s + v * c)}`;
  return `M${pt(-1, -3.8)}L${pt(5, -4.2)}L${pt(5, 4.2)}L${pt(-1, 3.8)}Z`;
}

function draw() {
  const r = rng(505);
  const s = sky(P, {
    cx: 160,
    cy: 230,
    r: 240,
    seed: 5,
    tones: [PEARL, AURORA, LILAC, '#7a5ab8'],
    ribbons: [
      { d: 'M40 330Q30 220 70 140Q90 100 80 40', color: LILAC, width: 26 },
      { d: 'M110 320Q120 230 150 160Q170 110 160 40', color: AQUA, width: 18 },
      { d: 'M250 320Q230 240 250 160Q262 110 250 40', color: AURORA, width: 22 },
    ],
  });
  const barrel = smooth(BARREL, true);
  const neck = tube(NECK, 18, 11);
  const legs = LEGS.map((l) => tube(l.pts, l.w[0], l.w[1]));
  const hornBase = headPt(HORN[0]);
  const hornTip = headPt(HORN[1]);
  const pieces = [barrel, neck, ...legs];

  // A crina: fitas que saem da crista do pescoço e voam para trás (para a esquerda e para baixo).
  const maneRoots: Pt[] = [
    [180, 164],
    [182, 176],
    [182, 190],
    [180, 204],
    [176, 218],
  ];
  const mane = maneRoots
    .map(([x, y], i) => {
      const len = 50 + i * 6;
      const tx = x - len;
      const ty = y + 10 + i * 4;
      return `M${x} ${y - 4}C${f(x - len * 0.3)} ${f(y - 16)} ${f(x - len * 0.6)} ${f(y + 16)} ${f(tx)} ${f(ty)}C${f(x - len * 0.55)} ${f(y + 22)} ${f(x - len * 0.3)} ${f(y - 2)} ${x} ${y + 6}Z`;
    })
    .join('');
  const tail = [0, 1, 2, 3]
    .map((i) => {
      const x = 98;
      const y = 292 + i * 3;
      const tx = 40 - i * 6;
      const ty = 330 + i * 10;
      return `M${x} ${y}C${f(x - 20)} ${f(y - 14 + i * 4)} ${f(tx + 20)} ${f(ty - 30)} ${f(tx)} ${f(ty)}C${f(tx + 26)} ${f(ty - 22)} ${f(x - 16)} ${f(y + 2)} ${x} ${y + 7}Z`;
    })
    .join('');

  const defs = `
${blurs(P)}
${s.defs}
<linearGradient id="${P}-pelo" gradientUnits="userSpaceOnUse" x1="190" y1="160" x2="110" y2="320"><stop offset="0" stop-color="#fffaf6"/><stop offset=".55" stop-color="#ece2f2"/><stop offset="1" stop-color="#a08cc4"/></linearGradient>
<linearGradient id="${P}-longe" gradientUnits="userSpaceOnUse" x1="0" y1="220" x2="0" y2="366"><stop offset="0" stop-color="#c0b0d8"/><stop offset="1" stop-color="#5a4a84"/></linearGradient>
<linearGradient id="${P}-crina" gradientUnits="userSpaceOnUse" x1="186" y1="170" x2="110" y2="240"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="${AURORA}"/><stop offset="1" stop-color="${LILAC}" stop-opacity=".6"/></linearGradient>
<linearGradient id="${P}-chifre" gradientUnits="userSpaceOnUse" x1="${f(hornBase[0])}" y1="${f(hornBase[1])}" x2="${f(hornTip[0])}" y2="${f(hornTip[1])}"><stop offset="0" stop-color="${WHITE_GOLD}"/><stop offset="1" stop-color="#fff"/></linearGradient>
<linearGradient id="${P}-feixe" gradientUnits="userSpaceOnUse" x1="0" y1="${f(hornTip[1])}" x2="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="${WHITE_GOLD}" stop-opacity=".6"/><stop offset="1" stop-color="${WHITE_GOLD}" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-morro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a5e"/><stop offset="1" stop-color="#0c0e28"/></linearGradient>
<clipPath id="${P}-cabeca-c"><path d="${HEAD}"/></clipPath>
<clipPath id="${P}-pescoco-c"><path d="${neck}"/></clipPath>
${rimMaskPieces(`${P}-recorte`, pieces, 1.6, 1.4)}
${rimMaskPieces(`${P}-recorte-fino`, pieces, -1, 1)}`;

  // ---- fundo: aurora em cortinas, montes ao longe, o morro
  const fundoLonge = s.longe;
  const fundoMeio =
    `<path d="M-10 330Q60 300 120 318Q200 296 310 322L310 430L-10 430Z" fill="#1c1c4a" opacity=".8"/>` +
    `<path d="M-10 372Q50 352 110 358Q170 364 220 384Q260 398 310 396L310 430L-10 430Z" fill="url(#${P}-morro)"/>` +
    `<path d="M-10 372Q50 352 110 358Q170 364 220 384" fill="none" stroke="${AURORA}" stroke-opacity=".5" stroke-width="1.2" filter="url(#${P}-b1)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o unicórnio
  const legLayer = (far: boolean): string =>
    LEGS.map((l, i) => (l.far === far ? `<path d="${legs[i]}" fill="${far ? `url(#${P}-longe)` : `url(#${P}-pelo)`}"/><path d="${hoof(l.pts)}" fill="${far ? '#6a5a3a' : '#c8b078'}"/>` : '')).join('');
  const corpo =
    `<path d="${tail}" fill="url(#${P}-crina)"/>` +
    legLayer(true) +
    `<path d="${barrel}" fill="url(#${P}-pelo)"/>` +
    `<ellipse cx="146" cy="282" rx="32" ry="10" transform="rotate(-38 146 282)" fill="#8a76b0" fill-opacity=".22" filter="url(#${P}-b3)"/>` +
    `<path d="${mane}" fill="url(#${P}-crina)"/>` +
    `<path d="${neck}" fill="url(#${P}-pelo)"/>` +
    legLayer(false);
  const headArt = `<g transform="${HEAD_AT}"><path d="${EAR}" fill="#f0e6f2"/><path d="${HEAD}" fill="#fffaf6"/><path d="${HEAD}" fill="none" stroke="${AURORA}" stroke-opacity=".7" stroke-width="1.2" transform="translate(.8 .8)" clip-path="url(#${P}-cabeca-c)"/></g>`;
  const detalhe =
    `<g transform="${HEAD_AT}">` +
    `<ellipse cx="10" cy="-3" rx="3" ry="2" fill="#1a1430"/><circle cx="9.2" cy="-3.6" r=".7" fill="#fff"/>` +
    `<ellipse cx="37" cy="0" rx="1.6" ry="1" fill="#8a6a8a"/>` +
    `<path d="M24 8Q32 10 40 7" fill="none" stroke="#b8a8c8" stroke-width=".6"/>` +
    `</g>` +
    // O chifre espiralado.
    `<path d="M${f(hornBase[0] - 3)} ${f(hornBase[1] + 1)}L${f(hornTip[0])} ${f(hornTip[1])}L${f(hornBase[0] + 3)} ${f(hornBase[1] - 1)}Z" fill="url(#${P}-chifre)"/>` +
    (() => {
      let d = '';
      for (let t = 0.15; t < 0.9; t += 0.14) {
        const x = hornBase[0] + (hornTip[0] - hornBase[0]) * t;
        const y = hornBase[1] + (hornTip[1] - hornBase[1]) * t;
        const w = 3 * (1 - t);
        d += `M${f(x - w)} ${f(y + 1)}L${f(x + w)} ${f(y - 1.4)}`;
      }
      return `<path d="${d}" stroke="#c8a040" stroke-width=".5"/>`;
    })();
  // O feixe do chifre, para o alto, pela faixa do meio.
  const beam =
    `<path d="M${f(hornTip[0] - 2)} ${f(hornTip[1])}L${f(hornTip[0] - 16)} -10L${f(hornTip[0] + 14)} -10L${f(hornTip[0] + 2)} ${f(hornTip[1])}Z" fill="url(#${P}-feixe)" opacity=".14" filter="url(#${P}-b3)"/>` +
    `<path d="M${f(hornTip[0])} ${f(hornTip[1])}L${f(hornTip[0] - 4)} -10" stroke="url(#${P}-feixe)" stroke-width="1.6"/>` +
    `<circle cx="${f(hornTip[0])}" cy="${f(hornTip[1])}" r="4.5" fill="#fff" fill-opacity=".4" filter="url(#${P}-b3)"/>` +
    `<path d="${star8(hornTip[0], hornTip[1], 9, 1.4)}" fill="#fff"/>`;
  const luz =
    `<g mask="url(#${P}-recorte)" filter="url(#${P}-b1)" opacity=".75">${pieces.map((d) => `<path d="${d}" fill="${AURORA}"/>`).join('')}</g>` +
    `<g mask="url(#${P}-recorte-fino)" opacity=".4">${pieces.map((d) => `<path d="${d}" fill="${AQUA}"/>`).join('')}</g>` +
    beam;
  const sombra = `<ellipse cx="126" cy="364" rx="34" ry="5" fill="#0b0e26" fill-opacity=".6" filter="url(#${P}-b2)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, luz) + group(`${P}-criatura-detalhe`, headArt + detalhe);

  // ---- primeiro plano: capim e flores de luz no morro
  let grass = '';
  for (let i = 0; i < 60; i++) {
    const x = between(r, -6, 306);
    const h = between(r, 6, 20);
    const b = between(r, -4, 4);
    const y = 380 + (x > 180 ? 20 : 0);
    grass += `M${f(x - 1)} ${f(y + 30)}Q${f(x + b * 0.5)} ${f(y - h * 0.6)} ${f(x + b)} ${f(y - h)}Q${f(x + b * 0.5 + 1)} ${f(y - h * 0.6)} ${f(x + 1)} ${f(y + 30)}Z`;
  }
  let flowers = '';
  for (let i = 0; i < 12; i++) {
    const x = between(r, 20, 160);
    const y = between(r, 376, 404);
    flowers += leaf([x, y + 4], [x, y - 4], 3);
  }
  const primeiroPlano =
    `<path d="M-10 390Q60 376 120 382Q180 390 230 404Q270 414 310 412L310 430L-10 430Z" fill="#0a0c24"/>` +
    `<path d="${grass}" fill="#080a1e"/>` +
    `<path d="${flowers}" fill="${AQUA}" fill-opacity=".8"/>`;
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="${PEARL}" fill-opacity=".3">${motes(5051, 45, 160, 220, 130, 150, 0.3, 1.1)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const unicornio: CardSpec = {
  deck: 'celestial',
  file: '05-unicornio',
  key: '05',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'Um unicórnio empina no alto de um morro contra a aurora lilás, de crina ao vento; do chifre sai um feixe de luz para o alto.',
  draw,
};
