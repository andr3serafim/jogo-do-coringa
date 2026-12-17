import { legalActions, viewFor } from '@coringa/engine';
import type { GameEvent, GameState } from '@coringa/engine';
import { SLOT_INTRO_MS, slotLeadMs, slotRemainingMs, slotSpinMs, stepAllowanceMs } from '@coringa/protocol';
import type { PlayerAction, SpinMessage, StateMessage } from '@coringa/protocol';
import { setup } from '@coringa/engine/testing';
import { describe, expect, it } from 'vitest';
import { ROOM_LIMITS, TIMERS } from '../../src/core/timers.ts';
import type { GameRecord } from '../../src/core/types.ts';
import { Harness } from './harness.ts';
import type { FakeSocket, Room } from './harness.ts';

/** Sala em PLAYING com o estado montado e o prazo da fase já armado (como se ela tivesse começado agora). */
async function armed(state: GameState): Promise<Room> {
  const room = await Harness.fromState(state);
  room.h.arm();
  return room;
}

async function act(h: Harness, sock: FakeSocket, id: string, action: PlayerAction): Promise<void> {
  await h.send(sock, { t: 'act', id, epoch: h.core.record!.epoch, action });
}

const lastState = (h: Harness, sock: FakeSocket): StateMessage => h.messages(sock, 'state').at(-1)!;
const gameOf = (h: Harness): GameRecord => h.core.record!.game!;
const phaseItem = (h: Harness) => h.core.record!.agenda.find((item) => item.kind === 'phase');
const reactionItem = (h: Harness) => h.core.record!.agenda.find((item) => item.kind === 'reactionMin');

/**
 * Um passo com Slot: P1, com o Mausoléu, fecha a quina do Ataque coletando a 7 do cemitério no próprio turno. Sobra no cemitério só
 * `drawn`, que o Slot sorteia (a 9, ou a especial pedida). `p2Hand` é a mão do oponente.
 */
async function slotStep(drawn: 9 | 'K' = 9, p2Hand: 'A'[] = []) {
  const state = setup({
    config: { resurrectSameTurn: true, luckSlot: true },
    p1: { attack: [7, 7, 7, 7] },
    p2: { attack: [3], attackBuffs: ['J'], hand: p2Hand },
    graveyard: [7, drawn],
  });
  state.mausoleum = { permanentOwner: 'p1' };
  state.players.find((p) => p.id === 'p1')!.resurrections = [{ row: 'DEF', value: 7, formedAtRound: state.round }];
  const room = await armed(state);
  room.h.advance(5_000);
  const seven = state.graveyard.find((c) => c.kind === 'NUM' && c.value === 7)!;
  await act(room.h, room.p1, 'quina', { type: 'RESURRECT', cardId: seven.id, row: 'ATK' });
  return stepInfo(room);
}

/** O passo com Slot que acabou de sair: o `seq`, o instante, os eventos sem redação e a folga dele. */
function stepInfo(room: Room) {
  const { h } = room;
  const record = h.core.record!;
  const step = record.game!.recent.findLast((r) => r.events.some((e) => e.type === 'LuckSlotDrawn'))!;
  const events: GameEvent[] = step.events;
  return { ...room, seq: step.seq, at: h.now, events, allowance: stepAllowanceMs(events, null), state: lastState(h, room.p1) };
}

/** Dois Slots no mesmo passo: a revelação do Equipar fecha as quinas do Ataque e da Defesa de P1 (ATK primeiro). */
async function twoSlotStep() {
  const state = setup({
    config: { luckSlot: true },
    round: 2,
    roundKind: 'EQUIP',
    phase: { kind: 'EQUIP' },
    p1: { attack: [7, 7, 7, 7], defense: [5, 5, 5, 5], pending: [5, 7] },
    p2: { pending: [] },
    graveyard: [3, 4],
  });
  const room = await armed(state);
  await act(room.h, room.p1, 'equipar', { type: 'EQUIP', destinations: ['DEF', 'ATK'] });
  return stepInfo(room);
}

const spin = (h: Harness, sock: FakeSocket, seq: number, slot: number) => h.send(sock, { t: 'spin', seq, slot });

