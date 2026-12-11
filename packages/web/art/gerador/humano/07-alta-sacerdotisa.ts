/**
 * Humano 7, a Alta Sacerdotisa (faixa 3). De frente, serena, sob o arco de pedra de um templo: o cabelo platinado longo descendo e
 * soprado para o lado, a coroa fina de ouro na testa e, atrás da cabeça, a auréola em disco de ouro com os raios finos. O corpete de ouro
 * cravejado, o vestido de véus de marfim e ouro, translúcido, abrindo em leque até o chão, e as mangas de véu soltas no ar. A mão esquerda
 * segura o cajado alto de ouro com o orbe-sol aceso no topo; a direita repousa na cintura, segurando a ponta do véu. Atrás, as colunas
 * do templo e a luz quente que entra pelo arco, com o pó de ouro no ar. Família de cor: ouro, marfim e platina sobre a pedra quente.
 */
import { between, blurs, f, group, motes, piecesFill, rimMaskPieces, rng, star8, tube, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { bokeh, calmShade, glints, grain, silhouette, sparkLayer, sparks } from './comum.ts';

const P = 'h07';
const HALO = [150, 128] as const;
const ORB = [216, 150] as const;

const HAIR_BACK = 'M132 116Q126 96 150 92Q174 96 168 116Q182 150 184 200Q190 250 200 292Q176 300 166 284Q160 240 158 200L142 200Q140 240 132 286Q118 298 104 288Q114 250 116 200Q118 150 132 116Z';
const FACE = 'M139 124Q139 106 150 104Q161 106 161 124Q161 142 150 150Q139 142 139 124Z';
const NECK = 'M145 144L155 144L157 166L143 166Z';
const SHOULDERS = 'M118 182Q118 166 140 162L160 162Q182 166 182 182L176 190L124 190Z';
const BODICE = 'M126 178Q138 172 150 182Q162 172 174 178Q178 200 166 222Q158 236 150 246Q142 236 134 222Q122 200 126 178Z';
const SKIRT = 'M134 222Q150 240 166 222Q196 282 236 336Q264 380 282 418Q250 410 222 422Q190 412 160 424Q128 412 96 424Q64 412 22 420Q40 380 68 336Q106 282 134 222Z';
const ARM_L: readonly Pt[] = [
  [126, 174],
  [110, 206],
  [126, 238],
];
const ARM_R: readonly Pt[] = [
  [174, 174],
  [196, 200],
  [210, 222],
];
const UPPER_L = tube(ARM_L, 7, 5.4);
const UPPER_R = tube(ARM_R, 7, 5.4);
const HAND_L = 'M122 234Q128 230 134 236Q136 244 128 246Q120 244 122 234Z';
const HAND_R = 'M206 216Q214 212 222 218Q224 228 214 230Q206 228 206 216Z';
const SLEEVE_L = 'M114 196Q100 228 86 266Q78 294 82 320Q96 294 108 270Q120 248 124 228Z';
const SLEEVE_R = 'M192 192Q214 220 228 256Q236 284 236 308Q222 284 208 262Q196 240 188 220Z';

const PIECES = [HAIR_BACK, FACE, NECK, SHOULDERS, BODICE, SKIRT, UPPER_L, UPPER_R, HAND_L, HAND_R, SLEEVE_L, SLEEVE_R];

/** Uma mecha comprida: começa no alto da cabeça e desce ondulando, levada para o lado por `drift`. */
function lock(x0: number, y0: number, len: number, drift: number, wave: number, phase: number): string {
  let d = `M${f(x0)} ${f(y0)}`;
  for (let k = 1; k <= 10; k++) {
    const t = k / 10;
    const x = x0 + drift * t * t + Math.sin(t * Math.PI * 2 + phase) * wave * t;
    const y = y0 + len * t;
    d += `L${f(x)} ${f(y)}`;
  }
  return d;
}

function draw() {
  const r = rng(707);
  const [hx, hy] = HALO;
  const [ox, oy] = ORB;

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, 0, -2.4)}
${silhouette(`${P}-silhueta`, PIECES)}
${grain(`${P}-pedra-tex`, 0.06, 0.09, 71, 1.4)}
${grain(`${P}-veu-tex`, 0.02, 0.4, 72, 1)}
<linearGradient id="${P}-fundo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e140c"/><stop offset=".4" stop-color="#5a3c20"/><stop offset=".75" stop-color="#a07444"/><stop offset="1" stop-color="#3a2614"/></linearGradient>
<radialGradient id="${P}-luz" gradientUnits="userSpaceOnUse" cx="${hx}" cy="${hy + 30}" r="200"><stop offset="0" stop-color="#fff4d0" stop-opacity=".9"/><stop offset=".35" stop-color="#ffd890" stop-opacity=".45"/><stop offset="1" stop-color="#ffd890" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-pedra" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2a1a"/><stop offset=".4" stop-color="#8a6a46"/><stop offset=".7" stop-color="#c8a478"/><stop offset="1" stop-color="#4a3420"/></linearGradient>
<radialGradient id="${P}-disco" gradientUnits="userSpaceOnUse" cx="${hx}" cy="${hy}" r="66"><stop offset="0" stop-color="#fffbe8"/><stop offset=".55" stop-color="#ffe49a"/><stop offset=".85" stop-color="#f0b448"/><stop offset="1" stop-color="#b87a1c"/></radialGradient>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8d0"/><stop offset=".3" stop-color="#ffd870"/><stop offset=".65" stop-color="#b8821c"/><stop offset="1" stop-color="#4a2c06"/></linearGradient>
<linearGradient id="${P}-cabelo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#ece6d8"/><stop offset=".8" stop-color="#b8ae9c"/><stop offset="1" stop-color="#7a7060"/></linearGradient>
<linearGradient id="${P}-pele" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde4cc"/><stop offset=".55" stop-color="#e8b894"/><stop offset="1" stop-color="#a87050"/></linearGradient>
<linearGradient id="${P}-saia" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4d8"/><stop offset=".35" stop-color="#f0d498"/><stop offset=".75" stop-color="#d0a458"/><stop offset="1" stop-color="#8a6024"/></linearGradient>
<linearGradient id="${P}-veu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf4"/><stop offset=".6" stop-color="#f4e4b8"/><stop offset="1" stop-color="#d8b870" stop-opacity=".3"/></linearGradient>
<radialGradient id="${P}-orbe" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#fff0b0"/><stop offset=".8" stop-color="#ffb830"/><stop offset="1" stop-color="#c86a10"/></radialGradient>
<radialGradient id="${P}-orbe-luz" gradientUnits="userSpaceOnUse" cx="${ox}" cy="${oy}" r="60"><stop offset="0" stop-color="#fff6c8"/><stop offset=".3" stop-color="#ffd870" stop-opacity=".6"/><stop offset="1" stop-color="#ffb030" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-rubi" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd0d0"/><stop offset=".35" stop-color="#e02040"/><stop offset="1" stop-color="#3a0010"/></radialGradient>
<radialGradient id="${P}-safira" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e0eaff"/><stop offset=".35" stop-color="#3a6ae8"/><stop offset="1" stop-color="#040a3a"/></radialGradient>
<clipPath id="${P}-saia-clip"><path d="${SKIRT}"/></clipPath>
<clipPath id="${P}-corpete-clip"><path d="${BODICE}"/></clipPath>
<clipPath id="${P}-rosto-clip"><path d="${FACE}"/></clipPath>`;

  // ---- fundo: a nave do templo, as colunas, o arco de pedra e a luz que entra
  let colsFar = '';
  for (const x of [70, 104, 196, 230]) {
    colsFar += `<rect x="${x - 7}" y="150" width="14" height="250" fill="url(#${P}-pedra)" opacity=".45"/><rect x="${x - 10}" y="146" width="20" height="6" fill="#c8a478" opacity=".4"/>`;
  }
  let flutes = '';
  for (const x0 of [16, 254]) for (let k = 1; k < 6; k++) flutes += `M${x0 + k * 5} 150V420`;
  let rays = '';
  for (let i = 0; i < 7; i++) {
    const x = between(r, 90, 210);
    const w = between(r, 8, 20);
    rays += `M${f(x - w / 2)} 40L${f(x + w / 2)} 40L${f(x + w * 1.6 + 40)} 420L${f(x - w + 40)} 420Z`;
  }
  // O arco de pedra: a moldura com o vão aberto no meio, as colunas caneladas e os capitéis.
  const arch =
    `<path d="M0 0H300V420H286V150Q286 40 150 30Q14 40 14 150V420H0Z" fill="url(#${P}-pedra)"/>` +
    `<path d="M0 0H300V420H286V150Q286 40 150 30Q14 40 14 150V420H0Z" fill="#000" filter="url(#${P}-pedra-tex)" opacity=".35"/>` +
    `<path d="M44 420V156Q44 64 150 56Q256 64 256 156V420" fill="none" stroke="#2a1c10" stroke-width="2" stroke-opacity=".7"/>` +
    `<path d="M14 150Q14 40 150 30Q286 40 286 150" fill="none" stroke="#e8c890" stroke-width="1.2" stroke-opacity=".7"/>` +
    `<path d="M24 150Q24 50 150 40Q276 50 276 150" fill="none" stroke="#2a1c10" stroke-width="1" stroke-opacity=".5"/>` +
    `<path d="${flutes}" stroke="#2a1c10" stroke-width=".8" stroke-opacity=".5"/>` +
    `<rect x="10" y="144" width="40" height="10" fill="#8a6a46"/><rect x="250" y="144" width="40" height="10" fill="#8a6a46"/>` +
    `<path d="M10 144H50M250 144H290" stroke="#f0d4a0" stroke-width=".8"/>`;
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-fundo)"/>` +
    colsFar +
    `<path d="M40 380H260L276 400H24Z" fill="#c8a070" opacity=".5"/><path d="M24 400H276L290 420H10Z" fill="#a07c50" opacity=".55"/>` +
    `<rect width="300" height="420" fill="url(#${P}-luz)"/>` +
    `<path d="${rays}" fill="#fff0c8" opacity=".14" filter="url(#${P}-b6)"/>` +
    arch;
  // A auréola: o disco de ouro, os anéis, os raios finos e as contas.
  let fine = '';
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const r1 = i % 4 === 0 ? 66 : i % 2 === 0 ? 60 : 54;
    fine += `M${f(hx + Math.cos(a) * 40)} ${f(hy + Math.sin(a) * 40)}L${f(hx + Math.cos(a) * r1)} ${f(hy + Math.sin(a) * r1)}`;
  }
  let beads = '';
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    beads += `M${f(hx + Math.cos(a) * 70 + 1.4)} ${f(hy + Math.sin(a) * 70)}a1.4 1.4 0 1 0 -2.8 0a1.4 1.4 0 1 0 2.8 0`;
  }
  const halo =
    `<circle cx="${hx}" cy="${hy}" r="90" fill="#ffe8a0" fill-opacity=".45" filter="url(#${P}-b12)"/>` +
    `<circle cx="${hx}" cy="${hy}" r="66" fill="url(#${P}-disco)"/>` +
    `<path d="${fine}" stroke="#b07818" stroke-width=".6" stroke-opacity=".75"/>` +
    `<g fill="none" stroke="#8a5a10"><circle cx="${hx}" cy="${hy}" r="66" stroke-width="1.4"/><circle cx="${hx}" cy="${hy}" r="40" stroke-width=".8" stroke-opacity=".6"/></g>` +
    `<circle cx="${hx}" cy="${hy}" r="66" fill="none" stroke="#fff6d0" stroke-width=".6" transform="translate(-.8 -.8)"/>` +
    `<path d="${beads}" fill="url(#${P}-ouro)"/>` +
    `<circle cx="${hx}" cy="${hy}" r="76" fill="none" stroke="#ffd870" stroke-width=".7" stroke-opacity=".7" stroke-dasharray="2 3"/>`;
  const fundoMeio = halo + `<rect width="300" height="420" fill="#1a120a" fill-opacity=".82" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a sacerdotisa
  const sombra = `<g filter="url(#${P}-b6)" fill="#2a1406" fill-opacity=".45">${piecesFill(PIECES, '#000')}</g>`;
  // O cabelo de trás, com as mechas finas soltas e sopradas para o lado.
  let locks = '';
  for (let i = 0; i < 18; i++) {
    const left = i % 2 === 0;
    const x0 = left ? between(r, 120, 140) : between(r, 160, 180);
    locks += lock(x0, between(r, 120, 150), between(r, 110, 160), left ? between(r, -16, 2) : between(r, 6, 26), between(r, 4, 8), between(r, 0, 6));
  }
  let flyaway = '';
  for (let i = 0; i < 5; i++) flyaway += lock(between(r, 170, 184), between(r, 160, 220), between(r, 50, 90), between(r, 22, 40), between(r, 5, 9), between(r, 0, 6));
  const cabeloTras =
    `<path d="${HAIR_BACK}" fill="url(#${P}-cabelo)"/>` +
    `<path d="${locks}" fill="none" stroke="#9a9080" stroke-width=".5" stroke-opacity=".45"/>` +
    `<path d="${locks}" fill="none" stroke="#fff" stroke-width=".4" stroke-opacity=".5" transform="translate(1 0)"/>` +
    `<path d="${flyaway}" fill="none" stroke="#f4eee0" stroke-width=".8" stroke-opacity=".55" stroke-linecap="round"/>`;
  // As mangas de véu, translúcidas, com a barra de ouro.
  const mangas =
    `<path d="${SLEEVE_L}" fill="url(#${P}-veu)" fill-opacity=".55"/><path d="${SLEEVE_R}" fill="url(#${P}-veu)" fill-opacity=".55"/>` +
    `<path d="M86 266Q78 294 82 320M228 256Q236 284 236 308" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.4"/>` +
    `<path d="M114 210Q102 240 92 286M196 206Q212 230 224 270" fill="none" stroke="#fff" stroke-width="1" stroke-opacity=".6"/>`;
  // O vestido: a saia de véus em leque, translúcida, com as pregas, a faixa de ouro e a barra bordada.
  let folds = '';
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const xb = 40 + t * 226;
    folds += `M${f(140 + t * 20)} 236C${f(140 + t * 20 + between(r, -10, 10))} 300 ${f(xb + between(r, -16, 16))} 340 ${f(xb)} 424`;
  }
  let hem = '';
  for (let x = 34; x < 272; x += 9) hem += `M${x} 412l4.5 -5l4.5 5`;
  const saia =
    `<path d="${SKIRT}" fill="url(#${P}-saia)" fill-opacity=".82"/>` +
    `<g clip-path="url(#${P}-saia-clip)">` +
    `<path d="${folds}" fill="none" stroke="#8a6024" stroke-width="3" stroke-opacity=".35" filter="url(#${P}-b2)"/>` +
    `<path d="${folds}" fill="none" stroke="#fff8e0" stroke-width="1.4" stroke-opacity=".3" transform="translate(3 0)" filter="url(#${P}-b05)"/>` +
    `<path d="M150 244Q144 330 150 424" fill="none" stroke="url(#${P}-ouro)" stroke-width="4"/>` +
    `<path d="M150 244Q144 330 150 424" fill="none" stroke="#fff6d0" stroke-width=".8"/>` +
    `<path d="M140 228Q120 320 70 424M160 228Q190 320 236 424" fill="none" stroke="#fffdf4" stroke-width="9" stroke-opacity=".3" filter="url(#${P}-b3)"/>` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-veu-tex)" opacity=".25"/>` +
    `<path d="M22 410Q64 402 96 414Q128 402 160 414Q190 402 222 412Q250 400 282 408V424H22Z" fill="url(#${P}-ouro)" opacity=".85"/>` +
    `<path d="${hem}" fill="none" stroke="#5a3a08" stroke-width=".6" transform="translate(0 8)"/>` +
    `</g>` +
    // O véu de cima, transparente, mais largo, que deixa ver a saia.
    `<path d="M132 226Q100 300 46 424L84 424Q118 320 142 236Z" fill="#fffdf4" fill-opacity=".28"/>` +
    `<path d="M168 226Q204 300 260 424L222 424Q184 320 158 236Z" fill="#fffdf4" fill-opacity=".28"/>`;
  // Os braços, os braceletes e a mão que segura a ponta do véu.
  const bracos =
    `<path d="${UPPER_L}" fill="url(#${P}-pele)"/><path d="${UPPER_R}" fill="url(#${P}-pele)"/>` +
    `<path d="M110 200L116 200M112 206L118 206M190 196L196 192M194 202L200 198" stroke="url(#${P}-ouro)" stroke-width="2"/>` +
    `<path d="${HAND_L}" fill="url(#${P}-pele)"/>` +
    `<path d="M126 238Q118 270 114 300" fill="none" stroke="#fffdf4" stroke-width="2.2" stroke-opacity=".8"/>`;
  // O corpete de ouro cravejado.
  // Filigrana: volutas que descem dos dois lados até a ponta da cintura.
  let filig = '';
  for (const s of [-1, 1]) {
    const x = (v: number): number => 150 + s * v;
    filig += `M${x(4)} 196Q${x(18)} 190 ${x(20)} 200Q${x(20)} 208 ${x(12)} 206M${x(4)} 214Q${x(16)} 212 ${x(14)} 222Q${x(10)} 228 ${x(6)} 224M${x(2)} 232Q${x(8)} 232 ${x(6)} 238`;
  }
  const corpete =
    `<path d="${NECK}" fill="url(#${P}-pele)"/>` +
    `<path d="${SHOULDERS}" fill="url(#${P}-pele)"/>` +
    `<path d="M138 166Q150 176 162 166" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.6"/><path d="M150 173l2.4 3.4l-2.4 3.4l-2.4 -3.4Z" fill="url(#${P}-rubi)"/>` +
    `<path d="M120 178Q124 186 128 184M180 178Q176 186 172 184" fill="none" stroke="#a87050" stroke-width=".6"/>` +
    `<path d="${BODICE}" fill="url(#${P}-ouro)"/>` +
    `<g clip-path="url(#${P}-corpete-clip)">` +
    `<path d="${filig}" fill="none" stroke="#5a3a08" stroke-width=".7"/>` +
    `<path d="M150 182V246" stroke="#5a3a08" stroke-width=".8"/>` +
    `<ellipse cx="136" cy="186" rx="10" ry="16" fill="#fff6d0" fill-opacity=".35" filter="url(#${P}-b2)"/>` +
    `</g>` +
    `<path d="${BODICE}" fill="none" stroke="#5a3a08" stroke-width=".8"/>` +
    `<path d="${star8(150, 192, 7, 2.4, 8)}" fill="url(#${P}-ouro)" stroke="#5a3a08" stroke-width=".5"/>` +
    `<circle cx="150" cy="192" r="3" fill="url(#${P}-rubi)"/>` +
    `<circle cx="137" cy="190" r="1.6" fill="url(#${P}-safira)"/><circle cx="163" cy="190" r="1.6" fill="url(#${P}-safira)"/>` +
    `<circle cx="150" cy="214" r="2.2" fill="url(#${P}-rubi)"/><circle cx="150" cy="232" r="1.6" fill="url(#${P}-safira)"/><circle cx="142" cy="204" r="1" fill="#fff"/><circle cx="158" cy="204" r="1" fill="#fff"/>` +
    `<path d="M126 178Q138 172 150 182Q162 172 174 178" fill="none" stroke="#fff6d0" stroke-width=".9"/>`;
  // O rosto: sereno, de olhar doce.
  const rosto =
    `<path d="${FACE}" fill="url(#${P}-pele)"/>` +
    `<g clip-path="url(#${P}-rosto-clip)">` +
    `<ellipse cx="160" cy="130" rx="5" ry="20" fill="#a06048" fill-opacity=".35" filter="url(#${P}-b3)"/>` +
    `<ellipse cx="143" cy="134" rx="4" ry="2.6" fill="#f08070" fill-opacity=".3" filter="url(#${P}-b2)"/><ellipse cx="157" cy="134" rx="4" ry="2.6" fill="#f08070" fill-opacity=".3" filter="url(#${P}-b2)"/>` +
    `</g>` +
    `<path d="M140.4 120Q144 117.4 147.6 119.6M159.6 120Q156 117.4 152.4 119.6" fill="none" stroke="#a08a6a" stroke-width=".8"/>` +
    `<path d="M141 125.4Q144 123.4 147 125.4Q144 127 141 125.4ZM159 125.4Q156 123.4 153 125.4Q156 127 159 125.4Z" fill="#fbf6ee"/>` +
    `<circle cx="144" cy="125.4" r="1.3" fill="#5a8ac8"/><circle cx="156" cy="125.4" r="1.3" fill="#5a8ac8"/><circle cx="144" cy="125.4" r=".55" fill="#0a1020"/><circle cx="156" cy="125.4" r=".55" fill="#0a1020"/>` +
    `<circle cx="144.4" cy="124.9" r=".3" fill="#fff"/><circle cx="156.4" cy="124.9" r=".3" fill="#fff"/>` +
    `<path d="M140.6 125.6Q144 122.8 147.4 125.2M159.4 125.6Q156 122.8 152.6 125.2" fill="none" stroke="#3a2418" stroke-width=".9"/>` +
    `<path d="M140 124.4L138.8 123.4M160 124.4L161.2 123.4" stroke="#3a2418" stroke-width=".5"/>` +
    `<path d="M150 131L148.8 136Q150 137.4 151.6 136.4" fill="none" stroke="#b07a5a" stroke-width=".6"/>` +
    `<path d="M146 141.6Q150 140.4 154 141.6Q150 144.6 146 141.6Z" fill="#c8645a"/><path d="M146 141.6Q150 142.4 154 141.6" fill="none" stroke="#7a3428" stroke-width=".5"/>` +
    `<path d="M147.6 141.2Q150 140.6 152.4 141.2" fill="none" stroke="#f0a090" stroke-width=".4"/>`;
  // O cabelo da frente, repartido, descendo pelos ombros, e a coroa fina com as pontas e as gemas.
  const frente =
    `<path d="M150 103Q136 104 136 122Q132 150 128 176Q124 210 116 232Q112 200 118 166Q122 120 150 100Z" fill="url(#${P}-cabelo)"/>` +
    `<path d="M150 103Q164 104 164 122Q168 150 172 180Q176 214 186 236Q190 200 184 162Q178 120 150 100Z" fill="url(#${P}-cabelo)"/>` +
    `<path d="M137 112Q133 140 129 176Q125 200 120 222M139 110Q136 134 133 170M163 112Q167 140 171 176Q175 204 182 226M161 110Q164 134 167 170" fill="none" stroke="#9a9080" stroke-width=".6"/>` +
    `<path d="M138 112Q134 138 131 168M162 112Q166 138 169 172" fill="none" stroke="#fff" stroke-width=".7"/>` +
    `<path d="M136 108Q150 100 164 108L163 112Q150 105 137 112Z" fill="url(#${P}-ouro)" stroke="#5a3a08" stroke-width=".5"/>` +
    `<path d="M140 106L142 96L144 104M147 103L150 90L153 103M156 104L158 96L160 106" fill="url(#${P}-ouro)" stroke="#5a3a08" stroke-width=".5"/>` +
    `<circle cx="150" cy="89" r="1.8" fill="url(#${P}-ouro)"/><circle cx="142" cy="95" r="1.2" fill="url(#${P}-ouro)"/><circle cx="158" cy="95" r="1.2" fill="url(#${P}-ouro)"/>` +
    `<path d="M150 99.4l2 3l-2 3l-2 -3Z" fill="url(#${P}-safira)"/>`;
  // O cajado de ouro com o orbe-sol, e a mão que o segura.
  let orbRays = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const len = i % 2 === 0 ? 30 : 20;
    orbRays += `M${f(ox + Math.cos(a - 0.08) * 13)} ${f(oy + Math.sin(a - 0.08) * 13)}L${f(ox + Math.cos(a) * len)} ${f(oy + Math.sin(a) * len)}L${f(ox + Math.cos(a + 0.08) * 13)} ${f(oy + Math.sin(a + 0.08) * 13)}Z`;
  }
  const cajado =
    `<circle cx="${ox}" cy="${oy}" r="60" fill="url(#${P}-orbe-luz)"/>` +
    `<path d="M${ox - 2} 178H${ox + 2}L${ox + 3} 424H${ox - 3}Z" fill="url(#${P}-ouro)"/>` +
    `<path d="M${ox - 0.6} 180V424" stroke="#fff6d0" stroke-width=".6"/>` +
    `<path d="M${ox - 6} 250h12M${ox - 5} 256h10M${ox - 5} 320h10" stroke="url(#${P}-ouro)" stroke-width="2.4"/>` +
    // A coroa do cajado que abraça o orbe: duas volutas e a ponta.
    `<path d="M${ox} 182Q${ox - 22} 176 ${ox - 18} 154Q${ox - 16} 140 ${ox - 6} 134M${ox} 182Q${ox + 22} 176 ${ox + 18} 154Q${ox + 16} 140 ${ox + 6} 134" fill="none" stroke="url(#${P}-ouro)" stroke-width="2.6"/>` +
    `<path d="${orbRays}" fill="#ffe49a" opacity=".85"/>` +
    `<circle cx="${ox}" cy="${oy}" r="16" fill="#fff6c8" filter="url(#${P}-b3)"/>` +
    `<circle cx="${ox}" cy="${oy}" r="11" fill="url(#${P}-orbe)"/>` +
    `<path d="M${ox} 128l2 5h-4Z" fill="url(#${P}-ouro)"/>` +
    `<path d="${HAND_R}" fill="url(#${P}-pele)"/>` +
    `<path d="M208 220Q215 218 221 222M208 224Q215 222 222 226" fill="none" stroke="#a87050" stroke-width=".6"/>`;

  const corpo = cabeloTras + mangas + saia + bracos + corpete + rosto + frente + cajado;
  const luz =
    `<g mask="url(#${P}-recorte)">${piecesFill(PIECES, '#fff4d0')}</g>` +
    `<path d="M132 116Q126 96 150 92Q174 96 168 116" fill="none" stroke="#fffbe8" stroke-width="1.6" stroke-opacity=".9" filter="url(#${P}-b1)"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, luz);

  // ---- efeitos: o pó de ouro subindo, as fagulhas do orbe e os brilhos
  const fagulhas = sparks(7071, 24, ox, oy + 20, 44, 50, -90, [2, 6], 70);
  const primeiroPlano = calmShade(`${P}-calmo`, '#1a120a', 0.5);
  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    sparkLayer(fagulhas, '#ffc860', '#fff6d0', `${P}-b2`, 0.6) +
    `<g filter="url(#${P}-b3)">${bokeh(7072, 20, 20, 150, 280, 400, ['#ffe0a0', '#fff6d8'], 2, 8, 0.3)}</g>` +
    `<g fill="#fff0c8">${motes(7073, 70, 150, 260, 140, 170, 0.3, 1)}</g>` +
    `<path d="${glints(7074, 6, 150, 200, 30, 40, 2, 4)}${glints(7075, 4, ox, oy, 26, 26, 2.4, 5)}${glints(7076, 4, 150, 330, 90, 60, 1.6, 3.4)}" fill="#fff"/>` +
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
  about: 'Uma alta sacerdotisa de cabelo platinado e coroa fina, diante da auréola de ouro, com o vestido de véus translúcidos e o cajado de orbe-sol, sob o arco de um templo.',
  draw,
};
