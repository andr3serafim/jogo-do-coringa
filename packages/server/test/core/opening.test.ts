import { legalActions, viewFor } from '@coringa/engine';
import type { GameEvent } from '@coringa/engine';
import { HEAL_MS, INITIATIVE_DRAW_MS, OPENING_MS } from '@coringa/protocol';
import type { PlayerAction, StateMessage } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { schedulePhase } from '../../src/core/timing.ts';
import { TIMERS } from '../../src/core/timers.ts';
import type { SeatId } from '../../src/core/types.ts';
import { Harness } from './harness.ts';
import type { FakeSocket } from './harness.ts';

/**
 * A abertura com os decks (spec 2026-12-22-busca-casual §2.4) e o sorteio da iniciativa (spec 2026-12-29-sorteio-iniciativa): o relógio do
 * Equipar espera as cenas dos dois, a abertura só na partida 1 e o sorteio em todas.
 */
const START_MS = OPENING_MS + INITIATIVE_DRAW_MS;

const states = (h: Harness, sock: FakeSocket): StateMessage[] => h.messages(sock, 'state');

async function back(h: Harness, token: string, lastSeq?: number): Promise<StateMessage> {
  const sock = h.open();
  const hello = h.hello(token);
  if (hello.t === 'hello' && lastSeq !== undefined) hello.lastSeq = lastSeq;
  await h.send(sock, hello);
  const [state, ...rest] = states(h, sock);
  expect(rest).toEqual([]);
  return state!;
}

async function equip(h: Harness, sock: FakeSocket, seat: SeatId): Promise<void> {
  const action = legalActions(viewFor(h.core.record!.game!.state, seat)).find((candidate) => candidate.type === 'EQUIP')!;
  await h.send(sock, { t: 'act', id: `equip-${seat}`, epoch: h.core.record!.epoch, action: action as PlayerAction });
}

/** O primeiro `state` de cada um traz a marca e o relógio parado até o fim da cena. */
function expectOpening(h: Harness, sock: FakeSocket, { equipMs }: { equipMs: number }): void {
  expect(states(h, sock)[0]).toMatchObject({
    seq: 1,
    opening: true,
    drawing: true,
    deadline: { kind: 'EQUIP', at: h.now + START_MS + equipMs, runsFrom: h.now + START_MS },
  });
}

describe('a abertura com os decks', () => {
  it('a partida 1 da sala por link espera a cena, para os dois', async () => {
    const { h, p1, p2 } = await Harness.playing();
    expectOpening(h, p1, TIMERS.firstGame);
    expectOpening(h, p2, TIMERS.firstGame);
  });

  it.each([
    ['p1', 'p2'],
    ['p2', 'p1'],
  ] as const)('a sala da busca também, na ordem em que chegarem (%s primeiro)', async (first, second) => {
    const { h, tokens } = await Harness.matched();
    const a = h.open();
    await h.send(a, h.hello(tokens[first]));
    const b = h.open();
    await h.send(b, h.hello(tokens[second]));
    expectOpening(h, a, TIMERS);
    expectOpening(h, b, TIMERS);
  });

  it('a folga da abertura soma com a dos eventos da criação', async () => {
    const { h } = await Harness.lobby();
    const { h: other } = await Harness.playing();
    h.core.record!.game = structuredClone(other.core.record!.game);
    const game = h.core.record!.game!;
    const healed = [{ type: 'Healed', player: 'p1', amount: 1, source: 'DEFENSE' }] as unknown as GameEvent[];
    schedulePhase(h.core.record!, { key: '', phase: game.state.phase, deadlineAt: null }, healed, 10, OPENING_MS);
    expect(game.clockRunsFrom).toBe(10 + HEAL_MS + OPENING_MS);
    expect(game.phaseDeadlineAt).toBe(10 + HEAL_MS + OPENING_MS + TIMERS.firstGame.equipMs);
  });

  it.each([
    ['sem lastSeq', undefined],
    ['com lastSeq', 1],
    ['com lastSeq de antes da largada', 0],
  ])('quem volta no meio (%s) vai direto à mesa, com o relógio parado no que restar', async (_name, lastSeq) => {
    const { h, p1, tokens } = await Harness.playing();
    const startedAt = h.now;
    h.close(p1);
    h.advance(2_000);
    const state = await back(h, tokens.p1, lastSeq);
    expect(state).not.toHaveProperty('opening');
    expect(state).not.toHaveProperty('drawing');
    expect(state.deadline).toMatchObject({ at: startedAt + START_MS + TIMERS.firstGame.equipMs, runsFrom: startedAt + START_MS });
  });

  it('a revanche não tem abertura, só o sorteio da iniciativa', async () => {
    const { h, p1, p2 } = await Harness.playing();
    await h.send(p1, { t: 'concede', id: 'fim' });
    await h.send(p1, { t: 'rematch', want: true });
    await h.send(p2, { t: 'rematch', want: true });
    expect(h.core.record!.gameNo).toBe(2);
    for (const sock of [p1, p2]) {
      const state = states(h, sock).at(-1)!;
      expect(state).not.toHaveProperty('opening');
      expect(state).toMatchObject({ drawing: true, deadline: { kind: 'EQUIP', at: h.now + INITIATIVE_DRAW_MS + TIMERS.equipMs, runsFrom: h.now + INITIATIVE_DRAW_MS } });
    }
  });

  it('quem pulou joga durante a cena do outro, e o passo dele não traz a marca nem mexe no prazo', async () => {
    const { h, p1, p2 } = await Harness.playing();
    const at = states(h, p1)[0]!.deadline!.at;
    h.advance(1_000);
    await equip(h, p1, 'p1');
    expect(h.messages(p1, 'ack').at(-1)).toMatchObject({ ok: true });
    for (const sock of [p1, p2]) {
      const state = states(h, sock).at(-1)!;
      expect(state.seq).toBe(2);
      expect(state).not.toHaveProperty('opening');
      expect(state).not.toHaveProperty('drawing');
      expect(state.deadline!.at).toBe(at);
    }
  });

  it('os dois pularam e confirmaram: a fase seguinte não herda a folga da abertura', async () => {
    const { h, p1, p2 } = await Harness.playing();
    h.advance(1_000);
    await equip(h, p1, 'p1');
    await equip(h, p2, 'p2');
    const record = h.core.record!;
    expect(record.epoch).toBeGreaterThan(1);
    const { events, deadline } = states(h, p1).at(-1)!;
    const plain = structuredClone(record);
    schedulePhase(plain, { key: '', phase: { kind: 'EQUIP' }, deadlineAt: null }, record.game!.recent.at(-1)!.events, h.now);
    expect(events.length).toBeGreaterThan(0);
    expect(deadline!.at).toBe(plain.game!.phaseDeadlineAt);
  });

  it('ninguém confirma: o estouro só vem depois da cena, do prazo e da margem', async () => {
    const { h } = await Harness.playing();
    const epoch = h.core.record!.epoch;
    h.advance(START_MS + TIMERS.firstGame.equipMs + TIMERS.graceMs - 1);
    expect(h.core.record!.epoch).toBe(epoch);
    h.advance(1);
    expect(h.core.record!.epoch).toBe(epoch + 1);
    expect(h.core.record!.game!.strikes).toEqual({ p1: 1, p2: 1 });
  });
});
