/// <reference types="node" />
/**
 * O esqueleto comum das cartas desenhadas por código (spec 2026-12-09-arte-cartas-direcao, §2): as seis camadas com nomes fixos, a moldura
 * de metal por deck e faixa, a camada-guia do valor e do naipe (escondida) e as ferramentas de desenho (aleatório com semente, números
 * curtos). Cada carta mora num módulo próprio (`<deck>/<arquivo>.ts`) que devolve as quatro camadas pintadas; `gerar.ts` monta e grava.
 *
 * Coordenadas: `viewBox` 300 × 420 (5:7), como a arte de antes. As zonas calmas (§2.2), em unidades do `viewBox`:
 * valor x 0–135 (no 10, 0–195) e y 0–126; naipe da mão x 204–300 e y 0–118; naipe do campo x 174–300 e y 294–420.
 */
import { ART_META } from '../../src/looks/catalog.ts';
import type { ArtKey, PackId } from '../../src/model/looks.ts';

export const W = 300;
export const H = 420;

export type Tier = 1 | 2 | 3 | 4 | 5;
export type Deck = 'bestiario' | 'celestial' | 'egipcio' | 'humano' | 'real' | 'egito' | 'bestial' | 'celeste';

/** Um número curto para o SVG (uma casa decimal, sem zero sobrando). */
export const f = (n: number): string => (Math.round(n * 10) / 10).toString();

/** Aleatório com semente (mulberry32): a mesma carta sai igual a cada geração. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Um valor entre `a` e `b`. */
export const between = (r: () => number, a: number, b: number): number => a + (b - a) * r();

/** Pontos `[x, y]` num caminho `M … L … Z`. */
export function poly(points: readonly (readonly [number, number])[], close = true): string {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + (close ? 'Z' : '');
}

/** Um caminho suave por pontos (Catmull-Rom → Bézier cúbica). */
export function smooth(points: readonly (readonly [number, number])[], close = false, tension = 1): string {
  const n = points.length;
  const at = (i: number): readonly [number, number] => (close ? points[(i + n) % n]! : points[Math.max(0, Math.min(n - 1, i))]!);
  let d = `M${f(points[0]![0])} ${f(points[0]![1])}`;
  const last = close ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const k = tension / 6;
    d += `C${f(p1[0] + (p2[0] - p0[0]) * k)} ${f(p1[1] + (p2[1] - p0[1]) * k)} ${f(p2[0] - (p3[0] - p1[0]) * k)} ${f(p2[1] - (p3[1] - p1[1]) * k)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (close ? 'Z' : '');
}

/** Uma camada do Inkscape (abre como camada no Inkscape, no Figma, no Illustrator e no Affinity). */
export function layer(id: string, body: string, extra = ''): string {
  return `<g id="${id}" inkscape:groupmode="layer" inkscape:label="${id}"${extra}>\n${body}\n</g>`;
}

/** Um subgrupo nomeado dentro de uma camada. */
export const group = (id: string, body: string, extra = ''): string => `<g id="${id}"${extra}>${body}</g>`;

// ---------------------------------------------------------------------------------------------------------------------------------
// Ferramentas de pintura comuns

export type Pt = readonly [number, number];

/** Os desfoques da carta: `${p}-b05`, `-b1`, `-b2`, `-b3`, `-b6`, `-b12` (região grande, para o brilho não ser cortado). */
export function blurs(p: string): string {
  return ([
    ['b05', 0.5],
    ['b1', 1.1],
    ['b2', 2],
    ['b3', 3],
    ['b6', 6],
    ['b12', 12],
  ] as const)
    .map(([id, s]) => `<filter id="${p}-${id}" filterUnits="userSpaceOnUse" x="-60" y="-60" width="420" height="540"><feGaussianBlur stdDeviation="${s}"/></filter>`)
    .join('\n');
}

/**
 * Textura de pedra com relevo: ruído iluminado por uma luz distante (`azimuth` em graus, 0 = vem da direita) somado à cor do próprio
 * caminho. `amount` é quanto da luz entra.
 */
export function rockFilter(id: string, azimuth: number, light: string, amount: number, seed: number, freq = '.03 .06'): string {
  return `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="5" seed="${seed}"/><feDiffuseLighting surfaceScale="5" diffuseConstant="1" lighting-color="${light}" result="l"><feDistantLight azimuth="${azimuth}" elevation="28"/></feDiffuseLighting><feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="0" k2="${amount}" k3="1" k4="0" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in"/></filter>`;
}

