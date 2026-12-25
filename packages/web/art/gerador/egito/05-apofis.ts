/**
 * Egito 5, a Serpente Apófis (faixa 2). O caos do submundo ergue-se do rio da noite e abocanha o sol: a cabeça de perfil, virada para a
 * esquerda, as mandíbulas abertas em volta do disco em brasa, que é a única luz da carta. O pescoço em S, de escamas negras com reflexo de
 * carmim, sai da água; atrás, uma volta do corpo; embaixo à esquerda, a barca solar, minúscula, dá a escala.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, f2, film, linear, move, off, place, radial, ramp, relief, ribbon, scales, spine } from './comum.ts';

const P = 'g05';
const SUN: Pt = [104, 210];

const UPPER = 'M214 208C198 204 182 194 168 183C152 170 134 162 117 160C106 159 99 153 99 146C99 138 106 132 117 130C132 127 146 122 158 115C170 108 186 107 199 113C218 121 236 138 243 160C248 180 242 200 228 212Z';
const LOWER = 'M232 204C226 224 206 244 182 254C162 263 142 272 127 275C117 276 113 268 119 262C136 253 152 243 166 231C180 218 194 206 208 200Z';
const MOUTH = 'M117 158C134 162 152 170 168 183C182 194 196 202 214 206C200 212 184 218 168 232C154 243 138 254 121 263C126 250 130 236 130 210C130 190 124 172 117 158Z';
const NECK: readonly Pt[] = [
  [214, 160],
  [240, 182],
  [250, 218],
  [238, 258],
  [212, 292],
  [198, 330],
  [206, 372],
];

function draw() {
  const r = rng(505);
  const zones = calm(P, '#0a0203', 0.86);
  const grain = film(`${P}-grao`, 15, 0.13);
  const defs = `
${blurs(P)}
${zones.defs}${grain.defs}
${radial(`${P}-ceu`, SUN, 270, [[0, '#ff8a3a'], [0.14, '#e8401e'], [0.32, '#9a1a18'], [0.58, '#4a0a12'], [0.82, '#1a0408'], [1, '#080204']])}
${radial(`${P}-sol`, [SUN[0] - 6, SUN[1] - 6], 44, [[0, '#fffbe0'], [0.45, '#ffe08a'], [0.75, '#ff9a34'], [1, '#e8401a']])}
${radial(`${P}-halo`, SUN, 110, [[0, '#ffe8a0', 0.9], [0.32, '#ff9a3a', 0.62], [0.6, '#ff4a1a', 0.26], [1, '#c01a10', 0]])}
${radial(`${P}-boca`, SUN, 118, [[0, '#ffb060'], [0.4, '#e04a2a'], [0.7, '#7a1218'], [1, '#22040a']])}
${linear(`${P}-agua`, [0, 322], [0, 420], [[0, '#7a1a14'], [0.2, '#3a0a10'], [1, '#080204']])}
${linear(`${P}-corpo`, [180, 0], [272, 0], [[0, '#4a1014'], [0.4, '#220810'], [1, '#0a0408']])}
${linear(`${P}-cabeca`, [100, 170], [240, 130], [[0, '#5a1614'], [0.35, '#320a10'], [1, '#120509']])}
${linear(`${P}-arcada`, [146, 140], [211, 130], [[0, '#48120f'], [1, '#22080e']])}
${linear(`${P}-queixo`, [118, 250], [232, 220], [[0, '#6a1e16'], [0.5, '#340a10'], [1, '#120509']])}
${linear(`${P}-presa`, [112, 156], [128, 206], [[0, '#c89a5a'], [0.4, '#fff0c8'], [1, '#ffffff']])}
${relief(`${P}-escama`, { soft: 0.9, height: 2.6, from: 196, elevation: 36, light: '#ffb080', diffuse: 1.8, ambient: 0.2, spec: 1.1, shine: 16, specColor: '#ff7a3a' })}
${relief(`${P}-placa`, { soft: 1.6, height: 4.4, from: 200, elevation: 34, light: '#ffb080', diffuse: 1.8, ambient: 0.18, spec: 1.1, shine: 18, specColor: '#ff8a4a' })}
${relief(`${P}-volume`, { soft: 8, height: 20, from: 192, elevation: 36, light: '#ffc8a0', diffuse: 1.5, ambient: 0.14, spec: 0.25, shine: 7, specColor: '#ff5a2a' })}
${relief(`${P}-carne`, { soft: 2, height: 5, from: 160, elevation: 40, light: '#ffc090', diffuse: 1.6, ambient: 0.2, spec: 0.9, shine: 18, specColor: '#ffd0a0' })}
<filter id="${P}-chama" filterUnits="userSpaceOnUse" x="0" y="80" width="260" height="260"><feTurbulence type="fractalNoise" baseFrequency=".04 .05" numOctaves="3" seed="21"/><feDisplacementMap in="SourceGraphic" scale="24" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".8"/></filter>
<filter id="${P}-plasma" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="turbulence" baseFrequency=".06" numOctaves="4" seed="12"/><feColorMatrix type="matrix" values="0 0 0 0 .75  0 0 0 0 .14  0 0 0 0 .04  2.6 0 0 0 -.5"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-fumo" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".009 .022" numOctaves="5" seed="33"/><feColorMatrix type="matrix" values="0 0 0 0 .05  0 0 0 0 .01  0 0 0 0 .02  0 3.4 0 0 -1.5"/></filter>
<filter id="${P}-ondas" filterUnits="userSpaceOnUse" x="0" y="310" width="300" height="110" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".014 .16" numOctaves="3" seed="5" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -.3" result="h"/><feSpecularLighting in="h" surfaceScale="5" specularConstant="1" specularExponent="14" lighting-color="#ff8a4a"><fePointLight x="${SUN[0]}" y="300" z="60"/></feSpecularLighting></filter>
<mask id="${P}-dagua" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><linearGradient id="${P}-dagua-g" gradientUnits="userSpaceOnUse" x1="0" y1="318" x2="0" y2="352"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><rect width="300" height="420" fill="url(#${P}-dagua-g)"/></mask>
<clipPath id="${P}-alto"><path d="${UPPER}"/></clipPath><clipPath id="${P}-baixo"><path d="${LOWER}"/></clipPath><clipPath id="${P}-goela"><path d="${MOUTH}"/></clipPath>`;

  // ---- o céu do submundo, com fumaça negra, e o rio
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" filter="url(#${P}-fumo)" opacity=".9"/>` +
    // As margens: rochas em agulha, longe.
    el('M0 322V276L10 262L16 284L26 250L36 290L48 272L58 300L74 292L84 312L110 316L140 320V324H0ZM300 322V240L290 262L282 232L270 270L262 252L250 292L236 282L226 306L204 314L180 320V324H300Z', `fill="#1a0408" fill-opacity=".85" filter="url(#${P}-b05)"`) +
    `<rect y="320" width="300" height="100" fill="url(#${P}-agua)"/><rect y="320" width="300" height="100" filter="url(#${P}-ondas)" style="mix-blend-mode:screen" opacity=".9"/>` +
    `<ellipse cx="${SUN[0]}" cy="342" rx="62" ry="20" fill="#ff7a2a" fill-opacity=".5" filter="url(#${P}-b12)"/>`;
  const meio = zones.body;

  // ---- o corpo escamado: a volta de trás e o pescoço
  const body = (id: string, pts: readonly Pt[], stops: readonly (readonly [number, number])[], cols: number, size: number, belly: number, seed: number): string => {
    const ks = spine(pts, 220);
    const w = ramp(stops);
    const tones = scales(ks, w, { size, cols, span: belly > 0 ? [-1, 1 - belly] : [-1 - belly, 1], tones: 3, seed });
    // As placas da barriga, do lado da luz.
    let scutes = '';
    const s = Math.sign(belly);
    for (let i = 4; i < ks.length - 3; i += 5) {
      const [a, b] = [ks[i]!, ks[i + 4]!];
      const [wa, wb] = [w(a.u), w(b.u)];
      const inner = 1 - Math.abs(belly) + 0.03;
      scutes += `M${off(a, s * wa * inner, 1.5).map(f2).join(' ')}Q${off(a, s * wa * 0.9, -1.6).map(f2).join(' ')} ${off(a, s * wa * 1.02).map(f2).join(' ')}L${off(b, s * wb * 1.02, -0.5).map(f2).join(' ')}Q${off(b, s * wb * 0.9, -2).map(f2).join(' ')} ${off(b, s * wb * inner, 1).map(f2).join(' ')}Z`;
    }
    const d = ribbon(ks, w);
    return (
      `<clipPath id="${P}-${id}"><path d="${d}"/></clipPath><g mask="url(#${P}-dagua)"><g filter="url(#${P}-volume)"><g clip-path="url(#${P}-${id})">` +
      el(d, 'fill="#0a0305"') +
      `<g filter="url(#${P}-escama)">${tones.map((t, i) => el(t, `fill="url(#${P}-corpo)" fill-opacity="${[1, 0.86, 0.72][i]}"`)).join('')}</g>` +
      el(scutes, `fill="#a04a30" filter="url(#${P}-placa)"`) +
      `</g></g></g>`
    );
  };
  const hump = body('volta', [[26, 362], [36, 318], [66, 294], [100, 306], [116, 362]], [[0, 13], [0.5, 15], [1, 13]], 7, 7.6, 0.24, 3);
  const neck = body('pescoco', NECK, [[0, 27], [0.25, 28], [0.55, 32], [1, 36]], 10, 11.4, 0.36, 4);

  // ---- a cabeça
  // As escamas da cabeça seguem o crânio: nascem miúdas no focinho e abrem em leque para a face e a nuca.
  const net = (clip: string, pts: readonly Pt[], stops: readonly (readonly [number, number])[], cols: number, size: number, seed: number): string => {
    const tones = scales(spine(pts, 260), ramp(stops), { size, cols, tones: 3, seed, gap: 0.07 });
    return `<g clip-path="url(#${P}-${clip})"><g filter="url(#${P}-escama)">${tones.map((d, i) => el(d, `fill="url(#${P}-${clip === 'alto' ? 'cabeca' : 'queixo'})" fill-opacity="${[1, 0.84, 0.7][i]}"`)).join('')}</g></g>`;
  };
  // As placas dos lábios, de cima e de baixo.
  const plates = (line: readonly Pt[], inside: number, count: number, h: (u: number) => number): string => {
    const ks = spine(line, count * 6 + 1);
    let d = '';
    for (let i = 0; i < count; i++) {
      const [a, m, b] = [ks[i * 6]!, ks[i * 6 + 3]!, ks[i * 6 + 6]!];
      d += `M${off(a, 0, 0.5).map(f2).join(' ')}Q${off(m, inside * -1).map(f2).join(' ')} ${off(b, 0, -0.5).map(f2).join(' ')}L${off(b, inside * h(b.u), -0.9).map(f2).join(' ')}Q${off(m, inside * (h(m.u) + 1.4)).map(f2).join(' ')} ${off(a, inside * h(a.u), 0.9).map(f2).join(' ')}Z`;
    }
    return d;
  };
  const upLip = plates([[101, 152], [118, 160], [150, 170], [182, 194], [212, 207]], -1, 11, ramp([[0, 9], [0.5, 11], [1, 8]]));
  const loLip = plates([[120, 264], [150, 245], [180, 219], [210, 201]], 1, 10, ramp([[0, 7], [0.5, 10], [1, 9]]));
  // As placas grandes do alto da cabeça, do focinho à nuca, e os dois chifres curtos da víbora-cornuda, por cima dos olhos.
  const crest = plates([[106, 133], [122, 128.6], [146, 121], [164, 112.6], [186, 110.4], [208, 118], [230, 140]], 1, 9, ramp([[0, 6], [0.4, 9.6], [0.8, 11], [1, 8]]));
  const horn = (x: number, y: number, deg: number, k: number): string => {
    const m = place(x, y, deg, k);
    return el(move('M-7 4C-8 -8 -3 -22 10 -33C6 -20 8 -8 8 4C4 8 -4 8 -7 4Z', m), `fill="#5a3028" filter="url(#${P}-placa)"`) + el(move('M-6.4 -4Q0 0 7.4 -4M-5 -10Q0 -7 6.4 -11M-2.6 -16Q1.6 -14 6 -18', m), 'fill="none" stroke="#0a0304" stroke-width="1" stroke-opacity=".6"');
  };
  const farHorn = horn(176, 113, 6, 0.7);
  const nearHorn = horn(192, 124, 16, 0.9);
  // A goela: a carne acesa pelo sol, com as pregas do céu da boca e a pele esticada no canto.
  let folds = '';
  for (let i = 0; i < 7; i++) folds += `M${f(124 + i * 11)} ${f(164 + i * 5.4)}Q${f(136 + i * 10)} ${f(178 + i * 4)} ${f(130 + i * 11.5)} ${f(190 + i * 2.6)}`;
  const throat =
    el(MOUTH, `fill="url(#${P}-boca)" filter="url(#${P}-carne)"`) +
    `<g clip-path="url(#${P}-goela)">${el(folds, 'fill="none" stroke="#4a0810" stroke-width="2" stroke-opacity=".7" stroke-linecap="round"')}${el(folds, 'fill="none" stroke="#ffb080" stroke-width=".7" stroke-opacity=".6" stroke-linecap="round" transform="translate(-1.4 .6)"')}` +
    `<path d="M214 206C196 200 178 206 166 216C172 226 184 222 200 214Z" fill="#1a0308" fill-opacity=".9" filter="url(#${P}-b3)"/></g>`;
  const fang = (x: number, y: number, s: number, deg: number, fill: string): string => el(move('M-7 -1C-9 14 -5 32 9 47C6 34 6 16 7 1C3 -4 -4 -5 -7 -1Z', place(x, y, deg, s)), `fill="${fill}" filter="url(#${P}-carne)"`);
  const gum = (x: number, y: number, s: number): string => el(move('M-10 -4C-11 4 -8 9 -2 8C4 9 10 5 9 -2Z', place(x, y, 14, s)), `fill="#b8382a" filter="url(#${P}-carne)"`);
  const lowerFang = (x: number, y: number, s: number, deg: number): string => el(move('M-3 2C-4 -7 -1 -15 4 -20C4 -12 5 -5 4 2Z', place(x, y, deg, s)), `fill="url(#${P}-presa)" filter="url(#${P}-carne)"`);
  // A língua bífida, por baixo do sol.
  const tongue = spine([[204, 206], [184, 214], [160, 226], [136, 238], [112, 254], [88, 258]], 60);
  const lingua =
    el(ribbon(tongue, (u) => 4.8 * (1 - u * 0.6) * Math.min(1, 0.3 + u * 4)), `fill="#c8281e" filter="url(#${P}-carne)"`) +
    // A raiz some no escuro da garganta.
    `<ellipse cx="196" cy="209" rx="24" ry="11" transform="rotate(-26 196 209)" fill="#140206" fill-opacity=".92" filter="url(#${P}-b3)"/>` +
    el('M90 256C78 254 70 248 58 252C68 256 76 262 88 260ZM90 258C82 262 78 270 66 272C76 276 86 270 92 261Z', `fill="#c8281e" filter="url(#${P}-carne)"`);

  // ---- o sol na boca
  const disc = `M${SUN[0] - 37} ${SUN[1]}A37 37 0 1 1 ${SUN[0] + 37} ${SUN[1]}A37 37 0 1 1 ${SUN[0] - 37} ${SUN[1]}Z`;
  let rays = '';
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + between(r, -0.06, 0.06);
    const l = between(r, 44, i % 4 ? 54 : 66);
    const w = between(r, 0.05, 0.1);
    rays += `M${f(SUN[0] + Math.cos(a - w) * 34)} ${f(SUN[1] + Math.sin(a - w) * 34)}L${f(SUN[0] + Math.cos(a) * l)} ${f(SUN[1] + Math.sin(a) * l)}L${f(SUN[0] + Math.cos(a + w) * 34)} ${f(SUN[1] + Math.sin(a + w) * 34)}Z`;
  }
  const sol =
    `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="110" fill="url(#${P}-halo)" style="mix-blend-mode:screen"/>` +
    el(rays, `fill="#ff8a2a" filter="url(#${P}-chama)"`) +
    el(disc, `fill="url(#${P}-sol)"`) +
    el(disc, `fill="#fff" filter="url(#${P}-plasma)" opacity=".5"`) +
    el(disc, `fill="none" stroke="#fff0b0" stroke-width="1.4" stroke-opacity=".8" filter="url(#${P}-b05)"`);

  const eye = place(177, 137, -14, 0.86);
  const olho =
    el(move('M-15 3C-10 -7 6 -9 14 -1C8 7 -7 9 -15 3Z', eye), 'fill="#080204"') +
    el(move('M-11.5 2C-8 -5 5 -6.4 11 -0.6C6 5 -5 6.4 -11.5 2Z', eye), `fill="#ff9a18"`) +
    el(move('M-11.5 2C-8 -5 5 -6.4 11 -0.6C6 5 -5 6.4 -11.5 2Z', eye), `fill="#ffd040" filter="url(#${P}-b1)" fill-opacity=".75"`) +
    el(move('M0 -5.8Q3 0 0 5.4Q-3 0 0 -5.8Z', eye), 'fill="#140204"') +
    el(move('M-6 -2.4Q-4 -4 -2 -3.6Q-3.6 -1.8 -6 -2.4Z', eye), 'fill="#fff"') +
    // A arcada: uma placa só, reta e pesada, que corta o olho por cima e desce para o focinho.
    el('M146 141L166 126C178 118 197 119 209 129L211 137C196 130 181 130 170 136L154 145Z', `fill="url(#${P}-arcada)" filter="url(#${P}-placa)"`);
  const head =
    farHorn +
    throat +
    sol +
    lingua +
    gum(150, 176, 0.7) + fang(150, 178, 0.66, 4, `url(#${P}-presa)`) +
    `<g filter="url(#${P}-volume)">${el(LOWER, 'fill="#0a0305"')}${net('baixo', [[112, 271], [144, 262], [180, 243], [208, 220], [238, 196]], [[0, 8], [0.4, 15], [1, 24]], 6, 7.4, 6)}${el(loLip, `fill="url(#${P}-queixo)" filter="url(#${P}-placa)"`)}</g>` +
    lowerFang(132, 257, 0.95, 6) + lowerFang(146, 249, 0.62, 10) + lowerFang(158, 240, 0.5, 14) +
    gum(122, 160, 0.95) + fang(122, 161, 0.98, 0, `url(#${P}-presa)`) +
    `<g filter="url(#${P}-volume)">${el(UPPER, 'fill="#0a0305"')}${net('alto', [[97, 145], [128, 142], [162, 142], [196, 156], [224, 184], [236, 214]], [[0, 13], [0.25, 20], [0.5, 34], [0.8, 46], [1, 46]], 12, 9.6, 7)}<g clip-path="url(#${P}-alto)">${el(crest, `fill="url(#${P}-cabeca)" filter="url(#${P}-placa)"`)}</g>${el(upLip, `fill="url(#${P}-cabeca)" filter="url(#${P}-placa)"`)}</g>` +
    el('M106 141C108 137 113 137 115 140C113 143 109 144 106 141Z', 'fill="#060103"') +
    olho +
    nearHorn;

  // ---- a barca solar, minúscula, na água acesa
  const B = place(152, 345, -2, 0.56);
  const boat =
    el(move('M-45 -18C-50 -23 -47 -32 -40 -31C-35 -30 -35 -23 -39 -23C-37 -12 -31 -4 -22 -2H22C31 -4 37 -12 39 -23C35 -23 35 -30 40 -31C47 -32 50 -23 45 -18C42 -4 32 9 18 10H-18C-32 9 -42 -4 -45 -18Z', B), 'fill="#12040a" stroke="#ffb060" stroke-width=".7" stroke-opacity=".8"') +
    el(move('M-12 -2V-20H12V-2ZM-15 -20L0 -27L15 -20Z', B), 'fill="#12040a" stroke="#ffb060" stroke-width=".5" stroke-opacity=".6"') +
    el(move('M-24 -2V-15M20 -2V-14M-24 -15M28 6L38 -10', B), 'fill="none" stroke="#12040a" stroke-width="1.4"') +
    `<circle cx="152" cy="337" r="2.4" fill="#ffe8a0"/><circle cx="152" cy="337" r="7" fill="#ffb040" fill-opacity=".6" filter="url(#${P}-b2)"/>` +
    el('M128 352H178M134 356H172M141 360H166', 'stroke="#ffb060" stroke-width=".9" stroke-opacity=".5" stroke-linecap="round"');
  // A espuma onde o corpo corta a água.
  const foam = ([[200, 346, 44], [30, 344, 18], [112, 344, 18]] as const)
    .map(([x, y, w]) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="4.6" fill="#ff9a6a" fill-opacity=".34" filter="url(#${P}-b2)"/>` + el(`M${x - w} ${y}Q${x} ${y + 7} ${x + w} ${y - 1}M${x - w * 1.3} ${y + 4}Q${x} ${y + 13} ${x + w * 1.25} ${y + 3}`, 'fill="none" stroke="#ffb890" stroke-width=".8" stroke-opacity=".5" stroke-linecap="round"'))
    .join('');

  const figura =
    group(`${P}-criatura-sombra`, `<ellipse cx="220" cy="352" rx="60" ry="10" fill="#040102" fill-opacity=".7" filter="url(#${P}-b6)"/>`) +
    group(`${P}-criatura-corpo`, hump + neck + head) +
    group(`${P}-criatura-detalhe`, '') +
    group(`${P}-criatura-luz`, `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="90" fill="url(#${P}-halo)" opacity=".35" style="mix-blend-mode:screen"/>`);
  const embers = `<g fill="#ffd080">${motes(51, 70, 120, 230, 130, 120, 0.3, 1.1)}</g><g fill="#ff7a30" filter="url(#${P}-b1)">${motes(52, 24, 110, 220, 100, 100, 0.8, 2)}</g>`;
  return { defs, fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano: foam + boat, efeitos: embers + grain.body };
}

export const apofis: CardSpec = {
  deck: 'egito',
  file: '05-apofis',
  key: '05',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'A serpente Apófis: erguida do rio da noite, de perfil, abocanhando o sol em brasa, com a barca solar minúscula na água.',
  draw,
};
