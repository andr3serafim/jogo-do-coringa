/**
 * Humano 3, o Arqueiro (faixa 1). Em três quartos, virado para a direita, no instante antes do disparo: o arco longo escuro todo vergado, a
 * flecha apontada para fora da carta e a corda puxada até o queixo. O capuz azul cobre a cabeça e avança sobre a testa: o rosto some na
 * sombra, só a ponta da barba pega luz. A capa e o cachecol azuis batendo no vento para trás, a armadura cinza-chumbo com os filetes de
 * ouro, a ombreira, a braçadeira de couro no braço do arco, a luva na mão da corda, o cinto com a bolsa e a aljava nas costas. Atrás, a
 * planície cinza na névoa, as colinas apagadas, as folhas e o pó levados pelo vento. Família de cor: azul e chumbo com o ouro, sobre o
 * cinza.
 */
import { between, blurs, f, group, motes, piecesFill, rimMaskPieces, rng, tube, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { bokeh, calmShade, glints, grain, silhouette } from './comum.ts';

const P = 'h03';
const NOCK = [138, 178] as const;
const GRIP = [232, 188] as const;
const TIP_TOP = [214, 120] as const;
const TIP_BOT = [214, 280] as const;

const CLOAK = 'M106 188Q74 200 50 260Q30 320 18 424L144 424Q138 360 132 300Q120 240 112 204Z';
const TAIL = 'M110 184Q80 176 46 190Q30 196 14 192Q30 204 50 204Q80 204 104 198Z';
const QUIVER = 'M74 150L88 144L118 254L104 260Z';
const LEG_BACK = 'M110 288Q100 320 99 354Q94 388 84 420L106 420Q112 392 116 362Q122 330 130 296Z';
const LEG_FRONT = 'M138 290Q160 314 167 350Q171 386 176 420L154 420Q152 392 150 364Q142 330 126 300Z';
const TORSO = 'M102 196Q132 184 166 192Q172 216 167 242Q162 266 163 292L109 294Q107 266 104 242Q98 218 102 196Z';
const BREASTPLATE = 'M104 198Q132 187 165 194Q169 220 162 244Q134 252 108 247Q100 222 104 198Z';
const PAULDRON = 'M150 190Q170 178 186 192Q186 208 174 214Q160 212 150 204Z';
const ARM_BOW: readonly Pt[] = [
  [168, 198],
  [200, 194],
  [228, 190],
];
const ARM_UP: readonly Pt[] = [
  [108, 200],
  [96, 186],
  [82, 176],
];
const ARM_FORE: readonly Pt[] = [
  [82, 176],
  [110, 176],
  [136, 178],
];
const BOW_ARM = tube(ARM_BOW, 8.5, 6.5);
const UPPER = tube(ARM_UP, 9, 8);
const FORE = tube(ARM_FORE, 8, 6.4);
const FACE = 'M121 140Q122 126 135 123Q147 124 150 138L153 149L149 151L150 158Q147 168 139 172Q127 173 121 163Q117 152 121 140Z';
const HOOD = 'M106 176Q98 146 108 122Q122 100 148 102Q166 106 170 130L166 133Q160 138 156 148Q152 160 154 172Q150 180 142 182Z';
const SCARF = 'M110 180Q134 170 160 180Q164 194 152 200Q130 202 112 196Z';
const FIST_BOW = 'M224 182Q232 178 240 184Q242 194 236 198Q226 200 222 194Z';
const FIST_DRAW = 'M130 172Q138 168 146 174Q148 184 140 188Q130 188 128 180Z';

const PIECES = [CLOAK, TAIL, QUIVER, LEG_BACK, LEG_FRONT, TORSO, PAULDRON, BOW_ARM, UPPER, FORE, HOOD, SCARF, FIST_BOW, FIST_DRAW];

/** O arco vergado: os dois braços curvos da empunhadura às pontas, com a ponta virando para fora (o recurvo). */
function bowLimb(tip: readonly [number, number], dir: 1 | -1): string {
  const [gx, gy] = GRIP;
  const [tx, ty] = tip;
  const outer = `M${gx + 3} ${gy}C${gx + 12} ${gy + dir * 40} ${tx + 22} ${ty - dir * 30} ${tx + 5} ${ty}`;
  const inner = `L${tx} ${ty + dir * 1}C${tx + 16} ${ty - dir * 28} ${gx + 5} ${gy + dir * 40} ${gx - 3} ${gy}Z`;
  return outer + inner;
}

function draw() {
  const r = rng(303);
  const [nx, ny] = NOCK;
  const [gx, gy] = GRIP;

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, -2, 0.6)}
${silhouette(`${P}-silhueta`, PIECES)}
${grain(`${P}-pano-tex`, 0.06, 0.5, 31, 1.1)}
${grain(`${P}-aco-tex`, 1.4, 0.3, 32, 1)}
${grain(`${P}-nevoa-tex`, 0.012, 0.04, 33, 1.6, [1, 1, 1], 4)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3e44"/><stop offset=".5" stop-color="#8a8e92"/><stop offset=".8" stop-color="#a8aaa8"/><stop offset="1" stop-color="#4a4a48"/></linearGradient>
<radialGradient id="${P}-luz" gradientUnits="userSpaceOnUse" cx="190" cy="170" r="190"><stop offset="0" stop-color="#f4f2ea" stop-opacity=".7"/><stop offset="1" stop-color="#f4f2ea" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-azul" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a8ad8"/><stop offset=".45" stop-color="#2a4ea0"/><stop offset="1" stop-color="#0c1838"/></linearGradient>
<linearGradient id="${P}-azul-capa" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a62b8"/><stop offset=".5" stop-color="#1e3a80"/><stop offset="1" stop-color="#0a1430"/></linearGradient>
<linearGradient id="${P}-chumbo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a8e9a"/><stop offset=".4" stop-color="#4a4e5a"/><stop offset="1" stop-color="#16181e"/></linearGradient>
<linearGradient id="${P}-aco" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8eaf0"/><stop offset=".4" stop-color="#9a9eaa"/><stop offset="1" stop-color="#2a2c34"/></linearGradient>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c0"/><stop offset=".35" stop-color="#e8c060"/><stop offset=".7" stop-color="#9a6a18"/><stop offset="1" stop-color="#3a2204"/></linearGradient>
<linearGradient id="${P}-couro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a5a34"/><stop offset=".5" stop-color="#5a3820"/><stop offset="1" stop-color="#22140a"/></linearGradient>
<linearGradient id="${P}-pele" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a40"/><stop offset=".5" stop-color="#d0a080"/><stop offset="1" stop-color="#f0c8a8"/></linearGradient>
<linearGradient id="${P}-cabelo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a5a30"/><stop offset=".5" stop-color="#5a3418"/><stop offset="1" stop-color="#22120a"/></linearGradient>
<linearGradient id="${P}-arco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2a22"/><stop offset=".5" stop-color="#1a120e"/><stop offset="1" stop-color="#4a3a30"/></linearGradient>
<linearGradient id="${P}-calca" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a2c34"/><stop offset="1" stop-color="#101116"/></linearGradient>
<clipPath id="${P}-capa-clip"><path d="${CLOAK}"/></clipPath>
<clipPath id="${P}-tronco-clip"><path d="${TORSO}"/></clipPath>
<clipPath id="${P}-rosto-clip"><path d="${FACE}"/></clipPath>
<radialGradient id="${P}-boca" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#000000"/><stop offset=".7" stop-color="#05060c"/><stop offset="1" stop-color="#10162a"/></radialGradient>
<clipPath id="${P}-capuz-clip"><path d="${HOOD}"/></clipPath>`;

  // ---- fundo: a planície cinza na névoa, as colinas apagadas, os riscos de vento
  let wind = '';
  for (let i = 0; i < 18; i++) {
    const y = between(r, 130, 380);
    const x = between(r, 10, 220);
    const len = between(r, 30, 80);
    wind += `M${f(x)} ${f(y)}q${f(len / 2)} ${f(between(r, -3, 3))} ${f(len)} ${f(between(r, -2, 2))}`;
  }
  // A linha de árvores apagadas na névoa, ao longe.
  let trees = '';
  for (let x = -4; x < 304; x += between(r, 7, 13)) {
    const h = between(r, 10, 26);
    const base = 292 + Math.sin(x / 40) * 6;
    trees += `M${f(x - 5)} ${f(base)}Q${f(x - 4)} ${f(base - h * 0.6)} ${f(x)} ${f(base - h)}Q${f(x + 4)} ${f(base - h * 0.6)} ${f(x + 5)} ${f(base)}Z`;
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-nevoa-tex)" opacity=".22"/>` +
    `<path d="M-10 300Q40 270 90 286Q150 260 210 280Q260 266 310 284V430H-10Z" fill="#6a6e70" fill-opacity=".45" filter="url(#${P}-b3)"/>` +
    `<path d="${trees}" fill="#5a5e62" fill-opacity=".55" filter="url(#${P}-b1)"/>` +
    `<path d="M-10 330Q60 310 120 326Q190 304 310 322V430H-10Z" fill="#4e5254" fill-opacity=".55" filter="url(#${P}-b2)"/>` +
    `<path d="M-10 380Q80 364 160 376Q230 366 310 374V430H-10Z" fill="#34383a" fill-opacity=".8"/>` +
    `<rect width="300" height="420" fill="url(#${P}-luz)"/>`;
  const fundoMeio =
    `<path d="${wind}" fill="none" stroke="#f4f2ea" stroke-width=".7" stroke-opacity=".35" stroke-linecap="round"/>` +
    `<rect width="300" height="420" fill="#1e2024" fill-opacity=".8" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o arqueiro
  const sombra = `<g filter="url(#${P}-b6)" fill="#000" fill-opacity=".4">${piecesFill(PIECES, '#000')}</g>`;
  // A capa e a ponta do cachecol batendo para trás no vento, com as dobras.
  const capa =
    `<path d="${CLOAK}" fill="url(#${P}-azul-capa)"/>` +
    `<g clip-path="url(#${P}-capa-clip)">` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".18"/>` +
    `<path d="M96 210Q70 290 52 424M110 230Q96 310 90 424M120 260Q114 340 116 424" fill="none" stroke="#06102a" stroke-width="5" stroke-opacity=".5" filter="url(#${P}-b2)"/>` +
    `<path d="M100 214Q78 290 62 424M114 240Q104 320 102 424" fill="none" stroke="#6a9ae8" stroke-width="1.6" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `</g>` +
    `<path d="M112 206Q126 250 132 300Q138 360 144 424L128 424Q122 340 114 284Q108 240 108 210Z" fill="#08102a" fill-opacity=".85"/>` +
    `<path d="M114 214Q124 254 128 300Q134 360 138 424" fill="none" stroke="#4a72c8" stroke-width=".8" stroke-opacity=".6"/>` +
    `<path d="M104 190Q74 202 50 262Q30 322 18 424" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.6"/>` +
    `<path d="M101 194Q72 208 50 266Q32 324 22 424" fill="none" stroke="#e8c060" stroke-width=".5" stroke-dasharray="1.4 3"/>` +
    `<path d="M70 236Q62 260 58 290M84 222Q74 250 70 286" fill="none" stroke="#6a9ae8" stroke-width=".8" stroke-opacity=".5"/>` +
    `<path d="${TAIL}" fill="url(#${P}-azul)"/>` +
    `<path d="M104 190Q74 186 44 196M98 196Q70 198 50 202" fill="none" stroke="#0c1838" stroke-width=".8" stroke-opacity=".6"/>` +
    `<path d="M14 192L10 186M22 196L18 202M30 198L28 204" stroke="#2a4ea0" stroke-width="1"/>`;
  // A aljava de couro nas costas, com as penas das flechas saindo.
  let feathers = '';
  for (let i = 0; i < 5; i++) {
    const x = 74 + i * 3.4;
    const y = 148 - i * 1.2;
    feathers += `<path d="M${f(x + 6)} ${f(y + 4)}L${f(x)} ${f(y - 12)}L${f(x + 3)} ${f(y - 14)}L${f(x + 8)} ${f(y + 2)}Z" fill="${i % 2 === 0 ? '#e8e4dc' : '#2a4ea0'}" stroke="#16181e" stroke-width=".4"/>`;
  }
  const aljava =
    feathers +
    `<path d="${QUIVER}" fill="url(#${P}-couro)"/>` +
    `<path d="M76 156L90 150M100 222L114 216" stroke="url(#${P}-ouro)" stroke-width="1.6"/>` +
    `<path d="M82 168L108 250" stroke="#22140a" stroke-width=".8" stroke-opacity=".6"/>`;
  // As pernas: calça escura, botas de couro, a joelheira de aço.
  const pernas =
    `<path d="${LEG_BACK}" fill="url(#${P}-calca)"/><path d="${LEG_FRONT}" fill="url(#${P}-calca)"/>` +
    `<path d="M96 368L118 372L106 420L84 420Z" fill="url(#${P}-couro)"/><path d="M152 366L172 362L176 420L154 420Z" fill="url(#${P}-couro)"/>` +
    `<path d="M96 368L118 372M152 366L172 362" stroke="url(#${P}-ouro)" stroke-width="1.2"/>` +
    `<path d="M104 300Q98 330 101 356M114 302Q112 330 108 360M132 304Q150 326 158 348M140 300Q156 318 164 340" fill="none" stroke="#000" stroke-width="1.6" stroke-opacity=".55" filter="url(#${P}-b1)"/>` +
    `<path d="M126 300Q118 330 114 360M142 296Q160 316 168 350" fill="none" stroke="#6a6e7a" stroke-width=".8" stroke-opacity=".7"/>` +
    `<path d="M150 336Q160 326 168 340Q164 352 154 350Z" fill="url(#${P}-aco)"/><path d="M152 338Q160 332 165 340" fill="none" stroke="#fff" stroke-width=".6"/>` +
    `<path d="M88 392L110 396M86 404L108 408M156 384L175 382M156 398L176 396" stroke="#22140a" stroke-width="1.4"/>` +
    `<path d="M88 391L110 395M156 383L175 381" stroke="#c89060" stroke-width=".5" stroke-opacity=".7"/>` +
    `<path d="M98 372Q104 380 102 392M160 370Q166 380 164 392" fill="none" stroke="#22140a" stroke-width=".8" stroke-opacity=".7"/>` +
    `<circle cx="99" cy="394" r="1.2" fill="url(#${P}-ouro)"/><circle cx="166" cy="383" r="1.2" fill="url(#${P}-ouro)"/>`;
  // O tronco: o gibão de placas cinza-chumbo com os filetes de ouro, o cinto, a bolsa e a fivela.
  let plates = '';
  let scales = '';
  for (let y = 250, row = 0; y < 284; y += 8, row++) {
    plates += `M106 ${y}Q134 ${y - 4} 164 ${y + 2}`;
    for (let x = 108 + (row % 2) * 4; x < 164; x += 8) scales += `M${x} ${f(y + 1 - (x - 106) * 0.02)}v6`;
  }
  const tronco =
    `<path d="${TORSO}" fill="url(#${P}-chumbo)"/>` +
    `<g clip-path="url(#${P}-tronco-clip)">` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-aco-tex)" opacity=".12"/>` +
    `<path d="${plates}" fill="none" stroke="#0c0d12" stroke-width="1.2"/>` +
    `<path d="${plates}" fill="none" stroke="#c8ccd8" stroke-width=".5" stroke-opacity=".6" transform="translate(0 -1.2)"/>` +
    `<path d="${scales}" stroke="#0c0d12" stroke-width=".7" stroke-opacity=".8"/>` +
    // O peitoral: a placa curva com a quilha no meio, os filetes de ouro e o brilho do lado da luz.
    `<path d="${BREASTPLATE}" fill="url(#${P}-aco)"/>` +
    `<path d="${BREASTPLATE}" fill="#1a1c24" fill-opacity=".45"/>` +
    `<path d="M140 190Q147 218 142 248" fill="none" stroke="#0c0d12" stroke-width="1.4"/><path d="M141.4 190Q148.4 218 143.4 248" fill="none" stroke="#e8eaf0" stroke-width=".6"/>` +
    `<path d="M110 212Q124 206 136 212M112 226Q124 220 136 226M148 212Q156 206 162 212" fill="none" stroke="#0c0d12" stroke-width=".6" stroke-opacity=".6"/>` +
    `<path d="${BREASTPLATE}" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.2"/>` +
    `<path d="M108 247Q134 252 162 244" fill="none" stroke="url(#${P}-ouro)" stroke-width="2"/>` +
    `<ellipse cx="156" cy="218" rx="7" ry="18" fill="#fff" fill-opacity=".35" filter="url(#${P}-b3)"/>` +
    `<rect x="94" y="180" width="20" height="120" fill="#000" fill-opacity=".4" filter="url(#${P}-b3)"/>` +
    `<path d="M160 196Q168 240 160 292" fill="none" stroke="#e8eaf0" stroke-width="1.2" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `</g>` +
    `<path d="${TORSO}" fill="none" stroke="url(#${P}-ouro)" stroke-width=".9"/>` +
    `<path d="M104 280Q134 274 166 282L166 292Q134 286 104 292Z" fill="url(#${P}-couro)"/>` +
    `<rect x="136" y="278" width="9" height="10" rx="1.4" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.6"/>` +
    `<path d="M110 290h16v16q-8 4 -16 0Z" fill="url(#${P}-couro)" stroke="#22140a" stroke-width=".7"/>` +
    `<path d="M110 294h16" stroke="#22140a" stroke-width=".8"/><circle cx="118" cy="299" r="1.6" fill="url(#${P}-ouro)"/>` +
    `<path d="M156 290l4 18l-3 1l-4 -18Z" fill="#3a3c44"/><path d="M156 290h-6" stroke="url(#${P}-ouro)" stroke-width="2"/>`;
  // O braço do arco: a manga escura, a braçadeira de couro com as tiras e o punho fechado na empunhadura.
  const bracoArco =
    `<path d="${BOW_ARM}" fill="url(#${P}-chumbo)"/>` +
    `<path d="M172 204Q198 202 222 198" fill="none" stroke="#000" stroke-width="2.4" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `<path d="M170 192Q196 188 222 184" fill="none" stroke="#c8ccd8" stroke-width=".8" stroke-opacity=".7"/>` +
    `<path d="M196 186L222 184L224 196L198 200Z" fill="url(#${P}-couro)"/>` +
    `<path d="M202 186L203 199M208 185.6L209 198.6M214 185L215 198M220 184.6L221 197.6" stroke="#22140a" stroke-width=".9"/>` +
    `<path d="M196 186L222 184M198 200L224 196" stroke="url(#${P}-ouro)" stroke-width=".8"/>` +
    `<path d="${PAULDRON}" fill="url(#${P}-aco)"/>` +
    `<path d="M152 198Q168 190 182 200M154 204Q168 198 178 208" fill="none" stroke="#2a2c34" stroke-width=".8"/>` +
    `<path d="${PAULDRON}" fill="none" stroke="url(#${P}-ouro)" stroke-width="1"/>`;
  // O braço da corda: o cotovelo alto para trás, a manga, a luva com os dedos na corda junto ao queixo.
  const bracoCorda =
    `<path d="${UPPER}" fill="url(#${P}-chumbo)"/>` +
    `<path d="${FORE}" fill="url(#${P}-chumbo)"/>` +
    `<path d="M110 170L126 172L126 184L110 184Z" fill="url(#${P}-couro)"/>` +
    `<path d="M110 170L126 172M110 184L126 184" stroke="url(#${P}-ouro)" stroke-width=".8"/>` +
    `<path d="M88 184Q110 186 128 186" fill="none" stroke="#000" stroke-width="2" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `<path d="M90 169Q110 168 128 171" fill="none" stroke="#c8ccd8" stroke-width=".7" stroke-opacity=".6"/>` +
    `<circle cx="82" cy="176" r="7" fill="url(#${P}-aco)" stroke="#16181e" stroke-width=".5"/><path d="M78 172Q82 169 86 172" fill="none" stroke="#fff" stroke-width=".6"/>`;
  // A cabeça: o perfil em três quartos, o olho em mira, a barba curta e o cabelo castanho revolto pelo vento.
  const cabeca =
    `<path d="${SCARF}" fill="url(#${P}-azul)"/>` +
    `<path d="M114 186Q134 178 158 186M114 192Q134 186 156 192" fill="none" stroke="#0c1838" stroke-width=".9" stroke-opacity=".7"/>` +
    `<path d="M116 182Q134 175 156 182" fill="none" stroke="#8ab0f0" stroke-width=".8"/>` +
    // O rosto fica na sombra funda do capuz: só a ponta do nariz, os lábios e a barba pegam um resto de luz.
    `<path d="${FACE}" fill="#1a100c"/>` +
    `<g clip-path="url(#${P}-rosto-clip)">` +
    `<path d="M146 150L153 149L150 158Q148 160 144 160Z" fill="#5a3424" fill-opacity=".55" filter="url(#${P}-b1)"/>` +
    `<ellipse cx="148" cy="166" rx="6" ry="5" fill="#6a4030" fill-opacity=".45" filter="url(#${P}-b2)"/>` +
    `</g>` +
    `<path d="M122 158Q124 172 134 175Q144 175 150 162Q146 166 140 166Q136 162 130 164Q124 162 122 158Z" fill="#2a160c"/>` +
    `<path d="M140 166Q146 168 150 162" fill="none" stroke="#8a5a34" stroke-width=".8" stroke-opacity=".7"/>` +
    `<path d="M134 175Q144 175 150 162" fill="none" stroke="#c89a70" stroke-width=".6" stroke-opacity=".6"/>` +
    `<path d="M143.4 161.4Q147 162.4 150 161" fill="none" stroke="#7a4a34" stroke-width=".6"/>` +
    // O capuz azul: o pano por trás e por cima da cabeça, a aba que avança sobre a testa e a sombra que ela joga no rosto.
    `<path d="${HOOD}" fill="url(#${P}-azul)"/>` +
    `<g clip-path="url(#${P}-capuz-clip)">` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".18"/>` +
    `<path d="M110 160Q104 136 116 118M120 168Q114 140 124 120M130 112Q144 108 156 118" fill="none" stroke="#06102a" stroke-width="2.4" stroke-opacity=".55" filter="url(#${P}-b1)"/>` +
    `<path d="M124 108Q142 102 158 116Q162 124 162 130" fill="none" stroke="#8ab0f0" stroke-width="1.4" stroke-opacity=".8" filter="url(#${P}-b05)"/>` +
    `</g>` +
    // A boca do capuz: a cavidade escura onde o rosto some, com só a ponta da barba pegando luz embaixo.
    `<path d="M170 130Q150 128 140 144Q132 160 138 175Q145 185 155 182Q160 177 159 167Q157 154 163 143Q167 135 170 130Z" fill="url(#${P}-boca)"/>` +
    `<path d="M144 172Q148 179 154 176" fill="none" stroke="#8a5a34" stroke-width=".9" stroke-opacity=".7"/>` +
    `<path d="M146 176Q150 181 155 177" fill="none" stroke="#c89a70" stroke-width=".5" stroke-opacity=".6"/>` +
    `<path d="M170 130Q150 128 140 144Q132 160 138 175" fill="none" stroke="#06102a" stroke-width="2" stroke-opacity=".8"/>` +
    `<path d="M170 130L166 133Q160 138 156 148Q152 160 154 172Q150 180 142 182" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.2"/>` +
    `<path d="M164 134Q156 142 154 154Q153 164 154 170" fill="none" stroke="#000" stroke-width="4" stroke-opacity=".5" filter="url(#${P}-b2)"/>`;
  // O arco: os dois braços escuros com os veios, as pontas de ouro, a empunhadura enrolada; a corda; a flecha.
  const arco =
    `<path d="${bowLimb(TIP_TOP, -1)}" fill="url(#${P}-arco)" stroke="#0a0604" stroke-width=".5"/>` +
    `<path d="${bowLimb(TIP_BOT, 1)}" fill="url(#${P}-arco)" stroke="#0a0604" stroke-width=".5"/>` +
    `<path d="M${gx + 4} ${gy - 12}C${gx + 10} ${gy - 44} ${TIP_TOP[0] + 18} ${TIP_TOP[1] + 30} ${TIP_TOP[0] + 6} ${TIP_TOP[1] + 4}M${gx + 4} ${gy + 12}C${gx + 10} ${gy + 44} ${TIP_BOT[0] + 18} ${TIP_BOT[1] - 30} ${TIP_BOT[0] + 6} ${TIP_BOT[1] - 4}" fill="none" stroke="#8a7060" stroke-width=".5" stroke-opacity=".7"/>` +
    `<path d="M${TIP_TOP[0]} ${TIP_TOP[1]}l6 -4l2 3ZM${TIP_BOT[0]} ${TIP_BOT[1]}l6 4l2 -3Z" fill="url(#${P}-ouro)"/>` +
    `<path d="M${gx - 4} ${gy - 12}h9v24h-9Z" fill="url(#${P}-couro)"/>` +
    `<path d="M${gx - 4} ${gy - 12}h9M${gx - 4} ${gy + 12}h9" stroke="url(#${P}-ouro)" stroke-width="1.2"/>` +
    `<path d="M${TIP_TOP[0] + 1} ${TIP_TOP[1] + 1}L${nx} ${ny}L${TIP_BOT[0] + 1} ${TIP_BOT[1] - 1}" fill="none" stroke="#e8e4d8" stroke-width=".7"/>`;
  const ax = 284;
  const ay = ny + ((gy - ny) * (ax - nx)) / (gx - nx);
  const flecha =
    `<path d="M${nx} ${ny}L${f(ax - 12)} ${f(ay - 0.8)}" stroke="#6a4a2a" stroke-width="1.6"/>` +
    `<path d="M${nx} ${ny}L${f(ax - 12)} ${f(ay - 0.8)}" stroke="#c8a070" stroke-width=".5" transform="translate(0 -.5)"/>` +
    `<path d="M${f(ax - 14)} ${f(ay - 4.4)}L${ax} ${f(ay)}L${f(ax - 14)} ${f(ay + 3.6)}L${f(ax - 11)} ${f(ay)}Z" fill="url(#${P}-aco)" stroke="#16181e" stroke-width=".4"/>` +
    `<path d="M${nx + 2} ${ny}L${nx + 16} ${ny - 6}L${nx + 22} ${ny + 0.4}ZM${nx + 2} ${ny + 0.4}L${nx + 16} ${ny + 6.4}L${nx + 22} ${ny + 0.8}Z" fill="#2a4ea0" stroke="#0c1838" stroke-width=".3"/>`;
  // Os punhos: o do arco, fechado na empunhadura, e o da corda, na luva com os dedos na corda.
  const punhos =
    `<path d="${FIST_BOW}" fill="url(#${P}-couro)"/>` +
    `<path d="M225 186Q232 184 238 188M224 190Q231 188 239 192M224 194Q231 193 238 196" fill="none" stroke="#22140a" stroke-width=".7"/>` +
    `<path d="M226 183Q232 179 238 184" fill="none" stroke="#a07050" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="${FIST_DRAW}" fill="url(#${P}-couro)"/>` +
    `<path d="M132 176Q138 174 144 177M131 180Q137 179 145 181M132 184Q137 184 143 185" fill="none" stroke="#22140a" stroke-width=".7"/>` +
    `<path d="M136 172L140 168" stroke="url(#${P}-ouro)" stroke-width="1"/>`;

  const corpo = capa + aljava + pernas + tronco + bracoCorda + cabeca + bracoArco + arco + flecha + punhos;
  const luz = `<g mask="url(#${P}-recorte)" opacity=".85">${piecesFill(PIECES, '#f8f6ee')}</g>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, luz);

  // ---- efeitos: as folhas e o pó levados pelo vento, o brilho na ponta da flecha
  let leaves = '';
  for (let i = 0; i < 30; i++) {
    const x = between(r, 10, 290);
    const y = between(r, 130, 400);
    if ((x < 135 && y < 126) || (x > 174 && y > 294)) continue;
    const a = between(r, -40, 40);
    const s = between(r, 1.8, 3.6);
    leaves += `<path d="M${f(x - s)} ${f(y)}Q${f(x)} ${f(y - s * 0.8)} ${f(x + s)} ${f(y)}Q${f(x)} ${f(y + s * 0.8)} ${f(x - s)} ${f(y)}Z" fill="${i % 3 === 0 ? '#8a6a2a' : '#5a6a3a'}" fill-opacity=".85" transform="rotate(${f(a)} ${f(x)} ${f(y)})"/>`;
  }
  // O capim baixo no pé da carta, deitado pelo vento (fora do canto do naipe).
  let grass = '';
  for (let i = 0; i < 70; i++) {
    const x = between(r, -4, 172);
    const h = between(r, 6, 18);
    grass += `M${f(x)} 422q${f(h * 0.3)} ${f(-h * 0.6)} ${f(h * 0.6)} ${f(-h)}`;
  }
  const primeiroPlano =
    `<path d="${grass}" fill="none" stroke="#1a1e1a" stroke-width="1.2" stroke-linecap="round"/>` +
    `<path d="${grass}" fill="none" stroke="#6a7260" stroke-width=".4" stroke-opacity=".6" transform="translate(.6 0)"/>` +
    calmShade(`${P}-calmo`, '#1e2024', 0.5);
  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    leaves +
    `<g filter="url(#${P}-b3)">${bokeh(3031, 14, 20, 140, 280, 400, ['#f4f2ea', '#d8dce0'], 2, 7, 0.22)}</g>` +
    `<g fill="#f4f2ea">${motes(3032, 80, 150, 250, 140, 160, 0.3, 0.9)}</g>` +
    `<path d="${glints(3033, 2, ax - 6, ay, 4, 3, 2.6, 4.4)}${glints(3034, 3, 160, 210, 20, 20, 1.6, 3)}" fill="#fff"/>` +
    `</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const arqueiro: CardSpec = {
  deck: 'humano',
  file: '03-arqueiro',
  key: '03',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Um arqueiro de três quartos, de capuz cobrindo o rosto, capa e cachecol azuis sobre a armadura chumbo, puxando o arco longo escuro com a flecha apontada para a direita.',
  draw,
};
