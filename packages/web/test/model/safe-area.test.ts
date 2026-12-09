// A área segura da cinemática (spec 2026-12-09 §5.3): o que sobra do vídeo em qualquer palco de referência, depois do `object-fit: cover`
// e das tarjas de cinema (9% em cima, 13% embaixo, `CinemaBars` em `SceneFrame.tsx`).
import { describe, expect, it } from 'vitest';
import { safeArea, visibleRect } from '../../art/juizo-final/safe-area.ts';

describe('o retângulo do vídeo à vista num palco', () => {
  it('palco mais largo que o vídeo: o cover corta em cima e embaixo, e as tarjas comem mais', () => {
    // 16:9 num ultralargo de 2,39: à vista 0,744 da altura, centrado.
    const r = visibleRect(16 / 9, 2.39);
    expect(r.left).toBeCloseTo(0, 5);
    expect(r.right).toBeCloseTo(1, 5);
    expect(r.top).toBeCloseTo(0.128 + 0.09 * 0.744, 3);
    expect(r.bottom).toBeCloseTo(0.128 + 0.87 * 0.744, 3);
  });

  it('palco mais estreito que o vídeo: o cover corta dos lados, e as tarjas ficam na altura do vídeo', () => {
    // 16:9 num tablet deitado (4:3): à vista 0,75 da largura.
    const r = visibleRect(16 / 9, 4 / 3);
    expect(r.left).toBeCloseTo(0.125, 5);
    expect(r.right).toBeCloseTo(0.875, 5);
    expect(r.top).toBeCloseTo(0.09, 5);
    expect(r.bottom).toBeCloseTo(0.87, 5);
  });
});

describe('a área segura de cada corte (o que fica à vista em todos os palcos de referência)', () => {
  it('16:9: dos lados, a do tablet deitado; em cima e embaixo, a do ultralargo', () => {
    const r = safeArea('16x9');
    expect(r.left).toBeCloseTo(0.125, 3);
    expect(r.right).toBeCloseTo(0.875, 3);
    expect(r.top).toBeCloseTo(0.195, 3);
    expect(r.bottom).toBeCloseTo(0.775, 3);
  });

  it('9:16: dos lados, a do celular mais comprido; em cima e embaixo, a do tablet em pé', () => {
    const r = safeArea('9x16');
    expect(r.left).toBeCloseTo(0.119, 3);
    expect(r.right).toBeCloseTo(0.881, 3);
    expect(r.top).toBeCloseTo(0.1925, 3);
    expect(r.bottom).toBeCloseTo(0.7775, 3);
  });
});
