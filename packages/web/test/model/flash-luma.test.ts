// A medida da luminância dos quadros do MP4 (spec 2026-12-09 §7): cada quadro chega do `ffmpeg` em 48 × 48, rgb24 (3 bytes por
// pixel, sRGB). A luminância relativa é a das WCAG (sRGB linearizado); o negativo é o do `invert(1)` do palco, byte a byte.
import { describe, expect, it } from 'vitest';
import { CURTAIN } from '../../art/juizo-final/flash-gate.ts';
import { frameLuma, LUMA_SIZE } from '../../art/juizo-final/luma.ts';

/** Um quadro 48 × 48 em que cada pixel tem a cor que `colorAt(x, y)` dá. */
function frame(colorAt: (x: number, y: number) => readonly [number, number, number]): Uint8Array {
  const rgb = new Uint8Array(LUMA_SIZE * LUMA_SIZE * 3);
  for (let y = 0; y < LUMA_SIZE; y++) {
    for (let x = 0; x < LUMA_SIZE; x++) {
      rgb.set(colorAt(x, y), (y * LUMA_SIZE + x) * 3);
    }
  }
  return rgb;
}

const WHITE = [255, 255, 255] as const;
const BLACK = [0, 0, 0] as const;

describe('a luminância de um quadro do vídeo', () => {
  it('branco: a tela toda acesa, e o negativo apagado', () => {
    const { plain, inverted } = frameLuma(frame(() => WHITE));
    expect(plain.whole).toBeCloseTo(1, 5);
    expect(inverted.whole).toBeCloseTo(0, 5);
    expect(plain.cells).toHaveLength(9);
    plain.cells.forEach((cell) => expect(cell).toBeCloseTo(1, 5));
  });

  it('preto: o contrário', () => {
    const { plain, inverted } = frameLuma(frame(() => BLACK));
    expect(plain.whole).toBeCloseTo(0, 5);
    expect(inverted.whole).toBeCloseTo(1, 5);
  });

  it('só o canto de cima à esquerda branco acende só a primeira célula, e a tela toda em um nono', () => {
    const third = LUMA_SIZE / 3;
    const { plain, inverted } = frameLuma(frame((x, y) => (x < third && y < third ? WHITE : BLACK)));
    expect(plain.cells[0]).toBeCloseTo(1, 5);
    plain.cells.slice(1).forEach((cell) => expect(cell).toBeCloseTo(0, 5));
    expect(plain.whole).toBeCloseTo(1 / 9, 5);
    expect(inverted.cells[0]).toBeCloseTo(0, 5);
    expect(inverted.cells[8]).toBeCloseTo(1, 5);
  });

  it('o cinza médio é linearizado (sRGB), e o negativo é o byte invertido linearizado, não 1 menos a luminância', () => {
    // 128 em sRGB é ~0,216 de luminância; o negativo (127) é ~0,212. Com "1 − luminância", o negativo daria ~0,784.
    const { plain, inverted } = frameLuma(frame(() => [128, 128, 128]));
    expect(plain.whole).toBeCloseTo(0.2158, 3);
    expect(inverted.whole).toBeCloseTo(0.2122, 3);
  });

  it('pesa as cores como as WCAG: o verde acende mais que o vermelho, e o vermelho mais que o azul', () => {
    const red = frameLuma(frame(() => [255, 0, 0])).plain.whole;
    const green = frameLuma(frame(() => [0, 255, 0])).plain.whole;
    const blue = frameLuma(frame(() => [0, 0, 255])).plain.whole;
    expect(red).toBeCloseTo(0.2126, 4);
    expect(green).toBeCloseTo(0.7152, 4);
    expect(blue).toBeCloseTo(0.0722, 4);
  });

  it('a cortina do portão é a tinta do jogo (#17120f) medida como um quadro do vídeo', () => {
    const { plain } = frameLuma(frame(() => [0x17, 0x12, 0x0f]));
    expect(CURTAIN.whole).toBeCloseTo(plain.whole, 4);
    CURTAIN.cells.forEach((cell) => expect(cell).toBeCloseTo(plain.whole, 4));
  });

  it('recusa um quadro do tamanho errado (o `ffmpeg` não escalou para 48 × 48)', () => {
    expect(() => frameLuma(new Uint8Array(10))).toThrow(/48/);
  });
});
