/**
 * Celestial 4, o Cervo Branco (faixa 2: recorte perolado). Corpo inteiro, saindo da clareira enevoada na aurora, de corpo para a direita e
 * olhando para trás por cima do ombro. A galhada é de luz, com folhas e estrelas nas pontas; em ¾, a haste de longe sobe e a de perto
 * abre para o lado (fora da zona do valor). Árvores escuras emolduram a clareira; o canto do naipe do campo fica no capim escuro.
 */
import { between, blurs, f, fadeMask, group, leaf, motes, rimMaskPieces, rng, star8, tube, type CardSpec, type Pt } from '../lib.ts';
import { AQUA, AURORA, LILAC, PEARL, sky, WHITE_GOLD } from './ceu.ts';

const P = 'c04';

// O cervo, desenhado com o peito em x ≈ 214 e depois deslocado (−34, −4) para o corpo ficar no centro e à esquerda.
const BODY: Pt[] = [
  [96, 252],
  [112, 238],
  [150, 240],
  [192, 232],
  [212, 250],
  [214, 268],
  [196, 288],
  [150, 292],
  [114, 288],
  [96, 274],
];
const NECK: Pt[] = [
  [206, 262],
  [202, 230],
  [192, 204],
  [180, 186],
];
const HEAD = 'M188 170C194 176 192 186 184 192C176 198 164 200 156 199C152 198 151 194 156 191C164 186 170 178 176 172C180 168 185 167 188 170Z';
const EAR_NEAR = 'M184 176Q196 164 206 168Q198 178 186 182Z';
const EAR_FAR = 'M178 172Q182 158 194 156Q190 168 182 176Z';
const LEGS: { pts: Pt[]; far: boolean }[] = [
  { pts: [[188, 282], [184, 316], [176, 342], [170, 362]], far: true },
  { pts: [[126, 284], [136, 312], [128, 342], [136, 366]], far: true },
  { pts: [[202, 282], [204, 318], [200, 346], [202, 370]], far: false },
  { pts: [[110, 280], [120, 314], [106, 342], [112, 370]], far: false },
];

/** Um casco na ponta da perna. */
function hoof([x, y]: Pt): string {
  return `M${f(x - 3.2)} ${f(y - 2)}L${f(x + 3.2)} ${f(y - 2)}L${f(x + 3.8)} ${f(y + 3)}L${f(x - 3.6)} ${f(y + 3)}Z`;
}

