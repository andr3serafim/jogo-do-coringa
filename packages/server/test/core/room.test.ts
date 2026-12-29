import { DEFAULT_CONFIG } from '@coringa/engine';
import { CLOSE, LIMITS } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { RoomCore } from '../../src/core/room-core.ts';
import { STATE_SCHEMA, TIMERS } from '../../src/core/timers.ts';
import { sha256Hex } from '../../src/core/tokens.ts';
import type { RoomRecord, SocketInfo } from '../../src/core/types.ts';
import { roomMessage } from '../../src/core/views.ts';
import { Harness } from './harness.ts';

describe('sala: chat', () => {
  it('entrega no lobby e na partida só aos assentos conectados, sem mudar nem gravar a partida', async () => {
    const { h, p1, p2, tokens } = await Harness.lobby();
    const visitor = h.open();
    const lobbyMessage = { t: 'chat', id: 'oi', text: '  Boa partida!  ' } as const;
    await h.send(visitor, lobbyMessage);
    expect(visitor.closed?.code).toBe(CLOSE.AUTH);
    const unauthenticated = h.open();
    expect(h.messages(p1, 'room').at(-1)?.chat).toBe(true);
    await h.send(p1, lobbyMessage);
    const first = { t: 'chat', playerId: 'p1', nickname: 'Ana', text: 'Boa partida!' };
    expect(h.messages(p1, 'chat')).toEqual([first]);
    expect(h.messages(p2, 'chat')).toEqual([first]);
    expect(h.messages(unauthenticated, 'chat')).toEqual([]);
    expect(h.messages(p1, 'ack').at(-1)).toEqual({ t: 'ack', id: 'oi', ok: true });

    await h.send(p1, { t: 'ready', ready: true });
    await h.send(p2, { t: 'ready', ready: true });
    expect(h.core.record?.status).toBe('PLAYING');
    const before = JSON.stringify(h.core.record);
    const effects = await h.core.onMessage(p2.id, JSON.stringify({ t: 'chat', id: 'valeu', text: 'Valeu!' }), h.sockets, h.now);
    expect(effects.persist).toBe(false);
    expect(effects.logs).toEqual([]);
    expect(JSON.stringify(h.core.record)).toBe(before);
    expect(effects.send.map(({ message }) => message.t)).toEqual(['chat', 'chat', 'ack']);
    h.apply(effects);
    expect(h.messages(p1, 'chat').at(-1)).toEqual({ t: 'chat', playerId: 'p2', nickname: 'Bia', text: 'Valeu!' });

    h.close(p1);
    await h.send(p2, { t: 'chat', id: 'fora', text: 'Ainda aí?' });
    expect(h.messages(p2, 'ack').at(-1)).toMatchObject({ id: 'fora', ok: false, code: 'CHAT_UNAVAILABLE' });
    const returned = h.open();
    await h.send(returned, h.hello(tokens.p1));
    expect(h.messages(returned, 'chat')).toEqual([]);
    await h.send(p2, { t: 'chat', id: 'volta', text: 'Bem-vinda de volta!' });
    expect(h.messages(returned, 'chat')).toHaveLength(1);
    expect(h.messages(returned, 'chat')[0]?.text).toBe('Bem-vinda de volta!');
  });

  it('rejeita texto inválido e rajadas sem impedir o pronto', async () => {
    const { h, p1, p2 } = await Harness.lobby();
    for (const text of ['   ', 'x'.repeat(LIMITS.chatLength + 1)]) {
      await h.send(p1, { t: 'chat', id: 'inválida', text });
      expect(h.messages(p1, 'ack').at(-1)).toMatchObject({ id: 'inválida', ok: false, code: 'BAD_MESSAGE' });
    }
    await h.send(p1, JSON.stringify({ t: 'chat', id: 'falsa', text: 'Olá', playerId: 'p2' }));
    expect(h.messages(p1, 'ack').at(-1)).toMatchObject({ id: 'falsa', ok: false, code: 'BAD_MESSAGE' });
    expect(h.messages(p2, 'chat')).toEqual([]);
    for (let count = 0; count < 5; count++) {
      await h.send(p1, { t: 'chat', id: String(count), text: 'Oi' });
    }
    expect(h.messages(p2, 'chat')).toHaveLength(4);
    expect(h.messages(p1, 'ack').at(-1)).toMatchObject({ id: '4', ok: false, code: 'RATE_LIMITED' });
    await h.send(p1, { t: 'ready', ready: true });
    expect(h.messages(p2, 'room').at(-1)?.seats[0]?.ready).toBe(true);
  });
});

