/**
 * Celestial 4, o Cervo Branco (faixa 2: luz de recorte perolada). Cabeça e peito de frente, simétricos, a galhada de luz aberta para os
 * dois lados como um par de asas, com folhas e estrelas nas pontas. Atrás da cabeça, a luz do sol atravessa a névoa da floresta e sai em
 * raios entre os troncos. O pelo branco tem a sombra verde-azulada e o recorte de ouro; o peito some no escuro embaixo. Família de cor:
 * esmeralda profundo e ouro.
 */
import { between, blurs, f, group, inCalmZone, leaf, motes, rimMaskPieces, rng, smooth, star8, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from './ceu.ts';

const P = 'c04';
const LIGHT: Pt = [150, 206];

const mirror = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [300 - x, y] as Pt);

const HEAD = smooth(
  [
    [150, 194],
    [131, 198],
    [121, 213],
    [117, 238],
    [122, 264],
    [132, 288],
    [139, 304],
    [150, 310],
    [161, 304],
    [168, 288],
    [178, 264],
    [183, 238],
    [179, 213],
    [169, 198],
  ],
  true,
);
const NECK = 'M128 262C126 300 118 330 98 358C80 382 62 404 46 430L254 430C238 404 220 382 202 358C182 330 174 300 172 262Z';
/** A galhada da esquerda: a haste e as pontas (a da direita é o espelho). */
const BEAM: Pt[] = [
  [140, 202],
  [130, 186],
  [114, 172],
  [94, 162],
  [72, 154],
  [48, 150],
  [30, 152],
];
const TINES: Pt[][] = [
  [
    [133, 190],
    [138, 172],
    [146, 160],
  ],
  [
    [118, 175],
    [114, 156],
    [116, 138],
  ],
  [
    [96, 163],
    [90, 146],
    [92, 134],
  ],
  [
    [72, 155],
    [64, 142],
    [62, 132],
  ],
  [
    [50, 151],
    [40, 140],
    [34, 136],
  ],
];

