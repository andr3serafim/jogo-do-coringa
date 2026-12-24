// A história da partida chega ao painel com o replay (spec 2026-12-23-cinco-melhorias §5), e não sobra para a partida seguinte. A conta e as
// frases são do modelo (`test/model/match-story.test.ts`).
import { applyAction, createGame } from '@coringa/engine';
import type { Outcome, ReplayMessage } from '@coringa/protocol';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useMatchStory } from '../../src/ui/table/useMatchStory.ts';
import { realReplay } from '../fixtures.ts';

const names = { self: 'André', opponent: 'Duda' };
const message = (gameNo: number, seed: string): ReplayMessage => ({ t: 'replay', gameNo, replay: realReplay(seed) });
/** O resultado que o próprio motor dá ao replay. */
function outcomeOf({ gameNo, replay }: ReplayMessage): Outcome {
  const created = createGame(replay.config, replay.seed, replay.players);
  if (!created.ok) throw new Error(created.error.message);
  const end = replay.steps.reduce((state, { player, action }) => {
    const step = applyAction(state, player, action);
    if (!step.ok) throw new Error(step.error.message);
    return step.state;
  }, created.state);
  return { gameNo, result: end.phase.kind === 'GAME_OVER' ? end.phase.result : null, cause: 'NORMAL' };
}
interface Props {
  replay: ReplayMessage | null;
  outcome?: Outcome;
}
const story = (initialProps: Props) => renderHook(({ replay, outcome }: Props) => useMatchStory(replay, outcome, 'p1', names), { initialProps });

describe('useMatchStory', () => {
  it('sem replay não há história; com ele, ela chega; na revanche, sai', async () => {
    const hook = story({ replay: null });
    expect(hook.result.current).toBeNull();
    const first = message(1, 'historia-1');
    hook.rerender({ replay: first, outcome: outcomeOf(first) });
    await waitFor(() => expect(hook.result.current?.turn?.text).toMatch(/passou à frente\.$|^Sem virada|O Juízo Final decidiu\.$/));
    hook.rerender({ replay: null });
    expect(hook.result.current).toBeNull();
    // Enquanto a da partida nova não fica pronta, a da anterior não aparece no lugar dela.
    const second = message(2, 'historia-2');
    hook.rerender({ replay: second, outcome: outcomeOf(second) });
    expect(hook.result.current).toBeNull();
    await waitFor(() => expect(hook.result.current).not.toBeNull());
  });

  it('o mesmo replay de novo (a reconexão no fim) não faz o bloco piscar', async () => {
    const first = message(1, 'historia-1');
    const outcome = outcomeOf(first);
    const hook = story({ replay: first, outcome });
    await waitFor(() => expect(hook.result.current).not.toBeNull());
    const before = hook.result.current;
    hook.rerender({ replay: message(1, 'historia-1'), outcome });
    expect(hook.result.current).toEqual(before);
  });

  it('o replay que o motor recusa, ou que acaba com outro vencedor (outra versão das regras), deixa o painel como era', async () => {
    const good = message(1, 'historia-1');
    const outcome = outcomeOf(good);
    const winner = outcome.result?.kind === 'WIN' ? outcome.result.winner : 'p1';
    const refused = story({ replay: { ...good, replay: { ...good.replay, seed: 'outra' } }, outcome });
    const other = story({ replay: good, outcome: { ...outcome, result: { kind: 'WIN', winner: winner === 'p1' ? 'p2' : 'p1', reason: 'HP' } } });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(refused.result.current).toBeNull();
    expect(other.result.current).toBeNull();
    other.rerender({ replay: good, outcome });
    expect(other.result.current).not.toBeNull();
  });
});