describe('sala: criar', () => {
  it('a vida inicial escolhida (sub-projeto 5) fica no registro, sai na mensagem da sala e vale na partida e na revanche', async () => {
    const { h } = await Harness.playing(undefined, undefined, 800);
    const rec = h.core.record!;
    expect(rec.hp).toBe(800);
    expect(roomMessage(rec, [], 0).hp).toBe(800);
    expect(rec.game!.state.config.hp).toBe(800);
    expect(rec.game!.state.players.map((p) => p.hp)).toEqual([800, 800]);
    // Sem escolha, a padrão do motor.
    const { h: plain } = await Harness.playing();
    expect(plain.core.record!.hp).toBeUndefined();
    expect(plain.core.record!.game!.state.config.hp).toBe(DEFAULT_CONFIG.hp);
  });

  it('criar ocupa p1, grava o hash do token e loga room.created', async () => {
    const h = new Harness();
    const r = await h.create('  Ana ');
    expect(r).toMatchObject({ code: 'K7M2QX', playerId: 'p1' });
    expect(r.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const rec = h.core.record!;
    expect(rec).toMatchObject({
      schema: STATE_SCHEMA,
      status: 'LOBBY',
      gameNo: 0,
      seq: 0,
      epoch: 0,
      score: { p1: 0, p2: 0 },
    });
    expect(rec.seats).toEqual([
      {
        id: 'p1',
        nickname: 'Ana',
        tokenHash: await sha256Hex(r.token),
        ready: false,
        wantsRematch: false,
        offlineSince: 1_000_000,
      },
    ]);
    expect(JSON.stringify(rec)).not.toContain(r.token);
    expect(h.logs).toContainEqual({ evt: 'room.created', code: 'K7M2QX', playerId: 'p1' });
  });

  it('criar agenda a expiração por ociosidade e o teto de 24 h, e pede o alarme mais cedo', async () => {
    const h = new Harness();
    await h.create();
    expect(h.core.record!.createdAt).toBe(1_000_000);
    expect(h.core.record!.agenda).toEqual([
      { kind: 'idleExpiry', at: 1_000_000 + TIMERS.inviteExpiryMs },
      { kind: 'hardExpiry', at: 1_000_000 + TIMERS.hardExpiryMs },
    ]);
    expect(h.alarm).toBe(1_000_000 + TIMERS.inviteExpiryMs);
  });

  it('criar persiste', async () => {
    const core = new RoomCore(null, Harness.deps());
    const r = await core.create('K7M2QX', 'Ana', 5);
    expect(r.effects.persist).toBe(true);
  });

  it('criar de novo no mesmo objeto → EXISTS; apelido inválido → BAD_NICKNAME sem gravar', async () => {
    const h = new Harness();
    const first = await h.create();
    const again = await h.core.create('K7M2QX', 'Zé', h.now);
    expect(again).toMatchObject({ ok: false, error: 'EXISTS' });
    expect(again.effects.persist).toBe(false);
    expect(again.effects.alarm).toBe(h.alarm);
    expect(h.core.record!.seats).toHaveLength(1);
    expect(h.core.record!.seats[0]!.tokenHash).toBe(await sha256Hex(first.token));

    const fresh = new RoomCore(null, Harness.deps());
    const bad = await fresh.create('K7M2QX', '   ', 0);
    expect(bad).toMatchObject({ ok: false, error: 'BAD_NICKNAME' });
    expect(bad.effects.persist).toBe(false);
    expect(bad.effects.alarm).toBeNull();
    expect(fresh.record).toBeNull();
  });

  it('dois create ao mesmo tempo → um ok e um EXISTS', async () => {
    const core = new RoomCore(null, Harness.deps());
    const [a, b] = await Promise.all([core.create('K7M2QX', 'Ana', 1), core.create('K7M2QX', 'Bia', 1)]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    expect([a, b].find((r) => !r.ok)).toMatchObject({ error: 'EXISTS' });
    expect(core.record!.seats).toHaveLength(1);
  });

  it('token determinístico pela semente das deps', async () => {
    const a = await new Harness('x').create();
    const b = await new Harness('x').create();
    const c = await new Harness('y').create();
    expect(a.token).toBe(b.token);
    expect(a.token).not.toBe(c.token);
  });
});

describe('sala: entrar', () => {
  it('entrar ocupa p2; terceira entrada → FULL; sala vazia → NOT_FOUND sem gravar', async () => {
    const empty = new RoomCore(null, Harness.deps());
    const nf = await empty.join('Bia', [], 0);
    expect(nf).toMatchObject({ ok: false, error: 'NOT_FOUND' });
    expect(nf.effects.persist).toBe(false);
    expect(nf.effects.alarm).toBeNull();
    expect(empty.record).toBeNull();

    const h = new Harness();
    await h.create();
    const bia = await h.join();
    expect(bia).toMatchObject({ playerId: 'p2' });
    expect(bia.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const rec = h.core.record!;
    expect(rec.seats.map((s) => s.id)).toEqual(['p1', 'p2']);
    expect(rec.seats[1]).toEqual({
      id: 'p2',
      nickname: 'Bia',
      tokenHash: await sha256Hex(bia.token),
      ready: false,
      wantsRematch: false,
      offlineSince: 1_000_000,
    });
    expect(JSON.stringify(rec)).not.toContain(bia.token);
    expect(h.logs).toContainEqual({ evt: 'room.joined', code: 'K7M2QX', playerId: 'p2' });

    const full = await h.core.join('Caio', [], h.now);
    expect(full).toMatchObject({ ok: false, error: 'FULL' });
    expect(full.effects.persist).toBe(false);
    expect(full.effects.send).toEqual([]);
    expect(h.core.record!.seats).toHaveLength(2);
  });

  it('entrar persiste e manda room só aos sockets autenticados', async () => {
    const h = new Harness();
    await h.create();
    const sockets: SocketInfo[] = [
      { socketId: 'a', seat: 'p1', connectedAt: 1, lastSeenAt: 1 },
      { socketId: 'b', seat: null, connectedAt: 1, lastSeenAt: 1 },
    ];
    const r = await h.core.join('Bia', sockets, h.now);
    expect(r.ok).toBe(true);
    expect(r.effects.persist).toBe(true);
    expect(r.effects.send).toHaveLength(1);
    const sent = r.effects.send[0]!;
    expect(sent.socketId).toBe('a');
    expect(sent.message).toMatchObject({
      t: 'room',
      code: 'K7M2QX',
      status: 'LOBBY',
      gameNo: 0,
      seats: [
        { playerId: 'p1', nickname: 'Ana', connected: true },
        { playerId: 'p2', nickname: 'Bia', connected: false },
      ],
    });
  });

  it('apelido inválido no join → BAD_NICKNAME sem gravar', async () => {
    const h = new Harness();
    await h.create();
    const before = JSON.stringify(h.core.record);
    const r = await h.core.join('x'.repeat(21), [], h.now);
    expect(r).toMatchObject({ ok: false, error: 'BAD_NICKNAME' });
    expect(r.effects.persist).toBe(false);
    expect(JSON.stringify(h.core.record)).toBe(before);
    const none = await new RoomCore(null, Harness.deps()).join('', [], 0);
    expect(none).toMatchObject({ ok: false, error: 'BAD_NICKNAME' });
  });

  it('assento livre: depois que p1 sai, quem entra fica com p1', async () => {
    const h = new Harness();
    await h.create();
    await h.join();
    h.core.record!.seats = h.core.record!.seats.filter((s) => s.id === 'p2');
    const r = await h.join('Caio');
    expect(r.playerId).toBe('p1');
    expect(h.core.record!.seats.map((s) => [s.id, s.nickname])).toEqual([
      ['p1', 'Caio'],
      ['p2', 'Bia'],
    ]);
  });

  it('assento livre: depois que p2 sai, quem entra fica com p2', async () => {
    const h = new Harness();
    await h.create();
    await h.join();
    h.core.record!.seats = h.core.record!.seats.filter((s) => s.id === 'p1');
    expect((await h.join('Caio')).playerId).toBe('p2');
  });

  it('dois join ao mesmo tempo (Promise.all) → um ok e um FULL', async () => {
    const h = new Harness();
    await h.create();
    const [a, b] = await Promise.all([h.core.join('Bia', [], h.now), h.core.join('Caio', [], h.now)]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    expect([a, b].find((r) => !r.ok)).toMatchObject({ error: 'FULL' });
    expect(h.core.record!.seats).toHaveLength(2);
    expect(h.core.record!.seats.map((s) => s.id)).toEqual(['p1', 'p2']);
  });
});

describe('sala: a aparência no assento (decks e raças, fatia 3)', () => {
  it('criar grava a aparência normalizada no p1; sem ela, o assento não tem a chave', async () => {
    const cases: [{ deck: string; race: string }, { deck: string; race: string }][] = [
      [{ deck: 'bestiario', race: 'egipcio' }, { deck: 'bestiario', race: 'egipcio' }],
      // A trava (§2.1): o Cordel só anda com o Bufão.
      [{ deck: 'cordel', race: 'egipcio' }, { deck: 'cordel', race: 'bufao' }],
      // Id desconhecido não é erro: vira o padrão.
      [{ deck: 'xyz', race: 'abc' }, { deck: 'cordel', race: 'bufao' }],
      [{ deck: 'celestial', race: 'abc' }, { deck: 'celestial', race: 'bufao' }],
    ];
    for (const [sent, stored] of cases) {
      const h = new Harness();
      await h.create('Ana', undefined, sent);
      expect(h.core.record!.seats[0]!.look, JSON.stringify(sent)).toEqual(stored);
    }
    const plain = new Harness();
    await plain.create('Ana');
    expect('look' in plain.core.record!.seats[0]!).toBe(false);
  });

  it('o assento guarda uma cópia: mudar o objeto do corpo depois não muda o registro', async () => {
    const h = new Harness();
    const sent = { deck: 'bestiario', race: 'egipcio' };
    await h.create('Ana', undefined, sent);
    sent.deck = 'celestial';
    expect(h.core.record!.seats[0]!.look).toEqual({ deck: 'bestiario', race: 'egipcio' });
  });

  it('entrar grava a do p2, e a mensagem room traz o look só do assento que o tem', async () => {
    const h = new Harness();
    const ana = await h.create('Ana');
    const p1 = h.open();
    await h.send(p1, h.hello(ana.token));
    await h.join('Bia', { deck: 'celestial', race: 'bufao' });
    expect(h.core.record!.seats[1]!.look).toEqual({ deck: 'celestial', race: 'bufao' });
    const room = h.messages(p1, 'room').at(-1)!;
    expect(room.seats[1]!.look).toEqual({ deck: 'celestial', race: 'bufao' });
    expect('look' in room.seats[0]!).toBe(false);
  });

  it('os dois com aparência: a mensagem de cada um traz as duas', async () => {
    const h = new Harness();
    const ana = await h.create('Ana', 800, { deck: 'bestiario', race: 'egipcio' });
    const bia = await h.join('Bia', { deck: 'celestial', race: 'bufao' });
    const p1 = h.open();
    await h.send(p1, h.hello(ana.token));
    const p2 = h.open();
    await h.send(p2, h.hello(bia.token));
    for (const sock of [p1, p2]) {
      expect(h.messages(sock, 'room').at(-1)!.seats.map((seat) => seat.look)).toEqual([
        { deck: 'bestiario', race: 'egipcio' },
        { deck: 'celestial', race: 'bufao' },
      ]);
    }
    expect(h.core.record!.hp).toBe(800);
  });
});

describe('sala: info', () => {
  it('info: dados públicos sem token nem hash', async () => {
    const h = new Harness();
    expect(h.core.info()).toBeNull();
    const ana = await h.create();
    expect(h.core.info()).toEqual({ code: 'K7M2QX', status: 'LOBBY', nicknames: ['Ana'], full: false });
    const bia = await h.join();
    const info = h.core.info();
    expect(info).toEqual({ code: 'K7M2QX', status: 'LOBBY', nicknames: ['Ana', 'Bia'], full: true });
    const json = JSON.stringify(info);
    expect(json).not.toContain(ana.token);
    expect(json).not.toContain(bia.token);
    expect(json).not.toContain('tokenHash');
  });
});

describe('roomMessage', () => {
  const base = (): RoomRecord => ({
    schema: 1,
    code: 'K7M2QX',
    createdAt: 100,
    status: 'LOBBY',
    seats: [
      { id: 'p1', nickname: 'Ana', tokenHash: 'h1', ready: true, wantsRematch: false, offlineSince: null },
      { id: 'p2', nickname: 'Bia', tokenHash: 'h2', ready: false, wantsRematch: true, offlineSince: 5_000 },
    ],
    score: { p1: 1, p2: 2 },
    gameNo: 4,
    outcome: null,
    seq: 0,
    epoch: 0,
    game: null,
    agenda: [],
  });
  const sock = (seat: 'p1' | 'p2' | null): SocketInfo => ({
    socketId: `s-${seat}`,
    seat,
    connectedAt: 0,
    lastSeenAt: 0,
  });

  it('connected vem dos sockets; woAt só em PLAYING; sem outcome fora do fim', () => {
    const rec = base();
    const lobby = roomMessage(rec, [sock('p1'), sock(null)], 0);
    expect(lobby).toEqual({
      t: 'room',
      code: 'K7M2QX',
      status: 'LOBBY',
      seats: [
        { playerId: 'p1', nickname: 'Ana', connected: true, ready: true, wantsRematch: false },
        { playerId: 'p2', nickname: 'Bia', connected: false, ready: false, wantsRematch: true },
      ],
      score: { p1: 1, p2: 2 },
      gameNo: 4,
      expiresAt: 100 + TIMERS.hardExpiryMs,
      // A sala de antes do sub-projeto 5 não guardou a vida inicial: vale a padrão do motor.
      hp: DEFAULT_CONFIG.hp,
      chat: true,
      spin: true,
    });
    expect('outcome' in lobby).toBe(false);
    expect('woAt' in lobby.seats[1]!).toBe(false);

    rec.status = 'PLAYING';
    const playing = roomMessage(rec, [sock('p1')], 0);
    expect(playing.seats[0]).not.toHaveProperty('woAt');
    expect(playing.seats[1]).toMatchObject({ connected: false, woAt: 5_000 + TIMERS.reconnectMs });
  });

  it('inclui outcome quando existe', () => {
    const rec = base();
    rec.status = 'FINISHED';
    rec.outcome = { gameNo: 4, result: null, cause: 'ABANDONED' };
    expect(roomMessage(rec, [], 0).outcome).toEqual({ gameNo: 4, result: null, cause: 'ABANDONED' });
  });

  it('placar e desfecho são cópias: mudar o registro depois não altera a mensagem já montada', () => {
    const rec = base();
    rec.status = 'FINISHED';
    rec.outcome = { gameNo: 4, result: null, cause: 'ABANDONED' };
    const message = roomMessage(rec, [], 0);
    rec.score.p1 += 1;
    rec.outcome.cause = 'CONCEDE';
    expect(message.score).toEqual({ p1: 1, p2: 2 });
    expect(message.outcome).toEqual({ gameNo: 4, result: null, cause: 'ABANDONED' });
  });

  it('o assento sem look (o registro de antes do deploy) dá a mensagem sem look, sem erro', () => {
    const message = roomMessage(base(), [], 0);
    expect(message.seats.every((seat) => !('look' in seat))).toBe(true);
  });

  it('o look da mensagem é uma cópia do assento', () => {
    const rec = base();
    rec.seats[0]!.look = { deck: 'bestiario', race: 'egipcio' };
    const message = roomMessage(rec, [], 0);
    expect(message.seats[0]!.look).toEqual({ deck: 'bestiario', race: 'egipcio' });
    expect(message.seats[0]!.look).not.toBe(rec.seats[0]!.look);
    rec.seats[0]!.look.deck = 'celestial';
    expect(message.seats[0]!.look).toEqual({ deck: 'bestiario', race: 'egipcio' });
    expect('look' in message.seats[1]!).toBe(false);
  });

  it('expiresAt é o menor entre idleExpiry e hardExpiry', () => {
    const rec = base();
    rec.agenda = [
      { kind: 'phase', at: 1, epoch: 0 },
      { kind: 'hardExpiry', at: 900 },
      { kind: 'idleExpiry', at: 400 },
    ];
    expect(roomMessage(rec, [], 0).expiresAt).toBe(400);
    rec.agenda = [{ kind: 'hardExpiry', at: 900 }];
    expect(roomMessage(rec, [], 0).expiresAt).toBe(900);
    rec.agenda = [{ kind: 'phase', at: 1, epoch: 0 }];
    expect(roomMessage(rec, [], 0).expiresAt).toBe(100 + TIMERS.hardExpiryMs);
  });
});
