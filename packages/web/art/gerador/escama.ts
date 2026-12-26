/**
 * Couro de réptil: escama por escama. No pescoço elas correm em fileiras alternadas, giram em volta do cilindro e se achatam perto da beira; na
 * barriga viram placas largas; no corpo e na cabeça seguem a direção que a carta pede. Cada escama leva a cor da luz que chega a ela, e a folga
 * entre elas é vazia: um `relief` curto por cima do grupo chanfra todas de uma vez.
 */
import { between, f, rng, type Pt } from './lib.ts';
import { off, type Knot } from './egito/comum.ts';
import { lit, type Arm, type wetLight } from './molhado.ts';
import type { Vec } from './pelo.ts';

type Light = ReturnType<typeof wetLight>;
const unit = (v: Vec): Vec => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const r1 = (n: number): number => Math.round(n * 10) / 10;
const coarse = (hex: string, q = 14): string => hex.replace(/[0-9a-f]{2}/g, (h) => Math.min(255, Math.round(Number.parseInt(h, 16) / q) * q).toString(16).padStart(2, '0'));

/** Um caminho fechado em coordenadas relativas, de uma casa: `q` marca os pontos de controle. */
function path(pts: readonly Pt[], q: readonly number[]): string {
  let [cx, cy] = [r1(pts[0]![0]), r1(pts[0]![1])];
  let d = `M${cx} ${cy}`;
  for (let i = 1; i < pts.length; i++) {
    const step = (p: Pt): string => `${r1(p[0] - cx)} ${r1(p[1] - cy)}`;
    if (q.includes(i)) {
      const [c, e] = [pts[i]!, pts[++i]!];
      d += `q${step(c)} ${step(e)}`;
      [cx, cy] = [r1(cx + r1(e[0] - cx)), r1(cy + r1(e[1] - cy))];
    } else {
      d += `l${step(pts[i]!)}`;
      [cx, cy] = [r1(cx + r1(pts[i]![0] - cx)), r1(cy + r1(pts[i]![1] - cy))];
    }
  }
  return `${d}z`.replace(/ -/g, '-').replace(/(?<![\d.])0\./g, '.');
}

/** Uma escama em volta de `x, y`: `t` aponta para a ponta livre, `a` é o meio comprimento e `b` a meia largura. */
export function scute(x: number, y: number, t: Pt, a: number, b: number): string {
  const n: Pt = [-t[1], t[0]];
  const at = (u: number, v: number): Pt => [x + t[0] * a * u + n[0] * b * v, y + t[1] * a * u + n[1] * b * v];
  return path([at(-0.1, -1), at(0.66, -0.92), at(1, 0), at(0.66, 0.92), at(-0.1, 1), at(-0.86, 0)], [1, 3]);
}

/** Junta os caminhos da mesma cor, sem perder a ordem entre as fileiras. */
export class Tiles {
  private readonly all = new Map<string, string>();
  add(color: string, d: string): void {
    this.all.set(color, (this.all.get(color) ?? '') + d);
  }
  toString(): string {
    return [...this.all].map(([c, d]) => `<path d="${d}" fill="${c}"/>`).join('');
  }
}

export interface Neck {
  arm: Arm;
  light: Light;
  /** A cor em `u` (0 na base) e no ângulo em volta do pescoço. */
  tint: (u: number, deg: number, x: number, y: number) => Vec;
  belly: Vec;
  /** Para onde a barriga olha, em graus: 0 de frente, 90 no lado `n` da espinha. */
  turn: number;
  /** A meia largura da faixa da barriga, em graus. */
  wide?: number;
  /** O tamanho da escama em `u`. */
  size: (u: number) => number;
  from?: number;
  to?: number;
  /** Onde não pintar: o que fica escondido atrás de outra peça. */
  skip?: (x: number, y: number) => boolean;
  /** O passo do arredondamento da cor (14): em couro escuro, um passo menor não deixa o matiz pular de escama para escama. */
  fine?: number;
  /** A luz lê a forma do mapa de massas (músculo), e não a de um cilindro. */
  flesh?: boolean;
  /** O quanto a cor varia de uma escama para outra, e o tamanho de cada uma: abaixo de 1 abre a folga, acima se sobrepõe (com `split`). */
  vary?: number;
  fit?: number;
  /** As fileiras ímpares numa camada à parte (`over`), por cima: com um relevo em cada uma, as escamas se sobrepõem sem se fundir. */
  split?: boolean;
}

