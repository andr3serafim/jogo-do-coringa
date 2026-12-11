/**
 * Humano 5, o Cavaleiro Negro (faixa 2). De frente, de armadura completa de aço enegrecido com filetes carmim, o elmo fechado com a
 * fenda acesa em vermelho e o penacho carmim ao vento; segura o montante de duas mãos atravessado no corpo, a ponta para baixo. A capa
 * carmim rasgada atrás. Atrás, as ruínas de um castelo sob a tempestade: chuva, o céu de brasa e um raio ao longe, que recorta o aço
 * em branco frio. O chão encharcado reflete a fenda do elmo. Família de cor: aço negro e carmim.
 */
import { between, blurs, bolt, f, group, motes, piecesFill, rimMaskPieces, rng, type CardSpec } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { calmShade, grain, silhouette, smokeFilter } from './comum.ts';

const P = 'h05';

const CAPE = 'M118 196Q76 230 60 300Q50 360 40 424H260Q252 360 240 300Q224 230 182 196Z';
const HELM = 'M126 160Q124 120 150 112Q176 120 174 160L170 188Q150 196 130 188Z';
const GORGET = 'M128 184H172L180 206Q150 214 120 206Z';
const PAULDRON_L = 'M74 216Q76 184 110 178Q134 180 140 200Q134 224 108 230Q78 230 74 216Z';
const PAULDRON_R = 'M226 216Q224 184 190 178Q166 180 160 200Q166 224 192 230Q222 230 226 216Z';
const BREAST = 'M108 204Q150 192 192 204Q198 240 188 276Q150 288 112 276Q102 240 108 204Z';
const FAULDS = 'M112 274H188L198 332Q150 344 102 332Z';
const LEG_L = 'M120 330L114 424H146L148 336Z';
const LEG_R = 'M180 330L186 424H154L152 336Z';
const ARM_L = 'M88 222Q84 248 96 268Q122 282 160 276L162 290Q120 296 88 282Q74 256 80 226Z';
const ARM_R = 'M212 222Q222 244 212 262Q200 260 186 248L178 260Q198 276 220 272Q234 248 222 222Z';
const HAND_L = 'M154 270Q158 262 168 264Q174 270 172 282Q168 290 158 288Q152 282 154 270Z';
const HAND_R = 'M176 248Q180 240 190 242Q196 248 194 260Q190 268 180 266Q174 260 176 248Z';

const PIECES = [CAPE, HELM, GORGET, PAULDRON_L, PAULDRON_R, BREAST, FAULDS, LEG_L, LEG_R, ARM_L, ARM_R, HAND_L, HAND_R];

/** O montante: o pomo no alto à direita, a ponta embaixo à esquerda. */
const POMMEL = [192, 247] as const;
const TIP = [42, 404] as const;

