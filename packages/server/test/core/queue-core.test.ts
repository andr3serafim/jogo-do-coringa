import { nextInt, seedRng } from '@coringa/engine';
import { LIMITS, PROTOCOL_VERSION } from '@coringa/protocol';
import type { Place, QueueServerMessage } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { onQueueAlarm, onQueueClose, onQueueMessage, onRoomResult, QUEUE } from '../../src/core/queue-core.ts';
import type { QueueContext, QueueEffects, QueueSocket, RoomRequest } from '../../src/core/queue-core.ts';
import { dayKey, hourKey, metricsOf, waitBucket } from '../../src/core/queue-stats.ts';
import type { Metric } from '../../src/core/queue-stats.ts';
import type { MatchedRoom } from '../../src/core/types.ts';
import { MARIA } from './login-kit.ts';

/** Uma pessoa na fila, vista de fora: o que recebeu e como fechou. */
interface Person {
  id: string;
  inbox: QueueServerMessage[];
  closed: { code: number; reason: string } | null;
}

interface EnterOptions {
  browser?: string;
  place?: Place;
  look?: { deck: string; race: string };
  fresh?: boolean;
  protocol?: number;
  account?: string;
  blocked?: boolean;
}

const ROOM: MatchedRoom = { code: 'K7M2QX', tokens: { p1: 'token-1', p2: 'token-2' } };

/** Núcleo da fila + relógio falso + sockets falsos, no papel da casca. O pedido de sala fica em `room` até o teste o responder. */
class Queue {
  now = 1_000_000;
  roomsToday = 0;
  alarm: number | null = null;
  metrics: Metric[] = [];
  room: RoomRequest | null = null;
  sockets: QueueSocket[] = [];
  readonly people: Person[] = [];
  readonly #rng = seedRng('fila');