/** Uma semente tirada do lugar da peça. */
const seedOf = (ks: readonly Knot[]): number => Math.round(ks[0]!.p[0] * 31 + ks[0]!.p[1] * 17);

/** As escamas e as placas de um pescoço. A ponta livre olha para o corpo (o começo da espinha). */
export function scaly(o: Neck): { plates: string; scales: string; over: string } {
  const tiles = new Tiles();
  const upper = o.split ? new Tiles() : tiles;
  const plates = new Tiles();
  const ks = o.arm.ks;
  const len = [0];
  for (let i = 1; i < ks.length; i++) len.push(len[i - 1]! + Math.hypot(ks[i]!.p[0] - ks[i - 1]!.p[0], ks[i]!.p[1] - ks[i - 1]!.p[1]));
  const total = len.at(-1)!;
  const knot = (s: number): Knot => {
    let j = 0;
    while (j < ks.length - 2 && len[j + 1]! < s) j++;
    const w = (s - len[j]!) / (len[j + 1]! - len[j]! || 1);
    const [a, b] = [ks[j]!, ks[j + 1]!];
    const mix = (p: Pt, q: Pt): Pt => [p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w];
    return { p: mix(a.p, b.p), t: mix(a.t, b.t), n: mix(a.n, b.n), u: a.u + (b.u - a.u) * w };
  };
  const wide = o.wide ?? 36;
  const dice = rng(seedOf(o.arm.ks));
  const fit = o.fit ?? 1;
  const rad = Math.PI / 180;
  const shade = (k: Knot, th: number, tint: Vec, tilt: number): string => {
    const w = o.arm.w(k.u);
    const [x, y] = off(k, Math.sin(th) * w * 0.94);
    const n = unit([k.n[0] * Math.sin(th) - k.t[0] * tilt, k.n[1] * Math.sin(th) - k.t[1] * tilt, Math.max(0.04, Math.cos(th))]);
    const v = o.vary ? 1 + between(dice, -o.vary, o.vary) : 1;
    return coarse(lit([tint[0] * v, tint[1] * v, tint[2] * v], o.light(x, y, o.flesh ? undefined : n), 1, 0.7), o.fine);
  };
  // ---- as costas e os lados
  let row = 0;
  for (let s = total * (o.from ?? 0); s < total * (o.to ?? 1); row++) {
    const k = knot(s);
    const size = o.size(k.u);
    const w = o.arm.w(k.u);
    const step = (size * 1.12) / w / rad;
    const [q0, q1] = [knot(Math.max(0, s - 4)), knot(Math.min(total, s + 4))];
    const bend = (q0.t[0] * q1.t[1] - q0.t[1] * q1.t[0]) / 8;
    for (let deg = -90 + (row % 2 ? step / 2 : 0); deg <= 90; deg += step) {
      if (Math.abs(deg - o.turn) < wide - step * 0.2) continue;
      const th = deg * rad;
      const tight = 1 - bend * Math.sin(th) * w;
      if (tight < 0.52 && row % 2) continue;
      const [x, y] = off(k, Math.sin(th) * w);
      if (o.skip?.(x, y)) continue;
      (row % 2 ? upper : tiles).add(shade(k, th, o.tint(k.u, deg, x, y), 0.16), scute(x, y, [-k.t[0], -k.t[1]], size * 0.71 * fit * Math.min(1.35, tight < 0.52 ? Math.max(0.4, tight * 2) : tight), Math.max(0.2, size * 0.475 * fit * Math.cos(th))));
    }
    s += size * 0.8;
  }
  // ---- as placas da barriga: arcos que dão a volta e se encostam
  const [a0, a1] = [Math.max(-90, o.turn - wide), Math.min(90, o.turn + wide)];
  for (let s = total * (o.from ?? 0); s < total * (o.to ?? 1) - 1; ) {
    const k = knot(s);
    const h = o.size(k.u) * 1.25;
    const m = knot(Math.min(total, s + h * 0.9));
    const run = (q: Knot, bulge: number): Pt[] =>
      [0, 0.25, 0.5, 0.75, 1].map((v) => {
        const th = (a0 + (a1 - a0) * v) * rad;
        const [x, y] = off(q, Math.sin(th) * o.arm.w(q.u));
        const arc = Math.sin(Math.PI * v) * bulge;
        return [x - q.t[0] * arc, y - q.t[1] * arc];
      });
    if (o.skip?.(...k.p)) {
      s += h;
      continue;
    }
    const pts = [...run(k, h * 0.5), ...run(m, h * 0.5).reverse()];
    plates.add(shade(k, Math.max(-80, Math.min(80, o.turn * 0.8)) * rad, o.belly, 0.3), path(pts, []));
    s += h;
  }
  return { plates: plates.toString(), scales: tiles.toString(), over: o.split ? upper.toString() : '' };
}

