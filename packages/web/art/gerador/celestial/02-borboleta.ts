/**
 * Celestial 2, a Borboleta-azul, uma morfo (faixa 1: poeira de luz). Em ¾, pousada no alto de uma flor que brilha. As asas de perto abrem
 * grandes para a esquerda; as de longe aparecem em escorço, à direita. Azul iridescente com borda negra e pintas brancas, escamas que se
 * veem de perto. Orvalho nas pétalas e bokeh em volta.
 */
import { blurs, f, group, leaf, type CardSpec, type Pt } from '../lib.ts';
import { AQUA, AURORA, bokeh, dust, LILAC, PEARL, sky, WHITE_GOLD } from './ceu.ts';

const P = 'c02';

/** A asa de cima (anterior) e a de baixo (posterior), desenhadas para a esquerda a partir do tórax em (0, 0). */
const FORE = 'M0 -2C-14 -20 -40 -52 -72 -70C-80 -74 -86 -70 -86 -62C-84 -40 -70 -16 -46 -2C-30 4 -12 4 0 -2Z';
const HIND = 'M0 2C-16 6 -44 12 -62 28C-70 36 -66 52 -52 56C-36 58 -20 46 -10 30C-4 20 -2 10 0 2Z';
const FORE_EDGE = 'M-72 -70C-80 -74 -86 -70 -86 -62C-84 -40 -70 -16 -46 -2L-52 -8C-70 -22 -78 -42 -79 -60C-78 -66 -74 -68 -66 -64Z';
const HIND_EDGE = 'M-62 28C-70 36 -66 52 -52 56C-36 58 -20 46 -10 30L-16 32C-24 44 -36 52 -50 50C-60 48 -62 38 -56 30Z';
const VEINS = 'M0 -2L-80 -64M0 -2L-74 -40M0 -2L-58 -14M-30 -26L-70 -54M0 2L-60 34M0 2L-46 50M0 2L-24 50';
const SPOTS: Pt[] = [
  [-74, -58],
  [-72, -48],
  [-66, -36],
  [-58, -24],
  [-58, 40],
  [-48, 48],
  [-36, 50],
];

function wings(near: boolean): string {
  const fill = near ? `url(#${P}-asa)` : `url(#${P}-asa-longe)`;
  return (
    `<path d="${HIND}" fill="${fill}"/>` +
    `<path d="${FORE}" fill="${fill}"/>` +
    (near ? `<g clip-path="url(#${P}-asa-c)"><rect x="-90" y="-80" width="94" height="140" fill="url(#${P}-escamas)"/><rect x="-90" y="-80" width="94" height="140" fill="url(#${P}-iris)"/></g>` : '') +
    `<path d="${VEINS}" fill="none" stroke="#0a1a4a" stroke-opacity=".55" stroke-width=".7"/>` +
    `<path d="${FORE_EDGE}${HIND_EDGE}" fill="#07091c"/>` +
    `<g fill="#fff" fill-opacity=".85">${SPOTS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4"/>`).join('')}</g>`
  );
}

function draw() {
  const s = sky(P, {
    cx: 150,
    cy: 270,
    r: 250,
    seed: 2,
    ribbons: [
      { d: 'M-20 220Q80 160 150 190Q230 220 320 150', color: AQUA, width: 18 },
      { d: 'M-20 260Q90 210 170 240Q240 260 320 210', color: AURORA, width: 12 },
    ],
  });
  const defs = `
