/**
 * Celestial 6, o Pégaso (faixa 3: o poder visível). De perfil, saltando em diagonal para o alto e para a direita: as patas da frente
 * dobradas sob o peito, as de trás esticadas, as duas asas erguidas em V acima da cernelha. O sol nasce atrás de um mar de nuvens em
 * faixas, bem embaixo do cavalo; o céu é safira de tempestade. O cavalo é branco-pérola, com a sombra azul-acinzentada e o recorte de âmbar
 * vindo de baixo. Família de cor: safira e âmbar.
 */
import { between, blurs, f, group, inCalmZone, leaf, motes, rimMaskPieces, rng, tube, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from './ceu.ts';

const P = 'c06';

/** O cavalo é desenhado de frente para a direita, com o centro do tronco em (0, 0); depois sobe `TILT` graus e vai para `AT`. */
const AT: Pt = [142, 256];
const TILT = -15;
const SUN: Pt = [150, 350];

const cos = Math.cos((TILT * Math.PI) / 180);
const sin = Math.sin((TILT * Math.PI) / 180);
const T = (x: number, y: number): Pt => [AT[0] + x * cos - y * sin, AT[1] + x * sin + y * cos];
/** Leva os pares de números de um caminho em coordenadas do cavalo para a carta. */
const tp = (d: string): string =>
  d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_m, x: string, y: string) => {
    const [a, b] = T(Number(x), Number(y));
    return `${f(a)} ${f(b)}`;
  });
const tpts = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => T(x, y));

/**
 * O contorno: garupa redonda com a cauda alta, o dorso que afunda e sobe na cernelha, o pescoço arqueado, a cabeça em cunha (testa, chanfro,
 * focinho, queixo, a ganacha redonda), a garganta estreita, o peito fundo, a barriga que sobe até o flanco e a nádega.
 */
const BODY =
  'M-74 -26C-60 -36 -30 -30 -10 -30C10 -30 26 -40 38 -44C50 -56 58 -80 72 -94C76 -98 82 -100 86 -98' +
  'C96 -88 106 -74 113 -62C116 -56 115 -49 109 -47C104 -45 100 -44 96 -46C88 -46 79 -52 77 -60' +
  'C74 -56 72 -48 71 -40C70 -28 70 -16 64 -6C60 4 52 12 40 16C20 20 -8 20 -24 14C-36 8 -44 4 -50 6' +
  'C-58 10 -66 12 -72 8C-82 2 -84 -12 -80 -20C-78 -24 -76 -26 -74 -26Z';
const EAR_NEAR = 'M82 -97Q79 -111 86 -121Q91 -110 91 -97Z';
const EAR_FAR = 'M76 -95Q72 -107 77 -116Q83 -106 84 -95Z';

interface Leg {
  upper: Pt[];
  uw: [number, number];
  lower: Pt[];
  lw: [number, number];
  pastern: Pt[];
  far: boolean;
  /** A ponta do jarrete (só nas de trás). */
  hock?: Pt;
}
const LEGS: Leg[] = [
  // De longe: a da frente dobrada, a de trás esticada.
  { upper: [[44, 4], [55, 16], [62, 28]], uw: [7, 4], lower: [[62, 28], [52, 36], [40, 40]], lw: [3, 2.4], pastern: [[40, 40], [36, 44], [35, 49]], far: true },
  { upper: [[-62, -4], [-80, 6], [-98, 12]], uw: [10, 4.2], lower: [[-98, 12], [-118, 13], [-136, 15]], lw: [3, 2.4], pastern: [[-136, 15], [-142, 18], [-146, 23]], far: true, hock: [-100, 9] },
  // De perto.
  { upper: [[52, 0], [62, 12], [70, 24]], uw: [8.4, 4.6], lower: [[70, 24], [62, 32], [50, 37]], lw: [3.4, 2.6], pastern: [[50, 37], [46, 41], [44, 46]], far: false },
  { upper: [[-54, 0], [-73, 14], [-90, 24]], uw: [13, 4.8], lower: [[-90, 24], [-110, 28], [-128, 32]], lw: [3.3, 2.6], pastern: [[-128, 32], [-134, 36], [-138, 41]], far: false, hock: [-93, 20] },
];

const circle = ([x, y]: Pt, r: number): string => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;

