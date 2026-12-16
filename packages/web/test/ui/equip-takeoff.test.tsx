// O voo da numérica do Equipar (2026-12-15): o toque marca de onde a carta sai, e uma cópia fixa voa dali até a vaga, fora dos campos que
// rolam; a carta de verdade fica invisível só durante o voo.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TABLE_MOTION } from '../../src/model/table-motion.ts';
import { flyFromTakeoff, markTakeoff, resetTakeoffs } from '../../src/ui/table/equip-takeoff.ts';

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height }) as DOMRect;

describe('o voo da numérica do Equipar', () => {
  let landed: HTMLElement;
  let calls: Array<{ el: Element; frames: Keyframe[]; options: KeyframeAnimationOptions; animation: { onfinish: (() => void) | null } }>;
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
      const animation = { onfinish: null, oncancel: null };
      calls.push({ el: this, frames, options, animation });
      return animation as unknown as Animation;
    } as Element['animate'];
  });
  afterEach(() => {
    Element.prototype.animate = original;
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('uma cópia fixa, sem o id da carta, parte do painel e assenta na vaga; a carta reaparece no pouso', () => {
    markTakeoff('c1');
    flyFromTakeoff('c1', landed, false);
    expect(calls).toHaveLength(1);
    const { el, frames, options, animation } = calls[0]!;
    expect(el).toHaveAttribute('data-voo-equipar');
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el.parentElement).toBe(document.body);
    expect((el as HTMLElement).style.position).toBe('fixed');
    expect(el.hasAttribute('data-card-id') || el.querySelector('[data-card-id], [id]') !== null).toBe(false);
    expect(frames[0]).toEqual({ translate: '380px 228px', scale: '2' });
    expect(frames.at(-1)).toEqual({ translate: '0 0', scale: '1' });
    expect(options.duration).toBe(TABLE_MOTION.equipFlightMs);
    expect(landed.style.visibility).toBe('hidden');
    animation.onfinish?.();
    expect(document.querySelector('[data-voo-equipar]')).toBeNull();
    expect(landed.style.visibility).toBe('');
  });

  it('sem o fim da animação, a carta aparece no fim do tempo do voo', () => {
    markTakeoff('c1');
    flyFromTakeoff('c1', landed, false);
    vi.advanceTimersByTime(TABLE_MOTION.equipFlightMs + 100);
    expect(document.querySelector('[data-voo-equipar]')).toBeNull();
    expect(landed.style.visibility).toBe('');
  });

  it('voa uma vez só: a carta que volta a desenhar não voa de novo', () => {
    markTakeoff('c1');
    flyFromTakeoff('c1', landed, false);
    flyFromTakeoff('c1', landed, false);
    expect(calls).toHaveLength(1);
  });

  it('com movimento reduzido, ou sem toque antes, não voa', () => {
    markTakeoff('c1');
    flyFromTakeoff('c1', landed, true);
    flyFromTakeoff('c1', landed, false);
    expect(calls).toHaveLength(0);
    expect(landed.style.visibility).toBe('');
  });
});
