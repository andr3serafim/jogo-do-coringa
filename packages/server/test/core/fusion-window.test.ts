import type { GameState } from '@coringa/engine';
import { setup } from '@coringa/engine/testing';
import { MAUSOLEUM_FUSION_MS } from '@coringa/protocol';
import type { PlayerAction, StateMessage } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { stateFor } from '../../src/core/views.ts';
import { TIMERS } from '../../src/core/timers.ts';
import { playerAct } from '../../src/core/game.ts';
import { Harness, type FakeSocket } from './harness.ts';

const config = { resurrectSameTurn: true };
const phase = (h: Harness) => h.core.record!.game!.state.phase;
const message = (h: Harness, socket: FakeSocket): StateMessage => h.messages(socket, 'state').at(-1)!;
const state = () => setup({ config, p1: { hand: ['A', 'A', 'A'], attack: [5] }, graveyard: ['K', 'Q'] });

async function act(h: Harness, socket: FakeSocket, id: string, action: PlayerAction): Promise<void> {
  await h.send(socket, { t: 'act', id, epoch: h.core.record!.epoch, action });
}

async function fuse(game: GameState = state()) {
  const room = await Harness.fromState(game);
  room.h.arm();
  room.h.advance(12_000);
  await act(room.h, room.p1, 'fusao', {
    type: 'FUSE_ACES', aceIds: game.players[0].hand.filter((card) => card.kind === 'A').map((card) => card.id) as [string, string, string],
  });
  return room;
}

