// A barreira do Slot no player, a parte pura: os segmentos, o tempo visto de cada um, as cartas de cada um e os instantes do Slot.
import { viewEvents, type GameEvent, type NumCard } from '@coringa/engine';
import { act, P1, player, setup } from '@coringa/engine/testing';
import { SLOT_SPIN_MS } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { dealsOf, delaysOf } from '../../src/model/effects.ts';
import { idsOfSegment, localMs, segmentAtMs, segmentsOf, skipTimes, slotPhaseMs, type TimedMaps } from '../../src/model/slot-segments.ts';
import { SLOT_AT } from '../../src/model/slot-motion.ts';
import { reshuffleOf } from '../../src/model/table-motion.ts';
import { buildTimeline, type TimelineOptions } from '../../src/model/timeline.ts';

const LIVE: TimelineOptions = { mode: 'live', reducedMotion: false, decisionPending: false };
const num = (id: string, value: NumCard['value'] = 9): NumCard => ({ id, kind: 'NUM', value, suit: 'copas' });
const drawn = (card: NumCard): GameEvent => ({ type: 'LuckSlotDrawn', player: 'p1', row: 'ATK', value: 7, card, pool: [card.id] });
const RESURRECTED: GameEvent = { type: 'Resurrected', player: 'p1', card: num('sete', 7), row: 'ATK' };
const ROUND: GameEvent = { type: 'RoundStarted', round: 3, kind: 'ATTACK' };

describe('os segmentos', () => {
  it('os segmentos fecham em cada Slot', () => {
    const j = { id: 'j-do-slot', kind: 'J', suit: 'copas' } as const;
    const events: GameEvent[] = [
      RESURRECTED,
      drawn(num('n9')),
      { type: 'LuckSpecialUsed', player: 'p1', card: j, role: 'J', outcome: 'EQUIPPED' },
      { type: 'BuffPlayed', player: 'p1', card: j, as: 'J' },
      drawn(num('n8', 8)),
      ROUND,
    ];
    const beats = buildTimeline(events, { ...LIVE, viewer: 'p1' });
    const segments = segmentsOf(beats);
    expect(segments.map((s) => s.slot)).toEqual([1, 4, null]);
    expect(segments.map((s) => [s.from, s.to])).toEqual([[0, 1], [2, 4], [5, 5]]);
    expect(segments[0]!.originMs).toBe(0);
    expect(segments[1]!.originMs).toBe(beats[2]!.startMs);
    expect(segments[2]!.originMs).toBe(beats[5]!.startMs);
    expect(segmentAtMs(segments, beats[1]!.startMs)).toBe(0);
    expect(segmentAtMs(segments, beats[3]!.startMs)).toBe(1);
    expect(segmentAtMs(segments, beats[5]!.startMs + 10)).toBe(2);
  });

  it('sem Slot, um segmento só, e localMs não muda nada', () => {
    const beats = buildTimeline([RESURRECTED, ROUND], { ...LIVE, viewer: 'p1' });
    const segments = segmentsOf(beats);
    expect(segments).toEqual([{ from: 0, to: 1, originMs: 0, slot: null }]);
    for (const ms of [0, 1, 500, 12_345]) expect(localMs(segments, 0, ms)).toBe(ms);
    expect(segmentsOf([])).toEqual([]);
    expect(localMs([], 0, 700)).toBe(700);
  });

  it('o Slot que é a última batida fecha o último segmento', () => {
    const beats = buildTimeline([RESURRECTED, drawn(num('n9'))], { ...LIVE, viewer: 'p1' });
    expect(segmentsOf(beats)).toEqual([{ from: 0, to: 1, originMs: 0, slot: 1 }]);
  });
});

describe('os instantes do Slot', () => {
  const [beat] = buildTimeline([drawn(num('n9'))], { ...LIVE, viewer: 'p1' });

  it('os instantes do Slot', () => {
    expect(slotPhaseMs(beat!, 5_000, false)).toEqual({ waitAt: 1_600, autoAt: 6_600, deliverAt: SLOT_AT.flyEnd, curtainDownAt: SLOT_AT.revealEnd, spinEnd: SLOT_SPIN_MS });
    expect(slotPhaseMs(beat!, 1_000, false).autoAt).toBe(2_600);
    const reduced = slotPhaseMs(beat!, 5_000, true);
    expect(reduced.deliverAt).toBe(1_000);
    expect(reduced.spinEnd).toBe(2_000);
  });

  it('o salto conta do alvo', () => {
    const phase = slotPhaseMs(beat!, 5_000, false);
    expect(skipTimes(phase, SLOT_AT.lockAt)).toEqual({ spinEndIn: SLOT_SPIN_MS - SLOT_AT.lockAt, deliverIn: SLOT_AT.flyEnd - SLOT_AT.lockAt, curtainIn: SLOT_AT.revealEnd - SLOT_AT.lockAt });
    expect(skipTimes(phase, SLOT_AT.revealEnd)).toEqual({ spinEndIn: SLOT_SPIN_MS - SLOT_AT.revealEnd, deliverIn: SLOT_AT.flyEnd - SLOT_AT.revealEnd, curtainIn: 0 });
  });
});

describe('a compra depois do Slot', () => {
  it('num passo com Slot e rodada nova, a compra entra depois do Slot', () => {
    // O cenário de cfe1dafd: P1 na janela da Ressurreição da rodada 1, com o monte vazio, coleta o 7 e forma a quina.
    const s = setup({ round: 1, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7] }, graveyard: [7, 9], config: { luckSlot: true, resurrectSameTurn: true } });
    s.phase = { kind: 'RESURRECTION', player: P1, next: null };
    player(s, P1).resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
    s.graveyard.push(...s.deck.splice(0));
    const seven = s.graveyard.find((card) => card.kind === 'NUM' && card.value === 7)!.id;
    const { events } = act(s, P1, { type: 'RESURRECT', cardId: seven, row: 'ATK' });
    const beats = buildTimeline(viewEvents(events, P1), { ...LIVE, viewer: P1 });
    const types = beats.map((beat) => beat.event.type);
    expect(types.indexOf('LuckSlotDrawn')).toBeGreaterThanOrEqual(0);
    expect(types.indexOf('LuckSlotDrawn')).toBeLessThan(types.indexOf('DeckReshuffled'));
    expect(types.indexOf('DeckReshuffled')).toBeLessThan(types.indexOf('CardsDealt'));

    const segments = segmentsOf(beats);
    const deals = dealsOf(beats);
    const reshuffle = reshuffleOf(beats);
    // Nada vazio: o teste não passa à toa.
    expect(deals.cards.size).toBeGreaterThan(0);
    expect(deals.backs.size).toBeGreaterThan(0);
    expect(reshuffle).not.toBeNull();

    const times = [...deals.cards.values(), ...[...deals.backs.values()].map((back) => back.startMs), reshuffle!.startMs];
    for (const ms of times) {
      expect(segmentAtMs(segments, ms)).toBe(1);
      expect(localMs(segments, 0, ms)).toBe(ms);
      expect(localMs(segments, 1, ms)).toBe(ms - segments[1]!.originMs);
    }

    const maps: TimedMaps = {
      delays: delaysOf(beats),
      recoils: new Map(),
      landings: new Map(),
      leaving: new Map(),
      arrivals: new Map(),
      reveals: new Map(),
      deals,
      reshuffle,
    };
    const later = idsOfSegment(maps, segments, 1);
    const first = idsOfSegment(maps, segments, 0);
    for (const id of deals.cards.keys()) {
      expect(later.has(id)).toBe(true);
      expect(first.has(id)).toBe(false);
    }
  });
});
