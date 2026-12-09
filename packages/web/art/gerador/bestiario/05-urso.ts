/**
 * Bestiário 5, o Urso-pardo (faixa 2: recorte forte). Em pé no meio do rio, em ¾ para a esquerda, braços erguidos com as garras abertas,
 * rugindo de boca aberta (caninos, incisivos, língua). Três cicatrizes de garra no peito. Uma tocha na margem esquerda acende o urso
 * por baixo em laranja; o luar de cima, à direita, faz o recorte frio. Respingos em volta das pernas; floresta de pinheiros na névoa.
 * O canto do naipe do campo fica na água escura.
 */
import { between, blurs, f, fadeMask, group, motes, piecesFill, rimMaskPieces, rng, roughFilter, smooth, type CardSpec, type Pt } from '../lib.ts';

const P = 'b05';

/** O tronco em pé: a giba dos ombros alta, o peito largo, a barriga afinando até a água. */
const TRUNK: Pt[] = [
  [150, 176],
  [168, 172],
  [186, 190],
  [206, 208],
  [218, 236],
  [216, 270],
  [208, 300],
  [200, 330],
  [104, 330],
  [94, 300],
  [88, 266],
  [90, 232],
  [100, 206],
  [118, 188],
  [134, 180],
];
/** A cabeça, larga e projetada para a frente e para baixo dos ombros, erguida no rugido. */
const HEAD: Pt[] = [
  [126, 152],
  [142, 146],
  [158, 150],
  [168, 162],
  [168, 180],
  [160, 194],
  [146, 202],
  [128, 202],
  [114, 194],
  [110, 180],
  [114, 164],
];
/** O focinho longo para a esquerda (a maxila, com o nariz na ponta). */
const SNOUT: Pt[] = [
  [122, 166],
  [110, 168],
  [99, 172],
  [92, 178],
  [93, 185],
  [101, 188],
  [114, 188],
  [126, 186],
];
/** A mandíbula caída do rugido. */
const JAW: Pt[] = [
  [100, 194],
  [108, 204],
  [122, 210],
  [134, 206],
  [132, 196],
  [118, 196],
];
const EAR_L = 'M116 160Q104 152 108 142Q116 136 126 148Z';
const EAR_R = 'M152 148Q154 136 164 134Q174 138 168 152Z';
/** O braço de perto: ombro, cotovelo para fora, antebraço erguido e a pata larga. */
const ARM_L = smooth(
  [
    [116, 194],
    [94, 186],
    [68, 194],
    [50, 194],
    [40, 180],
    [38, 162],
    [44, 148],
    [58, 143],
    [72, 148],
    [73, 166],
    [72, 182],
    [88, 196],
    [108, 220],
  ],
  true,
  0.9,
);
/** O braço de longe, um pouco menor. */
const ARM_R = smooth(
  [
    [198, 214],
    [220, 204],
    [238, 194],
    [250, 178],
    [254, 160],
    [254, 148],
    [248, 136],
    [236, 134],
    [226, 140],
    [224, 156],
    [218, 168],
    [210, 180],
    [198, 196],
  ],
  true,
  0.9,
);
const LEG_L = 'M100 300Q94 318 98 334L140 334Q140 318 136 306Z';
const LEG_R = 'M164 306Q160 318 162 334L204 334Q206 318 200 300Z';
/** As garras curvas: cinco por pata, saindo do alto da pata. */
function claws(base: readonly Pt[], dir: number): string {
  return base.map(([x, y]) => `M${f(x - 1.3)} ${f(y + 1)}Q${f(x - 0.6 + dir * 1.5)} ${f(y - 6)} ${f(x + dir * 4)} ${f(y - 8)}Q${f(x + dir * 1.6)} ${f(y - 3)} ${f(x + 1.3)} ${f(y + 1)}Z`).join('');
}
/** As almofadas das patas: a da palma e as cinco dos dedos. */
const PADS = [
  [56, 164, 9, 7],
  [42, 154, 2.6, 3],
  [48, 150, 2.8, 3.2],
  [55, 148, 2.8, 3.2],
  [62, 149, 2.8, 3.2],
  [69, 153, 2.6, 3],
  [240, 156, 8, 6.4],
  [230, 141, 2.4, 2.8],
  [237, 139, 2.6, 3],
  [244, 139, 2.6, 3],
  [250, 143, 2.4, 2.8],
  [253, 149, 2.2, 2.6],
]
  .map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`)
  .join('');
const CLAWS =
  claws(
    [
      [41, 152],
      [47, 146],
      [54, 143],
      [61, 144],
      [68, 148],
    ],
    -1,
  ) +
  claws(
    [
      [229, 137],
      [236, 134],
      [243, 134],
      [249, 138],
      [253, 145],
    ],
    1,
  );

/** Pelo: traços curtos com direção. */
function fur(seed: number, n: number, box: readonly [number, number, number, number], angle: (x: number, y: number) => number, len: number): string {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = between(r, box[0], box[1]);
    const y = between(r, box[2], box[3]);
    const a = angle(x, y) + between(r, -0.3, 0.3);
    const l = len * between(r, 0.6, 1.3);
    d += `M${f(x)} ${f(y)}q${f(Math.cos(a) * l * 0.5 + 0.6)} ${f(Math.sin(a) * l * 0.5)} ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}`;
  }
  return d;
}

function draw() {
  const r = rng(5050);
  const trunk = smooth(TRUNK, true, 0.9);
  const head = smooth(HEAD, true);
  const snout = smooth(SNOUT, true);
  const jaw = smooth(JAW, true);
  const pieces = [LEG_L, LEG_R, ARM_R, trunk, ARM_L, EAR_L, EAR_R, head, jaw, snout];
  const furBody = fur(51, 380, [88, 218, 176, 330], (x) => Math.PI / 2 + (x - 150) * 0.006, 7);
  const furHead = fur(52, 110, [108, 170, 144, 204], (x, y) => Math.atan2(y - 176, x - 140), 4.5);
  const furArms = fur(53, 160, [44, 256, 132, 224], (x) => (x < 150 ? Math.PI * 0.9 : Math.PI * 0.1), 6);

  const defs = `
