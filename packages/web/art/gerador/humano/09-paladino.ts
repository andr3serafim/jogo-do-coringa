/**
 * Humano 9, o Paladino (faixa 4). De frente, da coxa para cima, sereno e duro: o veterano de cabelo prateado comprido jogado para trás,
 * barba branca aparada, olhos azuis e a cicatriz que corta a sobrancelha. Armadura de prata gravada, com o sol de ouro no peito e nas
 * ombreiras de três lâminas; o cachecol branco enrolado no pescoço e a capa branca aberta atrás. As duas mãos, de luva de couro, fecham no
 * punho da espada à altura do peito, uma sobre a outra; a espada desce em pé, de ponta para baixo, a lâmina acesa em branco e ouro, com
 * fios de luz como raios. Atrás da cabeça, o sol de raios ondulados e a mandala de ouro em volta; longe, as torres de um castelo na bruma e
 * as brasas no ar. Família de cor: prata, branco e ouro sobre o céu cinza-azulado.
 */
import { between, blurs, bolt, f, group, motes, piecesFill, rimMaskPieces, rng, star8, tube, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { bokeh, calmShade, glints, grain, silhouette, sparkLayer, sparks, strands } from './comum.ts';

const P = 'h09';
const SUN = [150, 146] as const;

/** Espelha um caminho só de comandos absolutos com pares `x y` (M, L, Q, C, Z) na vertical do meio da carta. */
const mirror = (d: string): string => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x: string, y: string) => `${f(300 - Number(x))} ${y}`);
const mirrorPts = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [300 - x, y] as const);

const CAPE = 'M104 194Q52 236 28 326Q14 380 6 424L294 424Q286 380 272 326Q248 236 196 194Z';
const HAIR_BACK = 'M126 140Q118 108 140 99Q150 95 160 99Q182 108 174 140Q180 160 180 184L166 188Q166 170 164 160L136 160Q134 170 134 188L120 184Q120 160 126 140Z';
const FACE = 'M134 136Q134 116 150 114Q166 116 166 136Q167 156 160 168Q150 176 140 168Q133 156 134 136Z';
const SCARF = 'M114 182Q150 168 186 182Q196 198 188 212Q150 224 112 212Q104 198 114 182Z';
const BREAST = 'M108 204Q150 194 192 204Q200 242 190 280Q150 292 110 280Q100 242 108 204Z';
const PAULDRON_L = 'M64 220Q62 188 96 178Q122 174 134 194Q130 222 106 234Q74 238 64 220Z';
const LAME1_L = 'M64 222Q86 240 110 234L108 245Q84 251 61 236Z';
const LAME2_L = 'M61 237Q84 253 108 246L104 257Q82 263 60 249Z';
const PAULDRON_R = mirror(PAULDRON_L);
const LAME1_R = mirror(LAME1_L);
const LAME2_R = mirror(LAME2_L);
const ARM_UP_L: readonly Pt[] = [
  [100, 228],
  [90, 252],
  [92, 274],
];
const FORE_L: readonly Pt[] = [
  [92, 274],
  [114, 262],
  [139, 242],
];
const ARM_UP_R: readonly Pt[] = mirrorPts([
  [100, 228],
  [90, 252],
  [92, 274],
]);
const FORE_R: readonly Pt[] = mirrorPts([
  [92, 274],
  [116, 270],
  [139, 262],
]);
const UPPER_L = tube(ARM_UP_L, 12, 10.5);
const LOWER_L = tube(FORE_L, 10.5, 9.5);
const UPPER_R = tube(ARM_UP_R, 12, 10.5);
const LOWER_R = tube(FORE_R, 10.5, 9.5);
// As duas mãos no punho da espada: a de cima, logo abaixo do pomo, e a de baixo, encostada na guarda.
const FIST = 'M136 236Q138 226 150 226Q163 228 164 238Q164 251 150 253Q137 251 136 236Z';
const FIST_LOW = 'M136 258Q138 250 150 250Q164 252 165 261Q165 274 151 276Q137 274 136 258Z';
const BELT = 'M106 282Q150 293 194 282L196 300Q150 311 104 300Z';
const TABARD = 'M128 300L118 424L182 424L172 300Z';
const TASSET_L = 'M106 298L90 358Q106 366 124 364L130 304Z';
const TASSET_R = mirror(TASSET_L);
const LEG_L = 'M100 356L94 424L124 424L126 362Z';
const LEG_R = mirror(LEG_L);
const BLADE = 'M139 298L161 298L160 330L157 424L143 424L140 330Z';