  get ctx(): QueueContext {
    return {
      now: this.now,
      roomsToday: this.roomsToday,
      randomBytes: (n) => Uint8Array.from({ length: n }, () => nextInt(this.#rng, 256)),
    };
  }

  apply(e: QueueEffects): void {
    this.metrics.push(...e.metrics);
    this.alarm = e.alarm;
    if (e.room) this.room = e.room;
    for (const { socketId, entry } of e.entries) {
      // Pelo JSON, como o anexo do socket.
      this.sockets = this.sockets.map((s) => (s.socketId === socketId ? { ...s, entry: JSON.parse(JSON.stringify(entry)) as typeof entry } : s));
    }
    for (const { socketId, message } of e.send) this.person(socketId).inbox.push(message);
    for (const { socketId, code, reason } of e.close) {
      const person = this.person(socketId);
      expect(person.closed).toBeNull();
      person.closed = { code, reason };
      this.#gone(socketId);
    }
  }

  /** Tira o socket da lista e entrega o fechamento ao núcleo, como o runtime faz também com o que o servidor fechou. */
  #gone(socketId: string): void {
    const closed = this.sockets.find((s) => s.socketId === socketId)!;
    this.sockets = this.sockets.filter((s) => s !== closed);
    this.apply(onQueueClose(this.sockets, closed, this.ctx));
  }

  person(id: string): Person {
    return this.people.find((p) => p.id === id)!;
  }

  open(): Person {
    const person: Person = { id: `s${String(this.people.length + 1).padStart(3, '0')}`, inbox: [], closed: null };
    this.people.push(person);
    this.sockets.push({ socketId: person.id, connectedAt: this.now, lastSeenAt: this.now, entry: null });
    return person;
  }

  send(person: Person, message: object | string | ArrayBuffer, place?: Place, account?: string, blocked?: boolean): void {
    const raw = typeof message === 'string' || message instanceof ArrayBuffer ? message : JSON.stringify(message);
    this.sockets = this.sockets.map((s) => (s.socketId === person.id ? { ...s, lastSeenAt: this.now } : s));
    this.apply(onQueueMessage(this.sockets, person.id, raw, place, this.ctx, account, blocked));
  }

  enter(nickname: string, o: EnterOptions = {}): Person {
    const person = this.open();
    this.send(person, enterMessage(nickname, { browser: `navegador-da-pessoa-${person.id}`, ...o }), o.place, o.account, o.blocked);
    return person;
  }

  confirm(person: Person): void {
    this.send(person, { t: 'confirm', match: this.found(person).match });
  }

  leave(person: Person): void {
    person.closed = { code: 1005, reason: '' };
    this.#gone(person.id);
  }

  answer(room: MatchedRoom | null): void {
    const request = this.room!;
    this.room = null;
    this.apply(onRoomResult(this.sockets, request, room, this.ctx));
  }

  /** Anda o relógio, disparando o alarme em cada prazo. Os sockets de `silent` não dão sinal. */
  advance(ms: number, silent: Person[] = []): void {
    const target = this.now + ms;
    const beat = (): void => {
      this.sockets = this.sockets.map((s) => (silent.some((p) => p.id === s.socketId) ? s : { ...s, lastSeenAt: this.now }));
    };
    for (let guard = 0; this.alarm !== null && this.alarm <= target; guard += 1) {
      if (guard > 1_000) throw new Error('o alarme não anda');
      this.now = Math.max(this.now, this.alarm);
      beat();
      this.apply(onQueueAlarm(this.sockets, this.ctx));
    }
    this.now = target;
    beat();
  }

  found(person: Person): Extract<QueueServerMessage, { t: 'found' }> {
    return person.inbox.filter((m) => m.t === 'found').at(-1)!;
  }

  count(metric: Metric): number {
    return this.metrics.filter((m) => m === metric).length;
  }
}

function enterMessage(nickname: string, o: EnterOptions = {}): object {
  return {
    t: 'enter',
    protocol: o.protocol ?? PROTOCOL_VERSION,
    nickname,
    browser: o.browser ?? 'navegador-qualquer-1',
    fresh: o.fresh ?? true,
    ...(o.look ? { look: o.look } : {}),
  };
}

const last = (person: Person): QueueServerMessage | undefined => person.inbox.at(-1);

/** Ana (há 5 s) e Bia já pareadas. */
function paired(): { q: Queue; ana: Person; bia: Person; since: number } {
  const q = new Queue();
  const since = q.now;
  const ana = q.enter('Ana');
  q.advance(5_000);
  const bia = q.enter('Bia');
  return { q, ana, bia, since };
}

describe('a conta', () => {
  it('vai com a pessoa até a sala, e o par não a vê', () => {
    const q = new Queue();
    const ana = q.enter('Ana', { account: MARIA });
    const bia = q.enter('Bia');
    q.confirm(ana);
    q.confirm(bia);
    expect(q.room!.seats).toEqual([{ nickname: 'Ana', account: MARIA }, { nickname: 'Bia' }]);
    q.answer(ROOM);
    expect(JSON.stringify(q.people)).not.toContain(MARIA);
  });

  it('o login vai dentro do enter, e um grande demais não fecha a conexão', () => {
    const q = new Queue();
    const ana = q.open();
    q.send(ana, { ...enterMessage('Ana'), login: 'x'.repeat(LIMITS.loginBytes + 1) });
    expect(last(ana)).toMatchObject({ t: 'waiting' });
    expect(q.sockets[0]!.entry).not.toHaveProperty('login');
  });
});

describe('espera e par', () => {
  it('um só espera, com o prazo de 3 min no alarme', () => {
    const q = new Queue();
    const ana = q.enter('Ana');
    expect(ana.inbox).toEqual([{ t: 'waiting', since: q.now, endsAt: q.now + 180_000, serverNow: q.now }]);
    expect(q.alarm).toBe(q.now + 180_000);
    expect(QUEUE).toMatchObject({ confirmMs: 15_000, limitMs: 180_000, helloMs: 10_000, staleMs: 90_000, capacity: 200, roomsPerDay: 80 });
  });

  it('dois formam par, cada um com a localidade e a aparência do outro', () => {
    const q = new Queue();
    const place = { country: 'BR', region: 'Bahia', regionCode: 'BA' };
    const ana = q.enter('  Ana ', { place, look: { deck: 'celestial', race: 'real' } });
    const bia = q.enter('Bia');
    const a = { nickname: 'Ana', place, look: { deck: 'celestial', race: 'real' } };
    const b = { nickname: 'Bia' };
    const { match } = q.found(ana);
    const common = { t: 'found', match, deadlineAt: q.now + 15_000, serverNow: q.now };
    expect(last(ana)).toEqual({ ...common, me: a, opponent: b });
    expect(last(bia)).toEqual({ ...common, me: b, opponent: a });
    expect(match).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(q.alarm).toBe(q.now + 15_000);
  });

  it('aparência desconhecida vira a padrão, sem erro', () => {
    const q = new Queue();
    q.enter('Ana', { look: { deck: 'nada', race: 'nada' } });
    const bia = q.enter('Bia');
    expect(q.found(bia).opponent.look?.deck).not.toBe('nada');
  });

  it('com três, pareiam os dois mais antigos', () => {
    const { q, ana, bia } = paired();
    const caio = q.enter('Caio');
    expect(q.found(ana).match).toBe(q.found(bia).match);
    expect(caio.inbox.map((m) => m.t)).toEqual(['waiting']);
  });

  it('os dois confirmam: pede a sala com o mais antigo primeiro', () => {
    const { q, ana, bia } = paired();
    q.confirm(bia);
    expect(q.room).toBeNull();
    q.confirm(ana);
    expect(q.room).toEqual({ match: q.found(ana).match, socketIds: [ana.id, bia.id], seats: [{ nickname: 'Ana' }, { nickname: 'Bia' }] });
  });

  it('confirm repetido ou de par velho não faz nada', () => {
    const { q, ana, bia } = paired();
    q.confirm(ana);
    const before = [ana.inbox.length, bia.inbox.length, q.alarm];
    q.confirm(ana);
    q.send(bia, { t: 'confirm', match: 'par-velho' });
    expect([ana.inbox.length, bia.inbox.length, q.alarm]).toEqual(before);
    expect(q.room).toBeNull();
    expect([ana.closed, bia.closed]).toEqual([null, null]);
  });
});

describe('par que não vinga', () => {
  it('um não responde em 15 s: sai, e o outro volta ao lugar dele e pareia antes de quem chegou depois', () => {
    const { q, ana, bia, since } = paired();
    const caio = q.enter('Caio');
    const duda = q.open(); // chega depois do Caio e só entra no fim
    q.confirm(ana);
    q.advance(9_000);
    q.send(duda, enterMessage('Duda', { browser: 'navegador-da-duda-1' }));
    // O Caio e a Duda formaram par entre si; a Ana fica com quem vier.
    expect(q.found(caio).opponent.nickname).toBe('Duda');
    q.advance(6_000);
    expect(last(bia)).toEqual({ t: 'ended', reason: 'NO_ANSWER' });
    expect(bia.closed).toMatchObject({ code: 1000 });
    expect(last(ana)).toEqual({ t: 'waiting', since, endsAt: since + 180_000, serverNow: q.now, retry: true });
    expect(q.count('no_answer')).toBe(1);
  });

  it('quem volta ao lugar pareia com quem já esperava, e à frente dele', () => {
    const { q, ana } = paired();
    const caio = q.enter('Caio');
    q.confirm(ana);
    q.advance(15_000);
    expect(q.found(ana).opponent.nickname).toBe('Caio');
    q.confirm(caio);
    q.confirm(ana);
    expect(q.room!.socketIds).toEqual([ana.id, caio.id]);
  });

  it('nenhum responde: os dois saem', () => {
    const { q, ana, bia } = paired();
    q.advance(15_000);
    for (const person of [ana, bia]) expect(last(person)).toEqual({ t: 'ended', reason: 'NO_ANSWER' });
    expect(q.count('no_answer')).toBe(2);
    expect(q.alarm).toBeNull();
  });

  it('um cai depois do found: o outro volta na hora, mesmo sem ter confirmado', () => {
    const { q, ana, bia, since } = paired();
    q.leave(bia);
    expect(last(ana)).toMatchObject({ t: 'waiting', since, retry: true });
    expect(q.count('no_answer')).toBe(1);
  });

  it('volta de par falho já depois dos 3 min: TIMEOUT, e não outra espera', () => {
    const q = new Queue();
    const ana = q.enter('Ana');
    q.advance(170_000);
    q.enter('Bia');
    q.confirm(ana);
    q.advance(15_000);
    expect(last(ana)).toEqual({ t: 'ended', reason: 'TIMEOUT' });
    expect(ana.inbox.filter((m) => m.t === 'waiting')).toHaveLength(1);
  });
});

describe('quem sai da espera', () => {
  it('3 min: TIMEOUT', () => {
    const q = new Queue();
    const ana = q.enter('Ana');
    q.advance(179_999);
    expect(ana.closed).toBeNull();
    q.advance(1);
    expect(last(ana)).toEqual({ t: 'ended', reason: 'TIMEOUT' });
    expect(ana.closed).toMatchObject({ code: 1000 });
    expect(q.metrics).toEqual(['search', 'timeout']);
  });

  it('outra aba do mesmo navegador toma o lugar; as duas nunca formam par', () => {
    const q = new Queue();
    const old = q.enter('Ana', { browser: 'navegador-da-ana-01' });
    const fresh = q.enter('Ana', { browser: 'navegador-da-ana-01', fresh: false });
    expect(old.closed).toMatchObject({ code: 4009 });
    expect(fresh.inbox.map((m) => m.t)).toEqual(['waiting']);
    expect(q.metrics).toEqual(['search']);
  });

  it('outra aba de quem já estava pareado: o oponente volta à fila', () => {
    const q = new Queue();
    const old = q.enter('Ana', { browser: 'navegador-da-ana-01' });
    const bia = q.enter('Bia');
    const fresh = q.enter('Ana', { browser: 'navegador-da-ana-01', fresh: false });
    expect(old.closed).toMatchObject({ code: 4009 });
    expect(bia.inbox.map((m) => m.t)).toEqual(['waiting', 'found', 'waiting', 'found']);
    expect(q.found(bia).match).toBe(q.found(fresh).match);
    expect(q.count('no_answer')).toBe(0);
  });

  it('sinal de mais de 90 s: sai na hora de formar o par, e quem chegou espera', () => {
    const q = new Queue();
    const ana = q.enter('Ana');
    q.advance(90_001, [ana]);
    expect(ana.closed).toBeNull();
    const bia = q.enter('Bia');
    expect(ana.closed).toMatchObject({ code: 4008 });
    expect(bia.inbox.map((m) => m.t)).toEqual(['waiting']);
  });

  it('90 s justos ainda valem, e quem já está pareado não sai por sinal velho', () => {
    const q = new Queue();
    const ana = q.enter('Ana');
    q.advance(90_000, [ana]);
    const bia = q.enter('Bia');
    expect(q.found(bia).opponent.nickname).toBe('Ana');
    q.advance(5_000, [ana]);
    q.enter('Caio');
    expect(ana.closed).toBeNull();
  });

  it('sem enter em 10 s: 4008', () => {
    const q = new Queue();
    const ana = q.enter('Ana');
    const mute = q.open();
    q.send(ana, { t: 'confirm', match: 'nada' }); // qualquer entrada refaz o alarme
    expect(q.alarm).toBe(q.now + 10_000);
    q.advance(10_000);
    expect(mute.closed).toMatchObject({ code: 4008 });
    expect(ana.closed).toBeNull();
  });
});

describe('recusas na entrada', () => {
  it('201ª pessoa: FULL; a outra aba de quem já está dentro entra', () => {
    const q = new Queue();
    const all = Array.from({ length: 200 }, (_, i) => q.enter(`P${i}`));
    expect(all.every((p) => p.closed === null)).toBe(true);
    const extra = q.enter('Extra');
    expect(last(extra)).toEqual({ t: 'ended', reason: 'FULL' });
    expect(q.count('full')).toBe(1);
    const tab = q.enter('P0', { browser: `navegador-da-pessoa-${all[0]!.id}` });
    expect(all[0]!.closed).toMatchObject({ code: 4009 });
    expect(tab.closed).toBeNull();
  });

  it('80 salas no dia: DAY_LIMIT', () => {
    const q = new Queue();
    q.roomsToday = 79;
    expect(q.enter('Ana').closed).toBeNull();
    q.roomsToday = 80;
    expect(last(q.enter('Bia'))).toEqual({ t: 'ended', reason: 'DAY_LIMIT' });
    expect(q.count('day_limit')).toBe(1);
  });

  it.each(['   ', 'm3rda', 'x'.repeat(21)])('apelido %j: BAD_NICKNAME', (nickname) => {
    const q = new Queue();
    const person = q.enter(nickname);
    expect(person.inbox).toEqual([{ t: 'ended', reason: 'BAD_NICKNAME' }]);
    expect(person.closed).toMatchObject({ code: 1000 });
    expect(q.metrics).toEqual([]);
  });

  it('conta bloqueada: ACCOUNT_BLOCKED, sem contar como busca, e antes de olhar o apelido', () => {
    const q = new Queue();
    for (const nickname of ['Maria', 'm3rda']) {
      const person = q.enter(nickname, { account: MARIA, blocked: true });
      expect(person.inbox).toEqual([{ t: 'ended', reason: 'ACCOUNT_BLOCKED' }]);
      expect(person.closed).toMatchObject({ code: 1000 });
    }
    expect(q.enter('Maria', { protocol: PROTOCOL_VERSION + 1, account: MARIA, blocked: true }).closed).toMatchObject({ code: 4001 });
    expect(q.metrics).toEqual([]);
  });

  it.each<[string, object | string | ArrayBuffer, number]>([
    ['binária', new ArrayBuffer(4), 1003],
    ['grande demais', 'x'.repeat(LIMITS.frameBytes + 1), 1009],
    ['grande demais em bytes', 'ã'.repeat(LIMITS.frameBytes - 10), 1009],
    ['malformada', '{', 1008],
    ['confirm antes do enter', { t: 'confirm', match: 'abc' }, 1008],
    ['protocolo diferente', enterMessage('Ana', { protocol: PROTOCOL_VERSION + 1 }), 4001],
  ])('mensagem %s', (_name, message, code) => {
    const q = new Queue();
    const person = q.open();
    q.send(person, message);
    expect(person.closed).toMatchObject({ code });
    expect(person.inbox).toEqual([]);
  });

  it('enter repetido fecha com 1008 e solta o oponente', () => {
    const { q, ana, bia } = paired();
    q.send(ana, enterMessage('Ana'));
    expect(ana.closed).toMatchObject({ code: 1008 });
    expect(last(bia)).toMatchObject({ t: 'waiting', retry: true });
  });
});

describe('a sala', () => {
  function confirmed(): ReturnType<typeof paired> {
    const all = paired();
    all.q.confirm(all.ana);
    all.q.confirm(all.bia);
    return all;
  }

  it('criada: cada um recebe o token do seu assento e o fechamento 1000', () => {
    const { q, ana, bia } = confirmed();
    q.answer(ROOM);
    expect(last(ana)).toEqual({ t: 'seat', code: 'K7M2QX', token: 'token-1', playerId: 'p1' });
    expect(last(bia)).toEqual({ t: 'seat', code: 'K7M2QX', token: 'token-2', playerId: 'p2' });
    expect([ana.closed?.code, bia.closed?.code]).toEqual([1000, 1000]);
    expect(q.count('room')).toBe(1);
    expect(q.count('no_answer')).toBe(0);
    expect(q.alarm).toBeNull();
  });

  it('falhou: os dois voltam aos seus lugares e formam outro par', () => {
    const { q, ana, bia, since } = confirmed();
    const first = q.found(ana).match;
    q.answer(null);
    expect(ana.inbox.slice(-2)).toMatchObject([{ t: 'waiting', since, retry: true }, { t: 'found' }]);
    expect(q.found(ana).match).not.toBe(first);
    expect(q.found(bia).match).toBe(q.found(ana).match);
    expect(q.room).toBeNull();
    expect(q.count('room_failed')).toBe(1);
  });

  it('o primeiro some enquanto a sala é criada: o segundo recebe o assento dele', () => {
    const { q, ana, bia } = confirmed();
    q.sockets = q.sockets.filter((s) => s.socketId !== ana.id);
    q.answer(ROOM);
    expect(last(bia)).toMatchObject({ t: 'seat', token: 'token-2', playerId: 'p2' });
    expect(ana.inbox.some((m) => m.t === 'seat')).toBe(false);
  });

  it('falhou com um só presente: ele volta a esperar', () => {
    const { q, ana, bia } = confirmed();
    q.sockets = q.sockets.filter((s) => s.socketId !== ana.id);
    q.answer(null);
    expect(last(bia)).toMatchObject({ t: 'waiting', retry: true });
    expect(bia.closed).toBeNull();
  });

  it('o objeto caiu no meio da criação: no prazo, os dois voltam, sem levar NO_ANSWER', () => {
    const { q, ana, bia } = confirmed();
    q.room = null; // a resposta nunca veio
    q.advance(15_000);
    for (const person of [ana, bia]) {
      expect(person.closed).toBeNull();
      expect(last(person)).toMatchObject({ t: 'found' });
    }
    expect(q.count('room_failed')).toBe(1);
  });
});

describe('contadores', () => {
  it('a busca só conta com fresh, e o par conta uma vez com a espera de cada um', () => {
    const q = new Queue();
    q.enter('Ana', { fresh: false });
    q.advance(45_000);
    q.enter('Bia');
    expect([...q.metrics].sort()).toEqual(['pair', 'paired_lt10', 'paired_lt60', 'search']);
  });

  it('quem desiste esperando conta pela espera', () => {
    const q = new Queue();
    const ana = q.enter('Ana');
    q.advance(20_000);
    q.leave(ana);
    expect(q.metrics).toEqual(['search', 'left_lt30']);
  });

  it('faixas e chaves em UTC', () => {
    expect([0, 9_999, 10_000, 30_000, 60_000, 120_000, 500_000].map(waitBucket)).toEqual([
      'lt10', 'lt10', 'lt30', 'lt60', 'lt120', 'lt180', 'lt180',
    ]);
    const at = Date.UTC(2026, 11, 22, 23, 59);
    expect(hourKey(at)).toBe('2026-12-22T23');
    expect(dayKey(at)).toBe('2026-12-22');
  });
});

describe('contadores que vêm da sala', () => {
  const code = 'K7M2QX';
  const ended = (gameNo: number, origin?: 'QUEUE') =>
    ({ evt: 'game.ended', code, gameNo, result: null, cause: 'ABANDONED', rounds: 1, durationMs: 1, steps: 1, ...(origin ? { origin } : {}) }) as const;

  it('a primeira partida conta a largada e a causa do fim; as seguintes, só a revanche', () => {
    expect(metricsOf({ evt: 'game.started', code, gameNo: 1, origin: 'QUEUE' })).toEqual(['started']);
    expect(metricsOf(ended(1, 'QUEUE'))).toEqual(['ended_ABANDONED']);
    expect(metricsOf({ evt: 'game.started', code, gameNo: 2, origin: 'QUEUE' })).toEqual(['rematch']);
    expect(metricsOf(ended(2, 'QUEUE'))).toEqual([]);
  });

  it('a sala por link conta à parte: criada, com o amigo, largada, fim e revanche', () => {
    expect(metricsOf({ evt: 'room.created', code, playerId: 'p1' })).toEqual(['invite_created']);
    expect(metricsOf({ evt: 'room.joined', code, playerId: 'p2' })).toEqual(['invite_joined']);
    expect(metricsOf({ evt: 'game.started', code, gameNo: 1 })).toEqual(['invite_started']);
    expect(metricsOf(ended(1))).toEqual(['invite_ended_ABANDONED']);
    expect(metricsOf({ evt: 'game.started', code, gameNo: 2 })).toEqual(['invite_rematch']);
    expect(metricsOf(ended(2))).toEqual([]);
  });

  it('a sala da busca não conta ao nascer (a fila já a contou), e as outras linhas não contam', () => {
    expect(metricsOf({ evt: 'room.created', code, playerId: 'p1', origin: 'QUEUE' })).toEqual([]);
    expect(metricsOf({ evt: 'room.joined', code, playerId: 'p2', origin: 'QUEUE' })).toEqual([]);
    expect(metricsOf({ evt: 'room.expired', code, status: 'LOBBY', reason: 'IDLE' })).toEqual([]);
  });
});
