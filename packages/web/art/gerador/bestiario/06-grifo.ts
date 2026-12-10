/**
 * Bestiário 6, o Grifo (faixa 3: ser ancestral). De perfil, sentado na beira de um penhasco na tempestade, de asas erguidas acima das
 * costas; cabeça, pescoço e patas da frente de águia, corpo, coxa e cauda de leão. Um relâmpago à direita faz a luz de recorte; as pontas
 * das penas de voo e os sinais gravados na rocha brilham em ouro (o poder antigo). Os cantos: céu de tempestade em cima, rocha em sombra
 * embaixo à direita.
 */
import { between, blurs, bolt, f, group, leaf, motes, poly, rimMask, rng, rockFilter, roughFilter, smooth, type CardSpec, type Pt } from '../lib.ts';

const P = 'b06';
const GROUND = 322;

// ---- o corpo de leão, de perfil para a esquerda, sentado
const TORSO: Pt[] = [
  [120, 212],
  [146, 208],
  [176, 222],
  [202, 242],
  [216, 266],
  [219, 292],
  [212, 314],
  [196, 322],
  [176, 320],
  [160, 306],
  [140, 304],
  [124, 296],
  [113, 272],
  [111, 242],
];
/** A coxa de trás: o músculo grande e a perna dobrada até a pata, pousada na frente. */
const THIGH: Pt[] = [
  [186, 250],
  [208, 260],
  [218, 284],
  [214, 308],
  [200, 320],
  [178, 324],
  [160, 324],
  [154, 318],
  [164, 314],
  [178, 310],
  [176, 290],
  [178, 266],
];
const NECK: Pt[] = [
  [104, 192],
  [120, 184],
  [132, 194],
  [134, 214],
  [128, 236],
  [114, 244],
  [108, 226],
];
const HEAD: Pt[] = [
  [96, 180],
  [100, 166],
  [112, 160],
  [124, 164],
  [130, 176],
  [126, 190],
  [114, 196],
  [101, 193],
];

// ---- a asa: o bordo de ataque (o osso), do ombro à ponta da mão; as penas saem dele para trás e para cima
const BONE: Pt[] = [
  [162, 212],
  [146, 194],
  [139, 172],
  [138, 146],
  [143, 122],
  [152, 100],
  [164, 82],
];
/** A direção das penas (graus) em cada vértice do osso: para trás no ombro, para cima na ponta. */
const FEATHER_ANGLE = [12, 2, -12, -30, -46, -58, -68];

/** O ângulo da pena em `t` (0 a 1 ao longo do osso), em radianos. */
function featherAngle(t: number): number {
  const x = Math.max(0, Math.min(1, t)) * (FEATHER_ANGLE.length - 1);
  const i = Math.min(FEATHER_ANGLE.length - 2, Math.floor(x));
  const k = x - i;
  return ((FEATHER_ANGLE[i]! + (FEATHER_ANGLE[i + 1]! - FEATHER_ANGLE[i]!) * k) * Math.PI) / 180;
}

/** Um ponto e a direção ao longo do osso (`t` de 0, o ombro, a 1, a ponta). */
function along(bone: readonly Pt[], t: number): { p: Pt; i: number } {
  const seg = Math.min(bone.length - 2, Math.floor(t * (bone.length - 1)));
  const k = t * (bone.length - 1) - seg;
  const a = bone[seg]!;
  const b = bone[seg + 1]!;
  return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], i: seg };
}

interface Feathers {
  flight: string;
  tips: string;
  coverts: string;
  marginals: string;
  rachis: string;
  outline: Pt[];
}

/**
 * As penas da asa, pregadas ao longo do osso. A direção gira do ombro (para trás, rumo à cauda) à ponta (para cima); o comprimento
 * cresce até as primárias e encurta de novo na ponta, que fica redonda, com os "dedos" do fim da asa de águia.
 */
