/// <reference types="node" />
/**
 * A forja das insígnias das patentes: um pintor de relevo em Node puro. Cada peça é uma silhueta com um perfil (tubo, chanfro, cúpula) que
 * vira altura; da altura sai a normal, e a normal reflete um estúdio de mentira (uma janela no alto à esquerda, um rebatedor embaixo à
 * direita, o horizonte escuro). O material diz o que fazer com a luz: metal, esmalte sobre guilhochê, pedra lapidada, pérola, couro, veludo.
 *
 * O mundo tem 240 × 240 com o centro em (120, 120), e o desenho pode passar `MARGIN` para fora. A foto da conta cobre o círculo de raio 71.
 */
import { deflateSync } from 'node:zlib';

export const MARGIN = 30;
export const WORLD = 240 + MARGIN * 2;
export type Pt = readonly [number, number];
export type Rgb = readonly [number, number, number];

const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
export const step = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const hex = (h: string): Rgb => [Number.parseInt(h.slice(1, 3), 16), Number.parseInt(h.slice(3, 5), 16), Number.parseInt(h.slice(5, 7), 16)];
/** O ponto a `r` do centro, com 0° no alto e no sentido do relógio. */
export const polar = (deg: number, r: number, cx = 120, cy = 120): Pt => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)];
/** Um número fixo por ponto da grade: a aspereza do couro, o brilho das facetas. */
export function hash(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = step(0, 1, x - xi);
  const v = step(0, 1, y - yi);
  const a = hash(xi, yi) + (hash(xi + 1, yi) - hash(xi, yi)) * u;
  const b = hash(xi, yi + 1) + (hash(xi + 1, yi + 1) - hash(xi, yi + 1)) * u;
  return a + (b - a) * v;
}

// ----- As silhuetas -----

/** Uma máscara recortada na caixa dela, em pontos da tela grande. */
export interface Mask {
  x: number;
  y: number;
  w: number;
  h: number;
  on: Uint8Array;
}

/** O caminho do SVG (`M L H V C Q Z`, absolutos) em contornos de pontos. */
export function flatten(d: string): Pt[][] {
  const t = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const out: Pt[][] = [];
  let run: Pt[] = [];
  let i = 0;
  let c = '';
  let x = 0;
  let y = 0;
  const n = (): number => Number(t[i++]);
  while (i < t.length) {
    if (/[a-zA-Z]/.test(t[i]!)) c = t[i++]!;
    if (c === 'Z') {
      out.push(run);
      run = [];
      continue;
    }
    if (c === 'M') {
      if (run.length) out.push(run);
      x = n();
      y = n();
      run = [[x, y]];
      c = 'L';
    } else if (c === 'L' || c === 'H' || c === 'V') {
      if (c !== 'V') x = n();
      if (c !== 'H') y = n();
      run.push([x, y]);
    } else {
      const p: Pt[] = [[x, y]];
      for (let k = 0; k < (c === 'C' ? 3 : 2); k++) p.push([n(), n()]);
      for (let k = 1; k <= 28; k++) {
        const u = k / 28;
        const v = 1 - u;
        const w = p.length === 4 ? [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u] : [v * v, 2 * v * u, u * u];
        run.push([w.reduce((s, q, j) => s + q * p[j]![0], 0), w.reduce((s, q, j) => s + q * p[j]![1], 0)]);
      }
      [x, y] = p.at(-1)!;
    }
  }
  if (run.length) out.push(run);
  return out;
}

/** Gira (graus), escala e desloca contornos em volta de uma origem. */
export const turn = (shape: readonly (readonly Pt[])[], deg: number, cx = 120, cy = 120, sx = 1, sy = sx, dx = 0, dy = 0): Pt[][] => {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  return shape.map((run) => run.map(([x, y]) => [cx + dx + ((x - cx) * sx * c - (y - cy) * sy * s), cy + dy + ((x - cx) * sx * s + (y - cy) * sy * c)] as const));
};
export const flip = (shape: readonly (readonly Pt[])[], cx = 120): Pt[][] => shape.map((run) => run.map(([x, y]) => [2 * cx - x, y] as const));

