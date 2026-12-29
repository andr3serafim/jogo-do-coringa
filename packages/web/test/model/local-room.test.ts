import {
  applyAction,
  createGame,
  DEFAULT_CONFIG,
  equipIsAutomatic,
  legalActions,
  viewEvents,
  viewFor,
  type Action,
  type GameEvent,
  type GameState,
  type PlayerView,
  type Replay,
} from '@coringa/engine';
import { INITIATIVE_DRAW_MS, MOMENT_TAIL_MS, PACE_MS, SLOT_BOT_WAIT_MS, SLOT_WAIT_MS, SPECIAL_EQUIP_MS, SPECIAL_MOMENT_MS, healsMs, momentsMs, paceMs, rowExitsMs, sceneAllowanceMs, slotRemainingMs, stepAllowanceMs, type ConnectionEvent, type PlayerAction, type ReplayMessage, type RoomMessage, type StateMessage } from '@coringa/protocol';
import { BOTS, runHard } from '@coringa/sim/bots';
import { createRng } from '@coringa/sim/rng';
import { describe, expect, it, vi } from 'vitest';
import {
  gameSeed,
  LOCAL_ME,
  LocalRoom,
  TRAINING_LEVELS,
  trainingHp,
  trainingLevel,
  trainingSeed,
  type LocalRoomOptions,
} from '../../src/model/local-room.ts';

/** O voo das especiais que o jogador equipou no passo (2026-12-12): o bot espera por ele. */
const equipsOf = (events: readonly GameEvent[]): number =>
  events.filter((event) => (event.type === 'BuffPlayed' || event.type === 'GuardPlayed') && event.player === 'p1').length * SPECIAL_EQUIP_MS;

/** Liga a falha da busca do Difícil: ela cede uma vez e lança. Desligada, a busca de verdade passa sem mudar nada. */
const searchFault = vi.hoisted(() => ({ on: false }));
vi.mock('@coringa/sim/bots', async (importOriginal) => {
  const original = await importOriginal<typeof import('@coringa/sim/bots')>();
  return {
    ...original,
    hardSearch: function* (...args: Parameters<typeof original.hardSearch>) {
      if (searchFault.on) {
        yield;
        throw new Error('falha na busca');
      }
      return yield* original.hardSearch(...args);
    },
  };
});

/** Timers e relógio de mentira: nada de tempo real; `runNext` dispara o timer mais cedo. */
class FakeTimers {
  now = 1_000;
  readonly pending = new Map<number, { at: number; fn: () => void }>();
  readonly delays: number[] = [];
  #id = 0;

  readonly setTimer = (fn: () => void, ms: number): unknown => {
    const id = ++this.#id;
    this.delays.push(ms);
    this.pending.set(id, { at: this.now + ms, fn });
    return id;
  };

  readonly clearTimer = (handle: unknown): void => {
    this.pending.delete(handle as number);
  };

  runNext(): boolean {
    let best: [number, { at: number; fn: () => void }] | null = null;
    for (const entry of this.pending) {
      if (best === null || entry[1].at < best[1].at) best = entry;
    }
    if (best === null) return false;
    this.pending.delete(best[0]);
    this.now = Math.max(this.now, best[1].at);
    best[1].fn();
    return true;
  }
}

function setup(seed: string, extra: Partial<LocalRoomOptions> = {}) {
  const timers = new FakeTimers();
  const room = new LocalRoom({
    seed,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    now: () => timers.now,
    ...extra,
  });
  const events: ConnectionEvent[] = [];
  room.subscribe((e) => events.push(e));
  return { room, timers, events };
}

const states = (events: ConnectionEvent[]): StateMessage[] =>
  events.flatMap((e) => (e.type === 'state' ? [e.state] : []));
const rooms = (events: ConnectionEvent[]): RoomMessage[] => events.flatMap((e) => (e.type === 'room' ? [e.room] : []));
const replays = (events: ConnectionEvent[]): ReplayMessage[] =>
  events.flatMap((e) => (e.type === 'replay' ? [e.replay] : []));

/** Reexecuta o replay no motor puro, do `createGame` ao último passo: o que o motor faria com ele. */
function rerun(replay: Replay): GameState {
  const created = createGame(replay.config, replay.seed, replay.players);
  if (!created.ok) throw new Error(`configuração inválida: ${created.error.message}`);
  let state = created.state;
  for (const [i, step] of replay.steps.entries()) {
    const result = applyAction(state, step.player, step.action);
    if (!result.ok) throw new Error(`o passo ${i} foi recusado: ${result.error.code}`);
    state = result.state;
  }
  return state;
}

/** É a vez do jogador? No Equipar, enquanto ele não confirmou; nas outras fases, pela fase. */
function myTurn(view: PlayerView): boolean {
  const phase = view.phase;
  switch (phase.kind) {
    case 'EQUIP':
      return !view.self.equipSubmitted;
    case 'RESURRECTION':
    case 'EXTRA_DRAW':
    case 'ORDER_CHOICE':
    case 'ATTACK_MAIN':
    case 'LUCK_SLOT':
      return phase.player === LOCAL_ME;
    case 'REACTION':
      return phase.responder === LOCAL_ME;
    case 'GAME_OVER':
      return false;
  }
}

/**
 * Joga a partida até o fim: o jogador escolhe sempre a primeira jogada legal; o bot vem dos timers. Com `ui`, o jogador joga
 * como a interface: sem numéricas pendentes ela não tem botão para o Equipar, então ele não manda o `EQUIP` vazio.
 */
async function playToEnd(room: LocalRoom, timers: FakeTimers, limit = 5000, ui = false): Promise<void> {
  for (let i = 0; i < limit && room.room?.status !== 'FINISHED'; i++) {
    const view = room.state!.view;
    // O Equipar vazio que sai sozinho não tem botão; no começo, com especiais na mão (regras 19), o painel tem o Confirmar.
    const noButton = ui && view.phase.kind === 'EQUIP' && equipIsAutomatic(view.config, view.round, view.self);
    if (myTurn(view) && !noButton) {
      const ack = await room.act(legalActions(view)[0] as PlayerAction);
      expect(ack.ok, JSON.stringify(ack)).toBe(true);
    } else if (!timers.runNext()) {
      throw new Error('travou: nem jogada minha nem timer do bot');
    }
  }
  expect(room.room?.status).toBe('FINISHED');
}

describe('trainingSeed', () => {
  it('lê ?semente= da URL', () => {
    expect(trainingSeed('?semente=abc', () => 0.5)).toBe('abc');
    expect(trainingSeed('?x=1&semente=a%20b', () => 0.5)).toBe('a b');
  });

  it('sorteia quando não há semente ou ela vem vazia', () => {
    expect(trainingSeed('', () => 0.5)).toBe(trainingSeed('?semente=', () => 0.5));
    expect(trainingSeed('', () => 0.5)).toBe(trainingSeed('?outro=1', () => 0.5));
    expect(trainingSeed('', () => 0.1)).not.toBe(trainingSeed('', () => 0.9));
    expect(trainingSeed('', () => 0.5)).toMatch(/^[0-9a-z]+$/);
  });
});

describe('gameSeed', () => {
  it('a partida 1 usa a semente, e a n usa <semente>-<n>', () => {
    expect(gameSeed('mesa', 1)).toBe('mesa');
    expect(gameSeed('mesa', 2)).toBe('mesa-2');
    expect(gameSeed('mesa', 10)).toBe('mesa-10');
  });

  it('abrir o treino com a semente de uma partida n repete a partida n (a do diagnóstico)', async () => {
    const { room } = setup('rev');
    room.connect();
    await room.concede();
    room.rematch(true);
    expect(room.room!.gameNo).toBe(2);
    const second = setup(gameSeed('rev', 2));
    second.room.connect();
    expect(second.room.state!.view.self.pending.map((c) => c.id)).toEqual(room.state!.view.self.pending.map((c) => c.id));
    expect(second.room.state!.view.self.hand.map((c) => c.id)).toEqual(room.state!.view.self.hand.map((c) => c.id));
  });
});

