/**
 * Humano 9, o Paladino (faixa 4). De frente, de cabeça descoberta, fazendo a saudação: a espada em pé diante do rosto, as duas manoplas
 * no punho à altura do peito. Armadura de aço claro com filetes de ouro, o tabardo azul com a cruz pátea de ouro (a mesma do escudo da
 * Corte Real), a capa azul de borda dourada. Atrás, o amanhecer sobre o campo depois da batalha: o sol baixo no horizonte, estandartes
 * com a cruz, lanças fincadas e a poeira dourada no ar. A luz vem de trás, quente, e recorta o aço. Família de cor: aço claro, ouro e azul.
 */
import { between, blurs, f, group, motes, piecesFill, rimMaskPieces, rng, type CardSpec } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { bokeh, calmShade, glints, grain, silhouette, smokeFilter, strands } from './comum.ts';

const P = 'h09';

const CAPE = 'M116 196Q76 224 62 300Q52 360 44 424H256Q248 360 238 300Q224 224 184 196Z';
const PAULDRON_L = 'M76 216Q78 186 110 180Q132 182 138 200Q132 224 108 230Q80 230 76 216Z';
const PAULDRON_R = 'M224 216Q222 186 190 180Q168 182 162 200Q168 224 192 230Q220 230 224 216Z';
const BREAST = 'M108 204Q150 192 192 204Q198 238 188 270Q150 282 112 270Q102 238 108 204Z';
const TABARD = 'M118 240H182L192 404Q150 412 108 404Z';
const LEG_L = 'M118 330L112 424H144L146 336Z';
const LEG_R = 'M182 330L188 424H156L154 336Z';
const ARM_L = 'M86 222Q80 252 98 270Q122 278 142 268L140 254Q120 258 106 250Q98 238 102 224Z';
const ARM_R = 'M214 222Q220 252 202 270Q178 278 158 268L160 254Q180 258 194 250Q202 238 198 224Z';
const GORGET = 'M132 182H168L176 206Q150 214 124 206Z';
const FACE = 'M136 150Q136 128 150 126Q164 128 164 150Q165 168 158 178Q150 184 142 178Q135 168 136 150Z';
const HAIR = 'M133 150Q128 118 150 114Q172 118 167 150Q164 134 150 131Q136 134 133 150Z';
const HANDS = 'M136 250Q150 244 164 250V280Q150 286 136 280Z';

const PIECES = [CAPE, PAULDRON_L, PAULDRON_R, BREAST, TABARD, LEG_L, LEG_R, ARM_L, ARM_R, GORGET, FACE, HAIR, HANDS];

/** A cruz pátea de centro `x, y` e meio-tamanho `s`. */
function cross(x: number, y: number, s: number): string {
  const t = (px: number, py: number): string => `${f(x + px * s)} ${f(y + py * s)}`;
  return `M${t(-0.3, -0.3)}L${t(-0.5, -1)}L${t(0.5, -1)}L${t(0.3, -0.3)}L${t(1, -0.5)}L${t(1, 0.5)}L${t(0.3, 0.3)}L${t(0.5, 1)}L${t(-0.5, 1)}L${t(-0.3, 0.3)}L${t(-1, 0.5)}L${t(-1, -0.5)}Z`;
}

/** Um estandarte num mastro: o mastro em `x`, o topo em `y`, a bandeira para o lado `dir`. */
function banner(x: number, y: number, dir: number, p: string): string {
  const w = 26 * dir;
  return (
    `<path d="M${x} ${y}V330" stroke="#1a120a" stroke-width="2"/>` +
    `<path d="M${x} ${y + 4}H${x + w}Q${x + w * 1.1} ${y + 24} ${x + w} ${y + 44}L${x + w * 0.5} ${y + 36}L${x} ${y + 44}Z" fill="url(#${p}-azul)"/>` +
    `<path d="${cross(x + w * 0.5, y + 20, 7)}" fill="#d8b050"/>` +
    `<path d="M${x - 2} ${y}L${x} ${y - 6}L${x + 2} ${y}Z" fill="#d8b050"/>`
  );
}

