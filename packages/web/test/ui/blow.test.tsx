// As peças do golpe na mesa (spec 2026-12-14-impacto-no-combate): as luzes da tela e as marcas no campo.
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BLOW_MS, GLOW_PEAK, STRIKE_MS, VIGNETTE_PEAK } from '../../src/model/blow-motion.ts';
import type { Shining } from '../../src/model/blow-motion.ts';
import { BlowLights } from '../../src/ui/anim/BlowLights.tsx';
import { BlowMarks } from '../../src/ui/anim/BlowMarks.tsx';
import { AnimContext, IDLE_ANIM, type BlowView } from '../../src/ui/anim/context.ts';

/** Grava as animações pedidas (o jsdom não tem `animate`). */
let calls: Array<{ el: Element; frames: Keyframe[]; options: KeyframeAnimationOptions }> = [];
const original = Element.prototype.animate;
/** O relógio parado: a luz anima a partir do `onAt` que a trava gravou, contado do `performance.now`. */
const NOW = 5_000;
beforeEach(() => {
  calls = [];
  vi.spyOn(performance, 'now').mockReturnValue(NOW);
  Element.prototype.animate = function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
    calls.push({ el: this, frames, options });
    return { cancel() {} } as Animation;
  } as Element['animate'];
});
afterEach(() => {
  vi.restoreAllMocks();
  Element.prototype.animate = original;
});

const shine = (light: Shining['light'], force: Shining['force'] = 'medio'): Shining => ({ serial: 1, light, force, defender: 'p1', onAt: NOW + BLOW_MS[light].startMs });
const peakOf = (frames: Keyframe[]) => Math.max(...frames.map((frame) => Number(frame.opacity ?? 0)));

describe('BlowLights: as luzes da tela (impacto no combate §1, §3)', () => {
  it('a vinheta do dano em você: só opacidade, com o pico do peso e a duração da tabela', () => {
    const { container } = render(<BlowLights shining={shine('vignette', 'forte')} />);
    const layer = container.querySelector('[data-luz="vinheta"]');
    expect(layer).not.toBeNull();
    expect(layer).toHaveAttribute('aria-hidden', 'true');
    const call = calls.find((c) => c.el === layer)!;
    expect(call.frames.every((frame) => Object.keys(frame).every((key) => key === 'opacity' || key === 'offset'))).toBe(true);
    expect(peakOf(call.frames)).toBe(VIGNETTE_PEAK.forte);
    expect(call.options).toMatchObject({ duration: BLOW_MS.vignette.durationMs, delay: BLOW_MS.vignette.startMs });
  });

  it('o peso muda o pico da vinheta', () => {
    const { container } = render(<BlowLights shining={shine('vignette', 'leve')} />);
    const call = calls.find((c) => c.el === container.querySelector('[data-luz]'))!;
    expect(peakOf(call.frames)).toBe(VIGNETTE_PEAK.leve);
  });

  it('o brilho azul da sua defesa', () => {
    const { container } = render(<BlowLights shining={shine('glow', null)} />);
    const layer = container.querySelector('[data-luz="brilho"]');
    expect(layer).not.toBeNull();
    const call = calls.find((c) => c.el === layer)!;
    expect(peakOf(call.frames)).toBe(GLOW_PEAK);
    expect(call.options).toMatchObject({ duration: BLOW_MS.glow.durationMs });
  });

  it('a luz que monta atrasada anima a partir do instante gravado na trava (o atraso fica negativo)', () => {
    const { container } = render(<BlowLights shining={{ ...shine('vignette'), onAt: NOW - 120 }} />);
    expect(calls.find((c) => c.el === container.querySelector('[data-luz]'))?.options).toMatchObject({ delay: -120 });
  });

  it('sem luz acesa, nada; a piscada é do campo, não da tela', () => {
    expect(render(<BlowLights shining={null} />).container.querySelector('[data-luz]')).toBeNull();
    expect(render(<BlowLights shining={shine('flash')} />).container.querySelector('[data-luz]')).toBeNull();
  });
});

