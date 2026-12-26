/**
 * Tecido pintado ponto a ponto: o pano é um relevo de pregas, a luz cai nele, o fundo da prega escurece e a luz de trás atravessa a beira fina.
 */
import { f } from './lib.ts';
import { hexOf, type Vec } from './pelo.ts';
import { fbm, type Sun } from './natureza.ts';

export type Box = readonly [number, number, number, number];
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const unit = (v: Vec): Vec => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Pinta uma área em corridas da mesma cor. `at` devolve a cor linear do ponto, ou nada onde não há peça; `haze` é o id do desfoque que junta tudo. */
export function dots(o: { box: Box; step?: number; haze: string; tones?: number; at: (x: number, y: number) => Vec | undefined }): string {
  const step = o.step ?? 1.3;
  const q = o.tones ?? 6;
  const runs = new Map<string, string>();
  for (let y = o.box[1], row = 0; y <= o.box[3]; y += step * 0.87, row++) {
    let [run, x0, x1] = ['', 0, 0];
    const flush = (): void => {
      if (run) runs.set(run, (runs.get(run) ?? '') + `M${f(x0)} ${f(y)}h${f(x1 - x0)}`);
      run = '';
    };
    for (let x = o.box[0] + (row % 2 ? step / 2 : 0); x <= o.box[2]; x += step) {
      const v = o.at(x, y);
      const c = v ? hexOf(v).replace(/[0-9a-f]{2}/g, (h) => Math.min(255, Math.round(Number.parseInt(h, 16) / q) * q).toString(16).padStart(2, '0')) : '';
      if (c !== run) flush();
      if (c && !run) [run, x0] = [c, x];
      x1 = x;
    }
    flush();
  }
  return `<g fill="none" stroke-linecap="round" stroke-width="${f(step * 1.7)}" filter="url(#${o.haze})">${[...runs].map(([c, d]) => `<path d="${d}" stroke="${c}"/>`).join('')}</g>`;
}

export interface Drape {
  id: string;
  /** O contorno do pano. */
  d: string;
  box: Box;
  /** A altura das pregas. */
  height: (x: number, y: number) => number;
  lamps: readonly Sun[];
  ambient: Vec;
  tint: (x: number, y: number) => Vec;
  /** A luz de trás que atravessa o pano, ponto a ponto. */
  through?: (x: number, y: number) => Vec;
  seed?: number;
  step?: number;
  haze: string;
}

/** Um pano em pregas: a luz cai no relevo delas, o fundo da prega escurece e a trama aparece de leve. */
export function drape(o: Drape): { defs: string; body: string } {
  const weave = fbm((o.seed ?? 1) + 77, 3);
  const at = (x: number, y: number): Vec => {
    const k = 1;
    const z = o.height(x, y);
    const n = unit([-(o.height(x + k, y) - o.height(x - k, y)) / (2 * k), -(o.height(x, y + k) - o.height(x, y - k)) / (2 * k), 1]);
    // O fundo da prega: mais baixo que os vizinhos.
    const pit = clamp(((o.height(x + 6, y) + o.height(x - 6, y)) / 2 - z) / 5);
    const t = o.tint(x, y);
    const c = o.ambient.map((a) => a * (0.5 + 0.5 * n[2])) as unknown as [number, number, number];
    for (const s of o.lamps) {
      const to: Vec = s.at ? [s.at[0] - x, s.at[1] - y, s.at[2] - z] : s.dir!;
      const d = Math.hypot(...to) || 1;
      const lit = clamp((n[0] * to[0] + n[1] * to[1] + n[2] * to[2]) / d + 0.15) / 1.15;
      const near = s.at ? 1 / (1 + (d / (s.reach ?? 80)) ** 2) : 1;
      for (let i = 0; i < 3; i++) c[i]! += s.color[i]! * lit * near;
    }
    const v = (1 - 0.72 * pit) * (1 + weave(x / 2.2, y / 7) * 0.22);
    const th = o.through?.(x, y) ?? [0, 0, 0];
    return [0, 1, 2].map((i) => t[i]! * c[i]! * v + th[i]!) as unknown as Vec;
  };
  return { defs: `<clipPath id="${o.id}"><path d="${o.d}"/></clipPath>`, body: `<g clip-path="url(#${o.id})">${dots({ box: o.box, step: o.step ?? 1.5, haze: o.haze, at })}</g>` };
}