function wing(bone: readonly Pt[], seed: number, scale = 1): Feathers {
  const r = rng(seed);
  const n = 24;
  let flight = '';
  let tips = '';
  let rachis = '';
  const outline: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const { p } = along(bone, t * 0.96);
    const ang = featherAngle(t * 0.96) + between(r, -0.03, 0.03);
    const lenCurve = t < 0.5 ? 52 + t * 18 : 64 + (t - 0.5) * 22 - Math.max(0, t - 0.8) * 150 + (t > 0.62 && i % 2 ? -6 : 0);
    const len = lenCurve * scale;
    const tip: Pt = [p[0] + Math.cos(ang) * len, p[1] + Math.sin(ang) * len];
    const base: Pt = [p[0] + Math.cos(ang) * 4, p[1] + Math.sin(ang) * 4];
    const primary = t > 0.55;
    const w = primary ? 4.4 : 5.6;
    flight += `<path d="${leaf(base, tip, w, primary ? 0.4 : 0.1)}"/>`;
    rachis += `M${f(base[0])} ${f(base[1])}L${f(base[0] + (tip[0] - base[0]) * 0.93)} ${f(base[1] + (tip[1] - base[1]) * 0.93)}`;
    if (primary) {
      const m: Pt = [base[0] + (tip[0] - base[0]) * 0.7, base[1] + (tip[1] - base[1]) * 0.7];
      tips += `<path d="${leaf(m, tip, w * 0.8, 0.4)}"/>`;
    }
    outline.push(tip);
  }
  // As coberteiras: duas fileiras mais curtas por cima das de voo, e as marginais, em escama, junto ao osso.
  let coverts = '';
  for (const [k, lenK, wK] of [
    [0.48, 0.5, 4.6],
    [0.26, 0.3, 3.4],
  ] as const) {
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      const { p } = along(bone, t * 0.82);
      const ang = featherAngle(t * 0.82);
      const len = (50 + t * 18) * lenK * scale + between(r, -1.5, 1.5);
      const base: Pt = [p[0] + Math.cos(ang) * 2, p[1] + Math.sin(ang) * 2];
      const tip: Pt = [base[0] + Math.cos(ang + 0.08) * len, base[1] + Math.sin(ang + 0.08) * len];
      coverts += `<path d="${leaf(base, tip, wK, 0.15)}" data-k="${k}"/>`;
    }
  }
  let marginals = '';
  for (let i = 0; i < 30; i++) {
    const t = i / 29;
    const { p } = along(bone, t * 0.7);
    for (const off of [2.5, 6.5]) {
      const ang = featherAngle(t * 0.7);
      const x = p[0] + Math.cos(ang) * off;
      const y = p[1] + Math.sin(ang) * off;
      marginals += `M${f(x - 2.4)} ${f(y - 1)}Q${f(x + Math.cos(ang) * 4)} ${f(y + Math.sin(ang) * 4)} ${f(x + 2.4)} ${f(y + 1)}`;
    }
  }
  return { flight: flight.replace(/ data-k="[^"]*"/g, ''), tips, coverts: coverts.replace(/ data-k="[^"]*"/g, ''), marginals, rachis, outline };
}

function neckScales(seed: number): { light: string; warm: string } {
  const r = rng(seed);
  let light = '';
  let warm = '';
  for (let y = 162; y < 250; y += 3.6) {
    const row = Math.round((y - 162) / 3.6);
    for (let x = 92 + (row % 2) * 2.2; x < 140; x += 4.4) {
      const jx = x + between(r, -0.5, 0.5);
      const d = `M${f(jx - 2.2)} ${f(y)}Q${f(jx)} ${f(y + 3.6)} ${f(jx + 2.2)} ${f(y)}`;
      if (y < 226) light += d;
      else warm += d;
    }
  }
  return { light, warm };
}

function furStrokes(seed: number, x0: number, x1: number, y0: number, y1: number, n: number, angle: number): string {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = between(r, x0, x1);
    const y = between(r, y0, y1);
    const len = between(r, 2.5, 5);
    const ang = angle + between(r, -0.22, 0.22);
    out += `M${f(x)} ${f(y)}l${f(Math.cos(ang) * len)} ${f(Math.sin(ang) * len)}`;
  }
  return out;
}

