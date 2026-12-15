// O voo da numérica do Equipar (2026-12-15): o toque marca de onde a carta sai, e a cópia na fileira parte dali até a vaga.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TABLE_MOTION } from '../../src/model/table-motion.ts';
import { flyFromTakeoff, markTakeoff, resetTakeoffs } from '../../src/ui/table/equip-takeoff.ts';

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height }) as DOMRect;

describe('o voo da numérica do Equipar', () => {
  let landed: HTMLElement;
  let animate: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    resetTakeoffs();
    document.body.innerHTML = '<ul data-step="cartas"><li><button data-card-id="c1">10</button></li></ul><div data-fileira><span data-card-id="c1"></span></div>';
    document.querySelector('[data-step] [data-card-id]')!.getBoundingClientRect = () => rect(400, 600, 80, 112);
    landed = document.querySelector('[data-fileira] [data-card-id]')!;
    landed.getBoundingClientRect = () => rect(40, 400, 40, 56);
    animate = vi.fn();
    landed.animate = animate as unknown as HTMLElement['animate'];
  });
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('parte do painel, do tamanho de lá, e assenta na vaga no tempo do voo', () => {
    markTakeoff('c1');
    flyFromTakeoff('c1', landed, false);
    expect(animate).toHaveBeenCalledTimes(1);
    const [frames, options] = animate.mock.calls[0]!;
    expect(frames[0]).toEqual({ translate: '380px 228px', scale: '2' });
    expect(frames.at(-1)).toEqual({ translate: '0 0', scale: '1' });
    expect(options.duration).toBe(TABLE_MOTION.equipFlightMs);
  });

  it('voa uma vez só: a carta que volta a desenhar não voa de novo', () => {
    markTakeoff('c1');
    flyFromTakeoff('c1', landed, false);
    flyFromTakeoff('c1', landed, false);
    expect(animate).toHaveBeenCalledTimes(1);
  });

  it('com movimento reduzido, ou sem toque antes, não voa', () => {
    markTakeoff('c1');
    flyFromTakeoff('c1', landed, true);
    flyFromTakeoff('c1', landed, false);
    expect(animate).not.toHaveBeenCalled();
  });
});