/** Bordas ásperas (pelo, pena, pedra): desloca o contorno com turbulência. */
export function roughFilter(id: string, freq: number, scale: number, seed: number): string {
  return `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="turbulence" baseFrequency="${freq}" numOctaves="2" seed="${seed}" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
}

/**
 * A máscara da luz de recorte: o contorno menos ele mesmo deslocado para longe da luz. `dx, dy` é para onde a sombra vai (o oposto da
 * luz). Use com `<path d=… fill=luz mask=url(#id)>`.
 */
export function rimMask(id: string, d: string, dx: number, dy: number): string {
  return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="460"><path d="${d}" fill="#fff"/><path d="${d}" fill="#000" transform="translate(${f(dx)} ${f(dy)})"/></mask>`;
}

/** Uma pena (ou folha): base, ponta, largura máxima; `asym` puxa a lâmina para um lado (a pena de voo é assimétrica). */
export function leaf(base: Pt, tip: Pt, width: number, asym = 0): string {
  const dx = tip[0] - base[0];
  const dy = tip[1] - base[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const w1 = width * (1 + asym);
  const w2 = width * (1 - asym);
  const a = (t: number, w: number): string => `${f(base[0] + dx * t + nx * w)} ${f(base[1] + dy * t + ny * w)}`;
  return `M${f(base[0])} ${f(base[1])}C${a(0.2, w1)} ${a(0.75, w1 * 1.05)} ${f(tip[0])} ${f(tip[1])}C${a(0.75, -w2 * 1.05)} ${a(0.2, -w2)} ${f(base[0])} ${f(base[1])}Z`;
}

/** Um raio: caminho quebrado de `a` até `b`, com galhos. Devolve o tronco e os galhos. */
export function bolt(a: Pt, b: Pt, seed: number, segments = 12, spread = 9): { trunk: string; branches: string } {
  const r = rng(seed);
  const pts: Pt[] = [a];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    pts.push([a[0] + (b[0] - a[0]) * t + between(r, -spread, spread), a[1] + (b[1] - a[1]) * t + between(r, -spread * 0.3, spread * 0.3)]);
  }
  pts.push(b);
  let branches = '';
  for (let i = 2; i < segments - 2; i++) {
    if (r() > 0.45) continue;
    const s = pts[i]!;
    let x = s[0];
    let y = s[1];
    let d = `M${f(x)} ${f(y)}`;
    const dir = r() < 0.5 ? -1 : 1;
    const n = 3 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      x += dir * between(r, 3, 9);
      y += between(r, 4, 10);
      d += `L${f(x)} ${f(y)}`;
    }
    branches += d;
  }
  return { trunk: poly(pts, false), branches };
}

/** Partículas (pontos de luz) dentro de uma elipse, longe das zonas calmas do valor e do naipe. */
export function motes(seed: number, n: number, cx: number, cy: number, rx: number, ry: number, rmin: number, rmax: number): string {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = between(r, 0, Math.PI * 2);
    const k = Math.sqrt(r());
    const x = cx + Math.cos(a) * rx * k;
    const y = cy + Math.sin(a) * ry * k;
    if (inCalmZone(x, y)) continue;
    out += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, rmin, rmax))}" fill-opacity="${f(between(r, 0.25, 0.85))}"/>`;
  }
  return out;
}

/** O ponto cai numa das três zonas calmas (§2.2, com a faixa do 10)? */
export function inCalmZone(x: number, y: number): boolean {
  return (x < 195 && y < 126) || (x > 204 && y < 118) || (x > 174 && y > 294);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// A moldura

export interface MetalRamp {
  /** Do escuro ao claro: sombra, base, meio, luz. */
  stops: readonly [string, string, string, string];
  /** A gema da faixa 4 e 5. */
  gem: readonly [string, string];
}

const METAL: Record<Deck, Record<Tier, MetalRamp>> = {
  bestiario: {
    1: { stops: ['#1c1b1a', '#3d3b38', '#7d7972', '#a9a49a'], gem: ['#7a1d1a', '#e0603a'] },
    2: { stops: ['#1c1b1a', '#45413b', '#8a8378', '#c2b9a8'], gem: ['#7a1d1a', '#e0603a'] },
    3: { stops: ['#24160a', '#5a3a1c', '#b07c40', '#e8c088'], gem: ['#6a3a08', '#e08a2a'] },
    4: { stops: ['#2a1a08', '#6b4a1a', '#c4923e', '#f3d590'], gem: ['#7a3a06', '#ffb040'] },
    5: { stops: ['#2e1f06', '#7a5612', '#d9a93a', '#fff0b0'], gem: ['#6a1206', '#ff7a2a'] },
  },
  celestial: {
    1: { stops: ['#1a1d2e', '#5a6078', '#b8c0d8', '#eef2ff'], gem: ['#3a4a9a', '#bcd0ff'] },
    2: { stops: ['#1a1d2e', '#606a88', '#c4cce4', '#f6f8ff'], gem: ['#3a4a9a', '#bcd0ff'] },
    3: { stops: ['#22203a', '#7a7058', '#d8cc9a', '#fff6d8'], gem: ['#4a3a9a', '#d8c8ff'] },
    4: { stops: ['#28203a', '#8a7a4a', '#e6d08a', '#fffae6'], gem: ['#2a5aa0', '#aee6ff'] },
    5: { stops: ['#2e2410', '#9a7a2a', '#f0cc5a', '#fffbe0'], gem: ['#2a5aa0', '#e6f6ff'] },
  },
  egipcio: {
    3: { stops: ['#2a1c06', '#7a5a18', '#e2b04a', '#fff0b8'], gem: ['#0e6e66', '#4fe0d0'] },
    1: { stops: ['#2a1c06', '#7a5a18', '#e2b04a', '#fff0b8'], gem: ['#0e6e66', '#4fe0d0'] },
    2: { stops: ['#2a1c06', '#7a5a18', '#e2b04a', '#fff0b8'], gem: ['#0e6e66', '#4fe0d0'] },
    4: { stops: ['#2a1c06', '#7a5a18', '#e2b04a', '#fff0b8'], gem: ['#0e6e66', '#4fe0d0'] },
    5: { stops: ['#2a1c06', '#7a5a18', '#e2b04a', '#fff0b8'], gem: ['#0e6e66', '#4fe0d0'] },
  },
  // Humano: o ferro do soldado sobe para o bronze e o ouro do trono; a gema é rubi.
  humano: {
    1: { stops: ['#161616', '#3a3a3c', '#7c7c80', '#b4b4b8'], gem: ['#6a0e14', '#e0404a'] },
    2: { stops: ['#18181a', '#44464a', '#8e9096', '#cfd2d8'], gem: ['#6a0e14', '#e0404a'] },
    3: { stops: ['#22140a', '#5e3a1a', '#b6803e', '#ecc690'], gem: ['#6a0e14', '#e0404a'] },
    4: { stops: ['#2a1a06', '#6e4c16', '#caa040', '#f6dc96'], gem: ['#5a0a12', '#ff4a5a'] },
    5: { stops: ['#2e2006', '#7e5c12', '#e2b43c', '#fff4b8'], gem: ['#5a0a12', '#ff5a6a'] },
  },
  // Deck Egípcio: do cobre da oficina ao ouro branco do sol, com a gema em turquesa, lápis e, no 10, cornalina.
  egito: {
    1: { stops: ['#1a100a', '#4e3020', '#a06c48', '#dcae8a'], gem: ['#0e6e66', '#4fe0d0'] },
    2: { stops: ['#1e160a', '#5e4624', '#ae8e50', '#e6d09a'], gem: ['#0e6e66', '#4fe0d0'] },
    3: { stops: ['#2a1c06', '#7a5a18', '#e2b04a', '#fff0b8'], gem: ['#0e6e66', '#4fe0d0'] },
    4: { stops: ['#2a1c06', '#80601c', '#e8b850', '#fff4c4'], gem: ['#14288a', '#6aa0ff'] },
    5: { stops: ['#3a2408', '#94701e', '#f4c856', '#fffbe0'], gem: ['#8a1408', '#ff7a3a'] },
  },
  // Corte Real: o ouro da coroa nas cinco, com rubi.
  real: {
    1: { stops: ['#2a1806', '#7a5414', '#e0ac40', '#fff2b8'], gem: ['#5a0a12', '#ff4a5a'] },
    2: { stops: ['#2a1806', '#7a5414', '#e0ac40', '#fff2b8'], gem: ['#5a0a12', '#ff4a5a'] },
    3: { stops: ['#2a1806', '#7a5414', '#e0ac40', '#fff2b8'], gem: ['#5a0a12', '#ff4a5a'] },
    4: { stops: ['#2a1806', '#7a5414', '#e0ac40', '#fff2b8'], gem: ['#5a0a12', '#ff4a5a'] },
    5: { stops: ['#2a1806', '#7a5414', '#e0ac40', '#fff2b8'], gem: ['#5a0a12', '#ff4a5a'] },
  },
  // Raça Celestial: a prata da faixa 2 do Celestial nas cinco, com pedra-da-lua.
  celeste: {
    1: { stops: ['#1a1d2e', '#606a88', '#c4cce4', '#f6f8ff'], gem: ['#3a4a9a', '#d8e4ff'] },
    2: { stops: ['#1a1d2e', '#606a88', '#c4cce4', '#f6f8ff'], gem: ['#3a4a9a', '#d8e4ff'] },
    3: { stops: ['#1a1d2e', '#606a88', '#c4cce4', '#f6f8ff'], gem: ['#3a4a9a', '#d8e4ff'] },
    4: { stops: ['#1a1d2e', '#606a88', '#c4cce4', '#f6f8ff'], gem: ['#3a4a9a', '#d8e4ff'] },
    5: { stops: ['#1a1d2e', '#606a88', '#c4cce4', '#f6f8ff'], gem: ['#3a4a9a', '#d8e4ff'] },
  },
  // Raça Bestial: o bronze velho da faixa 3 do Bestiário nas cinco, com âmbar.
  bestial: {
    1: { stops: ['#24160a', '#5a3a1c', '#b07c40', '#e8c088'], gem: ['#6a3a08', '#ffa83a'] },
    2: { stops: ['#24160a', '#5a3a1c', '#b07c40', '#e8c088'], gem: ['#6a3a08', '#ffa83a'] },
    3: { stops: ['#24160a', '#5a3a1c', '#b07c40', '#e8c088'], gem: ['#6a3a08', '#ffa83a'] },
    4: { stops: ['#24160a', '#5a3a1c', '#b07c40', '#e8c088'], gem: ['#6a3a08', '#ffa83a'] },
    5: { stops: ['#24160a', '#5a3a1c', '#b07c40', '#e8c088'], gem: ['#6a3a08', '#ffa83a'] },
  },
};

/** Os `defs` da moldura: o degradê do metal (luz de cima à esquerda) e o da gema. */
function frameDefs(p: string, ramp: MetalRamp): string {
  const [s0, s1, s2, s3] = ramp.stops;
  return `<linearGradient id="${p}-metal" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="${s2}"/><stop offset=".18" stop-color="${s3}"/><stop offset=".34" stop-color="${s1}"/><stop offset=".55" stop-color="${s2}"/><stop offset=".72" stop-color="${s1}"/><stop offset=".86" stop-color="${s3}"/><stop offset="1" stop-color="${s0}"/>
</linearGradient>
<linearGradient id="${p}-metal-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s3}"/><stop offset=".5" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient>
<radialGradient id="${p}-gema" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".18" stop-color="${ramp.gem[1]}"/><stop offset="1" stop-color="${ramp.gem[0]}"/></radialGradient>`;
}

/** Um traço de metal com volume: a sombra deslocada, o metal e o fio de luz. */
function metalStroke(d: string, p: string, width: number, ramp: MetalRamp, fill = 'none'): string {
  const shadow = `<path d="${d}" fill="${fill === 'none' ? 'none' : '#000'}" stroke="#000" stroke-opacity=".75" stroke-width="${f(width + 1.2)}" transform="translate(.7 .9)" stroke-linejoin="round" stroke-linecap="round" fill-opacity=".6"/>`;
  const body = `<path d="${d}" fill="${fill === 'none' ? 'none' : `url(#${p}-metal)`}" stroke="url(#${p}-metal)" stroke-width="${f(width)}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const light = `<path d="${d}" fill="none" stroke="${ramp.stops[3]}" stroke-opacity=".55" stroke-width="${f(Math.max(0.3, width * 0.22))}" transform="translate(-.35 -.4)" stroke-linejoin="round" stroke-linecap="round"/>`;
  return shadow + body + light;
}

/** Um retângulo de cantos redondos como caminho. */
function roundRect(inset: number, r: number): string {
  const x0 = inset;
  const y0 = inset;
  const x1 = W - inset;
  const y1 = H - inset;
  return `M${f(x0 + r)} ${f(y0)}H${f(x1 - r)}Q${f(x1)} ${f(y0)} ${f(x1)} ${f(y0 + r)}V${f(y1 - r)}Q${f(x1)} ${f(y1)} ${f(x1 - r)} ${f(y1)}H${f(x0 + r)}Q${f(x0)} ${f(y1)} ${f(x0)} ${f(y1 - r)}V${f(y0 + r)}Q${f(x0)} ${f(y0)} ${f(x0 + r)} ${f(y0)}Z`;
}

/** Uma gema lapidada (losango com faceta) no centro `x, y`. */
function gem(x: number, y: number, r: number, p: string, ramp: MetalRamp): string {
  const d = poly([
    [x, y - r * 1.25],
    [x + r, y],
    [x, y + r * 1.25],
    [x - r, y],
  ]);
  const setting = poly([
    [x, y - r * 1.25 - 2.2],
    [x + r + 2, y],
    [x, y + r * 1.25 + 2.2],
    [x - r - 2, y],
  ]);
  return (
    metalStroke(setting, p, 1, ramp, 'fill') +
    `<path d="${d}" fill="url(#${p}-gema)"/><path d="${poly([
      [x, y - r * 1.25],
      [x + r * 0.45, y - r * 0.2],
      [x - r * 0.45, y - r * 0.2],
    ])}" fill="#fff" fill-opacity=".35"/>`
  );
}

/** Um rebite redondo. */
function rivet(x: number, y: number, r: number, p: string, ramp: MetalRamp): string {
  return `<circle cx="${f(x + 0.5)}" cy="${f(y + 0.6)}" r="${f(r)}" fill="#000" fill-opacity=".7"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${p}-metal)"/><circle cx="${f(x - r * 0.3)}" cy="${f(y - r * 0.35)}" r="${f(r * 0.35)}" fill="${ramp.stops[3]}" fill-opacity=".8"/>`;
}

/** Marcas de runa gravadas ao longo de um segmento vertical ou horizontal (traços curtos, escuro + luz). */
function runes(x0: number, y0: number, x1: number, y1: number, count: number, seed: number, ramp: MetalRamp, deck: Deck): string {
  const r = rng(seed);
  let out = '';
  const vertical = x0 === x1;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const shape = Math.floor(r() * 5);
    const s = 2.2;
    // Ornamentos gravados, nunca formas de letra (a carta não leva texto): losango, três riscos de garra, anel com ponto, gota, espiral.
    const celestial = [
      // Estrela de oito pontas, estrela de quatro, ponto com raios, crescente.
      star8(x, y, s, s * 0.42),
      star8(x, y, s * 0.9, s * 0.25, 4),
      `M${f(x + 0.7)} ${f(y)}a.7 .7 0 1 0 0 .01M${f(x)} ${f(y - s)}V${f(y - s * 0.5)}M${f(x)} ${f(y + s * 0.5)}V${f(y + s)}M${f(x - s)} ${f(y)}H${f(x - s * 0.5)}M${f(x + s * 0.5)} ${f(y)}H${f(x + s)}`,
      star8(x, y, s, s * 0.42),
      `M${f(x + s * 0.3)} ${f(y - s)}A${f(s)} ${f(s)} 0 1 0 ${f(x + s * 0.3)} ${f(y + s)}A${f(s * 0.75)} ${f(s * 0.85)} 0 1 1 ${f(x + s * 0.3)} ${f(y - s)}Z`,
    ];
    const egipcio = [
      // Lótus (três pétalas), leque de papiro, disco solar, ondas da água, broto.
      `M${f(x)} ${f(y + s)}Q${f(x - s * 0.9)} ${f(y)} ${f(x)} ${f(y - s)}Q${f(x + s * 0.9)} ${f(y)} ${f(x)} ${f(y + s)}M${f(x)} ${f(y + s)}Q${f(x - s * 1.4)} ${f(y + s * 0.4)} ${f(x - s)} ${f(y - s * 0.4)}M${f(x)} ${f(y + s)}Q${f(x + s * 1.4)} ${f(y + s * 0.4)} ${f(x + s)} ${f(y - s * 0.4)}`,
      `M${f(x)} ${f(y + s)}V${f(y - s * 0.2)}L${f(x - s)} ${f(y - s)}M${f(x)} ${f(y - s * 0.2)}L${f(x)} ${f(y - s)}M${f(x)} ${f(y - s * 0.2)}L${f(x + s)} ${f(y - s)}M${f(x - s)} ${f(y - s)}Q${f(x)} ${f(y - s * 1.5)} ${f(x + s)} ${f(y - s)}`,
      `M${f(x + s * 0.8)} ${f(y)}a${f(s * 0.8)} ${f(s * 0.8)} 0 1 0 0 .01M${f(x + 0.3)} ${f(y)}a.3 .3 0 1 0 0 .01`,
      `M${f(x - s)} ${f(y - s * 0.5)}q${f(s * 0.5)} ${f(-s * 0.5)} ${f(s)} 0t${f(s)} 0M${f(x - s)} ${f(y + s * 0.5)}q${f(s * 0.5)} ${f(-s * 0.5)} ${f(s)} 0t${f(s)} 0`,
      `M${f(x)} ${f(y + s)}V${f(y)}M${f(x)} ${f(y)}Q${f(x - s * 0.8)} ${f(y - s * 0.4)} ${f(x)} ${f(y - s)}Q${f(x + s * 0.8)} ${f(y - s * 0.4)} ${f(x)} ${f(y)}Z`,
    ];
    const bestiario = [
      `M${f(x)} ${f(y - s)}L${f(x + s * 0.7)} ${f(y)}L${f(x)} ${f(y + s)}L${f(x - s * 0.7)} ${f(y)}Z`,
      `M${f(x - s * 0.8)} ${f(y - s)}q.6 ${f(s)} 1.2 ${f(s * 2)}M${f(x)} ${f(y - s)}q.6 ${f(s)} 1.2 ${f(s * 2)}M${f(x + s * 0.8)} ${f(y - s)}q.6 ${f(s)} 1.2 ${f(s * 2)}`,
      `M${f(x + s * 0.8)} ${f(y)}a${f(s * 0.8)} ${f(s * 0.8)} 0 1 0 0 .01M${f(x + 0.3)} ${f(y)}a.3 .3 0 1 0 0 .01`,
      `M${f(x)} ${f(y - s)}Q${f(x + s * 0.9)} ${f(y + s * 0.3)} ${f(x)} ${f(y + s)}Q${f(x - s * 0.9)} ${f(y + s * 0.3)} ${f(x)} ${f(y - s)}Z`,
      `M${f(x)} ${f(y)}q${f(s * 0.5)} ${f(-s * 0.5)} ${f(s * 0.8)} 0q${f(s * 0.2)} ${f(s * 0.9)} ${f(-s * 0.8)} ${f(s * 0.9)}q${f(-s)} ${f(-s * 0.3)} ${f(-s * 0.6)} ${f(-s * 1.6)}`,
    ];
    const heraldica = [
      // Cruz pátea, flor-de-lis curta, estrela de quatro pontas, anel com ponto, losango (nada que lembre letra).
      `M${f(x - s * 0.3)} ${f(y - s)}H${f(x + s * 0.3)}L${f(x + s * 0.15)} ${f(y - s * 0.15)}L${f(x + s)} ${f(y - s * 0.3)}V${f(y + s * 0.3)}L${f(x + s * 0.15)} ${f(y + s * 0.15)}L${f(x + s * 0.3)} ${f(y + s)}H${f(x - s * 0.3)}L${f(x - s * 0.15)} ${f(y + s * 0.15)}L${f(x - s)} ${f(y + s * 0.3)}V${f(y - s * 0.3)}L${f(x - s * 0.15)} ${f(y - s * 0.15)}Z`,
      `M${f(x)} ${f(y + s)}V${f(y - s)}M${f(x)} ${f(y - s)}Q${f(x - s * 0.7)} ${f(y - s * 0.3)} ${f(x)} ${f(y + s * 0.2)}Q${f(x + s * 0.7)} ${f(y - s * 0.3)} ${f(x)} ${f(y - s)}M${f(x)} ${f(y + s * 0.2)}Q${f(x - s * 1.3)} ${f(y - s * 0.6)} ${f(x - s)} ${f(y + s * 0.5)}M${f(x)} ${f(y + s * 0.2)}Q${f(x + s * 1.3)} ${f(y - s * 0.6)} ${f(x + s)} ${f(y + s * 0.5)}`,
      star8(x, y, s, s * 0.3, 4),
      `M${f(x + s * 0.8)} ${f(y)}a${f(s * 0.8)} ${f(s * 0.8)} 0 1 0 0 .01M${f(x + 0.3)} ${f(y)}a.3 .3 0 1 0 0 .01`,
      `M${f(x)} ${f(y - s)}L${f(x + s * 0.7)} ${f(y)}L${f(x)} ${f(y + s)}L${f(x - s * 0.7)} ${f(y)}Z`,
    ];
    const g = (deck === 'celestial' || deck === 'celeste' ? celestial : deck === 'egipcio' || deck === 'egito' ? egipcio : deck === 'humano' || deck === 'real' ? heraldica : bestiario)[shape]!;
    void vertical;
    out += `<path d="${g}" fill="none" stroke="#000" stroke-opacity=".8" stroke-width=".9" stroke-linecap="round" transform="translate(.4 .5)"/><path d="${g}" fill="none" stroke="${ramp.stops[2]}" stroke-width=".7" stroke-linecap="round"/>`;
  }
  return out;
}

/** Uma estrela de `n` pontas (oito por padrão): raio de fora e raio de dentro. */
export function star8(x: number, y: number, ro: number, ri: number, n = 8): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? ro : ri;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  return poly(pts);
}

/** Uma voluta de filigrana (espiral curta) a partir de `x, y`, para um lado (`dir` = ±1) e em escala `s`. */
function scroll(x: number, y: number, dir: number, s: number, rot: number): string {
  const d = `M0 0C${f(6 * s)} ${f(-2 * s)} ${f(10 * s)} ${f(-8 * s)} ${f(7 * s)} ${f(-12 * s)}C${f(4 * s)} ${f(-15 * s)} ${f(-1 * s)} ${f(-12 * s)} ${f(1 * s)} ${f(-9 * s)}C${f(2.5 * s)} ${f(-7 * s)} ${f(5 * s)} ${f(-8.5 * s)} ${f(4.5 * s)} ${f(-10.5 * s)}`;
  return `<path d="${d}" transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${dir} 1)"/>`;
}

/**
 * A moldura de metal da carta. Cresce com a faixa (bíblia §2.7): 1 um fio; 2 fio duplo com rebites; 3 gravura de runas e cantoneiras; 4
 * cantoneiras em garra (ou asa) e gemas; 5 filigrana e a gema do topo. O ornamento grande fica no meio dos lados e no topo/pé, nunca nas
 * três zonas calmas; nos cantos, só o fio.
 */
export function frame(deck: Deck, tier: Tier, p: string, override?: MetalRamp, crest?: Crest): { defs: string; body: string } {
  const ramp = override ?? METAL[deck][tier];
  const defs = frameDefs(p, ramp);
  let body = '';
  // O escurecimento da borda (vinheta), por baixo do metal: o metal pousa sobre sombra, não sobre a cena.
  body += `<path d="${roundRect(0, 0)}${roundRect(12, 9)}" fill-rule="evenodd" fill="#050404" fill-opacity=".55"/>`;
  const outer = roundRect(7, 8);
  const inner = roundRect(11.5, 7);
  if (tier === 1) {
    body += metalStroke(outer, p, 1.6, ramp);
  } else {
    body += metalStroke(outer, p, tier >= 4 ? 2.4 : 2, ramp);
    body += metalStroke(inner, p, tier >= 4 ? 1.1 : 0.8, ramp);
  }
  if (tier === 2) {
    for (const y of [150, 210, 270]) {
      body += rivet(9.3, y, 1.5, p, ramp) + rivet(W - 9.3, y, 1.5, p, ramp);
    }
    body += rivet(W / 2 - 18, 9.3, 1.5, p, ramp) + rivet(W / 2 + 18, 9.3, 1.5, p, ramp);
    body += rivet(W / 2 - 18, H - 9.3, 1.5, p, ramp) + rivet(W / 2 + 18, H - 9.3, 1.5, p, ramp);
  }
  if (tier >= 3) {
    // Runas gravadas na faixa entre os dois fios, no meio dos lados (fora das zonas calmas).
    body += runes(9.3, 150, 9.3, 280, 9, 11 * tier, ramp, deck) + runes(W - 9.3, 140, W - 9.3, 270, 9, 13 * tier, ramp, deck);
    body += runes(110, H - 9.3, 165, H - 9.3, 4, 17 * tier, ramp, deck);
    // Cantoneiras discretas (um ângulo curto).
    const c = 16;
    for (const [x, y, sx, sy] of [
      [11.5, 11.5, 1, 1],
      [W - 11.5, 11.5, -1, 1],
      [11.5, H - 11.5, 1, -1],
      [W - 11.5, H - 11.5, -1, -1],
    ] as const) {
      body += metalStroke(`M${f(x)} ${f(y + sy * c)}V${f(y + sy * 3)}Q${f(x)} ${f(y)} ${f(x + sx * 3)} ${f(y)}H${f(x + sx * c)}`, p, 1.4, ramp);
    }
  }
  if (tier >= 4) {
    // Ornamento do meio dos lados: três garras (Bestiário) ou uma asa (Celestial) ou um lótus (Egípcio), e uma gema.
    for (const side of [-1, 1]) {
      const x = side < 0 ? 9.3 : W - 9.3;
      const y = 210;
      body += `<g fill="url(#${p}-metal)" stroke="#000" stroke-opacity=".6" stroke-width=".5">`;
      if (deck === 'humano') {
        // Um ramo de louro: folhas estreitas, em pares, subindo e descendo da gema.
        for (const k of [-3, -2, -1, 1, 2, 3]) {
          const a = (k * 26 * Math.PI) / 180;
          const len = 12 - Math.abs(k) * 1.4;
          body += `<path d="${leaf([x, y + Math.sign(k) * 2], [x - side * Math.cos(a) * len, y + Math.sin(a) * len * 1.3], 1.5, 0.15)}"/>`;
        }
      } else if (deck === 'celestial') {
        // Uma asa: cinco penas em leque saindo da gema para dentro da carta.
        for (const k of [-2, -1, 0, 1, 2]) {
          const a = (k * 22 * Math.PI) / 180;
          const len = 13 - Math.abs(k) * 2;
          body += `<path d="${leaf([x, y], [x - side * Math.cos(a) * len, y + Math.sin(a) * len], 1.9, 0.2)}"/>`;
        }
      } else if (deck === 'egito') {
        // Um lótus aberto: sete pétalas em leque, a do meio maior, saindo da gema para dentro da carta.
        for (const k of [-3, 3, -2, 2, -1, 1, 0]) {
          const a = (k * 25 * Math.PI) / 180;
          const len = 13.5 - Math.abs(k) * 1.6;
          body += `<path d="${leaf([x, y], [x - side * Math.cos(a) * len, y + Math.sin(a) * len], 2.3)}"/>`;
        }
      } else {
        for (const k of [-1, 0, 1]) {
          body += `<path d="M${f(x)} ${f(y + k * 9)}q${f(-side * 7)} ${f(-3 + k * 2)} ${f(-side * 11)} ${f(k * 4 + 1)}q${f(side * 5)} ${f(-1.5)} ${f(side * 11)} ${f(-k * 4 + 2)}z"/>`;
        }
      }
      body += `</g>`;
      body += gem(x, y, 3.2, p, ramp);
    }
    if (tier === 4) body += gem(W / 2, H - 9.3, 3.4, p, ramp);
  }
  if (tier === 5) {
    // Filigrana nos lados e no pé.
    body += `<g fill="none" stroke="url(#${p}-metal-v)" stroke-width="1.1" stroke-linecap="round">`;
    for (const y of [150, 270]) {
      body += scroll(13, y, 1, 0.9, 90) + scroll(13, y, 1, 0.9, -90 + 180) + scroll(W - 13, y, -1, 0.9, 90) + scroll(W - 13, y, -1, 0.9, 270);
    }
    for (const x of [104, 196]) body += scroll(x, H - 13, x < 150 ? -1 : 1, 0.9, 0);
    body += `</g>`;
    if (deck === 'celestial') {
      // O raio de luz no pé: uma estrela de oito pontas com a gema no meio, num arco de metal.
      const cx = W / 2;
      const cy = H - 10;
      body += metalStroke(`M${f(cx - 26)} ${f(cy)}C${f(cx - 16)} ${f(cy)} ${f(cx - 12)} ${f(cy - 10)} ${f(cx)} ${f(cy - 11)}C${f(cx + 12)} ${f(cy - 10)} ${f(cx + 16)} ${f(cy)} ${f(cx + 26)} ${f(cy)}`, p, 1.6, ramp);
      body += `<path d="${star8(cx, cy - 4, 9, 3.2)}" fill="url(#${p}-metal)" stroke="#000" stroke-opacity=".6" stroke-width=".5"/>` + gem(cx, cy - 4, 2.6, p, ramp);
      return { defs, body };
    }
    if (deck === 'humano') {
      // A coroa no pé: um arco de metal com a coroa de cinco pontas e a gema de rubi.
      const cx = W / 2;
      const cy = H - 10;
      body += metalStroke(`M${f(cx - 26)} ${f(cy)}C${f(cx - 16)} ${f(cy)} ${f(cx - 12)} ${f(cy - 10)} ${f(cx)} ${f(cy - 11)}C${f(cx + 12)} ${f(cy - 10)} ${f(cx + 16)} ${f(cy)} ${f(cx + 26)} ${f(cy)}`, p, 1.6, ramp);
      body += crown(cx, cy - 4, 1, p, ramp);
      return { defs, body };
    }
    if (deck === 'egito') {
      body += sunDisk(W / 2, H - 13, p, ramp);
      return { defs, body };
    }
    // O olho de dragão no pé, no meio (no topo, ficaria atrás do "10"): gema oval com a pupila em fenda, num arco de metal.
    const cx = W / 2;
    const cy = H - 10;
    body += metalStroke(`M${f(cx - 26)} ${f(cy)}C${f(cx - 16)} ${f(cy)} ${f(cx - 12)} ${f(cy - 10)} ${f(cx)} ${f(cy - 11)}C${f(cx + 12)} ${f(cy - 10)} ${f(cx + 16)} ${f(cy)} ${f(cx + 26)} ${f(cy)}`, p, 1.6, ramp);
    const ey = cy - 3;
    body += `<ellipse cx="${f(cx + 0.6)}" cy="${f(ey + 0.8)}" rx="7.4" ry="5.4" fill="#000" fill-opacity=".7"/><ellipse cx="${f(cx)}" cy="${f(ey)}" rx="7.4" ry="5.4" fill="url(#${p}-metal)"/><ellipse cx="${f(cx)}" cy="${f(ey)}" rx="5.6" ry="3.9" fill="url(#${p}-gema)"/><path d="M${f(cx)} ${f(ey - 3.6)}Q${f(cx + 1.3)} ${f(ey)} ${f(cx)} ${f(ey + 3.6)}Q${f(cx - 1.3)} ${f(ey)} ${f(cx)} ${f(ey - 3.6)}Z" fill="#120402"/><ellipse cx="${f(cx - 2.2)}" cy="${f(ey - 1.4)}" rx="1.4" ry=".8" fill="#fff" fill-opacity=".7"/>`;
  }
  if (crest === 'escaravelho') body += scarab(W / 2, 13, p, ramp);
  if (crest === 'coroa') body += crown(W / 2, 12, 1.25, p, ramp);
  if (crest === 'presas') body += fangs(W / 2, 12, p, ramp);
  if (crest === 'lua') body += moons(W / 2, 12, p, ramp);
  return { defs, body };
}

/** O ornamento do topo da moldura nas cartas sem valor no canto (os Coringas). */
export type Crest = 'escaravelho' | 'coroa' | 'presas' | 'lua';

/** Uma coroa de cinco pontas, com pérolas nas pontas e o rubi no aro, centrada em `cx, cy` e na escala `s`. */
function crown(cx: number, cy: number, s: number, p: string, ramp: MetalRamp): string {
  const pts: Pt[] = [
    [-13, 5],
    [-14, -5],
    [-8, 0],
    [-6, -8],
    [-2.5, -1],
    [0, -10],
    [2.5, -1],
    [6, -8],
    [8, 0],
    [14, -5],
    [13, 5],
  ];
  const d = poly(pts.map(([x, y]) => [cx + x * s, cy + y * s] as const));
  const pearls = ([[-14, -5], [-6, -8], [0, -10], [6, -8], [14, -5]] as const)
    .map(([x, y]) => `<circle cx="${f(cx + x * s)}" cy="${f(cy + y * s - 1.4 * s)}" r="${f(1.5 * s)}" fill="${ramp.stops[3]}" stroke="#000" stroke-opacity=".6" stroke-width=".4"/>`)
    .join('');
  return (
    metalStroke(d, p, 0.8, ramp, 'fill') +
    pearls +
    `<path d="M${f(cx - 13 * s)} ${f(cy + 2.4 * s)}H${f(cx + 13 * s)}" stroke="${ramp.stops[0]}" stroke-width="${f(0.6 * s)}"/>` +
    gem(cx, cy + 0.6 * s, 2.2 * s, p, ramp)
  );
}

/** As presas do topo do Coringa Bestial: duas de cada lado, em arco, presas no engaste da gema de âmbar. */
function fangs(cx: number, cy: number, p: string, ramp: MetalRamp): string {
  const claw = (s: number, x: number, len: number, drop: number): string =>
    `M${f(cx + s * x)} ${f(cy - 5)}C${f(cx + s * (x + len * 0.55))} ${f(cy - 6)} ${f(cx + s * (x + len))} ${f(cy - 1)} ${f(cx + s * (x + len))} ${f(cy + drop)}C${f(cx + s * (x + len * 0.72))} ${f(cy + 3)} ${f(cx + s * (x + len * 0.4))} ${f(cy + 2.4)} ${f(cx + s * x)} ${f(cy + 3.4)}Z`;
  const all = [-1, 1].map((s) => claw(s, 9, 19, 10) + claw(s, 3, 13, 12)).join('');
  return metalStroke(all, p, 0.8, ramp, 'fill') + gem(cx, cy, 4, p, ramp);
}

/** As fases da lua no topo do Coringa Celestial: a cheia no meio, no engaste da gema, e de cada lado um crescente e uma estrela. */
function moons(cx: number, cy: number, p: string, ramp: MetalRamp): string {
  const horn = (s: number): string => `M${f(cx + s * 9)} ${f(cy - 8)}C${f(cx + s * 22)} ${f(cy - 9)} ${f(cx + s * 25)} ${f(cy + 5)} ${f(cx + s * 14)} ${f(cy + 9)}C${f(cx + s * 19)} ${f(cy + 3)} ${f(cx + s * 17)} ${f(cy - 4)} ${f(cx + s * 9)} ${f(cy - 8)}Z`;
  return metalStroke([-1, 1].map((s) => horn(s) + star8(cx + s * 30, cy, 4.6, 1.5, 4)).join(''), p, 0.8, ramp, 'fill') + gem(cx, cy, 6, p, ramp);
}

/** O disco solar alado no pé da carta 10 do deck Egípcio: a gema redonda entre duas asas de três fileiras de penas e duas najas. */
function sunDisk(cx: number, cy: number, p: string, ramp: MetalRamp): string {
  let wings = '';
  for (const side of [-1, 1]) {
    for (const [row, len, w] of [[2, 38, 2.3], [1, 29, 2.1], [0, 19, 1.9]] as const) {
      for (let k = 0; k < 4; k++) {
        const y0 = cy - 2 + row * 1.6;
        wings += `<path d="${leaf([cx + side * 6, y0], [cx + side * (len - k * 2.4), y0 - 5 + row * 2.6 + k * 2.3], w)}"/>`;
      }
    }
  }
  const cobras = [-1, 1]
    .map((s) => `M${f(cx + s * 5)} ${f(cy + 6)}C${f(cx + s * 12)} ${f(cy + 8)} ${f(cx + s * 12)} ${f(cy + 1)} ${f(cx + s * 8.5)} ${f(cy - 1.5)}`)
    .join('');
  return (
    `<g fill="url(#${p}-metal)" stroke="#000" stroke-opacity=".6" stroke-width=".45">${wings}</g>` +
    metalStroke(cobras, p, 1.5, ramp) +
    `<circle cx="${f(cx + 0.5)}" cy="${f(cy + 0.7)}" r="7.6" fill="#000" fill-opacity=".6"/><circle cx="${f(cx)}" cy="${f(cy)}" r="7.4" fill="url(#${p}-metal)"/><circle cx="${f(cx)}" cy="${f(cy)}" r="5.6" fill="url(#${p}-gema)"/>`
  );
}

/** O escaravelho alado do topo do Coringa: corpo de metal com a gema do sol entre as patas da frente e as asas abertas. */
function scarab(cx: number, cy: number, p: string, ramp: MetalRamp): string {
  const wing = `M${f(cx - 6)} ${f(cy)}C${f(cx - 14)} ${f(cy - 5)} ${f(cx - 26)} ${f(cy - 3)} ${f(cx - 34)} ${f(cy + 1)}C${f(cx - 24)} ${f(cy + 2)} ${f(cx - 14)} ${f(cy + 5)} ${f(cx - 6)} ${f(cy + 5)}Z`;
  const wingR = `M${f(cx + 6)} ${f(cy)}C${f(cx + 14)} ${f(cy - 5)} ${f(cx + 26)} ${f(cy - 3)} ${f(cx + 34)} ${f(cy + 1)}C${f(cx + 24)} ${f(cy + 2)} ${f(cx + 14)} ${f(cy + 5)} ${f(cx + 6)} ${f(cy + 5)}Z`;
  const body = `M${f(cx)} ${f(cy - 4)}C${f(cx + 6)} ${f(cy - 4)} ${f(cx + 7)} ${f(cy + 6)} ${f(cx)} ${f(cy + 9)}C${f(cx - 7)} ${f(cy + 6)} ${f(cx - 6)} ${f(cy - 4)} ${f(cx)} ${f(cy - 4)}Z`;
  const feathers = [-28, -21, -14, 14, 21, 28].map((dx) => `M${f(cx + dx)} ${f(cy - 1)}l${f(Math.sign(dx) * 2)} ${f(3.6)}`).join('');
  return (
    `<g stroke="#000" stroke-opacity=".6" stroke-width=".5"><path d="${wing}${wingR}" fill="url(#${p}-metal)"/><path d="${body}" fill="url(#${p}-metal)"/></g>` +
    `<path d="${feathers}M${f(cx)} ${f(cy + 1)}V${f(cy + 8)}" fill="none" stroke="${ramp.stops[0]}" stroke-width=".6"/>` +
    gem(cx, cy - 6, 2.8, p, ramp)
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// A camada-guia

const SUIT_SPADE =
  'M12 2s-8 6.2-8 11.2C4 16 6 18 8.5 18c1.4 0 2.6-.6 3.1-1.4-.3 2-1.2 3.6-2.6 4.9h6c-1.4-1.3-2.3-2.9-2.6-4.9.5.8 1.7 1.4 3.1 1.4C18 18 20 16 20 13.2 20 8.2 12 2 12 2z';
const SUIT_HEART =
  'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2.1 0 3.6 1.1 5.4 3.1 1.8-2 3.3-3.1 5.4-3.1 3.6 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z';

/**
 * O valor e o naipe de exemplo, nas posições do `ArtFace` (campo e mão) e as três zonas calmas tracejadas. Escondida: o jogo pinta o valor
 * por cima da imagem, e esta camada é só para quem edita a arte ver onde ele cai. O export a ignora (`display="none"`).
 */
function guide(value: string, metal: string, ten: boolean): string {
  const stroke = `stroke="#17120f" stroke-width="2" paint-order="stroke"`;
  const text = (x: number, y: number, size: number): string =>
    `<text x="${f(x)}" y="${f(y)}" font-family="Cinzel" font-weight="900" font-size="${f(size)}" fill="${metal}" ${stroke}>${value}</text>`;
  const suit = (d: string, x: number, y: number, size: number): string =>
    `<path d="${d}" fill="${metal}" ${stroke} transform="translate(${f(x)} ${f(y)}) scale(${f(size / 24)})"/>`;
  const zones = `<g fill="none" stroke="#ff3df0" stroke-width="1" stroke-dasharray="4 3"><rect x="0" y="0" width="${ten ? 195 : 135}" height="126"/><rect x="204" y="0" width="96" height="118"/><rect x="174" y="294" width="126" height="126"/></g>`;
  return (
    group('guia-zonas', zones) +
    group('guia-campo', text(18, 100, 120) + suit(SUIT_SPADE, 183, 297, 102)) +
    group('guia-mao', text(21, 88, 93) + suit(SUIT_HEART, 216, 34, 63), ' display="none"')
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// A carta inteira

export interface CardArt {
  /** Os `defs` da carta (todos com o prefixo da carta). */
  defs: string;
  fundo: string;
  figura: string;
  primeiroPlano: string;
  efeitos: string;
}

export interface CardSpec {
  deck: Deck;
  /** O nome do arquivo, sem extensão (`02-morcego`). */
  file: string;
  key: ArtKey;
  tier: Tier;
  /** O prefixo dos ids da carta (`b02`). */
  prefix: string;
  /** `criatura` nas numéricas, `artefato` nas especiais. */
  figure: 'criatura' | 'artefato';
  /** Uma linha sobre a carta, para o `<desc>`. */
  about: string;
  /** O metal da moldura, quando a carta foge da escala do deck (o Lusacan, em prata e violeta). */
  metal?: MetalRamp;
  /** Um ornamento no topo da moldura (o escaravelho ou a coroa do Coringa, que não tem valor no canto). */
  crest?: Crest;
  draw: () => CardArt;
}

/** Monta o SVG da carta: as seis camadas na ordem, de baixo para cima. */
export function buildCard(spec: CardSpec): string {
  const art = spec.draw();
  const meta = ART_META[spec.deck as PackId]?.[spec.key];
  if (!meta) throw new Error(`Sem metal no catálogo para ${spec.deck}/${spec.key}`);
  const fr = frame(spec.deck, spec.tier, spec.prefix, spec.metal, spec.crest);
  const value = spec.key === 'WILD' ? '' : String(Number(spec.key) || spec.key);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<title>${meta.name}</title>
<desc>${spec.about} Arte original do Jogo do Coringa, desenhada em código (packages/web/art/gerador). Camadas: fundo, ${spec.figure}, primeiro-plano, efeitos, moldura, guia-valor (escondida).</desc>
<defs>
${art.defs}
${fr.defs}
<clipPath id="${spec.prefix}-carta"><rect width="${W}" height="${H}"/></clipPath>
</defs>
<g clip-path="url(#${spec.prefix}-carta)">
${layer('fundo', art.fundo)}
${layer(spec.figure, art.figura)}
${layer('primeiro-plano', art.primeiroPlano)}
${layer('efeitos', art.efeitos)}
${layer('moldura', fr.body)}
</g>
${layer('guia-valor', guide(value, meta.metal, spec.key === '10'), ' display="none"')}
</svg>
`;
}

/**
 * Uma máscara retangular de bordas esfumadas (`fade` é a fração da altura que esmaece em cima e embaixo; `side`, nos lados). Para névoa,
 * nuvem e nebulosa de ruído, que num retângulo cru deixariam uma linha reta à vista.
 */
export function fadeMask(id: string, x: number, y: number, w: number, h: number, fade = 0.25, side = 0): string {
  const v = `<linearGradient id="${id}-v" gradientUnits="userSpaceOnUse" x1="0" y1="${f(y)}" x2="0" y2="${f(y + h)}"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${f(fade)}" stop-color="#fff"/><stop offset="${f(1 - fade)}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
  const hz = side
    ? `<linearGradient id="${id}-h" gradientUnits="userSpaceOnUse" x1="${f(x)}" y1="0" x2="${f(x + w)}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${f(side)}" stop-color="#fff"/><stop offset="${f(1 - side)}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${id}-hm" maskUnits="userSpaceOnUse" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="url(#${id}-h)"/></mask>`
    : '';
  const rect = `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="url(#${id}-v)"${side ? ` mask="url(#${id}-hm)"` : ''}/>`;
  return `${v}${hz}<mask id="${id}" maskUnits="userSpaceOnUse" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}">${rect}</mask>`;
}

/**
 * A máscara de recorte de uma figura feita de várias peças (`ds`): cada peça é um `<path>` à parte, para as peças sobrepostas não abrirem
 * buracos pela regra de preenchimento.
 */
export function rimMaskPieces(id: string, ds: readonly string[], dx: number, dy: number): string {
  const all = (fill: string): string => ds.map((d) => `<path d="${d}" fill="${fill}"/>`).join('');
  return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="460">${all('#fff')}<g transform="translate(${f(dx)} ${f(dy)})">${all('#000')}</g></mask>`;
}

/** As peças de uma figura pintadas de uma cor só (para a luz de recorte por cima de `rimMaskPieces`). */
export const piecesFill = (ds: readonly string[], fill: string): string => ds.map((d) => `<path d="${d}" fill="${fill}"/>`).join('');

/** Amostra uma curva Catmull-Rom pelos pontos dados. */
export function sample(pts: readonly Pt[], per = 14): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const c = (a: number, b: number, cc: number, d: number): number => 0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3);
      out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Um tubo (pescoço) ao longo da curva, afinando de `w0` a `w1`; `shift` desloca para um lado (a faixa da barriga). */
export function tube(pts: readonly Pt[], w0: number, w1: number, shift = 0): string {
  const c = sample(pts);
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i < c.length; i++) {
    const a = c[Math.max(0, i - 1)];
    const b = c[Math.min(c.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const u = i / (c.length - 1);
    const w = w0 + (w1 - w0) * u;
    const o = shift * w;
    left.push(`${f(c[i][0] + nx * (w + o))} ${f(c[i][1] + ny * (w + o))}`);
    right.push(`${f(c[i][0] - nx * (w - o))} ${f(c[i][1] - ny * (w - o))}`);
  }
  return `M${left.join('L')}L${right.reverse().join('L')}Z`;
}
