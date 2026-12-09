/**
 * Bestiário 9, o Kraken (faixa 4: colosso). Câmera na altura do mar, no meio da tempestade. O manto cor de vinho sobe atrás de um
 * galeão adernado, maior que ele; o olho gigante, de pupila em fenda, encara de lado; o bico abre na linha d'água. Quatro tentáculos
 * com ventosas: um enrola o mastro principal, um abraça o casco, um sobe à direita com a ponta em espiral e um sai da onda da frente.
 * Um raio rasga as nuvens no alto; chuva em diagonal; mar verde-abissal. O canto do naipe do campo fica na crista escura da onda.
 */
import { between, blurs, bolt, f, fadeMask, group, motes, piecesFill, rimMaskPieces, rng, sample, tube, type CardSpec, type Pt } from '../lib.ts';

const P = 'b09';

/** Ventosas ao longo do lado de dentro de um tentáculo (`side` escolhe o lado). */
function suckers(pts: readonly Pt[], w0: number, w1: number, side: number, skip = 0.1): string {
  const c = sample(pts, 10);
  let out = '';
  for (let i = Math.max(1, Math.floor(c.length * skip)); i < c.length - 2; i += 2) {
    const a = c[i - 1];
    const b = c[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / l) * side;
    const ny = ((b[0] - a[0]) / l) * side;
    const u = i / (c.length - 1);
    const w = w0 + (w1 - w0) * u;
    const rr = Math.max(0.7, w * 0.38);
    const x = c[i][0] + nx * w * 0.66;
    const y = c[i][1] + ny * w * 0.66;
    out += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(rr * 0.45)}" fill="#3a0a18"/>`;
  }
  return out;
}

interface Arm {
  pts: Pt[];
  w0: number;
  w1: number;
  side: number;
}

const ARMS: Arm[] = [
  // Sobe à direita, a ponta enrolada em espiral.
  { pts: [[242, 350], [236, 300], [252, 250], [262, 200], [254, 168], [236, 160], [226, 172], [234, 184], [244, 178]], w0: 13, w1: 1.4, side: 1 },
  // Enrola o mastro principal: sobe por trás e cruza por cima.
  { pts: [[156, 344], [164, 296], [168, 250], [138, 214], [104, 196], [96, 176], [108, 160], [124, 166]], w0: 12, w1: 1.6, side: -1 },
  // Abraça o casco pela frente.
  { pts: [[232, 348], [204, 322], [160, 310], [110, 316], [72, 304], [60, 286], [70, 276]], w0: 11, w1: 1.6, side: 1 },
  // Sai da onda da frente, à esquerda.
  { pts: [[112, 432], [96, 380], [70, 346], [42, 322], [30, 292], [40, 272], [54, 276]], w0: 12, w1: 1.4, side: -1 },
];

