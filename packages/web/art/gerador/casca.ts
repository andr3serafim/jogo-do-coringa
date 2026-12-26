/**
 * A madeira morta do Bestiário: um galho com casca em placas compridas, separadas por fendas, e a ponta quebrada em lascas. Cada placa leva a
 * cor da luz que chega até ela (o galho é redondo), e o relevo da carta, aplicado ao grupo, dá a espessura das bordas.
 */
import { between, rng, type Pt } from './lib.ts';
import { el, f2, mix, off, ribbon, spine, type Knot } from './egito/comum.ts';

export interface Bark {
  seed: number;
  /** De onde vem a luz, em coordenadas da carta, e a altura dela sobre o papel (baixa = só a borda acende). */
  light: Pt;
  lift?: number;
  /** A cor na sombra e na luz, e a do vão entre as placas. */
  dark: string;
  lit: string;
  gap: string;
  /** Quantas fileiras de placas em volta do galho e o comprimento médio delas. */
  cols: number;
  plate: number;
  /** Os filtros de relevo da placa e do corpo do galho. */
  filter: string;
  body: string;
  /** Quanto a luz perde com a distância: o alcance, em unidades da carta. */
  reach?: number;
}

/** Quanta luz chega ao lado `side` (de -1 a 1) do galho no nó `k`. */
function lambert(k: Knot, side: number, o: Bark): number {
  const [x, y] = k.p;
  const [dx, dy, dz] = [o.light[0] - x, o.light[1] - y, o.lift ?? 30];
  const l = Math.hypot(dx, dy, dz) || 1;
  const z = Math.sqrt(Math.max(0, 1 - side * side));
  const facing = Math.max(0, (k.n[0] * side * dx + k.n[1] * side * dy + z * dz) / l);
  return facing * (1 / (1 + (l / (o.reach ?? 160)) ** 2));
}

/** Um galho de `pts[0]` (a raiz) à ponta, com a meia-largura `w(u)`. */
export function bark(pts: readonly Pt[], w: (u: number) => number, o: Bark): string {
  const r = rng(o.seed);
  const ks = spine(pts, 120);
  let total = 0;
  for (let i = 1; i < ks.length; i++) total += Math.hypot(ks[i]!.p[0] - ks[i - 1]!.p[0], ks[i]!.p[1] - ks[i - 1]!.p[1]);
  const step = total / (ks.length - 1);
  // O contorno treme: nós, calos e cicatrizes.
  const bump = Array.from({ length: 9 }, () => between(r, 0.9, 1.14));
  const wide = (u: number): number => {
    const x = u * 8;
    const i = Math.min(7, Math.floor(x));
    const t = x - i;
    return w(u) * (bump[i]! + (bump[i + 1]! - bump[i]!) * t * t * (3 - 2 * t));
  };
  let out = `<g filter="url(#${o.body})">${el(ribbon(ks, wide), `fill="${o.gap}"`)}</g>`;
  let plates = '';
  // As cristas correm o galho inteiro, ondulando juntas; as fendas de través, tortas, é que as partem em placas.
  const sway = [between(r, 0, 6), between(r, 0, 6), between(r, 0, 6)];
  const drift = (c: number, q: number): number =>
    0.16 * Math.sin(q * 0.11 + sway[0]! + c * 0.7) + 0.1 * Math.sin(q * 0.27 + sway[1]! + c * 1.9) + 0.06 * Math.sin(q * 0.61 + sway[2]! + c * 3.1);
  const half = (Math.PI * 0.5) / o.cols;
  const border = Array.from({ length: o.cols + 1 }, (_, c) => (q: number): number => (c / o.cols - 0.5) * Math.PI + (c && c < o.cols ? half * 2.2 * drift(c, q) : 0));
  for (let c = 0; c < o.cols; c++) {
    let i = 0;
    let slant = between(r, -1.6, 1.6);
    while (i < ks.length - 2) {
      const n = Math.max(3, Math.round((o.plate * between(r, 0.45, 1.7)) / step));
      const j = Math.min(ks.length - 1, i + n);
      const next = between(r, -1.8, 1.8);
      const left: Pt[] = [];
      const right: Pt[] = [];
      for (let q = i; q <= j; q++) {
        const t = (q - i) / (j - i);
        const k = ks[q]!;
        const [a, b] = [border[c]!(q), border[c + 1]!(q)];
        const inset = (b - a) * (0.07 + 0.12 * Math.max(0, 1 - Math.min(t, 1 - t) * 7) + between(r, 0, 0.05));
        const lean = slant * (1 - t) + next * t;
        left.push(off(k, Math.sin(b - inset) * wide(k.u) * 0.98, t === 0 || t === 1 ? lean : 0));
        right.push(off(k, Math.sin(a + inset) * wide(k.u) * 0.98, t === 0 || t === 1 ? -lean : 0));
      }
      const mid = ks[Math.round((i + j) / 2)]!;
      const th = (border[c]!(i) + border[c + 1]!(j)) / 2;
      const lum = lambert(mid, Math.sin(th), o) * between(r, 0.8, 1.12);
      plates += el([...left, ...right.reverse()].map(([x, y], q) => `${q ? 'L' : 'M'}${f2(x)} ${f2(y)}`).join('') + 'Z', `fill="${mix(o.dark, o.lit, lum)}"`);
      i = j;
      slant = next;
    }
  }
  out += `<g filter="url(#${o.filter})">${plates}</g>`;
  return out;
}

/** A ponta quebrada: lascas de madeira clara que saem da seção do galho, as de dentro mais compridas. */
export function splinters(pts: readonly Pt[], w: number, o: { seed: number; len: number; dark: string; lit: string; filter: string }): string {
  const r = rng(o.seed);
  const k = spine(pts, 40).at(-1)!;
  const n = 7;
  let out = '';
  for (const i of [0, 6, 1, 5, 2, 4, 3]) {
    const s = ((i + 0.5) / n - 0.5) * 2;
    const len = o.len * (1 - Math.abs(s) * 0.62) * between(r, 0.5, 1.15);
    const [a, b, c] = [off(k, (s - 0.24) * w, -3), off(k, (s + 0.24) * w, -3), off(k, s * w * between(r, 0.8, 1.2), len)];
    const m = off(k, (s + 0.12) * w, len * 0.45);
    out += el(`M${a.map(f2).join(' ')}L${c.map(f2).join(' ')}L${m.map(f2).join(' ')}L${b.map(f2).join(' ')}Z`, `fill="${mix(o.dark, o.lit, between(r, 0.2, 1))}"`);
  }
  return `<g filter="url(#${o.filter})">${out}</g>`;
}