export interface Bezel {
  /** O perfil da borda: tubo (meia cana), chanfro (faceta reta) ou plano com a quina quebrada. */
  form: 'tube' | 'chamfer';
  /** Largura da borda (o que passa disso é plano) e a altura dela. */
  width: number;
  height: number;
  /** Relevo a mais, em unidades: dobras, gravação, aspereza. */
  bump?: (x: number, y: number, inside: number) => number;
  /** Quanto o relevo é amaciado. */
  soft?: number;
}

export interface Hit {
  x: number;
  y: number;
  nx: number;
  ny: number;
  nz: number;
  /** A distância até a borda da peça, e a maior dela. */
  inside: number;
  deepest: number;
  /** O brilho do estúdio refletido ali. */
  env: number;
}
export type Material = (h: Hit) => Rgb;

/** O estúdio: o que se vê refletido na direção `r`. */
function studio(rx: number, ry: number, rz: number): number {
  const up = -ry * 0.88 - rx * 0.34;
  let l = 0.36 + 0.3 * up + 0.08 * rz;
  l += 0.72 * step(0.8, 0.95, rx * -0.44 + ry * -0.62 + rz * 0.65);
  l += 0.34 * step(0.86, 0.97, rx * 0.56 + ry * 0.62 + rz * 0.55);
  l -= 0.26 * Math.exp(-(((up + 0.42) / 0.2) ** 2)) * step(0.95, 0.4, rz);
  return clamp(l, 0.02, 1.15);
}

/** Uma escala de cores pela luz (0 a 1,05). */
export function ramp(stops: readonly (readonly [number, string])[]): (l: number) => Rgb {
  const s = stops.map(([at, c]) => [at, hex(c)] as const);
  return (l) => {
    let i = 1;
    while (i < s.length - 1 && l > s[i]![0]) i++;
    const [a, ca] = s[i - 1]!;
    const [b, cb] = s[i]!;
    const t = clamp((l - a) / (b - a));
    return [ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t];
  };
}

/** Uma tela grande, `scale` pontos por unidade, pintada de trás para a frente. */
export class Forge {
  readonly size: number;
  readonly rgb: Float32Array;
  readonly alpha: Float32Array;
  readonly scale: number;

  constructor(scale: number) {
    this.scale = scale;
    this.size = WORLD * scale;
    this.rgb = new Float32Array(this.size * this.size * 3);
    this.alpha = new Float32Array(this.size * this.size);
  }

  private box(x0: number, y0: number, x1: number, y1: number): Mask {
    const S = this.scale;
    const x = Math.max(0, Math.floor((x0 + MARGIN) * S) - 2);
    const y = Math.max(0, Math.floor((y0 + MARGIN) * S) - 2);
    const w = Math.min(this.size, Math.ceil((x1 + MARGIN) * S) + 2) - x;
    const h = Math.min(this.size, Math.ceil((y1 + MARGIN) * S) + 2) - y;
    return { x, y, w: Math.max(1, w), h: Math.max(1, h), on: new Uint8Array(Math.max(1, w) * Math.max(1, h)) };
  }

