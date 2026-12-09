/**
 * Bestiário 2, o Morcego-vampiro (faixa 1). Na boca de uma caverna, ele mergulha para quem olha, de asas abertas e assimétricas (a direita
 * em escorço), contra uma lua de sangue baixa que atravessa a membrana. Estalactites gotejando na frente; os três cantos no escuro da rocha.
 */
import { between, f, group, rng, smooth, type CardSpec } from '../lib.ts';

const P = 'b02';
type Pt = readonly [number, number];

const MOON: Pt = [150, 240];
const MOON_R = 64;

/** Um osso afinando de `a` para `b`, com uma curva leve (`bend` para o lado). */
function bone(a: Pt, b: Pt, w0: number, w1: number, bend = 0): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const mx = (a[0] + b[0]) / 2 + nx * bend;
  const my = (a[1] + b[1]) / 2 + ny * bend;
  const wm = (w0 + w1) / 2;
  return `M${f(a[0] + nx * w0)} ${f(a[1] + ny * w0)}Q${f(mx + nx * wm)} ${f(my + ny * wm)} ${f(b[0] + nx * w1)} ${f(b[1] + ny * w1)}L${f(b[0] - nx * w1)} ${f(b[1] - ny * w1)}Q${f(mx - nx * wm)} ${f(my - ny * wm)} ${f(a[0] - nx * w0)} ${f(a[1] - ny * w0)}Z`;
}

/** A borda recortada da membrana entre dois dedos: uma curva puxada para o pulso. */
function scallop(a: Pt, b: Pt, toward: Pt, depth: number): string {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  return `Q${f(mx + (toward[0] - mx) * depth)} ${f(my + (toward[1] - my) * depth)} ${f(b[0])} ${f(b[1])}`;
}

interface Wing {
  shoulder: Pt;
  elbow: Pt;
  wrist: Pt;
  digits: readonly Pt[];
  leg: Pt;
}

const LEFT: Wing = {
  shoulder: [140, 232],
  elbow: [106, 212],
  wrist: [76, 186],
  digits: [
    [12, 140],
    [16, 198],
    [40, 248],
    [94, 272],
  ],
  leg: [142, 278],
};

const RIGHT: Wing = {
  shoulder: [160, 232],
  elbow: [186, 212],
  wrist: [210, 192],
  digits: [
    [282, 158],
    [286, 210],
    [266, 246],
    [222, 268],
  ],
  leg: [158, 278],
};

function membranePath(w: Wing): string {
  const [d2, d3, d4, d5] = w.digits as [Pt, Pt, Pt, Pt];
  let d = `M${f(w.shoulder[0])} ${f(w.shoulder[1])}Q${f((w.shoulder[0] + w.elbow[0]) / 2)} ${f(w.elbow[1] - 6)} ${f(w.elbow[0])} ${f(w.elbow[1])}`;
  d += `L${f(w.wrist[0])} ${f(w.wrist[1])}Q${f((w.wrist[0] + d2[0]) / 2)} ${f(Math.min(w.wrist[1], d2[1]) - 6)} ${f(d2[0])} ${f(d2[1])}`;
  d += scallop(d2, d3, w.wrist, 0.3) + scallop(d3, d4, w.wrist, 0.3) + scallop(d4, d5, w.wrist, 0.32) + scallop(d5, w.leg, w.wrist, 0.22);
  d += `Q${f((w.leg[0] + w.shoulder[0]) / 2 + (w.leg[0] < 150 ? -3 : 3))} ${f((w.leg[1] + w.shoulder[1]) / 2)} ${f(w.shoulder[0])} ${f(w.shoulder[1])}Z`;
  return d;
}

function bones(w: Wing, side: number): string {
  let out = bone(w.shoulder, w.elbow, 3.4, 2.6, side * 2) + bone(w.elbow, w.wrist, 2.6, 2, side * -1.5);
  w.digits.forEach((tip, i) => {
    out += bone(w.wrist, tip, 1.7 - i * 0.15, 0.45, side * (i - 1.5) * 2.5);
  });
  return out;
}