describe('o spin do Slot da Sorte', () => {
  it('o spin do dono encurta o prazo e o relógio e chega aos dois', async () => {
    const { h, p1, p2, seq, at, events, state } = await slotStep();
    expect(events.filter((e) => e.type === 'LuckSlotDrawn')).toHaveLength(1);
    h.advance(slotLeadMs(events, 0) + SLOT_INTRO_MS + 1_000);
    await spin(h, p1, seq, 0);
    const deadline = gameOf(h).phaseDeadlineAt!;
    const message: SpinMessage = h.messages(p1, 'spin')[0]!;
    expect(h.messages(p1, 'spin')).toEqual([{ t: 'spin', seq, slot: 0, deadline: message.deadline }]);
    expect(h.messages(p2, 'spin')).toEqual([message]);
    expect(message.deadline!.runsFrom).toBe(h.now + slotRemainingMs(events, 0));
    expect(message.deadline!.at).toBe(state.deadline!.at - 4_000);
    expect(deadline).toBe(message.deadline!.at);
    expect(gameOf(h).clockRunsFrom).toBe(message.deadline!.runsFrom);
    expect(gameOf(h).slotSpins).toEqual({ seq, stepAt: at, spunAt: [h.now] });
    expect(phaseItem(h)).toEqual({ kind: 'phase', at: deadline + TIMERS.graceMs, epoch: h.core.record!.epoch });
  });

  it('spin de quem não é dono é ignorado', async () => {
    const { h, p1, p2, seq, events } = await slotStep();
    h.advance(slotLeadMs(events, 0) + SLOT_INTRO_MS + 1_000);
    const game = gameOf(h);
    const before = { deadline: game.phaseDeadlineAt, runsFrom: game.clockRunsFrom, strikes: { ...game.strikes }, inbox: p2.inbox.length };
    // Mais que o limite de malformadas, espaçados para o balde não esvaziar: nenhum conta como malformado nem derruba o socket.
    for (let i = 0; i <= ROOM_LIMITS.maxMalformed; i += 1) {
      await spin(h, p2, seq, 0);
      h.now += 200;
    }
    expect(p2.open).toBe(true);
    expect(p2.inbox).toHaveLength(before.inbox);
    expect(h.messages(p1, 'spin')).toEqual([]);
    expect(h.logs.some((log) => log.evt === 'protocol.violation')).toBe(false);
    expect({ deadline: game.phaseDeadlineAt, runsFrom: game.clockRunsFrom, strikes: game.strikes, inbox: p2.inbox.length }).toEqual(before);
    expect(game.slotSpins!.spunAt).toEqual([]);
  });

  it('spin repetido é ignorado', async () => {
    const { h, p1, p2, seq, events } = await slotStep();
    h.advance(slotLeadMs(events, 0) + SLOT_INTRO_MS + 1_000);
    await spin(h, p1, seq, 0);
    const deadline = gameOf(h).phaseDeadlineAt;
    h.advance(100);
    await spin(h, p1, seq, 0);
    expect(h.messages(p1, 'spin')).toHaveLength(1);
    expect(h.messages(p2, 'spin')).toHaveLength(1);
    expect(gameOf(h).phaseDeadlineAt).toBe(deadline);
    expect(gameOf(h).slotSpins!.spunAt).toHaveLength(1);
  });

  it('spin de outro passo é ignorado', async () => {
    const { h, p1, p2, seq, events } = await slotStep();
    h.advance(slotLeadMs(events, 0) + SLOT_INTRO_MS + 1_000);
    const deadline = gameOf(h).phaseDeadlineAt;
    await spin(h, p1, seq - 1, 0);
    expect(h.messages(p1, 'spin')).toEqual([]);
    expect(h.messages(p2, 'spin')).toEqual([]);
    expect(gameOf(h).phaseDeadlineAt).toBe(deadline);
    expect(gameOf(h).slotSpins!.spunAt).toEqual([]);
  });

  it('o segundo Slot só depois do primeiro', async () => {
    const { h, p1, p2, seq, at, events } = await twoSlotStep();
    const drawn = events.filter((e) => e.type === 'LuckSlotDrawn');
    expect(drawn.map((e) => e.player)).toEqual(['p1', 'p1']);
    await spin(h, p1, seq, 1);
    expect(h.messages(p2, 'spin')).toEqual([]);
    // O primeiro, cedo: vale no piso dele.
    await spin(h, p1, seq, 0);
    const first = at + slotLeadMs(events, 0) + SLOT_INTRO_MS;
    expect(gameOf(h).slotSpins!.spunAt).toEqual([first]);
    expect(gameOf(h).clockRunsFrom).toBe(first + slotRemainingMs(events, 0));
    // O segundo, logo em seguida: o piso parte do fim do giro do primeiro.
    await spin(h, p1, seq, 1);
    const second = first + slotSpinMs(drawn[0]!) + slotLeadMs(events, 1) + SLOT_INTRO_MS;
    expect(gameOf(h).slotSpins!.spunAt).toEqual([first, second]);
    expect(gameOf(h).clockRunsFrom).toBe(second + slotRemainingMs(events, 1));
    expect(h.messages(p2, 'spin').map((m) => m.slot)).toEqual([0, 1]);
    expect(h.messages(p2, 'spin')[1]!.deadline!.runsFrom).toBe(second + slotRemainingMs(events, 1));
  });

  it('spin cedo demais encurta só até o piso', async () => {
    const { h, p1, seq, at, events } = await slotStep();
    await spin(h, p1, seq, 0);
    expect(gameOf(h).clockRunsFrom).toBe(at + slotLeadMs(events, 0) + SLOT_INTRO_MS + slotRemainingMs(events, 0));
    expect(h.messages(p1, 'spin')[0]!.deadline!.runsFrom).toBe(gameOf(h).clockRunsFrom);
  });

  it('spin nunca alonga o relógio', async () => {
    const { h, p1, p2, seq, events } = await slotStep();
    const game = gameOf(h);
    const before = { deadline: game.phaseDeadlineAt, runsFrom: game.clockRunsFrom };
    h.advance(slotLeadMs(events, 0) + SLOT_INTRO_MS + 5_500);
    await spin(h, p1, seq, 0);
    expect({ deadline: game.phaseDeadlineAt, runsFrom: game.clockRunsFrom }).toEqual(before);
    expect(h.messages(p2, 'spin')).toHaveLength(1);
    expect(h.messages(p2, 'spin')[0]!.deadline!.at).toBe(before.deadline);
  });

  it('com um passo depois do Slot, repassa sem encurtar', async () => {
    const { h, p1, p2, seq, events } = await slotStep('K', ['A']);
    expect(gameOf(h).state.phase).toMatchObject({ kind: 'REACTION', responder: 'p2' });
    // O oponente responde ao K com o Ás antes de o dono girar. Na mesma janela, a folga do Ás se soma à do Slot: o relógio vai além
    // do que o giro encurtaria, e o `spin` atrasado não pode cortá-lo.
    const answer = legalActions(viewFor(gameOf(h).state, 'p2')).find((action) => action.type !== 'PASS')!;
    expect(answer).toBeDefined();
    const old = gameOf(h).clockRunsFrom!;
    h.advance(slotLeadMs(events, 0) + SLOT_INTRO_MS + 1_000);
    await act(h, p2, 'resposta', answer as PlayerAction);
    expect(h.core.record!.seq).toBeGreaterThan(seq);
    const game = gameOf(h);
    expect(game.clockRunsFrom).toBeGreaterThanOrEqual(old);
    const before = { deadline: game.phaseDeadlineAt, runsFrom: game.clockRunsFrom, agenda: structuredClone(h.core.record!.agenda) };
    await spin(h, p1, seq, 0);
    expect(h.messages(p2, 'spin')).toHaveLength(1);
    expect(h.messages(p1, 'spin')).toHaveLength(1);
    expect({ deadline: game.phaseDeadlineAt, runsFrom: game.clockRunsFrom, agenda: h.core.record!.agenda }).toEqual(before);
  });

  it('passHeldUntil e o PASS guardado andam o mesmo delta', async () => {
    const { h, p1, p2, seq, at, events, allowance } = await slotStep('K');
    const game = gameOf(h);
    expect(game.state.phase).toMatchObject({ kind: 'REACTION', responder: 'p2' });
    expect(game.passHeldUntil).toBe(at + allowance + TIMERS.reactionMinMs);
    await act(h, p2, 'cedo', { type: 'PASS' });
    expect(p2.inbox.at(-1)).toMatchObject({ t: 'ack', id: 'cedo', ok: true, held: true });
    const oldHeld = game.passHeldUntil!;
    expect(reactionItem(h)!.at).toBe(Math.max(game.phaseStartedAt + TIMERS.reactionMinMs, oldHeld));
    h.advance(slotLeadMs(events, 0) + SLOT_INTRO_MS + 1_000);
    const old = game.clockRunsFrom!;
    await spin(h, p1, seq, 0);
    const delta = old - game.clockRunsFrom!;
    expect(delta).toBeGreaterThan(0);
    expect(game.passHeldUntil).toBe(oldHeld - delta);
    expect(game.passHeldUntil! - game.clockRunsFrom!).toBe(TIMERS.reactionMinMs);
    expect(reactionItem(h)).toEqual({
      kind: 'reactionMin',
      at: Math.max(game.phaseStartedAt + TIMERS.reactionMinMs, game.passHeldUntil!),
      epoch: h.core.record!.epoch,
    });
    // O PASS guardado sai no piso novo.
    h.advance(reactionItem(h)!.at - h.now);
    expect(game.state.phase.kind).not.toBe('REACTION');
  });

  it('o PASS guardado na fusão acompanha o relógio', async () => {
    const { h, p1, seq, events } = await slotStep();
    const record = h.core.record!;
    const game = gameOf(h);
    // O item que o PASS guardado na coleta da fusão deixa (`playerAct`): nasce no fim da folga, em `clockRunsFrom`.
    game.heldPass = { epoch: record.epoch, id: 'fusao' };
    record.agenda = [...record.agenda, { kind: 'reactionMin', at: game.clockRunsFrom!, epoch: record.epoch }];
    h.advance(slotLeadMs(events, 0) + SLOT_INTRO_MS + 1_000);
    await spin(h, p1, seq, 0);
    expect(game.clockRunsFrom).toBe(h.now + slotRemainingMs(events, 0));
    expect(reactionItem(h)).toEqual({ kind: 'reactionMin', at: game.clockRunsFrom, epoch: record.epoch });
  });

  it('registro sem slotSpins ignora o spin', async () => {
    const { h, p1, p2, seq, events } = await slotStep();
    const game = gameOf(h);
    delete game.slotSpins;
    const before = { deadline: game.phaseDeadlineAt, runsFrom: game.clockRunsFrom };
    h.advance(slotLeadMs(events, 0) + SLOT_INTRO_MS + 1_000);
    await spin(h, p1, seq, 0);
    expect(h.messages(p1, 'spin')).toEqual([]);
    expect(h.messages(p2, 'spin')).toEqual([]);
    expect({ deadline: game.phaseDeadlineAt, runsFrom: game.clockRunsFrom }).toEqual(before);
  });

  it('passo com Slot fora do anel de recentes ignora o spin', async () => {
    const { h, p1, p2, seq, events } = await slotStep();
    const game = gameOf(h);
    game.recent = game.recent.filter((step) => step.seq !== seq);
    const before = { deadline: game.phaseDeadlineAt, runsFrom: game.clockRunsFrom };
    h.advance(slotLeadMs(events, 0) + SLOT_INTRO_MS + 1_000);
    await spin(h, p1, seq, 0);
    expect(h.messages(p1, 'spin')).toEqual([]);
    expect(h.messages(p2, 'spin')).toEqual([]);
    expect({ deadline: game.phaseDeadlineAt, runsFrom: game.clockRunsFrom }).toEqual(before);
    expect(game.slotSpins!.spunAt).toEqual([]);
  });

  it('o room anuncia spin: true', async () => {
    const { h, p1, p2 } = await Harness.lobby();
    expect(h.messages(p1, 'room').at(-1)!.spin).toBe(true);
    expect(h.messages(p2, 'room').at(-1)!.spin).toBe(true);
  });
});
