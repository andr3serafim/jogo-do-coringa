/**
 * O fogo do Bestiário, pintado ponto a ponto: um campo de calor, que cada carta desenha, rasgado por um ruído esticado para cima, e a cor de
 * corpo quente (vinho, laranja, amarelo, branco). Vai em `mix-blend-mode: screen`, então o preto do campo some no fundo.
 */
import { f } from './lib.ts';
import { fbm } from './natureza.ts';

export interface Blaze {
  seed: number;
  box: readonly [number, number, number, number];
  /** O calor em cada ponto: 0 é nada, 1 é fogo cheio; acima disso, branco. */
  heat: (x: number, y: number) => number;
  step?: number;
  /** O id de um desfoque curto, em sRGB. */
  haze: string;
  /** O tamanho das línguas: largura e altura do ruído. */
  size?: readonly [number, number];
  /** O quanto o ruído rasga o campo. */
  tear?: number;
  /** Para onde as línguas sobem, em graus de inclinação por unidade de x a partir de `lean[0]`. */
  lean?: readonly [number, number];
}

const HEAT: readonly (readonly [number, readonly [number, number, number]])[] = [
  [0, [0, 0, 0]],
  [0.12, [34, 5, 2]],
  [0.28, [122, 20, 5]],
  [0.46, [214, 62, 8]],
  [0.64, [252, 128, 20]],
  [0.82, [255, 196, 70]],
  [1, [255, 236, 160]],
  [1.2, [255, 252, 232]],
];

function hot(v: number): string {
  let i = 1;
  while (i < HEAT.length - 1 && v > HEAT[i]![0]) i++;
  const [a, b] = [HEAT[i - 1]!, HEAT[i]!];
  const t = Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0])));
  return `#${[0, 1, 2].map((c) => Math.round(a[1][c]! + (b[1][c]! - a[1][c]!) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** Pinta o fogo. O resultado é um grupo com `screen`, pronto para cair sobre o fundo. */
export function blaze(o: Blaze): string {
  const step = o.step ?? 1.4;
  const [sx, sy] = o.size ?? [8, 26];
  const tear = o.tear ?? 1;
  const n = fbm(o.seed, 4);
  const w = fbm(o.seed + 9, 3);
  const levels = new Map<number, string>();
  const LV = 26;
  for (let y = o.box[1]; y <= o.box[3]; y += step) {
    for (let x = o.box[0]; x <= o.box[2]; x += step) {
      const h = o.heat(x, y);
      if (h <= 0.03) continue;
      // A dobra: o ruído lento entorta o rápido, e as línguas serpenteiam.
      const sway = w(x / (sx * 3.4), y / (sy * 1.7)) * sx * 2.2;
      const lean = o.lean ? (x - o.lean[0]) * o.lean[1] : 0;
      const u = (x + sway - lean * y * 0.01) / sx;
      const t = n(u, y / sy);
      const vein = 1 - Math.min(1, Math.abs(n(u * 1.7 + 30, y / sy + 9)) * 3.2);
      const v = h * (1 + t * 1.9 * tear) - (1 - Math.min(1, h)) * 0.34 * tear + vein ** 3 * 0.26 * h;
      const k = Math.round(Math.min(1.2, v) * LV);
      if (k < 1) continue;
      levels.set(k, (levels.get(k) ?? '') + `M${f(x)} ${f(y)}h0`);
    }
  }
  const dots = [...levels].sort((a, b) => a[0] - b[0]).map(([k, d]) => `<path d="${d}" stroke="${hot(k / LV)}"/>`);
  return `<g style="mix-blend-mode:screen"><g fill="none" stroke-linecap="round" stroke-width="${f(step * 2)}" filter="url(#${o.haze})">${dots.join('')}</g></g>`;
}
