/**
 * Celestial 2, a Borboleta-azul, uma morfo (faixa 1: poeira de luz). De frente, as asas abertas de ponta a ponta da carta, pairando sobre
 * um lírio-d'água aceso num lago à noite. A luz vem do lírio, de baixo, e recorta a borda das asas em ciano. Família de cor: azul-cobalto
 * e ciano sobre verde-petróleo. Juncos escuros nos lados, névoa sobre a água e bokeh.
 */
import { between, blurs, f, group, inCalmZone, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from './ceu.ts';

const P = 'c02';

/** O centro do corpo e a escala das asas. */
const AT: Pt = [150, 214];
const S = 0.88;
/** A fonte de luz: o lírio. */
const LILY: Pt = [126, 352];

/** A asa anterior e a posterior da esquerda, com o tórax em (0, 0); a direita é o espelho. */
const FORE = 'M2 -6C-20 -40 -70 -86 -118 -96C-134 -98 -142 -88 -138 -74C-132 -50 -116 -24 -96 -8C-70 8 -30 8 2 2Z';
const HIND = 'M2 4C-24 4 -70 2 -100 14C-118 22 -118 48 -100 62C-80 78 -46 80 -24 64C-10 52 -2 26 2 10Z';
/** Pontos na borda de fora, para as pintas brancas da margem negra. */
const EDGE: Pt[] = [
  [-130, -84],
  [-133, -70],
  [-127, -54],
  [-117, -38],
  [-104, -22],
  [-106, 22],
  [-110, 40],
  [-100, 58],
  [-82, 70],
  [-60, 74],
];
/** As nervuras: do tórax até a borda. */
const VEINS: Pt[] = [
  [-120, -92],
  [-134, -76],
  [-126, -50],
  [-108, -26],
  [-84, -6],
  [-104, 18],
  [-112, 46],
  [-90, 68],
  [-60, 76],
  [-32, 66],
];

/** Uma pétala de lírio, de `base` na direção `deg` (0 = para cima), com comprimento e largura. */
function petal(base: Pt, deg: number, len: number, w: number): string {
  const a = (deg * Math.PI) / 180;
  const ux = Math.sin(a);
  const uy = -Math.cos(a);
  const nx = -uy;
  const ny = ux;
  const p = (t: number, o: number): string => `${f(base[0] + ux * len * t + nx * o)} ${f(base[1] + uy * len * t + ny * o)}`;
  return `M${p(0, -w * 0.25)}C${p(0.3, -w)} ${p(0.7, -w * 0.8)} ${p(1, 0)}C${p(0.7, w * 0.8)} ${p(0.3, w)} ${p(0, w * 0.25)}Z`;
}

function draw() {
  const r = rng(2020);
  const [ax, ay] = AT;
  const side = (body: string, sx: number): string => `<g transform="translate(${ax} ${ay}) scale(${f(sx * S)} ${S})">${body}</g>`;
  const both = (body: string): string => side(body, 1) + side(body, -1);
  const inner = (d: string, k: number): string => `<path d="${d}" transform="scale(${k})"/>`;

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#02080b"/><stop offset=".45" stop-color="#04222a"/><stop offset=".8" stop-color="#063038"/><stop offset="1" stop-color="#020e12"/></linearGradient>
<radialGradient id="${P}-luz" gradientUnits="userSpaceOnUse" cx="${LILY[0]}" cy="${LILY[1] - 14}" r="240"><stop offset="0" stop-color="#eafffb"/><stop offset=".08" stop-color="#9ff2ea" stop-opacity=".9"/><stop offset=".26" stop-color="#1c9098" stop-opacity=".55"/><stop offset=".55" stop-color="#0a4c58" stop-opacity=".22"/><stop offset="1" stop-color="#0a4c58" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-asa" gradientUnits="userSpaceOnUse" cx="-10" cy="0" r="140"><stop offset="0" stop-color="#9fe8ff"/><stop offset=".22" stop-color="#3aa6ff"/><stop offset=".55" stop-color="#1656e0"/><stop offset=".85" stop-color="#0c2a9a"/><stop offset="1" stop-color="#081a66"/></radialGradient>
<linearGradient id="${P}-brilho" gradientUnits="userSpaceOnUse" x1="-130" y1="-90" x2="-10" y2="60"><stop offset=".2" stop-color="#bff8ff" stop-opacity="0"/><stop offset=".42" stop-color="#bff8ff" stop-opacity=".55"/><stop offset=".55" stop-color="#bff8ff" stop-opacity="0"/><stop offset=".74" stop-color="#7ad8ff" stop-opacity=".3"/><stop offset=".9" stop-color="#7ad8ff" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-baixo" gradientUnits="userSpaceOnUse" x1="0" y1="-20" x2="0" y2="80"><stop offset="0" stop-color="#7af4ff" stop-opacity="0"/><stop offset="1" stop-color="#7af4ff" stop-opacity=".55"/></linearGradient>
<linearGradient id="${P}-petala" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4ac8c8"/><stop offset=".45" stop-color="#cffff8"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
<linearGradient id="${P}-petala-fundo" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#0e5a62"/><stop offset="1" stop-color="#8ee6e0"/></linearGradient>
<linearGradient id="${P}-agua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05323a"/><stop offset="1" stop-color="#010a0d"/></linearGradient>
<radialGradient id="${P}-reflexo" gradientUnits="userSpaceOnUse" cx="${LILY[0]}" cy="376" r="110"><stop offset="0" stop-color="#c8fff6" stop-opacity=".7"/><stop offset=".5" stop-color="#3ab8b8" stop-opacity=".2"/><stop offset="1" stop-color="#3ab8b8" stop-opacity="0"/></radialGradient>
<filter id="${P}-escamas" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.1 .45" numOctaves="2" seed="22"/><feColorMatrix type="matrix" values="0 0 0 0 .02  0 0 0 0 .08  0 0 0 0 .3  0 0 0 1.4 -.55"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .05" numOctaves="4" seed="27"/><feColorMatrix type="matrix" values="0 0 0 0 .55  0 0 0 0 .95  0 0 0 0 .92  0 0 0 2 -1.05"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<linearGradient id="${P}-nevoa-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-nevoa-m" maskUnits="userSpaceOnUse" x="0" y="270" width="300" height="120"><rect y="270" width="300" height="120" fill="url(#${P}-nevoa-g)"/></mask>`;

  // ---- fundo: a noite verde-petróleo, a luz do lírio, juncos e bokeh
  let reeds = '';
  for (let i = 0; i < 16; i++) {
    const left = i < 8;
    const x0 = left ? between(r, -6, 46) : between(r, 254, 306);
    const top = left ? between(r, 150, 250) : between(r, 160, 260);
    const lean = between(r, -10, 10);
    reeds += `M${f(x0 - 2)} 430Q${f(x0 + lean * 0.4)} ${f((430 + top) / 2)} ${f(x0 + lean)} ${f(top)}Q${f(x0 + lean * 0.4 + 2)} ${f((430 + top) / 2)} ${f(x0 + 2.4)} 430Z`;
  }
  let bok = '';
  for (let i = 0; i < 30; i++) {
    const x = between(r, 0, 300);
    const y = between(r, 130, 400);
    if (inCalmZone(x, y)) continue;
    const c = r() < 0.5 ? '#3aa6ff' : '#6ff0e0';
    bok += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 3, 11))}" fill="${c}" fill-opacity="${f(between(r, 0.06, 0.22))}"/>`;
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-luz)"/>` +
    `<g filter="url(#${P}-b3)">${bok}</g>`;
  const fundoMeio =
    `<path d="${reeds}" fill="#03171b" filter="url(#${P}-b1)" opacity=".85"/>` +
    // A água: a superfície, o reflexo do lírio e as folhas flutuando.
    `<path d="M-10 366Q80 360 150 362Q230 364 310 360V430H-10Z" fill="url(#${P}-agua)"/>` +
    `<ellipse cx="${LILY[0]}" cy="384" rx="110" ry="22" fill="url(#${P}-reflexo)"/>` +
    `<path d="M70 380H112M136 386H186M92 394H150M60 402H96M118 404H170" stroke="#bffff4" stroke-opacity=".4" stroke-width="1" stroke-linecap="round"/>` +
    `<path d="M10 380Q40 368 74 374Q86 378 70 386Q40 392 16 388Z" fill="#06363a"/><path d="M10 380Q40 368 74 374" fill="none" stroke="#6ff0e0" stroke-opacity=".4" stroke-width=".8"/>` +
    `<path d="M176 374Q214 366 240 372Q252 378 236 384Q206 390 184 384Z" fill="#042a2e"/>` +
    `<rect x="0" y="270" width="300" height="120" fill="#fff" filter="url(#${P}-nevoa)" mask="url(#${P}-nevoa-m)" opacity=".35"/>` +
    // As zonas do valor e dos naipes, escuras por cima da luz.
    `<rect width="300" height="420" fill="#010a0d" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a borboleta
  const sombra =
    `<g filter="url(#${P}-b6)"><g transform="translate(0 6)" fill="#000" fill-opacity=".55">${both(`<path d="${FORE}"/><path d="${HIND}"/>`)}</g>` +
    `<g fill="#2a7cff" fill-opacity=".35">${both(`<path d="${FORE}"/><path d="${HIND}"/>`)}</g></g>`;
  const veins = VEINS.map(([x, y]) => `M0 0Q${f(x * 0.5)} ${f(y * 0.5 + (y > 0 ? -4 : 4))} ${f(x * 0.9)} ${f(y * 0.9)}`).join('');
  const spots = EDGE.map(([x, y], i) => `<circle cx="${f(x * 0.93)}" cy="${f(y * 0.93)}" r="${i % 3 === 0 ? 2.6 : 2}"/>`).join('');
  const wingBody =
    // A margem negra e, por dentro, o azul.
    `<path d="${HIND}" fill="#03050e"/><path d="${FORE}" fill="#03050e"/>` +
    `<g fill="url(#${P}-asa)">${inner(HIND, 0.86)}${inner(FORE, 0.86)}</g>`;
  const wingDetail =
    `<g fill="#fff" filter="url(#${P}-escamas)">${inner(HIND, 0.86)}${inner(FORE, 0.86)}</g>` +
    `<path d="${veins}" fill="none" stroke="#06145a" stroke-width="1" stroke-opacity=".55"/>` +
    `<g fill="url(#${P}-brilho)">${inner(FORE, 0.86)}${inner(HIND, 0.86)}</g>` +
    `<g fill="url(#${P}-baixo)">${inner(HIND, 0.86)}</g>` +
    `<g fill="#eafcff" fill-opacity=".85">${spots}</g>` +
    // A dobra entre as asas.
    `<path d="M2 4C-30 6 -70 6 -100 14" fill="none" stroke="#03050e" stroke-width="1.6" stroke-opacity=".7"/>`;
  const wingRim =
    `<path d="M-138 -74C-132 -50 -116 -24 -96 -8M-100 14C-118 22 -118 48 -100 62C-80 78 -46 80 -24 64" fill="none" stroke="#9ff8ff" stroke-width="1.4" stroke-opacity=".7"/>`;
  const thorax = `<ellipse cx="0" cy="-12" rx="6.4" ry="11" fill="#1a1612"/>`;
  const abdomen = `<path d="M0 -4C6 -4 6.4 16 4.2 40C3.4 50 -3.4 50 -4.2 40C-6.4 16 -6 -4 0 -4Z" fill="#14110e"/>`;
  const head = `<circle cx="0" cy="-26" r="5" fill="#1a1612"/>`;
  const antennae = `<path d="M-2 -30Q-10 -58 -22 -74M2 -30Q10 -58 22 -74" fill="none" stroke="#1a1612" stroke-width="1.3" stroke-linecap="round"/><circle cx="-22" cy="-74" r="2"/><circle cx="22" cy="-74" r="2"/>`;
  const bodyDetail =
    `<g transform="translate(${ax} ${ay})">` +
    `<circle cx="-2.6" cy="-27" r="1.6" fill="#3a2a1a"/><circle cx="2.6" cy="-27" r="1.6" fill="#3a2a1a"/>` +
    `<path d="M-4 4H4M-4.6 12H4.6M-4.6 20H4.6M-4.2 28H4.2M-3.6 36H3.6" stroke="#3a3026" stroke-width=".7"/>` +
    `<path d="M-6 -20Q-8 -12 -6 -2M6 -20Q8 -12 6 -2" fill="none" stroke="#4a5a6a" stroke-width=".8" stroke-dasharray="1 1.2"/>` +
    `</g>`;
  const corpo =
    both(wingBody) +
    `<g transform="translate(${ax} ${ay})" fill="#1a1612">${antennae}${abdomen}${thorax}${head}</g>`;
  const detalhe = both(wingDetail) + bodyDetail;
  const luz =
    `<g filter="url(#${P}-b05)">${both(wingRim)}</g>` +
    `<g transform="translate(${ax} ${ay})"><path d="M4.2 40C3.4 50 -3.4 50 -4.2 40" fill="none" stroke="#9ff8ff" stroke-width="1" stroke-opacity=".8"/></g>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: o lírio aceso
  const [lx, ly] = LILY;
  const back = [-62, -30, 0, 30, 62].map((d) => petal([lx, ly + 2], d, 30, 9)).join('');
  const front = [-80, -44, -14, 14, 44, 80].map((d) => petal([lx, ly + 4], d, 26, 8)).join('');
  let stamens = '';
  for (let i = 0; i < 7; i++) {
    const a = ((-36 + i * 12) * Math.PI) / 180;
    const x = lx + Math.sin(a) * 13;
    const y = ly - 4 - Math.cos(a) * 13;
    stamens += `<path d="M${lx} ${ly}L${f(x)} ${f(y)}" stroke="#ffe9a8" stroke-width=".7"/><circle cx="${f(x)}" cy="${f(y)}" r="1.3" fill="#ffd060"/>`;
  }
  const primeiroPlano =
    `<ellipse cx="${lx}" cy="${ly + 10}" rx="44" ry="9" fill="#042a2e"/>` +
    `<path d="M${lx - 44} ${ly + 10}Q${lx} ${ly + 1} ${lx + 44} ${ly + 10}" fill="none" stroke="#6ff0e0" stroke-opacity=".5" stroke-width=".8"/>` +
    `<circle cx="${lx}" cy="${ly - 6}" r="36" fill="#bffff4" fill-opacity=".35" filter="url(#${P}-b12)"/>` +
    `<path d="${back}" fill="url(#${P}-petala-fundo)"/>` +
    `<path d="${front}" fill="url(#${P}-petala)"/>` +
    `<path d="${front}" fill="none" stroke="#ffffff" stroke-opacity=".7" stroke-width=".5"/>` +
    stamens +
    `<circle cx="${lx}" cy="${ly - 4}" r="9" fill="#fff" fill-opacity=".8" filter="url(#${P}-b3)"/>` +
    // Juncos de perto, escuros, nos dois cantos de baixo.
    `<path d="M-10 430Q10 380 4 330L10 330Q20 384 14 430ZM18 430Q34 396 44 352L48 354Q42 398 30 430Z" fill="#010708"/>` +
    `<path d="M310 430Q286 380 292 318L286 318Q272 384 280 430ZM270 430Q258 400 246 368L242 370Q250 402 258 430Z" fill="#010708"/>`;

  // ---- efeitos: poeira de luz subindo do lírio
  const efeitos =
    `<g mask="url(#${P}-calmo)"><g fill="#c8fff6">${motes(2021, 70, lx + 10, 270, 120, 110, 0.3, 1)}</g>` +
    `<g fill="#ffffff">${motes(2022, 20, lx, 320, 40, 30, 0.3, 0.9)}</g>` +
    // Vaga-lumes no alto, entre o valor e o naipe.
    `<g fill="#9ff8e8" filter="url(#${P}-b1)">${motes(2023, 14, 168, 150, 40, 34, 0.8, 1.6)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const borboleta: CardSpec = {
  deck: 'celestial',
  file: '02-borboleta',
  key: '02',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Uma borboleta morfo azul, de frente e de asas abertas, pairando sobre um lírio-d’água aceso num lago à noite.',
  draw,
};