function draw() {
  const r = rng(909);

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, 0, 2.8)}
${silhouette(`${P}-silhueta`, PIECES)}
${grain(`${P}-aco-tex`, 1.6, 0.3, 91, 1)}
${grain(`${P}-pano-tex`, 0.08, 0.8, 92, 1.2)}
${smokeFilter(`${P}-poeira`, 93, [0.8, 0.6, 0.35], 0.01, 0.03)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e1224"/><stop offset=".45" stop-color="#4a3a4a"/><stop offset=".7" stop-color="#e8a050"/><stop offset=".76" stop-color="#ffd890"/><stop offset="1" stop-color="#1a120a"/></linearGradient>
<radialGradient id="${P}-sol" gradientUnits="userSpaceOnUse" cx="150" cy="316" r="200"><stop offset="0" stop-color="#fff6d8"/><stop offset=".12" stop-color="#ffd890" stop-opacity=".85"/><stop offset=".4" stop-color="#e8904a" stop-opacity=".3"/><stop offset="1" stop-color="#e8904a" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-aco" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#c8ccd8"/><stop offset=".7" stop-color="#6a6e80"/><stop offset="1" stop-color="#2a2c3a"/></linearGradient>
<linearGradient id="${P}-aco-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8ecf4"/><stop offset=".5" stop-color="#8a8ea0"/><stop offset="1" stop-color="#2a2c3a"/></linearGradient>
<linearGradient id="${P}-lamina" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a6e80"/><stop offset=".45" stop-color="#ffffff"/><stop offset=".55" stop-color="#aab0c0"/><stop offset="1" stop-color="#3a3e4c"/></linearGradient>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8d0"/><stop offset=".3" stop-color="#ffd870"/><stop offset=".65" stop-color="#b8821c"/><stop offset="1" stop-color="#3a2204"/></linearGradient>
<linearGradient id="${P}-azul" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a6ad8"/><stop offset=".5" stop-color="#1a3a8a"/><stop offset="1" stop-color="#08143a"/></linearGradient>
<linearGradient id="${P}-capa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a4aa8"/><stop offset=".6" stop-color="#122458"/><stop offset="1" stop-color="#060c24"/></linearGradient>
<linearGradient id="${P}-pele" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0c8a0"/><stop offset=".5" stop-color="#b07a58"/><stop offset="1" stop-color="#5a3a28"/></linearGradient>
<linearGradient id="${P}-cabelo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c89a5a"/><stop offset=".5" stop-color="#6a4426"/><stop offset="1" stop-color="#2a180c"/></linearGradient>
<radialGradient id="${P}-safira" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e0eaff"/><stop offset=".3" stop-color="#4a78ff"/><stop offset=".7" stop-color="#1a3a9a"/><stop offset="1" stop-color="#040a2a"/></radialGradient>
<linearGradient id="${P}-poeira-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-poeira-m" maskUnits="userSpaceOnUse" x="0" y="250" width="300" height="130"><rect y="250" width="300" height="130" fill="url(#${P}-poeira-g)"/></mask>
<clipPath id="${P}-placas-clip"><path d="${BREAST}${PAULDRON_L}${PAULDRON_R}${ARM_L}${ARM_R}${LEG_L}${LEG_R}"/></clipPath>
<clipPath id="${P}-tabardo-clip"><path d="${TABARD}"/></clipPath>
<clipPath id="${P}-capa-clip"><path d="${CAPE}"/></clipPath>`;

  // ---- fundo: o amanhecer, o campo com as lanças e os estandartes
  let spears = '';
  for (let i = 0; i < 18; i++) {
    const x = between(r, 0, 300);
    const top = between(r, 270, 300);
    spears += `M${f(x)} 322L${f(x + between(r, -6, 6))} ${f(top)}`;
  }
  let hills = 'M-10 330';
  for (let x = -10; x <= 310; x += 20) hills += `L${x} ${f(between(r, 312, 324))}`;
  hills += 'L310 430H-10Z';
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-sol)"/>` +
    `<circle cx="150" cy="316" r="18" fill="#fffbe8"/>` +
    // Nuvens longas, finas, acesas por baixo.
    `<path d="M20 250Q80 240 140 248T280 244M40 270Q110 262 170 268T300 266" fill="none" stroke="#ffc880" stroke-width="3" stroke-opacity=".4" filter="url(#${P}-b2)"/>` +
    `<path d="${spears}" stroke="#2a1a10" stroke-width="1.2"/>`;
  const fundoMeio =
    `<path d="${hills}" fill="#1a120c"/>` +
    banner(40, 220, 1, P) +
    banner(262, 230, -1, P) +
    `<rect x="0" y="250" width="300" height="130" fill="#fff" filter="url(#${P}-poeira)" mask="url(#${P}-poeira-m)" opacity=".35"/>` +
    `<rect width="300" height="420" fill="#08060a" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o paladino
  const sombra = `<g filter="url(#${P}-b6)" fill="#000" fill-opacity=".45">${piecesFill(PIECES, '#000')}</g>`;
  const capa =
    `<path d="${CAPE}" fill="url(#${P}-capa)"/>` +
    `<path d="${CAPE}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".2"/>` +
    `<g clip-path="url(#${P}-capa-clip)"><path d="M84 260C74 320 66 380 62 430M216 260C226 320 234 380 238 430M100 300C96 360 94 400 94 430M200 300C204 360 206 400 206 430" fill="none" stroke="#000" stroke-width="5" stroke-opacity=".45" filter="url(#${P}-b1)"/></g>` +
    `<path d="M116 196Q76 224 62 300Q52 360 44 424M184 196Q224 224 238 300Q248 360 256 424" fill="none" stroke="url(#${P}-ouro)" stroke-width="2"/>`;
  const trim = (d: string): string => `<path d="${d}" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.4"/>`;
  const armadura =
    `<path d="${LEG_L}" fill="url(#${P}-aco-v)"/><path d="${LEG_R}" fill="url(#${P}-aco-v)"/>` +
    `<path d="M114 380H145M186 380H155M113 400H144M187 400H156" stroke="#2a2c3a" stroke-width="1"/>` +
    `<path d="${BREAST}" fill="url(#${P}-aco)"/>` +
    `<path d="M150 198V276" stroke="#4a4e60" stroke-width="1"/><path d="M151 198V276" stroke="#fff" stroke-width=".5"/>` +
    trim(BREAST) +
    `<path d="${ARM_L}" fill="url(#${P}-aco)"/><path d="${ARM_R}" fill="url(#${P}-aco)"/>` +
    `<path d="M92 246L104 240M96 260L108 252M208 246L196 240M204 260L192 252" stroke="#4a4e60" stroke-width="1"/>` +
    `<path d="${PAULDRON_L}" fill="url(#${P}-aco)"/><path d="${PAULDRON_R}" fill="url(#${P}-aco)"/>` +
    `<path d="M80 208Q104 196 136 204M80 220Q106 210 134 216M220 208Q196 196 164 204M220 220Q194 210 166 216" fill="none" stroke="#4a4e60" stroke-width="1.1"/>` +
    trim(PAULDRON_L) +
    trim(PAULDRON_R) +
    `<path d="${cross(106, 204, 6)}${cross(194, 204, 6)}" fill="url(#${P}-ouro)"/>` +
    `<path d="${GORGET}" fill="url(#${P}-aco-v)"/>` +
    trim(GORGET) +
    `<g clip-path="url(#${P}-placas-clip)"><rect width="300" height="420" fill="#fff" filter="url(#${P}-aco-tex)" opacity=".16"/>` +
    `<ellipse cx="128" cy="222" rx="12" ry="18" fill="#fff" fill-opacity=".35" filter="url(#${P}-b3)"/><ellipse cx="96" cy="200" rx="12" ry="6" fill="#fff" fill-opacity=".45" filter="url(#${P}-b2)"/>` +
    `<path d="M108 270Q150 282 192 270" stroke="#000" stroke-width="6" stroke-opacity=".35" fill="none" filter="url(#${P}-b2)"/></g>`;
  // O tabardo azul com a cruz pátea de ouro e a barra bordada.
  const tabardo =
    `<path d="${TABARD}" fill="url(#${P}-azul)"/>` +
    `<path d="${TABARD}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".25"/>` +
    `<g clip-path="url(#${P}-tabardo-clip)">` +
    `<path d="${cross(150, 330, 30)}" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".8"/>` +
    `<circle cx="150" cy="330" r="5" fill="url(#${P}-safira)" stroke="#3a2204" stroke-width=".6"/>` +
    `<path d="M126 300Q122 350 120 410M174 300Q178 350 180 410" fill="none" stroke="#000" stroke-width="4" stroke-opacity=".35" filter="url(#${P}-b1)"/>` +
    `<path d="M108 398Q150 406 192 398" fill="none" stroke="url(#${P}-ouro)" stroke-width="2.4"/>` +
    `</g>` +
    `<path d="M118 240H182" stroke="#d8b050" stroke-width="2.4"/>` +
    `<path d="M116 256H184" stroke="#3a2408" stroke-width="5"/><rect x="144" y="252" width="12" height="9" rx="1.4" fill="none" stroke="#d8b050" stroke-width="1.6"/>`;
  // A espada em pé diante do rosto.
  const espada =
    `<path d="M146.4 240H153.6L152.4 132L150 122L147.6 132Z" fill="url(#${P}-lamina)"/>` +
    `<path d="M150 236V134" stroke="#4a4e60" stroke-width=".8"/><path d="M149 236V134" stroke="#fff" stroke-width=".5"/>` +
    `<path d="M122 238Q126 244 130 242H170Q174 244 178 238L179 246Q174 249 170 247H130Q126 249 121 246Z" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".6"/>` +
    `<circle cx="150" cy="244" r="3" fill="url(#${P}-safira)"/>` +
    `<path d="M147 248H153V284H147Z" fill="#2a1a10"/>` +
    `<circle cx="150" cy="290" r="6" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".6"/><circle cx="150" cy="290" r="2.4" fill="url(#${P}-safira)"/>`;
  const maos =
    `<path d="${HANDS}" fill="url(#${P}-aco)"/>` +
    `<path d="M137 256H163M137 263H163M137 270H163M137 276H163" stroke="#2a2c3a" stroke-width="1"/>` +
    `<path d="M137 254H163M137 261H163M137 268H163" stroke="#fff" stroke-width=".5" stroke-opacity=".7"/>` +
    `<path d="M136 250Q150 244 164 250" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.2"/>`;
  // A cabeça: o rosto sereno e firme, o cabelo curto e a barba aparada.
  const cabeca =
    `<path d="${FACE}" fill="url(#${P}-pele)"/>` +
    `<path d="${HAIR}" fill="url(#${P}-cabelo)"/>` +
    `<path d="${strands(9091, 10, [136, 132], [164, 132], 0, -10, 2)}" fill="none" stroke="#2a180c" stroke-width=".5" stroke-opacity=".7"/>` +
    `<path d="M138 142Q143 140 147 142M153 142Q157 140 162 142" fill="none" stroke="#3a2010" stroke-width="1.4"/>` +
    `<path d="M140 146Q143 145 146 146M154 146Q157 145 160 146" fill="none" stroke="#1a0c06" stroke-width="1"/>` +
    `<circle cx="143" cy="146.6" r=".8" fill="#4a7ad8"/><circle cx="157" cy="146.6" r=".8" fill="#4a7ad8"/>` +
    `<path d="M137 160Q140 176 150 182Q160 176 163 160Q158 170 150 171Q142 170 137 160Z" fill="url(#${P}-cabelo)"/>` +
    `<path d="M144 168Q150 166 156 168" fill="none" stroke="#3a1a10" stroke-width="1"/>` +
    `<path d="M135 150Q133 156 136 160M165 150Q167 156 164 160" fill="none" stroke="#6a4426" stroke-width="1.6"/>`;

  const corpo = capa + armadura + tabardo + cabeca + espada + maos;
  const luz =
    `<g mask="url(#${P}-recorte)">${piecesFill(PIECES, '#fff0c8')}</g>` +
    `<path d="M133 150Q128 118 150 114Q172 118 167 150" fill="none" stroke="#fff6d8" stroke-width="1.4" stroke-opacity=".9" filter="url(#${P}-b05)"/>` +
    `<path d="M150 122V236" stroke="#fffbe8" stroke-width="1.6" stroke-opacity=".7" filter="url(#${P}-b1)"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: o capim baixo do campo
  let grass = '';
  for (let i = 0; i < 60; i++) {
    const x = between(r, -10, 310);
    const h = between(r, 8, 18);
    grass += `M${f(x)} 424q${f(between(r, -4, 4))} ${f(-h / 2)} ${f(between(r, -6, 6))} ${f(-h)}`;
  }
  const primeiroPlano =
    `<path d="${grass}" fill="none" stroke="#2a1e10" stroke-width="1.2"/>` +
    `<path d="${grass}" fill="none" stroke="#e8b060" stroke-width=".4" stroke-opacity=".4" transform="translate(.6 0)"/>` +
    calmShade(`${P}-calmo`, '#08060a', 0.5);

  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    `<g filter="url(#${P}-b3)">${bokeh(9092, 20, 30, 220, 270, 380, ['#ffd890', '#fff0c8'], 2, 8, 0.3)}</g>` +
    `<g fill="#ffe8b0">${motes(9093, 70, 150, 260, 130, 140, 0.3, 1)}</g>` +
    `<path d="${glints(9094, 6, 150, 180, 30, 60, 1.6, 3.6)}" fill="#fff"/>` +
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
  about: 'Um paladino de armadura clara e tabardo azul com a cruz pátea, saudando com a espada em pé diante do rosto, ao amanhecer.',
  draw,
};
