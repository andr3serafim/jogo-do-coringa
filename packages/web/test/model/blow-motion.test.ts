// Os instantes do golpe (spec 2026-12-14-impacto-no-combate §5): a luz de cada momento, a luz que não cabe e as peças que encolhem.
import { PACE_MS } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import type { Blow } from '../../src/model/blow.ts';
import { BLOW_MS, contactMs, fitPiece, lightFits, lightOf, STRIKE_MS } from '../../src/model/blow-motion.ts';

const blow = (kind: Blow['kind'], sword = true): Blow => ({ kind, attacker: 'p2', defender: 'p1', force: kind === 'guarded' || kind === 'blocked' ? null : 'medio', sword });

describe('lightOf: a luz de cada momento', () => {
  it('dano em você acende a vinheta; o seu golpe de espada, a piscada; a sua defesa, o brilho', () => {
    expect(lightOf(blow('hurt'))).toBe('vignette');
    expect(lightOf(blow('hit'))).toBe('flash');
    expect(lightOf(blow('guarded'))).toBe('glow');
  });

  it('o seu ataque defendido e o seu Roubo não acendem luz', () => {
    expect(lightOf(blow('blocked'))).toBeNull();
    expect(lightOf(blow('hit', false))).toBeNull();
  });

  it('o Roubo em você também pede a vinheta (quem decide se cabe é o lightFits)', () => {
    expect(lightOf(blow('hurt', false))).toBe('vignette');
  });
});

describe('lightFits: a luz espremida não toca (§5)', () => {
  it('a vinheta cabe no golpe ao vivo (1100 ms) e não cabe no Roubo (600 ms)', () => {
    expect(lightFits('vignette', 1100)).toBe(true);
    expect(lightFits('vignette', 600)).toBe(false);
  });

  it('contadas do contato da carta que cruza a mesa, as três luzes ainda cabem inteiras no golpe ao vivo', () => {
    const contact = contactMs(PACE_MS.DamageDealt!);
    expect(contact).toBe(STRIKE_MS.contact);
    for (const light of ['vignette', 'flash', 'glow'] as const) expect(lightFits(light, PACE_MS.DamageDealt!, contact), light).toBe(true);
    expect(lightFits('vignette', contact + BLOW_MS.vignette.durationMs - 1, contact)).toBe(false);
  });

  it('a luz cabe exatamente no fim da batida', () => {
    const { startMs, durationMs } = BLOW_MS.flash;
    expect(lightFits('flash', startMs + durationMs)).toBe(true);
    expect(lightFits('flash', startMs + durationMs - 1)).toBe(false);
  });
});

describe('fitPiece: as peças locais encolhem para caber', () => {
  it('na batida que comporta, contadas do contato', () => {
    expect(fitPiece('zero', 1100, 290)).toEqual({ startMs: 290, durationMs: 810 });
    expect(fitPiece('tear', 1100, 290)).toEqual({ startMs: 350, durationMs: 420 });
    expect(fitPiece('tear', 1100)).toEqual({ startMs: 60, durationMs: 420 });
  });

  it('numa batida curta, início e duração encolhem na mesma razão', () => {
    expect(fitPiece('zero', 550, 290)).toEqual({ startMs: 145, durationMs: 405 });
  });

  it('o escudo-fantasma não encolhe: dura além da batida (autor, 2026-12-21)', () => {
    expect(BLOW_MS.ghost).toEqual({ startMs: 0, durationMs: 1800 });
  });
});
