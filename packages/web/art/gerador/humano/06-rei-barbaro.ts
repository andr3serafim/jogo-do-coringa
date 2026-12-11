/**
 * Humano 6, o Rei Bárbaro (faixa 3: soberano de força descomunal). Visto de baixo, sentado no trono de pedra: os ombros vão de uma borda à
 * outra da carta e a cabeça fica pequena diante do tronco. Coroa de ouro com chifres enormes, pintura de guerra nos olhos, que brilham;
 * barba ruiva trançada até o peito; o manto de pele com dois crânios de boi nos ombros; tatuagens nos braços. As duas mãos descansam no
 * pomo do machado de lâmina dupla, cravado entre os pés. A luz vem de baixo, de um braseiro fora de quadro à esquerda, e sobe com as
 * faíscas; o lado direito fica na sombra. Família de cor: brasa e ouro sobre a pedra escura do salão.
 */
import { between, blurs, f, group, motes, piecesFill, rimMaskPieces, rng, roughFilter, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { ash, bokeh, calmShade, grain, silhouette, smokeFilter, sparkLayer, sparks, strands, tuft } from './comum.ts';

const P = 'h06';

/** O braseiro, fora de quadro embaixo à esquerda: a luz sobe dele. */
const FIRE: Pt = [10, 390];

const MANE = 'M118 150Q110 116 150 108Q190 116 182 150Q198 182 196 232Q180 226 172 208Q174 176 166 158Q150 150 134 158Q126 176 128 208Q120 226 104 232Q102 182 118 150Z';
const FUR =
  'M8 238Q14 200 58 190Q100 184 124 198H176Q200 184 242 190Q286 200 292 238Q296 264 288 286Q268 274 252 284Q236 266 216 266L198 246H102L84 266Q64 266 48 284Q32 274 12 286Q4 264 8 238Z';
const ARM_L = 'M30 256Q10 278 14 318Q18 350 44 360Q68 362 78 340Q88 312 84 282Q80 260 60 250Z';
const ARM_R = 'M270 256Q290 278 286 318Q282 350 256 360Q232 362 222 340Q212 312 216 282Q220 260 240 250Z';
const FOREARM_L = 'M36 346Q56 320 124 292Q136 296 140 314Q86 346 68 368Q40 374 36 346Z';
const FOREARM_R = 'M264 346Q244 320 176 292Q164 296 160 314Q214 346 232 368Q260 374 264 346Z';
const CHEST = 'M82 214Q150 194 218 214Q228 252 216 292Q206 318 196 334H104Q94 318 84 292Q72 252 82 214Z';
const NECK = 'M134 186H166L172 212H128Z';
const FACE = 'M130 158Q130 134 150 132Q170 134 170 158Q171 180 162 192Q150 200 138 192Q129 180 130 158Z';
const BEARD = 'M130 166Q124 194 134 216Q142 240 150 272Q158 240 166 216Q176 194 170 166Q164 184 150 186Q136 184 130 166Z';
const HORN_L = 'M128 148C108 152 86 148 74 138C66 131 62 124 64 116C72 128 86 134 102 135C114 136 122 134 130 132Z';
const HORN_R = 'M172 148C192 152 214 148 226 138C234 131 238 124 236 116C228 128 214 134 198 135C186 136 178 134 170 132Z';
const BELT = 'M80 326H220L222 348H78Z';
const SKIRT = 'M78 346H222L234 404Q192 414 150 408Q108 414 66 404Z';
const HAFT = 'M146.4 280H153.6L154.4 420H145.6Z';
const BLADE_L = 'M146 352Q126 350 104 340Q92 368 94 392Q96 412 104 430H146Z';
const BLADE_R = 'M154 352Q174 350 196 340Q208 368 206 392Q204 412 196 430H154Z';
const HAND_L = 'M122 292Q122 280 134 278H150Q158 282 156 296Q154 310 142 314H130Q120 308 122 292Z';
const HAND_R = 'M178 284Q178 272 166 270H150Q142 274 144 288Q146 302 158 306H170Q180 300 178 284Z';

const PIECES = [FUR, ARM_L, ARM_R, CHEST, BELT, SKIRT, FOREARM_L, FOREARM_R, NECK, MANE, FACE, BEARD, HORN_L, HORN_R, BLADE_L, BLADE_R, HAFT, HAND_L, HAND_R];

/** Um crânio de boi, de frente, no centro `x, y`, com os chifres abertos; `s` é a escala. */
function oxSkull(x: number, y: number, s: number, p: string): string {
  const t = (d: string, fill: string, extra = ''): string => `<path d="${d}" fill="${fill}" transform="translate(${f(x)} ${f(y)}) scale(${f(s)})"${extra}/>`;
  const horns = 'M-8 -6Q-20 -10 -27 -24Q-24 -12 -18 -6Q-14 -2 -10 0ZM8 -6Q20 -10 27 -24Q24 -12 18 -6Q14 -2 10 0Z';
  const skull = 'M-10 -8Q0 -13 10 -8Q12 4 6 14Q2 21 0 21Q-2 21 -6 14Q-12 4 -10 -8Z';
  return (
    t(horns, `url(#${p}-osso)`, ` stroke="#2a1a0c" stroke-width="${f(0.7 / s)}"`) +
    t(skull, `url(#${p}-osso)`, ` stroke="#2a1a0c" stroke-width="${f(0.7 / s)}"`) +
    t('M-9 -4Q0 -8 9 -4', 'none', ` stroke="#7a6248" stroke-width="${f(0.5 / s)}"`) +
    t('M-6.4 -2Q-3 -4.4 -.8 -1Q-3 3.4 -6.4 1ZM6.4 -2Q3 -4.4 .8 -1Q3 3.4 6.4 1Z', '#120802') +
    t('M-2 12Q0 9.6 2 12Q1 15 0 15Q-1 15 -2 12Z', '#120802') +
    t('M-4 17L-3 19M0 17.6V20M4 17L3 19', 'none', ` stroke="#3a2a1a" stroke-width="${f(0.5 / s)}"`) +
    // Uma rachadura na testa do crânio.
    t('M3 -9L1 -5L3 -3L1 1', 'none', ` stroke="#3a2a1a" stroke-width="${f(0.4 / s)}"`)
  );
}

/** Uma moeda de ouro deitada (elipse com a borda). */
function coin(x: number, y: number, rx: number, p: string): string {
  return `<ellipse cx="${f(x)}" cy="${f(y + 1.2)}" rx="${f(rx)}" ry="${f(rx * 0.42)}" fill="#4a2c06"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(rx * 0.42)}" fill="url(#${p}-moeda)"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx * 0.62)}" ry="${f(rx * 0.24)}" fill="none" stroke="#8a5a10" stroke-width=".5"/>`;
}

function draw() {
  const r = rng(606);
  const [fx, fy] = FIRE;

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, 3, -3)}
${silhouette(`${P}-silhueta`, PIECES)}
${roughFilter(`${P}-pelo`, 0.11, 7, 61)}
${grain(`${P}-pele-tex`, 0.7, 0.7, 62, 0.9, [0.2, 0.08, 0.02])}
${grain(`${P}-pedra-tex`, 0.06, 0.09, 63, 1.4)}
${grain(`${P}-aco-tex`, 2, 0.08, 64, 1)}
${smokeFilter(`${P}-fumaca`, 65, [0.35, 0.2, 0.12])}
<clipPath id="${P}-peito-clip"><path d="${CHEST}"/></clipPath>
<clipPath id="${P}-braco-clip"><path d="${ARM_L}${ARM_R}${FOREARM_L}${FOREARM_R}"/></clipPath>
<linearGradient id="${P}-salao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040306"/><stop offset=".55" stop-color="#0e0c10"/><stop offset="1" stop-color="#030203"/></linearGradient>
<radialGradient id="${P}-brasa" gradientUnits="userSpaceOnUse" cx="${fx}" cy="${fy}" r="330"><stop offset="0" stop-color="#fff0c0"/><stop offset=".05" stop-color="#ffb04a" stop-opacity=".95"/><stop offset=".2" stop-color="#c2561c" stop-opacity=".55"/><stop offset=".5" stop-color="#4a1a0a" stop-opacity=".2"/><stop offset="1" stop-color="#4a1a0a" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-luz-figura" gradientUnits="userSpaceOnUse" cx="${fx + 20}" cy="${fy}" r="300"><stop offset="0" stop-color="#ffc070" stop-opacity=".85"/><stop offset=".35" stop-color="#e07a2a" stop-opacity=".35"/><stop offset=".7" stop-color="#7a2a0a" stop-opacity=".1"/><stop offset="1" stop-color="#7a2a0a" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-sombra-dir" gradientUnits="userSpaceOnUse" x1="120" y1="0" x2="300" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".65"/></linearGradient>
<linearGradient id="${P}-pedra" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3a2618"/><stop offset=".4" stop-color="#16120f"/><stop offset="1" stop-color="#08070a"/></linearGradient>
<linearGradient id="${P}-pele" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#f0b080"/><stop offset=".35" stop-color="#b06a3e"/><stop offset=".7" stop-color="#5a2e18"/><stop offset="1" stop-color="#22100a"/></linearGradient>
<linearGradient id="${P}-pelo-g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fff0d8"/><stop offset=".4" stop-color="#b8aa98"/><stop offset=".75" stop-color="#4a423a"/><stop offset="1" stop-color="#1a1714"/></linearGradient>
<linearGradient id="${P}-ruivo" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#ffa060"/><stop offset=".4" stop-color="#b0441a"/><stop offset=".8" stop-color="#4a1006"/><stop offset="1" stop-color="#1e0604"/></linearGradient>
<linearGradient id="${P}-ouro" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fff0b0"/><stop offset=".3" stop-color="#e8ae40"/><stop offset=".65" stop-color="#8a5a14"/><stop offset="1" stop-color="#2a1604"/></linearGradient>
<linearGradient id="${P}-osso" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fff4dc"/><stop offset=".45" stop-color="#c8b494"/><stop offset="1" stop-color="#3a2e22"/></linearGradient>
<linearGradient id="${P}-aco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f8d0a0"/><stop offset=".25" stop-color="#b8b4ae"/><stop offset=".5" stop-color="#e8eaec"/><stop offset=".75" stop-color="#5a5e64"/><stop offset="1" stop-color="#16181c"/></linearGradient>
<linearGradient id="${P}-cabo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d89a5a"/><stop offset=".5" stop-color="#6a4426"/><stop offset="1" stop-color="#1e120a"/></linearGradient>
<radialGradient id="${P}-olho" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8d0"/><stop offset=".45" stop-color="#ffb030"/><stop offset="1" stop-color="#ff6a10" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-moeda" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#fff6c0"/><stop offset=".4" stop-color="#ffc84a"/><stop offset="1" stop-color="#a8700e"/></radialGradient>
<radialGradient id="${P}-chama" cx=".5" cy=".9" r=".9"><stop offset="0" stop-color="#fff6c8"/><stop offset=".3" stop-color="#ffb448"/><stop offset=".7" stop-color="#e2541c"/><stop offset="1" stop-color="#8a1e0c" stop-opacity=".6"/></radialGradient>
<linearGradient id="${P}-fumaca-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-fumaca-m" maskUnits="userSpaceOnUse" x="0" y="120" width="300" height="260"><rect y="120" width="300" height="260" fill="url(#${P}-fumaca-g)"/></mask>`;

  // ---- fundo: o salão escuro, o trono enorme de pedra com chifres, a fumaça e a luz do braseiro
  const throne =
    'M34 430V120Q34 92 60 84L52 40Q70 62 84 70Q100 52 120 60H180Q200 52 216 70Q230 62 248 40L240 84Q266 92 266 120V430Z';
  const throneHorns =
    'M60 86Q34 70 26 40Q22 22 30 10Q32 34 46 50Q58 62 76 68ZM240 86Q266 70 274 40Q278 22 270 10Q268 34 254 50Q242 62 224 68Z';
  let carving = '';
  for (let y = 100; y < 200; y += 14) carving += `M48 ${y}h10M242 ${y}h10`;
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-salao)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-brasa)" opacity=".8"/>` +
    `<g filter="url(#${P}-b3)">${bokeh(6063, 26, 0, 140, 300, 300, ['#ff9a4a', '#ffd070'], 3, 9, 0.18)}</g>`;
  const fundoMeio =
    `<path d="${throne}" fill="url(#${P}-pedra)"/>` +
    `<path d="${throne}" fill="#fff" filter="url(#${P}-pedra-tex)" opacity=".35"/>` +
    `<path d="${throneHorns}" fill="url(#${P}-osso)" opacity=".75"/>` +
    `<path d="M34 120Q34 92 60 84M84 70Q100 52 120 60H180" fill="none" stroke="#ffb060" stroke-width="1.2" stroke-opacity=".5"/>` +
    `<path d="${carving}" stroke="#000" stroke-width="2" stroke-opacity=".5"/>` +
    `<rect x="0" y="120" width="300" height="260" fill="#fff" filter="url(#${P}-fumaca)" mask="url(#${P}-fumaca-m)" opacity=".35"/>` +
    `<rect width="300" height="420" fill="#030203" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o rei
  const sombra = `<g filter="url(#${P}-b6)" transform="translate(7 -4)" fill="#000" fill-opacity=".7">${piecesFill(PIECES, '#000')}</g>`;

  // O manto de pele: a base áspera, tufos na borda de baixo e por cima, e fios.
  let tufts = '';
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const x = 10 + t * 280;
    if (x > 100 && x < 200) continue;
    const y = 252 + Math.abs(t - 0.5) * 50 + between(r, -4, 6);
    tufts += tuft([x, y], between(r, -25, 25), between(r, 12, 22), between(r, 3, 5));
  }
  let topTufts = '';
  for (let i = 0; i < 30; i++) {
    const x = between(r, 14, 286);
    if (x > 112 && x < 188) continue;
    const y = between(r, 196, 240);
    topTufts += tuft([x, y], between(r, -40, 40), between(r, 8, 14), between(r, 2, 3.4));
  }
  const pele =
    `<path d="${FUR}" fill="url(#${P}-pelo-g)" filter="url(#${P}-pelo)"/>` +
    `<path d="${tufts}" fill="url(#${P}-pelo-g)" filter="url(#${P}-pelo)"/>` +
    `<path d="${topTufts}" fill="#fff6e6" fill-opacity=".35"/>` +
    `<path d="${strands(6064, 40, [16, 214], [110, 202], 6, 26, 4)}${strands(6065, 40, [190, 202], [284, 214], -6, 26, 4)}" fill="none" stroke="#2a241e" stroke-width=".7" stroke-opacity=".7"/>`;

  // Os braços: músculo, tatuagens de nós e braceletes de ouro.
  const knot = (x: number, y: number, s: number, flip: number): string =>
    `<path d="M0 0c4-6 10-6 12 0s-2 10-8 8-6-8 0-12 14-2 14 6M2 10c6 4 12 2 14-4" transform="translate(${x} ${y}) scale(${f(s * flip)} ${f(s)})" fill="none" stroke="#141a2a" stroke-width="${f(1.6 / s)}" stroke-opacity=".65" stroke-linecap="round"/>`;
  const bracos =
    `<path d="${ARM_L}" fill="url(#${P}-pele)"/><path d="${ARM_R}" fill="url(#${P}-pele)"/>` +
    // O volume dos braços: o bíceps aceso, a sombra embaixo dele e na dobra do cotovelo.
    `<g clip-path="url(#${P}-braco-clip)">` +
    `<ellipse cx="40" cy="296" rx="18" ry="26" fill="#ffc890" fill-opacity=".3" filter="url(#${P}-b6)"/><ellipse cx="260" cy="296" rx="18" ry="26" fill="#ffc890" fill-opacity=".12" filter="url(#${P}-b6)"/>` +
    `<path d="M22 326Q48 340 80 322M278 326Q252 340 220 322" stroke="#2a0e04" stroke-width="7" stroke-opacity=".55" fill="none" filter="url(#${P}-b3)"/>` +
    `<path d="M60 348Q90 326 128 304M240 348Q210 326 172 304" stroke="#ffc890" stroke-width="6" stroke-opacity=".22" fill="none" filter="url(#${P}-b3)"/>` +
    `</g>` +
    knot(30, 292, 1.3, 1) +
    knot(270, 292, 1.3, -1) +
    `<path d="${FOREARM_L}" fill="url(#${P}-pele)"/><path d="${FOREARM_R}" fill="url(#${P}-pele)"/>` +
    `<path d="M60 334Q90 318 120 306M240 334Q210 318 180 306" fill="none" stroke="#3a1a0c" stroke-width="1.1" stroke-opacity=".7"/>` +
    // Os braceletes de ouro, largos, com rebites.
    `<path d="M92 304L114 294L124 318L102 330ZM208 304L186 294L176 318L198 330Z" fill="url(#${P}-ouro)" stroke="#2a1604" stroke-width=".7"/>` +
    `<path d="M96 308L116 299M204 308L184 299M100 322L120 312M200 322L180 312" stroke="#fff0b0" stroke-width=".6" stroke-opacity=".8"/>` +
    [
      [104, 312],
      [112, 308],
      [196, 312],
      [188, 308],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff0b0"/>`)
      .join('');

  // O peito: músculo, cicatrizes, o torque e a corrente.
  // O volume do peito: sombras suaves (desfocadas) sob os peitorais, entre os gomos do abdômen e no meio; luz por cima deles.
  const abs = [
    [130, 274],
    [170, 274],
    [132, 298],
    [168, 298],
    [134, 320],
    [166, 320],
  ]
    .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="14" ry="9"/>`)
    .join('');
  const tronco =
    `<path d="${CHEST}" fill="url(#${P}-pele)"/>` +
    `<g clip-path="url(#${P}-peito-clip)">` +
    `<path d="M88 246Q118 266 146 250L146 262Q116 278 86 258ZM212 246Q182 266 154 250L154 262Q184 278 214 258Z" fill="#2a0e04" fill-opacity=".6" filter="url(#${P}-b3)"/>` +
    `<path d="M150 214V334" stroke="#2a0e04" stroke-width="5" stroke-opacity=".45" filter="url(#${P}-b2)"/>` +
    `<g fill="#2a0e04" fill-opacity=".4" filter="url(#${P}-b2)" transform="translate(0 8)">${abs}</g>` +
    `<g fill="#ffc890" fill-opacity=".22" filter="url(#${P}-b3)">${abs}<ellipse cx="118" cy="232" rx="26" ry="14"/><ellipse cx="182" cy="232" rx="26" ry="14"/></g>` +
    `<path d="M86 214Q100 240 84 286" stroke="#2a0e04" stroke-width="8" stroke-opacity=".5" fill="none" filter="url(#${P}-b3)"/><path d="M214 214Q200 240 216 286" stroke="#2a0e04" stroke-width="8" stroke-opacity=".5" fill="none" filter="url(#${P}-b3)"/>` +
    `</g>` +
    `<path d="M96 250Q122 266 146 252M204 250Q178 266 154 252" fill="none" stroke="#3a1a0c" stroke-width="1.2" stroke-linecap="round" stroke-opacity=".8"/>` +
    `<path d="M178 216L196 250M182 214L198 244M110 262L122 282" stroke="#e8a890" stroke-width="1" stroke-opacity=".6"/>` +
    // Uma corrente de ouro que cruza o peito.
    (() => {
      let c = '';
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const x = 96 + t * 108;
        const y = 232 + Math.sin(t * Math.PI) * 30;
        c += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="3" ry="2" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.3" transform="rotate(${i % 2 ? 60 : 0} ${f(x)} ${f(y)})"/>`;
      }
      return c;
    })() +
    `<path d="${BELT}" fill="#22140a"/><path d="M80 328H220" stroke="#8a5a30" stroke-width=".8"/>` +
    [92, 112, 188, 208].map((x) => `<rect x="${x - 6}" y="329" width="12" height="16" rx="2" fill="url(#${P}-ouro)" stroke="#2a1604" stroke-width=".6"/>`).join('') +
    `<path d="${SKIRT}" fill="url(#${P}-pelo-g)" filter="url(#${P}-pelo)" opacity=".85"/>` +
    `<path d="${SKIRT}" fill="#000" fill-opacity=".35"/>`;

  // O machado: o cabo, as lâminas de aço com o fio claro, a gravura e o pomo; e as mãos sobre ele.
  const machado =
    `<path d="${HAFT}" fill="url(#${P}-cabo)"/>` +
    `<path d="M146 300H154M146 308H154M146 316H154M146 324H154" stroke="#140a04" stroke-width="1.6"/>` +
    `<path d="${BLADE_L}" fill="url(#${P}-aco)"/><path d="${BLADE_R}" fill="url(#${P}-aco)"/>` +
    `<path d="${BLADE_L}${BLADE_R}" fill="#fff" filter="url(#${P}-aco-tex)" opacity=".45"/>` +
    `<path d="M104 340Q92 368 94 392Q96 412 104 430M196 340Q208 368 206 392Q204 412 196 430" fill="none" stroke="#fff6e0" stroke-width="1.6"/>` +
    `<path d="M138 366Q120 374 114 392Q116 408 126 420M162 366Q180 374 186 392Q184 408 174 420" fill="none" stroke="url(#${P}-ouro)" stroke-width="2.2"/>` +
    `<path d="M126 384l6-4 4 6-6 4zM174 384l-6-4-4 6 6 4z" fill="url(#${P}-ouro)"/>` +
    `<circle cx="150" cy="378" r="10" fill="url(#${P}-ouro)" stroke="#2a1604" stroke-width="1"/><circle cx="150" cy="378" r="4" fill="#a8121a"/><circle cx="148.6" cy="376.6" r="1.3" fill="#fff" fill-opacity=".8"/>` +
    // O pomo, uma esfera de ouro com espigões.
    `<path d="M150 266L153 274L160 272L156 279L150 282L144 279L140 272L147 274Z" fill="url(#${P}-ouro)"/>`;
  // Os dois punhos fechados sobre o pomo, um sobre o outro: os nós dos dedos e o polegar.
  // De frente, o punho em volta de um cabo em pé: os quatro dedos dobrados em faixas horizontais, o polegar cruzando por cima.
  const fist = (d: string, x0: number, x1: number, y0: number, dir: number): string => {
    let bands = '';
    for (let i = 0; i < 4; i++) {
      const y = y0 + 6 + i * 6.6;
      bands += `<path d="M${f(x0 + 2)} ${f(y + 5.6)}Q${f((x0 + x1) / 2)} ${f(y + 7.4)} ${f(x1 - 2)} ${f(y + 5.6)}" fill="none" stroke="#3a1a0c" stroke-width="1.1" stroke-linecap="round"/>`;
      bands += `<path d="M${f(x0 + 3)} ${f(y + 1.6)}Q${f((x0 + x1) / 2)} ${f(y + 3)} ${f(x1 - 3)} ${f(y + 1.6)}" fill="none" stroke="#ffc890" stroke-width="1.4" stroke-opacity=".35" stroke-linecap="round"/>`;
    }
    const tx = dir > 0 ? x1 - 4 : x0 + 4;
    const thumb = `<path d="M${f(tx)} ${f(y0 + 14)}Q${f(tx - dir * 2)} ${f(y0 + 1)} ${f(tx - dir * 14)} ${f(y0 + 2)}Q${f(tx - dir * 18)} ${f(y0 + 5)} ${f(tx - dir * 14)} ${f(y0 + 8)}Q${f(tx - dir * 6)} ${f(y0 + 8)} ${f(tx - dir * 4)} ${f(y0 + 16)}Z" fill="url(#${P}-pele)" stroke="#3a1a0c" stroke-width=".8"/>`;
    return `<path d="${d}" fill="url(#${P}-pele)"/>${bands}${thumb}`;
  };
  const maos =
    fist(HAND_L, 122, 156, 278, -1) +
    `<ellipse cx="160" cy="304" rx="20" ry="5" fill="#000" fill-opacity=".45" filter="url(#${P}-b2)"/>` +
    fist(HAND_R, 144, 178, 270, 1);

  // A cabeça: a juba ruiva, o rosto duro com a pintura de guerra e os olhos acesos, a barba trançada, a coroa com chifres.
  const cabeca =
    `<path d="${MANE}" fill="url(#${P}-ruivo)"/>` +
    `<path d="${strands(6066, 9, [120, 150], [106, 222], 4, 14, 2)}${strands(6067, 9, [180, 150], [194, 222], -4, 14, 2)}" fill="none" stroke="#2a0804" stroke-width=".7" stroke-opacity=".45"/>` +
    `<path d="${NECK}" fill="url(#${P}-pele)"/>` +
    `<path d="M132 196Q150 206 168 196" fill="none" stroke="#3a1a0c" stroke-width="1.2"/>` +
    `<path d="${FACE}" fill="url(#${P}-pele)"/>` +
    `<path d="${FACE}" fill="#fff" filter="url(#${P}-pele-tex)" opacity=".5"/>` +
    // A pintura de guerra: uma faixa escura de têmpora a têmpora, sobre os olhos.
    `<path d="M129 152Q150 146 171 152L170 166Q150 162 130 166Z" fill="#101624" fill-opacity=".85"/>` +
    `<path d="M136 150L134 142M164 150L166 142" stroke="#101624" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M134 154Q142 151 148 156M152 156Q158 151 166 154" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round"/>` +
    `<ellipse cx="142" cy="159" rx="3.4" ry="1.6" fill="url(#${P}-olho)"/><ellipse cx="158" cy="159" rx="3.4" ry="1.6" fill="url(#${P}-olho)"/>` +
    `<circle cx="142" cy="159" r="6" fill="#ffa030" fill-opacity=".35" filter="url(#${P}-b2)"/><circle cx="158" cy="159" r="6" fill="#ffa030" fill-opacity=".35" filter="url(#${P}-b2)"/>` +
    `<path d="M150 158L146 172Q150 175 154 172" fill="none" stroke="#3a1a0c" stroke-width="1.1"/><path d="M147.6 162L145.6 171" stroke="#ffd0a0" stroke-width=".9" stroke-opacity=".8"/>` +
    // A cicatriz no rosto.
    `<path d="M160 164L166 180" stroke="#e8a890" stroke-width="1.1" stroke-opacity=".8"/><path d="M161 168l3-1M162.6 172l3-1M164 176l3-1" stroke="#7a3a2a" stroke-width=".6"/>` +
    `<path d="${BEARD}" fill="url(#${P}-ruivo)"/>` +
    `<path d="${strands(6068, 10, [134, 178], [166, 178], 0, 34, 2)}" fill="none" stroke="#2a0804" stroke-width=".7" stroke-opacity=".45"/>` +
    `<path d="M140 190Q146 220 150 262" fill="none" stroke="#ffb070" stroke-width="2" stroke-opacity=".35" filter="url(#${P}-b1)"/>` +
    `<path d="M134 178Q150 172 166 178Q158 184 150 182Q142 184 134 178Z" fill="#5a1a08"/>` +
    `<path d="M146 200Q147 226 150 268M154 200Q153 226 150 268" fill="none" stroke="#2a0804" stroke-width="1.2"/>` +
    [222, 238, 252].map((y, i) => `<rect x="${f(145.6 + i * 0.6)}" y="${y}" width="${f(8.8 - i * 1.2)}" height="4.4" rx="1.2" fill="url(#${P}-ouro)" stroke="#2a1604" stroke-width=".4"/>`).join('');
  const coroa =
    `<path d="${HORN_L}" fill="url(#${P}-osso)" stroke="#2a1a0c" stroke-width=".7"/><path d="${HORN_R}" fill="url(#${P}-osso)" stroke="#2a1a0c" stroke-width=".7"/>` +
    `<path d="M70 124Q84 134 104 134M230 124Q216 134 196 134M78 132l3-5M88 136l2-6M98 138l1-6M222 132l-3-5M212 136l-2-6M202 138l-1-6" fill="none" stroke="#5a4a36" stroke-width=".7"/>` +
    `<path d="M126 148Q150 138 174 148L172 132L164 138L158 118L152 132L150 104L148 132L142 118L136 138L128 132Z" fill="url(#${P}-ouro)" stroke="#2a1604" stroke-width=".9"/>` +
    `<path d="M127 146Q150 137 173 146" fill="none" stroke="#fff0b0" stroke-width=".9"/>` +
    `<circle cx="150" cy="141" r="3.2" fill="#a8121a" stroke="#2a1604" stroke-width=".5"/><circle cx="149" cy="140" r="1" fill="#fff" fill-opacity=".8"/>` +
    `<circle cx="138" cy="143" r="1.8" fill="#127a6a"/><circle cx="162" cy="143" r="1.8" fill="#127a6a"/>`;

  const ombros = oxSkull(58, 214, 1.55, P) + oxSkull(242, 214, 1.55, P);
  const corpo = pele + bracos + tronco + machado + maos + ombros + cabeca + coroa;
  const luz =
    `<g mask="url(#${P}-recorte)">${piecesFill(PIECES, '#ffbe6a')}</g>` +
    `<rect width="300" height="420" fill="url(#${P}-luz-figura)" mask="url(#${P}-silhueta)" opacity=".3"/>` +
    `<rect width="300" height="420" fill="url(#${P}-sombra-dir)" mask="url(#${P}-silhueta)"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: as chamas do braseiro no canto e o ouro espalhado aos pés, à esquerda
  let coins = '';
  for (let i = 0; i < 26; i++) {
    const x = between(r, 4, 96);
    coins += coin(x, between(r, 396 + (x > 60 ? 6 : 0), 422), between(r, 3.6, 6), P);
  }
  const flames =
    `<circle cx="${fx}" cy="${fy - 20}" r="54" fill="#ff8a30" fill-opacity=".5" filter="url(#${P}-b12)"/>` +
    `<path d="M-10 420C-12 390 0 372 6 346C12 366 26 372 30 352C36 374 40 396 36 420Z" fill="url(#${P}-chama)"/>` +
    `<path d="M-4 420C-4 400 4 386 8 370C12 384 20 392 22 380C26 396 26 408 24 420Z" fill="#ffe8a0" fill-opacity=".8"/>`;
  const sp = sparks(6069, 70, 80, 250, 110, 170, -80, [4, 12], 30);
  const primeiroPlano =
    coins +
    flames +
    calmShade(`${P}-calmo`, '#030203', 0.6);

  // ---- efeitos: faíscas subindo do braseiro, brasas e cinza
  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    sparkLayer(sp, '#ffb050', '#fff0c0', `${P}-b2`, 0.6) +
    `<g fill="#ffb060">${motes(6070, 40, 70, 300, 90, 110, 0.4, 1.1)}</g>` +
    `<g fill="#8a7a6a">${ash(6071, 40, 10, 40, 290, 300)}</g>` +
    `</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const reiBarbaro: CardSpec = {
  deck: 'humano',
  file: '06-rei-barbaro',
  key: '06',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'Um rei bárbaro visto de baixo no trono de pedra, de coroa com chifres e pintura de guerra, com as mãos no pomo do machado de lâmina dupla.',
  draw,
};