function draw() {
  const r = rng(404);
  const beamL = smooth(BEAM);
  const beamR = smooth(mirror(BEAM));
  const tinesL = TINES.map((t) => smooth(t)).join('');
  const tinesR = TINES.map((t) => smooth(mirror(t))).join('');
  const antlers = beamL + beamR + tinesL + tinesR;
  const tips: Pt[] = [...TINES.map((t) => t[t.length - 1]), BEAM[BEAM.length - 1]];
  const allTips = [...tips, ...mirror(tips)];
  const earL = leaf([124, 214], [74, 200], 13, -0.2);
  const earR = leaf([176, 214], [226, 200], 13, 0.2);
  const earInL = leaf([120, 213], [84, 203], 6, -0.2);
  const earInR = leaf([180, 213], [216, 203], 6, 0.2);
  const pieces = [NECK, HEAD, earL, earR];

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#010806"/><stop offset=".45" stop-color="#03241a"/><stop offset=".75" stop-color="#05301f"/><stop offset="1" stop-color="#010a06"/></linearGradient>
<radialGradient id="${P}-luz" gradientUnits="userSpaceOnUse" cx="${LIGHT[0]}" cy="${LIGHT[1]}" r="230"><stop offset="0" stop-color="#fff8d8"/><stop offset=".1" stop-color="#e8f4a0" stop-opacity=".95"/><stop offset=".28" stop-color="#5ac888" stop-opacity=".55"/><stop offset=".55" stop-color="#0a5a36" stop-opacity=".25"/><stop offset="1" stop-color="#0a5a36" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-raio" gradientUnits="userSpaceOnUse" x1="${LIGHT[0]}" y1="${LIGHT[1]}" x2="${LIGHT[0]}" y2="430"><stop offset="0" stop-color="#f4ffc8" stop-opacity=".45"/><stop offset="1" stop-color="#f4ffc8" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-pelo" gradientUnits="userSpaceOnUse" x1="0" y1="190" x2="0" y2="430"><stop offset="0" stop-color="#ffffff"/><stop offset=".22" stop-color="#e6f0ea"/><stop offset=".45" stop-color="#9ec0b0"/><stop offset=".72" stop-color="#2a4c42"/><stop offset="1" stop-color="#06130f"/></linearGradient>
<radialGradient id="${P}-face" gradientUnits="userSpaceOnUse" cx="150" cy="232" r="46"><stop offset=".35" stop-color="#3a6a5a" stop-opacity="0"/><stop offset="1" stop-color="#3a6a5a" stop-opacity=".55"/></radialGradient>
<linearGradient id="${P}-focinho" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a9a8e" stop-opacity="0"/><stop offset="1" stop-color="#7a9a8e" stop-opacity=".7"/></linearGradient>
<linearGradient id="${P}-orelha" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3a3a"/><stop offset="1" stop-color="#2a1a1e"/></linearGradient>
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .05" numOctaves="4" seed="44"/><feColorMatrix type="matrix" values="0 0 0 0 .6  0 0 0 0 .95  0 0 0 0 .7  0 0 0 2 -1.05"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<linearGradient id="${P}-nevoa-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-nevoa-m" maskUnits="userSpaceOnUse" x="0" y="150" width="300" height="200"><rect y="150" width="300" height="200" fill="url(#${P}-nevoa-g)"/></mask>
${rimMaskPieces(`${P}-recorte`, pieces, 0, 2.2)}
<clipPath id="${P}-cabeca-c"><path d="${HEAD}"/></clipPath>`;

  // ---- fundo: a floresta escura, a luz atrás da cabeça, raios entre os troncos, névoa
  let rays = '';
  for (let i = 0; i < 12; i++) {
    const a = ((-10 + i * 18 + between(r, -4, 4)) * Math.PI) / 180;
    const w = between(r, 0.03, 0.06);
    rays += `M${LIGHT[0]} ${LIGHT[1]}L${f(LIGHT[0] + Math.cos(a - w) * 320)} ${f(LIGHT[1] + Math.sin(a - w) * 320)}L${f(LIGHT[0] + Math.cos(a + w) * 320)} ${f(LIGHT[1] + Math.sin(a + w) * 320)}Z`;
  }
  const trunk = (x: number, w: number, lean: number): string => `M${f(x - w)} 430L${f(x - w * 0.7 + lean)} -10L${f(x + w * 0.7 + lean)} -10L${f(x + w)} 430Z`;
  const farTrunks = trunk(62, 7, -4) + trunk(238, 7, 4) + trunk(96, 4, -2) + trunk(206, 4, 2);
  const nearTrunks = trunk(14, 16, -6) + trunk(290, 18, 6) + trunk(40, 6, -3) + trunk(266, 7, 3);
  let bok = '';
  for (let i = 0; i < 26; i++) {
    const x = between(r, 0, 300);
    const y = between(r, 130, 380);
    if (inCalmZone(x, y)) continue;
    bok += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 3, 10))}" fill="${r() < 0.5 ? '#c8f07a' : '#6ad890'}" fill-opacity="${f(between(r, 0.05, 0.18))}"/>`;
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-luz)"/>` +
    `<path d="${farTrunks}" fill="#0a3424" fill-opacity=".8" filter="url(#${P}-b1)"/>` +
    `<g mask="url(#${P}-calmo)"><path d="${rays}" fill="url(#${P}-raio)" filter="url(#${P}-b3)"/></g>`;
  const fundoMeio =
    `<rect y="150" width="300" height="200" fill="#fff" filter="url(#${P}-nevoa)" mask="url(#${P}-nevoa-m)" opacity=".25"/>` +
    `<g filter="url(#${P}-b3)">${bok}</g>` +
    `<path d="${nearTrunks}" fill="#010805"/>` +
    `<rect width="300" height="420" fill="#010806" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o cervo
  const sombra =
    `<g filter="url(#${P}-b6)"><path d="${antlers}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="6"/><path d="${HEAD}" fill="#000" fill-opacity=".35" transform="translate(0 6)"/></g>`;
  const corpo =
    `<path d="${NECK}" fill="url(#${P}-pelo)"/>` +
    `<path d="${earL}${earR}" fill="url(#${P}-pelo)"/>` +
    `<path d="${earInL}${earInR}" fill="url(#${P}-orelha)"/>` +
    `<path d="${HEAD}" fill="url(#${P}-pelo)"/>`;
  // O rosto: a sombra dos lados, a faixa escura do focinho, os olhos laterais, o nariz; o pelo do peito.
  const eye = (x: number, s: number): string =>
    `<ellipse cx="${x}" cy="239" rx="12" ry="8" transform="rotate(${-22 * s} ${x} 239)" fill="#2a4a40" fill-opacity=".45" filter="url(#${P}-b2)"/>` +
    `<ellipse cx="${x}" cy="238" rx="7.4" ry="4.6" transform="rotate(${-22 * s} ${x} 238)" fill="#0c100e"/>` +
    `<path d="M${x + 6 * s} 242Q${x + 7 * s} 250 ${x + 10 * s} 256" fill="none" stroke="#2a3a34" stroke-opacity=".5" stroke-width=".9"/>` +
    `<ellipse cx="${x + 2 * s}" cy="236.4" rx="1.8" ry="1.2" fill="#fff"/><circle cx="${x - 2.6 * s}" cy="239.6" r=".6" fill="#fff" fill-opacity=".6"/>`;
  let ruff = '';
  for (let i = 0; i < 26; i++) {
    const x = between(r, 112, 188);
    const y = between(r, 300, 370);
    ruff += `M${f(x)} ${f(y)}q${f(between(r, -3, 3))} ${f(between(r, 5, 9))} ${f(between(r, -1, 1))} ${f(between(r, 10, 14))}`;
  }
  const detalhe =
    `<g clip-path="url(#${P}-cabeca-c)">` +
    `<rect x="110" y="190" width="80" height="130" fill="url(#${P}-face)"/>` +
    `<path d="M142 240Q150 236 158 240L156 300H144Z" fill="url(#${P}-focinho)"/>` +
    `</g>` +
    eye(126, 1) +
    eye(174, -1) +
    `<path d="M139 296Q150 289 161 296Q162 306 150 309Q138 306 139 296Z" fill="#141816"/>` +
    `<path d="M143 296Q150 293 157 296" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".8"/>` +
    `<path d="M150 309V313" fill="none" stroke="#2a3a34" stroke-width=".8"/>` +
        `<path d="${ruff}" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width=".7" stroke-linecap="round"/>` +
    `<ellipse cx="150" cy="334" rx="24" ry="20" fill="#fff" fill-opacity=".18" filter="url(#${P}-b6)"/>`;
  // A galhada de luz: o brilho, o ouro, o fio branco; folhas e estrelas.
  let leaves = '';
  for (const [x, y] of allTips) {
    leaves += leaf([x, y + 4], [x + between(r, -10, 10), y + between(r, 8, 14)], 2.6, 0.3);
  }
  for (let i = 2; i < BEAM.length - 1; i++) {
    const [x, y] = BEAM[i];
    leaves += leaf([x, y], [x - 4, y + 12], 2.4, 0.3) + leaf([300 - x, y], [304 - x, y + 12], 2.4, -0.3);
  }
  const stars = allTips.map(([x, y]) => `<path d="${star8(x, y, 4.4, 1)}"/>`).join('');
  const luz =
    `<g mask="url(#${P}-recorte)">${pieces.map((d) => `<path d="${d}" fill="#fff2b8"/>`).join('')}</g>` +
    `<g fill="none" stroke-linecap="round">` +
    `<path d="${antlers}" stroke="#f0ffb0" stroke-width="7" stroke-opacity=".35" filter="url(#${P}-b3)"/>` +
    `<path d="${antlers}" stroke="#ffe48a" stroke-width="3"/>` +
    `<path d="${antlers}" stroke="#fffbe8" stroke-width="1.1"/>` +
    `</g>` +
    `<path d="${leaves}" fill="#bff07a" fill-opacity=".9"/>` +
    `<g fill="#fffbe8">${stars}</g>` +
    `<g fill="#fff6c8" filter="url(#${P}-b2)">${allTips.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="3"/>`).join('')}</g>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: samambaias escuras nos dois cantos de baixo
  let fern = '';
  for (const [bx, dir] of [
    [8, 1],
    [292, -1],
  ] as const) {
    for (let k = 0; k < 6; k++) {
      const len = between(r, 70, 110);
      const a = ((dir > 0 ? -88 + k * 13 : -92 - k * 13) * Math.PI) / 180;
      const base: Pt = [bx + dir * k * 5, 434];
      const tip: Pt = [base[0] + Math.cos(a) * len, base[1] + Math.sin(a) * len];
      fern += leaf(base, tip, 1.4);
      for (let j = 1; j < 16; j++) {
        const t = j / 16;
        const p: Pt = [base[0] + (tip[0] - base[0]) * t, base[1] + (tip[1] - base[1]) * t];
        const s = (1 - t) * 18 + 4;
        fern += leaf(p, [p[0] + Math.cos(a - 1.1) * s, p[1] + Math.sin(a - 1.1) * s], 3.2) + leaf(p, [p[0] + Math.cos(a + 1.1) * s, p[1] + Math.sin(a + 1.1) * s], 3.2);
      }
    }
  }
  const primeiroPlano =
    `<path d="${fern}" fill="#010604"/>` +
    `<path d="${fern}" fill="none" stroke="#2a6a3a" stroke-opacity=".35" stroke-width=".4"/>` +
    `<path d="M170 430Q220 380 310 372V430Z" fill="#010604" fill-opacity=".75" filter="url(#${P}-b6)"/>`;

  // ---- efeitos: vaga-lumes e poeira de luz
  const efeitos =
    `<g mask="url(#${P}-calmo)"><g fill="#e8ff9a" filter="url(#${P}-b05)">${motes(4041, 36, 150, 250, 140, 120, 0.4, 1.3)}</g>` +
    `<g fill="#fffbe8">${motes(4042, 40, 150, 180, 120, 50, 0.3, 0.9)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const cervo: CardSpec = {
  deck: 'celestial',
  file: '04-cervo-branco',
  key: '04',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'O cervo branco de frente, cabeça e peito, com a galhada de luz aberta como asas, diante do sol que atravessa a névoa da floresta.',
  draw,
};
