/**
 * O que as nove cartas do deck Egípcio dividem: o relevo por luz (cada peça ganha volume pela própria silhueta, como metal batido ou
 * quitina), as contas de geometria (espelhar e girar um caminho sem girar a luz), as fitas e tubos com normal, os hieróglifos da tumba e a
 * sombra das zonas calmas. Cada carta pinta o próprio cenário e tem a própria luz (spec 2026-12-09, §3.2: a lição do Celestial).
 */
import { between, f, rng, sample, type Pt } from '../lib.ts';

// ---------------------------------------------------------------------------------------------------------------------------------
// Relevo

export interface Relief {
  /** A largura do chanfro: o desfoque da silhueta, em unidades da carta. */
  soft: number;
  /** A altura do relevo. */
  height: number;
  /** De onde vem a luz, em graus (0 = direita, 90 = baixo, 180 = esquerda, 270 = cima). */
  from: number;
  /** A elevação da luz (baixa = rasante, mais contraste). */
  elevation?: number;
  /** A cor da luz difusa. */
  light?: string;
  /** Quanto a luz difusa multiplica a cor da peça, e o quanto da cor fica sem luz (a luz do ambiente). */
  diffuse?: number;
  ambient?: number;
  /** O brilho especular: força, dureza e cor. */
  spec?: number;
  shine?: number;
  specColor?: string;
  /** Uma aspereza miúda somada ao relevo (pedra, linho, osso): frequência e força. */
  grain?: { freq: string; amount: number; seed: number };
}

/**
 * O filtro de relevo: a silhueta desfocada vira altura, e uma luz distante a pinta. Aplicado a cada peça (uma placa, um segmento, uma pena),
 * dá a ela o volume de um objeto, com brilho especular do lado da luz e sombra do outro.
 */
export function relief(id: string, o: Relief): string {
  const light = o.light ?? '#ffffff';
  const elevation = o.elevation ?? 42;
  const height = o.grain
    ? `<feTurbulence type="fractalNoise" baseFrequency="${o.grain.freq}" numOctaves="4" seed="${o.grain.seed}" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${o.grain.amount} 0 0 0 ${f(1 - o.grain.amount * 0.5)}" result="n"/><feGaussianBlur in="SourceAlpha" stdDeviation="${o.soft}" result="s"/><feComposite in="s" in2="n" operator="in" result="h"/>`
    : `<feGaussianBlur in="SourceAlpha" stdDeviation="${o.soft}" result="h"/>`;
  // A altura tem 8 bits: num chanfro largo, os degraus dela viram curvas de nível na luz. Desfocar a própria luz os apaga.
  const ease = o.soft >= 2.4 && !o.grain ? o.soft * 0.28 : 0;
  const eased = (name: string): string => (ease ? `<feGaussianBlur in="${name}" stdDeviation="${f2(ease)}" result="${name}"/>` : '');
  return (
    `<filter id="${id}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">${height}` +
    `<feDiffuseLighting in="h" surfaceScale="${o.height}" diffuseConstant="1" lighting-color="${light}" result="d"><feDistantLight azimuth="${o.from}" elevation="${elevation}"/></feDiffuseLighting>${eased('d')}` +
    `<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="${o.diffuse ?? 1.3}" k2="${o.ambient ?? 0.12}" k3="0" k4="0" result="c"/>` +
    `<feSpecularLighting in="h" surfaceScale="${o.height}" specularConstant="${o.spec ?? 0.6}" specularExponent="${o.shine ?? 18}" lighting-color="${o.specColor ?? light}" result="e"><feDistantLight azimuth="${o.from}" elevation="${elevation}"/></feSpecularLighting>${eased('e')}` +
    `<feComposite in="c" in2="e" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in"/></filter>`
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Geometria: transformar o caminho (e não o grupo), para a luz do relevo seguir a mesma na peça girada ou espelhada

export type Matrix = readonly [number, number, number, number, number, number];

/** Gira `deg` graus em volta da origem, escala e leva a origem para `x, y`; `flip` espelha antes. */
export function place(x: number, y: number, deg = 0, s = 1, flip = false): Matrix {
  const a = (deg * Math.PI) / 180;
  const k = flip ? -s : s;
  return [Math.cos(a) * k, Math.sin(a) * k, -Math.sin(a) * s, Math.cos(a) * s, x, y];
}

/** Aplica a matriz a um ponto. */
export const at = (m: Matrix, [x, y]: Pt): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** Aplica a matriz a um caminho com comandos absolutos `M L H V C Q S T Z`. */
export function move(d: string, m: Matrix): string {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  let out = '';
  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const num = (): number => Number(tokens[i++]);
  const pt = (x: number, y: number): string => {
    const [a, b] = at(m, [x, y]);
    return `${f2(a)} ${f2(b)}`;
  };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i]!)) {
      cmd = tokens[i++]!;
      if (cmd === 'Z' || cmd === 'z') {
        out += 'Z';
        cx = sx;
        cy = sy;
        continue;
      }
    }
    if (cmd === 'H' || cmd === 'V') {
      if (cmd === 'H') cx = num();
      else cy = num();
      out += `L${pt(cx, cy)}`;
      continue;
    }
    const n = { M: 1, L: 1, T: 1, Q: 2, S: 2, C: 3 }[cmd];
    if (!n) throw new Error(`move: só comandos absolutos (${cmd}) em ${d.slice(0, 40)}`);
    out += cmd;
    for (let k = 0; k < n; k++) {
      cx = num();
      cy = num();
      out += (k ? ' ' : '') + pt(cx, cy);
    }
    if (cmd === 'M') {
      sx = cx;
      sy = cy;
      cmd = 'L';
    }
  }
  return out;
}