function draw() {
  const r = rng(9090);
  const arms = ARMS.map((a) => tube(a.pts, a.w0, a.w1));
  const mantle = 'M150 350Q146 228 192 190Q232 160 280 172Q312 182 312 230L312 350Z';
  const back = [mantle, arms[0]];
  const front = [arms[1], arms[2]];
  const strike = bolt([172, 8], [146, 232], 9, 14, 10);

  const defs = `
${blurs(P)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05090c"/><stop offset=".45" stop-color="#0e1c20"/><stop offset=".62" stop-color="#1c3232"/><stop offset="1" stop-color="#050a0a"/></linearGradient>
<radialGradient id="${P}-clarao" gradientUnits="userSpaceOnUse" cx="160" cy="120" r="150"><stop offset="0" stop-color="#cfe8ff" stop-opacity=".4"/><stop offset=".4" stop-color="#6a8ab0" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-manto" gradientUnits="userSpaceOnUse" x1="160" y1="170" x2="300" y2="310"><stop offset="0" stop-color="#8a2440"/><stop offset=".5" stop-color="#5a1028"/><stop offset="1" stop-color="#22040e"/></linearGradient>
<linearGradient id="${P}-braco" gradientUnits="userSpaceOnUse" x1="0" y1="150" x2="0" y2="380"><stop offset="0" stop-color="#9a2c4a"/><stop offset=".55" stop-color="#5a1028"/><stop offset="1" stop-color="#2a0612"/></linearGradient>
<radialGradient id="${P}-olho" cx=".45" cy=".45" r=".6"><stop offset="0" stop-color="#fff2a0"/><stop offset=".45" stop-color="#f0a020"/><stop offset="1" stop-color="#6a2a04"/></radialGradient>
<linearGradient id="${P}-mar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e4a44"/><stop offset=".35" stop-color="#0e2a28"/><stop offset="1" stop-color="#030a0a"/></linearGradient>
<linearGradient id="${P}-onda" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e6a5e"/><stop offset=".3" stop-color="#123a34"/><stop offset="1" stop-color="#020707"/></linearGradient>
<linearGradient id="${P}-casco" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2416"/><stop offset="1" stop-color="#120a06"/></linearGradient>
<linearGradient id="${P}-vela" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c8c0a8"/><stop offset="1" stop-color="#6a6656"/></linearGradient>
<filter id="${P}-nuvens" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .02" numOctaves="5" seed="91"/><feColorMatrix type="matrix" values="0 0 0 0 .12  0 0 0 0 .2  0 0 0 0 .24  0 0 0 2.6 -1"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-espuma" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".03 .12" numOctaves="3" seed="19"/><feColorMatrix type="matrix" values="0 0 0 0 .8  0 0 0 0 .92  0 0 0 0 .9  0 0 0 4 -2.6"/><feComposite in2="SourceGraphic" operator="in"/></filter>
${fadeMask(`${P}-nuvens-m`, 0, 0, 300, 260, 0.3, 0.05)}
${rimMaskPieces(`${P}-recorte-tras`, back, 1.4, 1.6)}
${rimMaskPieces(`${P}-recorte-frente`, front, 1.4, 1.6)}
<clipPath id="${P}-manto-c"><path d="${mantle}"/></clipPath>
<linearGradient id="${P}-sem-topo" gradientUnits="userSpaceOnUse" x1="0" y1="112" x2="0" y2="150"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>
<mask id="${P}-abaixo-do-valor" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-topo)"/></mask>
<radialGradient id="${P}-sem-canto" gradientUnits="userSpaceOnUse" cx="264" cy="392" r="104"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
<mask id="${P}-fora-do-naipe" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-canto)"/></mask>`;

  // ---- fundo: nuvens de tempestade, o clarão e o raio, o mar ao longe
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="260" fill="#fff" filter="url(#${P}-nuvens)" mask="url(#${P}-nuvens-m)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-clarao)"/>` +
    `<path d="${strike.trunk}" fill="none" stroke="#9ac8ff" stroke-width="4" stroke-opacity=".5" filter="url(#${P}-b3)"/>` +
    `<path d="${strike.trunk}" fill="none" stroke="#f4faff" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="${strike.branches}" fill="none" stroke="#dcecff" stroke-width=".6" stroke-opacity=".8"/>`;
  const fundoMeio =
    `<path d="M-10 250Q40 238 80 246Q130 236 170 246Q220 236 310 248L310 420L-10 420Z" fill="url(#${P}-mar)"/>` +
    `<rect x="0" y="246" width="300" height="20" fill="#fff" filter="url(#${P}-espuma)" opacity=".35"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o galeão, adernado para a esquerda, entre o manto e os tentáculos da frente
  const ship =
    `<g transform="rotate(-9 110 290)">` +
    // Mastros, vergas e velas rasgadas.
    `<path d="M76 290V164M112 290V138M146 290V176" stroke="#1a100a" stroke-width="2.4"/>` +
    `<path d="M60 186H92M54 222H98M94 160H130M88 200H136M130 196H162M126 228H166" stroke="#1a100a" stroke-width="1.4"/>` +
    `<path d="M58 188Q76 200 90 188L94 220Q76 230 58 222L62 210L56 204Z" fill="url(#${P}-vela)" opacity=".85"/>` +
    `<path d="M96 162Q112 176 128 162L132 196Q120 190 112 200L104 192L92 198Z" fill="url(#${P}-vela)" opacity=".9"/>` +
    `<path d="M90 202Q112 214 134 202L138 236L120 230L112 240L100 230L88 236Z" fill="url(#${P}-vela)" opacity=".8"/>` +
    `<path d="M132 198Q146 208 160 198L164 226L150 220L140 228L130 224Z" fill="url(#${P}-vela)" opacity=".8"/>` +
    `<path d="M112 138L124 141L112 144Z" fill="#8a1a1a"/>` +
    `<path d="M76 168L40 252M112 142L50 262M146 178L172 262" stroke="#1a100a" stroke-width=".5" opacity=".7"/>` +
    // O casco, com o castelo de popa à direita e as janelas acesas.
    `<path d="M30 268L42 266L170 264L178 246L190 246L188 270Q180 300 150 306L64 306Q40 300 30 268Z" fill="url(#${P}-casco)"/>` +
    `<path d="M36 274L184 272M42 284L180 282M52 294L170 292" stroke="#5a3a20" stroke-width=".7" opacity=".7"/>` +
    `<path d="M30 268L20 262L24 258L40 264Z" fill="#2a1a0e"/>` +
    `<g fill="#ffc060"><rect x="176" y="252" width="3" height="4"/><rect x="182" y="252" width="3" height="4"/><rect x="70" y="276" width="2.6" height="2.6"/><rect x="96" y="276" width="2.6" height="2.6"/><rect x="122" y="276" width="2.6" height="2.6"/></g>` +
    `<circle cx="180" cy="254" r="8" fill="#ffa040" fill-opacity=".3" filter="url(#${P}-b3)"/>` +
    `</g>`;

  // ---- o kraken: manto, olho, bico, tentáculos com ventosas
  const armLayer = (i: number): string =>
    `<path d="${arms[i]}" fill="url(#${P}-braco)"/>` +
    `<g fill="#d8a0a8">${suckers(ARMS[i].pts, ARMS[i].w0, ARMS[i].w1, ARMS[i].side)}</g>`;
  let spotsM = '';
  for (let i = 0; i < 40; i++) {
    spotsM += `<ellipse cx="${f(between(r, 160, 300))}" cy="${f(between(r, 176, 300))}" rx="${f(between(r, 1, 3.4))}" ry="${f(between(r, 0.8, 2.2))}"/>`;
  }
  const sombra = `<ellipse cx="230" cy="300" rx="90" ry="12" fill="#000" fill-opacity=".4" filter="url(#${P}-b6)"/>`;
  const corpo =
    `<path d="${mantle}" fill="url(#${P}-manto)"/>` +
    `<g clip-path="url(#${P}-manto-c)"><g fill="#2a0612" fill-opacity=".5">${spotsM}</g>` +
    `<path d="M196 190Q240 168 290 182" fill="none" stroke="#c0506a" stroke-opacity=".35" stroke-width="3" filter="url(#${P}-b2)"/></g>` +
    armLayer(0) +
    // O olho, enorme, na base do manto.
    `<ellipse cx="212" cy="246" rx="22" ry="17" fill="#3a0a18"/>` +
    `<path d="M190 240Q212 222 236 238" fill="none" stroke="#2a0612" stroke-width="4"/>` +
    `<ellipse cx="212" cy="247" rx="16" ry="12" fill="url(#${P}-olho)"/>` +
    `<path d="M200 247Q212 243 224 247Q212 251 200 247Z" fill="#0a0204"/>` +
    `<ellipse cx="206" cy="242" rx="3" ry="1.6" fill="#fff" fill-opacity=".8"/>` +
    `<ellipse cx="212" cy="247" rx="26" ry="20" fill="#ffb040" fill-opacity=".12" filter="url(#${P}-b6)"/>` +
    // O bico, aberto na linha d'água.
    `<ellipse cx="184" cy="294" rx="18" ry="13" fill="#2a0612"/>` +
    `<path d="M170 292Q172 274 190 276Q200 280 198 290Q186 286 180 296Q176 302 170 292Z" fill="#2a1e14"/>` +
    `<path d="M172 290Q174 278 188 279" fill="none" stroke="#a89878" stroke-width="1"/>` +
    `<path d="M174 300Q186 296 198 296Q196 308 184 310Q176 308 174 300Z" fill="#1a120a"/>` +
    `<path d="M176 302Q186 299 196 299" fill="none" stroke="#7a6a50" stroke-width=".7"/>` +
    `<g mask="url(#${P}-recorte-tras)" filter="url(#${P}-b1)" opacity=".5">${piecesFill(back, '#bfe0ff')}</g>` +
    ship +
    armLayer(1) +
    armLayer(2);
  const detalhe = `<g fill="#ff9ab0" fill-opacity=".5">${motes(9091, 10, 220, 230, 60, 50, 0.4, 0.9)}</g>`;
  const luz = `<g mask="url(#${P}-recorte-frente)" filter="url(#${P}-b1)" opacity=".5">${piecesFill(front, '#bfe0ff')}</g>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: a onda da frente com o tentáculo saindo dela, espuma, chuva
  let rain = '';
  for (let i = 0; i < 160; i++) {
    const x = between(r, -20, 320);
    const y = between(r, 0, 420);
    const l = between(r, 8, 18);
    rain += `M${f(x)} ${f(y)}l${f(-l * 0.3)} ${f(l)}`;
  }
  const wave =
    'M-10 330Q30 300 70 318Q100 334 140 326Q190 312 230 336Q262 352 310 340L310 430L-10 430Z';
  const primeiroPlano =
    `<path d="${wave}" fill="url(#${P}-onda)"/>` +
    `<path d="M-10 330Q30 300 70 318Q100 334 140 326Q190 312 230 336" fill="none" stroke="#bfe8e0" stroke-opacity=".5" stroke-width="2" filter="url(#${P}-b1)"/>` +
    `<rect x="0" y="300" width="300" height="60" fill="#fff" filter="url(#${P}-espuma)" opacity=".4"/>` +
    armLayer(3) +
    `<path d="M70 360Q90 344 110 362Q100 372 70 360Z" fill="#cfe8e4" fill-opacity=".35" filter="url(#${P}-b2)"/>` +
    `<path d="M310 430V360Q286 368 268 388Q256 406 252 430Z" fill="#020606" filter="url(#${P}-b3)"/>` +
    `<g mask="url(#${P}-abaixo-do-valor)"><path d="${rain}" stroke="#bfd8e8" stroke-opacity=".22" stroke-width=".5"/></g>`;

  const efeitos = `<g mask="url(#${P}-fora-do-naipe)"><g fill="#dff2f0" fill-opacity=".7">${motes(9092, 70, 150, 320, 150, 50, 0.4, 1.3)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const kraken: CardSpec = {
  deck: 'bestiario',
  file: '09-kraken',
  key: '09',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'O kraken cor de vinho sobe da tempestade atrás de um galeão adernado, olho gigante, bico aberto e tentáculos com ventosas em volta do navio.',
  draw,
};