/** O casco no fim de uma perna (em coordenadas da carta): um trapézio que se abre para a sola. */
function hoof(pts: readonly Pt[]): string {
  const [x, y] = pts[pts.length - 1];
  const [px, py] = pts[pts.length - 2];
  const a = Math.atan2(y - py, x - px);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const pt = (u: number, v: number): string => `${f(x + u * c - v * s)} ${f(y + u * s + v * c)}`;
  return `M${pt(-1, -2.6)}L${pt(6, -3.8)}Q${pt(7.4, 0)} ${pt(6, 3.8)}L${pt(-1, 2.6)}Z`;
}

/** Uma mecha (de crina ou de cauda): uma chama esguia de `base` a `tip`, ondulando. */
function lock(base: Pt, tip: Pt, w: number, wave: number): string {
  const dx = tip[0] - base[0];
  const dy = tip[1] - base[1];
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const at = (t: number, o: number): string => `${f(base[0] + dx * t + nx * o)} ${f(base[1] + dy * t + ny * o)}`;
  return `M${at(0, w)}C${at(0.35, w * 1.1 + wave)} ${at(0.7, w * 0.3 + wave)} ${at(1, 0)}C${at(0.7, -w * 0.3 + wave)} ${at(0.35, -w * 0.9 + wave * 0.6)} ${at(0, -w)}Z`;
}

interface WingPlan {
  /** Ombro, pulso e ponta da mão, em coordenadas da carta. */
  S: Pt;
  W: Pt;
  H: Pt;
  /** Ângulo e comprimento das primárias, do pulso à ponta. */
  prim: [number, number];
  primLen: [number, number];
  /** Ângulo e comprimento das secundárias, do ombro ao pulso. */
  sec: [number, number];
  secLen: [number, number];
  width: number;
}

/** Uma asa erguida: primárias em leque na mão, secundárias no braço, duas fileiras de coberteiras, o braço e as hastes. */
function wing(w: WingPlan): { feathers: string; coverts: string; arm: string; shafts: string; tips: Pt[] } {
  const rad = (d: number): number => (d * Math.PI) / 180;
  const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  let secondaries = '';
  let primaries = '';
  let coverts = '';
  let shafts = '';
  const tips: Pt[] = [];
  const m = 12;
  for (let i = 0; i < m; i++) {
    const t = i / (m - 1);
    const b = lerp(w.S, w.W, t);
    const a = rad(w.sec[0] + (w.sec[1] - w.sec[0]) * t);
    const len = w.secLen[0] + (w.secLen[1] - w.secLen[0]) * t;
    const tip: Pt = [b[0] + Math.cos(a) * len, b[1] + Math.sin(a) * len];
    secondaries += leaf(b, tip, w.width, 0.25);
    shafts += `M${f(b[0])} ${f(b[1])}L${f(b[0] + Math.cos(a) * len * 0.92)} ${f(b[1] + Math.sin(a) * len * 0.92)}`;
    coverts += leaf(b, [b[0] + Math.cos(a) * len * 0.56, b[1] + Math.sin(a) * len * 0.56], w.width * 0.92, 0.2);
    if (i % 2 === 0) coverts += leaf(b, [b[0] + Math.cos(a) * len * 0.3, b[1] + Math.sin(a) * len * 0.3], w.width * 0.8, 0.2);
  }
  const n = 10;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const b = lerp(w.W, w.H, t);
    const a = rad(w.prim[0] + (w.prim[1] - w.prim[0]) * t);
    const len = w.primLen[0] + (w.primLen[1] - w.primLen[0]) * t - Math.max(0, t - 0.85) * 60;
    const tip: Pt = [b[0] + Math.cos(a) * len, b[1] + Math.sin(a) * len];
    primaries += leaf(b, tip, w.width * 0.95, 0.35);
    shafts += `M${f(b[0])} ${f(b[1])}L${f(b[0] + Math.cos(a) * len * 0.94)} ${f(b[1] + Math.sin(a) * len * 0.94)}`;
    if (i < n - 2) coverts += leaf(b, [b[0] + Math.cos(a) * len * 0.42, b[1] + Math.sin(a) * len * 0.42], w.width * 0.9, 0.2);
    tips.push(tip);
  }
  const arm = tube([w.S, lerp(w.S, w.W, 0.5), w.W, w.H], 4.5, 1.8);
  return { feathers: secondaries + primaries, coverts, arm, shafts, tips };
}

