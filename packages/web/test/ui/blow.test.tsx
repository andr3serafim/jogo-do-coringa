// As peças do golpe na mesa (spec 2026-12-14-impacto-no-combate): as luzes da tela e as marcas no campo.
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BLOW_MS, GLOW_PEAK, VIGNETTE_PEAK } from '../../src/model/blow-motion.ts';
import { BlowLights } from '../../src/ui/anim/BlowLights.tsx';
import type { Shining } from '../../src/ui/anim/useBeatPlayer.ts';

/** Grava as animações pedidas (o jsdom não tem `animate`). */
let calls: Array<{ el: Element; frames: Keyframe[]; options: KeyframeAnimationOptions }> = [];
const original = Element.prototype.animate;
beforeEach(() => {
  calls = [];
  Element.prototype.animate = function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
    calls.push({ el: this, frames, options });
    return { cancel() {} } as Animation;
  } as Element['animate'];
});
afterEach(() => {
  Element.prototype.animate = original;
});

const shine = (light: Shining['light'], force: Shining['force'] = 'medio'): Shining => ({ serial: 1, light, force, defender: 'p1' });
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

  it('sem luz acesa, nada; a piscada é do campo, não da tela', () => {
    expect(render(<BlowLights shining={null} />).container.querySelector('[data-luz]')).toBeNull();
    expect(render(<BlowLights shining={shine('flash')} />).container.querySelector('[data-luz]')).toBeNull();
  });
});
