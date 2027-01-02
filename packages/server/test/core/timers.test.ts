import { actingPlayers, applyAction, createGame, legalActions, viewFor } from '@coringa/engine';
import type { GameState, Rank, SpecialCard } from '@coringa/engine';
import { INITIATIVE_DRAW_MS, MAUSOLEUM_FUSION_MS, MOMENT_TAIL_MS, OPENING_MS, ROW_EXIT_MS, SCENE_MS, SPECIAL_MOMENT_MS, PACE_MS, paceMs, slotAllowanceMs, stepAllowanceMs } from '@coringa/protocol';
import type { PlayerAction, StateMessage } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { handId, setup, values, type PlayerSetup, type Setup } from '@coringa/engine/testing';
import { applyHeldPass, applyTimeout, autoSteps } from '../../src/core/game.ts';
import { schedulePhase } from '../../src/core/timing.ts';
import { phaseKey } from '../../src/core/epoch.ts';
import { TIMERS } from '../../src/core/timers.ts';
import type { SeatId } from '../../src/core/types.ts';
import { stateFor } from '../../src/core/views.ts';
import { CODE, Harness } from './harness.ts';
import type { FakeSocket, Room } from './harness.ts';

const EQUIP_STATE = (): GameState =>
  setup({ round: 1, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { pending: [3, 4] }, p2: { pending: [5, 6] } });

/** Sala em PLAYING com o estado montado e o prazo da fase já armado (como se ela tivesse começado agora). */
async function armed(state: GameState): Promise<Room> {
  const room = await Harness.fromState(state);
  room.h.arm();
  return room;
}

function lastState(h: Harness, sock: FakeSocket): StateMessage {
  return h.messages(sock, 'state').at(-1)!;
}

async function act(h: Harness, sock: FakeSocket, id: string, action: PlayerAction): Promise<void> {
  await h.send(sock, { t: 'act', id, epoch: h.core.record!.epoch, action });
}

const phaseOf = (h: Harness): GameState['phase'] => h.core.record!.game!.state.phase;
/** A folga do momento da especial (bloco A dos pontos do playtest, ponto 1): vale para os dois lados (decisoes.md 2026-11-03 (5), A9a). */
const MOMENT = SPECIAL_MOMENT_MS.first;
/**
 * O ritmo de leitura do passo que o `state` trouxe (2026-12-14): o prazo começa depois dele. Os valores do ritmo estão fixados nos testes do
 * protocolo; aqui se prova que o servidor os soma ao prazo.
 */
const paced = (st: StateMessage): number => paceMs(st.events, null);
/** O prazo que o `state` deve trazer: a fase mais o ritmo, com `runsFrom` quando há ritmo. */
function pacedDeadline(st: StateMessage, kind: string, now: number, ms: number, players: string[]) {
  const pace = paced(st);
  return { kind, at: now + ms + pace, players, ...(pace > 0 ? { runsFrom: now + pace } : {}) };
}

