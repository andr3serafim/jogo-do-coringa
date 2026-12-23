// As sementes do E2E da Compra extra (`EXTRA_DRAW_E2E`), pela sala do treino de verdade (a configuração e o bot do jogo publicado). Se uma regra ou o
// bot mudar e elas deixarem de valer, procure outras com `findExtraDrawSeeds`.
import { legalActions, type Action, type GameEvent } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { EXTRA_DRAW_E2E } from '../../e2e/seeds.ts';
import { LOCAL_ME, type LocalRoom } from '../../src/model/local-room.ts';
import { playTraining } from './e2e-player.ts';

type Steal = Extract<Action, { type: 'STEAL' }>;
type Of<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** A trinca que o último passo fez valer. */
const earnedBy = (room: LocalRoom) =>
  room.state!.events.find((event): event is Of<'ExtraDrawEarned'> => event.type === 'ExtraDrawEarned' && event.player === LOCAL_ME);

/** A trinca que valeu e a carta que a compra dela traz. */
async function useExtraDraw(room: LocalRoom, earned = earnedBy(room)) {
  await room.act({ type: 'EXTRA_DRAW' });
  const drawn = room.state!.events.find((event): event is Of<'ExtraDrawn'> => event.type === 'ExtraDrawn');
  return { trio: earned?.cards.map((card) => card.id), drawn: drawn?.card.id };
}

/** O primeiro Roubo para o Ataque que forma uma trinca, na vez do jogador sem a iniciativa. */
function findSteal(seed: string, wanted: (steal: Steal) => boolean = () => true) {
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
    return { round: view.round, ace: steal.cardId, target: steal.targetId, ...(await useExtraDraw(room)) };
  });
}

/** O primeiro turno do jogador que já começa com a Compra extra ativada por uma trinca do Equipar. */
function findEquip(seed: string) {
  let earned: Of<'ExtraDrawEarned'> | undefined;
  return playTraining(seed, async (view, room) => {
    earned = earnedBy(room) ?? earned;
    if (view.phase.kind !== 'ATTACK_MAIN' || view.phase.player !== LOCAL_ME || (view.self.extraDraws ?? []).length === 0) return null;
    return { round: view.round, ...(await useExtraDraw(room, earned)) };
  });
}

/** A procura que achou as sementes (rodada à mão): as primeiras, entre `tries`, que contam as duas histórias do E2E. */
export async function findExtraDrawSeeds(tries: number) {
  const found: { steal?: object; equip?: object } = {};
  for (let n = 0; n < tries && !(found.steal && found.equip); n += 1) {
    const seed = `e2e-trinca-${n}`;
    const steal = found.steal ? null : await findSteal(seed);
    if (steal?.round === 3 && /-\d+$/.test(steal.drawn ?? '')) found.steal = { seed, ...steal };
    const equip = found.equip ? null : await findEquip(seed);
    if (equip?.round === 5 && /-[JQ]$/.test(equip.drawn ?? '')) found.equip = { seed, ...equip };
  }
  return found;
}

describe('as sementes do E2E da Compra extra', () => {
  it('o Roubo fecha a trinca no turno', async () => {
    const { seed, ...expected } = EXTRA_DRAW_E2E.steal;
    expect(await findSteal(seed, (steal) => steal.targetId === expected.target && steal.cardId === expected.ace)).toEqual(expected);
  });

  it('a trinca do Equipar ativa a compra na hora, usada no turno seguinte', async () => {
    const { seed, ...expected } = EXTRA_DRAW_E2E.equip;
    expect(await findEquip(seed)).toEqual(expected);
  });
});
