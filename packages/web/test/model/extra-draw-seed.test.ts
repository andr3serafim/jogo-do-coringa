// As sementes do E2E da Compra extra (`EXTRA_DRAW_E2E`), pela sala do treino de verdade (a configuração e o bot do jogo publicado): na vez do
// jogador, sem a iniciativa, o Roubo forma a trinca, a compra é liberada e a carta do monte é a que o E2E espera. Se uma regra ou o bot mudar e
// elas deixarem de valer, procure outras com `findExtraDrawSeeds`.
import { legalActions, type Action, type GameEvent } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { EXTRA_DRAW_E2E } from '../../e2e/seeds.ts';
import { LOCAL_ME } from '../../src/model/local-room.ts';
import { playTraining } from './e2e-player.ts';

type Steal = Extract<Action, { type: 'STEAL' }>;
type Of<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** O primeiro Roubo para o Ataque que forma uma trinca e a carta que a Compra extra traz. */
function findExtraDraw(seed: string, wanted: (steal: Steal) => boolean = () => true) {
  return playTraining(seed, async (view, room) => {
    if (view.phase.kind !== 'ATTACK_MAIN' || view.phase.player !== LOCAL_ME || view.initiative === LOCAL_ME) return null;
    const values = new Map([...view.opponent.attackRow, ...view.opponent.defenseRow].map((card) => [card.id, card.value]));
    const steal = legalActions(view).find(
      (action): action is Steal =>
        action.type === 'STEAL' &&
        action.row === 'ATK' &&
        view.self.attackRow.filter((card) => card.value === values.get(action.targetId)).length === 2 &&
        wanted(action),
    );
    if (steal === undefined) return null;
    await room.act(steal);
    const earned = room.state!.events.find((event): event is Of<'ExtraDrawEarned'> => event.type === 'ExtraDrawEarned');
    await room.act({ type: 'EXTRA_DRAW' });
    const drawn = room.state!.events.find((event): event is Of<'ExtraDrawn'> => event.type === 'ExtraDrawn');
    return { round: view.round, ace: steal.cardId, target: steal.targetId, trio: earned?.cards.map((card) => card.id), drawn: drawn?.card.id };
  });
}

/** A procura que achou as sementes (rodada à mão): entre as `tries` primeiras, a que compra uma numérica e a que compra uma Q, já na rodada 3. */
export async function findExtraDrawSeeds(tries: number) {
  const found: { numeric?: object; special?: object } = {};
  for (let n = 0; n < tries && !(found.numeric && found.special); n += 1) {
    const seed = `e2e-trinca-${n}`;
    const game = await findExtraDraw(seed);
    if (game?.round !== 3 || game.drawn === undefined) continue;
    if (/-\d+$/.test(game.drawn)) found.numeric ??= { seed, ...game };
    else if (game.drawn.endsWith('-Q')) found.special ??= { seed, ...game };
  }
  return found;
}

describe('as sementes do E2E da Compra extra', () => {
  it.each(Object.values(EXTRA_DRAW_E2E))('$seed: a trinca do Roubo vale a compra de $drawn', async ({ seed, ...expected }) => {
    expect(await findExtraDraw(seed, (steal) => steal.targetId === expected.target && steal.cardId === expected.ace)).toEqual(expected);
  });
});