  /** Preenche contornos (regra do não zero; `hole` usa par-ímpar, e o contorno de dentro vira furo). */
  fill(shape: string | readonly (readonly Pt[])[], hole = false): Mask {
    const runs = typeof shape === 'string' ? flatten(shape) : shape;
    const all = runs.flat();
    const m = this.box(Math.min(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[0])), Math.max(...all.map((p) => p[1])));
    const S = this.scale;
    const rows: [number, number][][] = Array.from({ length: m.h }, () => []);
    for (const run of runs) {
      for (let i = 0; i < run.length; i++) {
        const a = run[i]!;
        const b = run[(i + 1) % run.length]!;
        const [ax, ay, bx, by] = [(a[0] + MARGIN) * S - m.x, (a[1] + MARGIN) * S - m.y, (b[0] + MARGIN) * S - m.x, (b[1] + MARGIN) * S - m.y];
        if (ay === by) continue;
        const dir = ay < by ? 1 : -1;
        const [lo, hi] = ay < by ? [ay, by] : [by, ay];
        for (let r = Math.max(0, Math.ceil(lo - 0.5)); r < Math.min(m.h, Math.ceil(hi - 0.5)); r++) rows[r]!.push([ax + ((r + 0.5 - ay) / (by - ay)) * (bx - ax), dir]);
      }
    }
    rows.forEach((cuts, r) => {
      cuts.sort((p, q) => p[0] - q[0]);
      let wind = 0;
      for (let i = 0; i < cuts.length - 1; i++) {
        wind += hole ? 1 : cuts[i]![1];
        if (hole ? wind % 2 : wind) m.on.fill(1, r * m.w + clamp(Math.ceil(cuts[i]![0] - 0.5), 0, m.w), r * m.w + clamp(Math.ceil(cuts[i + 1]![0] - 0.5), 0, m.w));
      }
    });
    return m;
  }

  /** Pinta a máscara por uma conta de distância (negativa por dentro), numa caixa. */
  where(x0: number, y0: number, x1: number, y1: number, test: (x: number, y: number) => boolean): Mask {
    const m = this.box(x0, y0, x1, y1);
    const S = this.scale;
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) if (test((i + m.x + 0.5) / S - MARGIN, (j + m.y + 0.5) / S - MARGIN)) m.on[j * m.w + i] = 1;
    return m;
  }

  disc(cx: number, cy: number, r: number): Mask {
    return this.where(cx - r, cy - r, cx + r, cy + r, (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
  }

  ring(r0: number, r1: number, cx = 120, cy = 120): Mask {
    return this.where(cx - r1, cy - r1, cx + r1, cy + r1, (x, y) => {
      const d = (x - cx) ** 2 + (y - cy) ** 2;
      return d <= r1 * r1 && d >= r0 * r0;
    });
  }

  /** Um traço que engrossa e afina: `width` de cada ponto. */
  stroke(points: readonly Pt[], width: number | readonly number[]): Mask {
    const w = (i: number): number => (typeof width === 'number' ? width : width[i]!) / 2;
    const big = Math.max(...points.map((_, i) => w(i)));
    const m = this.box(Math.min(...points.map((p) => p[0])) - big, Math.min(...points.map((p) => p[1])) - big, Math.max(...points.map((p) => p[0])) + big, Math.max(...points.map((p) => p[1])) + big);
    const S = this.scale;
    for (let k = 0; k < points.length - 1; k++) {
      const [ax, ay] = points[k]!;
      const [bx, by] = points[k + 1]!;
      const [wa, wb] = [w(k), w(k + 1)];
      const mw = Math.max(wa, wb);
      const len = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-6;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - mw + MARGIN) * S) - m.x);
      const i1 = Math.min(m.w, Math.ceil((Math.max(ax, bx) + mw + MARGIN) * S) - m.x + 1);
      const j0 = Math.max(0, Math.floor((Math.min(ay, by) - mw + MARGIN) * S) - m.y);
      const j1 = Math.min(m.h, Math.ceil((Math.max(ay, by) + mw + MARGIN) * S) - m.y + 1);
      for (let j = j0; j < j1; j++) {
        for (let i = i0; i < i1; i++) {
          const x = (i + m.x + 0.5) / S - MARGIN;
          const y = (j + m.y + 0.5) / S - MARGIN;
          const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len);
          const r = wa + (wb - wa) * t;
          if ((x - ax - (bx - ax) * t) ** 2 + (y - ay - (by - ay) * t) ** 2 <= r * r) m.on[j * m.w + i] = 1;
        }
      }
    }
    return m;
  }

  /** Junta (`or`), recorta (`and`) ou fura (`cut`) máscaras. */
  mix(kind: 'or' | 'and' | 'cut', a: Mask, ...rest: Mask[]): Mask {
    const all = [a, ...rest];
    const x = kind === 'or' ? Math.min(...all.map((m) => m.x)) : a.x;
    const y = kind === 'or' ? Math.min(...all.map((m) => m.y)) : a.y;
    const w = kind === 'or' ? Math.max(...all.map((m) => m.x + m.w)) - x : a.w;
    const h = kind === 'or' ? Math.max(...all.map((m) => m.y + m.h)) - y : a.h;
    const out: Mask = { x, y, w, h, on: new Uint8Array(w * h) };
    const at = (m: Mask, px: number, py: number): number => (px < m.x || py < m.y || px >= m.x + m.w || py >= m.y + m.h ? 0 : m.on[(py - m.y) * m.w + px - m.x]!);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        let v = at(a, i + x, j + y);
        for (const b of rest) v = kind === 'or' ? v | at(b, i + x, j + y) : kind === 'and' ? v & at(b, i + x, j + y) : v & (1 - at(b, i + x, j + y));
        out.on[j * w + i] = v;
      }
    }
    return out;
  }

  /** Engorda (positivo) ou emagrece a silhueta. */
  grow(m: Mask, by: number): Mask {
    const S = this.scale;
    if (by < 0) {
      const d = distance(m.on, m.w, m.h, 0);
      return { ...m, on: Uint8Array.from(d, (v) => (v > -by * S ? 1 : 0)) };
    }
    const pad = Math.ceil(by * S) + 2;
    const w = m.w + pad * 2;
    const h = m.h + pad * 2;
    const on = new Uint8Array(w * h);
    for (let j = 0; j < m.h; j++) on.set(m.on.subarray(j * m.w, (j + 1) * m.w), (j + pad) * w + pad);
    const d = distance(on, w, h, 1);
    return this.crop({ x: m.x - pad, y: m.y - pad, w, h, on: Uint8Array.from(d, (v) => (v <= by * S ? 1 : 0)) });
  }

  private crop(m: Mask): Mask {
    const x = Math.max(0, m.x);
    const y = Math.max(0, m.y);
    const w = Math.min(this.size, m.x + m.w) - x;
    const h = Math.min(this.size, m.y + m.h) - y;
    if (x === m.x && y === m.y && w === m.w && h === m.h) return m;
    const on = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) on.set(m.on.subarray((j + y - m.y) * m.w + x - m.x, (j + y - m.y) * m.w + x - m.x + w), j * w);
    return { x, y, w, h, on };
  }

  /** Põe uma peça: a sombra dela no que já está pintado e, por cima, ela mesma sob a luz. */
  put(m: Mask, bezel: Bezel, material: Material, shadow = 0.6): this {
    const S = this.scale;
    if (shadow) this.shade(m, shadow);
    const { w, h } = m;
    const d = distance(m.on, w, h, 0);
    let deepest = 0;
    for (const v of d) if (v > deepest) deepest = v;
    deepest /= S;
    const z = new Float32Array(w * h);
    for (let k = 0; k < z.length; k++) {
      if (!m.on[k]) continue;
      const t = clamp(d[k]! / S / Math.min(bezel.width, deepest));
      z[k] = bezel.height * (bezel.form === 'tube' ? Math.sqrt(1 - (1 - t) ** 2) : t);
    }
    const soft = (bezel.soft ?? 0.45) * S;
    blur(z, w, h, soft);
    if (bezel.bump) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (m.on[j * w + i]) z[j * w + i]! += bezel.bump((i + m.x + 0.5) / S - MARGIN, (j + m.y + 0.5) / S - MARGIN, d[j * w + i]! / S);
    }
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const k = j * w + i;
        if (!m.on[k]) continue;
        const get = (a: number, b: number): number => (a < 0 || b < 0 || a >= w || b >= h || !m.on[b * w + a] ? z[k]! : z[b * w + a]!);
        const x = (i + m.x + 0.5) / S - MARGIN;
        const y = (j + m.y + 0.5) / S - MARGIN;
        // Um nada de curvatura da peça inteira: sem ele, o plano reflete uma cor só.
        let nx = -(get(i + 1, j) - get(i - 1, j)) * 0.5 * S + (x - 120) * 0.0016;
        let ny = -(get(i, j + 1) - get(i, j - 1)) * 0.5 * S + (y - 120) * 0.0016;
        const len = Math.hypot(nx, ny, 1);
        nx /= len;
        ny /= len;
        const nz = 1 / len;
        const env = studio(2 * nz * nx, 2 * nz * ny, 2 * nz * nz - 1);
        const c = material({ x, y, nx, ny, nz, inside: d[k]! / S, deepest, env });
        const o = (j + m.y) * this.size + i + m.x;
        this.rgb[o * 3] = c[0];
        this.rgb[o * 3 + 1] = c[1];
        this.rgb[o * 3 + 2] = c[2];
        this.alpha[o] = 1;
      }
    }
    return this;
  }

  /** A sombra de uma peça no que está atrás (só no que já foi pintado). */
  shade(m: Mask, strength: number, reach = 2.4): void {
    const S = this.scale;
    const pad = Math.ceil(reach * S * 2.5);
    const w = m.w + pad * 2;
    const h = m.h + pad * 2;
    const a = new Float32Array(w * h);
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) a[(j + pad) * w + i + pad] = m.on[j * m.w + i]!;
    blur(a, w, h, reach * S);
    const [dx, dy] = [Math.round(0.9 * S), Math.round(1.8 * S)];
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const x = i + m.x - pad + dx;
        const y = j + m.y - pad + dy;
        if (x < 0 || y < 0 || x >= this.size || y >= this.size) continue;
        const o = y * this.size + x;
        if (!this.alpha[o]) continue;
        const k = 1 - strength * Math.min(1, a[j * w + i]! * 1.25);
        this.rgb[o * 3]! *= k;
        this.rgb[o * 3 + 1]! *= k;
        this.rgb[o * 3 + 2]! *= k;
      }
    }
  }

  /** Um brilho de quatro pontas, só luz somada ao que está pintado. */
  glint(cx: number, cy: number, r: number, power = 1): this {
    const S = this.scale;
    for (let j = Math.floor((cy - r + MARGIN) * S); j < (cy + r + MARGIN) * S; j++) {
      for (let i = Math.floor((cx - r + MARGIN) * S); i < (cx + r + MARGIN) * S; i++) {
        if (i < 0 || j < 0 || i >= this.size || j >= this.size) continue;
        const o = j * this.size + i;
        if (!this.alpha[o]) continue;
        const x = Math.abs((i + 0.5) / S - MARGIN - cx) / r;
        const y = Math.abs((j + 0.5) / S - MARGIN - cy) / r;
        const l = power * clamp(0.035 / (x * y * 14 + (x + y) * 0.16 + 0.012) - 0.1) * step(1, 0.55, Math.max(x, y));
        for (let k = 0; k < 3; k++) this.rgb[o * 3 + k] = this.rgb[o * 3 + k]! + (255 - this.rgb[o * 3 + k]!) * clamp(l);
      }
    }
    return this;
  }

  /** O contorno de tinta em volta de tudo, como nas outras peças do jogo: é ele que separa a insígnia do feltro verde e do rosa. */
  outline(width: number, color: Rgb): this {
    const m: Mask = { x: 0, y: 0, w: this.size, h: this.size, on: Uint8Array.from(this.alpha, (v) => (v ? 1 : 0)) };
    const d = distance(m.on, m.w, m.h, 1);
    for (let k = 0; k < d.length; k++) {
      if (this.alpha[k] || d[k]! > width * this.scale) continue;
      this.rgb.set(color, k * 3);
      this.alpha[k] = 1;
    }
    return this;
  }

  /** A imagem final, com `side` pontos de lado, reduzida por média (é a suavização das bordas). */
  export(side: number): Uint8Array {
    const n = this.size / side;
    const out = new Uint8Array(side * side * 4);
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        let [r, g, b, a, c] = [0, 0, 0, 0, 0];
        for (let y = Math.floor(j * n); y < Math.floor((j + 1) * n); y++) {
          for (let x = Math.floor(i * n); x < Math.floor((i + 1) * n); x++) {
            const o = y * this.size + x;
            c++;
            if (!this.alpha[o]) continue;
            a++;
            // A média é da luz, e não do número da cor: senão as bordas escurecem.
            r += this.rgb[o * 3]! ** 2.2;
            g += this.rgb[o * 3 + 1]! ** 2.2;
            b += this.rgb[o * 3 + 2]! ** 2.2;
          }
        }
        const o = (j * side + i) * 4;
        if (!a) continue;
        out[o] = clamp((r / a) ** (1 / 2.2), 0, 255);
        out[o + 1] = clamp((g / a) ** (1 / 2.2), 0, 255);
        out[o + 2] = clamp((b / a) ** (1 / 2.2), 0, 255);
        out[o + 3] = (a / c) * 255;
      }
    }
    return out;
  }
}

