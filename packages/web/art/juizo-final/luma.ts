// A luminância dos quadros do MP4 da cinemática (spec 2026-12-09 §7), para o portão de flash. Puro: roda no Node, sobre a saída do
// `ffmpeg -vf scale=48:48,format=rgb24 -f rawvideo`. A luminância relativa é a das WCAG: os bytes sRGB linearizados, pesados
// 0,2126 R + 0,7152 G + 0,0722 B. O negativo é o do `invert(1)` do palco, que troca cada byte por 255 menos ele, e só depois lineariza:
// não é 1 menos a luminância (um cinza médio invertido continua cinza médio).
import type { FrameLuma } from './flash-gate.ts';

/** O lado do quadro medido, em pixels: o `ffmpeg` escala o vídeo para 48 × 48 antes de entregar. */
export const LUMA_SIZE = 48;
const GRID = 3;
const CELL = LUMA_SIZE / GRID;

const LINEAR = Float64Array.from({ length: 256 }, (_, byte) => {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

const luminance = (r: number, g: number, b: number) => 0.2126 * LINEAR[r]! + 0.7152 * LINEAR[g]! + 0.0722 * LINEAR[b]!;

/** A média da tela toda e a de cada célula da grade 3 × 3 (em ordem de leitura), como a tela mostra e com o negativo. */
export function frameLuma(rgb: Uint8Array): { plain: FrameLuma; inverted: FrameLuma } {
  if (rgb.length !== LUMA_SIZE * LUMA_SIZE * 3) {
    throw new Error(`quadro de ${rgb.length} bytes: esperava ${LUMA_SIZE} × ${LUMA_SIZE} × 3 (rgb24)`);
  }
  const plain = new Array<number>(GRID * GRID).fill(0);
  const inverted = new Array<number>(GRID * GRID).fill(0);
  for (let y = 0; y < LUMA_SIZE; y++) {
    for (let x = 0; x < LUMA_SIZE; x++) {
      const at = (y * LUMA_SIZE + x) * 3;
      const r = rgb[at]!;
      const g = rgb[at + 1]!;
      const b = rgb[at + 2]!;
      const cell = Math.floor(y / CELL) * GRID + Math.floor(x / CELL);
      plain[cell] = plain[cell]! + luminance(r, g, b);
      inverted[cell] = inverted[cell]! + luminance(255 - r, 255 - g, 255 - b);
    }
  }
  const perCell = CELL * CELL;
  const summary = (sums: number[]): FrameLuma => {
    const cells = sums.map((sum) => sum / perCell);
    return { whole: cells.reduce((a, b) => a + b, 0) / cells.length, cells };
  };
  return { plain: summary(plain), inverted: summary(inverted) };
}
