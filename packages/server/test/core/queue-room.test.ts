import { describe, expect, it } from 'vitest';
import type { SeatId } from '../../src/core/types.ts';
import { TIMERS } from '../../src/core/timers.ts';
import { CODE, Harness } from './harness.ts';
import type { FakeSocket } from './harness.ts';

/** A sala da busca casual (spec 2026-12-22 §4.2): nasce com os dois assentos, larga sozinha e filtra o chat. */

const ORDERS: [SeatId, SeatId][] = [
  ['p1', 'p2'],
  ['p2', 'p1'],
];

async function enter(h: Harness, token: string): Promise<FakeSocket> {
  const sock = h.open();
  await h.send(sock, h.hello(token));
  return sock;
}

/** A partida da busca já em curso. */
async function started(): Promise<{ h: Harness; p1: FakeSocket; p2: FakeSocket }> {
  const { h, tokens } = await Harness.matched();
  const p1 = await enter(h, tokens.p1);
  const p2 = await enter(h, tokens.p2);
  return { h, p1, p2 };
}

const agendaKinds = (h: Harness): string[] => h.core.record!.agenda.map((item) => item.kind);

describe('criação', () => {
  it('nasce no lobby com os dois assentos, a aparência normalizada e o prazo de chegada', async () => {
    const { h, tokens } = await Harness.matched();
    expect(h.core.record).toMatchObject({
      status: 'LOBBY',
      origin: 'QUEUE',
      seats: [
        { id: 'p1', nickname: 'Ana', look: { deck: 'celestial', race: 'real' } },
        { id: 'p2', nickname: 'Bia' },
      ],
    });
    expect(h.core.record).not.toHaveProperty('hp');
    expect(h.core.record!.seats[1]).not.toHaveProperty('look');
    expect(tokens.p1).not.toBe(tokens.p2);
    expect(h.core.record!.agenda).toContainEqual({ kind: 'arrival', at: h.now + 20_000 });
    expect(TIMERS.arrivalMs).toBe(20_000);
    expect(JSON.stringify(h.core.record)).not.toContain(tokens.p1);
  });

  it('código ocupado e apelido inválido são recusados', async () => {
    const { h } = await Harness.matched();
    const seats = [{ nickname: 'Caio' }, { nickname: 'Duda' }] as const;
    expect(await h.core.createMatched(CODE, seats, h.now)).toMatchObject({ ok: false, error: 'EXISTS' });
    const fresh = new Harness();
    expect(await fresh.core.createMatched(CODE, [{ nickname: 'Caio' }, { nickname: ' ' }], fresh.now)).toMatchObject({
      ok: false,
      error: 'BAD_NICKNAME',
    });
    expect(fresh.core.record).toBeNull();
  });
});

describe('largada', () => {
  it.each(ORDERS)('larga quando o segundo conecta, sem "pronto" (%s primeiro)', async (first, second) => {
    const { h, tokens } = await Harness.matched();
    const a = await enter(h, tokens[first]);
    expect(h.core.record!.status).toBe('LOBBY');
    expect(h.messages(a, 'state')).toEqual([]);
    const b = await enter(h, tokens[second]);
    expect(h.core.record!.status).toBe('PLAYING');
    for (const sock of [a, b]) {
      expect(h.messages(sock, 'state')).toHaveLength(1);
      expect(h.messages(sock, 'state')[0]).not.toHaveProperty('resync');
      expect(h.messages(sock, 'room').at(-1)).toMatchObject({ status: 'PLAYING', gameNo: 1 });
    }
    expect(agendaKinds(h)).not.toContain('arrival');
  });

  it.each(ORDERS)('o primeiro cai e volta antes do segundo (%s primeiro)', async (first, second) => {
    const { h, tokens } = await Harness.matched();
    h.close(await enter(h, tokens[first]));
    h.advance(3_000);
    await enter(h, tokens[first]);
    expect(h.core.record!.status).toBe('LOBBY');
    await enter(h, tokens[second]);
    expect(h.core.record!.status).toBe('PLAYING');
  });

  it('o primeiro cai, o segundo chega, e a volta do primeiro larga', async () => {
    const { h, tokens } = await Harness.matched();
    h.close(await enter(h, tokens.p1));
    await enter(h, tokens.p2);
    expect(h.core.record!.status).toBe('LOBBY');
    await enter(h, tokens.p1);
    expect(h.core.record!.status).toBe('PLAYING');
  });

  it('a mesma pessoa em duas abas não larga sozinha', async () => {
    const { h, tokens } = await Harness.matched();
    const old = await enter(h, tokens.p1);
    await enter(h, tokens.p1);
    expect(old.closed).toMatchObject({ code: 4009 });
    expect(h.core.record!.status).toBe('LOBBY');
  });

  it.each(ORDERS)('ninguém larga em 20 s: quem chegou volta à busca, sem W.O. (%s)', async (first) => {
    const { h, tokens } = await Harness.matched();
    const sock = await enter(h, tokens[first]);
    h.advance(19_999);
    expect(sock.closed).toBeNull();
    h.advance(1);
    expect(sock.closed).toMatchObject({ code: 4010 });
    expect(h.deleted).toBe(true);
    expect(h.core.record).toBeNull();
    expect(h.logs.map((line) => line.evt)).not.toContain('wo.applied');
    expect(h.logs).toContainEqual({ evt: 'room.expired', code: CODE, status: 'LOBBY', reason: 'NO_SHOW' });
  });

  it('nenhum dos dois chega: a sala some do mesmo jeito', async () => {
    const { h } = await Harness.matched();
    h.advance(20_000);
    expect(h.deleted).toBe(true);
    expect(h.alarm).toBeNull();
  });

  it('o prazo de chegada velho não derruba a partida', async () => {
    const { h, tokens } = await Harness.matched();
    await enter(h, tokens.p1);
    h.advance(19_000);
    await enter(h, tokens.p2);
    h.advance(5_000);
    expect(h.core.record!.status).toBe('PLAYING');
    expect(h.deleted).toBe(false);
  });

  it('leave antes da largada: quem sai fecha com 1000, o outro volta à busca, e a sala some', async () => {
    const { h, tokens } = await Harness.matched();
    const p1 = await enter(h, tokens.p1);
    // Um segundo assento sem sinal: conectado de verdade, a sala já teria largado.
    const stranger = h.open();
    await h.send(p1, { t: 'leave' });
    expect(p1.closed).toMatchObject({ code: 1000 });
    expect(stranger.closed).toMatchObject({ code: 4010 });
    expect(h.deleted).toBe(true);
  });

  it('ready antes da largada é recusado', async () => {
    const { h, tokens } = await Harness.matched();
    const p1 = await enter(h, tokens.p1);
    await h.send(p1, { t: 'ready', ready: true });
    expect(h.messages(p1, 'error')).toMatchObject([{ code: 'WRONG_STATUS' }]);
    expect(h.core.record!.seats[0]!.ready).toBe(false);
  });

  it('ninguém de fora entra com o código', async () => {
    const { h, tokens } = await Harness.matched();
    await enter(h, tokens.p1);
    expect(await h.core.join('Caio', h.sockets, h.now)).toMatchObject({ ok: false, error: 'FULL' });
  });
});