/**
 * As fibras da membrana: correm de um dedo ao seguinte, quase paralelas à borda de fuga, como numa asa de verdade. Um tremor pequeno em
 * cada uma, para não parecer régua.
 */
function veins(w: Wing, seed: number): string {
  const r = rng(seed);
  let out = '';
  const rays: Pt[] = [...w.digits, w.leg];
  for (let i = 0; i < rays.length - 1; i++) {
    const a = rays[i]!;
    const b = rays[i + 1]!;
    for (const t of [0.28, 0.42, 0.55, 0.67, 0.78, 0.88]) {
      const ta = t + between(r, -0.03, 0.03);
      const tb = t + between(r, -0.03, 0.03);
      const pa: Pt = [w.wrist[0] + (a[0] - w.wrist[0]) * ta, w.wrist[1] + (a[1] - w.wrist[1]) * ta];
      const pb: Pt = [w.wrist[0] + (b[0] - w.wrist[0]) * tb, w.wrist[1] + (b[1] - w.wrist[1]) * tb];
      const mx = (pa[0] + pb[0]) / 2;
      const my = (pa[1] + pb[1]) / 2;
      const cx = mx + (mx - w.wrist[0]) * (0.1 + t * 0.06) + between(r, -1.5, 1.5);
      const cy = my + (my - w.wrist[1]) * (0.1 + t * 0.06) + between(r, -1.5, 1.5);
      out += `M${f(pa[0])} ${f(pa[1])}Q${f(cx)} ${f(cy)} ${f(pb[0])} ${f(pb[1])}`;
    }
  }
  return out;
}

/** As estalactites penduradas na borda do teto: `[x da base, y da base, largura, comprimento]`. */
function stalactites(seed: number): [number, number, number, number][] {
  const r = rng(seed);
  const out: [number, number, number, number][] = [];
  for (let x = -4; x < 306; x += between(r, 9, 17)) {
    const edge = ceilingY(x);
    const nearCenter = 1 - Math.min(1, Math.abs(x - 150) / 150);
    const len = between(r, 14, 58) * (1 - nearCenter * 0.45) + (r() < 0.15 ? 25 : 0);
    out.push([x, edge - 4, between(r, 7, 15), len]);
  }
  return out;
}

/** A borda de baixo do teto da caverna: alta no meio (a boca), baixa nos lados. */
function ceilingY(x: number): number {
  const t = (x - 150) / 150;
  return 64 + t * t * 60 + Math.sin(x * 0.11) * 5;
}

/** Uma massa de pedra: o caminho cheio e a borda que dá para a boca da caverna (só ela leva o luar). */
interface Rock {
  fill: string;
  edge: string;
}

function caveCeiling(): Rock {
  const pts: Pt[] = [];
  for (let x = -10; x <= 310; x += 10) pts.push([x, ceilingY(x)]);
  const edge = smooth(pts);
  return { fill: `M-10 -10H310V${f(ceilingY(310))}` + smooth(pts.slice().reverse()).replace(/^M[^C]+/, `L${f(pts[pts.length - 1]![0])} ${f(pts[pts.length - 1]![1])}`) + 'Z', edge };
}