/** Uma faixa de nuvem: o topo é uma fileira de bolhas (arcos) de tamanhos variados; o resto desce até fora da carta. */
function band(r: () => number, y: number, rmin: number, rmax: number): string {
  let x = -30;
  let d = `M-30 ${f(y)}`;
  while (x < 330) {
    const w = between(r, rmin, rmax) * 2;
    const h = w * between(r, 0.32, 0.5);
    const y1 = y + between(r, -7, 7);
    d += `A${f(w / 2)} ${f(h)} 0 0 1 ${f(x + w)} ${f(y1)}`;
    x += w;
  }
  return `${d}L${f(x)} 450L-30 450Z`;
}

function draw() {
  const r = rng(606);
  const body = tp(BODY);
  const legD = LEGS.map((l) => {
    const up = tpts(l.upper);
    const low = tpts(l.lower);
    const pas = tpts(l.pastern);
    let d = tube(up, l.uw[0], l.uw[1]) + tube(low, l.lw[0], l.lw[1]) + tube(pas, l.lw[1] * 0.95, l.lw[1] * 0.85);
    d += circle(low[0], l.uw[1] * 0.98) + circle(pas[0], l.lw[1] * 1.25);
    if (l.hock) {
      const [hx, hy] = T(l.hock[0], l.hock[1]);
      const [kx, ky] = low[0];
      d += `M${f(kx + 3)} ${f(ky - 3)}L${f(hx - 3)} ${f(hy - 2)}L${f(kx - 1)} ${f(ky + 4)}Z`;
    }
    return { far: l.far, d, hoof: hoof(pas) };
  });
  const near = wing({ S: T(28, -40), W: [146, 124], H: [140, 98], prim: [-122, -84], primLen: [58, 78], sec: [-160, -128], secLen: [30, 54], width: 7.6 });
  const far = wing({ S: T(20, -40), W: [176, 128], H: [184, 104], prim: [-102, -76], primLen: [48, 64], sec: [-130, -106], secLen: [26, 44], width: 6.6 });
  const nearLegs = legD.filter((l) => !l.far);
  const pieces = [body, ...nearLegs.map((l) => l.d), near.feathers];

  // A crina, da nuca à cernelha, soprada para trás e um pouco para baixo; o topete na testa; a cauda alta, longa, para trás e para baixo.
  let mane = '';
  let maneLight = '';
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const bx = 84 - t * 38;
    const by = -97 + t * 44;
    const base = T(bx, by);
    const tip = T(bx - 22 - between(r, 4, 18) - (1 - t) * 8, by + 10 + between(r, 2, 18));
    const d = lock(base, tip, 4.6 - t * 1.2, between(r, -9, 9));
    if (i % 3 === 1) maneLight += d;
    else mane += d;
  }
  let forelock = '';
  for (let i = 0; i < 3; i++) forelock += lock(T(85 + i, -97), T(94 + i * 3, -84 + i * 2), 2, between(r, -1.5, 1.5));
  let tail = '';
  let tailLight = '';
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const base = T(-74 - t * 4, -27 + t * 6);
    const tip = T(-126 - between(r, 0, 34), -26 + t * 58 + between(r, -6, 6));
    const d = lock(base, tip, 4.4, between(r, -14, 14));
    if (i % 3 === 0) tailLight += d;
    else tail += d;
  }

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020718"/><stop offset=".35" stop-color="#08184e"/><stop offset=".62" stop-color="#163a8a"/><stop offset=".8" stop-color="#4a5a9a"/><stop offset="1" stop-color="#1a1a3e"/></linearGradient>
<radialGradient id="${P}-sol" gradientUnits="userSpaceOnUse" cx="${SUN[0]}" cy="${SUN[1]}" r="230"><stop offset="0" stop-color="#fff8e0"/><stop offset=".08" stop-color="#ffd27a" stop-opacity=".95"/><stop offset=".25" stop-color="#f08a3a" stop-opacity=".55"/><stop offset=".55" stop-color="#7a4a7a" stop-opacity=".18"/><stop offset="1" stop-color="#7a4a7a" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-raio" gradientUnits="userSpaceOnUse" x1="0" y1="${SUN[1]}" x2="0" y2="60"><stop offset="0" stop-color="#ffd89a" stop-opacity=".45"/><stop offset="1" stop-color="#ffd89a" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-pelo" gradientUnits="userSpaceOnUse" x1="0" y1="120" x2="0" y2="300"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#f6f5f4"/><stop offset=".66" stop-color="#c8cad8"/><stop offset="1" stop-color="#5e6488"/></linearGradient>
<linearGradient id="${P}-pelo-longe" gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="0" y2="320"><stop offset="0" stop-color="#8c96c0"/><stop offset="1" stop-color="#3a4476"/></linearGradient>
<linearGradient id="${P}-pena" gradientUnits="userSpaceOnUse" x1="0" y1="24" x2="0" y2="220"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#e6eaf8"/><stop offset=".8" stop-color="#b4bee4"/><stop offset="1" stop-color="#ffd8a0"/></linearGradient>
<linearGradient id="${P}-pena-longe" gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="0" y2="220"><stop offset="0" stop-color="#aab4e0"/><stop offset=".7" stop-color="#6a76b4"/><stop offset="1" stop-color="#c89070"/></linearGradient>
<linearGradient id="${P}-crina" gradientUnits="userSpaceOnUse" x1="200" y1="140" x2="60" y2="300"><stop offset="0" stop-color="#fffaf0"/><stop offset=".5" stop-color="#ffe2a8"/><stop offset="1" stop-color="#f0a050"/></linearGradient>
<linearGradient id="${P}-nuvem-longe" gradientUnits="userSpaceOnUse" x1="0" y1="320" x2="0" y2="400"><stop offset="0" stop-color="#ffc888"/><stop offset=".3" stop-color="#c87a7a"/><stop offset="1" stop-color="#3a2e66"/></linearGradient>
<linearGradient id="${P}-nuvem-meio" gradientUnits="userSpaceOnUse" x1="0" y1="350" x2="0" y2="420"><stop offset="0" stop-color="#8a6a9a"/><stop offset=".4" stop-color="#3e3a7a"/><stop offset="1" stop-color="#141848"/></linearGradient>
<linearGradient id="${P}-nuvem-perto" gradientUnits="userSpaceOnUse" x1="0" y1="380" x2="0" y2="430"><stop offset="0" stop-color="#2a2a64"/><stop offset="1" stop-color="#060a24"/></linearGradient>
<filter id="${P}-tempestade" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .02" numOctaves="5" seed="61"/><feColorMatrix type="matrix" values="0 0 0 0 .08  0 0 0 0 .16  0 0 0 0 .42  0 0 0 2.2 -.9"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<linearGradient id="${P}-tempestade-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff"/><stop offset=".8" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-tempestade-m" maskUnits="userSpaceOnUse" x="0" y="20" width="300" height="300"><rect y="20" width="300" height="300" fill="url(#${P}-tempestade-g)"/></mask>
${rimMaskPieces(`${P}-recorte`, pieces, 0.4, -2.2)}
<clipPath id="${P}-corpo-c"><path d="${body}"/></clipPath>`;

  // ---- fundo: céu safira, a tempestade se abrindo, o sol baixo, os raios e a faixa de nuvem mais longe
  let rays = '';
  for (let i = 0; i < 9; i++) {
    const a = ((-150 + i * 15 + between(r, -4, 4)) * Math.PI) / 180;
    const w = between(r, 0.02, 0.05);
    const L = 360;
    rays += `M${SUN[0]} ${SUN[1]}L${f(SUN[0] + Math.cos(a - w) * L)} ${f(SUN[1] + Math.sin(a - w) * L)}L${f(SUN[0] + Math.cos(a + w) * L)} ${f(SUN[1] + Math.sin(a + w) * L)}Z`;
  }
  const farBand = band(r, 348, 6, 24);
  const midBand = band(r, 380, 8, 30);
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-sol)"/>` +
    `<rect y="20" width="300" height="300" fill="#fff" filter="url(#${P}-tempestade)" mask="url(#${P}-tempestade-m)"/>` +
    `<g mask="url(#${P}-calmo)"><path d="${rays}" fill="url(#${P}-raio)" filter="url(#${P}-b3)"/></g>`;
  const fundoMeio =
    `<circle cx="${SUN[0]}" cy="${SUN[1] - 8}" r="36" fill="#ffe2a0" fill-opacity=".55" filter="url(#${P}-b6)"/>` +
    `<circle cx="${SUN[0]}" cy="${SUN[1] - 8}" r="17" fill="#fffbea"/>` +
    `<g filter="url(#${P}-b2)"><path d="${farBand}" fill="url(#${P}-nuvem-longe)"/></g>` +
    `<path d="${farBand}" fill="none" stroke="#ffe0a0" stroke-opacity=".6" stroke-width="2" filter="url(#${P}-b1)"/>` +
    `<g filter="url(#${P}-b05)"><path d="${midBand}" fill="url(#${P}-nuvem-meio)"/></g>` +
    `<path d="${midBand}" fill="#c89090" fill-opacity=".25" transform="translate(0 6) scale(1 1.01)" filter="url(#${P}-b2)"/>` +
    `<rect width="300" height="420" fill="#030820" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o pégaso
  const farLegs = legD.filter((l) => l.far);
  const sombra =
    `<g filter="url(#${P}-b6)" fill="#020616" fill-opacity=".45"><path d="${body}"/><path d="${near.feathers}"/></g>`;
  const corpo =
    // A asa de longe, erguida atrás do pescoço.
    `<path d="${far.arm}" fill="#8a94c8"/>` +
    `<path d="${far.feathers}" fill="url(#${P}-pena-longe)" stroke="#232a66" stroke-width=".35" stroke-opacity=".6"/>` +
    `<path d="${far.coverts}" fill="#9aa4d6" stroke="#232a66" stroke-width=".3" stroke-opacity=".5"/>` +
    farLegs.map((l) => `<path d="${l.d}" fill="url(#${P}-pelo-longe)"/><path d="${l.hoof}" fill="#262840"/>`).join('') +
    `<path d="${tail}" fill="url(#${P}-crina)"/><path d="${tailLight}" fill="#fffaf0" fill-opacity=".9"/>` +
    `<path d="${tp(EAR_FAR)}" fill="#a8b0d4"/>` +
    `<path d="${body}" fill="url(#${P}-pelo)"/>` +
    nearLegs.map((l) => `<path d="${l.d}" fill="url(#${P}-pelo)"/><path d="${l.hoof}" fill="#323450"/>`).join('') +
    `<path d="${tp(EAR_NEAR)}" fill="#f4f6fc"/>` +
    `<path d="${tp('M84 -99Q83 -109 86 -116Q88 -108 88 -99Z')}" fill="#9aa2c8"/>` +
    // A asa de perto, erguida por cima do dorso.
    `<path d="${near.arm}" fill="#f8f9ff"/>` +
    `<path d="${near.feathers}" fill="url(#${P}-pena)" stroke="#3a4488" stroke-width=".35" stroke-opacity=".45"/>` +
    `<path d="${near.coverts}" fill="url(#${P}-pena)" stroke="#3a4488" stroke-width=".3" stroke-opacity=".4"/>` +
    // A crina por cima da raiz da asa, caindo sobre o pescoço.
    `<path d="${mane}" fill="url(#${P}-crina)"/><path d="${maneLight}" fill="#fffaf0"/>` +
    `<path d="${forelock}" fill="#fff4dc"/>`;
  const detalhe =
    // Sombra da barriga, a luz do dorso, os músculos do ombro, do pescoço e da garupa.
    `<g clip-path="url(#${P}-corpo-c)">` +
    `<path d="${tp('M-90 0C-50 30 30 34 80 -4L90 40L-90 40Z')}" fill="#2a3470" fill-opacity=".55" filter="url(#${P}-b3)"/>` +
    `<path d="${tp('M-74 -30C-40 -36 0 -30 30 -40C50 -54 64 -84 84 -100')}" fill="none" stroke="#fff" stroke-width="7" stroke-opacity=".5" filter="url(#${P}-b3)"/>` +
    `<ellipse cx="${f(T(48, -18)[0])}" cy="${f(T(48, -18)[1])}" rx="13" ry="16" fill="#fff" fill-opacity=".35" filter="url(#${P}-b3)"/>` +
    `<ellipse cx="${f(T(-60, -12)[0])}" cy="${f(T(-60, -12)[1])}" rx="18" ry="15" fill="#fff" fill-opacity=".3" filter="url(#${P}-b3)"/>` +
    `<path d="${tp('M-90 8C-50 26 30 26 70 4')}" fill="none" stroke="#ffb860" stroke-width="5" stroke-opacity=".35" filter="url(#${P}-b2)"/>` +
    `<path d="${tp('M86 -80C96 -74 104 -64 110 -54')}" fill="none" stroke="#fff" stroke-width="3" stroke-opacity=".6" filter="url(#${P}-b1)"/>` +
    `</g>` +
    `<path d="${tp('M40 -30Q49 -12 44 8M-46 -24Q-34 -6 -50 6M-30 -8Q-36 4 -42 8M52 -52Q62 -58 72 -60')}" fill="none" stroke="#7a84b2" stroke-width=".8" stroke-opacity=".5"/>` +
    // O rosto: a maçã, a sobrancelha, o olho pequeno e escuro, a narina, a boca.
    `<path d="${tp('M80 -62C84 -70 92 -70 94 -60')}" fill="none" stroke="#7a84b2" stroke-width=".8" stroke-opacity=".6"/>` +
    `<path d="${tp('M88 -88Q93 -90 97 -86')}" fill="none" stroke="#4a5280" stroke-width="1.6" stroke-opacity=".55" stroke-linecap="round" filter="url(#${P}-b05)"/>` +
    `<ellipse cx="${f(T(93, -83)[0])}" cy="${f(T(93, -83)[1])}" rx="2.6" ry="1.9" transform="rotate(${TILT + 40} ${f(T(93, -83)[0])} ${f(T(93, -83)[1])})" fill="#0e1028"/>` +
    `<circle cx="${f(T(93.6, -83.8)[0])}" cy="${f(T(93.6, -83.8)[1])}" r=".6" fill="#fff" fill-opacity=".8"/>` +
    `<path d="${tp('M106 -57Q110 -58 110 -54Q107 -53 106 -57Z')}" fill="#3a4070"/>` +
    `<path d="${tp('M99 -47Q104 -49 109 -48')}" fill="none" stroke="#5a6290" stroke-width=".8" stroke-opacity=".7"/>` +
    // As hastes das penas.
    `<path d="${near.shafts}" fill="none" stroke="#fff" stroke-width=".45" stroke-opacity=".55"/>` +
    `<path d="${far.shafts}" fill="none" stroke="#c8d0f4" stroke-width=".35" stroke-opacity=".4"/>` +
    '';
  const luz =
    // O recorte de âmbar por baixo (o sol está embaixo) e o brilho nas pontas das asas.
    `<g mask="url(#${P}-recorte)">${pieces.map((d) => `<path d="${d}" fill="#ffc870"/>`).join('')}</g>` +
    nearLegs.map((l) => `<path d="${l.hoof}" fill="none" stroke="#ffc870" stroke-width=".6" stroke-opacity=".7"/>`).join('') +
    `<g filter="url(#${P}-b1)" fill="#fff0c8" fill-opacity=".75">${[...near.tips, ...far.tips].map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="1.4"/>`).join('')}</g>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: a faixa de nuvem mais perto, escura no canto do naipe, com a borda tocada de ouro
  const nearBand = band(r, 410, 10, 38);
  const primeiroPlano =
    `<path d="${nearBand}" fill="url(#${P}-nuvem-perto)"/>` +
    `<path d="${nearBand}" fill="none" stroke="#ffb870" stroke-opacity=".2" stroke-width="2" filter="url(#${P}-b1)"/>`;

  // ---- efeitos: a poeira dourada
  let sparks = '';
  for (let i = 0; i < 40; i++) {
    const x = between(r, 20, 280);
    const y = between(r, 140, 330);
    if (inCalmZone(x, y)) continue;
    sparks += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 1))}" fill-opacity="${f(between(r, 0.3, 0.9))}"/>`;
  }
  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    `<g fill="#ffe8b8">${sparks}${motes(6061, 40, 150, 250, 130, 110, 0.3, 1)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const pegaso: CardSpec = {
  deck: 'celestial',
  file: '06-pegaso',
  key: '06',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'O pégaso branco salta de perfil para o alto, asas erguidas em V, na contraluz âmbar de um sol que nasce atrás do mar de nuvens sob um céu safira.',
  draw,
};
