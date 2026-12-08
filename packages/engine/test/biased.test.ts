import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../src/types.ts';
import { absolutesProfile, exodiaProfile } from './biased.ts';
import { checkInvariants } from './invariants.ts';
import { playout, type Chooser, type PlayoutOptions } from './playout.ts';

const SEEDS = 40;

/** Joga SEEDS partidas com a política, checa as invariantes em todo passo e conta em quantas cada evento-alvo aconteceu. */
function reach(name: string, chooser: Chooser, targets: GameEvent['type'][], config?: PlayoutOptions['config']): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(targets.map((t) => [t, 0]));
  for (let i = 0; i < SEEDS; i += 1) {
    const seen = new Set<string>();
    const { state } = playout({
      seed: `vies-${name}-${i}`,
      choices: [],
      chooser,
      config,
      onStep: (before, after, events) => {
        checkInvariants(before, after, events);
        for (const e of events) if (targets.includes(e.type)) seen.add(e.type);
      },
    });
    expect(state.phase.kind).toBe('GAME_OVER');
    for (const t of seen) counts[t] += 1;
  }
  return counts;
}

describe('playouts enviesados: caminhos raros sob as invariantes (spec §5)', () => {
  it('Exódia acontece e respeita as invariantes', () => {
    // Com a BURN: o perfil só joga K, e com a compra reduzida (regra 15) a mão enche de A, J e Q e ele para de comprar (4 especiais, nenhuma
    // carta), sem chegar aos 4 K. O caminho raro que o teste vigia é o da Exódia, não o de um perfil que acumula especiais.
    expect(reach('exodia', exodiaProfile, ['Exodia'], { specialLimit: { max: 4, penalty: 'BURN' } }).Exodia).toBeGreaterThan(0);
  });

  it('Ataque Absoluto e Defesa Absoluta acontecem e expiram', () => {
    // Sem o limite de especiais: o perfil nunca joga A nem K, e com a mão cheia deles a penalidade BURN queima todo J e Q novo; as
    // fileiras travam e a partida não acaba (o relatório da E3 conta isso como risco da BURN).
    const counts = reach('absolutos', absolutesProfile, ['AbsoluteAttack', 'AbsoluteDefenseStarted', 'AbsoluteDefenseEnded'], {
      specialLimit: undefined,
    });
    expect(counts.AbsoluteAttack).toBeGreaterThan(0);
    expect(counts.AbsoluteDefenseStarted).toBeGreaterThan(0);
    expect(counts.AbsoluteDefenseEnded).toBeGreaterThan(0);
  });
});