const PIECES = [CAPE, HAIR_BACK, FACE, SCARF, BREAST, PAULDRON_L, PAULDRON_R, LAME1_L, LAME1_R, LAME2_L, LAME2_R, UPPER_L, UPPER_R, LOWER_L, LOWER_R, FIST, FIST_LOW, BELT, TABARD, TASSET_L, TASSET_R, LEG_L, LEG_R];

/** Um raio de sol ondulado, como chama: sai do raio `r0` no ângulo `a`, com o comprimento e a largura dados. */
function ray(a: number, r0: number, len: number, w: number, phase: number): string {
  const left: string[] = [];
  const right: string[] = [];
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  for (let k = 0; k <= 14; k++) {
    const t = k / 14;
    const rr = r0 + len * t;
    const off = Math.sin(t * Math.PI * 2.4 + phase) * 6 * t;
    const ww = w * (1 - t) ** 0.85;
    const cx = SUN[0] + Math.cos(a) * rr + nx * off;
    const cy = SUN[1] + Math.sin(a) * rr + ny * off;
    left.push(`${f(cx + nx * ww)} ${f(cy + ny * ww)}`);
    right.push(`${f(cx - nx * ww)} ${f(cy - ny * ww)}`);
  }
  return `M${left.join('L')}L${right.reverse().join('L')}Z`;
}