/** Duas casas: as peças pequenas (escamas, dentes) pedem mais que a casa única do `f`. */
export const f2 = (n: number): string => (Math.round(n * 100) / 100).toString();

/** O caminho espelhado na vertical `cx` (150 = o meio da carta). */
export const mirror = (d: string, cx = 150): string => move(d, [-1, 0, 0, 1, cx * 2, 0]);

/** Um caminho com atributos. */
export const el = (d: string, attrs: string): string => `<path d="${d}" ${attrs}/>`;

/** Um ponto da curva com a direção (tangente unitária), a normal e a fração percorrida. */
export interface Knot {
  p: Pt;
  t: Pt;
  n: Pt;
  u: number;
}

/** A curva Catmull-Rom pelos pontos, em `count` nós igualmente espaçados pelo comprimento. */
export function spine(pts: readonly Pt[], count: number): Knot[] {
  const c = sample(pts, 40);
  const acc = [0];
  for (let i = 1; i < c.length; i++) acc.push(acc[i - 1]! + Math.hypot(c[i]![0] - c[i - 1]![0], c[i]![1] - c[i - 1]![1]));
  const total = acc.at(-1)!;
  const out: Knot[] = [];
  let j = 0;
  for (let k = 0; k < count; k++) {
    const u = k / (count - 1);
    const s = u * total;
    while (j < c.length - 2 && acc[j + 1]! < s) j++;
    const a = c[j]!;
    const b = c[j + 1]!;
    const w = (s - acc[j]!) / (acc[j + 1]! - acc[j]! || 1);
    const p: Pt = [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
    const q = c[Math.min(c.length - 1, j + 3)]!;
    const o = c[Math.max(0, j - 2)]!;
    const l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1;
    const t: Pt = [(q[0] - o[0]) / l, (q[1] - o[1]) / l];
    out.push({ p, t, n: [-t[1], t[0]], u });
  }
  return out;
}

/** Um ponto fora do eixo: `side` na normal e `along` na tangente. */
export const off = (k: Knot, side: number, along = 0): Pt => [k.p[0] + k.n[0] * side + k.t[0] * along, k.p[1] + k.n[1] * side + k.t[1] * along];

/** Uma fita (ou tubo) ao longo da espinha, com a meia-largura dada por `w(u)`; `shift` desloca o eixo para um lado, em larguras. */
export function ribbon(ks: readonly Knot[], w: (u: number) => number, shift = 0): string {
  const a = ks.map((k) => off(k, w(k.u) * (1 + shift)));
  const b = ks.map((k) => off(k, -w(k.u) * (1 - shift))).reverse();
  return [...a, ...b].map(([x, y], i) => `${i ? 'L' : 'M'}${f2(x)} ${f2(y)}`).join('') + 'Z';
}

/** Interpolação linear por paradas `[u, valor]`. */
export function ramp(stops: readonly (readonly [number, number])[]): (u: number) => number {
  return (u) => {
    if (u <= stops[0]![0]) return stops[0]![1];
    for (let i = 1; i < stops.length; i++) {
      const [u1, v1] = stops[i]!;
      const [u0, v0] = stops[i - 1]!;
      if (u <= u1) return v0 + ((v1 - v0) * (u - u0)) / (u1 - u0 || 1);
    }
    return stops.at(-1)![1];
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Tinta

/** Mistura duas cores `#rrggbb`. */
export function mix(a: string, b: string, t: number): string {
  const n = (h: string): number[] => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i]! - v) * Math.min(1, Math.max(0, t))).toString(16).padStart(2, '0')).join('');
}