function draw() {
  const r = rng(404);
  const s = sky(P, {
    cx: 150,
    cy: 300,
    r: 250,
    seed: 4,
    tones: [PEARL, WHITE_GOLD, AURORA, LILAC],
    ribbons: [
      { d: 'M-20 170Q80 120 160 150Q240 180 320 120', color: AQUA, width: 20 },
      { d: 'M-20 220Q90 170 180 200Q250 220 320 180', color: AURORA, width: 12 },
    ],
  });
  const legs = LEGS.map((l) => tube(l.pts, 5.6, 2.4));
  const body = (() => {
    // Contorno suave do tronco.
    const pts = BODY;
    let d = `M${f((pts[0][0] + pts[pts.length - 1][0]) / 2)} ${f((pts[0][1] + pts[pts.length - 1][1]) / 2)}`;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      d += `Q${a[0]} ${a[1]} ${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`;
    }
    return d + 'Z';
  })();
  const neck = tube(NECK, 17, 7.5);
  const pieces = [...legs, body, neck, HEAD, EAR_NEAR, EAR_FAR];
  const shift = 'translate(-34 -4)';

  const defs = `
${blurs(P)}
${s.defs}
<linearGradient id="${P}-pelo" gradientUnits="userSpaceOnUse" x1="0" y1="170" x2="0" y2="300"><stop offset="0" stop-color="#fbf6f2"/><stop offset=".55" stop-color="#e6dcec"/><stop offset="1" stop-color="#9a8ab8"/></linearGradient>
<linearGradient id="${P}-perna" gradientUnits="userSpaceOnUse" x1="0" y1="280" x2="0" y2="372"><stop offset="0" stop-color="#d8cce4"/><stop offset="1" stop-color="#6a5a8a"/></linearGradient>
<linearGradient id="${P}-perna-longe" gradientUnits="userSpaceOnUse" x1="0" y1="280" x2="0" y2="372"><stop offset="0" stop-color="#a89ac0"/><stop offset="1" stop-color="#4a3e6a"/></linearGradient>
<radialGradient id="${P}-chao-luz" gradientUnits="userSpaceOnUse" cx="140" cy="372" r="120"><stop offset="0" stop-color="${PEARL}" stop-opacity=".14"/><stop offset="1" stop-color="${PEARL}" stop-opacity="0"/></radialGradient>
${rimMaskPieces(`${P}-recorte`, pieces, 1.6, 1.4)}
${rimMaskPieces(`${P}-recorte-fino`, pieces, -1, 1)}
${fadeMask(`${P}-nevoa-m`, 0, 300, 300, 100, 0.35, 0.05)}
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .05" numOctaves="4" seed="44"/><feColorMatrix type="matrix" values="0 0 0 0 .95  0 0 0 0 .9  0 0 0 0 1  0 0 0 2 -1"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;

  // ---- fundo: o céu da aurora, as árvores que emolduram a clareira, o chão
  let trees = '';
  const rt = rng(41);
  for (const [x0, x1, n] of [
    [-10, 70, 7],
    [226, 310, 7],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const x = between(rt, x0, x1);
      const w = between(rt, 4, 10);
      trees += `<path d="M${f(x - w)} 380L${f(x - w * 0.4)} 40L${f(x + w * 0.4)} 40L${f(x + w)} 380Z"/>`;
      for (let k = 0; k < 3; k++) {
        const y = between(rt, 120, 300);
        const sd = x < 150 ? 1 : -1;
        trees += `<path d="${leaf([x, y], [x + sd * between(rt, 20, 46), y - between(rt, 10, 40)], between(rt, 8, 16), 0.2)}"/>`;
      }
    }
  }
  const fundoLonge = s.longe;
  const fundoMeio =
    `<g fill="#0e1234" opacity=".92">${trees}</g>` +
    `<path d="M-10 372Q80 360 150 366Q230 372 310 362L310 430L-10 430Z" fill="#1a1a44"/>` +
    `<rect width="300" height="420" fill="url(#${P}-chao-luz)"/>` +
    `<rect x="0" y="300" width="300" height="100" fill="#fff" filter="url(#${P}-nevoa)" mask="url(#${P}-nevoa-m)" opacity=".5"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o cervo
  const farLegs = LEGS.map((l, i) => (l.far ? `<path d="${legs[i]}" fill="url(#${P}-perna-longe)"/><path d="${hoof(l.pts[l.pts.length - 1])}" fill="#2a2440"/>` : '')).join('');
  const nearLegs = LEGS.map((l, i) => (!l.far ? `<path d="${legs[i]}" fill="url(#${P}-perna)"/><path d="${hoof(l.pts[l.pts.length - 1])}" fill="#2a2440"/>` : '')).join('');
  const corpo =
    `<g transform="${shift}">` +
    farLegs +
    `<path d="${EAR_FAR}" fill="#d8cce4"/>` +
    `<path d="${body}" fill="url(#${P}-pelo)"/>` +
    // A barriga e a coxa sombreadas, o branco da cauda.
    `<ellipse cx="150" cy="284" rx="46" ry="8" fill="#8a7aa8" fill-opacity=".45" filter="url(#${P}-b3)"/>` +
    `<ellipse cx="118" cy="262" rx="18" ry="22" fill="#fff" fill-opacity=".07" filter="url(#${P}-b3)"/>` +
    `<path d="M98 250Q88 246 90 258Q94 262 100 258Z" fill="#fff"/>` +
    `<path d="${neck}" fill="url(#${P}-pelo)"/>` +
    nearLegs +
    `<path d="${HEAD}" fill="#fbf6f2"/>` +
    `<path d="${EAR_NEAR}" fill="#f0e8f0"/>` +
    `<path d="M188 174Q196 170 202 170" fill="none" stroke="${AURORA}" stroke-width="1.4" stroke-opacity=".6"/>` +
    `</g>`;
  const detalhe =
    `<g transform="${shift}">` +
    // O olho escuro e grande, o focinho, a pinta clara em volta do olho.
    `<ellipse cx="172" cy="182" rx="3.4" ry="2.4" fill="#fff" fill-opacity=".7"/>` +
    `<ellipse cx="172" cy="182" rx="2.4" ry="1.8" fill="#14102a"/><circle cx="171.2" cy="181.4" r=".6" fill="#fff"/>` +
    `<path d="M152 194Q154 190 158 192Q158 196 154 197Z" fill="#2a2440"/>` +
    `<path d="M156 198Q162 200 168 198" fill="none" stroke="#9a8ab8" stroke-width=".6"/>` +
    `<path d="M196 238Q204 254 206 268M120 244Q140 250 160 246" fill="none" stroke="#c8bcd8" stroke-width=".6" stroke-opacity=".7"/>` +
    `</g>`;
  // A galhada de luz (em coordenadas da carta): a haste de perto abre à esquerda, baixa; a de longe sobe.
  const beams = [
    'M146 168Q132 154 120 146Q110 140 102 134',
    'M132 156Q130 144 132 134',
    'M120 147Q116 138 118 132',
    'M152 166Q158 146 166 124Q172 108 178 96',
    'M160 142Q172 132 182 130',
    'M168 116Q158 104 152 100',
    'M174 104Q186 98 192 92',
  ];
  const tips: Pt[] = [
    [102, 134],
    [132, 134],
    [118, 132],
    [178, 96],
    [182, 130],
    [152, 100],
    [192, 92],
  ];
  let leaves = '';
  for (const [x, y] of tips.slice(0, 5)) leaves += leaf([x, y], [x + between(r, -8, 8), y - between(r, 6, 10)], 3, 0.3);
  const antlers =
    `<g fill="none" stroke-linecap="round">` +
    `<path d="${beams.join('')}" stroke="${WHITE_GOLD}" stroke-width="4" stroke-opacity=".12" filter="url(#${P}-b3)"/>` +
    `<path d="${beams.join('')}" stroke="${PEARL}" stroke-width="2"/>` +
    `<path d="${beams.join('')}" stroke="#fff" stroke-width=".7"/>` +
    `</g>` +
    `<path d="${leaves}" fill="${AQUA}" fill-opacity=".85"/>` +
    `<g fill="#fff">${tips.map(([x, y], i) => (i % 2 ? '' : `<path d="${star8(x, y - 1, 3.6, 1)}"/>`)).join('')}</g>`;
  const luz =
    `<g transform="${shift}">` +
    `<g mask="url(#${P}-recorte)" filter="url(#${P}-b1)" opacity=".75">${pieces.map((d) => `<path d="${d}" fill="${AURORA}"/>`).join('')}</g>` +
    `<g mask="url(#${P}-recorte-fino)" opacity=".4">${pieces.map((d) => `<path d="${d}" fill="${AQUA}"/>`).join('')}</g>` +
    `</g>` +
    antlers;
  const sombra = `<ellipse cx="124" cy="368" rx="64" ry="6" fill="#0b0e26" fill-opacity=".5" filter="url(#${P}-b3)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: capim escuro, flores pequenas acesas
  let grass = '';
  for (let i = 0; i < 70; i++) {
    const x = between(r, -6, 306);
    const h = x > 170 ? between(r, 30, 70) : between(r, 8, 26);
    const b = between(r, -6, 6);
    grass += `M${f(x - 1)} 424Q${f(x + b * 0.5)} ${f(424 - h * 0.6)} ${f(x + b)} ${f(424 - h)}Q${f(x + b * 0.5 + 1)} ${f(424 - h * 0.6)} ${f(x + 1)} 424Z`;
  }
  const primeiroPlano =
    `<path d="M-10 396Q80 384 160 392Q230 398 310 386L310 430L-10 430Z" fill="#0c0e2a"/>` +
    `<path d="${grass}" fill="#080a20"/>` +
    `<g fill="${AQUA}">${motes(4041, 14, 90, 392, 80, 10, 0.6, 1.4)}</g>`;
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="${PEARL}" fill-opacity=".3">${motes(4042, 40, 150, 240, 140, 160, 0.3, 1.1)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const cervo: CardSpec = {
  deck: 'celestial',
  file: '04-cervo-branco',
  key: '04',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'Um cervo branco sai da clareira enevoada na aurora e olha para trás por cima do ombro; a galhada é de luz, com folhas e estrelas.',
  draw,
};
