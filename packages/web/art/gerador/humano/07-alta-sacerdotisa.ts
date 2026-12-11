/**
 * Humano 7, a Alta Sacerdotisa (faixa 3). De frente, serena, de olhos fechados, no altar de uma catedral: a túnica de linho marfim com a
 * estola bordada a ouro, o manto vinho aberto dos lados, o véu branco com a borda de ouro e a mitra alta de ouro com o rubi. As duas mãos
 * erguem o cálice aceso à altura do peito: a luz dele sobe pelo rosto. Atrás, a rosácea de vitral (rubi, safira, esmeralda e ouro) com os
 * feixes coloridos descendo no incenso, e os castiçais acesos dos dois lados. Família de cor: marfim e ouro, com o vitral.
 */
import { between, blurs, f, group, motes, piecesFill, rimMaskPieces, rng, type CardSpec } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { bokeh, calmShade, glints, grain, silhouette, smokeFilter } from './comum.ts';

const P = 'h07';

const ROSE = [150, 150, 74] as const;
const ROBE = 'M118 194Q92 214 82 270Q72 340 66 424H234Q228 340 218 270Q208 214 182 194Z';
const MANTLE_L = 'M116 196Q72 222 58 300Q48 360 42 424H86Q86 330 102 262Q112 222 126 202Z';
const MANTLE_R = 'M184 196Q228 222 242 300Q252 360 258 424H214Q214 330 198 262Q188 222 174 202Z';
const VEIL = 'M126 150Q124 120 150 114Q176 120 174 150Q176 180 198 208Q150 222 102 208Q124 180 126 150Z';
const FACE = 'M137 146Q137 128 150 126Q163 128 163 146Q164 164 157 174Q150 180 143 174Q136 164 137 146Z';
const SLEEVE_L = 'M114 204Q94 230 100 266Q124 276 142 258Q130 238 130 214Z';
const SLEEVE_R = 'M186 204Q206 230 200 266Q176 276 158 258Q170 238 170 214Z';
const HANDS = 'M134 254Q138 244 150 246Q162 244 166 254Q164 266 150 268Q136 266 134 254Z';

const PIECES = [MANTLE_L, MANTLE_R, ROBE, VEIL, SLEEVE_L, SLEEVE_R, HANDS];

/** Um castiçal alto com três velas: o pé em `x, y`, a altura `h`. */
function candelabra(x: number, y: number, h: number, p: string): string {
  const top = y - h;
  let s =
    `<path d="M${x - 10} ${y}H${x + 10}L${x + 4} ${y - 6}H${x - 4}Z" fill="url(#${p}-ouro)"/>` +
    `<path d="M${x} ${y - 6}V${top}" stroke="#c8901c" stroke-width="2.4"/><path d="M${x - 0.6} ${y - 6}V${top}" stroke="#fff0b0" stroke-width=".6"/>` +
    `<circle cx="${x}" cy="${f(y - h * 0.5)}" r="3" fill="url(#${p}-ouro)"/>` +
    `<path d="M${x - 14} ${top}Q${x - 14} ${top + 8} ${x} ${top + 8}Q${x + 14} ${top + 8} ${x + 14} ${top}" fill="none" stroke="url(#${p}-ouro)" stroke-width="1.8"/>`;
  for (const dx of [-14, 0, 14]) {
    const cy = top - (dx === 0 ? 4 : 0);
    s +=
      `<path d="M${x + dx - 2.4} ${cy}h4.8v-14h-4.8Z" fill="#f4ecdc"/>` +
      `<circle cx="${x + dx}" cy="${cy - 20}" r="8" fill="#ffc070" fill-opacity=".4" filter="url(#${p}-b3)"/>` +
      `<path d="M${x + dx} ${cy - 24}q-2.6 5 -1.2 8q1.2 1.6 2.4 0q1.4 -3 -1.2 -8Z" fill="url(#${p}-chama)"/>`;
  }
  return s;
}

