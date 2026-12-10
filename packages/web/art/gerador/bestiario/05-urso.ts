/**
 * Bestiário 5, o Urso-pardo, o berserk (faixa 2: recorte forte). De frente, erguido no meio do rio, os dois braços abertos para o alto com as
 * palmas e as garras à mostra, rugindo (caninos, língua, o focinho franzido). Os olhos em brasa sob a testa pesada; o pelo eriçado nos ombros
 * e nas bochechas; três cicatrizes de garra no peito. Uma tocha na margem esquerda acende o urso por baixo em laranja; o luar do alto à
 * direita faz o recorte frio; um bafo de fúria vermelho atrás dele. Respingos em volta da cintura; pinheiros na névoa.
 * O canto do naipe do campo fica na água escura.
 */
import { between, blurs, f, fadeMask, group, leaf, motes, piecesFill, rng, roughFilter, smooth, tube, type CardSpec, type Pt } from '../lib.ts';

const P = 'b05';

/** Espelha a metade direita (do alto do meio até embaixo do meio) e fecha a forma inteira. */
const mirror = (half: readonly Pt[]): Pt[] => [...half, ...half.slice(1, -1).reverse().map(([x, y]): Pt => [300 - x, y])];

/** O tronco de frente: a giba dos ombros alta e larga, o peito, a cintura afinando até a água. */
const TRUNK = mirror([
  [150, 196],
  [178, 192],
  [204, 202],
  [220, 220],
  [224, 246],
  [216, 276],
  [206, 306],
  [198, 340],
  [150, 342],
]);
/** A cabeça de frente: o crânio largo, as bochechas fofas, o queixo. */
const HEAD = mirror([
  [150, 134],
  [168, 136],
  [182, 146],
  [188, 162],
  [190, 180],
  [194, 194],
  [184, 206],
  [168, 216],
  [150, 220],
]);
/** O focinho, mais claro, do meio da testa ao queixo. */
const SNOUT = mirror([
  [150, 160],
  [160, 163],
  [168, 174],
  [171, 190],
  [168, 206],
  [160, 216],
  [150, 219],
]);
const MOUTH = 'M136 190Q150 185 164 190Q169 203 161 213Q150 220 139 213Q131 203 136 190Z';
const TONGUE = 'M140 206Q150 199 160 206Q157 215 150 215Q143 215 140 206Z';
const NOSE = 'M139 171Q150 164 161 171Q162 179 150 184Q138 179 139 171Z';
/** Os braços: ombro, cotovelo para fora, antebraço erguido. */
const ARM_L_PTS: Pt[] = [
  [108, 220],
  [82, 208],
  [66, 188],
  [58, 164],
];
const ARM_R_PTS: Pt[] = [
  [192, 220],
  [218, 208],
  [234, 188],
  [242, 164],
];
/** A cabeça cresce 22% em volta do queixo e desce um pouco sobre os ombros. */
const HT = 'translate(150 192) scale(1.22) translate(-150 -186)';
const PAW_L: Pt = [56, 150];
const PAW_R: Pt = [244, 150];