function cliff(): { fill: string; edge: string } {
  const top: Pt[] = [
    [-10, 344],
    [30, 336],
    [70, 326],
    [100, GROUND],
    [140, GROUND - 1],
    [180, GROUND],
    [214, 326],
    [238, 334],
    [262, 352],
    [284, 374],
    [310, 392],
  ];
  const edge = smooth(top);
  return { fill: edge + 'L310 430L-10 430Z', edge };
}

function ridge(y0: number, amp: number, seed: number): string {
  const r = rng(seed);
  const pts: Pt[] = [];
  for (let x = -10; x <= 310; x += 12) pts.push([x, y0 - Math.abs(Math.sin(x * 0.03 + seed)) * amp - between(r, 0, amp * 0.3)]);
  return poly(pts, false) + 'L310 430L-10 430Z';
}

/** Sinais gravados na rocha: espirais, marcas de garra e um círculo cortado. Nada que lembre letra. */
function sigils(): string {
  const spiral = (cx: number, cy: number, rr: number): string => {
    let d = '';
    for (let i = 0; i <= 28; i++) {
      const a = i * 0.42;
      const k = (rr * i) / 28;
      d += `${i ? 'L' : 'M'}${f(cx + Math.cos(a) * k)} ${f(cy + Math.sin(a) * k * 0.8)}`;
    }
    return d;
  };
  const claws = (x: number, y: number): string =>
    [-4, 0, 4].map((o) => `M${f(x + o - 2)} ${f(y - 6)}Q${f(x + o)} ${f(y)} ${f(x + o + 2.5)} ${f(y + 6)}`).join('');
  return (
    spiral(58, 368, 9) +
    claws(84, 370) +
    `M100 362a8 6 0 1 0 0.1 0M94 368h12M100 362v12` +
    claws(124, 368) +
    spiral(146, 372, 8)
  );
}

