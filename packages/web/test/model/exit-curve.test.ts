// A curva do voo da carta que sai da fileira (2026-12-11, quadro "Saída final"): descola subindo, tomba para o lado do cemitério, desce na
// pilha sem parar no meio e nunca apaga no caminho.
import { describe, expect, it } from 'vitest';
import { exitCurveFrames } from '../../src/model/exit-curve.ts';

const tilt = (frame: Keyframe) => Number(/rotate\((-?[\d.]+)deg/.exec(String(frame.transform))![1]);
const ys = (frames: Keyframe[]) => frames.map((frame) => Number(/translate\([^,]+, (-?[\d.]+)px/.exec(String(frame.transform))![1]));

describe('exitCurveFrames', () => {
  const frames = exitCurveFrames(298, -61);

  it('25 quadros, da carta no lugar até a pilha, sem giro nas pontas', () => {
    expect(frames).toHaveLength(25);
    expect(frames[0]!.transform).toBe('translate(0px, 0px) rotate(0deg) scale(1)');
    expect(frames.at(-1)!.transform).toBe('translate(298px, -61px) rotate(0deg) scale(1)');
    expect(frames.map((frame) => frame.offset)).toEqual(Array.from({ length: 25 }, (_, i) => Number((i / 24).toFixed(4))));
  });

  it('tomba 11° para o lado do cemitério: à direita, positivo; à esquerda, negativo', () => {
    expect(Math.max(...frames.map(tilt))).toBeCloseTo(11, 0);
    expect(Math.min(...exitCurveFrames(-120, 80).map(tilt))).toBeCloseTo(-11, 0);
  });

  it('sobe antes de seguir: o ponto mais alto passa acima da origem e do destino', () => {
    expect(Math.min(...ys(frames))).toBeLessThan(-61);
    expect(Math.min(...ys(exitCurveFrames(298, 117)))).toBeLessThan(0);
  });

  it('cresce até 1,12 no meio e volta, com o anel de ouro só enquanto voa', () => {
    const scales = frames.map((frame) => Number(/scale\(([\d.]+)\)/.exec(String(frame.transform))![1]));
    expect(Math.max(...scales)).toBeCloseTo(1.12, 2);
    expect(String(frames[0]!.boxShadow)).toContain('rgba(245,194,56,0)');
    expect(String(frames[12]!.boxShadow)).toContain('rgba(245,194,56,0.8)');
  });

  it('encolhe aos poucos até o tamanho da carta da pilha', () => {
    const small = exitCurveFrames(298, -61, 0.5);
    expect(small[0]!.transform).toBe('translate(0px, 0px) rotate(0deg) scale(1)');
    expect(small.at(-1)!.transform).toBe('translate(298px, -61px) rotate(0deg) scale(0.5)');
  });

  it('nunca apaga no caminho', () => {
    expect(frames.every((frame) => frame.opacity === undefined)).toBe(true);
  });
});
