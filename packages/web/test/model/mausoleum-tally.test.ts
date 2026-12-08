// O tempo da contagem rumo ao Mausoléu (pedido do autor, 2026-12-07): a contagem de antes fica até a batida que a muda; na terceira
// coleta, as miniaturas chegam a três e, na ativação, somem quando a pilha vira Mausoléu (na hora, pela contagem; na revelação, pela fusão).
import { COLLECTIONS_TO_ACTIVATE, type GameEvent, type NumCard, type PlayerView } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { MAUSOLEUM_AT, mausoleumTally } from '../../src/model/mausoleum-motion.ts';
import type { Beat } from '../../src/model/timeline.ts';
import { scenarioAt } from '../fixtures.ts';

const beats = (...events: GameEvent[]): Beat[] => events.map((event) => ({ event }) as Beat);

function before(progress: number): { view: PlayerView; me: string } {
  const { view } = scenarioAt({ round: 7, config: { resurrectSameTurn: true } });
  view.self = { ...view.self, numericResurrectionProgress: progress };
  return { view, me: view.self.id };
}

const card = { id: 'n-7', kind: 'NUM', value: 7 } as unknown as NumCard;
const quiet: GameEvent = { type: 'TurnPassed', player: 'p2' } as unknown as GameEvent;

describe('mausoleumTally', () => {
  it('sem ativação: a contagem de antes até a batida da coleta, a de depois a partir dela', () => {
    const { view, me } = before(1);
    const line = beats(quiet, { type: 'Resurrected', player: me, card, row: 'ATK' });
    expect(mausoleumTally(line, 0, view, me, 2)).toEqual({ count: 1, vanishAtMs: null });
    expect(mausoleumTally(line, 1, view, me, 2)).toEqual({ count: 2, vanishAtMs: null });
  });

  it('a terceira coleta põe a terceira miniatura e, na ativação, todas somem na hora; depois, a de depois (zerada)', () => {
    const { view, me } = before(2);
    const line = beats(
      quiet,
      { type: 'Resurrected', player: me, card, row: 'ATK' },
      { type: 'MausoleumActivated', player: me, source: 'COLLECTIONS', previousPermanentOwner: null, temporaryThroughRound: 7 },
      quiet,
    );
    expect(mausoleumTally(line, 0, view, me, 0)).toEqual({ count: 2, vanishAtMs: null });
    expect(mausoleumTally(line, 1, view, me, 0)).toEqual({ count: COLLECTIONS_TO_ACTIVATE, vanishAtMs: null });
    expect(mausoleumTally(line, 2, view, me, 0)).toEqual({ count: COLLECTIONS_TO_ACTIVATE, vanishAtMs: 0 });
    expect(mausoleumTally(line, 3, view, me, 0)).toEqual({ count: 0, vanishAtMs: null });
  });

  it('a fusão leva a contagem que havia e a apaga na revelação da pedra; sem contagem, nada some', () => {
    const fusion: GameEvent = { type: 'MausoleumActivated', player: 'p1', source: 'FUSION', previousPermanentOwner: null };
    const { view, me } = before(1);
    const line = beats(quiet, { ...fusion, player: me } as GameEvent);
    expect(mausoleumTally(line, 0, view, me, 0)).toEqual({ count: 1, vanishAtMs: null });
    expect(mausoleumTally(line, 1, view, me, 0)).toEqual({ count: 1, vanishAtMs: MAUSOLEUM_AT.reveal });
    const empty = before(0);
    expect(mausoleumTally(beats({ ...fusion, player: empty.me } as GameEvent), 0, empty.view, empty.me, 0)).toEqual({ count: 0, vanishAtMs: null });
  });

  it('a ativação do outro não mexe na contagem de quem vê', () => {
    const { view, me } = before(1);
    const line = beats({ type: 'MausoleumActivated', player: view.opponent.id, source: 'FUSION', previousPermanentOwner: null });
    expect(mausoleumTally(line, 0, view, me, 1)).toEqual({ count: 1, vanishAtMs: null });
  });
});