function draw() {
  const r = rng(707);
  const [rx, ry, rr] = ROSE;

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, 0, 2.6)}
${silhouette(`${P}-silhueta`, PIECES)}
${grain(`${P}-linho-tex`, 0.12, 0.9, 71, 1.1, [0.3, 0.25, 0.15])}
${grain(`${P}-pedra-tex`, 0.06, 0.09, 72, 1.4)}
${smokeFilter(`${P}-incenso`, 73, [0.7, 0.62, 0.55], 0.01, 0.025)}
<linearGradient id="${P}-nave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a080e"/><stop offset=".5" stop-color="#1a141c"/><stop offset="1" stop-color="#060408"/></linearGradient>
<radialGradient id="${P}-rosa-luz" gradientUnits="userSpaceOnUse" cx="${rx}" cy="${ry}" r="${rr + 50}"><stop offset=".6" stop-color="#ffd8a0" stop-opacity=".35"/><stop offset="1" stop-color="#ffd8a0" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-linho" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset=".45" stop-color="#e4d8c4"/><stop offset=".8" stop-color="#9a8a72"/><stop offset="1" stop-color="#4a3e30"/></linearGradient>
<linearGradient id="${P}-manto" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a1a2e"/><stop offset=".6" stop-color="#3a0a18"/><stop offset="1" stop-color="#14030a"/></linearGradient>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8d0"/><stop offset=".3" stop-color="#ffd870"/><stop offset=".65" stop-color="#b8821c"/><stop offset="1" stop-color="#3a2204"/></linearGradient>
<linearGradient id="${P}-pele" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe0c0"/><stop offset=".5" stop-color="#e0b090"/><stop offset="1" stop-color="#8a6048"/></linearGradient>
<radialGradient id="${P}-calice-luz" gradientUnits="userSpaceOnUse" cx="150" cy="236" r="110"><stop offset="0" stop-color="#fff6d0" stop-opacity=".9"/><stop offset=".25" stop-color="#ffd070" stop-opacity=".4"/><stop offset="1" stop-color="#ffd070" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-chama" cx=".5" cy=".8" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#ffe08a"/><stop offset="1" stop-color="#ff8a30"/></radialGradient>
<radialGradient id="${P}-rubi" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd0d8"/><stop offset=".3" stop-color="#ff3a5a"/><stop offset=".7" stop-color="#b0102a"/><stop offset="1" stop-color="#3a0008"/></radialGradient>
<linearGradient id="${P}-feixe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-incenso-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-incenso-m" maskUnits="userSpaceOnUse" x="0" y="160" width="300" height="200"><rect y="160" width="300" height="200" fill="url(#${P}-incenso-g)"/></mask>
<clipPath id="${P}-rosa-clip"><circle cx="${rx}" cy="${ry}" r="${rr}"/></clipPath>
<clipPath id="${P}-rosto-clip"><path d="${FACE}"/></clipPath>
<clipPath id="${P}-tunica-clip"><path d="${ROBE}"/></clipPath>`;

  // ---- fundo: a nave escura, a rosácea de vitral, as colunas e os feixes coloridos
  const glass = ['#b0102a', '#1a3a9a', '#1a7a4a', '#e0a020', '#6a1a8a', '#1a3a9a', '#b0102a', '#e0a020'];
  let rose = `<circle cx="${rx}" cy="${ry}" r="${rr}" fill="#0a0810"/>`;
  const petals = 16;
  for (let i = 0; i < petals; i++) {
    const a0 = (i / petals) * Math.PI * 2;
    const a1 = ((i + 1) / petals) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const c = glass[i % glass.length]!;
    const c2 = glass[(i + 3) % glass.length]!;
    const p = (a: number, d: number): string => `${f(rx + Math.cos(a) * d)} ${f(ry + Math.sin(a) * d)}`;
    rose += `<path d="M${p(a0, 30)}L${p(a0, rr - 4)}A${rr - 4} ${rr - 4} 0 0 1 ${p(a1, rr - 4)}L${p(a1, 30)}A30 30 0 0 0 ${p(a0, 30)}Z" fill="${c}" fill-opacity=".85"/>`;
    rose += `<circle cx="${f(rx + Math.cos(am) * (rr - 18))}" cy="${f(ry + Math.sin(am) * (rr - 18))}" r="7" fill="${c2}" fill-opacity=".9" stroke="#0a0810" stroke-width="1.6"/>`;
  }
  rose += `<circle cx="${rx}" cy="${ry}" r="30" fill="#e0a020" fill-opacity=".85"/>`;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rose += `<path d="M${rx} ${ry}L${f(rx + Math.cos(a) * 30)} ${f(ry + Math.sin(a) * 30)}" stroke="#0a0810" stroke-width="1.4"/>`;
  }
  rose += `<circle cx="${rx}" cy="${ry}" r="10" fill="#b0102a" stroke="#0a0810" stroke-width="1.6"/>`;
  let lead = '';
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    lead += `M${f(rx + Math.cos(a) * 30)} ${f(ry + Math.sin(a) * 30)}L${f(rx + Math.cos(a) * rr)} ${f(ry + Math.sin(a) * rr)}`;
  }
  let beams = '';
  for (const [x0, c] of [
    [118, '#ff5a7a'],
    [140, '#7a9aff'],
    [160, '#ffd070'],
    [182, '#6ad09a'],
  ] as const) {
    beams += `<path d="M${x0 - 6} ${ry + 30}h12L${f(x0 + (x0 - 150) * 1.4 + 20)} 420h-40Z" fill="${c}" opacity=".16" filter="url(#${P}-b6)"/>`;
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-nave)"/>` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-pedra-tex)" opacity=".18"/>` +
    `<circle cx="${rx}" cy="${ry}" r="${rr + 50}" fill="url(#${P}-rosa-luz)"/>` +
    `<circle cx="${rx}" cy="${ry}" r="${rr + 8}" fill="none" stroke="#2a2228" stroke-width="12"/>` +
    `<circle cx="${rx}" cy="${ry}" r="${rr + 8}" fill="none" stroke="#5a4a50" stroke-width="1" stroke-opacity=".6"/>` +
    rose +
    `<g clip-path="url(#${P}-rosa-clip)"><path d="${lead}" stroke="#0a0810" stroke-width="1.6"/><circle cx="${rx - 20}" cy="${ry - 24}" r="40" fill="#fff" fill-opacity=".16" filter="url(#${P}-b6)"/></g>` +
    // As colunas e os arcos góticos dos lados.
    `<path d="M14 430V120Q14 60 60 30M286 430V120Q286 60 240 30" fill="none" stroke="#1a141c" stroke-width="16"/>` +
    `<path d="M22 430V122Q22 66 64 38M278 430V122Q278 66 236 38" fill="none" stroke="#4a3e46" stroke-width="1" stroke-opacity=".6"/>`;
  const fundoMeio =
    beams +
    `<rect x="0" y="160" width="300" height="200" fill="#fff" filter="url(#${P}-incenso)" mask="url(#${P}-incenso-m)" opacity=".35"/>` +
    // Os degraus do altar.
    `<path d="M-10 384H310V430H-10Z" fill="#1a1418"/><path d="M-10 384H310M-10 400H310" stroke="#4a3e46" stroke-width="1"/>` +
    candelabra(36, 384, 120, P) +
    candelabra(264, 384, 120, P) +
    `<rect width="300" height="420" fill="#060408" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a sacerdotisa
  const sombra = `<g filter="url(#${P}-b6)" fill="#000" fill-opacity=".45">${piecesFill(PIECES, '#000')}</g>`;
  // A estola: duas faixas de ouro bordadas descendo dos ombros.
  let embroidery = '';
  for (let y = 214; y < 420; y += 12) embroidery += `M130 ${y}l3 -4l3 4l-3 4ZM164 ${y}l3 -4l3 4l-3 4Z`;
  const tunica =
    `<path d="${MANTLE_L}" fill="url(#${P}-manto)"/><path d="${MANTLE_R}" fill="url(#${P}-manto)"/>` +
    `<path d="M126 202Q112 222 102 262Q86 330 86 424M174 202Q188 222 198 262Q214 330 214 424" fill="none" stroke="url(#${P}-ouro)" stroke-width="2.2"/>` +
    `<path d="M70 300Q60 360 54 424M230 300Q240 360 246 424" fill="none" stroke="#000" stroke-width="5" stroke-opacity=".4" filter="url(#${P}-b1)"/>` +
    `<path d="${ROBE}" fill="url(#${P}-linho)"/>` +
    `<path d="${ROBE}" fill="#fff" filter="url(#${P}-linho-tex)" opacity=".35"/>` +
    `<g clip-path="url(#${P}-tunica-clip)">` +
    `<path d="M110 270Q104 340 100 424M150 280V424M190 270Q196 340 200 424M126 300Q124 360 124 424M174 300Q176 360 176 424" fill="none" stroke="#6a5a48" stroke-width="2.4" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `<path d="M127 206L129 424H139L137 206ZM163 206L161 424H171L173 206Z" fill="url(#${P}-ouro)"/>` +
    `<path d="${embroidery}" fill="#fff6d0" fill-opacity=".8"/>` +
    `<rect width="300" height="420" fill="url(#${P}-calice-luz)" opacity=".6"/>` +
    `</g>`;
  const mangas =
    `<path d="${SLEEVE_L}" fill="url(#${P}-linho)"/><path d="${SLEEVE_R}" fill="url(#${P}-linho)"/>` +
    `<path d="M100 266Q124 276 142 258M200 266Q176 276 158 258" fill="none" stroke="url(#${P}-ouro)" stroke-width="2"/>` +
    `<path d="M108 232Q114 250 122 262M192 232Q186 250 178 262" fill="none" stroke="#6a5a48" stroke-width="1.6" stroke-opacity=".5"/>`;
  // O cálice: a taça de ouro com rubis, a luz que sai dele, e as mãos que o seguram.
  const calice =
    `<circle cx="150" cy="232" r="26" fill="#fff0b0" fill-opacity=".45" filter="url(#${P}-b6)"/>` +
    `<path d="${HANDS}" fill="url(#${P}-pele)"/>` +
    `<path d="M138 254Q144 250 148 256M162 254Q156 250 152 256" fill="none" stroke="#8a5a40" stroke-width=".8"/>` +
    `<path d="M147 256V268H153V256Z" fill="url(#${P}-ouro)"/><path d="M140 272Q150 266 160 272L158 276H142Z" fill="url(#${P}-ouro)"/>` +
    `<path d="M134 230Q136 250 150 254Q164 250 166 230Z" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".7"/>` +
    `<ellipse cx="150" cy="230" rx="16" ry="3.4" fill="#fff8e0"/>` +
    `<circle cx="150" cy="242" r="2.4" fill="url(#${P}-rubi)"/><circle cx="141" cy="239" r="1.4" fill="url(#${P}-rubi)"/><circle cx="159" cy="239" r="1.4" fill="url(#${P}-rubi)"/>` +
    `<path d="M137 234Q140 246 148 250" fill="none" stroke="#fff6d0" stroke-width=".8"/>`;
  // A cabeça: o véu, o rosto sereno de olhos fechados aceso por baixo, a mitra de ouro.
  const cabeca =
    `<path d="${VEIL}" fill="url(#${P}-linho)"/>` +
    `<path d="M102 208Q124 180 126 150Q124 120 150 114Q176 120 174 150Q176 180 198 208" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.6"/>` +
    `<path d="M124 172Q118 192 114 206M176 172Q182 192 186 206" fill="none" stroke="#6a5a48" stroke-width="1.2" stroke-opacity=".5"/>` +
    `<path d="${FACE}" fill="url(#${P}-pele)"/>` +
    `<g clip-path="url(#${P}-rosto-clip)"><rect x="130" y="150" width="40" height="34" fill="#fff0c0" fill-opacity=".35" filter="url(#${P}-b3)"/></g>` +
    `<path d="M140 148Q144 151 148 148M152 148Q156 151 160 148" fill="none" stroke="#4a2a1a" stroke-width="1.1"/>` +
    `<path d="M141 149.6l-1 1.6M144 150.8v1.6M147 149.6l1 1.6M153 149.6l-1 1.6M156 150.8v1.6M159 149.6l1 1.6" stroke="#4a2a1a" stroke-width=".5"/>` +
    `<path d="M140 143Q144 141 148 143M152 143Q156 141 160 143" fill="none" stroke="#6a4a3a" stroke-width=".7"/>` +
    `<path d="M150 150L148.6 160Q150 161.4 151.4 160" fill="none" stroke="#a87a60" stroke-width=".7"/>` +
    `<path d="M146 166Q150 168 154 166" fill="none" stroke="#a04a4a" stroke-width="1"/>` +
    `<circle cx="150" cy="136" r="1.4" fill="url(#${P}-rubi)"/>` +
    // A mitra alta de ouro, com as faixas e o rubi.
    `<path d="M132 134Q132 100 150 76Q168 100 168 134Q150 126 132 134Z" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".8"/>` +
    `<path d="M150 80V128M136 120Q150 114 164 120" fill="none" stroke="#7a5010" stroke-width="1"/>` +
    `<path d="M140 108l10 -8l10 8l-10 8Z" fill="none" stroke="#fff6d0" stroke-width=".7"/>` +
    `<ellipse cx="150" cy="108" rx="3" ry="4" fill="url(#${P}-rubi)"/>` +
    `<path d="M134 130Q150 122 166 130" fill="none" stroke="#fff6d0" stroke-width=".7"/>`;

  const corpo = tunica + mangas + cabeca + calice;
  const luz =
    `<g mask="url(#${P}-recorte)">${piecesFill(PIECES, '#ffe8c0')}</g>` +
    `<rect width="300" height="420" fill="url(#${P}-calice-luz)" mask="url(#${P}-silhueta)" opacity=".5"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: pétalas no degrau
  let petalsFloor = '';
  for (let i = 0; i < 14; i++) {
    const x = between(r, 70, 230);
    const y = between(r, 392, 414);
    petalsFloor += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="2.6" ry="1.2" transform="rotate(${f(between(r, 0, 180))} ${f(x)} ${f(y)})" fill="${i % 3 ? '#e8d8c8' : '#b0102a'}"/>`;
  }
  const primeiroPlano = petalsFloor + calmShade(`${P}-calmo`, '#060408', 0.55);

  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    `<g filter="url(#${P}-b3)">${bokeh(7071, 18, 40, 160, 260, 380, ['#ff8aa0', '#8aa8ff', '#ffe08a', '#8ae0b0'], 2, 7, 0.3)}</g>` +
    `<g fill="#fff6d8">${motes(7072, 70, 150, 250, 100, 140, 0.3, 0.9)}</g>` +
    `<path d="${glints(7073, 8, 150, 232, 50, 50, 1.6, 3.4)}" fill="#fff"/>` +
    `</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const sacerdotisa: CardSpec = {
  deck: 'humano',
  file: '07-alta-sacerdotisa',
  key: '07',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'Uma alta sacerdotisa de linho marfim, véu e mitra de ouro, erguendo o cálice aceso diante da rosácea de vitral, entre castiçais.',
  draw,
};
