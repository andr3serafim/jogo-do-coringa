// A vibração do aparelho (`ui/haptics.ts`): só onde o navegador a tem e com a aba à vista; um erro dele nunca chega a quem chama.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { vibrate } from '../../src/ui/haptics.ts';

/** Põe (ou tira, com `undefined`) o `navigator.vibrate`. */
function stubVibrate(fn: ((pattern: number | number[]) => boolean) | undefined) {
  Object.defineProperty(navigator, 'vibrate', { configurable: true, writable: true, value: fn });
}

function stubVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
}

afterEach(() => {
  // As propriedades próprias saem, e voltam as do protótipo (o jsdom não tem `vibrate`).
  delete (navigator as { vibrate?: unknown }).vibrate;
  delete (document as { visibilityState?: unknown }).visibilityState;
});

describe('vibrate', () => {
  it('sem navigator.vibrate, nada; com ele, o padrão passa; aba escondida, nada', () => {
    stubVisibility('visible');
    stubVibrate(undefined);
    expect(() => vibrate(15)).not.toThrow();

    const spy = vi.fn(() => true);
    stubVibrate(spy);
    vibrate(15);
    vibrate([60, 40, 90] as const);
    expect(spy.mock.calls).toEqual([[15], [[60, 40, 90]]]);

    stubVisibility('hidden');
    vibrate(15);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('o erro do navegador não chega a quem chama', () => {
    stubVisibility('visible');
    stubVibrate(() => {
      throw new Error('bloqueado');
    });
    expect(() => vibrate(8)).not.toThrow();
  });
});