${blurs(P)}
${s.defs}
<linearGradient id="${P}-asa" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="-86" y2="-60"><stop offset="0" stop-color="#0a2a7a"/><stop offset=".35" stop-color="#1c6ae0"/><stop offset=".7" stop-color="#4ad0ff"/><stop offset="1" stop-color="#1a4ab0"/></linearGradient>
<linearGradient id="${P}-asa-longe" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="-86" y2="-60"><stop offset="0" stop-color="#081a52"/><stop offset=".5" stop-color="#1450b0"/><stop offset="1" stop-color="#2a8ad8"/></linearGradient>
<linearGradient id="${P}-iris" gradientUnits="userSpaceOnUse" x1="-90" y1="-80" x2="0" y2="60"><stop offset="0" stop-color="${AQUA}" stop-opacity=".35"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".65" stop-color="${LILAC}" stop-opacity=".3"/><stop offset="1" stop-color="${AURORA}" stop-opacity="0"/></linearGradient>
<pattern id="${P}-escamas" patternUnits="userSpaceOnUse" width="2.4" height="1.8" patternTransform="rotate(-35)"><ellipse cx="1.2" cy=".9" rx=".9" ry=".55" fill="#bff4ff" fill-opacity=".22"/></pattern>
<clipPath id="${P}-asa-c"><path d="${FORE}"/><path d="${HIND}"/></clipPath>
<radialGradient id="${P}-petala" cx=".5" cy="1" r="1"><stop offset="0" stop-color="${WHITE_GOLD}"/><stop offset=".45" stop-color="${PEARL}"/><stop offset="1" stop-color="${AURORA}"/></radialGradient>
<radialGradient id="${P}-petala-fundo" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#e8b8c8"/><stop offset="1" stop-color="#8a6aa8"/></radialGradient>
<radialGradient id="${P}-halo" gradientUnits="userSpaceOnUse" cx="150" cy="292" r="80"><stop offset="0" stop-color="${PEARL}" stop-opacity=".85"/><stop offset=".4" stop-color="${AURORA}" stop-opacity=".3"/><stop offset="1" stop-color="${AURORA}" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-caule" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1a3a4a"/><stop offset="1" stop-color="#4a8a7a"/></linearGradient>`;

  // ---- fundo: o céu da aurora, folhas escuras ao longe e o bokeh
  let leaves = '';
  for (const [b, t, w] of [
    [[30, 420], [10, 300], 18],
    [[60, 420], [70, 320], 14],
    [[250, 420], [290, 310], 18],
    [[220, 420], [230, 340], 12],
  ] as const) {
    leaves += leaf(b, t, w, 0.3);
  }
  const fundo =
    group(`${P}-fundo-longe`, s.longe) +
    group(`${P}-fundo-meio`, `<path d="${leaves}" fill="#0c1430" opacity=".9"/>` + bokeh(P, 21, 26, 150, 250, 140, 150, [AQUA, AURORA, PEARL, LILAC]));

  // ---- a flor: pétalas de trás, de frente, o miolo aceso, o caule e as folhas
  const base: Pt = [150, 324];
  const backPetals = [leaf(base, [88, 258], 26, 0.2), leaf(base, [212, 258], 26, -0.2), leaf(base, [116, 238], 24, 0.1), leaf(base, [184, 238], 24, -0.1)].join('');
  const frontPetals = [leaf(base, [96, 284], 24, 0.3), leaf(base, [204, 284], 24, -0.3), leaf(base, [122, 266], 22, 0.15), leaf(base, [178, 266], 22, -0.15), leaf(base, [150, 262], 20)].join('');
  const flower =
    `<path d="M148 322Q144 360 150 430L158 430Q152 360 156 322Z" fill="url(#${P}-caule)"/>` +
    `<path d="${leaf([152, 380], [104, 352], 12, 0.4)}${leaf([154, 400], [204, 376], 12, -0.4)}" fill="#1e4a52"/>` +
    `<rect width="300" height="420" fill="url(#${P}-halo)" opacity=".25"/>` +
    `<path d="${backPetals}" fill="url(#${P}-petala-fundo)"/>` +
    `<path d="${frontPetals}" fill="url(#${P}-petala)"/>` +
    `<path d="${frontPetals}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".5"/>` +
    `<ellipse cx="150" cy="300" rx="12" ry="6" fill="${WHITE_GOLD}" filter="url(#${P}-b2)"/>`;
  // Gotas de orvalho.
  const dew = [
    [122, 282, 2.4],
    [176, 286, 2],
    [140, 262, 1.6],
    [190, 268, 1.4],
  ]
    .map(
      ([x, y, rr]) =>
        `<circle cx="${x}" cy="${y}" r="${rr}" fill="${AQUA}" fill-opacity=".35" stroke="#fff" stroke-opacity=".6" stroke-width=".4"/><circle cx="${x - rr * 0.35}" cy="${y - rr * 0.35}" r="${f(rr * 0.3)}" fill="#fff"/>`,
    )
    .join('');

  // ---- a borboleta, pousada no alto da flor: as asas de longe em escorço, o corpo, as de perto
  const at = 'translate(154 232)';
  const butterfly =
    `<g transform="${at} scale(-.5 .92) rotate(-6)">${wings(false)}</g>` +
    // O corpo: tórax peludo, abdome segmentado, cabeça, antenas com a ponta grossa, as patas na pétala.
    `<g transform="${at}">` +
    `<path d="M-2 4Q4 20 6 36Q4 40 2 36Q-2 20 -4 6Z" fill="#141018"/>` +
    `<path d="M-1 12h5M0 18h5M1 24h4M2 30h3" stroke="#4a4a6a" stroke-width=".5"/>` +
    `<ellipse cx="-1" cy="0" rx="4.6" ry="7" fill="#1a1422"/>` +
    `<circle cx="-2" cy="-8.6" r="3.2" fill="#141018"/><circle cx="-3.4" cy="-9.4" r="1" fill="#3a5aa0"/>` +
    `<path d="M-3 -11Q-12 -30 -20 -40M-1 -11Q2 -30 2 -42" fill="none" stroke="#141018" stroke-width=".8"/>` +
    `<ellipse cx="-20" cy="-40" rx="1.3" ry="2" fill="#141018"/><ellipse cx="2" cy="-42" rx="1.3" ry="2" fill="#141018"/>` +
    `<path d="M-2 6L-10 22M0 8L-4 26M2 8L6 24" fill="none" stroke="#141018" stroke-width=".7"/>` +
    `</g>` +
    `<g transform="${at} rotate(4)">${wings(true)}</g>`;
  const luz =
    `<g transform="${at} rotate(4)"><path d="${FORE}" fill="none" stroke="${AQUA}" stroke-opacity=".5" stroke-width=".8" filter="url(#${P}-b05)"/></g>` +
    `<ellipse cx="150" cy="300" rx="34" ry="14" fill="${PEARL}" fill-opacity=".08" filter="url(#${P}-b6)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, `<ellipse cx="150" cy="268" rx="40" ry="8" fill="#2a1a4a" fill-opacity=".25" filter="url(#${P}-b3)"/>`) +
    group(`${P}-criatura-corpo`, flower + butterfly) +
    group(`${P}-criatura-detalhe`, dew) +
    group(`${P}-criatura-luz`, luz);

  const primeiroPlano =
    `<g filter="url(#${P}-b6)"><circle cx="40" cy="380" r="22" fill="${AQUA}" fill-opacity=".18"/><circle cx="76" cy="404" r="14" fill="${AURORA}" fill-opacity=".2"/></g>` +
    `<path d="${leaf([-10, 430], [40, 350], 22, 0.3)}" fill="#080c22"/>`;
  const efeitos = `<g mask="url(#${P}-calmo)">${dust(2021, 60, 150, 260, 140, 150)}</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const borboleta: CardSpec = {
  deck: 'celestial',
  file: '02-borboleta',
  key: '02',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Uma borboleta morfo azul, em ¾, pousada no alto de uma flor que brilha, com orvalho nas pétalas e bokeh de aurora.',
  draw,
};
