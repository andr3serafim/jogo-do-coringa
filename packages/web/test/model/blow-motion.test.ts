// Os instantes do golpe (spec 2026-12-14-impacto-no-combate §5): a luz de cada momento, a luz que não cabe e as peças que encolhem.
import { describe, expect, it } from 'vitest';
import type { Blow } from '../../src/model/blow.ts';
import { BLOW_MS, fitPiece, lightFits, lightOf } from '../../src/model/blow-motion.ts';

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

  it('a luz cabe exatamente no fim da batida', () => {
    const { startMs, durationMs } = BLOW_MS.flash;
    expect(lightFits('flash', startMs + durationMs)).toBe(true);
    expect(lightFits('flash', startMs + durationMs - 1)).toBe(false);
  });
});

describe('fitPiece: as peças locais encolhem para caber', () => {
  it('na batida que comporta, os valores do protótipo', () => {
    expect(fitPiece('zero', 1100)).toEqual({ startMs: 200, durationMs: 900 });
  });

  it('numa batida curta, início e duração encolhem na mesma razão', () => {
    expect(fitPiece('zero', 550)).toEqual({ startMs: 100, durationMs: 450 });
  });

  it('o escudo-fantasma não encolhe: dura além da batida (autor, 2026-12-21)', () => {
    expect(BLOW_MS.ghost).toEqual({ startMs: 100, durationMs: 1800 });
  });
});