describe('LocalRoom', () => {
  it('a rodada 1 não corta mais (regra 10): a partida corte-1, que cortava uma Q do Bot na regra 9, abre sem eventos', () => {
    const { room, events } = setup('corte-1');
    room.connect();
    expect(states(events)[0]!.events).toEqual([]);
  });

  it('sem corte na rodada 1, o primeiro state vem sem eventos', () => {
    const { room, events } = setup('semente-1');
    room.connect();
    expect(states(events)[0]!.events).toEqual([]);
  });

  it('antes do connect não tem room nem state; o primeiro connect abre e entrega os dois', () => {
    const { room, events } = setup('semente-1');
    expect(LOCAL_ME).toBe('p1');
    expect(room.playerId).toBe('p1');
    expect(room.room).toBeNull();
    expect(room.state).toBeNull();
    room.connect();
    room.connect();
    room.wake();
    expect(events.map((e) => e.type)).toEqual(['open', 'room', 'state']);
    const msg = room.room!;
    expect(msg).toMatchObject({
      t: 'room',
      status: 'PLAYING',
      gameNo: 1,
      score: { p1: 0, p2: 0 },
      seats: [
        { playerId: 'p1', nickname: 'Você', connected: true, ready: false, wantsRematch: false },
        { playerId: 'p2', nickname: 'Bot', connected: true, ready: false, wantsRematch: false },
      ],
    });
    expect(msg.outcome).toBeUndefined();
    expect(msg.expiresAt).toBeGreaterThan(1_000);
    const st = room.state!;
    expect(st).toMatchObject({ t: 'state', seq: 1, epoch: 1, events: [], deadline: null, serverNow: 1_000 });
    expect(st.view.me).toBe('p1');
    expect(room.remainingMs({ kind: 'TURN', at: 99_999, players: ['p1'] })).toBe(0);
  });

  it('uma partida inteira com a primeira jogada legal termina em FINISHED, com seq e epoch crescentes', async () => {
    const { room, timers, events } = setup('treino-1');
    room.connect();
    await playToEnd(room, timers);
    const all = states(events);
    all.forEach((s, i) => expect(s.seq).toBe(i + 1));
    all.forEach((s, i) => i > 0 && expect(s.epoch).toBeGreaterThanOrEqual(all[i - 1]!.epoch));
    expect(all.at(-1)!.epoch).toBeGreaterThan(all[0]!.epoch);
    expect(all.every((s) => s.deadline === null)).toBe(true);
    const last = room.room!;
    expect(last.status).toBe('FINISHED');
    expect(last.outcome).toMatchObject({ gameNo: 1, cause: 'NORMAL' });
    expect(last.score.p1 + last.score.p2).toBe(1);
    const result = last.outcome!.result!;
    expect(last.score[result.winner as 'p1' | 'p2']).toBe(1);
  });

  it('a mesma semente dá a mesma sequência de seq e de eventos', async () => {
    const run = async (seed: string): Promise<Array<[number, number, GameEvent[]]>> => {
      const { room, timers, events } = setup(seed);
      room.connect();
      await playToEnd(room, timers);
      return states(events).map((s) => [s.seq, s.epoch, s.events]);
    };
    const a = await run('treino-det');
    const b = await run('treino-det');
    expect(a.length).toBeGreaterThan(5);
    expect(b).toEqual(a);
    const other = await run('treino-outra');
    expect(other.map((x) => x[2])).not.toEqual(a.map((x) => x[2]));
  });

  it('jogada ilegal vira ack com o código do motor e não muda nada', async () => {
    const { room, events } = setup('treino-1');
    room.connect();
    const before = states(events).length;
    const ack = await room.act({ type: 'END_TURN' });
    expect(ack).toMatchObject({ t: 'ack', ok: false });
    if (!ack.ok) {
      expect(ack.code).toBeTruthy();
      expect(ack.message).toBeTruthy();
    }
    expect(states(events)).toHaveLength(before);
  });

  it('o state sai antes do ack, que leva o seq do passo; os ids são únicos', async () => {
    const { room } = setup('treino-1');
    room.connect();
    const first = legalActions(room.state!.view)[0] as PlayerAction;
    const order: string[] = [];
    room.subscribe((e) => order.push(e.type));
    const ack = await room.act(first, { auto: true });
    expect(order[0]).toBe('state');
    expect(ack).toMatchObject({ ok: true, seq: room.state!.seq });
    const bad1 = await room.act({ type: 'END_TURN' });
    const bad2 = await room.act({ type: 'END_TURN' });
    expect(bad1.id).not.toBe(bad2.id);
  });

  it('o bot pensa thinkMs (1200 por padrão) e responde às janelas de reação sem esperar (além da folga de uma cena no ar)', async () => {
    const { room, timers, events } = setup('treino-1');
    room.connect();
    // Equipar: o bot confirma o dele depois de 1200 ms.
    expect(timers.delays).toEqual([1200]);
    let sawReaction = false;
    for (let i = 0; i < 4000 && room.room?.status !== 'FINISHED'; i++) {
      const view = room.state!.view;
      if (view.phase.kind === 'REACTION' && view.phase.responder === 'p2') {
        sawReaction = true;
        // Sem cena no ar, na hora; com uma cena no ar, só a folga dela (decisoes.md 2026-11-01 (3)). A Armadilha do Bot na janela também
        // tem o momento dela, que o jogador vê antes de o Bot jogar de novo (bloco A do playtest, ponto 1): no máximo o inteiro, e o impacto.
        const last = states(events).at(-1)!.events;
        const moment = momentsMs(last, 'p1').ms;
        // Desde 2026-12-12, também o voo da especial que o jogador acabou de equipar (o K que abriu a janela).
        // Desde 2026-12-14, também o ritmo de leitura do passo (a faixa "pode reagir" que o jogador vê antes de o Bot responder).
        expect(timers.delays.at(-1)).toBeLessThanOrEqual(sceneAllowanceMs(last) + healsMs(last) + moment + (moment > 0 ? MOMENT_TAIL_MS : 0) + equipsOf(last) + paceMs(last, 'p1'));
        expect(timers.delays.at(-1)).toBeGreaterThanOrEqual(paceMs(last, 'p1'));
      }
      if (myTurn(view)) await room.act(legalActions(view)[0] as PlayerAction);
      else timers.runNext();
    }
    expect(sawReaction).toBe(true);
    // Fora 0 e 1200 ms, só a espera de uma cena (a mais curta, o Reflect, tem 1,5 s) ou a do voo da especial do jogador (2026-12-12).
    expect(timers.delays.filter((d) => d !== 0 && d !== 1200).every((d) => d >= SPECIAL_EQUIP_MS)).toBe(true);
  });

  it('com `drawing`, cada partida começa pelo sorteio da iniciativa: a marca no state da largada, e o bot espera a cena; sem ela (o tutorial), nada', async () => {
    const { room, timers, events } = setup('treino-1', { drawing: true });
    room.connect();
    expect(states(events)[0]).toMatchObject({ seq: 1, drawing: true });
    expect(timers.delays).toEqual([INITIATIVE_DRAW_MS + 1200]);
    timers.runNext();
    expect(states(events).at(-1)).not.toHaveProperty('drawing');
    await room.concede();
    room.rematch(true);
    expect(states(events).at(-1)).toMatchObject({ drawing: true });
    expect(timers.delays.at(-1)).toBe(INITIATIVE_DRAW_MS + 1200);

    const plain = setup('treino-1');
    plain.room.connect();
    expect(states(plain.events)[0]).not.toHaveProperty('drawing');
  });

  it('o bot espera a folga das cenas raras antes de pensar: a jogada dele não corta a cena (decisoes.md 2026-11-01 (3))', async () => {
    // Na semente `cena-9`, com o jogador jogando como o greedy, o Bot joga logo depois de cenas raras (a `cena-74` deixou de ter duas com a
    // compra reduzida da regra 15, a `cena-4` com as especiais no Equipar do começo, regras 19, e a
    // `cena-0` com uma só por rodada, regras 21; a `cena-2` das regras 22 com a janela da Compra extra, regras 24).
    const scheduled: Array<{ delay: number; allowance: number }> = [];
    let published: ConnectionEvent[] = [];
    let base: FakeTimers['setTimer'] = () => undefined;
    const { room, timers, events } = setup('cena-9', {
      setTimer: (fn, ms) => {
        const last = states(published).at(-1);
        scheduled.push({ delay: ms, allowance: last ? sceneAllowanceMs(last.events) : 0 });
        return base(fn, ms);
      },
    });
    published = events;
    base = timers.setTimer;
    room.connect();
    const rng = createRng('cena-9/me');
    for (let i = 0; i < 6000 && room.room?.status !== 'FINISHED'; i++) {
      const view = room.state!.view;
      if (myTurn(view) && (view.phase.kind !== 'EQUIP' || !equipIsAutomatic(view.config, view.round, view.self))) {
        await room.act(BOTS.greedy(view, legalActions(view), rng) as PlayerAction);
      } else if (!timers.runNext()) break;
    }
    const afterScenes = scheduled.filter((entry) => entry.allowance > 0);
    expect(afterScenes.length).toBeGreaterThanOrEqual(2);
    for (const { delay, allowance } of afterScenes) expect(delay).toBeGreaterThanOrEqual(allowance + 1200);
  });

  it('o bot espera a carta que sai da fileira pousar no cemitério (2026-12-11): a jogada dele não corta o voo', async () => {
    const scheduled: Array<{ delay: number; exits: number; reaction: boolean }> = [];
    let published: ConnectionEvent[] = [];
    let base: FakeTimers['setTimer'] = () => undefined;
    const { room, timers, events } = setup('cena-4', {
      setTimer: (fn, ms) => {
        const last = states(published).at(-1);
        scheduled.push({ delay: ms, exits: last ? rowExitsMs(last.events) : 0, reaction: last?.view.phase.kind === 'REACTION' });
        return base(fn, ms);
      },
    });
    published = events;
    base = timers.setTimer;
    room.connect();
    const rng = createRng('cena-4/me');
    for (let i = 0; i < 6000 && room.room?.status !== 'FINISHED'; i++) {
      const view = room.state!.view;
      if (myTurn(view) && (view.phase.kind !== 'EQUIP' || !equipIsAutomatic(view.config, view.round, view.self))) {
        await room.act(BOTS.greedy(view, legalActions(view), rng) as PlayerAction);
      } else if (!timers.runNext()) break;
    }
    const afterExits = scheduled.filter((entry) => entry.exits > 0);
    expect(afterExits.length).toBeGreaterThanOrEqual(2);
    // Na janela de reação o Bot não pensa (0 ms), mas espera o pouso; fora dela, o pouso e os 1200 ms.
    for (const { delay, exits, reaction } of afterExits) expect(delay).toBeGreaterThanOrEqual(exits + (reaction ? 0 : 1200));
  });

  it('o bot espera o momento das especiais dele (bloco A do playtest, ponto 1): o inteiro na primeira do turno, o curto depois', async () => {
    const SPECIALS = new Set(['BuffPlayed', 'GuardPlayed', 'TrapUsed', 'Sacrificed', 'CardStolen']);
    /** A espera que o último `state` pede ao Bot, contada à parte: só os momentos dele, sem cena no passo; `null` fora disso. */
    const expectedWait = (list: StateMessage[]): number | null => {
      let inTurn = 0;
      let moments: number[] = [];
      for (const state of list) {
        moments = [];
        for (const event of state.events) {
          if (event.type === 'TurnStarted') inTurn = 0;
          if (SPECIALS.has(event.type) && 'player' in event && event.player === 'p2') {
            moments.push(inTurn === 0 ? SPECIAL_MOMENT_MS.first : SPECIAL_MOMENT_MS.next);
            inTurn += 1;
          }
        }
      }
      const last = list.at(-1);
      // A revelação do Equipar (com as especiais do começo, regras 19) tem o ritmo dela: fica de fora, como as cenas.
      if (!last || moments.length === 0 || sceneAllowanceMs(last.events) > 0 || last.events.some((event) => event.type === 'CardsPlaced')) return null;
      const reaction = last.view.phase.kind === 'REACTION';
      // A cura do passo também dá folga (decisoes.md 2026-11-23 (10)): o Bot espera ela tocar.
      // E a carta que sai da fileira ao cemitério (2026-12-11): o Bot espera o pouso.
      return moments.reduce((sum, ms) => sum + ms, 0) + healsMs(last.events) + rowExitsMs(last.events) + (reaction ? MOMENT_TAIL_MS : 1200);
    };
    const checked: Array<{ delay: number; expected: number }> = [];
    let published: ConnectionEvent[] = [];
    let base: FakeTimers['setTimer'] = () => undefined;
    const { room, timers, events } = setup('cena-5', {
      setTimer: (fn, ms) => {
        const expected = expectedWait(states(published));
        if (expected !== null) checked.push({ delay: ms, expected });
        return base(fn, ms);
      },
    });
    published = events;
    base = timers.setTimer;
    room.connect();
    const rng = createRng('cena-5/me');
    for (let i = 0; i < 6000 && room.room?.status !== 'FINISHED'; i++) {
      const view = room.state!.view;
      if (myTurn(view) && (view.phase.kind !== 'EQUIP' || !equipIsAutomatic(view.config, view.round, view.self))) {
        await room.act(BOTS.greedy(view, legalActions(view), rng) as PlayerAction);
      } else if (!timers.runNext()) break;
    }
    expect(checked.some((entry) => entry.expected === SPECIAL_MOMENT_MS.first + 1200)).toBe(true);
    expect(checked.some((entry) => entry.expected === SPECIAL_MOMENT_MS.next + 1200)).toBe(true);
    // O Ás do Bot na janela: o passe dele espera também o impacto.
    expect(checked.some((entry) => entry.expected === SPECIAL_MOMENT_MS.first + MOMENT_TAIL_MS)).toBe(true);
    for (const { delay, expected } of checked) expect(delay).toBe(expected);
  });

  it('o K do jogador abre a janela do Bot, que responde depois do voo do K (2026-12-12), sem esperar momento: o jogador não vê o das próprias jogadas', async () => {
    // Semente trocada na regra 8 (2026-11-30): na treino-1 a situação deixou de acontecer.
    const { room, timers, events } = setup('treino-2');
    room.connect();
    let checked = 0;
    for (let i = 0; i < 4000 && room.room?.status !== 'FINISHED'; i++) {
      const view = room.state!.view;
      const last = states(events).at(-1)!;
      const mineOpened = last.events.some((event) => event.type === 'GuardPlayed' && event.player === 'p1');
      if (mineOpened && view.phase.kind === 'REACTION' && view.phase.responder === 'p2' && sceneAllowanceMs(last.events) === 0) {
        // O voo do K e, desde 2026-12-14, a faixa "pode reagir" do Bot, que o jogador vê antes de ele responder.
        expect(timers.delays.at(-1)).toBe(SPECIAL_EQUIP_MS + PACE_MS.ReactionWindowOpened!);
        checked += 1;
      }
      if (myTurn(view)) {
        const legal = legalActions(view);
        await room.act((legal.find((action) => action.type === 'PLAY_K') ?? legal[0]) as PlayerAction);
      } else timers.runNext();
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('thinkMs configurável, em qualquer nível', () => {
    const { timers, room } = setup('treino-1', { thinkMs: 50, level: 'facil' });
    room.connect();
    expect(timers.delays).toEqual([50]);
  });

  it('no Equipar o bot confirma por conta própria; no fim ele não agenda mais nada', async () => {
    const { room, timers, events } = setup('treino-1');
    room.connect();
    expect(timers.runNext()).toBe(true);
    expect(states(events).at(-1)!.view.opponent.equipSubmitted).toBe(true);
    await playToEnd(room, timers);
    expect(timers.pending.size).toBe(0);
  });

  describe('Equipar sem numéricas (como o servidor, spec 2 §5): a interface não tem botão para ele', () => {
    // Sementes em que o jogador recebe 4 especiais (zero numéricas) no primeiro Equipar (com o baralho do sub-projeto 5, 8 Ás).
    const NO_NUMBERS = ['s618', 's701', 's852', 's867'];

    it.each(NO_NUMBERS)('%s: no começo, com as especiais na mão, o EQUIP vazio não sai sozinho (regras 19): o jogador confirma, e pode equipá-las', async (seed) => {
      const { room, timers, events } = setup(seed);
      room.connect();
      expect(room.state!.view.self.pending).toHaveLength(0);
      expect(room.state!.view.self.hand.length).toBeGreaterThan(0);
      // Só o timer do bot.
      expect(timers.delays).toEqual([1200]);
      expect(timers.runNext()).toBe(true);
      expect(states(events).at(-1)!.view.self.equipSubmitted).toBe(false);
      expect(timers.runNext()).toBe(false);
      const view = room.state!.view;
      const withSpecials = legalActions(view).find((a) => a.type === 'EQUIP' && (a.specials ?? []).length > 0);
      if (withSpecials) {
        expect((await room.act(withSpecials as PlayerAction)).ok).toBe(true);
      } else {
        expect((await room.act({ type: 'EQUIP', destinations: [] })).ok).toBe(true);
      }
      expect(room.state!.seq).toBeGreaterThanOrEqual(3);
    });

    it('o EQUIP vazio nunca sai no mesmo instante do passo que deu as cartas: a mesa só desenharia o último `state`, e o golpe que fecha a rodada (com a cena do Ataque Absoluto) sumia (decisoes.md 2026-11-03 (1), ponto 17)', async () => {
      // Sementes em que, com o jogador jogando como o greedy, ele recebe zero numéricas logo depois do último golpe de uma rodada
      // (procuradas de novo no ponto 16, com o greedy na janela da Ressurreição, e no Roubo com o buff da fileira, 2026-11-16: as partidas
      // mudaram; e na compra reduzida da regra 15, quando a `diag-20` saiu e a `diag-99` entrou, a que tem o vazio logo depois de uma cena;
      // nas regras 16 (Defender) a `diag-99` deu lugar à `diag-157`, com o mesmo vazio depois de cena; nas regras 19, as especiais no
      // Equipar do começo, as três deram lugar a `diag-2`, `diag-52` e `diag-192`; na Compra extra, regras 20, a `diag-52` deu lugar à `diag-284`; com uma especial por
      // rodada inicial, regras 21, ficou a `diag-192` e entraram a `diag-17` e a `diag-47`, as três com o vazio depois de cena; com o Selvagem
      // nas rodadas iniciais, regras 26, as três deram lugar a `diag-6`, `diag-9` e `diag-41`, também com o vazio depois de cena).
      for (const seed of ['diag-6', 'diag-9', 'diag-41']) {
        const { room, timers } = setup(seed);
        room.connect();
        const rng = createRng(`${seed}/me`);
        let mine = false;
        const published: Array<{ at: number; mine: boolean; state: StateMessage }> = [];
        room.subscribe((e) => {
          if (e.type === 'state') published.push({ at: timers.now, mine, state: e.state });
        });
        for (let i = 0; i < 6000 && room.room?.status !== 'FINISHED'; i++) {
          const view = room.state!.view;
          if (myTurn(view) && (view.phase.kind !== 'EQUIP' || !equipIsAutomatic(view.config, view.round, view.self))) {
            // O jogador espera a mesa (5 s) antes de jogar, se o bot não jogar antes.
            const next = Math.min(...[...timers.pending.values()].map((entry) => entry.at));
            if (next < timers.now + 5_000) {
              timers.runNext();
              continue;
            }
            timers.now += 5_000;
            mine = true;
            await room.act(BOTS.greedy(view, legalActions(view), rng) as PlayerAction);
            mine = false;
          } else if (!timers.runNext()) break;
        }
        expect(room.room?.status, seed).toBe('FINISHED');
        // Os Equipar vazios do jogador: os passos dele que a sala aplicou sozinha.
        const empties = published.flatMap((entry, i) =>
          !entry.mine && entry.state.events.some((e) => e.type === 'EquipSubmitted' && e.player === LOCAL_ME) ? [i] : [],
        );
        expect(empties.length, seed).toBeGreaterThan(0);
        for (const i of empties) {
          const before = published[i - 1]!;
          expect(published[i]!.at - before.at, `${seed}: o EQUIP vazio do state ${i} saiu colado ao anterior`).toBeGreaterThanOrEqual(
            sceneAllowanceMs(before.state.events) + 1200,
          );
        }
      }
    });

    it('o jogador que só usa botões nunca fica preso, em nenhuma rodada: a partida termina', async () => {
      for (const seed of [...NO_NUMBERS, 'u1', 'u2', 'u3', 'u4', 'u5', 'u6']) {
        const { room, timers } = setup(seed);
        room.connect();
        await playToEnd(room, timers, 5000, true);
      }
    });
  });

  it('concede dá FORFEIT de p1 com causa CONCEDE, e depois disso não há partida', async () => {
    const { room, events } = setup('treino-1');
    room.connect();
    const ack = await room.concede();
    expect(ack).toMatchObject({ ok: true });
    const last = room.room!;
    expect(last).toMatchObject({ status: 'FINISHED', score: { p1: 0, p2: 1 } });
    expect(last.outcome).toEqual({
      gameNo: 1,
      result: { kind: 'WIN', winner: 'p2', reason: 'FORFEIT' },
      cause: 'CONCEDE',
      // A duração (U5), pelo relógio injetado, do começo da partida ao fim.
      durationMs: expect.any(Number),
    });
    expect(last.outcome!.durationMs).toBeGreaterThanOrEqual(0);
    // O state do fim vem antes do room do fim, e o replay da partida entre os dois.
    expect(events.map((e) => e.type).slice(-3)).toEqual(['state', 'replay', 'room']);
    expect(await room.concede()).toMatchObject({ ok: false, code: 'NOT_PLAYING' });
    expect(await room.act({ type: 'END_TURN' })).toMatchObject({ ok: false, code: 'NOT_PLAYING' });
  });

  it('rematch(true) começa outra partida com a semente <semente>-<n> e mantém o placar', async () => {
    const { room, timers } = setup('rev');
    room.connect();
    const firstDeal = room.state!.view.self.hand.map((c) => c.id);
    await room.concede();
    const seqBefore = room.state!.seq;
    const epochBefore = room.state!.epoch;
    room.rematch(true);
    expect(room.room).toMatchObject({ status: 'PLAYING', gameNo: 2, score: { p1: 0, p2: 1 } });
    expect(room.room!.outcome).toBeUndefined();
    expect(room.state!.seq).toBe(seqBefore + 1);
    expect(room.state!.epoch).toBe(epochBefore + 1);
    expect(room.state!.events).toEqual([]);
    expect(room.state!.view.self.hand.map((c) => c.id)).not.toEqual(firstDeal);

    // A semente do jogo 2 é `rev-2`: uma sala nova com essa semente dá a mesma mão.
    const twin = setup('rev-2');
    twin.room.connect();
    expect(twin.room.state!.view).toEqual(room.state!.view);
    expect(timers.pending.size).toBe(1);

    await playToEnd(room, timers);
    expect(room.room!.outcome!.gameNo).toBe(2);
  });

  it('rematch só vale depois do fim: no meio da partida é ignorado; rematch(false) só avisa o room', async () => {
    const { room, events } = setup('rev');
    room.connect();
    const seq = room.state!.seq;
    room.rematch(true);
    expect(room.state!.seq).toBe(seq);
    await room.concede();
    const roomsBefore = rooms(events).length;
    room.rematch(false);
    expect(room.room!.status).toBe('FINISHED');
    expect(room.room!.seats.every((s) => !s.wantsRematch)).toBe(true);
    expect(rooms(events).length).toBe(roomsBefore + 1);
  });

  it('ready e wake não fazem nada; close para os timers e avisa uma vez; depois, act não conecta', async () => {
    const { room, timers, events } = setup('treino-1');
    room.ready(true);
    room.connect();
    room.wake();
    expect(timers.pending.size).toBe(1);
    room.close();
    room.close();
    expect(timers.pending.size).toBe(0);
    expect(events.filter((e) => e.type === 'closed')).toEqual([{ type: 'closed', code: 1000, final: true }]);
    room.connect();
    expect(await room.act({ type: 'END_TURN' })).toMatchObject({ ok: false, code: 'DISCONNECTED' });
    expect(await room.concede()).toMatchObject({ ok: false, code: 'DISCONNECTED' });
    room.rematch(true);
    expect(timers.pending.size).toBe(0);
  });

  it('leave fecha a sala; close antes do connect não avisa', () => {
    const a = setup('treino-1');
    a.room.connect();
    a.room.leave();
    expect(a.events.at(-1)).toEqual({ type: 'closed', code: 1000, final: true });
    const b = setup('treino-1');
    b.room.close();
    expect(b.events).toEqual([]);
  });

  it('um listener que quebra não impede os outros; cancelar a inscrição funciona', () => {
    const { room } = setup('treino-1');
    const seen: string[] = [];
    room.subscribe(() => {
      throw new Error('quebrou');
    });
    const off = room.subscribe((e) => seen.push(e.type));
    const errors: unknown[] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => errors.push(args);
    try {
      room.connect();
      expect(seen).toEqual(['open', 'room', 'state']);
      expect(errors).toHaveLength(3);
      off();
      room.close();
      expect(seen).toHaveLength(3);
    } finally {
      console.error = original;
    }
  });
});

describe('LocalRoom: o replay da partida', () => {
  /** O jogador joga a primeira jogada legal dele. */
  const playFirst = (room: LocalRoom) => room.act(legalActions(room.state!.view)[0] as PlayerAction);

  it('no fim da partida emite o replay, que o motor reexecuta até o mesmo estado final', async () => {
    const { room, timers, events } = setup('rep-1');
    room.connect();
    await playToEnd(room, timers);
    expect(replays(events)).toHaveLength(1);
    const message = replays(events)[0]!;
    expect(message).toMatchObject({
      t: 'replay',
      gameNo: 1,
      replay: { name: 'treino-rep-1', seed: 'rep-1', players: ['p1', 'p2'], config: DEFAULT_CONFIG },
    });
    // Cada `state` depois do primeiro é um passo aplicado (o primeiro é a mesa recém-dada): o replay não perde nem repete nenhum.
    expect(message.replay.steps).toHaveLength(states(events).length - 1);
    expect(new Set(message.replay.steps.map((step) => step.player))).toEqual(new Set(['p1', 'p2']));

    const final = rerun(message.replay);
    expect(final.phase.kind).toBe('GAME_OVER');
    expect(viewFor(final, 'p1')).toEqual(room.state!.view);
    expect(final.phase.kind === 'GAME_OVER' && final.phase.result).toEqual(room.room!.outcome!.result);

    // O replay sai depois do último `state` e ANTES do `room` em FINISHED, que ainda traz o `gameNo` da partida.
    expect(events.map((e) => e.type).slice(-3)).toEqual(['state', 'replay', 'room']);
    expect(room.room).toMatchObject({ status: 'FINISHED', gameNo: message.gameNo });
  });

  it('o Equipar vazio automático entra no replay, em nome do jogador, como passo próprio', async () => {
    // Sementes em que o jogador recebe zero numéricas no primeiro Equipar (as mesmas do bloco do Equipar sem numéricas).
    for (const seed of ['s618', 's701']) {
      const { room, timers, events } = setup(seed);
      room.connect();
      await playToEnd(room, timers, 5000, true);
      const { replay } = replays(events)[0]!;
      expect(replay.steps[0], seed).toEqual({ player: 'p1', action: { type: 'EQUIP', destinations: [] } });
      expect(replay.steps, seed).toHaveLength(states(events).length - 1);
      expect(viewFor(rerun(replay), 'p1'), seed).toEqual(room.state!.view);
    }
  });

  it('a desistência entra no replay como FORFEIT de system, e o replay sai antes do room', async () => {
    const { room, timers, events } = setup('rep-c');
    room.connect();
    await playFirst(room);
    expect(timers.runNext()).toBe(true);
    await room.concede();
    expect(room.room).toMatchObject({ status: 'FINISHED', outcome: { cause: 'CONCEDE' } });
    expect(events.map((e) => e.type).slice(-3)).toEqual(['state', 'replay', 'room']);
    const { replay } = replays(events)[0]!;
    expect(replay.steps.at(-1)).toEqual({ player: 'system', action: { type: 'FORFEIT', loser: 'p1' } });
    expect(replay.steps.slice(0, -1).every((step) => step.player !== 'system')).toBe(true);
    expect(replay.steps).toHaveLength(states(events).length - 1);
    expect(viewFor(rerun(replay), 'p1')).toEqual(room.state!.view);
  });

  it('a revanche começa um replay novo: os passos da partida 2 não trazem os da 1', async () => {
    const { room, timers, events } = setup('rev');
    room.connect();
    await playFirst(room);
    await room.concede();
    const first = replays(events)[0]!;
    const firstSteps = structuredClone(first.replay.steps);
    expect(first).toMatchObject({ gameNo: 1, replay: { name: 'treino-rev', seed: 'rev' } });

    room.rematch(true);
    // Começar a partida 2 não emite replay nenhum.
    expect(replays(events)).toHaveLength(1);
    await playToEnd(room, timers);

    expect(replays(events)).toHaveLength(2);
    const second = replays(events)[1]!;
    expect(second).toMatchObject({ gameNo: 2, replay: { name: 'treino-rev-2', seed: 'rev-2', players: ['p1', 'p2'] } });
    expect(second.replay.steps.some((step) => step.player === 'system')).toBe(false);
    expect(viewFor(rerun(second.replay), 'p1')).toEqual(room.state!.view);
    // A mensagem da partida 1 não foi tocada pela 2.
    expect(first.replay.steps).toEqual(firstSteps);
    expect(second.replay.steps).not.toBe(first.replay.steps);
    expect(events.map((e) => e.type).slice(-3)).toEqual(['state', 'replay', 'room']);
  });

  it('nada de replay antes do fim: nem na abertura, nem a cada jogada, nem na revanche que só avisa', async () => {
    const { room, timers, events } = setup('rep-2');
    room.connect();
    expect(replays(events)).toEqual([]);
    for (let i = 0; i < 3 && room.room?.status === 'PLAYING'; i++) {
      const view = room.state!.view;
      if (myTurn(view)) await playFirst(room);
      else timers.runNext();
      expect(replays(events)).toEqual([]);
    }
    room.rematch(true);
    expect(replays(events)).toEqual([]);
    await playToEnd(room, timers);
    expect(replays(events)).toHaveLength(1);
    room.rematch(false);
    expect(replays(events)).toHaveLength(1);
  });
});

describe('a vida inicial do treino (sub-projeto 5, R3)', () => {
  it('trainingHp aceita só as vidas da sala (HP_CHOICES)', () => {
    expect(trainingHp('?vida=800')).toBe(800);
    expect(trainingHp('?nivel=facil&vida=300')).toBe(300);
    expect(trainingHp('?vida=400')).toBeNull();
    expect(trainingHp('?vida=abc')).toBeNull();
    expect(trainingHp('')).toBeNull();
  });

  it('a sala local começa com a vida dada (e a padrão sem ela), e a revanche a mantém', async () => {
    const { room } = setup('vida-1', { hp: 800 });
    room.connect();
    expect(room.state!.view.config.hp).toBe(800);
    expect(room.state!.view.self.hp).toBe(800);
    const plain = setup('vida-1');
    plain.room.connect();
    expect(plain.room.state!.view.self.hp).toBe(DEFAULT_CONFIG.hp);
    await room.concede();
    room.rematch(true);
    expect(room.state!.view.self.hp).toBe(800);
  });
});

describe('trainingLevel', () => {
  it('lê ?nivel= da URL; sem ele, ou com um valor que não é nível, devolve null', () => {
    expect(trainingLevel('?nivel=facil')).toBe('facil');
    expect(trainingLevel('?semente=abc&nivel=dificil')).toBe('dificil');
    expect(trainingLevel('?nivel=medio&semente=abc')).toBe('medio');
    expect(trainingLevel('')).toBeNull();
    expect(trainingLevel('?semente=abc')).toBeNull();
    expect(trainingLevel('?nivel=')).toBeNull();
    expect(trainingLevel('?nivel=impossivel')).toBeNull();
    expect(trainingLevel('?nivel=Medio')).toBeNull();
  });

  it('a lista dos níveis tem os três, do mais fácil ao mais difícil (o portão do Difícil foi aprovado)', () => {
    expect(TRAINING_LEVELS).toEqual(['facil', 'medio', 'dificil']);
  });
});

describe('níveis do bot', () => {
  // A semente em que o Fácil, o Médio e o Difícil jogam o Equipar do bot de três jeitos diferentes: os testes não passam por acaso.
  const SEED = 'rev';

  /** Resultado de um passo do motor puro; falha o teste se a jogada for ilegal. */
  function step(state: GameState, player: 'p1' | 'p2', action: Action): { state: GameState; events: GameEvent[] } {
    const result = applyAction(state, player, action);
    if (!result.ok) throw new Error(`jogada ilegal no motor puro: ${result.error.code}`);
    return result;
  }

  /**
   * O que o jogador deve ver depois de jogar a primeira jogada legal dele e de o bot responder com `pick`, no motor puro, sem a
   * sala. É o que a sala tem que reproduzir no Equipar da rodada 1.
   */
  function expected(seed: string, pick: (state: GameState, legal: Action[]) => Action) {
    const created = createGame(DEFAULT_CONFIG, seed, ['p1', 'p2']);
    if (!created.ok) throw new Error('configuração inválida');
    const mine = step(created.state, 'p1', legalActions(viewFor(created.state, 'p1'))[0]!);
    const action = pick(mine.state, legalActions(viewFor(mine.state, 'p2')));
    const theirs = step(mine.state, 'p2', action);
    return { action, view: viewFor(theirs.state, 'p1'), events: viewEvents(theirs.events, 'p1') };
  }

  const easy = (seed: string) => (state: GameState, legal: Action[]) => BOTS.easy(viewFor(state, 'p2'), legal, createRng(`${seed}/bot`));
  const greedy = (seed: string) => (state: GameState, legal: Action[]) => BOTS.greedy(viewFor(state, 'p2'), legal, createRng(`${seed}/bot`));
  // A busca do Difícil sorteia por decisão do bot (`<semente>/bot/<n>`, `n` = quantas jogadas ele já aplicou na partida), e não pelo fluxo do
  // bot: a primeira decisão é a 0.
  const hard = (seed: string) => (state: GameState, legal: Action[]) => runHard(state, 'p2', legal, createRng(`${seed}/bot/0`));

  /** O relógio que anda 3 ms a cada leitura: a busca do Difícil, que se fatia por ele, precisa de várias tarefas. */
  function steppedClock() {
    let t = 1_000;
    return () => (t += 3);
  }

  /** O jogador joga a primeira jogada legal dele. */
  const playFirst = (room: LocalRoom) => room.act(legalActions(room.state!.view)[0] as PlayerAction);

  it('a semente dos testes separa os três níveis (senão os testes abaixo não provariam nada)', () => {
    const plays = [easy, greedy, hard].map((bot) => JSON.stringify(expected(SEED, bot(SEED)).action));
    expect(new Set(plays).size).toBe(3);
  });

  it.each([
    ['facil', easy],
    ['medio', greedy],
    [undefined, greedy],
  ] as const)('level %s: o bot joga o que o bot do nível jogaria, com a mesma semente (o padrão é o Médio)', async (level, pick) => {
    const { room, timers } = setup(SEED, { level });
    room.connect();
    await playFirst(room);
    expect(timers.runNext()).toBe(true);
    const want = expected(SEED, pick(SEED));
    expect(room.state!.view).toEqual(want.view);
    expect(room.state!.events).toEqual(want.events);
  });

  it('uma partida inteira no Fácil termina, com o bot jogando numa tarefa só (pensar de 1200 ms, ou 0 ms na reação)', async () => {
    const { room, timers } = setup('treino-1', { level: 'facil' });
    room.connect();
    await playToEnd(room, timers);
    // Fora o pensar e a reação, só a espera dos momentos das especiais dele (bloco A do playtest, ponto 1) e das cenas: nenhuma fatia curta.
    // Desde 2026-12-12, também o voo da especial do jogador (SPECIAL_EQUIP_MS), um pouco menor que o momento seguinte.
    expect(timers.delays.filter((d) => d !== 0 && d !== 1200).every((d) => d >= Math.min(SPECIAL_MOMENT_MS.next, SPECIAL_EQUIP_MS))).toBe(true);
    expect(timers.pending.size).toBe(0);
  });

  describe('Difícil: a busca em fatias', () => {
    it('joga só quando a busca termina, depois de várias tarefas, e é a jogada que o runHard jogaria', async () => {
      const { room, timers } = setup(SEED, { level: 'dificil', now: steppedClock() });
      room.connect();
      await playFirst(room);
      const before = room.state!.seq;
      // O tempo de pensar vem antes da busca, como nos outros níveis.
      expect(timers.delays).toEqual([1200]);
      expect(timers.runNext()).toBe(true);
      expect(room.state!.seq).toBe(before);

      // Cada fatia seguinte é uma tarefa só dela (0 ms), até a busca terminar. Nada é jogado no meio.
      let tasks = 1;
      while (room.state!.seq === before) {
        expect(timers.pending.size).toBe(1);
        expect(timers.delays.at(-1)).toBe(0);
        expect(timers.runNext()).toBe(true);
        tasks += 1;
        expect(tasks).toBeLessThan(200);
      }
      // Até 96 rollouts a 3 ms a leitura, em fatias de 8 ms: umas trinta tarefas.
      expect(tasks).toBeGreaterThan(5);
      expect(room.state!.seq).toBe(before + 1);
      const want = expected(SEED, hard(SEED));
      expect(room.state!.view).toEqual(want.view);
      expect(room.state!.events).toEqual(want.events);
    });

    it('um act do jogador no meio da busca (no Equipar, a única fase em que os dois jogam juntos) a cancela: a fatia velha nunca roda', async () => {
      const { room, timers } = setup(SEED, { level: 'dificil', now: steppedClock() });
      room.connect();
      expect(timers.runNext()).toBe(true);
      const seq = room.state!.seq;
      expect(timers.delays.at(-1)).toBe(0);
      const [stale] = [...timers.pending.keys()];
      expect(stale).toBeDefined();

      await playFirst(room);
      // A fatia velha saiu da fila, e só resta o tempo de pensar da decisão nova.
      expect(timers.pending.has(stale!)).toBe(false);
      expect(timers.pending.size).toBe(1);
      expect(timers.delays.at(-1)).toBe(1200);

      // O bot joga uma vez só, e o que ele joga é o da busca sobre o estado novo (nada da velha sobrou).
      for (let i = 0; i < 200 && room.state!.seq === seq + 1; i += 1) expect(timers.runNext()).toBe(true);
      expect(room.state!.seq).toBe(seq + 2);
      const want = expected(SEED, hard(SEED));
      expect(room.state!.view).toEqual(want.view);
      expect(room.state!.events).toEqual(want.events);
    });

    it.each([SEED, 'x2', 'x4', 'c2'])(
      '%s: o Equipar do bot é o mesmo se o jogador confirma antes do pensar, no meio da busca ou depois de o bot jogar',
      async (seed) => {
        /** Anda os timers até a partida chegar ao `seq` 3: os dois Equipar confirmados e a rodada resolvida. */
        const finish = (s: ReturnType<typeof setup>) => {
          for (let i = 0; i < 200 && s.room.state!.seq < 3; i += 1) s.timers.runNext();
          expect(s.room.state!.seq).toBe(3);
        };

        // O jogador confirma antes do "pensar" do bot.
        const before = setup(seed, { level: 'dificil', now: steppedClock() });
        before.room.connect();
        await playFirst(before.room);
        finish(before);

        // No meio da busca (que recomeça).
        const mid = setup(seed, { level: 'dificil', now: steppedClock() });
        mid.room.connect();
        mid.timers.runNext();
        await playFirst(mid.room);
        finish(mid);

        // Depois de o bot jogar: o caso comum de quem pensa antes de confirmar. O estado, o `seq` e o fluxo de timers são outros.
        const after = setup(seed, { level: 'dificil', now: steppedClock() });
        after.room.connect();
        for (let i = 0; i < 200 && after.room.state!.seq < 2; i += 1) after.timers.runNext();
        expect(after.room.state!.view.opponent.equipSubmitted).toBe(true);
        await playFirst(after.room);
        finish(after);

        // O que a resolução mostra (as montagens dos dois) é igual; só a ordem de quem confirmou por último (`EquipSubmitted`) muda.
        const resolved = (s: ReturnType<typeof setup>) => s.room.state!.events.filter((event) => event.type !== 'EquipSubmitted');
        expect(resolved(before).length, seed).toBeGreaterThan(0);
        for (const other of [mid, after]) {
          expect(other.room.state!.view, seed).toEqual(before.room.state!.view);
          expect(resolved(other), seed).toEqual(resolved(before));
        }
      },
    );

    it('desistir no meio da busca encerra a partida e solta a busca: nada fica agendado, e o bot não joga', async () => {
      const { room, timers } = setup(SEED, { level: 'dificil', now: steppedClock() });
      room.connect();
      timers.runNext();
      expect(timers.pending.size).toBe(1);
      expect(timers.delays.at(-1)).toBe(0);
      const seq = room.state!.seq;

      expect(await room.concede()).toMatchObject({ ok: true });
      expect(room.room!.status).toBe('FINISHED');
      expect(timers.pending.size).toBe(0);
      expect(timers.runNext()).toBe(false);
      expect(room.state!.seq).toBe(seq + 1);
    });

    it('fechar a sala no meio da busca solta a busca: nada fica agendado', () => {
      const { room, timers } = setup(SEED, { level: 'dificil', now: steppedClock() });
      room.connect();
      timers.runNext();
      expect(timers.pending.size).toBe(1);
      room.close();
      expect(timers.pending.size).toBe(0);
      expect(timers.runNext()).toBe(false);
    });

    it('a revanche mantém o nível: a decisão do bot na partida 2 também sai em fatias', async () => {
      const { room, timers } = setup(SEED, { level: 'dificil', now: steppedClock() });
      room.connect();
      await room.concede();
      room.rematch(true);
      expect(room.room).toMatchObject({ status: 'PLAYING', gameNo: 2 });
      expect(timers.delays.at(-1)).toBe(1200);
      const seq = room.state!.seq;
      expect(timers.runNext()).toBe(true);
      // Com o Médio o bot jogaria já neste primeiro disparo; no Difícil sobra uma fatia agendada.
      expect(room.state!.seq).toBe(seq);
      expect(timers.delays.at(-1)).toBe(0);
    });

    it('uma partida inteira termina; a ordem do ataque e a reação também buscam, e a janela em que só resta passar demora o mesmo', { timeout: 60_000 }, async () => {
      const { room, timers } = setup('treino-2', { level: 'dificil', now: steppedClock() });
      room.connect();
      /** Por fase, em quantas tarefas saiu cada decisão do bot. */
      const tasksIn: Partial<Record<string, number[]>> = {};
      for (let i = 0; i < 5000 && room.room?.status !== 'FINISHED'; i++) {
        const view = room.state!.view;
        if (myTurn(view)) {
          await room.act(legalActions(view)[0] as PlayerAction);
          continue;
        }
        const kind = view.phase.kind;
        const seq = room.state!.seq;
        let tasks = 0;
        while (room.state!.seq === seq && timers.runNext()) tasks += 1;
        expect(room.state!.seq, 'o bot jogou').toBeGreaterThan(seq);
        (tasksIn[kind] ??= []).push(tasks);
      }
      expect(room.room?.status).toBe('FINISHED');
      expect(Math.min(...tasksIn.ORDER_CHOICE!)).toBeGreaterThan(1);
      // Se o passe sem resposta saísse na hora, a demora contaria ao jogador que o bot tem um Ás ou um Reflect.
      expect(tasksIn.REACTION!.length).toBeGreaterThan(2);
      expect(Math.min(...tasksIn.REACTION!)).toBeGreaterThan(20);
      expect(tasksIn.ATTACK_MAIN!.filter((n) => n > 1).length, 'houve decisões com busca').toBeGreaterThan(3);
    });
  });

  describe('a partida da revanche é a da sala nova com a mesma semente (spec §2.6: `?semente=<ela>&nivel=<nível>` repete a partida)', () => {
    /**
     * Joga a partida em curso até o bot jogar `botMoves` vezes (o jogador joga a primeira jogada legal) e devolve o que o jogador viu
     * a partir do estado `from`, e as fases em que o bot decidiu. Compara `view` e `events`: `seq` e `epoch` acumulam por sala.
     */
    async function drive(s: ReturnType<typeof setup>, from: number, botMoves: number) {
      const { room, timers, events } = s;
      const phases = new Set<string>();
      for (let moves = 0; moves < botMoves && room.room?.status === 'PLAYING'; ) {
        const view = room.state!.view;
        if (myTurn(view)) {
          await playFirst(room);
          continue;
        }
        const seq = room.state!.seq;
        phases.add(view.phase.kind);
        while (room.state!.seq === seq) {
          if (!timers.runNext()) break;
        }
        moves += 1;
      }
      const seen = states(events)
        .slice(from)
        .map((state) => ({ view: state.view, events: state.events }));
      return { phases, seen };
    }

    it.each([
      ['facil', ['x1', 'x4'], 10],
      ['medio', ['rev', 'x4'], 10],
      ['dificil', ['rev', 'x4', 'c2', 'x2'], 8],
    ] as const)('%s: a partida 2 por revanche joga o mesmo que a sala nova com <semente>-2', { timeout: 60_000 }, async (level, seeds, botMoves) => {
      for (const seed of seeds) {
        // A sala velha: a partida 1 anda um pouco (o `seq` da sala sobe) e acaba por desistência; a revanche abre a partida 2.
        const rematch = setup(seed, { level, now: steppedClock() });
        rematch.room.connect();
        await drive(rematch, 0, 3);
        await rematch.room.concede();
        rematch.room.rematch(true);
        expect(rematch.room.room).toMatchObject({ status: 'PLAYING', gameNo: 2 });
        const from = states(rematch.events).length - 1;
        const second = await drive(rematch, from, botMoves);

        // A sala nova, aberta com a semente da partida 2 (é o que o diagnóstico manda abrir).
        const fresh = setup(gameSeed(seed, 2), { level, now: steppedClock() });
        fresh.room.connect();
        const direct = await drive(fresh, 0, botMoves);

        expect(second.seen.length, `${level} ${seed}: houve jogadas`).toBeGreaterThan(botMoves);
        expect(second.seen, `${level} ${seed}`).toEqual(direct.seen);
        // O que se comparou inclui o Equipar e uma jogada da fase principal do Ataque (onde o Difícil também busca).
        expect([...second.phases], `${level} ${seed}`).toEqual(expect.arrayContaining(['EQUIP', 'ATTACK_MAIN']));
      }
    });
  });

  describe('falha na busca do Difícil', () => {
    it('a exceção sobe da tarefa, a busca é solta (nada agendado) e a sala segue: o próximo estado agenda o bot de novo', async () => {
      const { room, timers } = setup(SEED, { level: 'dificil', now: steppedClock() });
      room.connect();
      searchFault.on = true;
      try {
        // A 1ª fatia cede uma vez e a mesma fatia chega à exceção.
        expect(() => timers.runNext()).toThrow('falha na busca');
      } finally {
        searchFault.on = false;
      }
      expect(timers.pending.size).toBe(0);

      // Sem a busca presa, o estado seguinte (o Equipar do jogador) agenda a decisão do bot, e agora ela chega ao fim.
      await playFirst(room);
      expect(timers.pending.size).toBe(1);
      expect(timers.delays.at(-1)).toBe(1200);
      const seq = room.state!.seq;
      for (let i = 0; i < 200 && room.state!.seq === seq; i += 1) timers.runNext();
      expect(room.state!.seq).toBe(seq + 1);
    });
  });
});

describe('LocalRoom: o Slot da Sorte', () => {
  const slotWait = (owner: string): number => (owner === 'p2' ? SLOT_BOT_WAIT_MS : SLOT_WAIT_MS);
  const slotsOf = (state: StateMessage) => state.events.filter((event) => event.type === 'LuckSlotDrawn');

  /** Joga como o greedy (sementes achadas assim: `<semente>/me`) até `stop` valer depois de um passo, ou até o fim. */
  async function playUntil(room: LocalRoom, timers: FakeTimers, seed: string, stop: (state: StateMessage) => boolean): Promise<void> {
    const rng = createRng(`${seed}/me`);
    let seen = room.state!.seq;
    for (let i = 0; i < 6000 && room.room?.status !== 'FINISHED'; i++) {
      const view = room.state!.view;
      if (myTurn(view) && (view.phase.kind !== 'EQUIP' || !equipIsAutomatic(view.config, view.round, view.self))) {
        await room.act(BOTS.greedy(view, legalActions(view), rng) as PlayerAction);
      } else if (!timers.runNext()) break;
      if (room.state!.seq !== seen) {
        seen = room.state!.seq;
        if (stop(room.state!)) return;
      }
    }
  }

  it('o Slot do Bot conta 1 s de espera', async () => {
    const checked: Array<{ delay: number; expected: number }> = [];
    for (const seed of ['slot-23', 'slot-49', 'slot-75']) {
      let published: ConnectionEvent[] = [];
      let base: FakeTimers['setTimer'] = () => undefined;
      const { room, timers, events } = setup(seed, {
        setTimer: (fn, ms) => {
          const last = states(published).at(-1);
          // O passo com o Slot do Bot, sem momento (a conta do turno não entra) e fora da reação (lá ele não pensa).
          if (last && slotsOf(last).some((event) => event.player === 'p2') && momentsMs(last.events, 'p1').count === 0 && last.view.phase.kind !== 'REACTION') {
            checked.push({ delay: ms, expected: stepAllowanceMs(last.events, 'p1', 0, slotWait) + 1200 });
          }
          return base(fn, ms);
        },
      });
      published = events;
      base = timers.setTimer;
      room.connect();
      await playUntil(room, timers, seed, () => false);
    }
    expect(checked.length).toBeGreaterThanOrEqual(3);
    for (const { delay, expected } of checked) expect(delay).toBe(expected);
    // E é menos que a espera de quem joga: cada Slot do Bot poupa a diferença.
    expect(SLOT_BOT_WAIT_MS).toBeLessThan(SLOT_WAIT_MS);
  });

  /** A partida `slot-4` (era a `slot-102` antes das regras 19) até o Slot do jogador, com a jogada do Bot agendada depois dele. */
  async function playerSlot() {
    const { room, timers } = setup('slot-4');
    room.connect();
    await playUntil(room, timers, 'slot-4', (state) => slotsOf(state).some((event) => event.player === 'p1') && timers.pending.size > 0);
    const state = room.state!;
    expect(slotsOf(state).map((event) => event.player)).toEqual(['p1']);
    expect(timers.pending.size).toBe(1);
    const [[id, bot]] = [...timers.pending];
    // A folga inteira, com a espera de 5 s do jogador.
    expect(bot.at - timers.now).toBe(stepAllowanceMs(state.events, 'p1', 0, slotWait) + 1200);
    return { room, timers, state, id, at: bot.at };
  }

  it('o spin do jogador encurta a espera do Bot', async () => {
    const { room, timers, state, at } = await playerSlot();
    // O jogador gira 3 s depois do passo (a abertura e 1,4 s de espera).
    timers.now += 3_000;
    room.spin(state.seq, 0);
    expect(timers.pending.size).toBe(1);
    const [[, bot]] = [...timers.pending];
    expect(bot.at).toBe(timers.now + slotRemainingMs(state.events, 0, slotWait) + 1200);
    expect(bot.at).toBeLessThan(at);
    // Um spin repetido mais tarde nunca alonga.
    timers.now += 1_000;
    room.spin(state.seq, 0);
    expect([...timers.pending.values()][0]!.at).toBe(bot.at);
    // E o Bot joga quando o timer dispara.
    timers.runNext();
    expect(room.state!.seq).toBe(state.seq + 1);
  });

  it('spin de outro seq é ignorado', async () => {
    const { room, timers, state, id, at } = await playerSlot();
    timers.now += 3_000;
    room.spin(state.seq - 1, 0);
    room.spin(state.seq + 1, 0);
    // Nem um Slot que o passo não tem.
    room.spin(state.seq, 1);
    expect([...timers.pending]).toEqual([[id, expect.objectContaining({ at })]]);
  });
});
