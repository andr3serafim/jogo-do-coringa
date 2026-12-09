/**
 * Bestiário 3, a Viúva-negra (faixa 1: só luz natural). Pendurada de cabeça para baixo no meio da teia, entre dois galhos mortos, ela
 * mostra a barriga com a ampulheta vermelha. O luar vem de trás, à esquerda: acende os fios, o orvalho e o brilho do abdômen. Um fio
 * desfocado com gotas passa na frente. O canto do naipe do campo fica no escuro.
 */
import { between, blurs, f, fadeMask, group, inCalmZone, motes, rng, rockFilter, type CardSpec, type Pt } from '../lib.ts';

const P = 'b03';
const HUB: Pt = [150, 236];
const SPOKES = 17;
const RX = 132;
const RY = 102;

/** O ponto do anel `k` (0 a 1) no raio `i`, com o tremor de cada fio. */
function webPoint(i: number, k: number, jitter: readonly number[]): Pt {
  const a = (i / SPOKES) * Math.PI * 2 + 0.12;
  const j = jitter[i]!;
  return [HUB[0] + Math.cos(a) * RX * k * j, HUB[1] + Math.sin(a) * RY * k * j];
}

function web(): { spokes: string; rings: string; anchors: string; drops: Pt[] } {
  const r = rng(303);
  const jitter = Array.from({ length: SPOKES }, () => between(r, 0.9, 1.08));
  let spokes = '';
  for (let i = 0; i < SPOKES; i++) {
    const [x, y] = webPoint(i, 1, jitter);
    spokes += `M${f(HUB[0])} ${f(HUB[1])}L${f(x)} ${f(y)}`;
  }
  let rings = '';
  const drops: Pt[] = [];
  for (let k = 0.14; k <= 1.001; k += 0.072) {
    for (let i = 0; i < SPOKES; i++) {
      const a = webPoint(i, k, jitter);
      const b = webPoint((i + 1) % SPOKES, k, jitter);
      // O fio cede um pouco para o centro entre dois raios.
      const mx = (a[0] + b[0]) / 2 + (HUB[0] - (a[0] + b[0]) / 2) * 0.06;
      const my = (a[1] + b[1]) / 2 + (HUB[1] - (a[1] + b[1]) / 2) * 0.06 + 0.8;
      rings += `M${f(a[0])} ${f(a[1])}Q${f(mx)} ${f(my)} ${f(b[0])} ${f(b[1])}`;
      if (r() < 0.32) drops.push([(a[0] + mx * 2 + b[0]) / 4, (a[1] + my * 2 + b[1]) / 4]);
    }
  }
  // Os fios de amarra, da borda da teia aos galhos.
  const anchors: readonly [number, Pt][] = [
    [9, [62, 140]],
    [10, [40, 200]],
    [11, [26, 262]],
    [13, [70, 362]],
    [4, [176, 380]],
    [1, [292, 262]],
    [0, [288, 214]],
    [16, [250, 150]],
  ];
  let a = '';
  for (const [i, to] of anchors) {
    const [x, y] = webPoint(i, 1, jitter);
    a += `M${f(x)} ${f(y)}L${f(to[0])} ${f(to[1])}`;
  }
  return { spokes, rings, anchors: a, drops };
}

