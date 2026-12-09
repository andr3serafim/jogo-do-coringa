/**
 * Celestial 6, o Pégaso (faixa 3: o poder visível, o rastro das asas). Rompe para cima através do mar de nuvens, visto um pouco de baixo,
 * em diagonal para o alto e para a direita, com as asas no golpe para baixo. O sol nasce atrás das nuvens, na metade de baixo; os cantos
 * de cima ficam no crepúsculo índigo. As nuvens rompidas abrem em anel em volta das patas de trás; as asas deixam um rastro de luz.
 */
import { between, blurs, f, fadeMask, group, leaf, motes, rimMaskPieces, rng, smooth, tube, type CardSpec, type Pt } from '../lib.ts';
import { AQUA, AURORA, LILAC, PEARL, sky, WHITE_GOLD } from './ceu.ts';

const P = 'c06';

const BARREL: Pt[] = [
  [112, 302],
  [110, 276],
  [128, 246],
  [154, 210],
  [178, 204],
  [186, 224],
  [168, 256],
  [146, 290],
  [128, 312],
];
const NECK: Pt[] = [
  [164, 218],
  [174, 192],
  [176, 170],
  [172, 154],
];
const HEAD_AT = 'translate(172 152) rotate(-52)';
const HEAD = 'M-6 -10C6 -15 22 -11 34 -7C41 -5 44 1 42 6C38 10 28 10 20 9C10 9 0 12 -7 7C-11 3 -10 -6 -6 -10Z';
const EARS = 'M-2 -10Q-8 -22 -4 -28Q2 -22 4 -12ZM4 -11Q4 -22 10 -26Q12 -18 8 -10Z';
const LEGS: { pts: Pt[]; far: boolean; w: [number, number] }[] = [
  { pts: [[140, 298], [148, 324], [158, 340], [154, 360]], far: true, w: [9, 3.4] },
  { pts: [[166, 226], [188, 214], [206, 226]], far: true, w: [7, 3.2] },
  { pts: [[122, 306], [116, 330], [128, 350], [122, 372]], far: false, w: [10, 3.6] },
  { pts: [[174, 232], [198, 228], [194, 252]], far: false, w: [8, 3.4] },
];

interface Wing {
  S: Pt;
  E: Pt;
  W: Pt;
  H: Pt;
  /** +1 para a asa da esquerda (os ângulos como estão), −1 para a da direita (espelhados). */
  side: number;
  scale: number;
}

/** As penas de uma asa no golpe para baixo: primárias na mão, secundárias e coberteiras no braço. */
function wing(w: Wing): { primaries: string; secondaries: string; coverts: string; tips: Pt[] } {
  const ang = (deg: number): number => ((w.side > 0 ? deg : 180 - deg) * Math.PI) / 180;
  let primaries = '';
  let secondaries = '';
  let coverts = '';
  const tips: Pt[] = [];
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const b: Pt = [w.W[0] + (w.H[0] - w.W[0]) * t, w.W[1] + (w.H[1] - w.W[1]) * t];
    const a = ang(160 - t * 46);
    const len = (52 + t * 14) * w.scale;
    const tip: Pt = [b[0] + Math.cos(a) * len, b[1] + Math.sin(a) * len];
    primaries += leaf(b, tip, 6.4 * w.scale, 0.3 * w.side);
    tips.push(tip);
  }
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const b: Pt = [w.S[0] + (w.E[0] - w.S[0]) * t * 1.6, w.S[1] + (w.E[1] - w.S[1]) * t * 1.6];
    const bb: Pt = t * 1.6 > 1 ? [w.E[0] + (w.W[0] - w.E[0]) * (t * 1.6 - 1) * 1.6, w.E[1] + (w.W[1] - w.E[1]) * (t * 1.6 - 1) * 1.6] : b;
    const a = ang(96 + t * 30);
    const len = (40 + t * 8) * w.scale;
    secondaries += leaf(bb, [bb[0] + Math.cos(a) * len, bb[1] + Math.sin(a) * len], 6 * w.scale, 0.2 * w.side);
    const ca = ang(104 + t * 30);
    coverts += leaf([bb[0], bb[1] - 2], [bb[0] + Math.cos(ca) * len * 0.5, bb[1] + Math.sin(ca) * len * 0.5], 6 * w.scale, 0.2 * w.side);
  }
  return { primaries, secondaries, coverts, tips };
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

/** Um maço de nuvem: círculos que se somam, com a base reta. */
function cloud(seed: number, cx: number, cy: number, w: number, h: number, n: number): string {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = cx + between(r, -w / 2, w / 2);
    const y = cy - between(r, 0, h) * (1 - Math.abs(x - cx) / w);
    const rr = between(r, h * 0.35, h * 0.7);
    d += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}"/>`;
  }
  return d;
}