/** Um degradê linear em coordenadas da carta. */
export function linear(id: string, a: Pt, b: Pt, stops: readonly (readonly [number, string, number?])[]): string {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}">${tints(stops)}</linearGradient>`;
}

/** Um degradê radial em coordenadas da carta; `squash` achata na vertical. */
export function radial(id: string, c: Pt, r: number, stops: readonly (readonly [number, string, number?])[], squash = 1): string {
  const t = squash === 1 ? '' : ` gradientTransform="translate(0 ${f2(c[1] * (1 - squash))}) scale(1 ${squash})"`;
  return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${f(c[0])}" cy="${f(c[1])}" r="${f(r)}"${t}>${tints(stops)}</radialGradient>`;
}

const tints = (stops: readonly (readonly [number, string, number?])[]): string =>
  stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');

/**
 * A sombra das três zonas calmas (valor, naipe da mão e naipe do campo) em degradê, para entrar por baixo da figura: escurece o cenário
 * onde o número e o naipe pousam, sem mancha à vista. `ten` alarga a do valor; `which` diz
 * quais entram (`v` valor, `m` naipe da mão, `c` naipe do campo).
 */
export function calm(p: string, color: string, strength = 0.85, ten = false, which = 'vmc'): { defs: string; body: string } {
  const defs =
    radial(`${p}-calmo-v`, [ten ? 70 : 40, 34], ten ? 190 : 150, [[0, color, strength], [0.55, color, strength * 0.75], [1, color, 0]], ten ? 0.72 : 0.86) +
    radial(`${p}-calmo-m`, [262, 40], 120, [[0, color, strength], [0.5, color, strength * 0.7], [1, color, 0]]) +
    radial(`${p}-calmo-c`, [262, 376], 140, [[0, color, strength], [0.5, color, strength * 0.7], [1, color, 0]]);
  const body = [...which].map((z) => `<rect width="300" height="420" fill="url(#${p}-calmo-${z})"/>`).join('');
  return { defs, body };
}

/** Um grão fino por cima da carta toda, para o degradê não listrar e a pintura ter matéria. */
export function film(id: string, seed: number, amount = 0.12): { defs: string; body: string } {
  return {
    defs: `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="${seed}"/><feColorMatrix type="matrix" values=".9 0 0 0 .05  .9 0 0 0 .05  .9 0 0 0 .05  0 0 0 0 1"/></filter>`,
    body: `<rect width="300" height="420" filter="url(#${id})" opacity="${amount}" style="mix-blend-mode:overlay"/>`,
  };
}

/** Rachaduras acesas: um tronco que se quebra e se divide a partir de `a` na direção `deg`. */
export function crack(seed: number, a: Pt, deg: number, len: number, depth = 2, wander = 26): string {
  const r = rng(seed);
  const go = (p: Pt, dir: number, l: number, d: number): string => {
    let [x, y] = p;
    let s = `M${f2(x)} ${f2(y)}`;
    let rest = '';
    let ang = dir;
    const steps = Math.max(3, Math.round(l / 5));
    for (let i = 0; i < steps; i++) {
      ang += between(r, -wander, wander);
      ang += (dir - ang) * 0.35;
      const k = l / steps;
      x += Math.cos((ang * Math.PI) / 180) * k;
      y += Math.sin((ang * Math.PI) / 180) * k;
      s += `L${f2(x)} ${f2(y)}`;
      if (d > 0 && i > 0 && r() < 0.38) rest += go([x, y], ang + (r() < 0.5 ? -1 : 1) * between(r, 35, 65), l * between(r, 0.3, 0.5), d - 1);
    }
    return s + rest;
  };
  return go(a, deg, len, depth);
}