function draw() {
  const r = rng(606);
  const torso = smooth(TORSO, true);
  const thigh = smooth(THIGH, true);
  const neck = smooth(NECK, true);
  const head = smooth(HEAD, true);
  const near = wing(BONE, 61);
  const farBone = BONE.map(([x, y]) => [x - 11, y - 5] as Pt);
  const far = wing(farBone, 63, 0.95);
  const wingShape = smooth([BONE[0]!, ...near.outline, ...BONE.slice().reverse()], true);
  const cl = cliff();
  const lightning = bolt([266, 108], [236, 300], 66, 14, 10);
  const lightning2 = bolt([40, 140], [70, 250], 67, 9, 6);
  const beakUpper = 'M101 171Q88 170 82 180Q79 188 84 194Q86 186 92 183Q98 181 104 183Z';
  const beakLower = 'M103 186Q95 188 90 192Q93 194 98 193Q102 192 105 190Z';
  // As pernas de águia da frente: a "calça" de pena em cima, o tarso escamado, quatro dedos agarrando a beira.
  const legs =
    'M114 280Q110 294 112 304L110 314Q104 316 98 320Q103 321 107 321Q106 326 103 330Q109 327 111 322Q113 327 112 332Q117 327 117 321Q121 325 124 330Q124 322 120 317L122 306Q126 294 128 284Z' +
    'M132 288Q130 298 132 306L131 315Q127 317 123 321Q127 321 131 321Q131 326 129 331Q134 327 135 321Q138 325 140 330Q141 322 137 317L139 307Q141 298 144 292Z';
  const trousers = 'M106 250Q103 274 107 288Q108 296 110 300L113 296L116 304L119 297L122 303L125 295L129 298Q131 290 130 280Q134 262 134 246ZM122 254Q120 280 127 296L130 306L133 301L136 309L139 302L142 307L144 298L148 300Q148 290 149 280Q152 264 150 254Z';
  const paw = 'M160 316Q150 316 148 320Q148 325 156 325L176 325Q180 320 176 314Z';
  const tail = 'M214 300Q240 304 244 322Q246 338 228 344Q210 348 196 340Q216 338 226 328Q232 314 210 308Z';
  const tailTuft = 'M198 336Q188 332 182 338Q186 342 184 348Q192 346 194 350Q198 344 206 344Q204 338 198 336Z';
  const silhouette = torso + thigh + neck + head + wingShape + beakUpper + legs + tail + paw;

  const defs = `
${blurs(P)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06090c"/><stop offset=".35" stop-color="#121c24"/><stop offset=".62" stop-color="#22323c"/><stop offset=".8" stop-color="#2a3a44"/><stop offset="1" stop-color="#0e1418"/></linearGradient>
<radialGradient id="${P}-clarao" gradientUnits="userSpaceOnUse" cx="252" cy="200" r="150"><stop offset="0" stop-color="#b8c8ff" stop-opacity=".5"/><stop offset=".4" stop-color="#6070a8" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<filter id="${P}-nuvens" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".011 .024" numOctaves="5" seed="21"/><feColorMatrix type="matrix" values="0 0 0 0 .2  0 0 0 0 .26  0 0 0 0 .32  0 0 0 2.6 -1.2"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-nuvens-luz" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".014 .03" numOctaves="5" seed="22"/><feColorMatrix type="matrix" values="0 0 0 0 .75  0 0 0 0 .8  0 0 0 0 1  0 0 0 3 -1.7"/><feComposite in2="SourceGraphic" operator="in"/></filter>
${rockFilter(`${P}-rocha`, 0, '#6a7480', 0.3, 31, '.025 .05')}
${roughFilter(`${P}-aspero`, 0.9, 2.2, 5)}
${roughFilter(`${P}-pena`, 0.7, 1.2, 8)}
<linearGradient id="${P}-voo" gradientUnits="userSpaceOnUse" x1="150" y1="230" x2="190" y2="20"><stop offset="0" stop-color="#3a2410"/><stop offset=".4" stop-color="#7a4e22"/><stop offset=".75" stop-color="#a87840"/><stop offset="1" stop-color="#d8b070"/></linearGradient>
<linearGradient id="${P}-cobert" gradientUnits="userSpaceOnUse" x1="150" y1="220" x2="180" y2="60"><stop offset="0" stop-color="#5a3a1a"/><stop offset=".6" stop-color="#9a6a34"/><stop offset="1" stop-color="#c89a5a"/></linearGradient>
<linearGradient id="${P}-asa-tras" gradientUnits="userSpaceOnUse" x1="0" y1="220" x2="0" y2="30"><stop offset="0" stop-color="#120a04"/><stop offset="1" stop-color="#4a3018"/></linearGradient>
<radialGradient id="${P}-leao" gradientUnits="userSpaceOnUse" cx="196" cy="240" r="100"><stop offset="0" stop-color="#b08244"/><stop offset=".5" stop-color="#6e4a24"/><stop offset="1" stop-color="#24160a"/></radialGradient>
<radialGradient id="${P}-coxa" gradientUnits="userSpaceOnUse" cx="210" cy="268" r="60"><stop offset="0" stop-color="#b8884a"/><stop offset=".55" stop-color="#6a4622"/><stop offset="1" stop-color="#20140a"/></radialGradient>
<linearGradient id="${P}-cabeca" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4ecd8"/><stop offset=".6" stop-color="#cfc2a4"/><stop offset="1" stop-color="#7a6a52"/></linearGradient>
<linearGradient id="${P}-pescoco" gradientUnits="userSpaceOnUse" x1="0" y1="186" x2="0" y2="246"><stop offset="0" stop-color="#e8dec4"/><stop offset=".65" stop-color="#c2b08a"/><stop offset="1" stop-color="#8a6438"/></linearGradient>
<linearGradient id="${P}-bico" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset=".6" stop-color="#d0902e"/><stop offset="1" stop-color="#6a4010"/></linearGradient>
<linearGradient id="${P}-perna" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6420"/><stop offset=".5" stop-color="#d8a844"/><stop offset="1" stop-color="#a07a28"/></linearGradient>
<linearGradient id="${P}-calca" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="0" y2="306"><stop offset="0" stop-color="#9a6e3a" stop-opacity="0"/><stop offset=".3" stop-color="#9a6e3a" stop-opacity="0"/><stop offset=".55" stop-color="#8e6434" stop-opacity=".95"/><stop offset="1" stop-color="#6a4826"/></linearGradient>
<linearGradient id="${P}-ouro" gradientUnits="userSpaceOnUse" x1="0" y1="110" x2="0" y2="10"><stop offset="0" stop-color="#ffb84a" stop-opacity="0"/><stop offset=".4" stop-color="#ffc860"/><stop offset="1" stop-color="#fff2c0"/></linearGradient>
<radialGradient id="${P}-olho" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff6c8"/><stop offset=".35" stop-color="#ffc840"/><stop offset="1" stop-color="#b86a0a"/></radialGradient>
${rimMask(`${P}-recorte`, silhouette, -2.4, 1.2)}
${rimMask(`${P}-recorte-fino`, silhouette, -0.9, 0.5)}
<clipPath id="${P}-asa-n"><path d="${wingShape}"/></clipPath>
<clipPath id="${P}-pescoco-c"><path d="${neck}"/><path d="${head}"/></clipPath>
<clipPath id="${P}-tronco"><path d="${torso}"/></clipPath>
<clipPath id="${P}-coxa-c"><path d="${thigh}"/></clipPath>
<clipPath id="${P}-penhasco"><path d="${cl.fill}"/></clipPath>`;

  // ---- fundo
  const rain = Array.from({ length: 90 }, () => {
    const x = between(r, -20, 320);
    const y = between(r, -10, 420);
    const len = between(r, 8, 18);
    return `M${f(x)} ${f(y)}l${f(-len * 0.28)} ${f(len)}`;
  }).join('');
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="330" fill="#fff" filter="url(#${P}-nuvens)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-clarao)"/>` +
    `<rect x="150" y="60" width="150" height="260" fill="#fff" filter="url(#${P}-nuvens-luz)" opacity=".55"/>` +
    `<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${lightning2.trunk}${lightning2.branches}" stroke="#8aa0e0" stroke-opacity=".3" stroke-width="3" filter="url(#${P}-b3)"/>` +
    `<path d="${lightning2.trunk}" stroke="#d8e2ff" stroke-opacity=".35" stroke-width=".5"/>` +
    `<path d="${lightning.trunk}${lightning.branches}" stroke="#9ab0ff" stroke-opacity=".55" stroke-width="7" filter="url(#${P}-b6)"/>` +
    `<path d="${lightning.trunk}${lightning.branches}" stroke="#d8e4ff" stroke-opacity=".9" stroke-width="1.6" filter="url(#${P}-b1)"/>` +
    `<path d="${lightning.trunk}" stroke="#fff" stroke-width=".9"/>` +
    `<path d="${lightning.branches}" stroke="#f0f4ff" stroke-width=".45"/>` +
    `</g>`;
  const fundoMeio =
    `<path d="${ridge(300, 34, 3)}" fill="#141c24"/>` +
    `<path d="${ridge(318, 22, 7)}" fill="#0e141a"/>` +
    `<path d="${ridge(300, 34, 3)}" fill="none" stroke="#a8b8e8" stroke-opacity=".25" stroke-width="1" filter="url(#${P}-b05)" transform="translate(.8 0)"/>` +
    `<rect x="0" y="290" width="300" height="50" fill="#3a4a5a" fill-opacity=".3" filter="url(#${P}-b6)"/>` +
    `<path d="${rain}" stroke="#a8b8d8" stroke-opacity=".12" stroke-width=".4"/>`;
  const marks = sigils();
  const penhasco =
    `<path d="${cl.fill}" fill="#151a1e" filter="url(#${P}-rocha)"/>` +
    `<g clip-path="url(#${P}-penhasco)">` +
    `<path d="${cl.edge}" fill="none" stroke="#c8d4ff" stroke-opacity=".35" stroke-width="5" filter="url(#${P}-b3)"/>` +
    `<path d="M150 330Q190 360 200 430M60 340Q80 380 70 430M240 350Q236 390 250 430" fill="none" stroke="#06080a" stroke-opacity=".7" stroke-width="2" filter="url(#${P}-b1)"/>` +
    `<rect x="170" y="320" width="140" height="110" fill="#05070a" fill-opacity=".6" filter="url(#${P}-b6)"/>` +
    `<ellipse cx="160" cy="326" rx="70" ry="6" fill="#000" fill-opacity=".55" filter="url(#${P}-b3)"/>` +
    `</g>` +
    `<path d="${marks}" fill="none" stroke="#ffb84a" stroke-opacity=".5" stroke-width="3" filter="url(#${P}-b2)"/>` +
    `<path d="${marks}" fill="none" stroke="#ffe6a8" stroke-width=".8" stroke-linecap="round"/>` +
    `<path d="${cl.edge}" fill="none" stroke="#e8eeff" stroke-opacity=".55" stroke-width=".6"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio + penhasco);

  // ---- a criatura
  const scales = neckScales(71);
  const sombra = `<g fill="#000" fill-opacity=".45" filter="url(#${P}-b3)" transform="translate(-5 3)"><path d="${torso}${thigh}${tail}"/></g>`;
  const asaTras =
    `<g fill="url(#${P}-asa-tras)" stroke="#060302" stroke-width=".45">${far.flight}${far.coverts}</g>` +
    `<g fill="#ffcf6a" fill-opacity=".35">${far.tips}</g>`;
  const asaFrente =
    `<g fill="url(#${P}-voo)" stroke="#120a04" stroke-width=".5">${near.flight}</g>` +
    `<g fill="url(#${P}-ouro)">${near.tips}</g>` +
    `<path d="${near.rachis}" fill="none" stroke="#f0d8a8" stroke-opacity=".4" stroke-width=".35"/>` +
    `<g fill="url(#${P}-cobert)" stroke="#1e1206" stroke-width=".45" filter="url(#${P}-pena)">${near.coverts}</g>` +
    `<path d="${near.marginals}" fill="none" stroke="#2a1808" stroke-opacity=".7" stroke-width=".45"/>`;
  const corpo =
    `<path d="${tail}" fill="#3a2612" filter="url(#${P}-aspero)"/>` +
    `<path d="${tailTuft}" fill="#1e1208" filter="url(#${P}-aspero)"/>` +
    `<path d="${torso}" fill="url(#${P}-leao)" filter="url(#${P}-aspero)"/>` +
    `<g clip-path="url(#${P}-tronco)">` +
    `<ellipse cx="150" cy="310" rx="44" ry="14" fill="#120a04" fill-opacity=".6" filter="url(#${P}-b6)"/>` +
    `<path d="${furStrokes(75, 112, 200, 214, 304, 200, Math.PI * 0.62)}" fill="none" stroke="#c89a5a" stroke-opacity=".26" stroke-width=".45"/>` +
    `</g>` +
    `<path d="${thigh}" fill="url(#${P}-coxa)" filter="url(#${P}-aspero)"/>` +
    `<g clip-path="url(#${P}-coxa-c)">` +
    `<path d="M186 256Q174 286 184 316" fill="none" stroke="#1a0e06" stroke-opacity=".55" stroke-width="5" filter="url(#${P}-b3)"/>` +
    `<path d="${furStrokes(76, 176, 216, 254, 318, 120, Math.PI * 0.55)}" fill="none" stroke="#d8aa6a" stroke-opacity=".28" stroke-width=".45"/>` +
    `</g>` +
    `<path d="${paw}" fill="#5a3a1a"/>` +
    `<path d="${trousers}" fill="url(#${P}-calca)" filter="url(#${P}-aspero)"/>` +
    `<path d="${legs}" fill="url(#${P}-perna)" stroke="#3a2408" stroke-width=".5"/>` +
    `<path d="${neck}" fill="url(#${P}-pescoco)" filter="url(#${P}-aspero)"/>` +
    `<path d="${head}" fill="url(#${P}-cabeca)"/>` +
    `<g clip-path="url(#${P}-pescoco-c)" fill="none" stroke-width=".45">` +
    `<path d="${scales.light}" stroke="#8a7a5c" stroke-opacity=".18"/>` +
    `<path d="${scales.warm}" stroke="#5a3a1a" stroke-opacity=".3"/>` +
    `<ellipse cx="128" cy="210" rx="8" ry="22" fill="#4a3a2a" fill-opacity=".3" filter="url(#${P}-b3)"/>` +
    `</g>` +
    `<path d="M118 166Q122 152 130 146Q126 156 126 166Z M124 170Q131 160 138 156Q132 166 130 174Z" fill="#d8ccb0" stroke="#5a4a34" stroke-width=".4"/>` +
    `<path d="${beakUpper}" fill="url(#${P}-bico)" stroke="#3a2006" stroke-width=".5"/>` +
    `<path d="${beakLower}" fill="#b07a24" stroke="#3a2006" stroke-width=".4"/>`;
  const tarsus = Array.from({ length: 8 }, (_, i) => {
    const y = 298 + i * 2.6;
    return `M${f(112 - i * 0.2)} ${f(y)}q4 1.6 8 0M${f(132 - i * 0.1)} ${f(y + 3)}q3.6 1.6 7 0`;
  }).join('');
  const toes = [
    [98, 320, -1],
    [103, 330, -0.4],
    [112, 332, 0],
    [124, 330, 0.5],
    [123, 321, -1],
    [129, 331, -0.4],
    [135, 321, 0.2],
    [140, 330, 0.5],
  ]
    .map(([x, y, s]) => `M${x} ${y}q${f(s! * 2 - 1)} 3 ${f(s! * 2)} 5.5q.4 -2.6 1.6 -4.4z`)
    .join('');
  const pawToes = 'M150 319q-2 3 0 6M155 318q-1.4 3.4 .4 7M160 318q-1 3.4 .6 7';
  const detalhe =
    `<path d="${tarsus}" fill="none" stroke="#6a4a14" stroke-width=".45"/>` +
    `<path d="${toes}" fill="#14100c"/>` +
    `<path d="${pawToes}" fill="none" stroke="#2a1808" stroke-width=".6"/>` +
    `<circle cx="108" cy="176" r="4.4" fill="#ffb02a" fill-opacity=".45" filter="url(#${P}-b1)"/>` +
    `<circle cx="108" cy="176" r="2.6" fill="url(#${P}-olho)"/><circle cx="108.3" cy="176.2" r="1.1" fill="#120802"/><circle cx="107.4" cy="175.2" r=".5" fill="#fff"/>` +
    `<path d="M101 171.5Q109 166.5 117 172Q110 170.6 103 173.4Z" fill="#7a6a4c"/>` +
    `<path d="M88 182Q92 186 94 190" fill="none" stroke="#7a4a10" stroke-width=".5"/>`;
  const luz =
    `<path d="${silhouette}" fill="#cfdcff" mask="url(#${P}-recorte)" filter="url(#${P}-b1)" fill-opacity=".45"/>` +
    `<path d="${silhouette}" fill="#ffffff" mask="url(#${P}-recorte-fino)" fill-opacity=".38"/>` +
    `<g fill="#ffcc5a" fill-opacity=".45" filter="url(#${P}-b3)">${near.tips}</g>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) +
    group(`${P}-criatura-corpo`, asaTras + corpo + asaFrente) +
    group(`${P}-criatura-detalhe`, detalhe) +
    group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: esporões de rocha desfocados nos cantos de baixo
  const primeiroPlano =
    `<g fill="#030405" filter="url(#${P}-b3)">` +
    `<path d="M310 430V346C290 352 270 372 258 392C246 400 232 414 226 430Z"/>` +
    `<path d="M-10 430V404C10 398 26 404 40 414C46 420 50 426 52 430Z"/>` +
    `</g>`;

  // ---- efeitos: faíscas de ouro das primárias e a chuva da frente
  const sparks = motes(81, 46, 176, 60, 46, 50, 0.3, 1.1);
  const frontRain = Array.from({ length: 26 }, () => {
    const x = between(r, -20, 320);
    const y = between(r, 120, 400);
    const len = between(r, 18, 30);
    return `M${f(x)} ${f(y)}l${f(-len * 0.28)} ${f(len)}`;
  }).join('');
  const efeitos =
    `<g fill="#ffd27a">${sparks}</g>` +
    `<path d="${frontRain}" stroke="#d8e2ff" stroke-opacity=".16" stroke-width=".6" filter="url(#${P}-b05)"/>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const grifo: CardSpec = {
  deck: 'bestiario',
  file: '06-grifo',
  key: '06',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'Um grifo de perfil, sentado na beira de um penhasco na tempestade, de asas erguidas, recortado por um relâmpago; sinais antigos acesos na rocha.',
  draw,
};