/** A distância de cada ponto `1` (ou `0`, com `to` = 1) até o ponto mais perto do outro tipo (Felzenszwalb e Huttenlocher). */
function distance(on: Uint8Array, w: number, h: number, to: 0 | 1): Float32Array {
  const INF = 1e12;
  const g = new Float64Array(w * h);
  for (let k = 0; k < g.length; k++) g[k] = on[k] === to ? 0 : INF;
  const n = Math.max(w, h) + 2;
  const fn = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  // Fora da caixa conta como vazio: a borda da máscara é borda da peça.
  const pass = (len: number, get: (i: number) => number, set: (i: number, d: number) => void): void => {
    const pad = to === 0 ? 1 : 0;
    const m = len + pad * 2;
    for (let i = 0; i < m; i++) fn[i] = pad && (i === 0 || i === m - 1) ? 0 : get(i - pad);
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < m; q++) {
      let s = (fn[q]! + q * q - (fn[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!);
      while (s <= z[k]!) {
        k--;
        s = (fn[q]! + q * q - (fn[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!);
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < m; q++) {
      while (z[k + 1]! < q) k++;
      if (q >= pad && q < len + pad) set(q - pad, (q - v[k]!) ** 2 + fn[v[k]!]!);
    }
  };
  for (let i = 0; i < w; i++) pass(h, (j) => g[j * w + i]!, (j, d) => { g[j * w + i] = d; });
  for (let j = 0; j < h; j++) { const row = g.slice(j * w, (j + 1) * w); pass(w, (i) => row[i]!, (i, d) => { g[j * w + i] = d; }); }
  return Float32Array.from(g, Math.sqrt);
}

/** Três médias corridas: perto o bastante de um desfoque gaussiano. */
function blur(a: Float32Array, w: number, h: number, sigma: number): void {
  const r = Math.max(0, Math.round(sigma * 0.95));
  if (!r) return;
  const tmp = new Float32Array(a.length);
  const run = (src: Float32Array, dst: Float32Array, len: number, lines: number, stride: number, hop: number): void => {
    for (let l = 0; l < lines; l++) {
      const o = l * hop;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += src[o + clamp(i, 0, len - 1) * stride]!;
      for (let i = 0; i < len; i++) {
        dst[o + i * stride] = sum / (r * 2 + 1);
        sum += src[o + Math.min(len - 1, i + r + 1) * stride]! - src[o + Math.max(0, i - r) * stride]!;
      }
    }
  };
  for (let k = 0; k < 3; k++) {
    run(a, tmp, w, h, 1, w);
    run(tmp, a, h, w, w, 1);
  }
}

// ----- Os materiais -----

const metal = (stops: readonly (readonly [number, string])[], grain = 0.05): Material => {
  const r = ramp(stops);
  return (h) => r(h.env + (noise(h.x * 3.1, h.y * 3.1) - 0.5) * grain);
};
export const GOLD = metal([[0, '#241002'], [0.24, '#7a4508'], [0.46, '#cf9226'], [0.68, '#fbd062'], [0.86, '#fff0b4'], [1.05, '#fffdf2']]);
export const OLD_GOLD = metal([[0, '#1c0d03'], [0.24, '#5c360c'], [0.46, '#a67326'], [0.7, '#dcae56'], [0.9, '#f8e2a6'], [1.05, '#fff8e2']]);
export const BRONZE = metal([[0, '#1a0a04'], [0.24, '#562b12'], [0.46, '#a05e30'], [0.7, '#dc9a64'], [0.9, '#f8d3ac'], [1.05, '#fff2e2']]);
export const STEEL = metal([[0, '#0a0d13'], [0.24, '#36404f'], [0.46, '#7d8a9d'], [0.7, '#bfcad9'], [0.9, '#eef4fb'], [1.05, '#ffffff']]);
export const SILVER = metal([[0, '#16151c'], [0.24, '#5a5b6a'], [0.46, '#a9acbb'], [0.7, '#dfe2ec'], [0.9, '#fbfcff'], [1.05, '#ffffff']]);
export const ROSE_GOLD = metal([[0, '#280b08'], [0.24, '#87402f'], [0.46, '#d58a70'], [0.68, '#f9c0a4'], [0.88, '#ffe8da'], [1.05, '#fffaf6']]);
export const JET = metal([[0, '#030304'], [0.3, '#101015'], [0.55, '#25252e'], [0.8, '#6a6c80'], [1.05, '#f2f4ff']], 0.02);

/** Esmalte: a cor vista por dentro do vidro, com o guilhochê (raios gravados no metal de baixo) e a luz da janela por cima. */
export const enamel = (dark: string, mid: string, light: string, carve: (x: number, y: number) => number = () => 0.5): Material => {
  const r = ramp([[0, dark], [0.5, mid], [1, light]]);
  return (h) => {
    const lit = 0.46 - h.ny * 0.62 - h.nx * 0.34 + (carve(h.x, h.y) - 0.5) * 0.52;
    const c = r(clamp(lit));
    const gloss = step(0.84, 1.12, h.env) * 0.62;
    return [c[0] + (255 - c[0]) * gloss, c[1] + (255 - c[1]) * gloss, c[2] + (255 - c[2]) * gloss];
  };
};
/** Raios gravados em volta do centro, com o cruzado fino das ondas. */
export const rays = (count: number, wave = 0): ((x: number, y: number) => number) => (x, y) => {
  const a = Math.atan2(y - 120, x - 120);
  const r = Math.hypot(x - 120, y - 120);
  return 0.5 + 0.5 * Math.cos(a * count + (wave ? Math.sin(r * wave) * 1.6 : 0));
};

/** Pedra lapidada: a mesa no meio, a coroa de facetas em volta, o fogo que sai do lado oposto à luz. */
export const stone = (cx: number, cy: number, size: number, colors: readonly [string, string, string, string], facets = 8): Material => {
  const r = ramp([[0, colors[0]], [0.36, colors[1]], [0.7, colors[2]], [1, colors[3]], [1.2, '#ffffff']]);
  return (h) => {
    const [x, y] = [(h.x - cx) / size, (h.y - cy) / size];
    const a = (Math.atan2(y, x) / TAU) * facets;
    const deep = h.inside / h.deepest;
    const zone = deep > 0.56 ? 2 : deep > 0.28 ? 1 : 0;
    const cut = Math.floor(a + (zone === 1 ? 0.5 : 0) + facets);
    const side = zone === 2 ? 0 : (((cut + (zone === 1 ? 0 : 0.5)) % facets) / facets) * TAU;
    const facing = zone === 2 ? 0 : Math.cos(side) * -0.5 + Math.sin(side) * -0.68;
    const fire = step(-0.7, 0.95, x * 0.5 + y * 0.75);
    let l = 0.2 + fire * 0.42 + (zone === 2 ? 0.05 : facing * (zone ? 0.2 : 0.34)) + (hash(cut * 7 + zone, facets) - 0.5) * 0.26;
    if (zone === 2) l += 0.2 * step(0.1, -0.1, Math.abs(x + y * 0.5 - 0.12) - 0.1);
    l += 1.1 * step(0.2, 0.06, Math.hypot((x + 0.34) * 0.8, (y + 0.4) * 1.3));
    return r(clamp(l, 0, 1.2));
  };
};
export const RUBY = ['#2c0008', '#96001c', '#ee1b40', '#ff94a0'] as const;
export const SAPPHIRE = ['#020a30', '#0b2f94', '#2f74f0', '#a4d0ff'] as const;
export const EMERALD = ['#00200f', '#00643a', '#17b56c', '#a2f5c8'] as const;
export const AMETHYST = ['#18042e', '#54188c', '#a04be6', '#e4bdff'] as const;
export const DIAMOND = ['#3c4a66', '#93a6c8', '#e2ecff', '#ffffff'] as const;

export const PEARL: Material = (h) => {
  const lit = clamp(0.42 - h.ny * 0.5 - h.nx * 0.3 + h.nz * 0.2);
  const [r, g, b] = ramp([[0, '#5d4b52'], [0.4, '#b9a7ac'], [0.7, '#efe5e0'], [1, '#ffffff']])(lit + 0.22 * step(0.8, 1.05, h.env));
  const sheen = step(0.75, 0.2, h.nz) * 14;
  return [r + sheen, g, b + sheen * 0.8];
};
/** Couro: fosco, com grão e poros. */
export const leather = (dark: string, mid: string, light: string): Material => {
  const r = ramp([[0, dark], [0.5, mid], [1, light]]);
  return (h) => r(clamp(0.42 - h.ny * 0.62 - h.nx * 0.36 + (noise(h.x * 0.9, h.y * 0.9) - 0.5) * 0.22 + (noise(h.x * 2.6, h.y * 2.6) - 0.5) * 0.2 + 0.25 * step(0.8, 1.1, h.env)));
};
/** Veludo: escuro de frente e claro de lado, ao contrário do metal. */
export const velvet = (dark: string, mid: string, light: string): Material => {
  const r = ramp([[0, dark], [0.5, mid], [1, light]]);
  return (h) => r(clamp(0.2 + (1 - h.nz) * 0.85 - h.ny * 0.42 - h.nx * 0.26 + (noise(h.x * 4, h.y * 4) - 0.5) * 0.1));
};
/** Papel de seda pintado: quase chapado, com a luz só na dobra. */
export const paper = (dark: string, mid: string, light: string): Material => {
  const c = ramp([[0, dark], [0.45, mid], [0.8, light], [1.05, '#fffdf4']]);
  return (h) => c(Math.min(1, Math.max(0, 0.5 - h.ny * 0.42 - h.nx * 0.3 + (noise(h.x * 0.7, h.y * 0.7) - 0.5) * 0.1)));
};
export const flat = (color: string): Material => { const c = hex(color); return () => c; };

/** Um PNG de 8 bits com transparência. */
export function png(rgba: Uint8Array, side: number): Buffer {
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer): number => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(side, 0);
  head.writeUInt32BE(side, 4);
  head.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc((side * 4 + 1) * side);
  for (let j = 0; j < side; j++) Buffer.from(rgba.buffer, j * side * 4, side * 4).copy(raw, j * (side * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
