/**
 * Egito 8, Anúbis (faixa 4). O juiz dos mortos, colossal: de frente, da cintura para cima, atrás da balança em que pesa o coração contra a
 * pena de Maat; três almas do tamanho de um dedo esperam ao pé dela. O Coringa da raça é um busto de perfil em lápis-lazúli; este é de
 * corpo, de frente, em negro e prata. A luz é o portal pálido atrás dele, que recorta as orelhas; o coração acende o canto de baixo.
 */
import { blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { GLYPHS } from '../egipcio/tumba.ts';
import { abdomen, calm, el, film, fissure, linear, mirror, move, place, radial, ramp, relief, ribbon, round, spine } from './comum.ts';

const P = 'g08';

const HEAD = 'M150 122C137 122 126 128 122 141C119 152 121 163 127 172C132 180 136 188 138 198C139 208 144 214 150 214C156 214 161 208 162 198C164 188 168 180 173 172C179 163 181 152 178 141C174 128 163 122 150 122Z';
const EAR = 'M124 148C113 128 106 98 113 62C128 78 141 102 145 128C140 136 132 143 124 148Z';
const EAR_IN = 'M126 138C118 120 113 98 116 74C127 90 136 108 139 127C135 132 131 135 126 138Z';
const MUZZLE = 'M141 146C143 160 140 176 138.6 192C138 204 143 211 150 211C157 211 162 204 161.4 192C160 176 157 160 159 146C155 141 145 141 141 146Z';
const TORSO = 'M96 236C92 262 102 292 109 318C113 334 114 346 112 360H188C186 346 187 334 191 318C198 292 208 262 204 236C180 226 120 226 96 236Z';

function draw() {
  const r = rng(808);
  const zones = calm(P, '#04060a', 0.86);
  const grain = film(`${P}-grao`, 21, 0.13);
  const stone = (id: string, from: number, o: Partial<Parameters<typeof relief>[1]> = {}): string =>
    relief(`${P}-${id}`, { soft: 4, height: 10, from, elevation: 36, light: '#f0f6fa', diffuse: 1.7, ambient: 0.16, spec: 0.85, shine: 14, specColor: '#d0e4f0', ...o });
  const defs = `
${blurs(P)}
<clipPath id="${P}-cintura"><path d="M0 0H300V336H0Z"/></clipPath>
${zones.defs}${grain.defs}
${radial(`${P}-fundo`, [150, 196], 240, [[0, '#ffffff'], [0.2, '#e6f0f5'], [0.38, '#a6b8c4'], [0.58, '#4e5d69'], [0.8, '#171d24'], [1, '#06080c']], 1.15)}
${linear(`${P}-coluna-e`, [0, 0], [66, 0], [[0, '#07090d'], [0.6, '#2a333c'], [0.93, '#a8bac6'], [1, '#e8f2f8']])}
${linear(`${P}-coluna-d`, [300, 0], [234, 0], [[0, '#07090d'], [0.6, '#222a32'], [0.93, '#8a9ca8'], [1, '#d0dee8']])}
${linear(`${P}-chao`, [0, 352], [0, 420], [[0, '#7c8e9a'], [0.3, '#343f49'], [1, '#07090d']])}
${linear(`${P}-negro`, [0, 120], [0, 370], [[0, '#2e353d'], [0.4, '#1d2329'], [1, '#0e1115']])}
${linear(`${P}-focinho`, [0, 142], [0, 214], [[0, '#3c454e'], [0.6, '#262d34'], [1, '#14181c']])}
${linear(`${P}-ouro`, [0, 120], [0, 380], [[0, '#ffeeb8'], [0.4, '#dcae52'], [1, '#7a5420']])}
${radial(`${P}-brasa`, [62, 346], 120, [[0, '#ff8a6a', 0.7], [0.25, '#e03a2a', 0.36], [0.6, '#8a1414', 0.12], [1, '#4a0808', 0]])}
${radial(`${P}-pluma`, [154, 338], 60, [[0, '#ffffff', 0.6], [0.4, '#d0e8ff', 0.22], [1, '#a0c8ff', 0]])}
${stone('corpo', 268)}${stone('fina', 268, { soft: 1.3, height: 3.6, shine: 16 })}${stone('largo', 268, { soft: 7, height: 18, spec: 0.6, shine: 9 })}
${relief(`${P}-joia`.replace('joia', 'aurea'), { soft: 1.4, height: 4.6, from: 262, elevation: 36, light: '#ffffff', diffuse: 1.5, ambient: 0.18, spec: 1.2, shine: 18, specColor: '#fff4d8' })}
${relief(`${P}-lado-e`, { soft: 2.6, height: 8, from: 188, elevation: 14, light: '#000000', diffuse: 0, ambient: 0, spec: 1.3, shine: 20, specColor: '#e8f4ff' })}
${relief(`${P}-lado-d`, { soft: 2.6, height: 8, from: 352, elevation: 14, light: '#000000', diffuse: 0, ambient: 0, spec: 1.1, shine: 20, specColor: '#c8dcec' })}
${relief(`${P}-debaixo`, { soft: 4, height: 11, from: 128, elevation: 16, light: '#000000', diffuse: 0, ambient: 0, spec: 1.2, shine: 12, specColor: '#ff5a3a' })}
${relief(`${P}-pedra`, { soft: 1.8, height: 6.5, from: 0, elevation: 44, light: '#ffffff', diffuse: 1.3, ambient: 0.08, spec: 0, shine: 8, grain: { freq: '.045 .06', amount: 0.85, seed: 23 } })}
<filter id="${P}-nevoa" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".007 .02" numOctaves="5" seed="29"/><feColorMatrix type="matrix" values="0 0 0 0 .86  0 0 0 0 .93  0 0 0 0 1  0 3 0 0 -1.4"/></filter>
<mask id="${P}-rasa" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><linearGradient id="${P}-rasa-g" gradientUnits="userSpaceOnUse" x1="0" y1="270" x2="0" y2="420"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".3"/></linearGradient><rect width="300" height="420" fill="url(#${P}-rasa-g)"/></mask>
<linearGradient id="${P}-some-g" gradientUnits="userSpaceOnUse" x1="0" y1="330" x2="0" y2="404"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${P}-some" maskUnits="userSpaceOnUse" x="-20" y="0" width="340" height="420"><rect x="-20" width="340" height="420" fill="url(#${P}-some-g)"/></mask>
<linearGradient id="${P}-alma-g" gradientUnits="userSpaceOnUse" x1="0" y1="376" x2="0" y2="402"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${P}-alma" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-alma-g)"/></mask>
<clipPath id="${P}-touca"><path d="M150 118C128 118 112 130 106 152C102 176 98 206 92 246H126C130 220 130 196 128 172C124 150 134 134 150 134C166 134 176 150 172 172C170 196 170 220 174 246H208C202 206 198 176 194 152C188 130 172 118 150 118Z"/></clipPath>`;

  // ---- a Sala das Duas Verdades: o portal de luz entre dois pilonos de hieróglifos
  let signs = '';
  for (const x of [16, 38]) for (let y = 138; y < 340; y += 18) signs += `<path d="${GLYPHS[Math.floor(r() * GLYPHS.length)]}" transform="translate(${x} ${y}) scale(1.35)"/>`;
  let signsR = '';
  for (const x of [250, 272]) for (let y = 138; y < 340; y += 18) signsR += `<path d="${GLYPHS[Math.floor(r() * GLYPHS.length)]}" transform="translate(${x} ${y}) scale(1.35)"/>`;
  const carve = (d: string): string => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#04060a" stroke-width="1.3" stroke-opacity=".8">${d}</g><g stroke="#e0ecf4" stroke-width=".5" stroke-opacity=".45" transform="translate(.7 .8)">${d}</g></g>`;
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-fundo)"/>` +
    `<rect width="300" height="420" filter="url(#${P}-nevoa)" opacity=".35"/>` +
    // Raios que saem do portal.
    [-34, -20, -7, 7, 20, 34].map((a, i) => `<path d="M150 190L${f(150 + Math.sin(((a - 3) * Math.PI) / 180) * 330)} ${f(190 - Math.cos(((a - 3) * Math.PI) / 180) * 330)}L${f(150 + Math.sin(((a + 3) * Math.PI) / 180) * 330)} ${f(190 - Math.cos(((a + 3) * Math.PI) / 180) * 330)}Z" fill="#e8f4ff" fill-opacity="${i % 2 ? 0.1 : 0.16}" filter="url(#${P}-b6)"/>`).join('');
  const meio =
    el('M-6 -6H58L66 366H-6Z', `fill="url(#${P}-coluna-e)" filter="url(#${P}-pedra)"`) + el('M306 -6H242L234 366H306Z', `fill="url(#${P}-coluna-d)" filter="url(#${P}-pedra)"`) + carve(signs + signsR) +
    `<rect y="356" width="300" height="64" fill="url(#${P}-chao)"/>` +
    zones.body;

  const both = (fn: (flip: boolean) => string): string => fn(false) + fn(true);
  const X = (d: string, flip: boolean): string => (flip ? mirror(d, 150) : d);
  const skin = (d: string, filter = 'corpo'): string => el(d, `fill="url(#${P}-negro)" filter="url(#${P}-${filter})"`);
  const gold = (d: string): string => el(d, `fill="url(#${P}-ouro)" filter="url(#${P}-aurea)"`);

  // ---- o corpo: peças de basalto
  const NECK = 'M126 196C126 214 118 226 104 234H196C182 226 174 214 174 196Z';
  const PEC = 'M149 247C134 239 110 240 99 253C97 270 110 283 128 283C141 283 149 276 149.4 264Z';
  const DELT = 'M110 233C90 229 72 238 64 256C61 272 66 286 76 293C92 288 104 270 109 250Z';
  const arm = (pts: readonly Pt[], stops: readonly (readonly [number, number])[]): string => ribbon(spine(pts, 40), ramp(stops));
  const UPPER_L = arm([[80, 262], [64, 292], [54, 316]], [[0, 16], [0.45, 16.6], [1, 11.6]]);
  const FORE_L = arm([[52, 314], [74, 313], [106, 299]], [[0, 12], [0.35, 12.6], [1, 7]]);
  const UPPER_R = arm([[220, 262], [236, 292], [247, 322]], [[0, 16], [0.45, 16.6], [1, 11.6]]);
  const FORE_R = arm([[249, 319], [248, 296], [241, 258]], [[0, 12], [0.35, 12.4], [1, 7.2]]);
  const abs = abdomen(P, 150, 284, 52, '#000000', '#c8dcec');
  const kilt =
    // O fundo escuro do saiote, inteiro: sem ele, a linha do chão aparecia por trás do pano que some na névoa.
    el('M109 338C124 346 176 346 191 338C201 366 205 396 207 424H93C95 396 99 366 109 338Z', `fill="#0a0e13" filter="url(#${P}-b1)"`) +
    `<g mask="url(#${P}-some)">` +
    el('M108 338C124 346 176 346 192 338C202 366 206 396 208 424H92C94 396 98 366 108 338Z', `fill="url(#${P}-ouro)" filter="url(#${P}-largo)"`) +
    el(Array.from({ length: 15 }, (_, i) => `M${f(113 + i * 5.3)} 344Q${f(108 + i * 6)} 380 ${f(99 + i * 7.3)} 424`).join(''), 'fill="none" stroke="#1c1208" stroke-width="1.8" stroke-opacity=".6"') +
    el('M138 344H162L168 420H132Z', `fill="#26303a" filter="url(#${P}-corpo)"`) +
    el('M140 356H160.6M139 368H161.8M138.4 380H162.6', `stroke="url(#${P}-ouro)" stroke-width="3"`) +
    '</g>' +
    gold('M108 334C124 342 176 342 192 334L194 346C176 355 124 355 106 346Z') +
    el('M112 341.6C126 348 174 348 188 341.6', 'fill="none" stroke="#1c4a6a" stroke-width="3.6" stroke-dasharray="5 2"');
  const corpo = [
    skin(TORSO, 'largo'),
    skin(NECK, 'largo'),
    abs,
    kilt,
    skin(UPPER_R + round(248, 321, 12)),
    skin(UPPER_L + round(53, 315, 12)),
    `<g opacity=".6">${both((flip) => skin(X(PEC, flip)))}</g>`,
    both((flip) => skin(X(DELT, flip))),
  ].join('');
  // As braçadeiras de ouro nos braços.
  const cuffs = both((flip) => {
    const k = place(68, 287, 26);
    return gold(X(move('M-17.8 -6C-8 -1 8 -1 17.8 -6L17 5C8 10 -8 10 -17 5Z', k), flip)) + el(X(move('M-17 0C-8 5 8 5 17 0', k), flip), 'fill="none" stroke="#1c4a6a" stroke-width="2.8" stroke-dasharray="3.4 1.6"');
  });

  // O colar largo, com as fileiras de contas e as gotas.
  const ring = (R: number, w: number, c: string, dash?: string): string => `<path d="M${f(150 - R)} 224A${R} ${f(R * 0.72)} 0 0 0 ${f(150 + R)} 224" fill="none" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  let drops = '';
  for (let i = 0; i < 23; i++) {
    const a = Math.PI * (0.04 + (i / 22) * 0.92);
    drops += move('M-2.2 0C-3.4 3.4 -2 7.4 0 8.8C2 7.4 3.4 3.4 2.2 0Z', place(150 + Math.cos(a) * 53, 224 + Math.sin(a) * 38.4, (a * 180) / Math.PI - 90));
  }
  const collar =
    gold(drops) +
    `<g filter="url(#${P}-aurea)">` +
    el('M96 224A54 39 0 0 0 204 224L176 214C166 224 134 224 124 214Z', `fill="#c08a38"`) +
    ring(48.6, 5.6, '#2a5a74', '3.4 1.1') + ring(41.4, 4.8, '#e8eef2', '3 1.1') + ring(35, 4.6, '#a03424', '3 1.1') + ring(28.8, 4.2, '#2a5a74', '2.6 1') + ring(23.4, 3.8, '#e8eef2', '2.4 0.9') + ring(18.4, 3.6, '#a03424', '2.2 0.9') + ring(13.6, 3.2, '#2a5a74', '2 0.9') +
    '</g>';

  // ---- a cabeça de chacal, de frente, com a touca listrada
  const CLOTH = 'M150 118C128 118 112 130 106 152C102 176 98 206 92 246H126C130 220 130 196 128 172C124 150 134 134 150 134C166 134 176 150 172 172C170 196 170 220 174 246H208C202 206 198 176 194 152C188 130 172 118 150 118Z';
  let stripes = '';
  for (let i = 0; i < 24; i++) {
    const y = 122 + i * 5.4;
    stripes += `M86 ${f(y + 16)}Q116 ${f(y + 4)} 150 ${f(y - 6)}Q184 ${f(y + 4)} 214 ${f(y + 16)}`;
  }
  const touca =
    // O forro da touca, em sombra, por trás do focinho.
    el('M150 120C128 122 118 140 120 172L122 226H178L180 172C182 140 172 122 150 120Z', 'fill="#07090c"') +
    el(CLOTH, `fill="#141a20" filter="url(#${P}-largo)"`) +
    `<g clip-path="url(#${P}-touca)"><g filter="url(#${P}-aurea)">${el(stripes, `fill="none" stroke="url(#${P}-ouro)" stroke-width="2.5"`)}</g></g>` +
    both((flip) => gold(X('M92 240H126.6L125.6 249H90.6Z', flip)));
  const eye = (flip: boolean): string =>
    el(X('M124.6 150C130 147 138 151 142.6 159C137 163 128 161 124.6 150Z', flip), 'fill="#040506"') +
    el(X('M126.8 151.8C131 150.6 137 153.6 140.4 158.6C136 160.6 129.6 159 126.8 151.8Z', flip), 'fill="#ffd060"') +
    el(X('M129 153C132 152.6 136 154.8 138.4 158C135 158.8 131 157.4 129 153Z', flip), `fill="#ffffff" filter="url(#${P}-b05)"`) +
    `<ellipse cx="${flip ? 166.4 : 133.6}" cy="156" rx="11" ry="6" fill="#ffc040" fill-opacity=".55" filter="url(#${P}-b3)"/>` +
    // O traço de ouro que contorna o olho e desce pelo focinho.
    `<g filter="url(#${P}-aurea)">${el(X('M121.6 147.4C129 143.6 139 148.4 144 157.4M123 151C125 160 134 165 142.6 161.4M132 163.6C134 171 136 176 137 183', flip), `fill="none" stroke="url(#${P}-ouro)" stroke-width="1.7" stroke-linecap="round"`)}</g>`;
  const head =
    both((flip) => skin(X(EAR, flip)) + el(X(EAR_IN, flip), `fill="#0a0d10"`) + el(X(EAR_IN, flip), `fill="url(#${P}-ouro)" fill-opacity=".85" filter="url(#${P}-aurea)" transform="translate(${flip ? 151 * 0.12 : 131 * 0.12} ${118 * 0.1}) scale(.88 .9)"`)) +
    skin(HEAD) +
    both((flip) => skin(X('M122 162C128 160 136 166 139 176C140 186 139 194 138 200C134 190 130 182 126 174C122 170 121 166 122 162Z', flip), 'fina')) +
    el(MUZZLE, `fill="url(#${P}-focinho)" filter="url(#${P}-corpo)"`) +
    // O sulco do meio, o nariz e a boca.
    el('M150 146V188', 'stroke="#0a0c0f" stroke-width="1.6" stroke-opacity=".6"') +
    el('M141.6 191C142 186.4 146 184.6 150 184.6C154 184.6 158 186.4 158.4 191C157.6 197 154 200 150 200.6C146 200 142.4 197 141.6 191Z', `fill="#07090b" filter="url(#${P}-fina)"`) +
    el('M143.6 192.6C144.6 190.6 147 190.6 147.8 192.6C147 195 144.8 195 143.6 192.6ZM156.4 192.6C155.4 190.6 153 190.6 152.2 192.6C153 195 155.2 195 156.4 192.6Z', 'fill="#000"') +
    el('M150 200.6V205M139.6 200C142 207 147 207.6 150 205C153 207.6 158 207 160.4 200', 'fill="none" stroke="#040506" stroke-width="1.5" stroke-linecap="round"') +
    both(eye) +
    // A naja de ouro na testa.
    gold('M150 143C145.6 139 143.6 133 145.4 128C146.4 124 148 122 150 122C152 122 153.6 124 154.6 128C156.4 133 154.4 139 150 143Z') +
    el('M146.6 131H153.4M147 135H153', 'stroke="#1c4a6a" stroke-width="1.5"');

  // ---- o cetro uas, à direita, e as mãos
  const sceptre =
    gold('M236.6 168H243.4L242 430H238Z') +
    // A cabeça do uas: o focinho comprido e reto, caído para a frente, e as duas orelhas em pé, saindo da própria haste.
    gold('M236.4 180V166C235.6 161.4 232.6 160 229 161.6L211.6 170C209 171 207.4 168.4 209 166.4L229.6 150.4C231.6 149 233.6 148.2 235.6 148L230.6 131.6L235.2 130.4L241 147.4L245.8 132.4L250.2 134L245.8 152C247.4 157 245.6 163 243.6 169V180Z') +
    el('M236.6 186H243.4M236.4 191H243.6M236.6 196H243.4', 'stroke="#1c4a6a" stroke-width="2"') +
    `<circle cx="234.6" cy="154.6" r="1.4" fill="#1a0a04"/>`;
  const fist = (x: number, y: number): string =>
    skin(`M${x - 10} ${y - 13}C${x - 14} ${y - 4} ${x - 13} ${y + 8} ${x - 8} ${y + 13}H${x + 9}C${x + 13} ${y + 6} ${x + 13} ${y - 6} ${x + 9} ${y - 13}Z`, 'fina') +
    [0, 1, 2, 3].map((i) => skin(`M${x - 11} ${f(y - 11.4 + i * 6)}C${x - 13} ${f(y - 9 + i * 6)} ${x - 13} ${f(y - 7 + i * 6)} ${x - 10.6} ${f(y - 5.8 + i * 6)}H${x + 5}C${x + 8} ${f(y - 7 + i * 6)} ${x + 8} ${f(y - 10.4 + i * 6)} ${x + 5} ${f(y - 11.6 + i * 6)}Z`, 'fina')).join('');
  // A mão que segura o fio do prumo: três dedos para baixo, o polegar e o indicador em pinça.
  const reach =
    skin('M88 288C96 284 106 286 110 292C112 298 108 304 102 305C95 306 87 304 85 299Z', 'fina') +
    [[103, 289, 34, 1], [105, 294, 50, 0.96], [101, 299, 66, 0.86]].map(([x, y, d, s]) => skin(move('M-1 -3C6 -4 13 -3.4 18 -1.6C20 -0.4 20 1.4 18 2C12 3.4 5 3.4 -1 3Z', place(x!, y!, d!, s!)), 'fina')).join('');

  // ---- a balança: a coluna, o travessão inclinado, o coração e a pena
  const beamY = (x: number): number => 316 - (x - 96) * 0.07;
  const pan = (x: number, y: number): string => {
    const top = beamY(x);
    return (
      el(`M${x} ${f(top)}L${x - 15} ${y}M${x} ${f(top)}L${x + 15} ${y}M${x} ${f(top)}L${x} ${y}`, `fill="none" stroke="#f0d490" stroke-width=".9"`) +
      gold(`M${x - 18} ${y}H${x + 18}C${x + 15} ${y + 9} ${x + 6} ${y + 11} ${x} ${y + 11}C${x - 6} ${y + 11} ${x - 15} ${y + 9} ${x - 18} ${y}Z`)
    );
  };
  // O coração como os egípcios o desenhavam (o vaso `ib`, com as duas alças), e não o do naipe de copas.
  const IB = 'M43.6 334H56.4L55.4 337.6C60.4 339 62.6 343 61.6 347.6C60.4 352.6 55.6 356 50 356C44.4 356 39.6 352.6 38.4 347.6C37.4 343 39.6 339 44.6 337.6Z';
  const heart =
    `<circle cx="50" cy="346" r="27" fill="#ff3a24" fill-opacity=".55" filter="url(#${P}-b6)"/>` +
    el('M39.6 341C35 339 33.6 343.6 36.4 346L39 345ZM60.4 341C65 339 66.4 343.6 63.6 346L61 345Z', `fill="#8a1a10" filter="url(#${P}-aurea)"`) +
    el(IB, `fill="#d8281a" filter="url(#${P}-aurea)"`) +
    el('M42.4 331H57.6L56.8 335H43.2Z', `fill="#8a1a10" filter="url(#${P}-aurea)"`) +
    el(fissure(84, [47, 340], 74, 15, 2, 2) + fissure(85, [55, 342], 110, 11, 1.6, 1), 'fill="#ffd0a0"');
  const plume =
    `<ellipse cx="142" cy="328" rx="14" ry="24" fill="#e8f6ff" fill-opacity=".45" filter="url(#${P}-b6)"/>` +
    el('M140 348C134 336 134 320 142 306C150 304 153 312 151 320C150 332 146 342 141.6 348Z', `fill="#f4faff" filter="url(#${P}-aurea)"`) +
    el('M140.8 350C142 336 144 322 146 310M142 340L137.6 334M143 332L137.6 325M144.4 324L140 316M142.4 338L147.6 332M143.6 330L149.4 324', 'fill="none" stroke="#8aa4b4" stroke-width=".8" stroke-linecap="round"');
  const balance =
    `<ellipse cx="96" cy="398" rx="34" ry="5" fill="#04060a" fill-opacity=".7" filter="url(#${P}-b2)"/>` +
    gold('M92.6 318H99.4L101 388H91Z') +
    gold('M80 398C82 390 88 386 96 386C104 386 110 390 112 398Z') +
    el('M92 336H100M91.8 341H100.2M91.4 366H100.6M91.2 371H100.8', 'stroke="#1c4a6a" stroke-width="2.2"') +
    gold(`M42 ${f(beamY(42) - 1.6)}C60 ${f(beamY(60) - 4)} 80 ${f(beamY(80) - 5)} 96 312C112 ${f(beamY(112) - 5)} 132 ${f(beamY(132) - 4)} 150 ${f(beamY(150) - 1.6)}V${f(beamY(150) + 1.4)}C132 ${f(beamY(132) + 1)} 112 ${f(beamY(112) + 2)} 96 319C80 ${f(beamY(80) + 2)} 60 ${f(beamY(60) + 1)} 42 ${f(beamY(42) + 1.4)}Z`) +
    gold('M96 306C99.6 306 102 308.6 102 312C102 315.4 99.6 318 96 318C92.4 318 90 315.4 90 312C90 308.6 92.4 306 96 306Z') +
    el('M96 318V332L94 336H98L96 332', 'stroke="#ffe8b0" stroke-width="1" fill="#ffe8b0"') +
    pan(50, 354) + heart + pan(142, 346) + plume;
  // As três almas: mantos de névoa que somem no chão, cada uma com a sua lamparina.
  const soul = (x: number, y: number, k: number, flip = false): string => {
    const m = place(x, y, 0, k, flip);
    return (
      `<circle cx="${x}" cy="${y}" r="${16 * k}" fill="#d8ecff" fill-opacity=".34" filter="url(#${P}-b3)"/><g mask="url(#${P}-alma)">` +
      el(move('M-1 -22C2 -22.6 4 -20 3.6 -17C3.4 -15 2.4 -14 2.6 -13C5.6 -12 6.8 -8 7 -4C7.4 4 8.4 14 11 24H-10C-8 14 -7.8 4 -7 -4C-6.6 -9 -5.4 -12 -3 -13C-3.6 -14.6 -4.6 -16 -4.4 -18C-4.2 -20.4 -3 -21.8 -1 -22Z', m), `fill="#cfe0ec" fill-opacity=".9" filter="url(#${P}-fina)"`) +
      el(move('M-3 -13C-4 -4 -5 8 -5.6 24M1 -12C1 0 2 12 3 24M4.6 -9C5 0 6 12 7.6 24', m), 'fill="none" stroke="#4a5c6a" stroke-width=".7" stroke-opacity=".7"') +
      '</g>' +
      el(move('M4 -7C8 -7 10 -8 12 -10', m), 'fill="none" stroke="#a8bccb" stroke-width="1.2" stroke-linecap="round"') +
      `<circle cx="${f(x + (flip ? -13 : 13) * k)}" cy="${f(y - 9 * k)}" r="${f(6 * k)}" fill="#ffc870" fill-opacity=".6" filter="url(#${P}-b1)"/><circle cx="${f(x + (flip ? -13 : 13) * k)}" cy="${f(y - 9 * k)}" r="${f(1.7 * k)}" fill="#fff0c8"/>`
    );
  };
  const souls = soul(33, 386, 0.54) + soul(48, 390, 0.6) + soul(63, 387, 0.52);

  const rims =
    `<g style="mix-blend-mode:screen">` +
    [HEAD, EAR, mirror(EAR, 150), DELT, UPPER_L, FORE_L].map((d) => el(d, `fill="#000" filter="url(#${P}-lado-e)"`)).join('') +
    [HEAD, EAR, mirror(EAR, 150), mirror(DELT, 150), UPPER_R].map((d) => el(d, `fill="#000" filter="url(#${P}-lado-d)"`)).join('') +
    '</g>';
  const emberLight = `<g style="mix-blend-mode:screen" opacity=".8" clip-path="url(#${P}-cintura)">${[TORSO, DELT, UPPER_L, FORE_L, PEC].map((d) => el(d, `fill="#000" filter="url(#${P}-debaixo)"`)).join('')}</g><rect width="300" height="420" fill="url(#${P}-brasa)" style="mix-blend-mode:screen"/><rect width="300" height="420" fill="url(#${P}-pluma)" style="mix-blend-mode:screen"/>`;

  const figura =
    group(`${P}-criatura-sombra`, `<ellipse cx="150" cy="392" rx="120" ry="18" fill="#04060a" fill-opacity=".6" filter="url(#${P}-b6)"/>`) +
    group(`${P}-criatura-corpo`, corpo + cuffs + sceptre + skin(FORE_R + round(248, 320, 12)) + gold('M233.8 285C240 289 250 288.4 256 284L254 270C248 274 238 274.6 232 271.6Z') + el('M233 278.4C240 282 249 281.4 255 277.4', 'fill="none" stroke="#1c4a6a" stroke-width="3" stroke-dasharray="3.4 1.6"') + fist(240, 250) + touca + collar + head) +
    group(`${P}-criatura-detalhe`, '') +
    group(`${P}-criatura-luz`, rims);
  // O travessão e os fios passam na frente do antebraço, e só os dedos caem por cima deles.
  const primeiroPlano = skin(FORE_L + round(53, 315, 12)) + gold('M82 299.6C86.6 304 88.4 315 86.4 322L98 317.4C100.4 311 98.6 300.6 94 294.6Z') + el('M88 297.4C92.4 302 94.2 313 92 320', 'fill="none" stroke="#1c4a6a" stroke-width="3" stroke-dasharray="3.4 1.6"') + `<g transform="translate(12 0)">${balance}</g>` + `<g transform="translate(14 1)">${reach}</g>` + emberLight + `<rect width="300" height="420" filter="url(#${P}-nevoa)" mask="url(#${P}-rasa)" opacity=".5"/>` + souls;
  const dust = `<g fill="#f0f8ff">${motes(81, 80, 150, 220, 140, 130, 0.3, 1)}</g><g fill="#ff9a7a">${motes(82, 20, 60, 330, 60, 60, 0.4, 1)}</g><g fill="#d8ecff" filter="url(#${P}-b1)">${motes(83, 22, 150, 200, 120, 110, 0.8, 1.9)}</g>`;
  return { defs, fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano, efeitos: dust + grain.body };
}

export const anubisJuiz: CardSpec = {
  deck: 'egito',
  file: '08-anubis',
  key: '08',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'Anúbis, o juiz dos mortos: colossal, de frente, corpo negro e ouro contra um portal pálido, pesando um coração aceso contra a pena, com três almas minúsculas à espera.',
  draw,
};