function stalactitePaths(list: readonly [number, number, number, number][], seed: number): { body: string; lit: string; drops: string } {
  const r = rng(seed);
  let body = '';
  let lit = '';
  let drops = '';
  for (const [x, y, w, len] of list) {
    const tipX = x + between(r, -3, 3);
    const tipY = y + len;
    body += `M${f(x - w / 2)} ${f(y)}C${f(x - w * 0.35)} ${f(y + len * 0.45)} ${f(tipX - 1.2)} ${f(tipY - len * 0.2)} ${f(tipX)} ${f(tipY)}C${f(tipX + 1.2)} ${f(tipY - len * 0.25)} ${f(x + w * 0.4)} ${f(y + len * 0.4)} ${f(x + w / 2)} ${f(y)}Z`;
    // A face voltada para a lua leva o fio de luz.
    const side = x < MOON[0] ? 1 : -1;
    const ex = x + (side * w) / 2;
    lit += `M${f(ex)} ${f(y + 4)}C${f(x + side * w * 0.38)} ${f(y + len * 0.4)} ${f(tipX + side * 1.4)} ${f(tipY - len * 0.25)} ${f(tipX)} ${f(tipY - 0.5)}`;
    if (len > 38 && r() < 0.45) drops += `<ellipse cx="${f(tipX)}" cy="${f(tipY + 2.6)}" rx=".9" ry="1.3"/>`;
  }
  return { body, lit, drops };
}

function sideWall(side: -1 | 1, seed: number): Rock {
  const r = rng(seed);
  const pts: Pt[] = [];
  for (let y = 90; y <= 430; y += 18) {
    const depth = 34 + Math.sin(y * 0.035 + seed) * 10 + between(r, -5, 5) + (y > 300 ? (y - 300) * 0.25 : 0);
    pts.push([side < 0 ? depth : 300 - depth, y]);
  }
  const outer = side < 0 ? -10 : 310;
  return { fill: `M${outer} 80` + smooth(pts).replace(/^M/, 'L') + `L${outer} 430Z`, edge: smooth(pts) };
}

function floor(seed: number): Rock {
  const r = rng(seed);
  const pts: Pt[] = [];
  for (let x = -10; x <= 310; x += 14) {
    const base = 372 - Math.cos(((x - 150) / 150) * Math.PI * 0.5) * 22;
    pts.push([x, base + between(r, -4, 4)]);
  }
  const edge = smooth(pts);
  let d = `M-10 430` + smooth(pts).replace(/^M/, 'L') + `L310 430Z`;
  // Estalagmites.
  for (const [x, h, w] of [
    [70, 26, 10],
    [94, 14, 7],
    [212, 30, 12],
    [238, 18, 8],
    [128, 10, 6],
  ] as const) {
    const y = 368;
    d += `M${f(x - w / 2)} ${f(y + 6)}C${f(x - w * 0.3)} ${f(y - h * 0.5)} ${f(x - 1)} ${f(y - h)} ${f(x)} ${f(y - h)}C${f(x + 1)} ${f(y - h)} ${f(x + w * 0.3)} ${f(y - h * 0.5)} ${f(x + w / 2)} ${f(y + 6)}Z`;
  }
  return { fill: d, edge };
}

/** Um morcego distante, em silhueta (`s` é a escala, `a` a inclinação). */
function farBat(x: number, y: number, s: number, a: number): string {
  return `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(a)}) scale(${f(s)})" d="M0 0C-4 -6 -10 -7 -16 -4C-13 -3 -12 0 -12 1C-9 -1 -6 0 -4 2C-3 1 -1 1 0 3C1 1 3 1 4 2C6 0 9 -1 12 1C12 0 13 -3 16 -4C10 -7 4 -6 0 0Z"/>`;
}

