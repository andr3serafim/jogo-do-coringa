/**
 * Humano 2, o Guerreiro (faixa 1: soldado comum). De frente, do joelho para cima, com a espada cravada à frente e as duas mãos no punho.
 * Cabelo comprido e barba, o rosto quase todo na sombra. Gibão de couro cor de vinho, ombreiras e a capa verde-oliva caindo atrás. A luz
 * vem de baixo, à esquerda, de uma fogueira no primeiro plano: recorta a borda da figura em brasa. Atrás, o campo de batalha no
 * crepúsculo, lanças quebradas e fumaça. Família de cor: brasa e vinho sobre sombra de terra.
 */
import { between, blurs, f, group, motes, piecesFill, rimMaskPieces, rng, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { ash, bokeh, calmShade, glints, grain, sparkLayer, sparks, strands } from './comum.ts';

const P = 'h02';

/** A fogueira, a fonte de luz (embaixo à esquerda, fora da zona do naipe do campo). */
const FIRE: Pt = [58, 402];

const CLOAK = 'M104 188C78 206 62 262 56 330C52 370 54 400 58 430H242C246 400 248 370 244 330C238 262 222 206 196 188Z';
const TORSO = 'M110 190Q150 178 190 190L196 236Q200 270 196 302Q150 314 104 302Q100 270 104 236Z';
const SKIRT_L = 'M106 298L94 372Q118 380 146 374L148 306Q126 306 106 298Z';
const SKIRT_R = 'M194 298L206 372Q182 380 154 374L152 306Q174 306 194 298Z';
const LEG_L = 'M122 360L118 430H146L148 362Z';
const LEG_R = 'M152 362L154 430H182L178 360Z';
const BOOT_L = 'M116 390Q130 386 147 390L148 430H114Z';
const BOOT_R = 'M153 390Q170 386 184 390L186 430H152Z';
const PAULDRON_L = 'M86 206Q88 184 112 181Q131 183 133 198Q129 215 110 219Q90 219 86 206Z';
const PAULDRON_R = 'M214 206Q212 184 188 181Q169 183 167 198Q171 215 190 219Q210 219 214 206Z';
const ARM_L = 'M90 210Q84 236 90 262L112 266Q118 238 114 214Z';
const ARM_R = 'M210 210Q216 236 210 262L188 266Q182 238 186 214Z';
const FOREARM_L = 'M90 256Q106 246 139 219L147 232Q120 262 105 273Q91 271 90 256Z';
const FOREARM_R = 'M210 256Q194 246 161 219L153 232Q180 262 195 273Q209 271 210 256Z';
const NECK = 'M143 162H157L159 190H141Z';
const FACE = 'M136 140Q136 122 150 120Q164 122 164 140Q165 158 158 168Q150 174 142 168Q135 158 136 140Z';
const HAIR_BACK =
  'M131 140Q127 115 150 110Q173 115 169 140Q177 162 176 198Q166 194 161 178Q163 156 159 141Q150 134 141 141Q137 156 139 178Q134 194 124 198Q123 162 131 140Z';
const HAIR_TOP = 'M133 142Q130 115 150 112Q171 115 167 142Q162 128 150 126Q138 128 133 142Z';
const BEARD = 'M137 150Q138 170 150 178Q162 170 163 150Q160 163 150 165Q140 163 137 150Z';
const BLADE = 'M145 240H155L154 380L150 399L146 380Z';
const GUARD = 'M118 233Q122 238 126 236Q150 231 174 236Q178 238 182 233L183 240Q178 243 174 241Q150 237 126 241Q122 243 117 240Z';

/** A figura em peças (para a luz de recorte e para a luz da fogueira por cima). */
const PIECES = [CLOAK, TORSO, SKIRT_L, SKIRT_R, LEG_L, LEG_R, BOOT_L, BOOT_R, PAULDRON_L, PAULDRON_R, ARM_L, ARM_R, FOREARM_L, FOREARM_R, NECK, HAIR_BACK, FACE];

/** Uma chama (gota torta) de base `x, y`, altura `h`, largura `w` e inclinação `lean`. */
function flame(x: number, y: number, h: number, w: number, lean: number): string {
  return `M${f(x - w)} ${f(y)}C${f(x - w * 1.1)} ${f(y - h * 0.45)} ${f(x + lean * 0.4 - w * 0.3)} ${f(y - h * 0.7)} ${f(x + lean)} ${f(y - h)}C${f(x + lean * 0.5 + w * 0.5)} ${f(y - h * 0.6)} ${f(x + w * 1.1)} ${f(y - h * 0.4)} ${f(x + w)} ${f(y)}Z`;
}

function draw() {
  const r = rng(202);
  const [fx, fy] = FIRE;

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, 3.2, -2.6)}
<mask id="${P}-silhueta" maskUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="460">${piecesFill(PIECES, '#fff')}</mask>
<radialGradient id="${P}-contraluz" gradientUnits="userSpaceOnUse" cx="150" cy="170" r="120"><stop offset="0" stop-color="#8a3a18" stop-opacity=".75"/><stop offset=".5" stop-color="#5a2010" stop-opacity=".35"/><stop offset="1" stop-color="#5a2010" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-chama" cx=".5" cy=".85" r=".8"><stop offset="0" stop-color="#fff6c8"/><stop offset=".35" stop-color="#ffb448"/><stop offset=".75" stop-color="#e2541c"/><stop offset="1" stop-color="#8a1e0c"/></radialGradient>
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070504"/><stop offset=".45" stop-color="#1a0f0a"/><stop offset=".68" stop-color="#3a1a0e"/><stop offset=".74" stop-color="#4a2010"/><stop offset="1" stop-color="#080504"/></linearGradient>
<radialGradient id="${P}-fogo" gradientUnits="userSpaceOnUse" cx="${fx}" cy="${fy - 20}" r="270"><stop offset="0" stop-color="#fff0c0"/><stop offset=".07" stop-color="#ffb050" stop-opacity=".95"/><stop offset=".22" stop-color="#c4501c" stop-opacity=".55"/><stop offset=".5" stop-color="#5a1c0c" stop-opacity=".22"/><stop offset="1" stop-color="#5a1c0c" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-luz-figura" gradientUnits="userSpaceOnUse" cx="${fx}" cy="${fy}" r="230"><stop offset="0" stop-color="#ffb060" stop-opacity=".75"/><stop offset=".45" stop-color="#d0602a" stop-opacity=".28"/><stop offset="1" stop-color="#d0602a" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-capa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4026"/><stop offset=".5" stop-color="#22261a"/><stop offset="1" stop-color="#0e100a"/></linearGradient>
<linearGradient id="${P}-couro" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#8a2e20"/><stop offset=".45" stop-color="#5a1a14"/><stop offset="1" stop-color="#2a0c0a"/></linearGradient>
<linearGradient id="${P}-couro-claro" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#a4502e"/><stop offset=".5" stop-color="#6a3420"/><stop offset="1" stop-color="#2e160e"/></linearGradient>
<linearGradient id="${P}-pele" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#c47a4c"/><stop offset=".45" stop-color="#6a3c28"/><stop offset="1" stop-color="#2a1810"/></linearGradient>
<linearGradient id="${P}-cabelo" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#6a3c1e"/><stop offset=".5" stop-color="#2e1a0e"/><stop offset="1" stop-color="#120a06"/></linearGradient>
<linearGradient id="${P}-aco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f0c890"/><stop offset=".35" stop-color="#a8a6a2"/><stop offset=".5" stop-color="#e6e8ea"/><stop offset=".65" stop-color="#6a6c70"/><stop offset="1" stop-color="#2a2c30"/></linearGradient>
<linearGradient id="${P}-lamina-luz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb060" stop-opacity="0"/><stop offset="1" stop-color="#ffb060" stop-opacity=".7"/></linearGradient>
<linearGradient id="${P}-ferro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8a878"/><stop offset=".5" stop-color="#6a5a48"/><stop offset="1" stop-color="#1a140e"/></linearGradient>
<filter id="${P}-fumaca" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".01 .035" numOctaves="4" seed="21"/><feColorMatrix type="matrix" values="0 0 0 0 .5  0 0 0 0 .3  0 0 0 0 .2  0 0 0 2.2 -1.15"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-couro-tex" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".9 .5" numOctaves="2" seed="24"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.2 -.62"/><feComposite in2="SourceGraphic" operator="in"/></filter>
${grain(`${P}-pano-tex`, 0.06, 0.8, 25, 1.3)}
${grain(`${P}-ferro-tex`, 1.8, 1.8, 26, 1)}
<clipPath id="${P}-veste-clip"><path d="${TORSO}${SKIRT_L}${SKIRT_R}${ARM_L}${ARM_R}${FOREARM_L}${FOREARM_R}${PAULDRON_L}${PAULDRON_R}"/></clipPath>
<clipPath id="${P}-capa-clip"><path d="${CLOAK}"/></clipPath>
<pattern id="${P}-malha" width="3.2" height="2.6" patternUnits="userSpaceOnUse"><path d="M0 2.6Q1.6 .2 3.2 2.6" fill="none" stroke="#c8b498" stroke-width=".55"/><path d="M-1.6 1.3Q0 -1.1 1.6 1.3M1.6 1.3Q3.2 -1.1 4.8 1.3" fill="none" stroke="#8a7a66" stroke-width=".45"/></pattern>
<linearGradient id="${P}-fumaca-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-fumaca-m" maskUnits="userSpaceOnUse" x="0" y="200" width="300" height="140"><rect y="200" width="300" height="140" fill="url(#${P}-fumaca-g)"/></mask>
<mask id="${P}-coluna-m" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="300"><rect y="0" width="300" height="300" fill="url(#${P}-fumaca-g)"/></mask>
<radialGradient id="${P}-coluna-g" cx=".5" cy=".8" r=".7"><stop offset="0" stop-color="#b8501e" stop-opacity=".55"/><stop offset="1" stop-color="#b8501e" stop-opacity="0"/></radialGradient>`;

  // ---- fundo: o crepúsculo, a linha do campo, lanças quebradas e a fumaça
  let spears = '';
  for (const [x, lean, top] of [
    [22, -8, 236],
    [40, 6, 252],
    [62, -4, 264],
    [236, 5, 244],
    [258, -7, 230],
    [280, 4, 258],
  ] as const) {
    spears += `M${x} 296L${x + lean} ${top}`;
  }
  let rubble = 'M-10 300';
  for (let x = -10; x <= 310; x += 14) rubble += `L${f(x)} ${f(between(r, 284, 298))}`;
  rubble += 'L310 330L-10 330Z';
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    // A faixa de luz do sol que se foi, no horizonte.
    `<ellipse cx="150" cy="290" rx="190" ry="26" fill="#a0441c" fill-opacity=".35" filter="url(#${P}-b12)"/>` +
    `<path d="${rubble}" fill="#100907"/>` +
    `<path d="${spears}" stroke="#120a07" stroke-width="2.2" stroke-linecap="round"/>` +
    // Fogueiras distantes do acampamento, no horizonte: brilho, chama pequena e a fumaça subindo.
    [
      [22, 288, 0.9],
      [42, 292, 0.6],
      [262, 286, 0.8],
      [284, 290, 0.6],
    ]
      .map(
        ([x, y, s]) =>
          `<circle cx="${x}" cy="${y}" r="${f(9 * s)}" fill="#ff8a30" fill-opacity=".5" filter="url(#${P}-b3)"/><path d="${flame(x, y + 1, 8 * s, 2 * s, 0.5)}" fill="#ffc060"/><path d="M${x} ${y - 6}Q${x - 4} ${y - 30} ${x + 6} ${y - 60}" fill="none" stroke="#3a2418" stroke-width="${f(5 * s)}" stroke-opacity=".35" filter="url(#${P}-b2)"/>`,
      )
      .join('') +
    // Um estandarte rasgado numa das lanças, à direita (abaixo da zona do naipe da mão).
    `<path d="M258 232Q246 238 238 236L240 262Q248 258 252 266Q256 254 262 256Z" fill="#160a08"/>`;
  const fundoMeio =
    `<rect width="300" height="420" fill="url(#${P}-fogo)"/>` +
    // A contraluz quente atrás da cabeça e dos ombros: a silhueta escura se recorta contra ela.
    `<rect width="300" height="420" fill="url(#${P}-contraluz)"/>` +
    `<rect x="0" y="200" width="300" height="140" fill="#fff" filter="url(#${P}-fumaca)" mask="url(#${P}-fumaca-m)" opacity=".4"/>` +
    // A coluna de fumaça do campo, acesa por baixo, que sobe atrás da cabeça e enche o alto da carta.
    `<ellipse cx="160" cy="170" rx="110" ry="150" fill="url(#${P}-coluna-g)" mask="url(#${P}-coluna-m)"/>` +
    `<rect x="40" y="0" width="240" height="300" fill="#fff" filter="url(#${P}-fumaca)" mask="url(#${P}-coluna-m)" opacity=".22"/>` +
    // O chão: terra batida acesa pela fogueira.
    `<path d="M-10 370Q150 356 310 372V430H-10Z" fill="#140c08"/>` +
    `<ellipse cx="${fx + 10}" cy="408" rx="120" ry="20" fill="#c4581c" fill-opacity=".3" filter="url(#${P}-b6)"/>` +
    `<rect width="300" height="420" fill="#050302" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o guerreiro
  const sombra = `<g filter="url(#${P}-b6)" transform="translate(6 4)" fill="#000" fill-opacity=".6">${piecesFill(PIECES, '#000')}</g>`;
  // A capa: a borda de baixo esfarrapada.
  let tatters = 'M58 430';
  for (let x = 58; x <= 242; x += 9) tatters += `L${f(x + 4.5)} ${f(between(r, 404, 422))}L${f(x + 9)} 430`;
  const capa =
    `<path d="${CLOAK}" fill="url(#${P}-capa)"/>` +
    `<path d="M104 188C88 230 82 300 84 430M196 188C212 230 218 300 216 430M74 260C70 320 70 380 74 430M226 260C230 320 230 380 226 430" fill="none" stroke="#0a0c06" stroke-width="2.4" stroke-opacity=".7"/>` +
    `<path d="${CLOAK}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".35"/>` +
    `<g clip-path="url(#${P}-capa-clip)"><path d="M78 230C70 300 66 370 68 430" stroke="#ffa060" stroke-width="7" stroke-opacity=".22" fill="none" filter="url(#${P}-b3)"/><path d="M222 230C230 300 234 370 232 430" stroke="#000" stroke-width="10" stroke-opacity=".4" fill="none" filter="url(#${P}-b3)"/></g>` +
    `<path d="${tatters}Z" fill="#050302"/>`;
  const pernas =
    `<path d="${LEG_L}" fill="#1a1210"/><path d="${LEG_R}" fill="#150e0c"/>` +
    `<path d="${BOOT_L}" fill="url(#${P}-couro-claro)"/><path d="${BOOT_R}" fill="url(#${P}-couro-claro)"/>` +
    `<path d="M118 400H147M117 412H147M153 400H184M153 412H185" stroke="#120806" stroke-width="1.6"/>`;
  const tronco =
    `<path d="${SKIRT_L}" fill="url(#${P}-couro)"/><path d="${SKIRT_R}" fill="url(#${P}-couro)"/>` +
    `<path d="M120 304L112 372M134 306L130 376M166 306L170 376M180 304L188 372" stroke="#2a0c0a" stroke-width="1.4"/>` +
    `<path d="${TORSO}" fill="url(#${P}-couro)"/>` +
    `<path d="${TORSO}" fill="#fff" filter="url(#${P}-couro-tex)" opacity=".8"/>` +
    // Pespontos e as placas acolchoadas do gibão.
    `<path d="M150 196V300M126 202Q124 250 124 298M174 202Q176 250 176 298M110 248H190M108 274H192" fill="none" stroke="#2a0c0a" stroke-width="1.2"/>` +
    `<path d="M150 196V300" stroke="#c87a4a" stroke-width=".5" stroke-dasharray="1.6 1.6" transform="translate(-1.6 0)"/>` +
    // O talabarte cruzado e o cinto com fivela.
    `<path d="M114 194L192 292" stroke="#1e0c08" stroke-width="7" stroke-linecap="round"/><path d="M114 194L192 292" stroke="#7a4a2a" stroke-width="1" transform="translate(-2.4 1.6)"/>` +
    `<rect x="104" y="292" width="92" height="10" rx="2" fill="#1e0c08"/><path d="M104 293H196" stroke="#8a5a34" stroke-width=".8"/>` +
    `<rect x="143" y="290" width="14" height="14" rx="2" fill="none" stroke="url(#${P}-ferro)" stroke-width="2.2"/>` +
    `<rect x="164" y="296" width="18" height="14" rx="2" fill="#2a120c"/><path d="M164 300H182" stroke="#6a3a22" stroke-width=".8"/>` +
    // A barra de cota de malha que aparece sob o saiote.
    `<path d="M96 364Q120 372 146 368L146 378Q120 384 94 374ZM204 364Q180 372 154 368L154 378Q180 384 206 374Z" fill="#2a2420"/>` +
    `<path d="M96 364Q120 372 146 368L146 378Q120 384 94 374ZM204 364Q180 372 154 368L154 378Q180 384 206 374Z" fill="url(#${P}-malha)"/>` +
    // O pesponto que corre nas placas do gibão.
    `<path d="M128 204Q126 250 126 296M172 204Q174 250 174 296M112 250H188M110 276H190" fill="none" stroke="#d08a5a" stroke-width=".45" stroke-dasharray="1.4 1.4" stroke-opacity=".7" transform="translate(1.6 1.6)"/>` +
    // O volume: sombra embaixo dos braços e do peito, luz no lado da fogueira.
    `<g clip-path="url(#${P}-veste-clip)">` +
    `<path d="M104 230Q110 270 106 300" stroke="#ffb070" stroke-width="8" stroke-opacity=".22" fill="none" filter="url(#${P}-b3)"/>` +
    `<path d="M196 214Q192 260 196 300M186 300L206 372" stroke="#000" stroke-width="10" stroke-opacity=".45" fill="none" filter="url(#${P}-b3)"/>` +
    `<path d="M108 300H192" stroke="#000" stroke-width="6" stroke-opacity=".5" filter="url(#${P}-b2)" transform="translate(0 8)"/>` +
    `<path d="M96 330L104 372M110 334L114 376" stroke="#ff9a5a" stroke-width="3" stroke-opacity=".25" filter="url(#${P}-b1)"/>` +
    `<ellipse cx="104" cy="190" rx="14" ry="6" fill="#ffb070" fill-opacity=".25" filter="url(#${P}-b2)"/>` +
    `</g>`;
  const bracos =
    `<path d="${ARM_L}" fill="url(#${P}-couro)"/><path d="${ARM_R}" fill="url(#${P}-couro)"/>` +
    `<path d="${FOREARM_L}" fill="url(#${P}-couro-claro)"/><path d="${FOREARM_R}" fill="url(#${P}-couro-claro)"/>` +
    `<path d="M100 262L116 250M106 268L124 254M200 262L184 250M194 268L176 254" stroke="#1e0c08" stroke-width="1.6"/>` +
    `<path d="${PAULDRON_L}" fill="url(#${P}-couro-claro)"/><path d="${PAULDRON_R}" fill="url(#${P}-couro-claro)"/>` +
    `<path d="M90 204Q110 196 130 200M210 204Q190 196 170 200" fill="none" stroke="#1e0c08" stroke-width="1.4"/>` +
    `<path d="M90 208Q110 200 130 204M210 208Q190 200 170 204" fill="none" stroke="#d08a5a" stroke-width=".45" stroke-dasharray="1.4 1.4" stroke-opacity=".7"/>` +
    // As bordas de ferro e os rebites das ombreiras.
    `<path d="M88 210Q110 222 130 206M212 210Q190 222 170 206" fill="none" stroke="url(#${P}-ferro)" stroke-width="1.6"/>` +
    [96, 108, 120, 204, 192, 180].map((x, i) => `<circle cx="${x}" cy="${f(i < 3 ? 214 - (x - 96) * 0.18 : 214 - (204 - x) * 0.18)}" r=".9" fill="#e8c890"/>`).join('') +
    // A cota de malha entre a ombreira e a manga.
    `<path d="M88 212Q100 222 114 218L114 228Q100 232 88 222ZM212 212Q200 222 186 218L186 228Q200 232 212 222Z" fill="#2a2420"/>` +
    `<path d="M88 212Q100 222 114 218L114 228Q100 232 88 222ZM212 212Q200 222 186 218L186 228Q200 232 212 222Z" fill="url(#${P}-malha)"/>` +
    // O broche da capa, no ombro.
    `<circle cx="111" cy="194" r="4.4" fill="url(#${P}-ferro)"/><circle cx="110" cy="193" r="1.4" fill="#ffe0a0" fill-opacity=".8"/>` +
    `<circle cx="189" cy="200" r="2.2" fill="url(#${P}-ferro)"/><circle cx="196" cy="208" r="2.2" fill="url(#${P}-ferro)"/>`;
  const espada =
    `<path d="${BLADE}" fill="url(#${P}-aco)"/>` +
    `<path d="${BLADE}" fill="url(#${P}-lamina-luz)"/>` +
    `<path d="M150 244V372" stroke="#3a3c40" stroke-width="1.2"/><path d="M149 244V372" stroke="#ffffff" stroke-width=".4" stroke-opacity=".6"/>` +
    // Sangue velho no fio, perto da ponta.
    `<path d="M147 340L146.4 378L150 396L148.6 360Z" fill="#5a0a0a" fill-opacity=".55"/>` +
    `<path d="${GUARD}" fill="url(#${P}-ferro)"/>` +
    `<path d="M146 212H154V234H146Z" fill="#1e0c08"/>` +
    `<circle cx="150" cy="206" r="6.2" fill="url(#${P}-ferro)"/><circle cx="148.4" cy="204.4" r="1.8" fill="#ffe0a0" fill-opacity=".7"/>`;
  // As luvas de couro, os dois punhos fechados no cabo: dedos em faixas e o polegar por cima.
  const maos =
    `<path d="M136 214Q136 210 142 210H150V232H142Q136 230 136 224Z" fill="#2a1610"/>` +
    `<path d="M164 214Q164 210 158 210H150V232H158Q164 230 164 224Z" fill="#1e100a"/>` +
    `<path d="M137 215.4H149M137 220.6H149M137 225.8H149M151 215.4H163M151 220.6H163M151 225.8H163" stroke="#0a0402" stroke-width=".9"/>` +
    `<path d="M137.6 213.4H148M137.6 218.6H148M137.6 223.8H148" stroke="#c47a4c" stroke-width=".7" stroke-opacity=".55"/>` +
    `<path d="M148 212Q144 208 140 210Q139 213 144 214Z" fill="#3a2016" stroke="#0a0402" stroke-width=".5"/>` +
    `<path d="M136 230Q132 234 128 240M164 230Q168 234 172 240" stroke="#1e0c08" stroke-width="3"/>`;
  const cabeca =
    `<path d="${HAIR_BACK}" fill="url(#${P}-cabelo)"/>` +
    `<path d="${NECK}" fill="#3a2016"/>` +
    `<path d="${FACE}" fill="url(#${P}-pele)"/>` +
    // A sombra da testa e dos olhos: o rosto quase todo escuro, só a fogueira o acha por baixo.
    `<path d="M136 136Q150 130 164 136L164 148Q150 144 136 148Z" fill="#120a06" fill-opacity=".65"/>` +
    `<path d="M139 142Q144 139 148 142M152 142Q156 139 161 142" fill="none" stroke="#0e0604" stroke-width="2"/>` +
    `<circle cx="144" cy="144.6" r=".9" fill="#f0d0a0"/><circle cx="156" cy="144.6" r=".8" fill="#c8a080"/>` +
    `<path d="M150 143L147.4 155Q150 157 152.6 155" fill="none" stroke="#1a0c06" stroke-width=".9"/>` +
    `<path d="M148.6 146L146.6 154.6" stroke="#e8a070" stroke-width=".7" stroke-opacity=".7"/>` +
    `<path d="${BEARD}" fill="url(#${P}-cabelo)"/>` +
    `<path d="M141 158Q150 154 159 158Q150 161 141 158Z" fill="#1e1008"/>` +
    `<path d="${HAIR_TOP}" fill="url(#${P}-cabelo)"/>` +
    `<path d="M133 150Q131 170 128 192M167 150Q169 172 172 194M136 124Q144 116 152 115M158 117Q164 122 166 132" fill="none" stroke="#0a0604" stroke-width=".9" stroke-opacity=".8"/>` +
    // Os fios do cabelo e da barba (fora do rosto), e um fio aceso pela fogueira do lado esquerdo.
    `<path d="${strands(2023, 8, [132, 146], [127, 194], 2, 10, 2)}${strands(2024, 8, [168, 146], [173, 196], -2, 10, 2)}" fill="none" stroke="#0a0604" stroke-width=".6" stroke-opacity=".7"/>` +
    `<path d="${strands(2025, 6, [140, 160], [160, 160], 0, 12, 1.4)}" fill="none" stroke="#0a0604" stroke-width=".5" stroke-opacity=".7"/>` +
    `<path d="M131 148Q129 172 126 196M134 128Q140 118 148 116" fill="none" stroke="#ff9a50" stroke-width=".7" stroke-opacity=".7"/>`;
  const corpo = capa + pernas + tronco + bracos + espada + maos + cabeca;
  const luz =
    `<g mask="url(#${P}-recorte)">${piecesFill(PIECES, '#ffb468')}</g>` +
    `<rect width="300" height="420" fill="url(#${P}-luz-figura)" mask="url(#${P}-silhueta)" opacity=".55"/>` +
    `<path d="M146 380L150 399" stroke="#ffd8a0" stroke-width=".8"/>` +
    `<path d="M137 150Q138 170 150 178" fill="none" stroke="#ff9a50" stroke-width=".9" stroke-opacity=".8"/>`;
  // A figura um pouco maior que o desenho, crescendo a partir do chão.
  const grow = ' transform="translate(150 430) scale(1.08) translate(-150 -430)"';
  const figura = group(`${P}-criatura-sombra`, sombra, grow) + group(`${P}-criatura-corpo`, corpo, grow) + group(`${P}-criatura-luz`, luz, grow);

  // ---- primeiro plano: a fogueira
  const logs =
    `<path d="M${fx - 40} ${fy + 14}L${fx + 34} ${fy - 2}L${fx + 38} ${fy + 6}L${fx - 36} ${fy + 22}Z" fill="#1a0e08"/>` +
    `<path d="M${fx - 30} ${fy - 4}L${fx + 40} ${fy + 18}L${fx + 36} ${fy + 26}L${fx - 34} ${fy + 4}Z" fill="#120a06"/>` +
    `<path d="M${fx - 40} ${fy + 14}L${fx + 34} ${fy - 2}" stroke="#ff8a3a" stroke-width="1" stroke-opacity=".7"/>`;
  // As pedras em volta da fogueira e as brasas acesas na base.
  let stones = '';
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.05 + (i / 6) * 0.9);
    const x = fx - Math.cos(a) * 44;
    const y = fy + 16 + Math.sin(a) * 6;
    stones += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(between(r, 6, 9))}" ry="${f(between(r, 4, 5.4))}" fill="#1a120e"/><path d="M${f(x - 6)} ${f(y - 2)}Q${f(x)} ${f(y - 6)} ${f(x + 6)} ${f(y - 2)}" fill="none" stroke="#ff9a4a" stroke-width=".8" stroke-opacity=".7"/>`;
  }
  const embers = `<g filter="url(#${P}-b05)">${[...Array(14)].map(() => `<circle cx="${f(fx + between(r, -30, 30))}" cy="${f(fy + between(r, 6, 14))}" r="${f(between(r, 1, 2.4))}" fill="${r() < 0.5 ? '#ffd070' : '#ff6a20'}"/>`).join('')}</g>`;
  const flames =
    `<circle cx="${fx}" cy="${fy - 24}" r="70" fill="#ff6a20" fill-opacity=".22" filter="url(#${P}-b12)"/>` +
    `<circle cx="${fx}" cy="${fy - 10}" r="40" fill="#ff8a30" fill-opacity=".45" filter="url(#${P}-b12)"/>` +
    `<path d="${flame(fx - 24, fy + 8, 30, 7, -10)}${flame(fx + 24, fy + 8, 34, 7, 12)}${flame(fx - 6, fy + 6, 74, 9, -12)}" fill="#8a1e0c" fill-opacity=".8"/>` +
    `<path d="${flame(fx - 14, fy + 6, 44, 10, -6)}${flame(fx + 12, fy + 6, 50, 11, 8)}" fill="#c4361a"/>` +
    `<path d="${flame(fx, fy + 6, 64, 14, 2)}" fill="url(#${P}-chama)"/>` +
    `<path d="${flame(fx, fy + 6, 64, 14, 2)}" fill="#ffb040" fill-opacity=".5" filter="url(#${P}-b3)"/>` +
    `<path d="${flame(fx - 4, fy + 4, 46, 9, -3)}${flame(fx + 9, fy + 4, 36, 7, 5)}" fill="#ffb648"/>` +
    `<path d="${flame(fx + 2, fy + 2, 26, 6, 1)}" fill="#fff0b8"/>` +
    `<path d="${flame(fx + 2, fy + 2, 26, 6, 1)}" fill="#fff6d0" fill-opacity=".7" filter="url(#${P}-b2)"/>` +
    // Línguas soltas de fogo que se desprendem por cima.
    `<path d="${flame(fx - 2, fy - 64, 12, 2.6, -3)}${flame(fx + 10, fy - 50, 9, 2, 3)}" fill="#ffa040" fill-opacity=".8"/>`;
  const primeiroPlano = stones + logs + embers + flames + calmShade(`${P}-calmo`, '#050302', 0.55);

  // ---- efeitos: brasas subindo da fogueira
  const sp = sparks(2026, 46, fx + 24, 300, 70, 90, -78, [3, 10], 28);
  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    `<g filter="url(#${P}-b3)">${bokeh(2027, 18, 0, 240, 150, 400, ['#ff9a4a', '#ffd070'], 2, 7, 0.25)}</g>` +
    sparkLayer(sp, '#ffa040', '#fff0c0', `${P}-b2`, 0.55) +
    `<g fill="#ffb060">${motes(2021, 60, fx + 40, 300, 110, 120, 0.4, 1.2)}</g>` +
    `<g fill="#fff0c0" filter="url(#${P}-b05)">${motes(2022, 24, fx + 10, 350, 50, 50, 0.4, 1)}</g>` +
    `<g fill="#7a6a5e">${ash(2028, 30, 20, 120, 290, 360)}</g>` +
    `<path d="${glints(2029, 4, 150, 330, 6, 50, 2, 3.4)}" fill="#fff6e0"/>` +
    `</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const guerreiro: CardSpec = {
  deck: 'humano',
  file: '02-guerreiro',
  key: '02',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Um guerreiro de couro e capa, de frente, com a espada cravada à frente, aceso por baixo por uma fogueira no campo de batalha.',
  draw,
};