/**
 * Uma fenda de verdade: polígono que abre em `a`, com a largura tremida, e afina até sumir; os galhos nascem mais finos que o tronco. Para
 * pintar com `fill` (o `crack` é o traço de largura fixa, para as linhas miúdas).
 */
export function fissure(seed: number, a: Pt, deg: number, len: number, width: number, depth = 2, wander = 24): string {
  const r = rng(seed);
  const go = (p: Pt, dir: number, l: number, w: number, d: number): string => {
    const steps = Math.max(4, Math.round(l / 4));
    const pts: Pt[] = [p];
    let ang = dir;
    let rest = '';
    for (let i = 0; i < steps; i++) {
      ang += between(r, -wander, wander);
      ang += (dir - ang) * 0.3;
      const k = (l / steps) * between(r, 0.6, 1.4);
      const q = pts.at(-1)!;
      pts.push([q[0] + Math.cos((ang * Math.PI) / 180) * k, q[1] + Math.sin((ang * Math.PI) / 180) * k]);
      if (d > 0 && i > 0 && i < steps - 1 && r() < 0.34) rest += go(pts.at(-1)!, ang + (r() < 0.5 ? -1 : 1) * between(r, 30, 60), l * between(r, 0.25, 0.5), w * (1 - i / steps) * 0.6, d - 1);
    }
    const left: Pt[] = [];
    const right: Pt[] = [];
    pts.forEach((q, i) => {
      const o = pts[Math.max(0, i - 1)]!;
      const n = pts[Math.min(pts.length - 1, i + 1)]!;
      const h = Math.hypot(n[0] - o[0], n[1] - o[1]) || 1;
      const u = i / (pts.length - 1);
      // Afina nas duas pontas: a fenda nasce de um fio, abre e some.
      const v = w * 0.5 * (1 - u) ** 0.7 * Math.min(1, 0.08 + u * 4.5);
      const [vl, vr] = [v * between(r, 0.5, 1.4), v * between(r, 0.5, 1.4)];
      left.push([q[0] - ((n[1] - o[1]) / h) * vl, q[1] + ((n[0] - o[0]) / h) * vl]);
      right.push([q[0] + ((n[1] - o[1]) / h) * vr, q[1] - ((n[0] - o[0]) / h) * vr]);
    });
    return [...left, ...right.reverse()].map(([x, y], i) => `${i ? 'L' : 'M'}${f2(x)} ${f2(y)}`).join('') + 'Z' + rest;
  };
  return go(a, deg, len, width, depth);
}

/**
 * As escamas de um corpo cilíndrico, em fileiras desencontradas ao longo da espinha: cada uma é um losango arredondado apontado para a
 * cauda, estreitada perto das bordas (o corpo é redondo). Ficam separadas por um fio, para o relevo aplicado ao grupo dar volume a cada uma.
 * `span` é o quanto do corpo elas cobrem, de -1 a 1 (a barriga fica de fora). Devolve um caminho por tom (`tones`).
 */
export function scales(ks: readonly Knot[], w: (u: number) => number, o: { size: number; cols: number; span?: readonly [number, number]; tones?: number; seed?: number; gap?: number }): string[] {
  const r = rng(o.seed ?? 1);
  const [lo, hi] = o.span ?? [-1, 1];
  const [t0, t1] = [Math.asin(lo) * 0.98, Math.asin(hi) * 0.98];
  const out: string[] = Array.from({ length: o.tones ?? 1 }, () => '');
  let len = 0;
  let next = 0;
  let row = 0;
  for (let i = 1; i < ks.length; i++) {
    const [a, b] = [ks[i - 1]!, ks[i]!];
    len += Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]);
    if (len < next) continue;
    const W0 = w(b.u);
    const size = o.size * (0.55 + 0.45 * (W0 / w(0.5)));
    next = len + size * 0.62;
    row++;
    for (let c = 0; c < o.cols; c++) {
      const th = t0 + ((t1 - t0) * (c + (row % 2 ? 0.5 : 0) + 0.25)) / o.cols;
      if (th > t1) continue;
      const side = Math.sin(th) * W0;
      const half = ((t1 - t0) / o.cols) * W0 * Math.cos(th) * (0.5 - (o.gap ?? 0.08));
      if (half < 0.35) continue;
      const q = (s: number, l: number): string => off(b, side + s * half, l * size).map(f2).join(' ');
      out[Math.floor(r() * out.length)] += `M${q(0, -0.55)}Q${q(0.85, -0.36)} ${q(1, 0)}Q${q(0.62, 0.36)} ${q(0, 0.62)}Q${q(-0.62, 0.36)} ${q(-1, 0)}Q${q(-0.85, -0.36)} ${q(0, -0.55)}Z`;
    }
  }
  return out;
}

