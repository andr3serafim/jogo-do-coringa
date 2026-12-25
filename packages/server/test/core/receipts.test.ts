import { RULES_VERSION } from '@coringa/engine';
import type { GameState } from '@coringa/engine';
import { setup } from '@coringa/engine/testing';
import type { PlayerAction } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import type { Receipt } from '../../src/core/receipts.ts';
import { TIMERS } from '../../src/core/timers.ts';
import type { SeatId } from '../../src/core/types.ts';
import { CODE, Harness } from './harness.ts';
import type { Room } from './harness.ts';
import { JOAO, MARIA } from './login-kit.ts';

type Accounts = Partial<Record<SeatId, string>>;

const BOTH: Accounts = { p1: MARIA, p2: JOAO };

/** A partida no estado dado, com as contas nas cadeiras. */
async function table(state: GameState, accounts: Accounts = BOTH): Promise<Room> {
  const room = await Harness.fromState(state);
  for (const seat of room.h.core.record!.seats) {
    const account = accounts[seat.id];
    if (account !== undefined) seat.account = account;
  }
  room.h.arm();
  return room;
}

const equip = (hp = 100): GameState => setup({ config: { hp }, round: 1, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { pending: [3, 4] }, p2: { pending: [5, 6] } });

async function act(room: Room, seat: SeatId, action: PlayerAction): Promise<void> {
  const { h } = room;
  h.now += TIMERS.reactionMinMs + 200;
  await h.send(room[seat], { t: 'act', id: `a-${h.now}`, epoch: h.core.record!.epoch, action });
}

/** Declara o ataque de p1 e deixa passar toda reação. */
async function attack(room: Room): Promise<void> {
  await act(room, 'p1', { type: 'DECLARE_ATTACK' });
  await passAll(room);
}

async function passAll(room: Room): Promise<void> {
  for (;;) {
    const phase = room.h.core.record!.game!.state.phase;
    if (phase.kind !== 'REACTION') return;
    await act(room, phase.responder as SeatId, { type: 'PASS' });
  }
}

const of = (receipts: Receipt[], account: string): Receipt => receipts.find((one) => one.account === account)!;

describe('quem recebe', () => {
  it('conta contra conta: dois, cada um com o outro', async () => {
    const room = await table(equip());
    await room.h.send(room.p1, { t: 'concede', id: 'c' });
    expect(room.h.receipts.map(({ account, opponent }) => [account, opponent])).toEqual([[MARIA, JOAO], [JOAO, MARIA]]);
  });

  it.each<[string, Accounts, [string, null][]]>([
    ['conta contra convidado: um', { p1: MARIA }, [[MARIA, null]]],
    ['convidado contra conta: um', { p2: JOAO }, [[JOAO, null]]],
    ['a mesma conta dos dois lados: nenhum', { p1: MARIA, p2: MARIA }, []],
    ['dois convidados: nenhum', {}, []],
  ])('%s', async (_name, accounts, expected) => {
    const room = await table(equip(), accounts);
    await room.h.send(room.p1, { t: 'concede', id: 'c' });
    expect(room.h.receipts.map(({ account, opponent }) => [account, opponent])).toEqual(expected);
  });
});