/**
 * As escamas da cabeça: fileiras alternadas do focinho à nuca, no sistema de coordenadas da própria cabeça (`to` leva um ponto dele à carta), e
 * que crescem com `size`.
 */
export function mask(o: { from: number; to: number; ys: readonly [number, number]; mid: number; size: (x: number) => number; map: (p: Pt) => Pt; where: (x: number, y: number) => boolean; light: Light; tint: (x: number, y: number) => Vec; gloss?: number; fine?: number; vary?: number; fit?: number }): string {
  const dice = rng(907);
  const fit = o.fit ?? 1;
  const tiles = new Tiles();
  let row = 0;
  for (let x = o.from; x > o.to; row++) {
    const s = o.size(x);
    const step = s * 1.12;
    const n = Math.ceil((o.ys[1] - o.ys[0]) / step);
    for (let j = -n; j <= n; j++) {
      const y = o.mid + (j + (row % 2 ? 0.5 : 0)) * step;
      if (y < o.ys[0] || y > o.ys[1]) continue;
      const [px, py] = o.map([x, y]);
      if (!o.where(px, py)) continue;
      const [b, c] = [o.map([x - 1, y]), o.map([x, y + 1])];
      const l = Math.hypot(b[0] - px, b[1] - py);
      const wide = Math.hypot(c[0] - px, c[1] - py);
      const v = o.vary ? 1 + between(dice, -o.vary, o.vary) : 1;
      const c0 = o.tint(px, py);
      tiles.add(coarse(lit([c0[0] * v, c0[1] * v, c0[2] * v], o.light(px, py), 1, o.gloss ?? 0.7), o.fine), scute(px, py, [(b[0] - px) / l, (b[1] - py) / l], s * 0.71 * fit * l, s * 0.475 * fit * wide));
    }
    x -= s * 0.8;
  }
  return tiles.toString();
}

/** A crista: espinhos deitados para trás na beira das costas (`side`: 1 no lado `n` da espinha, -1 no outro). */
export function crest(a: Arm, o: { side: number; seed: number; from?: number; to?: number; tall: (u: number) => number; gap: number }): string {
  const r = rng(o.seed);
  let d = '';
  let next = 0;
  let s = 0;
  a.ks.forEach((k, i) => {
    if (i) s += Math.hypot(k.p[0] - a.ks[i - 1]!.p[0], k.p[1] - a.ks[i - 1]!.p[1]);
    if (k.u < (o.from ?? 0.1) || k.u > (o.to ?? 0.96) || s < next) return;
    const h = o.tall(k.u) * between(r, 0.8, 1.15);
    next = s + o.gap * (0.6 + 0.4 * h / 4);
    const n: Pt = [k.n[0] * o.side, k.n[1] * o.side];
    const at = (u: number, v: number): Pt => [k.p[0] + k.t[0] * u + n[0] * v, k.p[1] + k.t[1] * u + n[1] * v];
    const w = a.w(k.u) * 0.86;
    d += `M${[at(h * 0.62, w), at(h * 0.1, w + h * 0.75), at(-h * 0.85, w + h * 1.15), at(-h * 0.5, w + h * 0.4), at(-h * 0.62, w)].map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
  });
  return d;
}