/** Uma perna de aranha: segmentos que afinam, de `pts[0]` (no corpo) à ponta. */
function leg(pts: readonly Pt[], w0: number): { body: string; light: string } {
  let body = '';
  let light = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const wa = w0 * (1 - i * 0.24);
    const wb = w0 * (1 - (i + 1) * 0.24) * (i === pts.length - 2 ? 0.35 : 1);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const nx = -dy / len;
    const ny = dx / len;
    // O segmento engrossa no meio (o músculo) e afina na junta.
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const wm = Math.max(wa, wb) * 1.12;
    body += `M${f(a[0] + nx * wa)} ${f(a[1] + ny * wa)}Q${f(mx + nx * wm)} ${f(my + ny * wm)} ${f(b[0] + nx * wb)} ${f(b[1] + ny * wb)}L${f(b[0] - nx * wb)} ${f(b[1] - ny * wb)}Q${f(mx - nx * wm)} ${f(my - ny * wm)} ${f(a[0] - nx * wa)} ${f(a[1] - ny * wa)}Z`;
    light += `M${f(b[0] - wb * 0.6)} ${f(b[1] - wb * 0.6)}l.01 0`;
    body += `M${f(b[0] + wb * 1.1)} ${f(b[1])}A${f(wb * 1.1)} ${f(wb * 1.1)} 0 1 0 ${f(b[0] - wb * 1.1)} ${f(b[1])}A${f(wb * 1.1)} ${f(wb * 1.1)} 0 1 0 ${f(b[0] + wb * 1.1)} ${f(b[1])}Z`;
    // O brilho do luar do lado de cima e da esquerda de cada segmento.
    const side = ny < 0 || (Math.abs(ny) < 0.2 && nx < 0) ? 1 : -1;
    light += `M${f(a[0] + nx * wa * 0.5 * side)} ${f(a[1] + ny * wa * 0.5 * side)}Q${f(mx + nx * wm * 0.6 * side)} ${f(my + ny * wm * 0.6 * side)} ${f(b[0] + nx * wb * 0.5 * side)} ${f(b[1] + ny * wb * 0.5 * side)}`;
  }
  return { body, light };
}

const mirrorPts = (pts: readonly Pt[], shift: Pt = [0, 0]): Pt[] => pts.map(([x, y], i) => [300 - x + (i ? shift[0] : 0), y + (i ? shift[1] : 0)]);

const LEGS_LEFT: readonly Pt[][] = [
  // I: a da frente (a cabeça está para baixo), longa e para baixo.
  [
    [143, 262],
    [114, 278],
    [96, 318],
    [86, 356],
  ],
  [
    [141, 256],
    [102, 252],
    [72, 280],
    [50, 302],
  ],
  [
    [141, 249],
    [106, 224],
    [84, 214],
    [62, 196],
  ],
  [
    [143, 244],
    [116, 196],
    [100, 162],
    [92, 140],
  ],
];
const LEGS_RIGHT: readonly Pt[][] = [
  [
    [157, 262],
    [184, 276],
    [196, 300],
    [194, 322],
  ],
  mirrorPts(LEGS_LEFT[1]!, [-4, 6]),
  mirrorPts(LEGS_LEFT[2]!, [4, -4]),
  mirrorPts(LEGS_LEFT[3]!, [-6, 6]),
];