function draw() {
  const r = rng(202);
  const st = stalactitePaths(stalactites(31), 32);
  const wallL = sideWall(-1, 3);
  const wallR = sideWall(1, 5);
  const ground = floor(8);
  const ceiling = caveCeiling();
  const defs = `
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07060b"/><stop offset=".3" stop-color="#171221"/><stop offset=".55" stop-color="#36202e"/><stop offset=".74" stop-color="#5c2a2c"/><stop offset=".86" stop-color="#3a1a20"/><stop offset="1" stop-color="#120b0e"/></linearGradient>
<radialGradient id="${P}-lua" cx=".44" cy=".4" r=".7"><stop offset="0" stop-color="#ffe6c0"/><stop offset=".3" stop-color="#f8b27a"/><stop offset=".62" stop-color="#d8623e"/><stop offset=".88" stop-color="#9a2e24"/><stop offset="1" stop-color="#5a1616"/></radialGradient>
<radialGradient id="${P}-halo" gradientUnits="userSpaceOnUse" cx="${MOON[0]}" cy="${MOON[1]}" r="170"><stop offset="0" stop-color="#ff8a50" stop-opacity=".5"/><stop offset=".38" stop-color="#c8442e" stop-opacity=".22"/><stop offset=".7" stop-color="#5a1a24" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-translucida" gradientUnits="userSpaceOnUse" cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON_R + 30}"><stop offset="0" stop-color="#ffb07a" stop-opacity=".85"/><stop offset=".45" stop-color="#e0603a" stop-opacity=".62"/><stop offset=".8" stop-color="#8a2420" stop-opacity=".3"/><stop offset="1" stop-color="#3a1014" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-membrana" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e1217"/><stop offset="1" stop-color="#0b0608"/></linearGradient>
<radialGradient id="${P}-corpo" gradientUnits="userSpaceOnUse" cx="150" cy="246" r="30"><stop offset="0" stop-color="#34251f"/><stop offset=".7" stop-color="#1a1210"/><stop offset="1" stop-color="#0c0808"/></radialGradient>
<filter id="${P}-crateras" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".055" numOctaves="4" seed="7"/><feColorMatrix type="matrix" values="0 0 0 0 .3  0 0 0 0 .06  0 0 0 0 .05  0 0 0 3.2 -1.45"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-grao-lua" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 .8  0 0 0 0 .7  0 0 0 .5 -.18"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-rocha-e" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".028 .06" numOctaves="5" seed="4"/><feDiffuseLighting surfaceScale="5" diffuseConstant="1" lighting-color="#4e3438" result="l"><feDistantLight azimuth="15" elevation="28"/></feDiffuseLighting><feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="0" k2=".27" k3="1" k4="0" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in"/></filter>
<filter id="${P}-rocha-d" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".028 .06" numOctaves="5" seed="9"/><feDiffuseLighting surfaceScale="5" diffuseConstant="1" lighting-color="#4e3438" result="l"><feDistantLight azimuth="165" elevation="28"/></feDiffuseLighting><feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="0" k2=".27" k3="1" k4="0" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in"/></filter>
<filter id="${P}-rocha-c" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".05 .02" numOctaves="5" seed="12"/><feDiffuseLighting surfaceScale="4" diffuseConstant="1" lighting-color="#46302f" result="l"><feDistantLight azimuth="90" elevation="22"/></feDiffuseLighting><feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="0" k2=".22" k3="1" k4="0" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in"/></filter>
<filter id="${P}-pelo" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="turbulence" baseFrequency=".8" numOctaves="2" seed="5" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="3" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="${P}-b05" filterUnits="userSpaceOnUse" x="-50" y="-50" width="400" height="520"><feGaussianBlur stdDeviation=".5"/></filter>
<filter id="${P}-b1" filterUnits="userSpaceOnUse" x="-50" y="-50" width="400" height="520"><feGaussianBlur stdDeviation="1.1"/></filter>
<filter id="${P}-b3" filterUnits="userSpaceOnUse" x="-50" y="-50" width="400" height="520"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="${P}-b7" filterUnits="userSpaceOnUse" x="-50" y="-50" width="400" height="520"><feGaussianBlur stdDeviation="7"/></filter>
<clipPath id="${P}-lua-recorte"><circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON_R}"/></clipPath>
<clipPath id="${P}-corpo-recorte"><path d="${bodyPath()}"/><path d="${headPath()}"/></clipPath>
<clipPath id="${P}-estalactites"><path d="${st.body}"/></clipPath>
<clipPath id="${P}-parede-e"><path d="${wallL.fill}"/></clipPath>
<clipPath id="${P}-parede-d"><path d="${wallR.fill}"/></clipPath>
<clipPath id="${P}-chao"><path d="${ground.fill}"/></clipPath>
<clipPath id="${P}-asas-recorte"><path d="${membranePath(LEFT)}"/><path d="${membranePath(RIGHT)}"/></clipPath>`;

  // ---- fundo
  const far = [
    farBat(62, 162, 0.42, -8),
    farBat(236, 146, 0.36, 12),
    farBat(252, 178, 0.28, 4),
    farBat(196, 156, 0.25, -14),
    farBat(98, 140, 0.3, 10),
  ].join('');
  const streaks = [
    'M66 266C110 258 170 262 236 268C200 274 130 276 66 266Z',
    'M96 290C150 283 210 286 268 292C220 299 150 300 96 290Z',
    'M176 206C200 203 226 205 244 209C226 213 196 212 176 206Z',
    'M40 226C70 222 98 224 112 228C94 232 64 232 40 226Z',
  ];
  const ridge: Pt[] = [];
  for (let x = -10; x <= 310; x += 8) ridge.push([x, 318 - Math.abs(Math.sin(x * 0.045)) * 16 - Math.abs(Math.sin(x * 0.13 + 1)) * 7]);
  const trees = Array.from({ length: 34 }, (_, i) => {
    const x = -6 + i * 9.4 + between(r, -2, 2);
    const base = 322 - Math.abs(Math.sin(x * 0.045)) * 16;
    const h = between(r, 8, 18);
    return `M${f(x - 3)} ${f(base)}L${f(x)} ${f(base - h)}L${f(x + 3)} ${f(base)}Z`;
  }).join('');
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="170" fill="url(#${P}-halo)"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON_R + 7}" fill="#ff9a5a" fill-opacity=".35" filter="url(#${P}-b7)"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON_R}" fill="url(#${P}-lua)"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON_R}" fill="#fff" filter="url(#${P}-crateras)"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON_R}" fill="#fff" filter="url(#${P}-grao-lua)" opacity=".5"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON_R - 1}" fill="none" stroke="#5a1414" stroke-opacity=".55" stroke-width="5" filter="url(#${P}-b3)" clip-path="url(#${P}-lua-recorte)"/>` +
    `<g fill="#1f1120" fill-opacity=".62" filter="url(#${P}-b1)">${streaks.map((d) => `<path d="${d}"/>`).join('')}</g>` +
    `<g fill="#120a10" fill-opacity=".9">${far}</g>`;
  const fundoMeio =
    `<path d="${smooth(ridge)}L310 430L-10 430Z" fill="#1c0f16"/>` +
    `<path d="${trees}" fill="#160b12"/>` +
    `<rect x="0" y="300" width="300" height="60" fill="#5a2a34" fill-opacity=".25" filter="url(#${P}-b7)"/>`;

  const rocks =
    `<path d="${wallL.fill}" fill="#100a0d" filter="url(#${P}-rocha-e)"/>` +
    `<path d="${wallR.fill}" fill="#100a0d" filter="url(#${P}-rocha-d)"/>` +
    `<path d="${ground.fill}" fill="#0a0608" filter="url(#${P}-rocha-c)"/>` +
    `<path d="${ceiling.fill}" fill="#0d080b" filter="url(#${P}-rocha-c)"/>` +
    `<path d="${st.body}" fill="#120b0e" filter="url(#${P}-rocha-c)"/>` +
    // O luar só nas bordas de pedra voltadas para a boca da caverna, por dentro da pedra: um brilho que some para o fundo da rocha.
    `<g fill="none" stroke="#f08a5a" stroke-linecap="round" filter="url(#${P}-b3)">` +
    `<path d="${wallL.edge}" stroke-opacity=".42" stroke-width="7" clip-path="url(#${P}-parede-e)"/>` +
    `<path d="${wallR.edge}" stroke-opacity=".42" stroke-width="7" clip-path="url(#${P}-parede-d)"/>` +
    `<path d="${ground.edge}" stroke-opacity=".3" stroke-width="6" clip-path="url(#${P}-chao)"/>` +
    `</g>` +
    `<g clip-path="url(#${P}-estalactites)"><path d="${st.lit}" fill="none" stroke="#f08a5a" stroke-opacity=".4" stroke-width="1.1" filter="url(#${P}-b05)"/></g>` +
    `<g fill="#ffc9a2" fill-opacity=".85">${st.drops}</g>`;

  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio + rocks);

  // ---- criatura
  const membranes = `<path d="${membranePath(LEFT)}"/><path d="${membranePath(RIGHT)}"/>`;
  const wrinkles = [
    'M128 240Q116 246 108 258',
    'M131 252Q122 258 118 268',
    'M172 240Q182 246 190 256',
    'M169 252Q176 258 180 266',
    'M96 214Q86 226 82 240',
    'M200 214Q206 226 210 238',
  ].join('');
  // O pelo do corpo desce em fluxo, abrindo para os lados; a gola de pelo em volta do pescoço sai para fora.
  const fur = Array.from({ length: 190 }, () => {
    const a = between(r, 0, Math.PI * 2);
    const rad = Math.sqrt(r());
    const x = 150 + Math.cos(a) * rad * 17;
    const y = 250 + Math.sin(a) * rad * 24;
    const len = between(r, 2.5, 5);
    const dir = Math.PI / 2 - (x - 150) * 0.045 + between(r, -0.25, 0.25);
    return `M${f(x)} ${f(y)}l${f(Math.cos(dir) * len)} ${f(Math.sin(dir) * len)}`;
  }).join('');
  const ruff = Array.from({ length: 90 }, () => {
    const a = between(r, Math.PI * 0.05, Math.PI * 0.95);
    const rad = between(r, 9, 15);
    const x = 150 - Math.cos(a) * rad * 1.35;
    const y = 222 + Math.sin(a) * rad * 0.55;
    const len = between(r, 3, 6.5);
    const dir = a + between(r, -0.3, 0.3);
    return `M${f(x)} ${f(y)}l${f(-Math.cos(dir) * len)} ${f(Math.abs(Math.sin(dir)) * len * 0.7 + 1.5)}`;
  }).join('');
  const sombra = `<g fill="#000" fill-opacity=".35" filter="url(#${P}-b3)" transform="translate(3 6)">${membranes}<path d="${bodyPath()}"/></g>`;
  const corpo =
    `<g fill="url(#${P}-membrana)">${membranes}</g>` +
    `<g fill="url(#${P}-translucida)">${membranes}</g>` +
    `<g fill="none" stroke="#2a0a0e" stroke-opacity=".55" stroke-width=".5" stroke-linecap="round">${wrinkles}</g>` +
    `<path d="${veins(LEFT, 41)}${veins(RIGHT, 43)}" fill="none" stroke="#2e0a0e" stroke-opacity=".55" stroke-width=".4" stroke-linecap="round"/>` +
    `<path d="${bones(LEFT, 1)}${bones(RIGHT, -1)}" fill="#0b0607"/>` +
    `<path d="${bodyPath()}" fill="url(#${P}-corpo)" filter="url(#${P}-pelo)"/>` +
    `<path d="${legsPath()}" fill="#0b0607"/>` +
    `<path d="${earPath(-1)}${earPath(1)}" fill="#120a0a"/>` +
    `<path d="${innerEar(-1)}${innerEar(1)}" fill="#7a2c26" fill-opacity=".85"/>` +
    `<path d="M127 188Q133 191 139 196M130.5 186Q136 190 142 195M173 188Q167 191 161 196M169.5 186Q164 190 158 195" fill="none" stroke="#2a0c0c" stroke-width=".55"/>` +
    `<path d="${headPath()}" fill="#140d0c" filter="url(#${P}-pelo)"/>`;
  const detalhe =
    `<path d="${fur}" fill="none" stroke="#7a5444" stroke-opacity=".5" stroke-width=".45" stroke-linecap="round"/>` +
    `<path d="${ruff}" fill="none" stroke="#9a6a50" stroke-opacity=".6" stroke-width=".55" stroke-linecap="round"/>` +
    // Garra do polegar em cada pulso.
    `<path d="M76 186q-4.5 -5 -.5 -9.5q-.6 4.2 2.6 6.4zM210 192q4.5 -5 .5 -9.5q.6 4.2 -2.6 6.4z" fill="#d8c4b0"/>` +
    // O rosto: o focinho, as rugas da testa, a folha nasal, a boca aberta num chiado, as presas.
    `<ellipse cx="150" cy="217" rx="7.5" ry="6" fill="#2a1a16"/>` +
    `<path d="M144 203Q147 205 149 204M156 203Q153 205 151 204M146 200.5Q150 202.5 154 200.5" fill="none" stroke="#3a2620" stroke-width=".5" stroke-linecap="round"/>` +
    `<path d="M146.5 214.5Q150 207.5 153.5 214.5Q150 217 146.5 214.5Z" fill="#3a1e1a"/><path d="M148.4 214.2q.6 -.8 1.1 0M150.5 214.2q.6 -.8 1.1 0" fill="none" stroke="#120808" stroke-width=".6"/>` +
    `<path d="M142.5 219Q150 231.5 157.5 219Q150 223.5 142.5 219Z" fill="#4a0a10"/>` +
    `<path d="M144.8 220l1.3 5.4l1.2 -4.8zM152.7 220.6l1.2 4.8l1.3 -5.4zM148 222l.7 2 .7 -2zM150.6 222l.7 2 .7 -2z" fill="#f6eadc"/>` +
    `<circle cx="144" cy="207.5" r="3.6" fill="#ff5a24" fill-opacity=".5" filter="url(#${P}-b1)"/><circle cx="156" cy="207.5" r="3.6" fill="#ff5a24" fill-opacity=".5" filter="url(#${P}-b1)"/>` +
    `<circle cx="144" cy="207.5" r="1.7" fill="#ff7a3a"/><circle cx="156" cy="207.5" r="1.7" fill="#ff7a3a"/><circle cx="143.6" cy="207" r=".55" fill="#fff4dc"/><circle cx="155.6" cy="207" r=".55" fill="#fff4dc"/>` +
    // Garras dos pés.
    `<path d="M139 279q-1 4 1.6 6M142 280q0 4 2 5.6M145 279q.6 3.6 2.4 4.6M161 279q1 4 -1.6 6M158 280q0 4 -2 5.6M155 279q-.6 3.6 -2.4 4.6" fill="none" stroke="#d8c4b0" stroke-width=".7" stroke-linecap="round"/>`;
  const luz =
    // A luz de recorte: a lua está atrás, então a borda do corpo, das orelhas e o bordo de ataque das asas acendem.
    `<g clip-path="url(#${P}-corpo-recorte)" fill="none" stroke="#ffb486" stroke-width="2.6" stroke-opacity=".85" filter="url(#${P}-b1)"><path d="${bodyPath()}"/><path d="${headPath()}"/></g>` +
    `<path d="${earPath(-1)}${earPath(1)}" fill="none" stroke="#ff9a68" stroke-width=".7" stroke-opacity=".9"/>` +
    `<g clip-path="url(#${P}-asas-recorte)" fill="none" stroke="#ff9e6e" stroke-width="2" stroke-opacity=".7" filter="url(#${P}-b05)">${membranes}</g>` +
    `<path d="M106 212L76 186Q46 160 12 140M186 212L210 192Q244 170 282 158" fill="none" stroke="#ffc8a0" stroke-width=".7" stroke-opacity=".75" stroke-linecap="round"/>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) +
    group(`${P}-criatura-corpo`, corpo) +
    group(`${P}-criatura-detalhe`, detalhe) +
    group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: estalactites grandes e desfocadas nos cantos de cima, pedra no pé, a névoa baixa.
  const primeiroPlano =
    `<g fill="#060405" filter="url(#${P}-b3)">` +
    `<path d="M-10 -10H70C62 30 52 50 40 96C34 70 26 56 18 110C12 70 4 50 -10 60Z"/>` +
    `<path d="M310 -10H226C236 26 246 44 258 92C262 64 272 52 282 104C288 68 298 54 310 58Z"/>` +
    `<path d="M-10 430V384C20 372 40 380 62 392C80 384 100 396 112 430Z"/>` +
    `<path d="M310 430V376C286 366 262 378 244 392C226 384 206 400 196 430Z"/>` +
    `</g>` +
    `<g fill="#3e2234" fill-opacity=".38" filter="url(#${P}-b7)"><ellipse cx="90" cy="356" rx="90" ry="12"/><ellipse cx="220" cy="350" rx="80" ry="10"/></g>`;

  // ---- efeitos: poeira no luar, poucos brilhos maiores e desfocados.
  let motes = '';
  for (let i = 0; i < 70; i++) {
    const a = between(r, 0, Math.PI * 2);
    const rad = Math.sqrt(r()) * 118;
    const x = MOON[0] + Math.cos(a) * rad;
    const y = MOON[1] + Math.sin(a) * rad * 0.9;
    if (y < 130 || (x > 174 && y > 294)) continue;
    motes += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.25, 0.95))}" fill-opacity="${f(between(r, 0.2, 0.75))}"/>`;
  }
  const bokeh = [
    [96, 300, 2.6],
    [206, 186, 2],
    [120, 168, 1.6],
  ]
    .map(([x, y, rr]) => `<circle cx="${x}" cy="${y}" r="${rr}" fill-opacity=".35"/>`)
    .join('');
  const efeitos = `<g fill="#ffcaa4">${motes}</g><g fill="#ffb08a" filter="url(#${P}-b1)">${bokeh}</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

function bodyPath(): string {
  return smooth(
    [
      [133, 227],
      [150, 222],
      [167, 227],
      [170, 241],
      [165, 259],
      [157, 272],
      [150, 277],
      [143, 272],
      [135, 259],
      [130, 241],
    ],
    true,
  );
}

function headPath(): string {
  return smooth(
    [
      [137, 211],
      [139.5, 199],
      [150, 194],
      [160.5, 199],
      [163, 211],
      [158.5, 222],
      [150, 226.5],
      [141.5, 222],
    ],
    true,
  );
}

/** A orelha: larga, de ponta redonda, abrindo para o lado (para cima e estreita viraria coelho). */
function earPath(side: number): string {
  const x = (n: number): string => f(150 + side * n);
  return `M${x(10.5)} 206Q${x(24)} 202 ${x(30)} 180Q${x(19)} 183 ${x(3)} 196.5Z`;
}

function innerEar(side: number): string {
  const x = (n: number): string => f(150 + side * n);
  return `M${x(10)} 202.5Q${x(21.5)} 199 ${x(26.5)} 184.5Q${x(18)} 187 ${x(5.5)} 197.5Z`;
}

function legsPath(): string {
  return 'M141 266Q140 273 139 280L142.5 280Q143 273 145 267ZM159 266Q160 273 161 280L157.5 280Q157 273 155 267Z';
}

export const morcego: CardSpec = {
  deck: 'bestiario',
  file: '02-morcego',
  key: '02',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Um morcego-vampiro mergulha para quem olha, de asas abertas, contra a lua de sangue, na boca de uma caverna.',
  draw,
};