function draw() {
  const r = rng(505);
  const dx = TIP[0] - POMMEL[0];
  const dy = TIP[1] - POMMEL[1];
  const len = Math.hypot(dx, dy);
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI - 90;

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, -2.4, 2.4)}
${silhouette(`${P}-silhueta`, PIECES)}
${grain(`${P}-aco-tex`, 1.6, 0.3, 51, 1.1)}
${grain(`${P}-pano-tex`, 0.08, 0.8, 52, 1.2)}
${smokeFilter(`${P}-nuvem`, 53, [0.45, 0.2, 0.2], 0.01, 0.03)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#08060a"/><stop offset=".45" stop-color="#2a1016"/><stop offset=".7" stop-color="#5a1a16"/><stop offset="1" stop-color="#08050a"/></linearGradient>
<radialGradient id="${P}-clarao" gradientUnits="userSpaceOnUse" cx="246" cy="160" r="160"><stop offset="0" stop-color="#e8ecff" stop-opacity=".35"/><stop offset="1" stop-color="#e8ecff" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-aco" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a5a68"/><stop offset=".35" stop-color="#22222a"/><stop offset=".7" stop-color="#0e0e12"/><stop offset="1" stop-color="#040406"/></linearGradient>
<linearGradient id="${P}-aco-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4a58"/><stop offset=".5" stop-color="#18181e"/><stop offset="1" stop-color="#060608"/></linearGradient>
<linearGradient id="${P}-lamina" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a2c34"/><stop offset=".45" stop-color="#c8ccd8"/><stop offset=".55" stop-color="#6a6e7a"/><stop offset="1" stop-color="#141418"/></linearGradient>
<linearGradient id="${P}-capa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a0e1a"/><stop offset=".6" stop-color="#3a040a"/><stop offset="1" stop-color="#120104"/></linearGradient>
<linearGradient id="${P}-carmim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff4a5a"/><stop offset=".5" stop-color="#b0102a"/><stop offset="1" stop-color="#4a0208"/></linearGradient>
<radialGradient id="${P}-fenda" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff0e0"/><stop offset=".35" stop-color="#ff4030"/><stop offset="1" stop-color="#ff2010" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-chao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1014"/><stop offset="1" stop-color="#050306"/></linearGradient>
<clipPath id="${P}-placas-clip"><path d="${BREAST}${FAULDS}${PAULDRON_L}${PAULDRON_R}${LEG_L}${LEG_R}${HELM}"/></clipPath>
<clipPath id="${P}-capa-clip"><path d="${CAPE}"/></clipPath>`;

  // ---- fundo: o céu de tempestade, o raio ao longe, as ruínas do castelo
  const bl = bolt([244, 130], [262, 300], 5051, 12, 10);
  const castle =
    'M-10 330V250H6V236H14V250H22V236H30V250H40V180L52 160L64 180V250H80V270H220V250H236V196H244V186H252V196H260V250H276V230H284V242H292V230H310V330Z';
  let breaks = '';
  for (let i = 0; i < 6; i++) breaks += `M${f(between(r, 90, 210))} 270l${f(between(r, -6, 6))} ${f(between(r, 6, 20))}`;
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect x="0" y="40" width="300" height="250" fill="#fff" filter="url(#${P}-nuvem)" opacity=".4"/>` +
    `<rect width="300" height="420" fill="url(#${P}-clarao)"/>` +
    `<path d="${bl.trunk}" fill="none" stroke="#c8d4ff" stroke-width="4" stroke-opacity=".4" filter="url(#${P}-b2)"/>` +
    `<path d="${bl.trunk}" fill="none" stroke="#ffffff" stroke-width="1.2"/>` +
    `<path d="${bl.branches}" fill="none" stroke="#e8ecff" stroke-width=".6" stroke-opacity=".8"/>`;
  const fundoMeio =
    `<path d="${castle}" fill="#0c080a"/>` +
    `<path d="${breaks}" stroke="#000" stroke-width="1.4"/>` +
    // Janelas do castelo acesas de fogo.
    `<rect x="48" y="196" width="4" height="8" fill="#ff7a3a"/><rect x="246" y="210" width="4" height="7" fill="#ff7a3a"/>` +
    `<circle cx="50" cy="200" r="8" fill="#ff5a2a" fill-opacity=".35" filter="url(#${P}-b3)"/><circle cx="248" cy="213" r="7" fill="#ff5a2a" fill-opacity=".35" filter="url(#${P}-b3)"/>` +
    `<path d="M-10 330H310V430H-10Z" fill="url(#${P}-chao)"/>` +
    `<rect width="300" height="420" fill="#040306" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o cavaleiro
  const sombra = `<g filter="url(#${P}-b6)" transform="translate(5 5)" fill="#000" fill-opacity=".55">${piecesFill(PIECES, '#000')}</g>`;
  let tatters = '';
  for (let tx = 40; tx < 260; tx += 10) tatters += `M${tx} 424L${tx + 5} ${f(between(r, 402, 430))}L${tx + 10} 424Z`;
  const capa =
    `<path d="${CAPE}" fill="url(#${P}-capa)"/>` +
    `<path d="${tatters}" fill="#0a0103"/>` +
    `<path d="${CAPE}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".2"/>` +
    `<g clip-path="url(#${P}-capa-clip)"><path d="M84 260C74 320 66 380 62 430M216 260C226 320 234 380 238 430M100 300C96 360 94 400 94 430M200 300C204 360 206 400 206 430" fill="none" stroke="#000" stroke-width="5" stroke-opacity=".5" filter="url(#${P}-b1)"/></g>`;
  // A armadura: as placas, a textura, as bordas carmim, os rebites e as linhas das lâminas articuladas.
  const trim = (d: string): string => `<path d="${d}" fill="none" stroke="url(#${P}-carmim)" stroke-width="1.2"/>`;
  const armadura =
    `<path d="${LEG_L}" fill="url(#${P}-aco-v)"/><path d="${LEG_R}" fill="url(#${P}-aco-v)"/>` +
    `<path d="M116 360H147M184 360H153M115 380H147M185 380H153M114 400H146M186 400H154" stroke="#000" stroke-width="1.2"/>` +
    `<path d="M118 358L132 350L146 358M182 358L168 350L154 358" fill="none" stroke="#6a6a78" stroke-width=".8"/>` +
    `<path d="${FAULDS}" fill="url(#${P}-aco)"/>` +
    `<path d="M110 288H190M108 302H192M106 316H194" stroke="#000" stroke-width="1.4"/><path d="M110 287H190M108 301H192M106 315H194" stroke="#6a6a78" stroke-width=".5"/>` +
    trim('M104 330Q150 342 196 330') +
    `<path d="${BREAST}" fill="url(#${P}-aco)"/>` +
    `<path d="M150 198V282" stroke="#000" stroke-width="1.2"/><path d="M149 198V282" stroke="#6a6a78" stroke-width=".5"/>` +
    trim(BREAST) +
    // Um emblema gravado no peito: uma cruz pontuda em carmim.
    `<path d="M150 214L154 226L166 230L154 234L150 252L146 234L134 230L146 226Z" fill="url(#${P}-carmim)" stroke="#000" stroke-width=".6"/>` +
    `<path d="${GORGET}" fill="url(#${P}-aco-v)"/>` +
    `<path d="M126 192H174M124 200H176" stroke="#000" stroke-width="1"/>` +
    `<path d="${ARM_L}" fill="url(#${P}-aco)"/><path d="${ARM_R}" fill="url(#${P}-aco)"/>` +
    `<path d="M86 250L100 244M92 266L104 256M216 246L204 240" stroke="#000" stroke-width="1.2"/>` +
    `<path d="${PAULDRON_L}" fill="url(#${P}-aco)"/><path d="${PAULDRON_R}" fill="url(#${P}-aco)"/>` +
    `<path d="M78 208Q104 196 136 204M80 218Q106 208 134 214M222 208Q196 196 164 204M220 218Q194 208 166 214" fill="none" stroke="#000" stroke-width="1.2"/>` +
    trim(PAULDRON_L) +
    trim(PAULDRON_R) +
    `<path d="M88 192L76 168L98 186ZM212 192L224 168L202 186Z" fill="url(#${P}-aco)" stroke="#000" stroke-width=".6"/>` +
    [
      [92, 222],
      [104, 224],
      [116, 222],
      [208, 222],
      [196, 224],
      [184, 222],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#8a8a98"/>`)
      .join('') +
    `<g clip-path="url(#${P}-placas-clip)"><rect width="300" height="420" fill="#fff" filter="url(#${P}-aco-tex)" opacity=".18"/>` +
    // O brilho frio do raio nas placas (do lado direito, de cima).
    `<ellipse cx="176" cy="216" rx="14" ry="8" fill="#c8d4ff" fill-opacity=".3" filter="url(#${P}-b3)"/><ellipse cx="200" cy="196" rx="14" ry="6" fill="#c8d4ff" fill-opacity=".35" filter="url(#${P}-b3)"/>` +
    `<ellipse cx="166" cy="296" rx="12" ry="6" fill="#c8d4ff" fill-opacity=".2" filter="url(#${P}-b3)"/></g>`;
  // O montante atravessado no corpo.
  const swordBody =
    `<path d="M-5 50H5L4.4 ${f(len - 18)}L0 ${f(len)}L-4.4 ${f(len - 18)}Z" fill="url(#${P}-lamina)"/>` +
    `<path d="M0 54V${f(len - 20)}" stroke="#1a1a20" stroke-width="1.2"/><path d="M-1 54V${f(len - 20)}" stroke="#fff" stroke-width=".4" stroke-opacity=".6"/>` +
    `<path d="M-3.4 0H3.4L4 44H-4Z" fill="#141014"/>` +
    `<path d="M-3.4 4H3.4M-3.5 10H3.5M-3.6 16H3.6M-3.7 22H3.7M-3.8 28H3.8M-3.9 34H3.9M-4 40H4" stroke="#8a0e22" stroke-width="1.2"/>` +
    `<path d="M-26 44Q-30 48 -26 52H26Q30 48 26 44Z" fill="url(#${P}-aco)" stroke="#000" stroke-width=".7"/>` +
    `<path d="M-28 46L-34 40M28 46L34 40" stroke="#22222a" stroke-width="3" stroke-linecap="round"/>` +
    `<circle cx="0" cy="48" r="3" fill="#c0102a"/>` +
    `<path d="M0 -10L6 -3L0 4L-6 -3Z" fill="url(#${P}-aco)" stroke="#000" stroke-width=".6"/><circle cx="0" cy="-3" r="2" fill="#c0102a"/>`;
  const espada = `<g transform="translate(${POMMEL[0]} ${POMMEL[1]}) rotate(${f(deg)})">${swordBody}</g>`;
  const maos =
    `<path d="${HAND_L}" fill="url(#${P}-aco)" stroke="#000" stroke-width=".5"/>` +
    `<path d="M156 272L170 268M156 278L171 274M157 284L170 280" stroke="#000" stroke-width="1"/>` +
    `<path d="${HAND_R}" fill="url(#${P}-aco)" stroke="#000" stroke-width=".5"/>` +
    `<path d="M178 250L192 246M178 256L193 252M180 262L192 258" stroke="#000" stroke-width="1"/>`;
  // O elmo fechado: a crista, a fenda acesa, os furos de respiro, e o penacho carmim ao vento.
  let holes = '';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) holes += `<circle cx="${f(158 + i * 3.4)}" cy="${f(170 + j * 4)}" r=".9" fill="#000"/>`;
  const penacho =
    `<path d="M150 116Q162 92 190 96Q214 100 224 124Q208 112 192 114Q174 118 156 126Z" fill="url(#${P}-carmim)"/>` +
    `<path d="M156 118Q174 104 196 106M158 122Q180 110 206 114M160 124Q186 116 214 120" fill="none" stroke="#4a0208" stroke-width=".7"/>` +
    `<path d="M154 116Q170 98 192 100" fill="none" stroke="#ff8a8a" stroke-width=".8" stroke-opacity=".7"/>`;
  const elmo =
    penacho +
    `<path d="${HELM}" fill="url(#${P}-aco)"/>` +
    `<path d="M150 112V190" stroke="#000" stroke-width="1.4"/><path d="M148.8 114V188" stroke="#8a8a98" stroke-width=".5"/>` +
    trim('M126 160Q124 120 150 112Q176 120 174 160') +
    `<path d="M132 148H168L166 155H134Z" fill="#000"/>` +
    `<path d="M135 150.4H165" stroke="url(#${P}-fenda)" stroke-width="3"/><path d="M137 151H163" stroke="#fff0e0" stroke-width=".8"/>` +
    `<ellipse cx="150" cy="151" rx="24" ry="6" fill="#ff3020" fill-opacity=".35" filter="url(#${P}-b2)"/>` +
    holes;

  const corpo = capa + armadura + espada + maos + elmo;
  const luz =
    `<g mask="url(#${P}-recorte)">${piecesFill(PIECES, '#dce4ff')}</g>` +
    `<path d="M168 120Q176 130 174 160" fill="none" stroke="#eef2ff" stroke-width="1.2" stroke-opacity=".8" filter="url(#${P}-b05)"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: as poças com o reflexo vermelho da fenda, e os respingos
  let ripples = '';
  for (let i = 0; i < 12; i++) {
    const x = between(r, 20, 280);
    const y = between(r, 396, 418);
    ripples += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(between(r, 3, 8))}" ry="${f(between(r, 0.8, 1.6))}" fill="none" stroke="#c8d4ff" stroke-width=".4" stroke-opacity=".5"/>`;
  }
  const primeiroPlano =
    `<ellipse cx="150" cy="412" rx="120" ry="10" fill="#3a0a10" fill-opacity=".5" filter="url(#${P}-b3)"/>` +
    `<path d="M140 404H160" stroke="#ff3020" stroke-width="2" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    ripples +
    calmShade(`${P}-calmo`, '#040306', 0.55);

  // ---- efeitos: a chuva caindo inclinada, as gotas que batem no aço
  let rain = '';
  for (let i = 0; i < 140; i++) {
    const x = between(r, -20, 320);
    const y = between(r, -10, 420);
    const l = between(r, 8, 18);
    rain += `M${f(x)} ${f(y)}l${f(-l * 0.25)} ${f(l)}`;
  }
  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    `<path d="${rain}" stroke="#c8d4ff" stroke-width=".5" stroke-opacity=".35"/>` +
    `<g fill="#e8ecff">${motes(5052, 30, 170, 220, 60, 100, 0.3, 0.8)}</g>` +
    `</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const cavaleiroNegro: CardSpec = {
  deck: 'humano',
  file: '05-cavaleiro-negro',
  key: '05',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'Um cavaleiro de armadura negra com filetes carmim e a fenda do elmo acesa, segurando o montante atravessado, sob a tempestade.',
  draw,
};