function draw() {
  const r = rng(3030);
  const w = web();
  const legs = [...LEGS_LEFT, ...LEGS_RIGHT].map((pts, i) => leg(pts, i % 4 === 0 ? 2.6 : 2.3));
  const legBody = legs.map((l) => l.body).join('');
  const legLight = legs.map((l) => l.light).join('');
  const abdomen = 'M150 178C170 178 180 198 179 218C178 238 166 250 150 250C134 250 122 238 121 218C120 198 130 178 150 178Z';
  const thorax = 'M150 244C160 244 165 252 164 260C163 268 157 274 150 274C143 274 137 268 136 260C135 252 140 244 150 244Z';
  const hourglass = 'M141 204L159 204L151.5 214.5L159 225L141 225L148.5 214.5Z';
  const branchL =
    'M-14 420C6 380 16 330 22 280C28 230 36 186 54 146C62 132 72 126 82 124L86 134C76 138 70 148 66 160C52 198 48 238 44 284C38 338 30 386 16 430Z' +
    'M40 230C30 220 18 214 4 214L4 208C20 208 34 214 44 224Z' +
    'M32 330C46 338 60 352 70 366L64 370C56 358 44 346 30 338Z';
  const branchR =
    'M310 200C290 202 268 200 250 190C242 184 236 178 230 170L238 162C244 170 252 176 260 180C278 188 294 190 310 188Z' +
    'M310 286C296 284 284 276 276 262L282 258C288 270 298 278 310 280Z';

  const defs = `
${blurs(P)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070a09"/><stop offset=".45" stop-color="#0f1714"/><stop offset=".75" stop-color="#0b120f"/><stop offset="1" stop-color="#050706"/></linearGradient>
<radialGradient id="${P}-luar" gradientUnits="userSpaceOnUse" cx="70" cy="196" r="170"><stop offset="0" stop-color="#c9d4dc" stop-opacity=".38"/><stop offset=".35" stop-color="#7a8a8a" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-lua" cx=".42" cy=".4" r=".6"><stop offset="0" stop-color="#f4f8fa"/><stop offset=".8" stop-color="#c9d4dc"/><stop offset="1" stop-color="#8a9aa4"/></radialGradient>
<radialGradient id="${P}-abdomen" gradientUnits="userSpaceOnUse" cx="140" cy="198" r="52"><stop offset="0" stop-color="#4a5250"/><stop offset=".25" stop-color="#1a1e1d"/><stop offset=".7" stop-color="#070808"/><stop offset="1" stop-color="#020202"/></radialGradient>
<radialGradient id="${P}-torax" gradientUnits="userSpaceOnUse" cx="145" cy="252" r="22"><stop offset="0" stop-color="#2e3433"/><stop offset=".6" stop-color="#0a0b0b"/><stop offset="1" stop-color="#020202"/></radialGradient>
<linearGradient id="${P}-ampulheta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a4a"/><stop offset=".5" stop-color="#c8141e"/><stop offset="1" stop-color="#6b1420"/></linearGradient>
<radialGradient id="${P}-sem-canto" gradientUnits="userSpaceOnUse" cx="262" cy="390" r="110"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
<mask id="${P}-fora-do-naipe" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-canto)"/></mask>
<filter id="${P}-nevoa" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="4" seed="8"/><feColorMatrix type="matrix" values="0 0 0 0 .5  0 0 0 0 .58  0 0 0 0 .56  0 0 0 2.2 -1.15"/><feComposite in2="SourceGraphic" operator="in"/></filter>
${rockFilter(`${P}-casca`, 150, '#7a8682', 0.22, 21, '.04 .22')}
${fadeMask(`${P}-nevoa-m`, 0, 140, 300, 260, 0.3, 0.1)}
<clipPath id="${P}-abd"><path d="${abdomen}"/></clipPath>`;

  // ---- fundo: a noite de musgo, o luar atrás à esquerda, a névoa, os troncos longe
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-luar)"/>` +
    `<circle cx="64" cy="186" r="22" fill="#c9d4dc" fill-opacity=".25" filter="url(#${P}-b6)"/>` +
    `<circle cx="64" cy="186" r="15" fill="url(#${P}-lua)" opacity=".85"/>` +
    `<rect x="0" y="140" width="300" height="260" fill="#fff" filter="url(#${P}-nevoa)" opacity=".4" mask="url(#${P}-nevoa-m)"/>`;
  const trunks =
    `<g fill="#0a100e" opacity=".9" filter="url(#${P}-b3)">` +
    `<path d="M108 430L112 300Q114 250 118 230L124 232Q120 260 120 300L122 430Z"/>` +
    `<path d="M214 430L210 330Q208 290 214 260L220 262Q216 300 220 330L228 430Z"/>` +
    `</g>` +
    `<g fill="#0e1513" opacity=".7" filter="url(#${P}-b6)"><path d="M160 430L166 280L172 280L178 430Z"/></g>`;
  const branches =
    `<path d="${branchL}${branchR}" fill="#120f0c" filter="url(#${P}-casca)"/>` +
    `<path d="${branchL}${branchR}" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="1.2"/>` +
    `<path d="M84 132C74 136 68 146 64 158C50 196 44 236 40 282" fill="none" stroke="#c9d4dc" stroke-opacity=".4" stroke-width=".9"/>` +
    `<path d="M238 164C244 172 250 178 258 182C276 190 292 192 310 190" fill="none" stroke="#c9d4dc" stroke-opacity=".25" stroke-width=".7"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, trunks + branches);

  // ---- a teia e a aranha (a teia é parte da criatura: é o que ela faz)
  let drops = '';
  let dropLights = '';
  for (const [x, y] of w.drops) {
    if (inCalmZone(x, y)) continue;
    const rr = between(r, 0.7, 1.7);
    drops += `<circle cx="${f(x)}" cy="${f(y + rr * 0.6)}" r="${f(rr)}"/>`;
    dropLights += `<circle cx="${f(x - rr * 0.35)}" cy="${f(y + rr * 0.25)}" r="${f(rr * 0.35)}"/>`;
  }
  const teia =
    `<g mask="url(#${P}-fora-do-naipe)" fill="none">` +
    `<path d="${w.anchors}" stroke="#c9d4dc" stroke-opacity=".5" stroke-width=".45"/>` +
    `<path d="${w.spokes}" stroke="#d8e2e8" stroke-opacity=".55" stroke-width=".4"/>` +
    `<path d="${w.rings}" stroke="#d8e2e8" stroke-opacity=".42" stroke-width=".32"/>` +
    `<g fill="#9fb0b8" fill-opacity=".55" stroke="none">${drops}</g>` +
    `<g fill="#fff" fill-opacity=".9" stroke="none">${dropLights}</g>` +
    `</g>`;
  const sombra = `<ellipse cx="152" cy="232" rx="34" ry="52" fill="#000" fill-opacity=".35" filter="url(#${P}-b6)"/>`;
  const corpo =
    teia +
    `<path d="${legBody}" fill="#050606"/>` +
    `<path d="${abdomen}" fill="url(#${P}-abdomen)"/>` +
    `<path d="${thorax}" fill="url(#${P}-torax)"/>` +
    // As quelíceras e os palpos, embaixo (a cabeça aponta para baixo).
    `<path d="M146 272Q144 280 146 284L149 278ZM154 272Q156 280 154 284L151 278Z" fill="#0a0b0b"/>` +
    `<path d="M141 268Q134 276 132 286Q136 280 143 272ZM159 268Q166 276 168 286Q164 280 157 272Z" fill="#060707"/>`;
  const detalhe =
    // A ampulheta: vermelha, acesa só o bastante para se ver.
    `<g clip-path="url(#${P}-abd)">` +
    `<path d="${hourglass}" fill="#c8141e" opacity=".55" filter="url(#${P}-b2)"/>` +
    `<path d="${hourglass}" fill="url(#${P}-ampulheta)"/>` +
    `<path d="M143 205L157 205" stroke="#ff9a8a" stroke-opacity=".6" stroke-width=".5"/>` +
    // O brilho do abdômen: uma janela do luar no alto à esquerda e um reflexo fino na borda.
    `<ellipse cx="136" cy="194" rx="7" ry="10" fill="#e8f0f4" fill-opacity=".5" transform="rotate(-24 136 194)" filter="url(#${P}-b1)"/>` +
    `<ellipse cx="134" cy="192" rx="2.6" ry="4.4" fill="#fff" fill-opacity=".85" transform="rotate(-24 134 192)"/>` +
    `<path d="M171 206Q176 222 168 238" fill="none" stroke="#c9d4dc" stroke-opacity=".35" stroke-width="1.2" filter="url(#${P}-b05)"/>` +
    `</g>` +
    `<path d="M140 252Q143 248 148 247" fill="none" stroke="#c9d4dc" stroke-opacity=".5" stroke-width=".7"/>` +
    // Os olhos: pontinhos de luar na frente da cabeça.
    `<g fill="#dfe8ec">${[
      [146.4, 268.6],
      [153.6, 268.6],
      [148.4, 270.4],
      [151.6, 270.4],
      [144.6, 266.6],
      [155.4, 266.6],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".55"/>`)
      .join('')}</g>`;
  const luz = `<path d="${legLight}" fill="none" stroke="#c9d4dc" stroke-opacity=".6" stroke-width=".5" stroke-linecap="round" mask="url(#${P}-fora-do-naipe)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: um fio desfocado com gotas, cruzando o canto de baixo à esquerda
  let bokeh = '';
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = -10 + t * 150;
    const y = 428 - t * 96 + Math.sin(t * 3) * 6;
    bokeh += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 2.4, 4.6))}"/>`;
  }
  const primeiroPlano =
    `<path d="M-10 428Q60 380 140 332" fill="none" stroke="#c9d4dc" stroke-opacity=".35" stroke-width="1.4" filter="url(#${P}-b2)"/>` +
    `<g fill="#c9d4dc" fill-opacity=".22" filter="url(#${P}-b2)">${bokeh}</g>` +
    `<path d="M310 430V372C290 380 270 396 262 430Z" fill="#020303" filter="url(#${P}-b3)"/>`;

  const efeitos = `<g fill="#c9d4dc">${motes(3031, 40, 110, 230, 110, 150, 0.25, 0.7)}</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const aranha: CardSpec = {
  deck: 'bestiario',
  file: '03-aranha',
  key: '03',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Uma viúva-negra pendurada de cabeça para baixo no meio da teia, entre galhos mortos, com a ampulheta vermelha à vista e orvalho ao luar.',
  draw,
};