describe('como acabou', () => {
  it('por vida, com um ataque comum', async () => {
    const room = await table(setup({ p1: { attack: [9, 8] }, p2: { hp: 5 } }));
    await attack(room);
    expect(of(room.h.receipts, MARIA)).toMatchObject({ result: 'WIN', cause: 'NORMAL', finalBlow: 'ATTACK', leftBy: null, hpLeft: 100 });
    expect(of(room.h.receipts, JOAO)).toMatchObject({ result: 'LOSS', cause: 'NORMAL', finalBlow: 'ATTACK', leftBy: null, hpLeft: 0 });
  });

  it('por Reflect: quem atacou perde', async () => {
    const room = await table(setup({ p1: { hp: 5, attack: [9, 8] }, p2: { hand: ['K', 'J', 'Q'] } }));
    await act(room, 'p1', { type: 'DECLARE_ATTACK' });
    const [k, j, q] = ['K', 'J', 'Q'].map((rank) => room.h.core.record!.game!.state.players[1].hand.find((card) => card.kind === rank)!.id);
    await act(room, 'p2', { type: 'REFLECT', kId: k!, jId: j!, qId: q! });
    await passAll(room);
    expect(of(room.h.receipts, MARIA)).toMatchObject({ result: 'LOSS', finalBlow: 'REFLECT', hpLeft: 0 });
    expect(of(room.h.receipts, JOAO)).toMatchObject({ result: 'WIN', finalBlow: 'REFLECT', hpLeft: 100, feats: { reflects: 1 } });
  });

  it('por desistência: quem desistiu saiu', async () => {
    const room = await table(equip());
    await room.h.send(room.p2, { t: 'concede', id: 'c' });
    expect(of(room.h.receipts, MARIA)).toMatchObject({ result: 'WIN', cause: 'CONCEDE', finalBlow: null, leftBy: 'OPPONENT', hpLeft: 100 });
    expect(of(room.h.receipts, JOAO)).toMatchObject({ result: 'LOSS', cause: 'CONCEDE', finalBlow: null, leftBy: 'SELF', hpLeft: 100 });
  });

  it('por não voltar em 60 s', async () => {
    const room = await table(equip());
    room.h.close(room.p1);
    room.h.advance(TIMERS.reconnectMs);
    expect(of(room.h.receipts, MARIA)).toMatchObject({ result: 'LOSS', cause: 'RECONNECT_TIMEOUT', leftBy: 'SELF' });
    expect(of(room.h.receipts, JOAO)).toMatchObject({ result: 'WIN', cause: 'RECONNECT_TIMEOUT', leftBy: 'OPPONENT' });
  });

  it('por três tempos estourados', async () => {
    const room = await table(setup({}));
    room.h.core.record!.game!.strikes.p1 = 2;
    room.h.advance(TIMERS.turnMs + TIMERS.graceMs);
    expect(of(room.h.receipts, MARIA)).toMatchObject({ result: 'LOSS', cause: 'AFK', leftBy: 'SELF' });
    expect(of(room.h.receipts, JOAO)).toMatchObject({ result: 'WIN', cause: 'AFK', leftBy: 'OPPONENT' });
  });

  it.each<[string, (room: Room) => void]>([
    [
      'os dois fora',
      ({ h, p1, p2 }) => {
        h.close(p1);
        h.close(p2);
        h.advance(TIMERS.reconnectMs);
      },
    ],
    [
      'os dois com três tempos estourados',
      ({ h }) => {
        h.core.record!.game!.strikes = { p1: 2, p2: 2 };
        h.advance(TIMERS.equipMs + TIMERS.graceMs);
      },
    ],
  ])('%s: ninguém ganha e ninguém saiu', async (_name, end) => {
    const room = await table(equip());
    end(room);
    expect(room.h.receipts).toHaveLength(2);
    for (const receipt of room.h.receipts) {
      expect(receipt).toMatchObject({ result: 'NONE', cause: 'ABANDONED', finalBlow: null, leftBy: null, hpLeft: 100 });
    }
  });

  it('o teto de 24 h no meio da partida: a sala some, e os recibos saem com ela', async () => {
    const room = await table(setup({}));
    room.h.advance(TIMERS.hardExpiryMs);
    expect(room.h.deleted).toBe(true);
    expect(room.h.receipts).toHaveLength(2);
  });
});

describe('o que ele leva', () => {
  it('a sala, a partida, a vida inicial, a aparência, as rodadas, as horas e os feitos', async () => {
    const h = new Harness('recibo', 'recibo-1');
    const ana = await h.create('Ana', 300, { deck: 'celestial', race: 'real' }, MARIA);
    const createdAt = h.now;
    h.now += 5_000;
    const bia = await h.join('Bia');
    for (const { token } of [ana, bia]) {
      const sock = h.open();
      await h.send(sock, h.hello(token));
      await h.send(sock, { t: 'ready', ready: true });
    }
    const startedAt = h.now;
    await h.playToEnd();
    const game = h.core.record!.game!;
    expect(h.receipts).toEqual([
      {
        account: MARIA,
        opponent: null,
        room: `${CODE}-${createdAt}`,
        gameNo: 1,
        origin: 'INVITE',
        hp: 300,
        result: expect.stringMatching(/^(WIN|LOSS)$/),
        cause: 'NORMAL',
        finalBlow: game.finalBlow,
        hpLeft: Math.max(0, game.state.players[0].hp),
        leftBy: null,
        rounds: game.state.round,
        startedAt,
        endedAt: h.now,
        rulesVersion: RULES_VERSION,
        look: { deck: 'celestial', race: 'real' },
        feats: game.feats!.p1,
      },
    ]);
  });

  it('na busca, a origem; sem aparência, nada', async () => {
    const h = new Harness();
    const made = await h.core.createMatched(CODE, [{ nickname: 'Ana', account: MARIA }, { nickname: 'Bia' }], h.now);
    if (!made.ok) throw new Error(made.error);
    h.apply(made.effects);
    for (const token of Object.values(made.value.tokens)) await h.send(h.open(), h.hello(token));
    await h.send(h.fakes[0]!, { t: 'concede', id: 'c' });
    expect(h.receipts).toMatchObject([{ origin: 'QUEUE', look: null }]);
  });

  it('a revanche é outra partida, com os feitos do zero', async () => {
    const room = await table(equip());
    await room.h.send(room.p1, { t: 'concede', id: 'c1' });
    room.h.core.record!.game!.feats!.p1.quads = 7;
    for (const sock of [room.p1, room.p2]) await room.h.send(sock, { t: 'rematch', want: true });
    await room.h.send(room.p2, { t: 'concede', id: 'c2' });
    expect(room.h.receipts.map(({ gameNo }) => gameNo)).toEqual([1, 1, 2, 2]);
    expect(of(room.h.receipts.slice(2), MARIA)).toMatchObject({ result: 'WIN', feats: { quads: 0 } });
  });

  it('cada partida emite os recibos uma vez só', async () => {
    const room = await table(equip());
    await room.h.send(room.p1, { t: 'concede', id: 'c' });
    await room.h.send(room.p1, { t: 'concede', id: 'c' });
    room.h.close(room.p1);
    room.h.close(room.p2);
    room.h.advance(TIMERS.idleExpiryMs);
    expect(room.h.deleted).toBe(true);
    expect(room.h.receipts).toHaveLength(2);
  });
});