describe('prazo de cada fase estoura com o efeito da spec (§6.2)', () => {
  it('uma Armadilha durante a folga do K recolhido pela fusão conserva o piso já concedido', async () => {
    const state = setup({ config: { resurrectSameTurn: true }, p1: { hand: ['A', 'A', 'A'] }, p2: { hand: ['A'] }, graveyard: ['K'] });
    const { h, p1, p2 } = await armed(state);
    await act(h, p1, 'fusao', { type: 'FUSE_ACES', aceIds: state.players[0].hand.map((card) => card.id) as [string, string, string] });
    h.advance(MAUSOLEUM_FUSION_MS);
    await act(h, p1, 'rei', { type: 'RESURRECT_PLUS', special: { cardId: state.graveyard[0].id } });
    const floor = h.core.record!.game!.passHeldUntil!;
    await act(h, p2, 'armadilha', { type: 'TRAP', cardId: state.players[1].hand[0].id, targetId: state.graveyard[0].id });
    expect(h.core.record!.game!.passHeldUntil).toBeGreaterThanOrEqual(floor);
  });
  it('o PASS automático após o K recolhido pela fusão espera a cena e o piso da reação', async () => {
    const state = setup({ config: { resurrectSameTurn: true }, p1: { hand: ['A', 'A', 'A'] }, graveyard: ['K'] });
    const { h, p1, p2 } = await armed(state);
    h.advance(12_000);
    await act(h, p1, 'fusao', { type: 'FUSE_ACES', aceIds: state.players[0].hand.map((card) => card.id) as [string, string, string] });
    expect(lastState(h, p2).deadline!.runsFrom! - h.now).toBe(MAUSOLEUM_FUSION_MS);
    h.advance(MAUSOLEUM_FUSION_MS);
    await act(h, p1, 'rei', { type: 'RESURRECT_PLUS', special: { cardId: state.graveyard[0].id } });
    expect(phaseOf(h).kind).toBe('REACTION');
    const runsFrom = lastState(h, p2).deadline!.runsFrom!;
    expect(runsFrom - h.now).toBeGreaterThanOrEqual(SPECIAL_MOMENT_MS.first);
    await h.send(p2, { t: 'act', id: 'auto-passe', epoch: h.core.record!.epoch, action: { type: 'PASS' }, auto: true });
    h.advance(runsFrom - h.now + TIMERS.reactionMinMs - 1);
    expect(phaseOf(h).kind).toBe('REACTION');
    h.advance(1);
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    expect(lastState(h, p1).deadline!.at - h.now).toBe(18_000);
  });
  it('Equipar: 40 s; as numéricas restantes vão para a fileira; conta estouro para quem não confirmou', async () => {
    const { h, p1 } = await armed(
      setup({
        round: 1,
        roundKind: 'EQUIP',
        phase: { kind: 'EQUIP' },
        p1: { pending: [3, 4], attack: [7, 7, 7] },
        p2: { pending: [5, 6], defense: [8, 8] },
      }),
    );
    const rec = h.core.record!;
    const epoch = rec.epoch;
    h.advance(TIMERS.equipMs + TIMERS.graceMs);
    const [a, b] = rec.game!.state.players;
    expect(rec.game!.state.round).toBe(2);
    // Cada numérica vai para a fileira com menos cartas (empate: Defesa).
    expect([values(a!.attackRow), values(a!.defenseRow)]).toEqual([[7, 7, 7], [3, 4]]);
    expect([values(b!.attackRow), values(b!.defenseRow)]).toEqual([[5, 6], [8, 8]]);
    expect(rec.game!.steps).toEqual([{ player: 'system', action: { type: 'TIMEOUT' } }]);
    expect(rec.game!.strikes).toEqual({ p1: 1, p2: 1 });
    expect(rec.epoch).toBe(epoch + 1);
    expect(rec.game!.phaseDeadlineAt).toBe(h.now + TIMERS.equipMs + paced(lastState(h, p1)));
  });

  it('Escolha da ordem: 10 s; ataca primeiro; prazo novo de 30 s; não conta estouro', async () => {
    const { h, p1, p2 } = await armed(setup({ round: 3, roundKind: 'ATTACK', phase: { kind: 'ORDER_CHOICE', player: 'p1' } }));
    const rec = h.core.record!;
    expect(rec.game!.phaseDeadlineAt).toBe(h.now + TIMERS.orderMs);
    h.advance(TIMERS.orderMs + TIMERS.graceMs);
    expect(rec.game!.state.turnOrder[0]).toBe('p1');
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    expect(rec.game!.strikes).toEqual({ p1: 0, p2: 0 });
    for (const sock of [p1, p2]) {
      const st = lastState(h, sock);
      expect(st.deadline).toEqual(pacedDeadline(st, 'TURN', h.now, TIMERS.turnMs, ['p1']));
    }
    expect(rec.game!.phaseStartedAt).toBe(h.now);
  });

  it('Turno: 30 s; com Ataque monta declara (abre a reação de 8 s); sem Ataque encerra o turno; conta estouro', async () => {
    const full = await armed(setup({ p1: { attack: [9] } }));
    full.h.advance(TIMERS.turnMs + TIMERS.graceMs);
    expect(phaseOf(full.h)).toEqual({ kind: 'REACTION', responder: 'p2', trigger: 'ATTACK' });
    expect(full.h.core.record!.game!.strikes).toEqual({ p1: 1, p2: 0 });
    expect(lastState(full.h, full.p2).deadline).toEqual(pacedDeadline(lastState(full.h, full.p2), 'REACTION', full.h.now, TIMERS.reactionMs, ['p2']));
    expect(lastState(full.h, full.p2).pausedTurnMs).toBeUndefined();

    const empty = await armed(setup({}));
    empty.h.advance(TIMERS.turnMs + TIMERS.graceMs);
    expect(phaseOf(empty.h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p2' });
    expect(empty.h.core.record!.game!.strikes).toEqual({ p1: 1, p2: 0 });
    expect(lastState(empty.h, empty.p1).deadline).toEqual(pacedDeadline(lastState(empty.h, empty.p1), 'TURN', empty.h.now, TIMERS.turnMs, ['p2']));
  });

  it('Janela de reação: 8 s; passa; o ataque se resolve e o próximo turno começa com 30 s; não conta estouro', async () => {
    const { h, p1, p2 } = await armed(setup({ p1: { attack: [9] } }));
    await act(h, p1, 'atk', { type: 'DECLARE_ATTACK' });
    expect(phaseOf(h)).toMatchObject({ kind: 'REACTION', trigger: 'ATTACK' });
    expect(lastState(h, p2).deadline).toEqual(pacedDeadline(lastState(h, p2), 'REACTION', h.now, TIMERS.reactionMs, ['p2']));
    const rec = h.core.record!;
    h.advance(paced(lastState(h, p2)) + TIMERS.reactionMs + TIMERS.graceMs);
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p2' });
    expect(rec.game!.state.players[1]!.hp).toBeLessThan(100);
    expect(rec.game!.strikes).toEqual({ p1: 0, p2: 0 });
    expect(rec.game!.steps.at(-1)).toEqual({ player: 'system', action: { type: 'TIMEOUT' } });
    expect(lastState(h, p1).deadline).toEqual(pacedDeadline(lastState(h, p1), 'TURN', h.now, TIMERS.turnMs, ['p2']));
  });
});

describe('a partida 1 da sala por link dá mais tempo (convite, §2)', () => {
  const inGame = async (state: GameState, gameNo: number, origin?: 'QUEUE'): Promise<{ h: Harness; at: number }> => {
    const { h } = await Harness.fromState(state);
    const record = h.core.record!;
    record.gameNo = gameNo;
    record.game!.gameNo = gameNo;
    if (origin) record.origin = origin;
    h.arm();
    return { h, at: record.game!.phaseDeadlineAt! - h.now };
  };
  const ORDER = (): GameState => setup({ phase: { kind: 'ORDER_CHOICE', player: 'p1' } });
  const REACTION = (): GameState => setup({ phase: { kind: 'REACTION', trigger: 'ATTACK', responder: 'p2' }, p1: { attack: [5] } });

  it.each([
    ['o Equipar', EQUIP_STATE, 90_000, 40_000],
    ['a ordem', ORDER, 20_000, 10_000],
    ['o turno', () => setup({}), 60_000, 30_000],
    ['a reação', REACTION, 8_000, 8_000],
  ])('%s', async (_name, state, first, usual) => {
    expect((await inGame(state(), 1)).at).toBe(first);
    expect((await inGame(state(), 2)).at).toBe(usual);
    expect((await inGame(state(), 1, 'QUEUE')).at).toBe(usual);
  });
});

describe('prazo mostrado e margem de rede (§6.6)', () => {
  it('o prazo enviado é o mostrado; o estouro só vem 500 ms depois', async () => {
    const { h, p1 } = await Harness.playing();
    const at = lastState(h, p1).deadline!.at;
    expect(at).toBe(h.now + OPENING_MS + INITIATIVE_DRAW_MS + 90_000);
    // O prazo da fase é o `at` mais a margem; a varredura (20 s) vem antes, então o alarme é o dela.
    expect(h.core.record!.agenda).toContainEqual({ kind: 'phase', at: at + TIMERS.graceMs, epoch: h.core.record!.epoch });
    expect(h.alarm).toBe(h.now + TIMERS.presenceSweepMs);
    h.advance(OPENING_MS + INITIATIVE_DRAW_MS + 90_400);
    expect(h.core.record!.game!.state.phase.kind).toBe('EQUIP');
    expect(h.core.record!.game!.state.round).toBe(1);
    h.advance(100);
    expect(h.core.record!.game!.state.round).toBe(2);
  });

  it('jogada dentro da margem de rede vale', async () => {
    const { h, p1 } = await armed(EQUIP_STATE());
    h.advance(40_200);
    await act(h, p1, 'late', { type: 'EQUIP', destinations: ['ATK', 'DEF'] });
    expect(p1.inbox.at(-1)).toMatchObject({ t: 'ack', id: 'late', ok: true });
    expect(h.core.record!.game!.state.players[0]!.equipSubmitted).toBe(true);
    // O estouro vem na hora marcada, só para quem faltou.
    h.advance(300);
    expect(h.core.record!.game!.strikes).toEqual({ p1: 0, p2: 1 });
  });

  it('o alarme pedido à casca é o do prazo mais cedo e vira nulo no fim da partida', async () => {
    const { h, p1 } = await armed(setup({}));
    expect(h.alarm).toBe(h.now + TIMERS.turnMs + TIMERS.graceMs);
    await h.send(p1, { t: 'concede', id: 'c' });
    expect(h.core.record!.game!.phaseDeadlineAt).toBeNull();
    // Fim de partida: sem prazo de fase nem varredura; os dois conectados, então só o teto fica.
    expect(h.core.record!.agenda.map((item) => item.kind)).toEqual(['hardExpiry']);
  });
});

describe('alarme: chave de época (§6.4)', () => {
  it('PENDÊNCIA: alarme atrasado depois da troca de fase não muda nada', async () => {
    const { h, p1, p2 } = await Harness.playingMatched();
    const rec = h.core.record!;
    h.advance(10_000);
    const oldEpoch = rec.epoch;
    const oldAt = h.now + 30_000 + TIMERS.graceMs;
    for (const [sock, id] of [[p1, 'a1'], [p2, 'a2']] as const) {
      const action = legalActions(viewFor(rec.game!.state, sock.seat!)).find((candidate) => candidate.type === 'EQUIP')!;
      await act(h, sock, id, action as PlayerAction);
    }
    expect(rec.epoch).toBe(oldEpoch + 1);
    expect(rec.game!.state.round).toBe(2);

    // O item velho ficou para trás na agenda (aqui, posto à mão): vence depois da troca de fase.
    rec.agenda.push({ kind: 'phase', at: oldAt, epoch: oldEpoch });
    const before = JSON.stringify([rec.seq, rec.epoch, rec.game]);
    const inbox = [p1.inbox.length, p2.inbox.length];
    h.now = oldAt;
    const effects = h.core.onAlarm(h.sockets, oldAt);
    h.apply(effects);
    expect(JSON.stringify([rec.seq, rec.epoch, rec.game])).toBe(before);
    expect([p1.inbox.length, p2.inbox.length]).toEqual(inbox);
    expect(effects.send).toEqual([]);
    expect(effects.logs).toEqual([]);
    // O item velho foi descartado e o alarme segue o prazo da fase nova.
    expect(rec.agenda.filter((item) => item.kind === 'phase')).toHaveLength(1);
    expect(rec.agenda.find((item) => item.kind === 'phase')!.epoch).toBe(rec.epoch);
    expect(effects.alarm).toBe(rec.game!.phaseDeadlineAt! + TIMERS.graceMs);
  });

  it('alarme repetido (mesmo instante duas vezes) não aplica duas vezes', async () => {
    const { h } = await armed(EQUIP_STATE());
    const rec = h.core.record!;
    const at = rec.game!.phaseDeadlineAt! + TIMERS.graceMs;
    h.now = at;
    h.apply(h.core.onAlarm(h.sockets, at));
    const seq = rec.seq;
    const snapshot = JSON.stringify(rec);
    expect(rec.game!.steps).toHaveLength(1);
    expect(rec.game!.strikes).toEqual({ p1: 1, p2: 1 });
    const again = h.core.onAlarm(h.sockets, at);
    h.apply(again);
    expect(rec.seq).toBe(seq);
    expect(JSON.stringify(rec)).toBe(snapshot);
    expect(again.send).toEqual([]);
    expect(again.persist).toBe(false);
    // Mesmo se a plataforma repetir o alarme do item já consumido, a agenda não o traz de volta.
    expect(again.alarm).toBe(rec.game!.phaseDeadlineAt! + TIMERS.graceMs);
  });

  it('item de partida acabada, de época velha e PASS guardado inexistente não fazem nada; a varredura vencida é consumida e a próxima agendada', async () => {
    const empty = new Harness();
    expect(empty.core.onAlarm([], 5)).toMatchObject({ alarm: null, persist: false, send: [] });

    const { h, p1 } = await armed(setup({ p1: { hand: ['K'] } }));
    const rec = h.core.record!;
    rec.agenda.push({ kind: 'reactionMin', at: h.now, epoch: rec.epoch }); // sem PASS guardado
    rec.agenda.push({ kind: 'reactionMin', at: h.now, epoch: rec.epoch - 1 });
    rec.agenda.push({ kind: 'presenceSweep', at: h.now, gameNo: 2 });
    const snapshot = JSON.stringify(rec.game);
    const effects = h.core.onAlarm(h.sockets, h.now);
    expect(JSON.stringify(rec.game)).toBe(snapshot);
    expect(effects.send).toEqual([]);
    // A varredura vencida saiu da agenda e a próxima foi agendada daqui a 20 s (nenhum tipo fica vencido).
    expect(rec.agenda.filter((item) => item.kind === 'presenceSweep')).toEqual([
      { kind: 'presenceSweep', at: h.now + TIMERS.presenceSweepMs, gameNo: 2 },
    ]);
    expect(rec.agenda.some((item) => item.kind === 'reactionMin')).toBe(false);

    await h.send(p1, { t: 'concede', id: 'c' });
    rec.agenda.push({ kind: 'phase', at: h.now, epoch: rec.epoch });
    const finished = JSON.stringify(rec.game);
    h.core.onAlarm(h.sockets, h.now + 1);
    expect(JSON.stringify(rec.game)).toBe(finished);
  });
});

describe('turno pausa na janela do oponente (§6.2)', () => {
  it('turno pausa na janela do K e volta com o que sobrou', async () => {
    const state = setup({ p1: { hand: ['K'] } });
    const kId = handId(state, 'p1', 'K');
    const { h, p1, p2 } = await armed(state);
    h.advance(10_000);
    await act(h, p1, 'k', { type: 'PLAY_K', cardIds: [kId] });
    const rec = h.core.record!;
    expect(rec.game!.pausedTurnMs).toBe(20_000);
    // A janela começa com a folga do momento do K, que p2 vê (A9a).
    for (const sock of [p1, p2]) {
      const st = lastState(h, sock);
      expect(st.pausedTurnMs).toBe(20_000);
      // E o ritmo da janela que p1 vê abrir para p2 (2026-12-14).
      expect(st.deadline).toEqual({ kind: 'REACTION', at: h.now + 8_000 + MOMENT + paced(st), players: ['p2'], runsFrom: h.now + MOMENT + paced(st) });
    }
    h.advance(3_000); // o piso de 2 s já passou: o PASS vale na hora
    await act(h, p2, 'p', { type: 'PASS' });
    expect(p2.inbox.at(-1)).toMatchObject({ t: 'ack', ok: true, seq: rec.seq });
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    for (const sock of [p1, p2]) {
      const st = lastState(h, sock);
      expect(st.deadline).toEqual({ kind: 'TURN', at: h.now + 20_000, players: ['p1'] });
      expect(st.pausedTurnMs).toBeUndefined();
    }
    expect(rec.game!.pausedTurnMs).toBeNull();
    // O turno retomado estoura no prazo que sobrou, não nos 30 s cheios.
    h.advance(20_499);
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    h.advance(1);
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p2' });
  });

  it('K jogado quase no fim do turno volta com o pouco que sobrou, sem piso', async () => {
    const state = setup({ p1: { hand: ['K'] } });
    const { h, p1, p2 } = await armed(state);
    h.advance(29_700);
    await act(h, p1, 'k', { type: 'PLAY_K', cardIds: [handId(state, 'p1', 'K')] });
    expect(h.core.record!.game!.pausedTurnMs).toBe(300);
    h.advance(TIMERS.reactionMinMs);
    await act(h, p2, 'p', { type: 'PASS' });
    expect(lastState(h, p1).deadline!.at).toBe(h.now + 300);
  });

  it('K jogado depois do prazo (dentro da margem) volta com 0, não negativo', async () => {
    const state = setup({ p1: { hand: ['K'] } });
    const { h, p1, p2 } = await armed(state);
    h.advance(30_200);
    await act(h, p1, 'k', { type: 'PLAY_K', cardIds: [handId(state, 'p1', 'K')] });
    expect(h.core.record!.game!.pausedTurnMs).toBe(0);
    h.advance(TIMERS.reactionMinMs);
    await act(h, p2, 'p', { type: 'PASS' });
    expect(lastState(h, p1).deadline!.at).toBe(h.now);
  });

  it('Reflect na reação ao ataque: a resposta do atacante tem o prazo da reação, e o turno seguinte começa cheio', async () => {
    const state = setup({ p1: { attack: [9], attackBuffs: ['J'] }, p2: { hand: ['K', 'J', 'Q'] } });
    const { h, p1, p2 } = await armed(state);
    h.advance(12_000);
    await act(h, p1, 'atk', { type: 'DECLARE_ATTACK' });
    h.advance(TIMERS.reactionMinMs);
    await act(h, p2, 'r', {
      type: 'REFLECT',
      kId: handId(state, 'p2', 'K'),
      jId: handId(state, 'p2', 'J'),
      qId: handId(state, 'p2', 'Q'),
    });
    const rec = h.core.record!;
    expect(phaseOf(h)).toMatchObject({ kind: 'REACTION', responder: 'p1', trigger: 'REFLECT_PLAYED' });
    // A cena do Reflect entra como folga de cena (sub-projeto 6 §9).
    expect(lastState(h, p1).deadline!.at).toBe(h.now + TIMERS.reactionMs + SCENE_MS.ReflectPlayed! + paced(lastState(h, p1)));
    // O ataque encerra o turno: não há tempo de turno para guardar.
    expect(rec.game!.pausedTurnMs).toBeNull();
    h.advance(TIMERS.reactionMinMs);
    await act(h, p1, 'p', { type: 'PASS' });
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p2' });
    // O ataque refletido (`ReflectTriggered`) também tem cena: o turno começa cheio, mais a folga dela.
    expect(lastState(h, p2).deadline).toEqual({
      kind: 'TURN',
      at: h.now + 30_000 + SCENE_MS.ReflectTriggered! + paced(lastState(h, p2)),
      players: ['p2'],
      runsFrom: h.now + SCENE_MS.ReflectTriggered! + paced(lastState(h, p2)),
    });
  });

  it('Devastação → Reflect → resposta: o turno de quem lançou volta com o tempo que tinha (F3)', async () => {
    const state = setup({ p1: { hand: ['K', 'A', 'J'] }, p2: { attack: [5], hand: ['K', 'J', 'Q'] } });
    const { h, p1, p2 } = await armed(state);
    h.advance(12_000);
    await act(h, p1, 'dev', {
      type: 'DEVASTATE',
      kId: handId(state, 'p1', 'K'),
      aId: handId(state, 'p1', 'A'),
      xId: handId(state, 'p1', 'J'),
      row: 'ATK',
    });
    expect(phaseOf(h)).toMatchObject({ kind: 'REACTION', responder: 'p2', trigger: 'DEVASTATION' });
    expect(h.core.record!.game!.pausedTurnMs).toBe(18_000);
    h.advance(TIMERS.reactionMinMs);
    await act(h, p2, 'ref', {
      type: 'REFLECT',
      kId: handId(state, 'p2', 'K'),
      jId: handId(state, 'p2', 'J'),
      qId: handId(state, 'p2', 'Q'),
    });
    expect(phaseOf(h)).toMatchObject({ kind: 'REACTION', responder: 'p1', trigger: 'REFLECT_PLAYED' });
    // De uma reação para outra, o tempo guardado do turno fica.
    expect(h.core.record!.game!.pausedTurnMs).toBe(18_000);
    h.advance(TIMERS.reactionMinMs);
    await act(h, p1, 'p', { type: 'PASS' });
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    // A Devastação volta e derruba a fileira de quem lançou: o passo ganha a folga da cena dela (sub-projeto 6 §9, fatia 3).
    expect(lastState(h, p1).deadline!.at).toBe(h.now + SCENE_MS.RowDevastated! + 18_000);
  });

  it('a janela de um ataque não guarda tempo do turno, e o Ás na reação só soma a folga do momento dele (A9a)', async () => {
    const state = setup({ p1: { attack: [9], attackBuffs: ['J'] }, p2: { hand: ['A'] } });
    const { h, p1, p2 } = await armed(state);
    await act(h, p1, 'atk', { type: 'DECLARE_ATTACK' });
    const rec = h.core.record!;
    expect(rec.game!.pausedTurnMs).toBeNull();
    const at = rec.game!.phaseDeadlineAt;
    const target = state.players[0]!.attackBuffs[0]!.id;
    h.advance(500);
    await act(h, p2, 'trap', { type: 'TRAP', cardId: handId(state, 'p2', 'A'), targetId: target });
    expect(p2.inbox.at(-1)).toMatchObject({ t: 'ack', ok: true });
    expect(rec.game!.phaseDeadlineAt).toBe(at! + MOMENT);
    expect(phaseOf(h)).toMatchObject({ kind: 'REACTION' });
  });
});

describe('piso da janela de reação (§6.3)', () => {
  async function kWindow(extra: Parameters<typeof setup>[0] = {}): Promise<Room & { state: GameState }> {
    const state = setup({ p1: { hand: ['K'] }, ...extra });
    const room = await armed(state);
    await act(room.h, room.p1, 'k', { type: 'PLAY_K', cardIds: [handId(state, 'p1', 'K')] });
    return { ...room, state };
  }

  it('TRAP antes de 2 s vale na hora; o PASS depois dele fica guardado (held) e vale no fim do momento do Ás (bloco A, A9a)', async () => {
    const { h, p1, p2, state } = await kWindow({ p2: { hand: ['A'] } });
    const rec = h.core.record!;
    const opened = rec.game!.phaseStartedAt;
    expect(opened).toBe(h.now);
    const seq = rec.seq;
    const epoch = rec.epoch;
    const p1Inbox = p1.inbox.length;

    // O Ás (TRAP) vale na hora e não fecha a janela.
    h.advance(300);
    const guardId = rec.game!.state.players[0]!.guard[0]!.id;
    await act(h, p2, 'trap', { type: 'TRAP', cardId: handId(state, 'p2', 'A'), targetId: guardId });
    expect(p2.inbox.at(-1)).toMatchObject({ t: 'ack', id: 'trap', ok: true, seq: seq + 1 });
    expect(rec.epoch).toBe(epoch);
    expect(phaseOf(h)).toMatchObject({ kind: 'REACTION' });

    // O PASS em 600 ms fica guardado: o atacante vê o momento do Ás desde os 300 ms, até o fim do impacto.
    const floor = opened + 300 + MOMENT + MOMENT_TAIL_MS;
    h.advance(300);
    expect(h.now).toBe(opened + 600);
    const seqBefore = rec.seq;
    await act(h, p2, 'pass', { type: 'PASS' });
    expect(p2.inbox.at(-1)).toEqual({ t: 'ack', id: 'pass', ok: true, held: true });
    expect(rec.seq).toBe(seqBefore);
    expect(phaseOf(h)).toMatchObject({ kind: 'REACTION' });
    expect(rec.game!.heldPass).toEqual({ epoch: rec.epoch, id: 'pass' });
    expect(rec.agenda).toContainEqual({ kind: 'reactionMin', at: floor, epoch: rec.epoch });
    expect(h.alarm).toBe(floor);
    // O oponente não recebeu nada do PASS.
    expect(p1.inbox.length).toBe(p1Inbox + 1); // só o `state` da jogada do Ás
    expect(h.messages(p1, 'state').at(-1)!.view.phase).toMatchObject({ kind: 'REACTION' });

    // Repetir o mesmo id devolve o mesmo ack; outra jogada do respondente nessa época vira ALREADY_PASSED.
    await act(h, p2, 'pass', { type: 'PASS' });
    expect(p2.inbox.at(-1)).toEqual({ t: 'ack', id: 'pass', ok: true, held: true });
    await act(h, p2, 'pass-2', { type: 'PASS' });
    expect(p2.inbox.at(-1)).toMatchObject({ ok: false, code: 'ALREADY_PASSED' });
    await act(h, p2, 'outra', { type: 'TRAP', cardId: 'x', targetId: 'y' });
    expect(p2.inbox.at(-1)).toMatchObject({ ok: false, code: 'ALREADY_PASSED' });
    // Quem não é o respondente recebe o erro do motor, não o ALREADY_PASSED.
    await act(h, p1, 'p1-pass', { type: 'PASS' });
    expect(p1.inbox.at(-1)).toMatchObject({ ok: false, code: 'NOT_YOUR_TURN' });

    // No piso o PASS é aplicado.
    h.advance(floor - 1 - h.now);
    expect(phaseOf(h)).toMatchObject({ kind: 'REACTION' });
    const inbox1 = p1.inbox.length;
    h.advance(1);
    expect(h.now).toBe(floor);
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    expect(rec.game!.steps.at(-1)).toEqual({ player: 'p2', action: { type: 'PASS' } });
    expect(rec.game!.heldPass).toBeNull();
    expect(rec.agenda.some((item) => item.kind === 'reactionMin')).toBe(false);
    expect(h.messages(p1, 'state').length).toBeGreaterThan(0);
    expect(p1.inbox.length).toBe(inbox1 + 1);
    expect(h.messages(p1, 'state').at(-1)!.view.phase).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    expect(h.messages(p1, 'state').at(-1)!.seq).toBe(rec.seq);
    // Depois de aplicado, o mesmo id continua devolvendo o ack guardado.
    await act(h, p2, 'pass', { type: 'PASS' });
    expect(p2.inbox.at(-1)).toEqual({ t: 'ack', id: 'pass', ok: true, held: true });
  });

  it('PASS exatamente aos 2 s vale na hora; o guardado persiste no registro', async () => {
    const { h, p2 } = await kWindow();
    const persisted = h.persisted;
    h.advance(1_999);
    await act(h, p2, 'a', { type: 'PASS' });
    expect(h.persisted).toBe(persisted + 1);
    expect(p2.inbox.at(-1)).toMatchObject({ held: true });

    const second = await kWindow();
    second.h.advance(2_000);
    await act(second.h, second.p2, 'b', { type: 'PASS' });
    expect(second.p2.inbox.at(-1)).toMatchObject({ ok: true, seq: second.h.core.record!.seq });
    expect(phaseOf(second.h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
  });

  it('o passe automático logo depois de um Ás tardio fica guardado até o fim do momento dele, e a época nova esquece o piso (bloco A, A9a)', async () => {
    const state = setup({ p1: { attack: [9], attackBuffs: ['J'] }, p2: { hand: ['A'] } });
    const { h, p1, p2 } = await armed(state);
    await act(h, p1, 'atk', { type: 'DECLARE_ATTACK' });
    const rec = h.core.record!;
    // Depois dos 2 s: sem o momento, o PASS valeria na hora e cortaria o Ás que o atacante ainda vê.
    h.advance(2_500);
    const used = h.now;
    await act(h, p2, 'trap', { type: 'TRAP', cardId: handId(state, 'p2', 'A'), targetId: state.players[0]!.attackBuffs[0]!.id });
    await h.send(p2, { t: 'act', id: 'auto', epoch: rec.epoch, action: { type: 'PASS' }, auto: true });
    expect(p2.inbox.at(-1)).toEqual({ t: 'ack', id: 'auto', ok: true, held: true });
    expect(rec.agenda).toContainEqual({ kind: 'reactionMin', at: used + MOMENT + MOMENT_TAIL_MS, epoch: rec.epoch });
    h.advance(MOMENT + MOMENT_TAIL_MS - 1);
    expect(phaseOf(h)).toMatchObject({ kind: 'REACTION' });
    h.advance(1);
    // O golpe resolve e encerra o turno de p1.
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p2' });
    expect(rec.game!.passHeldUntil).toBeNull();
  });

  it('o PASS guardado conta como jogada voluntária do respondente quando é aplicado', async () => {
    const { h, p2 } = await kWindow();
    const rec = h.core.record!;
    rec.game!.strikes.p2 = 2;
    await act(h, p2, 'a', { type: 'PASS' });
    expect(rec.game!.strikes.p2).toBe(2);
    h.advance(2_000);
    expect(rec.game!.strikes.p2).toBe(0);
  });

  it('applyHeldPass sem PASS guardado, de outra época ou fora da janela não faz nada', async () => {
    const { h } = await kWindow();
    const rec = h.core.record!;
    const seq = rec.seq;
    expect(applyHeldPass(rec, h.now)).toEqual([]);
    rec.game!.heldPass = { epoch: rec.epoch - 1, id: 'velho' };
    expect(applyHeldPass(rec, h.now)).toEqual([]);
    expect(rec.seq).toBe(seq);
    const other = await armed(setup({}));
    other.h.core.record!.game!.heldPass = { epoch: other.h.core.record!.epoch, id: 'x' };
    expect(applyHeldPass(other.h.core.record!, other.h.now)).toEqual([]);
  });

  it('época nova com PASS guardado (a fase muda antes do piso): o guardado e o item reactionMin saem; o item velho, se sobrar, não vale', async () => {
    const { h, p1, p2 } = await kWindow();
    const rec = h.core.record!;
    const opened = rec.game!.phaseStartedAt;
    const oldEpoch = rec.epoch;
    await act(h, p2, 'a', { type: 'PASS' });
    expect(rec.game!.heldPass).not.toBeNull();
    expect(rec.agenda.some((item) => item.kind === 'reactionMin')).toBe(true);

    // O estouro da janela chega antes dos 2 s (injetado direto): a fase muda com o PASS ainda guardado.
    applyTimeout(rec, h.now);
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    expect(rec.epoch).toBe(oldEpoch + 1);
    expect(rec.game!.heldPass).toBeNull();
    expect(rec.agenda.some((item) => item.kind === 'reactionMin')).toBe(false);

    // Mesmo que o item velho tivesse ficado na agenda, a época dele já passou: nada muda.
    rec.agenda.push({ kind: 'reactionMin', at: opened + TIMERS.reactionMinMs, epoch: oldEpoch });
    const seq = rec.seq;
    const snapshot = JSON.stringify(rec.game);
    const inbox = [p1.inbox.length, p2.inbox.length];
    h.advance(TIMERS.reactionMinMs);
    expect(rec.seq).toBe(seq);
    expect(JSON.stringify(rec.game)).toBe(snapshot);
    expect([p1.inbox.length, p2.inbox.length]).toEqual(inbox);
    expect(rec.agenda.some((item) => item.kind === 'reactionMin')).toBe(false);
  });
});

describe('estouros e W.O. (§7.3)', () => {
  /** Cenário: o p1 nunca age; o p2 joga a primeira jogada legal sempre que é a vez dele. */
  async function afkP1(): Promise<{ room: Room; strikes: Array<[string, number]>; kinds: string[] }> {
    const room = await armed(
      setup({ round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { pending: [3, 4] }, p2: { pending: [5, 6] } }),
    );
    const { h, p2 } = room;
    const rec = h.core.record!;
    const strikes: Array<[string, number]> = [];
    const kinds: string[] = [];
    for (let i = 0; i < 200 && rec.status === 'PLAYING'; i += 1) {
      const state = rec.game!.state;
      const acting = actingPlayers(state);
      if (acting.includes('p2')) {
        const action = legalActions(viewFor(state, 'p2'))[0]!;
        if (state.phase.kind === 'REACTION') h.advance(TIMERS.reactionMinMs); // o PASS só vale depois do piso
        await act(h, p2, `v${i}`, action as PlayerAction);
        continue;
      }
      const before = rec.game!.strikes.p1;
      const kind = state.phase.kind;
      h.advance(h.alarm! - h.now);
      if (rec.game!.strikes.p1 !== before) {
        strikes.push([kind, rec.game!.strikes.p1]);
        kinds.push(kind);
      }
    }
    return { room, strikes, kinds };
  }

  it('estouros: Equipar + Turno + Equipar seguidos (mistura de fases) → W.O. AFK; a partida acaba pelo servidor', async () => {
    const { room, strikes } = await afkP1();
    const { h, p1, p2 } = room;
    const rec = h.core.record!;
    // Entre dois Turnos do mesmo jogador há sempre um Equipar, então a mistura que acontece de fato é esta.
    expect(strikes).toEqual([
      ['EQUIP', 1],
      ['ATTACK_MAIN', 2],
      ['EQUIP', 3],
    ]);
    expect(rec.status).toBe('FINISHED');
    expect(rec.outcome).toEqual({ gameNo: 2, result: { kind: 'WIN', winner: 'p2', reason: 'FORFEIT' }, cause: 'AFK', durationMs: expect.any(Number) });
    expect(rec.score).toEqual({ p1: 0, p2: 1 });
    expect(rec.game!.steps.at(-1)).toEqual({ player: 'system', action: { type: 'FORFEIT', loser: 'p1' } });
    const evts = h.logs.map((line) => line.evt);
    expect(evts.slice(-3)).toEqual(['wo.applied', 'game.ended', 'game.replay']);
    expect(h.logs).toContainEqual({ evt: 'wo.applied', code: CODE, gameNo: 2, loser: 'p1', cause: 'AFK' });
    for (const sock of [p1, p2]) {
      expect(h.messages(sock, 'room').at(-1)).toMatchObject({ status: 'FINISHED', outcome: { cause: 'AFK' } });
    }
    expect(h.alarm).toBe(rec.agenda.length ? Math.min(...rec.agenda.map((item) => item.at)) : null);
    expect(rec.game!.phaseDeadlineAt).toBeNull();
  });

  it('jogada voluntária zera os estouros, em qualquer fase (inclusive PASS)', async () => {
    const state = setup({ p1: { attack: [9] } });
    const { h, p1, p2 } = await armed(state);
    const rec = h.core.record!;
    rec.game!.strikes.p1 = 2;
    rec.game!.strikes.p2 = 2;
    await act(h, p1, 'atk', { type: 'DECLARE_ATTACK' });
    expect(rec.game!.strikes).toEqual({ p1: 0, p2: 2 });
    h.advance(TIMERS.reactionMinMs);
    await act(h, p2, 'pass', { type: 'PASS' });
    expect(rec.game!.strikes).toEqual({ p1: 0, p2: 0 });
  });

  it('o terceiro estouro seguido do Turno dá W.O. mesmo sem Equipar no meio; dois estouros não bastam', async () => {
    const { h } = await armed(setup({}));
    const rec = h.core.record!;
    rec.game!.strikes.p1 = 2;
    h.advance(TIMERS.turnMs + TIMERS.graceMs);
    expect(rec.status).toBe('FINISHED');
    expect(rec.outcome).toMatchObject({ cause: 'AFK', result: { kind: 'WIN', winner: 'p2', reason: 'FORFEIT' } });
    expect(rec.game!.strikes.p1).toBe(3);

    const two = await armed(setup({}));
    two.h.core.record!.game!.strikes.p1 = 1;
    two.h.advance(TIMERS.turnMs + TIMERS.graceMs);
    expect(two.h.core.record!.status).toBe('PLAYING');
  });

  it('estouro da Escolha da ordem e da janela de reação não contam', async () => {
    const order = await armed(setup({ round: 3, roundKind: 'ATTACK', phase: { kind: 'ORDER_CHOICE', player: 'p1' } }));
    order.h.core.record!.game!.strikes.p1 = 2;
    order.h.advance(TIMERS.orderMs + TIMERS.graceMs);
    expect(order.h.core.record!.game!.strikes).toEqual({ p1: 2, p2: 0 });
    expect(order.h.core.record!.status).toBe('PLAYING');

    const react = await armed(setup({ p1: { attack: [9] } }));
    await act(react.h, react.p1, 'atk', { type: 'DECLARE_ATTACK' });
    react.h.core.record!.game!.strikes.p2 = 2;
    react.h.advance(TIMERS.reactionMs + TIMERS.graceMs);
    expect(react.h.core.record!.game!.strikes).toEqual({ p1: 0, p2: 2 });
    expect(react.h.core.record!.status).toBe('PLAYING');
  });

  it('Equipar: quem já confirmou ou não tem numéricas pendentes não leva estouro', async () => {
    const { h, p1 } = await armed(
      setup({ round: 1, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { pending: [3, 4] }, p2: { pending: [] } }),
    );
    // p2 sem numéricas nem chega a ser pendente: o Equipar automático cuida dele (fora do `armed`, que não roda `autoSteps`).
    autoSteps(h.core.record!, h.now);
    h.arm();
    await act(h, p1, 'e', { type: 'EQUIP', destinations: ['ATK', 'DEF'] });
    expect(h.core.record!.game!.strikes).toEqual({ p1: 0, p2: 0 });
    // Estourar o Equipar com um dos dois pendentes só soma ao pendente.
    const only = await armed(
      setup({ round: 1, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { pending: [3, 4], equipSubmitted: true }, p2: { pending: [5, 6] } }),
    );
    only.h.advance(TIMERS.equipMs + TIMERS.graceMs);
    expect(only.h.core.record!.game!.strikes).toEqual({ p1: 0, p2: 1 });
  });
});

describe('nenhum TIMEOUT injetado é recusado pelo motor', () => {
  it('joga partidas só por estouros (misturando jogadas voluntárias) até o fim; todas as chamadas ok', async () => {
    for (const seed of ['t-1', 't-2', 't-3']) {
      const { h, p1, p2 } = await Harness.playing(undefined, seed);
      const rec = h.core.record!;
      // O relógio aqui passa de 30 min de partida: sem as expirações da sala (testadas em presence.test.ts), só os estouros.
      rec.agenda = rec.agenda.filter((item) => item.kind !== 'idleExpiry' && item.kind !== 'hardExpiry');
      h.alarm = Math.min(...rec.agenda.map((item) => item.at));
      let timeouts = 0;
      for (let i = 0; i < 4_000 && rec.status === 'PLAYING'; i += 1) {
        const state = rec.game!.state;
        const who = actingPlayers(state)[0] as SeatId;
        // A cada três rodadas de espera, o jogador da vez joga de verdade (zera os estouros e evita o W.O.).
        if (i % 3 === 2) {
          const sock = who === 'p1' ? p1 : p2;
          const action = legalActions(viewFor(state, who))[0]!;
          h.advance(TIMERS.reactionMinMs);
          await act(h, sock, `v${i}`, action as PlayerAction);
        } else {
          const before = rec.game!.steps.length;
          h.advance(h.alarm! - h.now);
          timeouts += rec.game!.steps.slice(before).filter((step) => step.action.type === 'TIMEOUT').length;
        }
      }
      expect(rec.status).toBe('FINISHED');
      expect(timeouts).toBeGreaterThan(10);
      // O registro da partida reexecuta no motor sem recusa.
      const created = createGame(rec.game!.state.config, rec.game!.seed, ['p1', 'p2']);
      if (!created.ok) throw new Error('createGame falhou');
      let state = created.state;
      for (const step of rec.game!.steps) {
        const result = applyAction(state, step.player, step.action);
        expect(result.ok).toBe(true);
        if (result.ok) state = result.state;
      }
      expect(state).toEqual(rec.game!.state);
    }
  });
});

describe('a janela da Ressurreição (ponto 16)', () => {
  /** A revelação do Equipar da rodada 2: cada numérica pendente no Ataque, com P2 na iniciativa. */
  async function revealed(p1: PlayerSetup, p2: PlayerSetup, graveyard: Setup['graveyard']) {
    const room = await armed(setup({ round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, initiative: 'p2', p1, p2, graveyard }));
    const pendingOf = (seat: 'p1' | 'p2') => room.h.core.record!.game!.state.players.find((p) => p.id === seat)!.pending;
    await act(room.h, room.p1, 'e1', { type: 'EQUIP', destinations: pendingOf('p1').map(() => 'ATK' as const) });
    await act(room.h, room.p2, 'e2', { type: 'EQUIP', destinations: pendingOf('p2').map(() => 'ATK' as const) });
    return room;
  }

  it('15 s por jogador; o tempo esgotado passa só quem decide, sem estouro; a vez do segundo é época nova com prazo cheio', async () => {
    const { h, p1, p2 } = await revealed({ attack: [7, 7, 7], pending: [7] }, { attack: [8, 8, 8], pending: [8] }, [5]);
    const rec = h.core.record!;
    expect(phaseOf(h)).toEqual({ kind: 'RESURRECTION', player: 'p2', next: 'p1' });
    for (const sock of [p1, p2]) {
      const st = lastState(h, sock);
      expect(st.deadline).toEqual(pacedDeadline(st, 'RESURRECTION', h.now, TIMERS.resurrectionMs, ['p2']));
    }
    const epoch = rec.epoch;
    h.advance(paced(lastState(h, p1)) + TIMERS.resurrectionMs + TIMERS.graceMs);
    expect(phaseOf(h)).toEqual({ kind: 'RESURRECTION', player: 'p1', next: null });
    expect(rec.epoch).toBe(epoch + 1);
    expect(lastState(h, p1).deadline).toEqual({ kind: 'RESURRECTION', at: h.now + TIMERS.resurrectionMs, players: ['p1'] });
    h.advance(TIMERS.resurrectionMs + TIMERS.graceMs);
    expect(phaseOf(h)).toEqual({ kind: 'ORDER_CHOICE', player: 'p2' });
    expect(rec.game!.strikes).toEqual({ p1: 0, p2: 0 });
  });

  it('a Ressurreição que segue a cadeia mantém a época e estende o prazo pela cena; a que fecha dá à ordem 10 s mais a folga', async () => {
    const { h, p1 } = await revealed({ attack: [7, 7, 7], pending: [7], defense: [9, 9, 9] }, { pending: [2] }, [9, 5]);
    const rec = h.core.record!;
    expect(phaseOf(h)).toEqual({ kind: 'RESURRECTION', player: 'p1', next: null });
    const epoch = rec.epoch;
    const before = rec.game!.phaseDeadlineAt!;
    const graveyard = () => rec.game!.state.graveyard.filter((c) => c.kind === 'NUM');
    await act(h, p1, 'r1', { type: 'RESURRECT', cardId: graveyard().find((c) => c.kind === 'NUM' && c.value === 9)!.id, row: 'DEF' });
    expect(phaseOf(h)).toEqual({ kind: 'RESURRECTION', player: 'p1', next: null });
    expect(rec.epoch).toBe(epoch);
    expect(rec.game!.phaseDeadlineAt).toBe(before + SCENE_MS.Resurrected!);
    await act(h, p1, 'r2', { type: 'RESURRECT', cardId: graveyard()[0]!.id, row: 'ATK' });
    expect(phaseOf(h)).toEqual({ kind: 'ORDER_CHOICE', player: 'p2' });
    const st = lastState(h, p1);
    expect(st.deadline!.at - st.serverNow).toBe(TIMERS.orderMs + SCENE_MS.Resurrected! + paced(st));
  });
});

describe('folga de cena (sub-projeto 6 §9)', () => {
  const attack = SCENE_MS.AbsoluteAttack!;
  const defense = SCENE_MS.AbsoluteDefenseStarted!;

  it('a Ressurreição no próprio turno: o prazo que já corria cresce pela folga dela (fatia 4b)', async () => {
    const state = setup({ p1: { attack: [7, 7, 7, 7] }, graveyard: [5] });
    state.players[0]!.resurrections = [{ row: 'ATK', value: 7, formedAtRound: state.round }];
    const { h, p1 } = await armed(state);
    await act(h, p1, 'r', { type: 'RESURRECT', cardId: state.graveyard[0]!.id, row: 'DEF' });
    const st = lastState(h, p1);
    expect(st.deadline!.at - st.serverNow).toBe(TIMERS.turnMs + SCENE_MS.Resurrected!);
    expect(st.deadline!.runsFrom).toBe(st.serverNow + SCENE_MS.Resurrected!);
  });

  it('ataque com 4 J: o turno seguinte começa com 30 s mais a folga do Ataque Absoluto', async () => {
    const state = setup({ p1: { attack: [5, 6, 7], attackBuffs: ['J', 'J', 'J', 'J'] }, p2: { defense: [8, 9] } });
    const { h, p1, p2 } = await armed(state);
    await act(h, p1, 'atk', { type: 'DECLARE_ATTACK' });
    h.advance(TIMERS.reactionMinMs);
    await act(h, p2, 'p', { type: 'PASS' });
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p2' });
    // O golpe também tira as cartas gastas da fileira: a saída ao cemitério (2026-12-11) soma a sua folga à da cena; e o ritmo do turno que
    // começa (2026-12-14) e o da faixa do Roubo de vida (regras 27). O golpe absorvido pela cena não tem ritmo.
    const allowance = attack + ROW_EXIT_MS + PACE_MS.LifeStealReady! + PACE_MS.TurnStarted!;
    for (const sock of [p1, p2]) {
      const st = lastState(h, sock);
      expect(st.deadline!.at - st.serverNow).toBe(TIMERS.turnMs + allowance);
      expect(st.deadline!.runsFrom).toBe(st.serverNow + allowance);
    }
    // Passada a folga, quem volta à sala recebe o prazo sem `runsFrom` (o relógio já corre).
    h.advance(allowance);
    expect(stateFor(h.core.record!, 'p2', [], h.now).deadline).not.toHaveProperty('runsFrom');
    // O estouro vem no prazo com a folga, mais a margem de rede.
    h.advance(TIMERS.turnMs + TIMERS.graceMs - 1);
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p2' });
    h.advance(1);
    expect(phaseOf(h)).not.toEqual({ kind: 'ATTACK_MAIN', player: 'p2' });
  });

  it('folga de cena na mesma fase: o 4º Q estende o prazo do turno, sem trocar a época', async () => {
    const state = setup({ p1: { hand: ['Q'], defenseBuffs: ['Q', 'Q', 'Q'] } });
    const { h, p1 } = await armed(state);
    const rec = h.core.record!;
    const epoch = rec.epoch;
    const before = rec.game!.phaseDeadlineAt!;
    h.advance(10_000);
    await act(h, p1, 'q', { type: 'PLAY_Q', cardId: handId(state, 'p1', 'Q') });
    expect(rec.epoch).toBe(epoch);
    // A cena da Defesa Absoluta e o momento do Q (que o oponente vê; A9a) somam.
    const extra = defense + MOMENT;
    expect(rec.game!.phaseDeadlineAt).toBe(before + extra);
    expect(lastState(h, p1).deadline).toEqual({ kind: 'TURN', at: before + extra, players: ['p1'], runsFrom: h.now + extra });
    expect(rec.agenda.filter((item) => item.kind === 'phase')).toEqual([{ kind: 'phase', at: before + extra + TIMERS.graceMs, epoch }]);
    h.advance(before + extra + TIMERS.graceMs - h.now - 1);
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    h.advance(1);
    expect(phaseOf(h)).not.toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
  });

  it('a especial dá a folga do momento a quem decide depois, e a quem a jogou também (bloco A, ponto 1; A9a)', async () => {
    // Sem a iniciativa: com ela, o 2º J do turno é recusado pelo limite da regra 10.
    const state = setup({ initiative: 'p2', p1: { hand: ['J', 'J'] } });
    const { h, p1, p2 } = await armed(state);
    const rec = h.core.record!;
    const before = rec.game!.phaseDeadlineAt!;
    const [first, second] = state.players[0]!.hand.map((card) => card.id);
    await act(h, p1, 'j1', { type: 'PLAY_J', cardId: first! });
    expect(rec.game!.phaseDeadlineAt).toBe(before + MOMENT);
    expect(lastState(h, p2).deadline).toEqual({ kind: 'TURN', at: before + MOMENT, players: ['p1'], runsFrom: h.now + MOMENT });
    // O servidor não guarda a conta do turno (A1): a segunda especial também dá a folga cheia.
    await act(h, p1, 'j2', { type: 'PLAY_J', cardId: second! });
    expect(rec.game!.phaseDeadlineAt).toBe(before + 2 * MOMENT);
  });

  it('passo sem cena só ganha o ritmo de leitura (2026-12-14)', async () => {
    const { h, p1, p2 } = await armed(setup({ p1: { attack: [5] } }));
    await act(h, p1, 'atk', { type: 'DECLARE_ATTACK' });
    h.advance(TIMERS.reactionMinMs);
    await act(h, p2, 'p', { type: 'PASS' });
    const st = lastState(h, p2);
    expect(paced(st)).toBeGreaterThan(0);
    expect(st.deadline).toEqual(pacedDeadline(st, 'TURN', st.serverNow, TIMERS.turnMs, ['p2']));
    expect(h.core.record!.game!.clockRunsFrom).toBe(st.serverNow + paced(st));
  });
});

describe('schedulePhase e stateFor direto', () => {
  it('sem partida lança; GAME_OVER não tem prazo nem item na agenda', async () => {
    const lobby = await Harness.lobby();
    expect(() => schedulePhase(lobby.h.core.record!, { key: '', phase: { kind: 'EQUIP' }, deadlineAt: null }, [], 0)).toThrow();

    const { h } = await armed(setup({}));
    const rec = h.core.record!;
    rec.game!.state.phase = { kind: 'GAME_OVER', result: { kind: 'WIN', winner: 'p1', reason: 'HP' } };
    rec.game!.pausedTurnMs = 123;
    rec.game!.clockRunsFrom = h.now + 5_000;
    schedulePhase(rec, { key: 'outra', phase: { kind: 'EQUIP' }, deadlineAt: null }, [{ type: 'AbsoluteAttack', player: 'p1' }], h.now);
    expect(rec.game!.phaseDeadlineAt).toBeNull();
    expect(rec.game!.pausedTurnMs).toBeNull();
    expect(rec.game!.clockRunsFrom).toBeNull();
    expect(rec.agenda.some((item) => item.kind === 'phase')).toBe(false);
    expect(stateFor(rec, 'p1', [], h.now).deadline).toBeNull();
  });

  it('turno sem TurnStarted e sem tempo guardado (cenário montado de fora) começa com 30 s; com tempo guardado, retoma', async () => {
    const { h } = await Harness.fromState(setup({}));
    const rec = h.core.record!;
    schedulePhase(rec, { key: 'outra', phase: { kind: 'EQUIP' }, deadlineAt: null }, [], h.now);
    expect(rec.game!.phaseDeadlineAt).toBe(h.now + TIMERS.turnMs);
    rec.game!.pausedTurnMs = 7_000;
    schedulePhase(rec, { key: 'outra', phase: { kind: 'REACTION', responder: 'p2', trigger: 'K_PLAYED' }, deadlineAt: null }, [], h.now + 1_000);
    expect(rec.game!.phaseDeadlineAt).toBe(h.now + 1_000 + 7_000);
    // Com `TurnStarted` entre os eventos o turno é novo, mesmo havendo tempo guardado.
    rec.game!.pausedTurnMs = 7_000;
    schedulePhase(rec, { key: 'outra', phase: { kind: 'EQUIP' }, deadlineAt: null }, [{ type: 'TurnStarted', player: 'p1' }], h.now + 2_000);
    expect(rec.game!.phaseDeadlineAt).toBe(h.now + 2_000 + TIMERS.turnMs + PACE_MS.TurnStarted!);
    expect(rec.game!.pausedTurnMs).toBeNull();
  });

  it('applyTimeout em GAME_OVER... não é chamado; em REACTION não soma estouro (sem tocar nos contadores)', async () => {
    const { h } = await armed(setup({ p1: { attack: [9] } }));
    const rec = h.core.record!;
    const steps = applyTimeout(rec, h.now);
    expect(steps[0]!.events.map((e) => e.type)).toContain('AttackDeclared');
    expect(rec.game!.strikes).toEqual({ p1: 1, p2: 0 });
    expect(applyTimeout(rec, h.now)[0]!.events.map((e) => e.type)).toContain('ReactionWindowClosed');
    expect(rec.game!.strikes).toEqual({ p1: 1, p2: 0 });
  });
});

describe('marca auto', () => {
  /** p1 abre a janela de reação do p2 com o K; o p2 tem dois estouros de turno e passa com ou sem `auto`. */
  async function afterAutoPass(passAtMs: number, auto: boolean): Promise<Room> {
    const state = setup({ p1: { hand: ['K'] } });
    const room = await armed(state);
    const { h, p1, p2 } = room;
    const rec = h.core.record!;
    await act(h, p1, 'k', { type: 'PLAY_K', cardIds: [handId(state, 'p1', 'K')] });
    rec.game!.strikes.p2 = 2;
    h.advance(passAtMs);
    await h.send(p2, { t: 'act', id: 'pass', epoch: rec.epoch, action: { type: 'PASS' }, ...(auto ? { auto: true } : {}) });
    expect(p2.inbox.at(-1)).toMatchObject({ t: 'ack', id: 'pass', ok: true });
    return room;
  }

  /** Deixa o relógio correr (ninguém age) até a partida acabar ou o p2 levar o próximo estouro de turno. */
  function runToNextP2Strike(h: Harness): void {
    const rec = h.core.record!;
    for (let i = 0; i < 20 && rec.status === 'PLAYING' && rec.game!.strikes.p2 < 3; i += 1) {
      h.advance(h.alarm! - h.now);
    }
  }

  it('PASS auto guardado (a 0,5 s) e aplicado pelo alarme não zera: o terceiro estouro do p2 dá W.O. AFK', async () => {
    const { h, p2 } = await afterAutoPass(500, true);
    const rec = h.core.record!;
    expect(p2.inbox.at(-1)).toMatchObject({ held: true });
    expect(rec.game!.heldPass).toEqual({ epoch: rec.epoch, id: 'pass', auto: true });
    h.advance(TIMERS.reactionMinMs - 500);
    expect(rec.game!.heldPass).toBeNull();
    expect(rec.game!.steps.at(-1)).toEqual({ player: 'p2', action: { type: 'PASS' } });
    expect(rec.game!.strikes.p2).toBe(2);
    runToNextP2Strike(h);
    expect(rec.status).toBe('FINISHED');
    expect(rec.outcome).toMatchObject({ cause: 'AFK', result: { kind: 'WIN', winner: 'p1', reason: 'FORFEIT' } });
  });

  it('PASS auto a 3 s (aplicado na hora) não zera: o terceiro estouro do p2 dá W.O. AFK', async () => {
    const { h } = await afterAutoPass(3_000, true);
    const rec = h.core.record!;
    expect(rec.game!.steps.at(-1)).toEqual({ player: 'p2', action: { type: 'PASS' } });
    expect(rec.game!.strikes.p2).toBe(2);
    runToNextP2Strike(h);
    expect(rec.status).toBe('FINISHED');
    expect(rec.outcome).toMatchObject({ cause: 'AFK', result: { kind: 'WIN', winner: 'p1', reason: 'FORFEIT' } });
  });

  it('PASS sem auto no mesmo ponto zera a contagem (guardado e na hora)', async () => {
    const held = await afterAutoPass(500, false);
    expect(held.h.core.record!.game!.heldPass).toEqual({ epoch: held.h.core.record!.epoch, id: 'pass' });
    held.h.advance(TIMERS.reactionMinMs - 500);
    expect(held.h.core.record!.game!.strikes.p2).toBe(0);

    const now = await afterAutoPass(3_000, false);
    expect(now.h.core.record!.game!.strikes.p2).toBe(0);
  });

  it('um heldPass antigo, sem `auto`, vale como manual (sem mudar o STATE_SCHEMA)', async () => {
    const { h } = await afterAutoPass(500, true);
    const rec = h.core.record!;
    rec.game!.heldPass = { epoch: rec.epoch, id: 'pass' };
    h.advance(TIMERS.reactionMinMs - 500);
    expect(rec.game!.strikes.p2).toBe(0);
  });

  it('CHOOSE_ORDER com auto não zera; sem auto, zera', async () => {
    for (const auto of [true, false]) {
      const { h, p1 } = await armed(setup({ round: 3, roundKind: 'ATTACK', phase: { kind: 'ORDER_CHOICE', player: 'p1' } }));
      const rec = h.core.record!;
      rec.game!.strikes.p1 = 2;
      const action: PlayerAction = { type: 'CHOOSE_ORDER', first: true };
      await h.send(p1, { t: 'act', id: 'ordem', epoch: rec.epoch, action, ...(auto ? { auto: true } : {}) });
      expect(p1.inbox.at(-1)).toMatchObject({ t: 'ack', id: 'ordem', ok: true });
      expect(rec.game!.strikes.p1).toBe(auto ? 2 : 0);
    }
  });
});

describe('o Slot da Sorte (prazo, turno guardado e folga)', () => {
  /** P1 com o Mausoléu e a quina de 7 a um passo de fechar (Ressurreição no próprio turno); o cemitério guarda a 7 e a especial que o Slot sorteia. */
  function quinaState(special: 'A' | 'K'): GameState {
    const state = setup({
      config: { resurrectSameTurn: true, luckSlot: true },
      p1: { attack: [7, 7, 7, 7] },
      p2: { attack: [3], attackBuffs: ['J'] },
      graveyard: [7, special],
    });
    state.mausoleum = { permanentOwner: 'p1' };
    state.players.find((p) => p.id === 'p1')!.resurrections = [{ row: 'DEF', value: 7, formedAtRound: state.round }];
    return state;
  }
  /** Fecha a quina com a 7 do cemitério, depois de gastar `spent` ms do turno de 30 s. */
  async function closeQuina(special: 'A' | 'K', spent = 18_000) {
    const state = quinaState(special);
    const room = await armed(state);
    room.h.advance(spent);
    const seven = state.graveyard.find((c) => c.kind === 'NUM')!;
    await act(room.h, room.p1, 'quina', { type: 'RESURRECT', cardId: seven.id, row: 'ATK' });
    return room;
  }
  const slotCard = (h: Harness) => (phaseOf(h) as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card;

  it('LUCK_SLOT aberto do turno com 12 s restantes ganha 15 s mais a folga do sorteio; o turno fica guardado', async () => {
    const { h, p1, p2 } = await closeQuina('A');
    expect(phaseOf(h)).toMatchObject({ kind: 'LUCK_SLOT', player: 'p1', resume: { kind: 'ATTACK_MAIN', player: 'p1' } });
    expect(TIMERS.luckSlotMs).toBe(15_000);
    for (const sock of [p1, p2]) {
      const st = lastState(h, sock);
      const allowance = stepAllowanceMs(st.events, null);
      expect(allowance).toBeGreaterThanOrEqual(slotAllowanceMs(st.events.find((event) => event.type === 'LuckSlotDrawn')!));
      expect(st.deadline).toEqual({ kind: 'LUCK_SLOT', at: h.now + TIMERS.luckSlotMs + allowance, players: ['p1'], runsFrom: h.now + allowance });
      expect(st.pausedTurnMs).toBe(12_000);
    }
    expect(h.core.record!.game!.pausedTurnMs).toBe(12_000);
  });

  it('o escape pela folga: o prazo da fase anterior com cena não vira tempo extra no turno guardado', async () => {
    const state = quinaState('A');
    const { h, p1 } = await armed(state);
    h.advance(18_000);
    const game = h.core.record!.game!;
    game.phaseDeadlineAt! += 2_000;
    game.clockRunsFrom = h.now + 2_000;
    await act(h, p1, 'quina', { type: 'RESURRECT', cardId: state.graveyard.find((c) => c.kind === 'NUM')!.id, row: 'ATK' });
    expect(game.pausedTurnMs).toBe(12_000);
  });

  it('o USE_LUCK_SPECIAL devolve o turno com os 12 s guardados, sem TurnStarted', async () => {
    const { h, p1 } = await closeQuina('A');
    const card = slotCard(h);
    await act(h, p1, 'usar', { type: 'USE_LUCK_SPECIAL', special: { cardId: card.id, aceAction: { type: 'TRAP', targetId: h.core.record!.game!.state.players.find((p) => p.id === 'p2')!.attackBuffs[0]!.id } } });
    expect(p1.inbox.at(-1)).toMatchObject({ t: 'ack', id: 'usar', ok: true });
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    const st = lastState(h, p1);
    expect(st.events.some((e) => e.type === 'TurnStarted')).toBe(false);
    expect(st.deadline!.at - st.serverNow).toBe(12_000 + stepAllowanceMs(st.events, null));
    expect(h.core.record!.game!.pausedTurnMs).toBeNull();
  });

  it('o TIMEOUT do LUCK_SLOT devolve a carta ao cemitério, retoma o turno com os 12 s e não conta estouro', async () => {
    const { h, p1 } = await closeQuina('A');
    const card = slotCard(h);
    const rec = h.core.record!;
    const allowance = stepAllowanceMs(lastState(h, p1).events, null);
    h.advance(allowance + TIMERS.luckSlotMs + TIMERS.graceMs);
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    expect(rec.game!.state.graveyard.map((c) => c.id)).toContain(card.id);
    expect(rec.game!.strikes).toEqual({ p1: 0, p2: 0 });
    expect(rec.game!.phaseDeadlineAt! - h.now).toBe(12_000);
  });

  it('a especial sorteada é do dono: o oponente não escolhe', async () => {
    const { h, p2 } = await closeQuina('A');
    await act(h, p2, 'intruso', { type: 'USE_LUCK_SPECIAL', special: { cardId: slotCard(h).id } });
    expect(p2.inbox.at(-1)).toMatchObject({ t: 'ack', id: 'intruso', ok: false });
    expect(phaseOf(h).kind).toBe('LUCK_SLOT');
  });

  it('K sorteado abre a reação direto do turno: o turno fica guardado e o PASS do respondente espera o momento', async () => {
    const { h, p1, p2 } = await closeQuina('K');
    expect(phaseOf(h)).toMatchObject({ kind: 'REACTION', responder: 'p2', trigger: 'K_PLAYED', luckResume: { kind: 'ATTACK_MAIN', player: 'p1' } });
    const rec = h.core.record!;
    expect(rec.game!.pausedTurnMs).toBe(12_000);
    expect(lastState(h, p2).pausedTurnMs).toBe(12_000);
    const allowance = stepAllowanceMs(lastState(h, p1).events, null);
    expect(rec.game!.passHeldUntil).toBe(h.now + allowance + TIMERS.reactionMinMs);
    await act(h, p2, 'cedo', { type: 'PASS' });
    expect(p2.inbox.at(-1)).toMatchObject({ t: 'ack', id: 'cedo', ok: true, held: true });
    h.advance(allowance + TIMERS.reactionMinMs);
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    expect(lastState(h, p1).deadline!.at - h.now).toBe(12_000);
  });

  it('a chave de fase do LUCK_SLOT inclui a carta: outro Slot logo depois da escolha é época nova', () => {
    const a = quinaState('A');
    a.phase = { kind: 'LUCK_SLOT', player: 'p1', card: setup({ graveyard: ['A'] }).graveyard[0] as SpecialCard, resume: { kind: 'ATTACK_MAIN', player: 'p1' } };
    const b = structuredClone(a);
    (b.phase as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card = { ...(a.phase as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card, id: 'outra-carta' };
    expect(phaseKey(a)).not.toBe(phaseKey(b));
    expect(phaseKey(a)).toBe(phaseKey(structuredClone(a)));
  });
});

describe('a Compra extra (o prazo e o turno guardado do Slot da Sorte)', () => {
  async function bought(spent = 18_000, rows: { attack: Rank[]; defense: Rank[] } = { attack: [7, 7, 7], defense: [2] }) {
    const state = setup({ initiative: 'p2', p1: rows });
    state.players.find((p) => p.id === 'p1')!.extraDraws = [{ row: 'ATK', value: 7 }];
    const top = state.deck.findIndex((c) => c.kind === 'NUM' && c.value === 9);
    state.deck.unshift(...state.deck.splice(top, 1));
    const room = await armed(state);
    room.h.advance(spent);
    await act(room.h, room.p1, 'compra', { type: 'EXTRA_DRAW' });
    return room;
  }

  it('a numérica comprada dá 15 s para a fileira, com o turno guardado, e a escolha devolve os 12 s', async () => {
    const { h, p1, p2 } = await bought();
    expect(phaseOf(h)).toMatchObject({ kind: 'LUCK_SLOT', player: 'p1', source: 'EXTRA_DRAW', card: { kind: 'NUM', value: 9 } });
    for (const sock of [p1, p2]) {
      const st = lastState(h, sock);
      const allowance = stepAllowanceMs(st.events, null);
      expect(st.deadline).toEqual({ kind: 'LUCK_SLOT', at: h.now + TIMERS.luckSlotMs + allowance, players: ['p1'], runsFrom: h.now + allowance });
      expect(st.pausedTurnMs).toBe(12_000);
    }
    await act(h, p1, 'fileira', { type: 'PLACE_EXTRA', row: 'DEF' });
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    const st = lastState(h, p1);
    expect(st.deadline!.at - st.serverNow).toBe(12_000 + stepAllowanceMs(st.events, null));
  });

  it('com as duas fileiras cheias, o descarte (regras 29) chega aos dois, deixa a mesa como estava e devolve os 12 s', async () => {
    const full: { attack: Rank[]; defense: Rank[] } = { attack: [7, 7, 7, 2, 3, 4, 6], defense: [2, 3, 4, 6, 8, 10, 5] };
    const { h, p1, p2 } = await bought(18_000, full);
    await act(h, p1, 'descarte', { type: 'DISCARD_EXTRA' });
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    for (const sock of [p1, p2]) {
      const st = lastState(h, sock);
      expect(st.events).toEqual([{ type: 'ExtraPlaced', player: 'p1', card: expect.objectContaining({ value: 9 }) }]);
      expect(st.view.graveyard.at(-1)).toMatchObject({ value: 9 });
      expect(st.deadline!.at - st.serverNow).toBe(12_000 + stepAllowanceMs(st.events, null));
    }
    const mine = h.core.record!.game!.state.players.find((p) => p.id === 'p1')!;
    expect([mine.attackRow, mine.defenseRow].map((row) => row.map((c) => c.value))).toEqual([full.attack, full.defense]);
  });

  it('com vaga numa fileira, o servidor recusa o descarte, e a escolha segue aberta', async () => {
    const { h, p1 } = await bought();
    await act(h, p1, 'descarte', { type: 'DISCARD_EXTRA' });
    expect(phaseOf(h)).toMatchObject({ kind: 'LUCK_SLOT', player: 'p1' });
  });

  it('no tempo esgotado, a carta vai para a fileira com menos cartas e o turno volta, sem contar estouro', async () => {
    const { h, p1 } = await bought();
    h.advance(stepAllowanceMs(lastState(h, p1).events, null) + TIMERS.luckSlotMs + TIMERS.graceMs);
    const game = h.core.record!.game!;
    expect(phaseOf(h)).toEqual({ kind: 'ATTACK_MAIN', player: 'p1' });
    expect(game.state.players.find((p) => p.id === 'p1')!.defenseRow.map((c) => c.value)).toEqual([2, 9]);
    expect(game.strikes).toEqual({ p1: 0, p2: 0 });
  });
});

describe('a janela da Compra extra (regras 24)', () => {
  /** A revelação do Equipar da rodada 4: P1, sem a iniciativa, fecha uma trinca em cada fileira; `top` é a primeira carta do monte. */
  async function revealed(top: 'J' | number) {
    const state = setup({
      round: 4, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, initiative: 'p2', config: { luckSlot: true },
      p1: { attack: [7, 7], defense: [5, 5], pending: [7, 5] }, p2: { pending: [2] },
    });
    const at = state.deck.findIndex((c) => (typeof top === 'number' ? c.kind === 'NUM' && c.value === top : c.kind === top));
    state.deck.unshift(...state.deck.splice(at, 1));
    const room = await armed(state);
    await act(room.h, room.p1, 'e1', { type: 'EQUIP', destinations: ['ATK', 'DEF'] });
    await act(room.h, room.p2, 'e2', { type: 'EQUIP', destinations: ['ATK'] });
    return room;
  }

  it('15 s depois da luz das trincas, para os dois; o tempo esgotado perde a compra, sem estouro', async () => {
    const { h, p1, p2 } = await revealed(9);
    expect(phaseOf(h)).toEqual({ kind: 'EXTRA_DRAW', player: 'p1' });
    for (const sock of [p1, p2]) {
      const st = lastState(h, sock);
      expect(st.deadline).toEqual(pacedDeadline(st, 'EXTRA_DRAW', h.now, TIMERS.resurrectionMs, ['p1']));
    }
    h.advance(paced(lastState(h, p1)) + TIMERS.resurrectionMs + TIMERS.graceMs);
    expect(phaseOf(h)).toEqual({ kind: 'ORDER_CHOICE', player: 'p2' });
    expect(h.core.record!.game!.strikes).toEqual({ p1: 0, p2: 0 });
    expect(h.core.record!.game!.state.players.find((p) => p.id === 'p1')!.extraDraws).toEqual([]);
  });

  it('a especial sem escolha leva à janela da trinca seguinte: época nova, com o prazo cheio', async () => {
    const { h, p1 } = await revealed('J');
    const rec = h.core.record!;
    const epoch = rec.epoch;
    h.advance(paced(lastState(h, p1)) + 10_000);
    await act(h, p1, 'compra', { type: 'EXTRA_DRAW' });
    expect(phaseOf(h)).toEqual({ kind: 'EXTRA_DRAW', player: 'p1' });
    expect(rec.epoch).toBe(epoch + 1);
    const st = lastState(h, p1);
    // A folga inteira do passo, com o voo da carta até os Bônus.
    const allowance = stepAllowanceMs(st.events, null);
    expect(st.deadline).toEqual({ kind: 'EXTRA_DRAW', at: h.now + TIMERS.resurrectionMs + allowance, players: ['p1'], runsFrom: h.now + allowance });
  });
});

describe('o K sorteado depois da escolha do Slot', () => {
  it('o turno guardado pelo LUCK_SLOT sobrevive à reação que abre dele (a cadeia Roubo, nova quina, K)', async () => {
    const { h } = await armed(setup({}));
    const rec = h.core.record!;
    const game = rec.game!;
    game.state.phase = { kind: 'REACTION', responder: 'p2', trigger: 'K_PLAYED', luckResume: { kind: 'ATTACK_MAIN', player: 'p1' } };
    game.pausedTurnMs = 12_000;
    const ace = setup({ graveyard: ['A'] }).graveyard[0]! as SpecialCard;
    const prev = { key: 'outra', phase: { kind: 'LUCK_SLOT' as const, player: 'p1', card: ace, resume: { kind: 'ATTACK_MAIN' as const, player: 'p1' } }, deadlineAt: h.now + 9_000 };
    schedulePhase(rec, prev, [], h.now);
    expect(game.pausedTurnMs).toBe(12_000);
    expect(game.phaseDeadlineAt).toBe(h.now + TIMERS.reactionMs);
  });
});