/** A pata aberta de frente: a palma, a almofada, os cinco dedos em arco e as garras curvas para fora. */
function paw([cx, cy]: Pt, side: number): { shape: string; pads: string; claws: string } {
  let shape = `M${f(cx - 15)} ${f(cy + 4)}a15 16 0 1 1 30 0a15 15 0 1 1 -30 0Z`;
  let pads = `<ellipse cx="${f(cx)}" cy="${f(cy + 5)}" rx="9" ry="6.6"/>`;
  let claws = '';
  for (let i = 0; i < 5; i++) {
    const a = ((-158 + i * 34) * Math.PI) / 180;
    const tx = cx + Math.cos(a) * 12;
    const ty = cy + Math.sin(a) * 12;
    shape += `M${f(tx - 5)} ${f(ty)}a5 5.4 0 1 1 10 0a5 5.4 0 1 1 -10 0Z`;
    pads += `<ellipse cx="${f(tx)}" cy="${f(ty + 0.6)}" rx="2.7" ry="3.1"/>`;
    const ox = Math.cos(a);
    const oy = Math.sin(a);
    const bx = cx + ox * 16;
    const by = cy + oy * 16;
    const tipx = bx + ox * 9 + side * 2.4;
    const tipy = by + oy * 9 - 1.5;
    claws += `M${f(bx - oy * 1.8)} ${f(by + ox * 1.8)}Q${f(bx + ox * 6 - oy * 1.2)} ${f(by + oy * 6 + ox * 1.2)} ${f(tipx)} ${f(tipy)}Q${f(bx + ox * 4 + oy * 0.6)} ${f(by + oy * 4 - ox * 0.6)} ${f(bx + oy * 1.8)} ${f(by - ox * 1.8)}Z`;
  }
  void side;
  return { shape, pads, claws };
}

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
  const armL = tube(ARM_L_PTS, 17, 11);
  const armR = tube(ARM_R_PTS, 17, 11);
  const pl = paw(PAW_L, -1);
  const pr = paw(PAW_R, 1);
  const ears = 'M112 146a13 13 0 1 1 26 -6a13 13 0 1 1 -26 6ZM162 140a13 13 0 1 1 26 6a13 13 0 1 1 -26 -6Z';
  // O pelo eriçado: tufos nos ombros (no corpo) e nas bochechas (no espaço da cabeça).
  let tufts = '';
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const side = i % 2 ? 1 : -1;
    const x = 150 + side * (36 + t * 26);
    const y = 198 + t * 6;
    tufts += leaf([x, y + 4], [x + side * (4 + t * 6), y - between(r, 7, 11) * (1 - t * 0.4)], 4, side * 0.3);
  }
  let cheeks = '';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const y = 176 + i * 7;
      cheeks += leaf([150 + side * 36, y], [150 + side * (46 + between(r, 1, 5)), y + 5 + i * 0.8], 3.6, side * 0.3);
    }
  }
  const headPieces = [ears, head, cheeks];
  const bodyPieces = [trunk, armL, armR, pl.shape, pr.shape, tufts];
  const piecesAll = (fill: string): string => piecesFill(bodyPieces, fill) + `<g transform="${HT}">${piecesFill(headPieces, fill)}</g>`;
  const rim = (id: string, dx: number, dy: number): string =>
    `<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="460">${piecesAll('#fff')}<g transform="translate(${dx} ${dy})">${piecesAll('#000')}</g></mask>`;
  const furBody = fur(51, 420, [80, 222, 186, 336], (x) => Math.PI / 2 + (x - 150) * 0.008, 7);
  const furHead = fur(52, 140, [110, 190, 134, 220], (x, y) => Math.atan2(y - 186, x - 150), 4.5);
  const furArms = fur(53, 200, [40, 260, 130, 226], (x) => (x < 150 ? -Math.PI * 0.62 : -Math.PI * 0.38), 6);

  const defs = `
${blurs(P)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070908"/><stop offset=".5" stop-color="#121a16"/><stop offset=".72" stop-color="#1a231e"/><stop offset="1" stop-color="#060807"/></linearGradient>
<radialGradient id="${P}-luar" gradientUnits="userSpaceOnUse" cx="250" cy="150" r="190"><stop offset="0" stop-color="#c9d4dc" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-tocha-luz" gradientUnits="userSpaceOnUse" cx="44" cy="330" r="190"><stop offset="0" stop-color="#ffb04a" stop-opacity=".55"/><stop offset=".35" stop-color="#e06a1a" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-pelo" gradientUnits="userSpaceOnUse" x1="200" y1="140" x2="110" y2="330"><stop offset="0" stop-color="#7a5434"/><stop offset=".4" stop-color="#5a3a22"/><stop offset="1" stop-color="#2a1a10"/></linearGradient>
<radialGradient id="${P}-baixo" gradientUnits="userSpaceOnUse" cx="70" cy="330" r="170"><stop offset="0" stop-color="#ff9a3a" stop-opacity=".55"/><stop offset=".55" stop-color="#c0581a" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-agua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3a38"/><stop offset=".4" stop-color="#14201e"/><stop offset="1" stop-color="#060a09"/></linearGradient>
<radialGradient id="${P}-boca" gradientUnits="userSpaceOnUse" cx="150" cy="200" r="18"><stop offset="0" stop-color="#3a0808"/><stop offset="1" stop-color="#120202"/></radialGradient>
<radialGradient id="${P}-chama" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#fff4c0"/><stop offset=".35" stop-color="#ffc040"/><stop offset=".75" stop-color="#ff6a10"/><stop offset="1" stop-color="#a02a04" stop-opacity="0"/></radialGradient>
${roughFilter(`${P}-aspero`, 0.55, 3.6, 7)}
${rim(`${P}-recorte`, -1.8, 1.4)}
${rim(`${P}-recorte-fino`, -0.9, 0.6)}
${rim(`${P}-baixo-m`, 1.6, -2.4)}
${fadeMask(`${P}-nevoa-m`, 0, 220, 300, 130, 0.35, 0.05)}
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .05" numOctaves="4" seed="15"/><feColorMatrix type="matrix" values="0 0 0 0 .6  0 0 0 0 .68  0 0 0 0 .66  0 0 0 2.2 -1.2"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-ondas" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".02 .25" numOctaves="3" seed="5"/><feColorMatrix type="matrix" values="0 0 0 0 .7  0 0 0 0 .8  0 0 0 0 .8  0 0 0 3 -1.8"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<clipPath id="${P}-corpo"><path d="${trunk}"/></clipPath>
<clipPath id="${P}-cabeca"><path d="${head}"/></clipPath>
<clipPath id="${P}-bracos"><path d="${armL}"/><path d="${armR}"/></clipPath>
<radialGradient id="${P}-furia" gradientUnits="userSpaceOnUse" cx="150" cy="190" r="140"><stop offset="0" stop-color="#b0200a" stop-opacity=".34"/><stop offset=".5" stop-color="#6a0e06" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-focinho" gradientUnits="userSpaceOnUse" cx="146" cy="178" r="40"><stop offset="0" stop-color="#a87a4e"/><stop offset=".7" stop-color="#7a5232"/><stop offset="1" stop-color="#4a2e1a"/></radialGradient>
<radialGradient id="${P}-olho" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff0a0"/><stop offset=".4" stop-color="#ff9a20"/><stop offset="1" stop-color="#c02a04"/></radialGradient>
<clipPath id="${P}-acima-agua"><rect x="-20" y="-20" width="340" height="346"/></clipPath>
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
    `<path d="${near}" fill="#0c120f"/>` +
    `<rect width="300" height="340" fill="url(#${P}-furia)"/>`;
  const fundoMeio =
    `<rect x="0" y="318" width="300" height="102" fill="url(#${P}-agua)"/>` +
    `<g clip-path="url(#${P}-agua-c)"><rect x="0" y="318" width="300" height="102" fill="#fff" filter="url(#${P}-ondas)" opacity=".35"/>` +
    // O reflexo da tocha e do urso na água.
    `<ellipse cx="60" cy="352" rx="44" ry="8" fill="#ff9a3a" fill-opacity=".35" filter="url(#${P}-b3)"/>` +
    `<path d="${trunk}" fill="#1a120c" opacity=".3" transform="translate(0 652) scale(1 -1)" filter="url(#${P}-b3)"/></g>` +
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
  const sombra = `<ellipse cx="150" cy="336" rx="74" ry="8" fill="#000" fill-opacity=".45" filter="url(#${P}-b3)"/>` +
    `<path d="${trunk}" fill="#000" fill-opacity=".35" transform="translate(4 4)" filter="url(#${P}-b6)"/>`;
  const corpo =
    `<path d="${armR}${pr.shape}" fill="#3a2616" filter="url(#${P}-aspero)"/>` +
    `<path d="${armL}${pl.shape}" fill="url(#${P}-pelo)" filter="url(#${P}-aspero)"/>` +
    `<g clip-path="url(#${P}-bracos)"><path d="${furArms}" fill="none" stroke="#b08458" stroke-opacity=".28" stroke-width=".5"/>` +
    `</g>` +
    `<path d="${pl.claws}${pr.claws}" fill="#e8dcc0" stroke="#1a100a" stroke-width=".4"/>` +
    `<g fill="#1e1410">${pl.pads}${pr.pads}</g>` +
    `<path d="${trunk}" fill="url(#${P}-pelo)" filter="url(#${P}-aspero)"/>` +
    `<path d="${tufts}" fill="url(#${P}-pelo)" filter="url(#${P}-aspero)"/>` +
    `<g clip-path="url(#${P}-corpo)">` +
    // O peito mais claro, os flancos escuros, a sombra da cabeça no peito, o pelo.
    `<ellipse cx="146" cy="268" rx="36" ry="48" fill="#8a6440" fill-opacity=".38" filter="url(#${P}-b6)"/>` +
    `<ellipse cx="214" cy="270" rx="16" ry="60" fill="#140c06" fill-opacity=".6" filter="url(#${P}-b6)"/>` +
    `<ellipse cx="86" cy="270" rx="12" ry="56" fill="#140c06" fill-opacity=".4" filter="url(#${P}-b6)"/>` +
    `<ellipse cx="150" cy="240" rx="40" ry="14" fill="#0e0804" fill-opacity=".45" filter="url(#${P}-b6)"/>` +
    `<path d="${furBody}" fill="none" stroke="#b08458" stroke-opacity=".28" stroke-width=".5"/>` +
    `<path d="${furBody}" fill="none" stroke="#140c06" stroke-opacity=".35" stroke-width=".45" transform="translate(.8 .6)"/>` +
    `</g>` +
    `<g transform="${HT}">` +
    `<path d="${ears}" fill="#4a2e1a" filter="url(#${P}-aspero)"/>` +
    `<path d="M118 144a7 7 0 1 1 14 -3a7 7 0 1 1 -14 3ZM168 141a7 7 0 1 1 14 3a7 7 0 1 1 -14 -3Z" fill="#1e120a"/>` +
    `<path d="${cheeks}" fill="#5a3a22" filter="url(#${P}-aspero)"/>` +
    `<path d="${head}" fill="url(#${P}-pelo)" filter="url(#${P}-aspero)"/>` +
    `<g clip-path="url(#${P}-cabeca)"><path d="${furHead}" fill="none" stroke="#b08458" stroke-opacity=".26" stroke-width=".45"/>` +
    `<ellipse cx="150" cy="140" rx="30" ry="10" fill="#c89a68" fill-opacity=".2" filter="url(#${P}-b3)"/></g>` +
    `<path d="${snout}" fill="url(#${P}-focinho)" filter="url(#${P}-aspero)"/></g>`;
  const detalhe =
    `<g transform="${HT}">` +
    // A testa franzida e o focinho enrugado do rosnado.
    `<path d="M122 150Q132 148 144 158L141 161Q132 154 122 154ZM178 150Q168 148 156 158L159 161Q168 154 178 154Z" fill="#140a04" fill-opacity=".8"/>` +
    `<path d="M146 148Q150 156 154 148M142 164Q150 160 158 164M141 168Q150 164 159 168" fill="none" stroke="#2a1608" stroke-opacity=".7" stroke-width=".8"/>` +
    // Os olhos em brasa.
    `<g filter="url(#${P}-b2)" fill="#ff5a10" fill-opacity=".85"><circle cx="135" cy="161" r="5"/><circle cx="165" cy="161" r="5"/></g>` +
    `<path d="M129 158.6L140.4 161.6Q134.6 164 129 158.6ZM171 158.6L159.6 161.6Q165.4 164 171 158.6Z" fill="url(#${P}-olho)"/>` +
    `<path d="M135 159.6v3M165 159.6v3" stroke="#2a0602" stroke-width="1"/>` +
    // O nariz, o lábio, a boca aberta com língua e dentes.
    `<path d="${NOSE}" fill="#120a06"/>` +
    `<path d="M144 170Q150 167 156 170" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width=".8"/>` +
    `<path d="M150 184V188" stroke="#120a06" stroke-width="1"/>` +
    `<path d="${MOUTH}" fill="url(#${P}-boca)"/>` +
    `<path d="${TONGUE}" fill="#a83a3a"/><path d="M150 204V212" stroke="#6a1a1a" stroke-width=".6"/>` +
    `<path d="M138 190L141 202L144 190ZM162 190L159 202L156 190Z" fill="#f2ead8"/>` +
    `<path d="M145 189.4l1.2 2.4 1.2-2.4zM148.4 189.2l1.2 2.4 1.2-2.4zM151.8 189.4l1.2 2.4 1.2-2.4z" fill="#e8dcc4"/>` +
    `<path d="M141 213L143 204L145 213.6ZM159 213L157 204L155 213.6Z" fill="#f2ead8"/>` +
    `<path d="${MOUTH}" fill="none" stroke="#2a1408" stroke-width=".9"/></g>` +
    // Três cicatrizes de garra no peito.
    `<path d="M170 236Q180 252 182 272M162 240Q170 256 170 276M154 244Q160 258 158 276" transform="translate(4 18)" fill="none" stroke="#c08a7a" stroke-opacity=".6" stroke-width="1.3" stroke-linecap="round"/>` +
    `<path d="M170 236Q180 252 182 272M162 240Q170 256 170 276M154 244Q160 258 158 276" fill="none" stroke="#2a1008" stroke-opacity=".5" stroke-width=".5" transform="translate(4.6 18.4)"/>` +
    '';
  const luz =
    `<g mask="url(#${P}-fora-do-naipe)">` +
    `<g mask="url(#${P}-baixo-m)" filter="url(#${P}-b1)" opacity=".6">${piecesAll('#ffb04a')}</g>` +
    `<g mask="url(#${P}-recorte)" filter="url(#${P}-b1)" opacity=".32">${piecesAll('#dfe8ee')}</g>` +
    `<g mask="url(#${P}-recorte-fino)" opacity=".38">${piecesAll('#ffffff')}</g>` +
    `</g>` +
    `<g clip-path="url(#${P}-corpo)"><rect x="80" y="200" width="150" height="140" fill="url(#${P}-baixo)"/></g>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, `<g clip-path="url(#${P}-acima-agua)">${corpo}</g>`) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, `<g clip-path="url(#${P}-acima-agua)">${luz}</g>`);

  // ---- primeiro plano: a água na frente das pernas, os respingos
  let splash = '';
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    const x = 150 + side * between(r, 20, 80);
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

  const efeitos = `<g fill="#ffc070">${motes(5051, 30, 70, 300, 60, 60, 0.3, 0.9)}</g>` +
    `<g fill="#ff6a20" filter="url(#${P}-b05)">${motes(5052, 26, 150, 200, 110, 90, 0.4, 1.1)}</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const urso: CardSpec = {
  deck: 'bestiario',
  file: '05-urso',
  key: '05',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'O urso berserk, de frente no meio do rio, braços abertos e garras à mostra, rugindo com os olhos em brasa; a tocha o acende por baixo e o luar faz o recorte.',
  draw,
};