/**
 * Uma pena de voo pronta, da base à ponta: a lâmina (com o filtro de relevo dado), as barras em V, as barbas em fio e a haste. `bars` é a cor
 * das barras e `tip` a da ponta; sem elas, a lâmina fica lisa.
 */
export function quill(base: Pt, tip: Pt, w: number, o: { fill: string; filter: string; bars?: string; count?: number; tip?: string; shaft?: string; barb?: string; blunt?: number }): string {
  const [dx, dy] = [tip[0] - base[0], tip[1] - base[1]];
  const L = Math.hypot(dx, dy);
  const k: Matrix = [dx / L, dy / L, -dy / L, dx / L, base[0], base[1]];
  const b = o.blunt ?? 0.5;
  // A meia-largura ao longo da pena: cresce da base, sustenta e fecha numa ponta mais ou menos redonda.
  const half = (x: number): number => w * Math.min(1, 0.5 + x / (L * 0.4)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (x - L + w * (1.6 - b)) / (w * (1.6 - b))) ** 2));
  const xs = Array.from({ length: 15 }, (_, i) => (i / 14) * L);
  const up = xs.map((x) => `${f2(x)} ${f2(-half(x))}`);
  const down = xs.map((x) => `${f2(x)} ${f2(half(x) * 0.86)}`).reverse();
  let out = `<g filter="url(#${o.filter})">${el(move(`M${[...up, ...down].join('L')}Z`, k), `fill="${o.fill}"`)}</g>`;
  if (o.bars) {
    const n = o.count ?? 6;
    let d = '';
    for (let i = 0; i < n; i++) {
      const x = L * (0.2 + (0.62 * i) / n);
      const [h, t] = [half(x) * 0.84, L * 0.024 + 0.8];
      d += `M${f2(x)} 0L${f2(x + h * 0.7)} ${f2(-h)}L${f2(x + h * 0.7 + t)} ${f2(-h)}L${f2(x + t)} 0L${f2(x + h * 0.7 + t)} ${f2(h * 0.84)}L${f2(x + h * 0.7)} ${f2(h * 0.84)}Z`;
    }
    out += el(move(d, k), `fill="${o.bars}" fill-opacity=".85"`);
  }
  if (o.tip) {
    const a = L * 0.86;
    const pts = [0, 0.33, 0.66, 1].map((t) => a + (L - a) * t * 0.97);
    out += el(move(`M${f2(a + w * 0.5)} 0L${pts.map((x) => `${f2(x)} ${f2(-half(x) * 0.8)}`).join('L')}L${[...pts].reverse().map((x) => `${f2(x)} ${f2(half(x) * 0.68)}`).join('L')}Z`, k), `fill="${o.tip}"`);
  }
  let barbs = '';
  for (let x = L * 0.12; x < L - w * 0.9; x += 2.6) {
    // A barba acaba dentro da lâmina: vale a largura de onde ela chega, não a de onde sai.
    const h = Math.min(half(x), half(x + w * 0.8)) * 0.86;
    barbs += `M${f2(x)} 0L${f2(x + w * 0.8)} ${f2(-h)}M${f2(x)} 0L${f2(x + w * 0.8)} ${f2(h * 0.86)}`;
  }
  return out + el(move(barbs, k), `fill="none" stroke="${o.barb ?? '#000'}" stroke-width=".4" stroke-opacity=".4"`) + el(move(`M0 0L${f2(L * 0.92)} 0`, k), `fill="none" stroke="${o.shaft ?? '#fff0b8'}" stroke-width="${f2(0.5 + w * 0.05)}" stroke-opacity=".85"`);
}

/**
 * Um disco como caminho (a junta de um cotovelo, uma conta): as peças de relevo são todas `<path>`. Gira no sentido da `ribbon`, para as duas
 * se somarem num caminho só (no sentido contrário, a sobreposição abriria um buraco).
 */