describe('relógio da especial posterior à fusão direta', () => {
  it.each(['PASS', 'RESURRECT_PLUS'] as const)('retém %s recebido durante a animação e aplica uma única vez no piso', async (type) => {
    const game = state();
    const { h, p1 } = await fuse(game);
    const seq = h.core.record!.seq;
    const epoch = h.core.record!.epoch;
    const action: PlayerAction = type === 'PASS' ? { type } : { type, special: { cardId: game.graveyard.find((card) => card.kind === 'Q')!.id } };
    await act(h, p1, 'cedo', action);
    expect(h.messages(p1, 'ack').at(-1)).toMatchObject({ id: 'cedo', ok: true, held: true });
    expect(phase(h)).toMatchObject({ kind: 'RESURRECTION', source: 'FUSION' });
    expect(h.core.record!.seq).toBe(seq);
    expect(stateFor(structuredClone(h.core.record!), 'p1', [], h.now, { resync: true })).toHaveProperty('fusionChoiceReceived', true);
    expect(stateFor(h.core.record!, 'p2', [], h.now)).not.toHaveProperty('fusionChoiceReceived');
    await act(h, p1, 'segunda', { type: 'PASS' });
    expect(h.messages(p1, 'ack').at(-1)).toMatchObject({ ok: false, code: 'ALREADY_PASSED' });
    h.advance(MAUSOLEUM_FUSION_MS - 1);
    expect(h.core.record!.seq).toBe(seq);
    h.advance(1);
    expect(phase(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    expect(h.core.record!.seq).toBe(seq + 1);
    expect(h.core.record!.game!.state.players[0].defenseBuffs).toHaveLength(type === 'PASS' ? 0 : 1);
    const repeated = playerAct(h.core.record!, 'p1', { id: 'cedo', epoch, action }, h.now);
    expect(repeated.ack).toMatchObject({ ok: true, held: true });
    expect(repeated.steps).toEqual([]);
  });

  it('retomada tardia aplica a decisão retida antes do timeout antigo e mantém o mutex até o commit', async () => {
    const game = state();
    const { h, p1 } = await fuse(game);
    const cardId = game.graveyard.find((card) => card.kind === 'Q')!.id;
    await act(h, p1, 'escolha', { type: 'RESURRECT_PLUS', special: { cardId } });
    h.now += MAUSOLEUM_FUSION_MS + TIMERS.resurrectionMs + TIMERS.graceMs + 1;
    const second = playerAct(h.core.record!, 'p1', { id: 'tardia', epoch: h.core.record!.epoch, action: { type: 'PASS' } }, h.now);
    expect(second.ack).toMatchObject({ ok: false, code: 'ALREADY_PASSED' });
    h.apply(h.core.onAlarm(h.sockets, h.now));
    expect(phase(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    expect(h.core.record!.game!.state.players[0].defenseBuffs.map((card) => card.id)).toContain(cardId);
    expect(h.core.record!.game!.phaseDeadlineAt! - Math.max(h.now, h.core.record!.game!.clockRunsFrom ?? h.now)).toBe(18_000);
  });

  it('uma escolha inválida antes da animação não reserva a oportunidade', async () => {
    const { h, p1 } = await fuse();
    await act(h, p1, 'invalida', { type: 'RESURRECT_PLUS', special: { cardId: 'nao-existe' } });
    expect(h.messages(p1, 'ack').at(-1)).toMatchObject({ ok: false });
    expect(h.core.record!.game!.heldPass).toBeNull();
    await act(h, p1, 'dispensa', { type: 'PASS' });
    expect(h.messages(p1, 'ack').at(-1)).toMatchObject({ ok: true, held: true });
  });

  it('pausa os 18 s do Ataque e começa os 15 s da escolha depois da animação', async () => {
    const { h, p1, p2 } = await fuse();
    expect(phase(h)).toEqual({ kind: 'RESURRECTION', player: 'p1', next: null, source: 'FUSION' });
    for (const socket of [p1, p2]) {
      expect(message(h, socket).pausedTurnMs).toBe(18_000);
      expect(message(h, socket).deadline).toEqual({ kind: 'RESURRECTION', at: h.now + MAUSOLEUM_FUSION_MS + TIMERS.resurrectionMs, players: ['p1'], runsFrom: h.now + MAUSOLEUM_FUSION_MS });
    }
    const restored = structuredClone(h.core.record!);
    expect(stateFor(restored, 'p1', [], h.now, { resync: true }).pausedTurnMs).toBe(18_000);
    expect(restored.game!.state.phase).toEqual(phase(h));
  });

  it.each(['passe', 'timeout'] as const)('%s da escolha devolve os mesmos 18 s sem iniciar outro turno', async (end) => {
    const { h, p1 } = await fuse();
    h.advance(MAUSOLEUM_FUSION_MS);
    if (end === 'passe') {
      h.advance(7_000);
      await act(h, p1, 'dispensa', { type: 'PASS' });
    } else h.advance(TIMERS.resurrectionMs + TIMERS.graceMs);
    expect(phase(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    expect(message(h, p1).deadline!.at - h.now).toBe(18_000);
    expect(h.core.record!.game!.state.round).toBe(3);
  });

  it.each(['K', 'Q'] as const)('coletar %s conserva o saldo até o retorno ao Ataque', async (kind) => {
    const game = state();
    const { h, p1, p2 } = await fuse(game);
    h.advance(MAUSOLEUM_FUSION_MS);
    const cardId = game.graveyard.find((card) => card.kind === kind)!.id;
    await act(h, p1, 'especial', { type: 'RESURRECT_PLUS', special: { cardId } });
    const collected = h.core.record!.game!.state.players[0];
    expect((kind === 'K' ? collected.guard : collected.defenseBuffs).some((card) => card.id === cardId)).toBe(true);
    if (kind === 'K') {
      expect(phase(h).kind).toBe('REACTION');
      expect(message(h, p2).pausedTurnMs).toBe(18_000);
      const runsFrom = message(h, p2).deadline!.runsFrom ?? h.now;
      h.advance(runsFrom - h.now + TIMERS.reactionMinMs);
      await act(h, p2, 'reacao', { type: 'PASS' });
    }
    expect(phase(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    const deadline = message(h, p1).deadline!;
    expect(deadline.at - Math.max(h.now, deadline.runsFrom ?? h.now)).toBe(18_000);
  });

  it('não converte folga visual anterior em saldo adicional do Ataque', async () => {
    const game = setup({ config, p1: { hand: ['J', 'A', 'A', 'A'], attack: [5] } });
    const { h, p1 } = await Harness.fromState(game);
    h.arm();
    h.advance(12_000);
    await act(h, p1, 'j', { type: 'PLAY_J', cardId: game.players[0].hand[0].id });
    expect(message(h, p1).deadline!.runsFrom).toBeGreaterThan(h.now);
    await act(h, p1, 'fusao', { type: 'FUSE_ACES', aceIds: game.players[0].hand.slice(1).map((card) => card.id) as [string, string, string] });
    expect(message(h, p1).pausedTurnMs).toBe(18_000);
  });

  it('a Exódia do K coletado encerra a partida sem saldo pausado restante', async () => {
    const game = setup({ config, p1: { hand: ['A', 'A', 'A'], attack: [5], guard: 3 }, graveyard: ['K'] });
    const { h, p1, p2 } = await fuse(game);
    h.advance(MAUSOLEUM_FUSION_MS);
    await act(h, p1, 'rei', { type: 'RESURRECT_PLUS', special: { cardId: game.graveyard[0].id } });
    const runsFrom = message(h, p2).deadline!.runsFrom ?? h.now;
    h.advance(runsFrom - h.now + TIMERS.reactionMinMs);
    await act(h, p2, 'reacao', { type: 'PASS' });
    expect(phase(h).kind).toBe('GAME_OVER');
    expect(h.core.record!.game!.pausedTurnMs).toBeNull();
  });
});