describe('BlowMarks: as marcas no campo (impacto no combate §2, §3, §4)', () => {
  const view = (kind: BlowView['kind'], defender: 'p1' | 'p2', extra: Partial<BlowView> = {}): BlowView => ({
    id: 1,
    kind,
    attacker: defender === 'p1' ? 'p2' : 'p1',
    defender,
    force: kind === 'guarded' || kind === 'blocked' ? null : 'medio',
    sword: true,
    layers: true,
    light: null,
    contactMs: 0,
    shake: null,
    ...extra,
  });
  const fields = (blow: BlowView | null, options: { shining?: Shining | null; beatMs?: number } = {}) => {
    const anim = { ...IDLE_ANIM, blow, shining: options.shining ?? null, beatMs: options.beatMs ?? 1_100 };
    const tree = (value: typeof anim) => (
      <AnimContext value={value}>
        <section data-campo="p2">
          <BlowMarks player="p2" />
        </section>
        <section data-campo="p1">
          <BlowMarks player="p1" />
        </section>
      </AnimContext>
    );
    const rendered = render(tree(anim));
    const field = (id: string) => rendered.container.querySelector(`[data-campo="${id}"]`)!;
    return { ...rendered, field, rerenderWith: (next: typeof anim) => rendered.rerender(tree(next)), anim };
  };
  const flash: Shining = { serial: 3, light: 'flash', force: 'medio', defender: 'p2', onAt: NOW + BLOW_MS.flash.startMs };

  it('o seu golpe de espada com a piscada concedida: o fio, o rasgo e a piscada no campo dele, nada no seu', () => {
    const { field } = fields(view('hit', 'p2', { light: 'flash' }), { shining: flash });
    for (const mark of ['[data-corte]', '[data-rasgo]', '[data-piscada]']) expect(field('p2').querySelector(mark)).not.toBeNull();
    expect(field('p1').querySelector('[data-corte], [data-rasgo], [data-piscada], [data-fantasma]')).toBeNull();
    expect(field('p2').querySelector('[data-marcas-golpe]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('com a piscada recusada, o fio e o rasgo seguem, sem piscar', () => {
    const { field } = fields(view('hit', 'p2'));
    expect(field('p2').querySelector('[data-corte]')).not.toBeNull();
    expect(field('p2').querySelector('[data-rasgo]')).not.toBeNull();
    expect(field('p2').querySelector('[data-piscada]')).toBeNull();
  });

  it.each([['hit', 'p2'], ['hurt', 'p1']] as const)('o Roubo (%s) não é golpe de espada: nenhuma marca', (kind, defender) => {
    const { container } = fields(view(kind, defender, { sword: false }));
    expect(container.querySelector('[data-corte], [data-rasgo], [data-piscada], [data-fantasma]')).toBeNull();
  });

  it('a sua defesa: o escudo-fantasma no seu campo; o seu ataque defendido: no campo dele', () => {
    const guarded = fields(view('guarded', 'p1'));
    expect(guarded.field('p1').querySelector('[data-fantasma]')).not.toBeNull();
    expect(guarded.field('p2').querySelector('[data-fantasma]')).toBeNull();
    guarded.unmount();
    const blocked = fields(view('blocked', 'p2'));
    expect(blocked.field('p2').querySelector('[data-fantasma]')).not.toBeNull();
    expect(blocked.field('p1').querySelector('[data-fantasma]')).toBeNull();
    expect(blocked.container.querySelector('[data-corte]')).toBeNull();
  });

  it('sem as peças novas (movimento reduzido, reconexão): nenhuma marca', () => {
    const { container } = fields(view('hit', 'p2', { layers: false }));
    expect(container.querySelector('[data-corte], [data-rasgo], [data-fantasma]')).toBeNull();
    const defended = fields(view('guarded', 'p1', { layers: false }));
    expect(defended.container.querySelector('[data-fantasma]')).toBeNull();
  });

  it('o escudo-fantasma não encolhe na batida curta: dura o tempo dele (autor, 2026-12-21)', () => {
    const { field } = fields(view('guarded', 'p1'), { beatMs: 550 });
    const ghost = field('p1').querySelector('[data-fantasma]');
    expect(calls.find((call) => call.el === ghost)?.options).toMatchObject({ duration: BLOW_MS.ghost.durationMs, delay: BLOW_MS.ghost.startMs });
  });

  it('o escudo-fantasma segue depois de a batida acabar, até o fim dele, sem segurar a mesa', () => {
    vi.useFakeTimers();
    try {
      const { container, rerenderWith, anim } = fields(view('guarded', 'p1'));
      rerenderWith({ ...anim, blow: null });
      expect(container.querySelector('[data-fantasma]')).not.toBeNull();
      act(() => vi.advanceTimersByTime(STRIKE_MS.contact + BLOW_MS.ghost.durationMs));
      expect(container.querySelector('[data-fantasma]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('o mesmo golpe no ar por mais tempo não monta o escudo de novo; com movimento reduzido, ele sai', () => {
    vi.useFakeTimers();
    try {
      const { container, rerenderWith, anim } = fields(view('guarded', 'p1'));
      act(() => vi.advanceTimersByTime(STRIKE_MS.contact + BLOW_MS.ghost.durationMs));
      rerenderWith({ ...anim });
      expect(container.querySelector('[data-fantasma]')).toBeNull();
      const again = fields(view('guarded', 'p1', { id: 2 }));
      expect(again.container.querySelector('[data-fantasma]')).not.toBeNull();
      again.rerenderWith({ ...again.anim, reduced: true });
      expect(again.container.querySelector('[data-fantasma]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('o fio e o rasgo nos tempos da tabela, só com transform e opacidade', () => {
    const { field } = fields(view('hit', 'p2'));
    const edge = calls.find((call) => call.el === field('p2').querySelector('[data-corte]'))!;
    expect(edge.options).toMatchObject({ duration: BLOW_MS.edge.durationMs, delay: BLOW_MS.edge.startMs });
    const tear = calls.find((call) => call.el === field('p2').querySelector('[data-rasgo]'))!;
    expect(tear.options).toMatchObject({ duration: BLOW_MS.tear.durationMs, delay: BLOW_MS.tear.startMs });
    for (const call of [edge, tear]) {
      expect(call.frames.every((frame) => Object.keys(frame).every((key) => ['transform', 'opacity', 'offset'].includes(key)))).toBe(true);
    }
  });

  it('com a carta que cruza a mesa, o fio, o rasgo e o escudo esperam o contato', () => {
    const cut = fields(view('hit', 'p2', { contactMs: 290 }));
    const delayOf = (el: Element | null) => calls.find((call) => call.el === el)?.options.delay;
    expect(delayOf(cut.field('p2').querySelector('[data-corte]'))).toBe(290);
    expect(delayOf(cut.field('p2').querySelector('[data-rasgo]'))).toBe(290 + BLOW_MS.tear.startMs);
    cut.unmount();
    const defended = fields(view('blocked', 'p2', { contactMs: 290 }));
    expect(delayOf(defended.field('p2').querySelector('[data-fantasma]'))).toBe(290);
  });

  it('o golpe que sai (pulo ou passo novo) tira as marcas; a piscada acesa segue com a licença dela', () => {
    const { container, rerenderWith, anim } = fields(view('hit', 'p2', { light: 'flash' }), { shining: flash });
    rerenderWith({ ...anim, blow: null });
    expect(container.querySelector('[data-corte], [data-rasgo]')).toBeNull();
    expect(container.querySelector('[data-piscada]')).not.toBeNull();
    rerenderWith({ ...anim, blow: null, shining: null });
    expect(container.querySelector('[data-piscada]')).toBeNull();
  });

  it('o corte e a piscada do mesmo golpe convivem: os dois números iguais não repetem a chave', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = fields(view('hit', 'p2', { light: 'flash', id: 1 }), { shining: { ...flash, serial: 1 } });
    expect(container.querySelector('[data-corte]')).not.toBeNull();
    expect(container.querySelector('[data-piscada]')).not.toBeNull();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