describe('a partida', () => {
  it('o chat chega aos dois; o que o filtro barra só volta a quem escreveu, sem log nem registro', async () => {
    const { h, p1, p2 } = await started();
    await h.send(p1, { t: 'chat', id: 'c1', text: 'Boa sorte!' });
    const passed = { t: 'chat', playerId: 'p1', nickname: 'Ana', text: 'Boa sorte!' };
    expect(h.messages(p1, 'chat')).toEqual([passed]);
    expect(h.messages(p2, 'chat')).toEqual([passed]);

    const before = JSON.stringify(h.core.record);
    for (const [id, text, message] of [
      ['c2', 'vai a merda', 'Essa mensagem não passa aqui. Escreva de outro jeito.'],
      ['c3', 'entra em golpe.com', 'Aqui não passam links, e-mails nem telefones.'],
    ] as const) {
      const effects = await h.core.onMessage(p1.id, JSON.stringify({ t: 'chat', id, text }), h.sockets, h.now);
      expect(effects.logs).toEqual([]);
      expect(effects.persist).toBe(false);
      h.apply(effects);
      expect(h.messages(p1, 'ack').at(-1)).toEqual({ t: 'ack', id, ok: false, code: 'CHAT_BLOCKED', message });
    }
    expect(h.messages(p2, 'chat')).toHaveLength(1);
    expect(JSON.stringify(h.core.record)).toBe(before);
  });

  it('o room diz a origem; o da sala por link não a tem, e nela nada é filtrado', async () => {
    const { h, p1 } = await started();
    const room = h.messages(p1, 'room').at(-1)!;
    expect(room).toMatchObject({ origin: 'QUEUE', chat: true, spin: true });

    const link = await Harness.playing();
    const other = link.h.messages(link.p1, 'room').at(-1)!;
    expect(other).not.toHaveProperty('origin');
    expect(other.chat).toBe(true);
    await link.h.send(link.p1, { t: 'chat', id: 'c1', text: 'merda, olha golpe.com' });
    expect(link.h.messages(link.p2, 'chat')).toHaveLength(1);
  });

  it('a revanche larga na mesma sala', async () => {
    const { h, p1, p2 } = await started();
    await h.playToEnd();
    await h.send(p1, { t: 'rematch', want: true });
    await h.send(p2, { t: 'rematch', want: true });
    expect(h.core.record).toMatchObject({ status: 'PLAYING', gameNo: 2, origin: 'QUEUE' });
  });

  it('o log da partida leva a origem; o da sala por link não tem a chave', async () => {
    const { h } = await started();
    await h.playToEnd();
    const lines = h.logs.filter((line) => line.evt === 'game.started' || line.evt === 'game.ended');
    expect(lines).toMatchObject([
      { evt: 'game.started', origin: 'QUEUE' },
      { evt: 'game.ended', origin: 'QUEUE' },
    ]);

    const link = await Harness.playing();
    await link.h.playToEnd();
    for (const line of link.h.logs) expect(line).not.toHaveProperty('origin');
  });
});