${blurs(P)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070908"/><stop offset=".5" stop-color="#121a16"/><stop offset=".72" stop-color="#1a231e"/><stop offset="1" stop-color="#060807"/></linearGradient>
<radialGradient id="${P}-luar" gradientUnits="userSpaceOnUse" cx="250" cy="150" r="190"><stop offset="0" stop-color="#c9d4dc" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-tocha-luz" gradientUnits="userSpaceOnUse" cx="44" cy="330" r="190"><stop offset="0" stop-color="#ffb04a" stop-opacity=".55"/><stop offset=".35" stop-color="#e06a1a" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-pelo" gradientUnits="userSpaceOnUse" x1="200" y1="140" x2="110" y2="330"><stop offset="0" stop-color="#7a5434"/><stop offset=".4" stop-color="#5a3a22"/><stop offset="1" stop-color="#2a1a10"/></linearGradient>
<radialGradient id="${P}-baixo" gradientUnits="userSpaceOnUse" cx="70" cy="330" r="170"><stop offset="0" stop-color="#ff9a3a" stop-opacity=".55"/><stop offset=".55" stop-color="#c0581a" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-agua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3a38"/><stop offset=".4" stop-color="#14201e"/><stop offset="1" stop-color="#060a09"/></linearGradient>
<radialGradient id="${P}-boca" gradientUnits="userSpaceOnUse" cx="128" cy="188" r="12"><stop offset="0" stop-color="#3a0808"/><stop offset="1" stop-color="#120202"/></radialGradient>
<radialGradient id="${P}-chama" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#fff4c0"/><stop offset=".35" stop-color="#ffc040"/><stop offset=".75" stop-color="#ff6a10"/><stop offset="1" stop-color="#a02a04" stop-opacity="0"/></radialGradient>
${roughFilter(`${P}-aspero`, 0.55, 3.6, 7)}
${rimMaskPieces(`${P}-recorte`, pieces, -1.8, 1.4)}
${rimMaskPieces(`${P}-recorte-fino`, pieces, -0.9, 0.6)}
${rimMaskPieces(`${P}-baixo-m`, pieces, 1.6, -2.4)}
${fadeMask(`${P}-nevoa-m`, 0, 220, 300, 130, 0.35, 0.05)}
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .05" numOctaves="4" seed="15"/><feColorMatrix type="matrix" values="0 0 0 0 .6  0 0 0 0 .68  0 0 0 0 .66  0 0 0 2.2 -1.2"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-ondas" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".02 .25" numOctaves="3" seed="5"/><feColorMatrix type="matrix" values="0 0 0 0 .7  0 0 0 0 .8  0 0 0 0 .8  0 0 0 3 -1.8"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<clipPath id="${P}-corpo"><path d="${trunk}"/></clipPath>
<clipPath id="${P}-cabeca"><path d="${head}"/></clipPath>
<clipPath id="${P}-bracos"><path d="${ARM_L}"/><path d="${ARM_R}"/></clipPath>
<clipPath id="${P}-agua-c"><rect x="0" y="318" width="300" height="102"/></clipPath>
<radialGradient id="${P}-sem-canto" gradientUnits="userSpaceOnUse" cx="264" cy="392" r="104"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
<mask id="${P}-fora-do-naipe" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-canto)"/></mask>`;

  // ---- fundo: floresta de pinheiros na névoa, o luar do alto à direita, a margem
  let pines = '';
  for (const [y0, n, h0, h1, seed] of [
    [262, 22, 60, 110, 1],
    [300, 26, 40, 80, 2],
  ] as const) {
    const rr = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = between(rr, -10, 310);
      const h = between(rr, h0, h1);
      const y = y0 + between(rr, 0, 30);
      let d = `M${f(x)} ${f(y - h)}`;
      for (let k = 1; k <= 5; k++) {
        const yy = y - h + (h * k) / 5;
        const w = (h * 0.32 * k) / 5;
        d += `L${f(x + w)} ${f(yy)}L${f(x + w * 0.45)} ${f(yy)}`;
      }
      for (let k = 5; k >= 1; k--) {
        const yy = y - h + (h * k) / 5;
        const w = (h * 0.32 * k) / 5;
        d += `L${f(x - w * 0.45)} ${f(yy)}L${f(x - w)} ${f(yy)}`;
      }
      pines += d + 'Z';
    }
    pines += '|';
  }
  const [far, near] = pines.split('|');
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-luar)"/>` +
    `<path d="${far}" fill="#1c2722" opacity=".8"/>` +
    `<rect x="0" y="220" width="300" height="130" fill="#fff" filter="url(#${P}-nevoa)" mask="url(#${P}-nevoa-m)" opacity=".45"/>` +
    `<path d="${near}" fill="#0c120f"/>`;
  const fundoMeio =
    `<rect x="0" y="318" width="300" height="102" fill="url(#${P}-agua)"/>` +
    `<g clip-path="url(#${P}-agua-c)"><rect x="0" y="318" width="300" height="102" fill="#fff" filter="url(#${P}-ondas)" opacity=".35"/>` +
    // O reflexo da tocha e do urso na água.
    `<ellipse cx="60" cy="352" rx="44" ry="8" fill="#ff9a3a" fill-opacity=".35" filter="url(#${P}-b3)"/>` +
    `<path d="${trunk}" fill="#1a120c" opacity=".5" transform="translate(0 652) scale(1 -1)" filter="url(#${P}-b3)"/></g>` +
    `<path d="M-10 334Q30 320 70 326Q86 330 90 340L80 348Q50 340 -10 350Z" fill="#14100c"/>` +
    `<path d="M220 340Q260 330 310 336L310 360Q270 352 230 356Z" fill="#0a0d0b"/>`;
  // A tocha fincada na margem.
  const torch =
    `<path d="M40 346L46 316L50 316L46 348Z" fill="#2a1a0c"/>` +
    `<path d="M42 322Q48 316 54 322L52 326L44 326Z" fill="#4a3018"/>` +
    `<circle cx="48" cy="306" r="26" fill="#ff8a2a" fill-opacity=".3" filter="url(#${P}-b12)"/>` +
    `<path d="M48 284Q58 298 54 310Q52 320 48 322Q42 320 40 310Q38 298 48 284Z" fill="url(#${P}-chama)"/>` +
    `<path d="M48 296Q52 304 50 312Q48 318 46 312Q44 304 48 296Z" fill="#fff8d8" fill-opacity=".85"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio + `<rect width="300" height="420" fill="url(#${P}-tocha-luz)"/>`);

  // ---- o urso
  const sombra = `<ellipse cx="150" cy="334" rx="70" ry="8" fill="#000" fill-opacity=".45" filter="url(#${P}-b3)"/>`;
  const corpo =
    `<path d="${LEG_L}${LEG_R}" fill="#2a1a10" filter="url(#${P}-aspero)"/>` +
    `<path d="${ARM_R}" fill="#3a2616" filter="url(#${P}-aspero)"/>` +
    `<path d="${trunk}" fill="url(#${P}-pelo)" filter="url(#${P}-aspero)"/>`  +
    `<g clip-path="url(#${P}-corpo)">` +
    // A barriga mais clara, a sombra do flanco, o pelo e as cicatrizes.
    `<ellipse cx="146" cy="264" rx="34" ry="46" fill="#8a6440" fill-opacity=".35" filter="url(#${P}-b6)"/>` +
    `<ellipse cx="200" cy="270" rx="18" ry="56" fill="#140c06" fill-opacity=".6" filter="url(#${P}-b6)"/>` +
    `<path d="${furBody}" fill="none" stroke="#b08458" stroke-opacity=".28" stroke-width=".5"/>` +
    `<path d="${furBody}" fill="none" stroke="#140c06" stroke-opacity=".35" stroke-width=".45" transform="translate(.8 .6)"/>` +
    `</g>` +
    `<path d="${ARM_L}" fill="url(#${P}-pelo)" filter="url(#${P}-aspero)"/>` +
    `<g clip-path="url(#${P}-bracos)"><path d="${furArms}" fill="none" stroke="#b08458" stroke-opacity=".25" stroke-width=".5"/><path d="M60 196Q72 188 90 200" fill="none" stroke="#140c06" stroke-opacity=".6" stroke-width="2.4" filter="url(#${P}-b2)"/></g>` +
    `<path d="${CLAWS}" fill="#e2d6be" stroke="#1a100a" stroke-width=".4"/>` +
    `<g fill="#1e1410">${PADS}</g>` +
    `<path d="${EAR_L}${EAR_R}" fill="#4a2e1a" filter="url(#${P}-aspero)"/>` +
    `<path d="M112 150Q110 144 116 142Q121 144 121 149Z M157 146Q159 140 165 140Q168 145 165 149Z" fill="#2a1a10"/>` +
    `<path d="${head}" fill="url(#${P}-pelo)" filter="url(#${P}-aspero)"/>` +
    `<g clip-path="url(#${P}-cabeca)"><path d="${furHead}" fill="none" stroke="#b08458" stroke-opacity=".25" stroke-width=".45"/></g>` +
    `<path d="${jaw}" fill="#6a4a2e" filter="url(#${P}-aspero)"/>` +
    `<path d="${snout}" fill="#8a6440" filter="url(#${P}-aspero)"/>`;
  const detalhe =
    // A boca aberta do rugido, entre a maxila e a mandíbula.
    `<path d="M100 188Q114 190 128 187L132 197Q118 196 104 194Z" fill="url(#${P}-boca)"/>` +
    `<path d="M106 196Q116 194 128 197Q120 202 110 200Z" fill="#a03a3a"/>` +
    // Os dentes: caninos longos em cima e embaixo, incisivos entre eles.
    `<path d="M103 187.6L104.8 194L106.6 188.2ZM121.6 187.6L123.2 193.4L125 187.4Z" fill="#f2ead8"/>` +
    `<path d="M108 188.2l1.2 2.2 1.2-2.2zM111.4 188.4l1.2 2.2 1.2-2.2zM114.8 188.4l1.2 2.2 1.2-2.2zM118.2 188.2l1.2 2.2 1.2-2.2z" fill="#e8dcc4"/>` +
    `<path d="M106 197.6L107.6 192.8L109.2 198ZM124 198L125.6 193.4L127.2 198.4Z" fill="#f2ead8"/>` +
    `<path d="M90 177Q93 172 99 174Q100 179 95 181Q90 181 90 177Z" fill="#120a06"/>` +
    `<ellipse cx="94" cy="176" rx="1.5" ry=".8" fill="#fff" fill-opacity=".45"/>` +
    `<path d="M100 176Q110 172 120 171" fill="none" stroke="#2a1a10" stroke-width=".8"/>` +
    // Os olhos pequenos e fundos sob a testa franzida, a cicatriz no focinho.
    `<ellipse cx="128" cy="166" rx="2.6" ry="1.6" fill="#0a0502"/><ellipse cx="146" cy="162" rx="2.2" ry="1.4" fill="#0a0502"/>` +
    `<circle cx="127.4" cy="165.6" r=".6" fill="#ffb04a"/><circle cx="145.4" cy="161.6" r=".5" fill="#ffb04a"/>` +
    `<path d="M122 162Q128 159 134 162M141 158Q147 155 152 158" fill="none" stroke="#1a100a" stroke-opacity=".6" stroke-width=".8"/>` +
    `<path d="M108 170L116 180" fill="none" stroke="#c08a7a" stroke-opacity=".7" stroke-width=".9"/>` +
    // Três cicatrizes de garra no peito.
    `<path d="M176 220Q186 236 190 254M170 224Q178 240 180 260M164 228Q170 242 170 260" fill="none" stroke="#c08a7a" stroke-opacity=".6" stroke-width="1.2" stroke-linecap="round"/>` +
    `<path d="M176 220Q186 236 190 254M170 224Q178 240 180 260M164 228Q170 242 170 260" fill="none" stroke="#2a1008" stroke-opacity=".5" stroke-width=".5" transform="translate(.6 .4)"/>`;
  const luz =
    `<g mask="url(#${P}-fora-do-naipe)">` +
    `<g mask="url(#${P}-baixo-m)" filter="url(#${P}-b1)" opacity=".6">${piecesFill(pieces, '#ffb04a')}</g>` +
    `<g mask="url(#${P}-recorte)" filter="url(#${P}-b1)" opacity=".32">${piecesFill(pieces, '#dfe8ee')}</g>` +
    `<g mask="url(#${P}-recorte-fino)" opacity=".38">${piecesFill(pieces, '#ffffff')}</g>` +
    `</g>` +
    `<g clip-path="url(#${P}-corpo)"><rect x="80" y="200" width="140" height="140" fill="url(#${P}-baixo)"/></g>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: a água na frente das pernas, os respingos
  let splash = '';
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    const x = 150 + side * between(r, 10, 70);
    const y = 316 - between(r, 0, 30);
    splash += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.5, 1.8))}"/>`;
  }
  const primeiroPlano =
    `<rect x="0" y="318" width="300" height="102" fill="url(#${P}-agua)" opacity=".85"/>` +
    `<path d="M80 320Q94 310 108 318Q122 308 138 318Q152 310 166 318Q180 308 196 316Q210 310 224 320Q196 328 152 326Q106 328 80 320Z" fill="#c8d8d8" fill-opacity=".5" filter="url(#${P}-b1)"/>` +
    `<path d="M92 318Q86 302 96 294M212 316Q220 300 208 292M118 316Q116 304 124 298M188 316Q190 304 182 298" fill="none" stroke="#dfe8ee" stroke-opacity=".55" stroke-width="1" stroke-linecap="round"/>` +
    `<g fill="#dfe8ee" fill-opacity=".7">${splash}</g>` +
    `<rect x="0" y="352" width="300" height="68" fill="#060a09" fill-opacity=".4"/>` +
    `<path d="M-10 336Q30 322 70 328Q84 332 86 342L74 352Q46 344 -10 354Z" fill="#14100c"/>` +
    torch +
    `<path d="M20 392Q30 376 52 378Q70 382 72 396Q60 404 38 402Q22 400 20 392Z" fill="#141a18"/>` +
    `<path d="M24 386Q36 378 52 380" fill="none" stroke="#ff9a3a" stroke-opacity=".4" stroke-width="1"/>` +
    `<path d="M96 372Q104 366 116 368Q124 372 122 378Q110 382 100 380Q94 378 96 372Z" fill="#101614"/>` +
    `<path d="M60 364L104 362M120 388L170 386M150 368L200 366M90 404L140 402" stroke="#c9d4dc" stroke-opacity=".22" stroke-width=".7" stroke-linecap="round"/>` +
    `<path d="M310 430V376Q290 382 274 400Q266 414 264 430Z" fill="#020303" filter="url(#${P}-b3)"/>`;

  const efeitos = `<g fill="#ffc070">${motes(5051, 30, 70, 300, 60, 60, 0.3, 0.9)}</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const urso: CardSpec = {
  deck: 'bestiario',
  file: '05-urso',
  key: '05',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'Um urso-pardo em pé no rio, de braços erguidos e garras abertas, rugindo; uma tocha na margem o acende por baixo e o luar faz o recorte.',
  draw,
};
