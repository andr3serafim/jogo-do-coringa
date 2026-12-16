// O voo da numérica do Equipar (2026-12-15; em curva, como a revelação do oponente, desde 2026-12-16): o toque marca de onde a carta sai,
// e uma cópia fixa voa dali até a vaga, fora dos campos que rolam; a carta de verdade fica invisível só durante o voo e solta a poeira no
// pouso.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REVEAL } from '../../src/model/table-motion.ts';
import { EQUIP_FLIGHT_TOTAL_MS, flyFromTakeoff, markTakeoff, resetTakeoffs } from '../../src/ui/table/equip-takeoff.ts';

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height }) as DOMRect;

interface FakeAnimation {
  onfinish: (() => void) | null;
  oncancel: (() => void) | null;
  cancel(): void;
}

describe('o voo da numérica do Equipar', () => {
  let landed: HTMLElement;
  let calls: Array<{ el: Element; frames: Keyframe[]; options: KeyframeAnimationOptions; animation: FakeAnimation }>;
  const original = Element.prototype.animate;
  beforeEach(() => {
    resetTakeoffs();
    vi.useFakeTimers();
    document.body.innerHTML = '<ul data-step="cartas"><li><button data-card-id="c1">10</button></li></ul><div data-fileira><span data-card-id="c1" id="carta"><b data-card-id="c1">10</b></span></div>';
    document.querySelector('[data-step] [data-card-id]')!.getBoundingClientRect = () => rect(400, 600, 80, 112);
    landed = document.querySelector('[data-fileira] > [data-card-id]')!;
    landed.getBoundingClientRect = () => rect(40, 400, 40, 56);
    calls = [];
    Element.prototype.animate = function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
      const animation: FakeAnimation = { onfinish: null, oncancel: null, cancel() {} };
      calls.push({ el: this, frames, options, animation });
      return animation as unknown as Animation;
    } as Element['animate'];
  });
  afterEach(() => {
    Element.prototype.animate = original;
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('uma cópia fixa, sem o id da carta, sai do painel em curva, assenta na vaga, e a carta reaparece com a poeira', () => {
    const dust = vi.fn();
    markTakeoff('c1');
    flyFromTakeoff('c1', landed, false, dust);
    expect(calls).toHaveLength(2);
    const [flight, settle] = calls;
    const el = flight!.el as HTMLElement;
    expect(el).toHaveAttribute('data-voo-equipar');
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el.parentElement).toBe(document.body);
    expect(el.style.position).toBe('fixed');
    // Do tamanho da vaga, centrada na carta do painel (440, 656), e com o dobro do tamanho na partida.
    expect([el.style.left, el.style.top, el.style.width]).toEqual(['420px', '628px', '40px']);
    expect(el.hasAttribute('data-card-id') || el.querySelector('[data-card-id], [id]') !== null).toBe(false);
    expect(flight!.frames[0]).toMatchObject({ transform: 'translate(0px, 0px) rotate(0deg) scale(2)' });
    expect(flight!.frames.at(-1)?.transform).toBe('translate(-380px, -228px) rotate(0deg) scale(1)');
    // A curva tomba no caminho e o anel de ouro aparece no ar.
    expect(flight!.frames.some((frame) => /rotate\(-[1-9]/.test(String(frame.transform)))).toBe(true);
    expect(flight!.options).toMatchObject({ duration: REVEAL.flightMs, delay: REVEAL.liftAtMs });
    expect(settle!.frames[0]).toEqual({ transform: 'translate(-380.0px, -228.0px) scale(1.06, 0.9)' });
    expect(settle!.options).toMatchObject({ duration: REVEAL.settleMs, delay: REVEAL.liftAtMs + REVEAL.flightMs });
    expect(landed.style.visibility).toBe('hidden');
    settle!.animation.onfinish?.();
    expect(document.querySelector('[data-voo-equipar]')).toBeNull();
    expect(landed.style.visibility).toBe('');
    expect(dust).toHaveBeenCalledTimes(1);
  });

  it('sem o fim da animação, a carta aparece no fim do tempo do voo, uma vez só', () => {
    const dust = vi.fn();
    markTakeoff('c1');
    flyFromTakeoff('c1', landed, false, dust);
    vi.advanceTimersByTime(EQUIP_FLIGHT_TOTAL_MS + 100);
    calls[1]!.animation.onfinish?.();
    expect(document.querySelector('[data-voo-equipar]')).toBeNull();
    expect(landed.style.visibility).toBe('');
    expect(dust).toHaveBeenCalledTimes(1);
  });

  it('voa uma vez só: a carta que volta a desenhar não voa de novo', () => {
    markTakeoff('c1');
    flyFromTakeoff('c1', landed, false);
    flyFromTakeoff('c1', landed, false);
    expect(calls).toHaveLength(2);
  });

  it('com movimento reduzido, ou sem toque antes, não voa', () => {
    markTakeoff('c1');
    flyFromTakeoff('c1', landed, true);
    flyFromTakeoff('c1', landed, false);
    expect(calls).toHaveLength(0);
    expect(landed.style.visibility).toBe('');
  });
});