function draw() {
  const r = rng(909);
  const [sx, sy] = SUN;

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, 0, 2.8)}
${silhouette(`${P}-silhueta`, PIECES)}
${grain(`${P}-aco-tex`, 1.6, 0.3, 91, 1)}
${grain(`${P}-pano-tex`, 0.08, 0.8, 92, 1.2)}
${grain(`${P}-couro-tex`, 1, 0.7, 93, 1.1)}
${grain(`${P}-nuvem-tex`, 0.012, 0.03, 94, 1.6, [1, 1, 1], 4)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e2632"/><stop offset=".45" stop-color="#55606e"/><stop offset=".8" stop-color="#9a9a94"/><stop offset="1" stop-color="#3a3a3a"/></linearGradient>
<radialGradient id="${P}-sol" gradientUnits="userSpaceOnUse" cx="${sx}" cy="${sy}" r="150"><stop offset="0" stop-color="#fffbe8"/><stop offset=".25" stop-color="#ffe9a0" stop-opacity=".9"/><stop offset=".55" stop-color="#f0b040" stop-opacity=".35"/><stop offset="1" stop-color="#f0b040" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-raio" gradientUnits="userSpaceOnUse" cx="${sx}" cy="${sy}" r="140"><stop offset=".25" stop-color="#fffbe0"/><stop offset=".6" stop-color="#ffd860"/><stop offset="1" stop-color="#e89a20" stop-opacity=".2"/></radialGradient>
<linearGradient id="${P}-aco" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#d4d8e2"/><stop offset=".62" stop-color="#7a7e90"/><stop offset="1" stop-color="#2a2c38"/></linearGradient>
<linearGradient id="${P}-aco-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0f2f8"/><stop offset=".5" stop-color="#9094a6"/><stop offset="1" stop-color="#2a2c38"/></linearGradient>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8d0"/><stop offset=".3" stop-color="#ffd870"/><stop offset=".65" stop-color="#b8821c"/><stop offset="1" stop-color="#3a2204"/></linearGradient>
<linearGradient id="${P}-branco" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#e4e0d8"/><stop offset=".8" stop-color="#9a968c"/><stop offset="1" stop-color="#4a4840"/></linearGradient>
<linearGradient id="${P}-capa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f0e8"/><stop offset=".5" stop-color="#c4c0b6"/><stop offset="1" stop-color="#5a5850"/></linearGradient>
<linearGradient id="${P}-pele" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0c8a4"/><stop offset=".5" stop-color="#c08a64"/><stop offset="1" stop-color="#6a4430"/></linearGradient>
<linearGradient id="${P}-prata" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#d8dade"/><stop offset="1" stop-color="#8a8c94"/></linearGradient>
<linearGradient id="${P}-luva" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a5236"/><stop offset=".5" stop-color="#4a2e1c"/><stop offset="1" stop-color="#1e120a"/></linearGradient>
<linearGradient id="${P}-manga" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a3e4c"/><stop offset=".5" stop-color="#1a1c26"/><stop offset="1" stop-color="#0a0a10"/></linearGradient>
<linearGradient id="${P}-lamina" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c8ccd8"/><stop offset=".4" stop-color="#ffffff"/><stop offset=".6" stop-color="#fff6d8"/><stop offset="1" stop-color="#9aa0b0"/></linearGradient>
<radialGradient id="${P}-safira" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e0eaff"/><stop offset=".3" stop-color="#4a78ff"/><stop offset=".7" stop-color="#1a3a9a"/><stop offset="1" stop-color="#040a2a"/></radialGradient>
<clipPath id="${P}-rosto-clip"><path d="${FACE}"/></clipPath>
<clipPath id="${P}-capa-clip"><path d="${CAPE}"/></clipPath>
<clipPath id="${P}-placas-clip"><path d="${BREAST}"/><path d="${PAULDRON_L}"/><path d="${PAULDRON_R}"/><path d="${LAME1_L}"/><path d="${LAME1_R}"/><path d="${LAME2_L}"/><path d="${LAME2_R}"/><path d="${TASSET_L}"/><path d="${TASSET_R}"/><path d="${LOWER_L}"/><path d="${LOWER_R}"/></clipPath>
<clipPath id="${P}-tabardo-clip"><path d="${TABARD}"/></clipPath>`;

  // ---- fundo: o céu cinza-azulado, as torres na bruma, o sol de raios ondulados e a mandala
  let spires = '';
  for (const [x, w, top] of [
    [16, 12, 236],
    [34, 8, 262],
    [50, 10, 284],
    [262, 10, 250],
    [280, 12, 228],
    [244, 8, 290],
  ] as const) {
    spires += `M${x - w / 2} 340V${top + 14}L${x} ${top}L${x + w / 2} ${top + 14}V340Z`;
  }
  let rays = '';
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + 0.05;
    const long = i % 2 === 0;
    rays += ray(a, 30, long ? between(r, 92, 112) : between(r, 56, 70), long ? 9 : 6, between(r, 0, 6));
  }
  // A mandala: anéis, a treliça de losangos e os oito sóis pequenos.
  let lattice = '';
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const b = ((i + 0.5) / 48) * Math.PI * 2;
    const p = (ang: number, d: number): string => `${f(sx + Math.cos(ang) * d)} ${f(sy + Math.sin(ang) * d)}`;
    lattice += `M${p(a, 124)}L${p(b, 131)}L${p(a + (Math.PI * 2) / 48, 124)}M${p(b, 131)}L${p(b, 138)}`;
  }
  let suns = '';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    suns += star8(sx + Math.cos(a) * 118, sy + Math.sin(a) * 118, 7, 2.6, 8);
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-nuvem-tex)" opacity=".2"/>` +
    `<path d="${spires}" fill="#4a505c" fill-opacity=".7"/>` +
    `<path d="M-10 330Q60 300 120 320T310 312V430H-10Z" fill="#c8c4b8" fill-opacity=".35" filter="url(#${P}-b6)"/>` +
    `<circle cx="${sx}" cy="${sy}" r="150" fill="url(#${P}-sol)"/>` +
    `<g fill="none" stroke="#ffd870" stroke-opacity=".75"><circle cx="${sx}" cy="${sy}" r="116" stroke-width="1.4"/><circle cx="${sx}" cy="${sy}" r="120" stroke-width=".6"/><circle cx="${sx}" cy="${sy}" r="140" stroke-width="1"/><path d="${lattice}" stroke-width=".7"/></g>` +
    `<path d="${suns}" fill="#ffe08a" fill-opacity=".85"/>`;
  const fundoMeio =
    `<path d="${rays}" fill="url(#${P}-raio)" opacity=".5" filter="url(#${P}-b3)"/>` +
    `<path d="${rays}" fill="url(#${P}-raio)" opacity=".9"/>` +
    `<circle cx="${sx}" cy="${sy}" r="46" fill="#fffbe8" filter="url(#${P}-b6)"/>` +
    `<rect width="300" height="420" fill="#14161c" fill-opacity=".84" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o paladino
  const sombra = `<g filter="url(#${P}-b6)" fill="#000" fill-opacity=".4">${piecesFill(PIECES, '#000')}</g>`;
  const capa =
    `<path d="${CAPE}" fill="url(#${P}-capa)"/>` +
    `<path d="${CAPE}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".25"/>` +
    `<g clip-path="url(#${P}-capa-clip)">` +
    `<path d="M70 250C52 310 40 370 34 430M90 270C80 330 74 390 72 430M230 250C248 310 260 370 266 430M210 270C220 330 226 390 228 430" fill="none" stroke="#5a5850" stroke-width="7" stroke-opacity=".5" filter="url(#${P}-b3)"/>` +
    `<path d="M80 258C66 316 56 376 52 430M220 258C234 316 244 376 248 430" fill="none" stroke="#fff" stroke-width="4" stroke-opacity=".6" filter="url(#${P}-b2)"/>` +
    `</g>`;
  const pernas =
    `<path d="${LEG_L}" fill="#16161e"/><path d="${LEG_R}" fill="#16161e"/>` +
    `<path d="M98 392H124M202 392H176" stroke="#3a3c48" stroke-width="1.2"/>`;
  // O tabardo branco embaixo do cinto, com a barra de ouro e o sol bordado.
  const tabardo =
    `<path d="${TABARD}" fill="url(#${P}-branco)"/>` +
    `<path d="${TABARD}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".3"/>` +
    `<g clip-path="url(#${P}-tabardo-clip)">` +
    `<path d="M131 300L122 424M169 300L178 424" stroke="url(#${P}-ouro)" stroke-width="2"/>` +
    `<path d="M126 404Q150 398 174 404M124 412Q150 406 176 412" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.2"/>` +
    `<path d="M134 330Q132 380 128 424M166 330Q168 380 172 424" fill="none" stroke="#6a6860" stroke-width="2" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `</g>`;
  // As tassetes de prata, em lâminas.
  const tassetes =
    `<path d="${TASSET_L}" fill="url(#${P}-aco-v)"/><path d="${TASSET_R}" fill="url(#${P}-aco-v)"/>` +
    `<path d="M103 312L128 316M100 326L127 330M97 340L126 344M197 312L172 316M200 326L173 330M203 340L174 344" stroke="#3a3c4a" stroke-width="1"/>` +
    `<path d="M103 311L128 315M100 325L127 329M197 311L172 315M200 325L173 329" stroke="#fff" stroke-width=".5" stroke-opacity=".7"/>` +
    `<path d="${TASSET_L}${TASSET_R}" fill="none" stroke="url(#${P}-ouro)" stroke-width="1"/>`;
  // O cinto de couro com as fivelas de ouro, a bolsa e o pingente.
  const cinto =
    `<path d="${BELT}" fill="#5a3a22"/><path d="${BELT}" fill="#fff" filter="url(#${P}-couro-tex)" opacity=".2"/>` +
    `<path d="M106 290Q150 301 194 290" fill="none" stroke="#2a180c" stroke-width="1.4"/>` +
    `<path d="M104 300L194 284" stroke="#4a2e18" stroke-width="5"/>` +
    `<rect x="112" y="285" width="10" height="12" rx="1.5" fill="none" stroke="url(#${P}-ouro)" stroke-width="2"/><rect x="178" y="285" width="10" height="12" rx="1.5" fill="none" stroke="url(#${P}-ouro)" stroke-width="2"/>` +
    `<path d="M96 298h16v20q-8 4 -16 0Z" fill="#4a2e18" stroke="#2a180c" stroke-width=".8"/><circle cx="104" cy="306" r="2" fill="url(#${P}-ouro)"/>` +
    `<path d="M186 300v16" stroke="#c8a050" stroke-width=".8"/><circle cx="186" cy="319" r="3.4" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.4"/>`;
  // O peito: a placa gravada com o sol de ouro, e as ombreiras de três lâminas com os sóis.
  const engr = (d: string): string => `<path d="${d}" fill="none" stroke="#5a5e70" stroke-width=".7"/>`;
  const peito =
    `<path d="${BREAST}" fill="url(#${P}-aco)"/>` +
    `<path d="M150 198V286" stroke="#5a5e70" stroke-width="1"/><path d="M151 198V286" stroke="#fff" stroke-width=".5"/>` +
    engr('M116 214Q124 232 118 262M184 214Q176 232 182 262M124 270Q150 278 176 270') +
    `<path d="${star8(150, 218, 19, 6, 12)}" fill="url(#${P}-ouro)" stroke="#5a3a08" stroke-width=".6"/><circle cx="150" cy="218" r="6" fill="url(#${P}-ouro)" stroke="#5a3a08" stroke-width=".6"/>` +
    `<path d="${BREAST}" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.2"/>`;
  const ombreira = (main: string, l1: string, l2: string, cx: number): string =>
    `<path d="${l2}" fill="url(#${P}-aco)"/><path d="${l1}" fill="url(#${P}-aco)"/><path d="${main}" fill="url(#${P}-aco)"/>` +
    `<path d="${l1}${l2}${main}" fill="none" stroke="#2a2c38" stroke-width=".8"/>` +
    `<path d="${main}" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.1"/>` +
    engr(cx < 150 ? 'M74 214Q90 196 118 190M80 224Q100 208 122 206' : 'M226 214Q210 196 182 190M220 224Q200 208 178 206') +
    `<path d="${star8(cx, 204, 12, 4, 12)}" fill="url(#${P}-ouro)" stroke="#5a3a08" stroke-width=".5"/><circle cx="${cx}" cy="204" r="3.6" fill="url(#${P}-safira)"/>`;
  const ombros = ombreira(PAULDRON_L, LAME1_L, LAME2_L, 98) + ombreira(PAULDRON_R, LAME1_R, LAME2_R, 202);
  const bracos = `<path d="${UPPER_L}" fill="url(#${P}-manga)"/><path d="${UPPER_R}" fill="url(#${P}-manga)"/>`;
  // Os antebraços de aço, por cima do peitoral, convergindo no punho da espada; as cotoveleiras.
  const antebracos =
    `<path d="${LOWER_L}" fill="url(#${P}-aco)"/><path d="${LOWER_R}" fill="url(#${P}-aco-v)"/>` +
    `<path d="${LOWER_L}${LOWER_R}" fill="none" stroke="#2a2c38" stroke-width=".7"/>` +
    `<path d="M104 260Q110 270 116 266M116 252Q122 262 128 256M196 262Q190 274 184 270M184 260Q178 270 172 266" fill="none" stroke="#4a4e60" stroke-width=".9"/>` +
    `<path d="M106 264Q114 258 124 252M194 266Q182 266 170 264" fill="none" stroke="#fff" stroke-width=".7" stroke-opacity=".7"/>` +
    `<path d="M124 252L130 240M172 266L176 254" stroke="url(#${P}-ouro)" stroke-width="1.4"/>` +
    `<circle cx="92" cy="274" r="7" fill="url(#${P}-aco)" stroke="#2a2c38" stroke-width=".6"/><circle cx="208" cy="274" r="7" fill="url(#${P}-aco)" stroke="#2a2c38" stroke-width=".6"/>` +
    `<path d="${star8(92, 274, 4, 1.4, 8)}${star8(208, 274, 4, 1.4, 8)}" fill="url(#${P}-ouro)"/>`;
  // A espada: o pomo, o punho enrolado, a guarda de ouro de pontas, a lâmina acesa com os fios de luz.
  let wrap = '';
  for (let y = 218; y < 282; y += 4) wrap += `M146.4 ${y}L153.6 ${y + 2.4}`;
  const crack = bolt([150, 306], [150, 418], 9095, 14, 3);
  const espada =
    `<path d="${BLADE}" fill="#ffe9a0" opacity=".7" filter="url(#${P}-b6)"/>` +
    `<path d="${BLADE}" fill="url(#${P}-lamina)"/>` +
    `<path d="M139 298L131 307L139 313ZM161 298L169 307L161 313Z" fill="url(#${P}-lamina)"/>` +
    `<path d="M150 302V420" stroke="#fff" stroke-width="2.4" filter="url(#${P}-b1)"/>` +
    `<path d="${crack.trunk}" fill="none" stroke="#ffd24a" stroke-width="1"/><path d="${crack.branches}" fill="none" stroke="#ffe9a0" stroke-width=".6"/>` +
    `<path d="M146.4 216H153.6V284H146.4Z" fill="#1e1612"/><path d="${wrap}" stroke="#4a3a2e" stroke-width="1"/>` +
    `<circle cx="150" cy="211" r="5.4" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".6"/><path d="M150 204l1.6 -4h-3.2Z" fill="url(#${P}-ouro)"/>` +
    `<path d="M110 289Q118 280 131 284L150 276L169 284Q182 280 190 289Q184 295 171 294L150 302L129 294Q116 295 110 289Z" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".7"/>` +
    `<path d="M110 289L101 282M190 289L199 282M126 292L122 300M174 292L178 300" stroke="url(#${P}-ouro)" stroke-width="1.6" stroke-linecap="round"/>` +
    `<circle cx="150" cy="289" r="4" fill="url(#${P}-safira)" stroke="#3a2204" stroke-width=".6"/>`;
  // As luvas de couro, uma sobre a outra no punho, com os dedos fechados e os polegares por cima.
  const luva = (d: string, y: number): string =>
    `<path d="${d}" fill="url(#${P}-luva)"/>` +
    `<path d="M138 ${y + 4}H164M138 ${y + 9}H165M139 ${y + 14}H163" fill="none" stroke="#1a0e06" stroke-width="1"/>` +
    `<path d="M138 ${y + 3.4}H163M138 ${y + 8.4}H164" fill="none" stroke="#9a6a46" stroke-width=".5" stroke-opacity=".7"/>` +
    `<path d="M139 ${y}Q148 ${y - 5} 160 ${y - 1}" fill="none" stroke="#6a4630" stroke-width="3" stroke-linecap="round"/>`;
  const luvas = luva(FIST_LOW, 256) + luva(FIST, 233) + `<path d="M136 252Q150 256 164 252" fill="none" stroke="#1a0e06" stroke-width="1.2"/>`;
  // O cachecol branco enrolado.
  const cachecol =
    `<path d="${SCARF}" fill="url(#${P}-branco)"/>` +
    `<path d="M118 190Q150 180 182 190M114 200Q150 192 186 200M118 208Q150 202 182 208" fill="none" stroke="#8a867c" stroke-width="1.2" stroke-opacity=".7"/>` +
    `<path d="M120 186Q150 176 180 186" fill="none" stroke="#fff" stroke-width="1.4"/>`;
  // A cabeça: o cabelo prateado jogado para trás, o rosto duro e sereno, a cicatriz, a barba branca.
  const cabelo = (seed: number, a: Pt, b: Pt, dx: number, dy: number, n: number): string => strands(seed, n, a, b, dx, dy, 4);
  const cabeca =
    `<path d="${HAIR_BACK}" fill="url(#${P}-prata)"/>` +
    `<path d="${cabelo(9101, [122, 148], [128, 122], -3, 36, 10)}${cabelo(9102, [172, 122], [178, 148], 3, 36, 10)}" fill="none" stroke="#7a7c86" stroke-width=".7"/>` +
    `<path d="${FACE}" fill="url(#${P}-pele)"/>` +
    `<g clip-path="url(#${P}-rosto-clip)">` +
    `<ellipse cx="166" cy="146" rx="7" ry="26" fill="#5a3424" fill-opacity=".55" filter="url(#${P}-b3)"/>` +
    `<ellipse cx="143" cy="140" rx="5.4" ry="3.2" fill="#5a3424" fill-opacity=".45" filter="url(#${P}-b1)"/><ellipse cx="157" cy="140" rx="5.4" ry="3.2" fill="#5a3424" fill-opacity=".45" filter="url(#${P}-b1)"/>` +
    `<ellipse cx="141" cy="152" rx="4" ry="3" fill="#c0704a" fill-opacity=".25" filter="url(#${P}-b2)"/>` +
    `<path d="M142 124Q150 122 158 124M144 128Q150 126.6 156 128" fill="none" stroke="#8a5a40" stroke-width=".5" stroke-opacity=".7"/>` +
    `</g>` +
    // As sobrancelhas grossas, baixas no meio: o olhar duro.
    `<path d="M135.6 132.6L147 135.4L147 137.6L135.4 135.4Z" fill="#d8d8dc"/><path d="M164.4 132.6L153 135.4L153 137.6L164.6 135.4Z" fill="#d8d8dc"/>` +
    `<path d="M136 135.6L147 137.8M164 135.6L153 137.8" stroke="#3a2418" stroke-width=".6"/>` +
    `<path d="M139.4 140Q143 137.8 146.8 140.2Q143 141.8 139.4 140ZM160.6 140Q157 137.8 153.2 140.2Q157 141.8 160.6 140Z" fill="#f4f0e8"/>` +
    `<circle cx="143.4" cy="140" r="1.5" fill="#3a8ae8"/><circle cx="156.6" cy="140" r="1.5" fill="#3a8ae8"/><circle cx="143.4" cy="140" r=".6" fill="#0a1020"/><circle cx="156.6" cy="140" r=".6" fill="#0a1020"/>` +
    `<circle cx="143.9" cy="139.4" r=".35" fill="#fff"/><circle cx="157.1" cy="139.4" r=".35" fill="#fff"/>` +
    `<path d="M139.4 140Q143 137.8 146.8 140.2M160.6 140Q157 137.8 153.2 140.2" fill="none" stroke="#2a1810" stroke-width=".7"/>` +
    `<path d="M140 143.4Q143 144.6 146 143.6M160 143.4Q157 144.6 154 143.6M137 141.4L135.4 142.6M163 141.4L164.6 142.6" fill="none" stroke="#7a4a34" stroke-width=".45"/>` +
    // A cicatriz que corta a sobrancelha.
    `<path d="M138.4 127L145.6 147.4" stroke="#8a2a20" stroke-width="1.1" stroke-linecap="round"/><path d="M138.9 127L146 147" stroke="#e8a090" stroke-width=".4"/>` +
    `<path d="M150 140L147.8 153Q150 155 152.8 153.4" fill="none" stroke="#6a4030" stroke-width=".8"/><path d="M152.8 153.4Q155 152 154 148" fill="none" stroke="#6a4030" stroke-width=".5"/>` +
    // A barba e o bigode brancos.
    `<path d="M135 148Q136 166 143 173Q150 178 157 173Q164 166 165 148Q162 160 156 164Q150 166 144 164Q138 160 135 148Z" fill="url(#${P}-prata)"/>` +
    `<path d="${strands(9103, 14, [137, 158], [163, 158], 0, 14, 2)}" fill="none" stroke="#8a8c96" stroke-width=".5"/>` +
    `<path d="M142 158Q146 155 150 157Q154 155 158 158Q156 161.4 150 160.4Q144 161.4 142 158Z" fill="#eceef2" stroke="#8a8c96" stroke-width=".4"/>` +
    `<path d="M145.4 163.2Q150 162 154.6 163.2" fill="none" stroke="#6a3a2a" stroke-width=".8"/>` +
    // O cabelo da frente, jogado para trás, e as mechas soltas.
    `<path d="M133 134Q128 106 150 101Q172 106 167 134Q164 122 157 118Q150 116 143 118Q136 122 133 134Z" fill="url(#${P}-prata)"/>` +
    `<path d="M140 119Q138 110 146 103M146 117Q146 108 152 102M154 117Q156 108 160 104M160 120Q164 112 166 110M136 126Q132 114 140 106M164 126Q168 116 164 108" fill="none" stroke="#8a8c96" stroke-width=".6"/>` +
    `<path d="M143 118Q142 108 150 102M157 118Q158 110 154 103" fill="none" stroke="#fff" stroke-width=".7"/>`;

  // Os brilhos das placas: o aço polido sob o sol de trás.
  const brilhos =
    `<g clip-path="url(#${P}-placas-clip)">` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-aco-tex)" opacity=".16"/>` +
    `<ellipse cx="86" cy="194" rx="14" ry="6" fill="#fff" fill-opacity=".7" filter="url(#${P}-b2)"/><ellipse cx="214" cy="194" rx="14" ry="6" fill="#fff" fill-opacity=".6" filter="url(#${P}-b2)"/>` +
    `<ellipse cx="128" cy="232" rx="10" ry="22" fill="#fff" fill-opacity=".35" filter="url(#${P}-b3)"/><ellipse cx="174" cy="240" rx="8" ry="20" fill="#2a2c38" fill-opacity=".35" filter="url(#${P}-b3)"/>` +
    `</g>`;

  const corpo = capa + pernas + tabardo + tassetes + cinto + bracos + peito + ombros + cachecol + cabeca + antebracos + espada + luvas + brilhos;
  const luz =
    `<g mask="url(#${P}-recorte)">${piecesFill(PIECES, '#fff0c0')}</g>` +
    `<path d="M124 140Q116 108 140 98Q150 94 160 98Q184 108 176 140" fill="none" stroke="#fffbe8" stroke-width="1.8" stroke-opacity=".9" filter="url(#${P}-b1)"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, luz);

  // ---- efeitos: as brasas no vento, o pó de ouro e os brilhos no aço e na lâmina
  const embers = sparks(9105, 34, 150, 260, 150, 170, -60, [3, 8], 40);
  const primeiroPlano = calmShade(`${P}-calmo`, '#14161c', 0.5);
  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    sparkLayer(embers, '#ffa040', '#fff0c0', `${P}-b2`, 0.7) +
    `<g filter="url(#${P}-b3)">${bokeh(9106, 16, 20, 200, 280, 400, ['#ffd890', '#fff6d8'], 2, 7, 0.3)}</g>` +
    `<g fill="#fff0c8">${motes(9107, 50, 150, 230, 140, 160, 0.3, 0.9)}</g>` +
    `<path d="${glints(9108, 5, 150, 330, 10, 80, 2.4, 5)}${glints(9109, 4, 150, 220, 70, 30, 1.6, 3.4)}" fill="#fff"/>` +
    `</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const paladino: CardSpec = {
  deck: 'humano',
  file: '09-paladino',
  key: '09',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'Um paladino veterano de cabelo prateado e cicatriz, armadura de prata com sóis de ouro e capa branca, com as duas mãos na espada acesa de ponta para baixo, diante do sol.',
  draw,
};
