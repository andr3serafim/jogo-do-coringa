// A semente do E2E dos efeitos (`EFFECTS_E2E`), pela sala do treino de verdade com eles ligados. Se uma regra ou o bot mudar e ela deixar de valer,
// procure outra com `findEffectsSeed`.
import { legalActions, type Action } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { EFFECTS_E2E } from '../../e2e/seeds.ts';
import { LOCAL_ME } from '../../src/model/local-room.ts';
import { playTraining } from './e2e-player.ts';

type Cast = Extract<Action, { type: 'CAST_EFFECT' }>;

/** A primeira vez do jogador com um Ás e um J de verdade na mão, sem nada ativo na mesa. */
function findPoison(seed: string) {
  return playTraining(
    seed,
    (view) => {
      if (view.phase.kind !== 'ATTACK_MAIN' || view.phase.player !== LOCAL_ME || view.self.effects || view.opponent.effects) return null;
      const kinds = new Map(view.self.hand.map((card) => [card.id, card.kind]));
      const cast = legalActions(view).find((a): a is Cast => a.type === 'CAST_EFFECT' && a.effect === 'POISON' && !a.cardIds.some((id) => kinds.get(id) === 'WILD'));
      if (cast === undefined) return null;
      const [ace, jack] = cast.cardIds;
      return { round: view.round, ace, jack };
    },
    { effects: true },
  );
}

/** A procura que achou a semente (rodada à mão): a primeira, entre `tries`, que chega ao par até a rodada `round`. */
export async function findEffectsSeed(tries: number, round: number) {
  for (let n = 0; n < tries; n += 1) {
    const seed = `e2e-efeito-${n}`;
    const found = await findPoison(seed);
    if (found !== null && found.round <= round) return { seed, ...found };
  }
  return null;
}

describe('EFFECTS_E2E', () => {
  it('chega à rodada com o par do Veneno na mão', async () => {
    const { seed, ...expected } = EFFECTS_E2E;
    expect(await findPoison(seed)).toEqual(expected);
  });
});