function draw() {
  const r = rng(606);
  const s = sky(P, {
    cx: 116,
    cy: 370,
    r: 250,
    seed: 6,
    tones: ['#fffaf0', WHITE_GOLD, AURORA, LILAC],
    ribbons: [{ d: 'M-20 180Q100 120 200 150Q260 170 320 120', color: AQUA, width: 16 }],
  });
  const barrel = smooth(BARREL, true);
  const neck = tube(NECK, 17, 10);
  const legs = LEGS.map((l) => tube(l.pts, l.w[0], l.w[1]));
  const near = wing({ S: [150, 226], E: [112, 208], W: [72, 218], H: [44, 240], side: 1, scale: 1 });
  const far = wing({ S: [164, 214], E: [200, 196], W: [232, 202], H: [252, 220], side: -1, scale: 0.86 });
  const pieces = [barrel, neck, ...legs];
  const mane = [0, 1, 2, 3, 4]
    .map((i) => {
      const x = 170 - i * 1.5;
      const y = 160 + i * 12;
      const len = 40 + i * 6;
      return `M${f(x)} ${f(y - 4)}C${f(x - len * 0.3)} ${f(y + 2)} ${f(x - len * 0.6)} ${f(y + 24)} ${f(x - len)} ${f(y + 34)}C${f(x - len * 0.5)} ${f(y + 26)} ${f(x - len * 0.25)} ${f(y + 10)} ${f(x)} ${f(y + 6)}Z`;
    })
    .join('');
  const tail = [0, 1, 2]
    .map((i) => `M114 296C104 316 ${96 - i * 8} 336 ${92 - i * 10} ${360 + i * 8}C${104 - i * 6} 344 ${112 - i * 2} 320 120 304Z`)
    .join('');

  const defs = `
${blurs(P)}
${s.defs}
<linearGradient id="${P}-pelo" gradientUnits="userSpaceOnUse" x1="180" y1="150" x2="110" y2="320"><stop offset="0" stop-color="#fffdf8"/><stop offset=".55" stop-color="#f2ecf4"/><stop offset="1" stop-color="#b8a6d4"/></linearGradient>
<linearGradient id="${P}-longe" gradientUnits="userSpaceOnUse" x1="0" y1="210" x2="0" y2="362"><stop offset="0" stop-color="#cabce0"/><stop offset="1" stop-color="#6a5a94"/></linearGradient>
<linearGradient id="${P}-pena" gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="0" y2="300"><stop offset="0" stop-color="#fffdf8"/><stop offset=".6" stop-color="#f4eef8"/><stop offset="1" stop-color="${WHITE_GOLD}"/></linearGradient>
<linearGradient id="${P}-pena-longe" gradientUnits="userSpaceOnUse" x1="0" y1="190" x2="0" y2="290"><stop offset="0" stop-color="#e4dcf0"/><stop offset="1" stop-color="#b8a0d0"/></linearGradient>
<linearGradient id="${P}-crina" gradientUnits="userSpaceOnUse" x1="172" y1="160" x2="110" y2="230"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="${WHITE_GOLD}"/><stop offset="1" stop-color="${AURORA}" stop-opacity=".5"/></linearGradient>
<radialGradient id="${P}-nuvem" gradientUnits="userSpaceOnUse" cx="100" cy="400" r="190"><stop offset="0" stop-color="#fff6e4"/><stop offset=".45" stop-color="${AURORA}"/><stop offset="1" stop-color="#5a4a8a"/></radialGradient>
<radialGradient id="${P}-nuvem-perto" gradientUnits="userSpaceOnUse" cx="96" cy="430" r="180"><stop offset="0" stop-color="#ffe9c8"/><stop offset=".5" stop-color="#c89ab8"/><stop offset="1" stop-color="#2a2a5e"/></radialGradient>
<radialGradient id="${P}-sol" gradientUnits="userSpaceOnUse" cx="112" cy="376" r="90"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".35" stop-color="${WHITE_GOLD}" stop-opacity=".6"/><stop offset="1" stop-color="${WHITE_GOLD}" stop-opacity="0"/></radialGradient>
${rimMaskPieces(`${P}-recorte`, pieces, -1.6, 1.4)}
${fadeMask(`${P}-veu-m`, 0, 300, 300, 120, 0.3, 0.05)}
<filter id="${P}-veu" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".014 .05" numOctaves="4" seed="66"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .95  0 0 0 2 -1"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;

  // ---- fundo: o céu, o sol nascendo atrás do mar de nuvens, as nuvens de longe
  const fundoLonge =
    s.longe +
    `<rect width="300" height="420" fill="url(#${P}-sol)"/>`;
  const fundoMeio =
    `<g fill="url(#${P}-nuvem)">${cloud(61, 60, 360, 150, 40, 18)}${cloud(63, 150, 372, 200, 30, 16)}</g>` +
    `<g fill="#2a2858">${cloud(62, 250, 356, 150, 44, 18)}</g>` +
    `<rect x="0" y="300" width="300" height="120" fill="#fff" filter="url(#${P}-veu)" mask="url(#${P}-veu-m)" opacity=".11"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o pégaso: asa de longe, patas de longe, corpo, pescoço, cabeça, asa de perto
  const legLayer = (isFar: boolean): string =>
    LEGS.map((l, i) => (l.far === isFar ? `<path d="${legs[i]}" fill="${isFar ? `url(#${P}-longe)` : `url(#${P}-pelo)`}"/><path d="${hoof(l.pts)}" fill="${isFar ? '#8a7a5a' : '#d8c088'}"/>` : '')).join('');
  const wingArt = (w: ReturnType<typeof wing>, isFar: boolean): string =>
    `<path d="${w.secondaries}" fill="url(#${P}-${isFar ? 'pena-longe' : 'pena'})" stroke="#a090c0" stroke-opacity=".4" stroke-width=".4"/>` +
    `<path d="${w.primaries}" fill="url(#${P}-${isFar ? 'pena-longe' : 'pena'})" stroke="#a090c0" stroke-opacity=".4" stroke-width=".4"/>` +
    `<path d="${w.coverts}" fill="${isFar ? '#d8cce8' : '#fffaf4'}" stroke="#b8a8d0" stroke-opacity=".5" stroke-width=".35"/>`;
  const corpo =
    wingArt(far, true) +
    `<path d="${tail}" fill="url(#${P}-crina)"/>` +
    legLayer(true) +
    `<path d="${barrel}" fill="url(#${P}-pelo)"/>` +
    `<ellipse cx="160" cy="250" rx="14" ry="30" transform="rotate(34 160 250)" fill="#9a88c0" fill-opacity=".25" filter="url(#${P}-b3)"/>` +
    `<path d="${mane}" fill="url(#${P}-crina)"/>` +
    `<path d="${neck}" fill="url(#${P}-pelo)"/>` +
    legLayer(false);
  const head =
    `<g transform="${HEAD_AT}"><path d="${EARS}" fill="#f0e8f4"/><path d="${HEAD}" fill="#fffdf8"/>` +
    `<ellipse cx="10" cy="-3" rx="3" ry="2" fill="#1a1430"/><circle cx="9.2" cy="-3.6" r=".7" fill="#fff"/>` +
    `<ellipse cx="37" cy="0" rx="1.6" ry="1" fill="#8a6a8a"/><path d="M24 8Q32 10 40 7" fill="none" stroke="#b8a8c8" stroke-width=".6"/></g>`;
  // O rastro de luz: arcos que seguem as pontas das asas, de onde elas vieram (de cima).
  const trail = [...near.tips.filter((_, i) => i % 2 === 0), ...far.tips.filter((_, i) => i % 2 === 0)]
    .map(([x, y]) => `M${f(x)} ${f(y)}Q${f(x + (x < 150 ? -18 : 18))} ${f(y - 46)} ${f(x + (x < 150 ? 24 : -24))} ${f(y - 92)}`)
    .join('');
  const luz =
    `<g mask="url(#${P}-calmo)"><path d="${trail}" fill="none" stroke="${WHITE_GOLD}" stroke-width="2.4" stroke-opacity=".22" stroke-linecap="round" filter="url(#${P}-b2)"/>` +
    `<path d="${trail}" fill="none" stroke="#fff" stroke-width=".6" stroke-opacity=".35" stroke-linecap="round"/></g>` +
    `<g mask="url(#${P}-recorte)" filter="url(#${P}-b1)" opacity=".8">${pieces.map((d) => `<path d="${d}" fill="${WHITE_GOLD}"/>`).join('')}</g>` +
    head +
    wingArt(near, false) +
    `<path d="${near.primaries}" fill="none" stroke="${WHITE_GOLD}" stroke-opacity=".5" stroke-width=".6" filter="url(#${P}-b05)"/>`;
  const figura = group(`${P}-criatura-sombra`, '') + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, '') + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: o anel de nuvem rompida em volta das patas de trás, nuvens da frente
  let ring = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = 134 + Math.cos(a) * 52;
    const y = 360 + Math.sin(a) * 12;
    ring += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 9, 15))}"/>`;
  }
  const primeiroPlano =
    `<g fill="url(#${P}-nuvem-perto)">${ring}${cloud(64, 40, 420, 140, 50, 16)}${cloud(65, 150, 430, 200, 40, 14)}${cloud(66, 270, 420, 120, 50, 14)}</g>` +
    `<path d="M80 352Q70 330 84 318M190 350Q204 330 190 316M110 346Q104 330 112 322" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1" stroke-linecap="round"/>`;
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="${PEARL}" fill-opacity=".3">${motes(6061, 45, 150, 260, 140, 150, 0.3, 1.2)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const pegaso: CardSpec = {
  deck: 'celestial',
  file: '06-pegaso',
  key: '06',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'O pégaso rompe para cima o mar de nuvens, com as asas no golpe para baixo e um rastro de luz; o sol nasce atrás das nuvens.',
  draw,
};
