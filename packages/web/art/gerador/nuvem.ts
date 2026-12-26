/**
 * Nuvem com volume, pintada ponto a ponto pela luz. Um banco de nuvens é um monte de bolas de tamanhos variados, amassadas por ruído: cada ponto
 * tem altura e inclinação, recebe o sol pela frente e, na beira fina, deixa passar o sol que está atrás. Nada de contorno nem de bolha de círculo.
 */
import { between, f, rng } from './lib.ts';
import { fbm, type Sun } from './natureza.ts';
import { hexOf, type Vec } from './pelo.ts';

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** Uma bola da nuvem: centro e raio. */
export type Puff = readonly [number, number, number];

/** Um banco de nuvens: morros de tamanhos desiguais ao longo de `y(x)`, com bolas menores em volta do alto de cada um. */
export function bank(seed: number, y: (x: number) => number, o: { from?: number; to?: number; rmin: number; rmax: number; heap?: number }): Puff[] {
  const r = rng(seed);
  const out: Puff[] = [];
  let x = o.from ?? -20;
  const end = o.to ?? 320;
  while (x < end) {
    // O tamanho sai enviesado: muitos pequenos e alguns grandes.
    const R = o.rmin + (o.rmax - o.rmin) * r() ** 1.8;
    const base = y(x);
    out.push([x, base + R * 0.35, R]);
    const n = Math.round((o.heap ?? 5) * (0.5 + R / o.rmax));
    for (let i = 0; i < n; i++) {
      const a = between(r, -2.9, -0.24);
      const q = R * between(r, 0.3, 0.6);
      out.push([x + Math.cos(a) * R * 0.86, base + R * 0.35 + Math.sin(a) * R * 0.74, q]);
    }
    x += R * between(r, 0.7, 1.25);
  }
  return out;
}

export interface Cloud {
  seed: number;
  puffs: readonly Puff[];
  box: readonly [number, number, number, number];
  /** Abaixo desta linha a nuvem é cheia, sem buraco. */
  floor?: (x: number) => number;
  suns: readonly Sun[];
  ambient: Vec;
  tint: (x: number, y: number) => Vec;
  /** O sol que atravessa a beira fina: a cor, a espessura em que ele morre e de onde vem. */
  through?: { color: Vec; deep: number; at: readonly [number, number]; reach: number };
  /** O quanto o ruído amassa as bolas e o quanto encrespa a superfície. */
  warp?: number;
  curl?: number;
  step?: number;
  /** O id do desfoque que junta os pontos. */
  haze: string;
}

export function cloud(o: Cloud): string {
  const step = o.step ?? 1.7;
  const warp = o.warp ?? 5;
  const curl = o.curl ?? 2.6;
  const [wx, wy, big, fine] = [fbm(o.seed + 1, 3), fbm(o.seed + 2, 3), fbm(o.seed + 3, 3), fbm(o.seed + 4, 3)];
  /** A altura e a distância até a beira (positiva dentro). */
  const field = (x0: number, y0: number): [number, number] => {
    const x = x0 + wx(x0 / 15, y0 / 15) * warp * 2 + wx(x0 / 5 + 40, y0 / 5) * warp * 0.6;
    const y = y0 + wy(x0 / 15, y0 / 15) * warp * 2 + wy(x0 / 5 + 40, y0 / 5) * warp * 0.6;
    let [z, e] = [0, -9];
    for (const [px, py, r] of o.puffs) {
      const d2 = (x - px) ** 2 + (y - py) ** 2;
      if (d2 > r * r) continue;
      z = Math.max(z, Math.sqrt(r * r - d2) + r * 0.25);
      e = Math.max(e, r - Math.sqrt(d2));
    }
    if (o.floor) {
      const under = y0 - o.floor(x0);
      if (under > 0) [z, e] = [Math.max(z, 5 + under * 0.3), Math.max(e, under)];
    }
    return [z + big(x0 / 13, y0 / 11) * curl * 2 + fine(x0 / 4.6, y0 / 4) * curl * 0.7, e];
  };
  const quant = (hex: string): string => hex.replace(/[0-9a-f]{2}/g, (h) => Math.min(255, Math.round(Number.parseInt(h, 16) / 6) * 6).toString(16).padStart(2, '0'));
  const shade = (x: number, y: number, z: number, e: number): string => {
    const k = 1.6;
    const [gx, gy] = [(field(x + k, y)[0] - field(x - k, y)[0]) / (2 * k), (field(x, y + k)[0] - field(x, y - k)[0]) / (2 * k)];
    const l = Math.hypot(gx, gy, 1);
    const n: Vec = [-gx / l, -gy / l, 1 / l];
    const t = o.tint(x, y);
    const c = o.ambient.map((a) => a * (0.55 + 0.45 * n[2] - 0.25 * n[1])) as unknown as [number, number, number];
    for (const s of o.suns) {
      const to: Vec = s.at ? [s.at[0] - x, s.at[1] - y, s.at[2] - z] : s.dir!;
      const d = Math.hypot(...to) || 1;
      const lit = clamp((n[0] * to[0] + n[1] * to[1] + n[2] * to[2]) / d + 0.22) / 1.22;
      const near = s.at ? 1 / (1 + (d / (s.reach ?? 80)) ** 2) : 1;
      for (let i = 0; i < 3; i++) c[i]! += s.color[i]! * lit * near;
    }
    const thin = o.through ? Math.exp(-Math.max(0, e) / o.through.deep) / (1 + (Math.hypot(x - o.through.at[0], y - o.through.at[1]) / o.through.reach) ** 2) : 0;
    return quant(hexOf([0, 1, 2].map((i) => t[i]! * c[i]! + (o.through?.color[i] ?? 0) * thin) as unknown as Vec));
  };
  const runs = new Map<string, string>();
  let row = 0;
  for (let y = o.box[1]; y <= o.box[3]; y += step * 0.87) {
    let [run, x0, x1] = ['', 0, 0];
    const flush = (): void => {
      if (run) runs.set(run, (runs.get(run) ?? '') + `M${f(x0)} ${f(y)}h${f(x1 - x0)}`);
      run = '';
    };
    for (let x = o.box[0] + (row % 2 ? step / 2 : 0); x <= o.box[2]; x += step) {
      const [z, e] = field(x, y);
      const c = e > 0 ? shade(x, y, z, e) : '';
      if (c !== run) flush();
      if (c && !run) [run, x0] = [c, x];
      x1 = x;
    }
    flush();
    row++;
  }
  return `<g fill="none" stroke-linecap="round" stroke-width="${f(step * 1.7)}" filter="url(#${o.haze})">${[...runs].map(([c, d]) => `<path d="${d}" stroke="${c}"/>`).join('')}</g>`;
}