export const round = (x: number, y: number, rx: number, ry = rx): string =>
  `M${f2(x - rx)} ${f2(y)}C${f2(x - rx)} ${f2(y + ry * 0.55)} ${f2(x - rx * 0.55)} ${f2(y + ry)} ${f2(x)} ${f2(y + ry)}C${f2(x + rx * 0.55)} ${f2(y + ry)} ${f2(x + rx)} ${f2(y + ry * 0.55)} ${f2(x + rx)} ${f2(y)}C${f2(x + rx)} ${f2(y - ry * 0.55)} ${f2(x + rx * 0.55)} ${f2(y - ry)} ${f2(x)} ${f2(y - ry)}C${f2(x - rx * 0.55)} ${f2(y - ry)} ${f2(x - rx)} ${f2(y - ry * 0.55)} ${f2(x - rx)} ${f2(y)}Z`;

/**
 * A mão fechada vista pelas costas, com o braço em cruz no peito: o dorso, as quatro falanges com os nós e o polegar por cima. `m` leva o
 * +x ao sentido do braço e o -y ao lado do polegar; `paint` pinta cada peça com o relevo da carta.
 */
export function knuckles(m: Matrix, paint: (d: string) => string): string {
  const finger = (i: number): string => {
    const y = -7 + i * 4.7;
    const x = [12.4, 14, 13.4, 11.4][i]!;
    return `M3 ${f2(y - 2.5)}L${f2(x - 2)} ${f2(y - 2.4)}C${f2(x + 1)} ${f2(y - 2.2)} ${f2(x + 1)} ${f2(y + 2.2)} ${f2(x - 2)} ${f2(y + 2.4)}L3 ${f2(y + 2.5)}C1.6 ${f2(y + 1)} 1.6 ${f2(y - 1)} 3 ${f2(y - 2.5)}Z`;
  };
  return (
    [3, 2, 1, 0].map((i) => paint(move(finger(i), m))).join('') +
    paint(move('M-12 -6.6C-7 -8.6 -1 -10.2 4 -9.8C6.6 -8.4 5.4 -6 6 -4.6C7.4 -3 6.4 -1 6.4 0.2C7.2 2 6 3.6 5.8 5C5.6 7.4 5.4 9.2 3.4 9.8C-2 9.8 -7 8.4 -12 6.6C-13.4 2.6 -13.4 -2.6 -12 -6.6Z', m)) +
    paint(move('M-7 -7.4C-3 -12 3 -13.6 9 -12.8C12.4 -12 12.2 -8.6 9.2 -8.4C5 -8.8 1 -8 -2 -5.4Z', m))
  );
}

/** O ventre de um deus: uma linha no meio e dois vincos de leve, em sombra e luz, em vez de placas. `cx`, `top` e `h` dão o lugar. */
export function abdomen(P: string, cx: number, top: number, h: number, dark: string, light: string): string {
  const y = (k: number): number => top + h * k;
  const side = (s: number): string =>
    `M${cx + s * 2} ${f2(y(0.3))}C${cx + s * 10} ${f2(y(0.35))} ${cx + s * 19} ${f2(y(0.33))} ${cx + s * 25} ${f2(y(0.24))}M${cx + s * 2} ${f2(y(0.62))}C${cx + s * 9} ${f2(y(0.67))} ${cx + s * 17} ${f2(y(0.65))} ${cx + s * 22} ${f2(y(0.57))}M${cx + s * 29} ${f2(y(0.04))}C${cx + s * 27} ${f2(y(0.35))} ${cx + s * 25} ${f2(y(0.7))} ${cx + s * 21} ${f2(y(0.98))}`;
  const lines = `M${cx} ${f2(y(0))}C${cx - 1} ${f2(y(0.4))} ${cx + 1} ${f2(y(0.7))} ${cx} ${f2(y(1))}` + side(-1) + side(1);
  return (
    el(lines, `fill="none" stroke="${dark}" stroke-width="4" stroke-opacity=".5" stroke-linecap="round" filter="url(#${P}-b1)"`) +
    el(lines, `fill="none" stroke="${light}" stroke-width="1.2" stroke-opacity=".3" stroke-linecap="round" transform="translate(-.8 2)" filter="url(#${P}-b05)"`)
  );
}
