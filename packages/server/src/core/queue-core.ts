import { CLOSE, LIMITS, normalizeLook, normalizeNickname, PROTOCOL_VERSION } from '@coringa/protocol';
import type { Look, Place, QueueEndReason, QueuePlayer, QueueServerMessage } from '@coringa/protocol';
import { parseQueueMessage } from '@coringa/protocol/schemas';
import { isNicknameAllowed } from './nickname-filter.ts';
import { waitBucket } from './queue-stats.ts';
import type { Metric } from './queue-stats.ts';
import { base64url } from './tokens.ts';
import type { CoreDeps, MatchedRoom, MatchedSeat, SeatId } from './types.ts';

/**
 * Núcleo da fila da busca casual (spec 2026-12-22-busca-casual §4.1). Funções puras: a casca traz os sockets abertos, cada um com a sua entrada
 * no anexo, e aplica os `QueueEffects`. Não há estado aqui nem no storage: a fila é a lista de sockets.
 */

export const QUEUE = {
  confirmMs: 15_000,
  limitMs: 180_000,
  helloMs: 10_000,
  /** O dobro da sala: o navegador atrasa o `ping` das abas em segundo plano. */
  staleMs: 90_000,
  capacity: 200,
  roomsPerDay: 80,
} as const;

export interface QueueEntry {
  nickname: string;
  look?: Look;
  place?: Place;
  /** Id aleatório do navegador: só impede a pessoa de jogar contra si. Nunca vai a log. */
  browser: string;
  /** O identificador da conta, com o login conferido. Vai à sala; nunca ao par nem a log. */
  account?: string;
  enteredAt: number;
  match: { id: string; opponentId: string; deadlineAt: number; confirmed: boolean } | null;
}

export interface QueueSocket {
  socketId: string;
  connectedAt: number;
  lastSeenAt: number;
  /** `null` até o `enter` valer. */
  entry: QueueEntry | null;
}

/** O par em que os dois confirmaram: a casca cria a sala. O mais antigo na fila é o primeiro. */
export interface RoomRequest {
  match: string;
  socketIds: [string, string];
  seats: [MatchedSeat, MatchedSeat];
}

export interface QueueEffects {
  send: { socketId: string; message: QueueServerMessage }[];
  close: { socketId: string; code: number; reason: string }[];
  /** Entradas a regravar no anexo; `null` tira a pessoa da fila. */
  entries: { socketId: string; entry: QueueEntry | null }[];
  room: RoomRequest | null;
  alarm: number | null;
  metrics: Metric[];
}

export interface QueueContext {
  now: number;
  /** Salas da busca criadas neste dia (UTC). */
  roomsToday: number;
  randomBytes: CoreDeps['randomBytes'];
}

type Waiting = QueueSocket & { entry: QueueEntry };

const byAge = (a: Waiting, b: Waiting): number =>
  a.entry.enteredAt - b.entry.enteredAt || (a.socketId < b.socketId ? -1 : 1);

/** Uma entrada em andamento: a lista de trabalho (cópia) e os efeitos que vão se acumulando. */
class Round {
  sockets: QueueSocket[];
  readonly effects: QueueEffects = { send: [], close: [], entries: [], room: null, alarm: null, metrics: [] };
  readonly #ctx: QueueContext;

  constructor(sockets: QueueSocket[], ctx: QueueContext) {
    this.sockets = sockets.map((socket) => ({ ...socket }));
    this.#ctx = ctx;
  }

  find(socketId: string): QueueSocket | undefined {
    return this.sockets.find((socket) => socket.socketId === socketId);
  }

  inQueue(): Waiting[] {
    return this.sockets.filter((socket): socket is Waiting => socket.entry !== null).sort(byAge);
  }

  /** O outro lado do par, se ele ainda está na fila e no mesmo par. */
  opponentOf(socket: Waiting): Waiting | undefined {
    const match = socket.entry.match;
    if (!match) return undefined;
    const other = this.find(match.opponentId);
    return other?.entry?.match?.id === match.id ? (other as Waiting) : undefined;
  }

  send(socketId: string, message: QueueServerMessage): void {
    this.effects.send.push({ socketId, message });
  }

  setEntry(socket: QueueSocket, entry: QueueEntry | null): void {
    socket.entry = entry;
    this.effects.entries = [...this.effects.entries.filter((other) => other.socketId !== socket.socketId), { socketId: socket.socketId, entry }];
  }

  /** Fecha o socket e o tira da fila. A entrada sai do anexo: o fechamento que o runtime entrega depois não conta de novo. */
  drop(socket: QueueSocket, code: number, reason: string): void {
    if (socket.entry) this.setEntry(socket, null);
    this.sockets = this.sockets.filter((other) => other !== socket);
    this.effects.close.push({ socketId: socket.socketId, code, reason });
  }

  end(socket: QueueSocket, reason: QueueEndReason): void {
    this.send(socket.socketId, { t: 'ended', reason });
    this.drop(socket, CLOSE.LEAVE, 'fim da busca');
  }

  /** Quem saiu por conta própria (ou foi tirado por abuso ou silêncio). */
  countDeparture(entry: QueueEntry | null): void {
    if (!entry) return;
    this.effects.metrics.push(entry.match ? 'no_answer' : `left_${waitBucket(this.#ctx.now - entry.enteredAt)}`);
  }

  timeout(socket: QueueSocket): void {
    this.effects.metrics.push('timeout');
    this.end(socket, 'TIMEOUT');
  }

  /** Diz que está esperando; `retry` é quem voltou de um par que não vingou, no lugar que já era dele. */
  sendWaiting(socket: Waiting, retry: boolean): void {
    const since = socket.entry.enteredAt;
    this.send(socket.socketId, {
      t: 'waiting',
      since,
      endsAt: since + QUEUE.limitMs,
      serverNow: this.#ctx.now,
      ...(retry ? { retry: true as const } : {}),
    });
  }

  release(socket: Waiting): void {
    if (socket.entry.enteredAt + QUEUE.limitMs <= this.#ctx.now) return this.timeout(socket);
    this.setEntry(socket, { ...socket.entry, match: null });
    this.sendWaiting(socket, true);
  }

  #pair(a: Waiting, b: Waiting): void {
    const { now, randomBytes } = this.#ctx;
    const id = base64url(randomBytes(16));
    const deadlineAt = now + QUEUE.confirmMs;
    const sides = [
      [a, b],
      [b, a],
    ] as const;
    for (const [me, opponent] of sides) {
      this.setEntry(me, { ...me.entry, match: { id, opponentId: opponent.socketId, deadlineAt, confirmed: false } });
      this.send(me.socketId, {
        t: 'found',
        match: id,
        me: playerOf(me.entry),
        opponent: playerOf(opponent.entry),
        deadlineAt,
        serverNow: now,
      });
      this.effects.metrics.push(`paired_${waitBucket(now - me.entry.enteredAt)}`);
    }
    this.effects.metrics.push('pair');
  }

  /** O fim de toda entrada: solta quem ficou sem o par, tira quem espera sem dar sinal, forma os pares possíveis e acha o próximo prazo. */
  settle(): QueueEffects {
    const { now } = this.#ctx;
    for (const socket of this.inQueue()) if (socket.entry.match && !this.opponentOf(socket)) this.release(socket);
    for (const socket of this.inQueue()) {
      if (socket.entry.match || socket.lastSeenAt >= now - QUEUE.staleMs) continue;
      this.countDeparture(socket.entry);
      this.drop(socket, CLOSE.HELLO, 'sem sinal');
    }
    // Duas abas do mesmo navegador nunca esperam juntas (a nova derruba a velha no `enter`): vizinhos na ordem sempre podem jogar.
    const waiting = this.inQueue().filter((socket) => !socket.entry.match);
    for (let i = 0; i + 1 < waiting.length; i += 2) this.#pair(waiting[i]!, waiting[i + 1]!);

    const deadlines = this.sockets.map(({ connectedAt, entry }) =>
      entry ? (entry.match?.deadlineAt ?? entry.enteredAt + QUEUE.limitMs) : connectedAt + QUEUE.helloMs,
    );
    this.effects.alarm = deadlines.length > 0 ? Math.min(...deadlines) : null;
    return this.effects;
  }
}

function playerOf({ nickname, place, look }: QueueEntry): QueuePlayer {
  return { nickname, ...(place ? { place } : {}), ...(look ? { look } : {}) };
}

function seatOf({ nickname, look, account }: QueueEntry): MatchedSeat {
  return { nickname, ...(look ? { look } : {}), ...(account === undefined ? {} : { account }) };
}

/** O login que veio no `enter`, para a casca o conferir antes de chamar `onQueueMessage`; `null` em qualquer outra mensagem. */
export function loginOf(raw: string | ArrayBuffer): string | null {
  if (typeof raw !== 'string' || raw.length > LIMITS.frameBytes) return null;
  const message = parseQueueMessage(raw);
  return message?.t === 'enter' ? (message.login ?? null) : null;
}

/**
 * `sockets` inclui quem enviou. Só o `enter` usa `place`, a localidade que a casca guardou na abertura, `account`, do login conferido, e
 * `blocked`, se essa conta está bloqueada.
 */
export function onQueueMessage(
  sockets: QueueSocket[],
  socketId: string,
  raw: string | ArrayBuffer,
  place: Place | undefined,
  ctx: QueueContext,
  account?: string,
  blocked = false,
): QueueEffects {
  const round = new Round(sockets, ctx);
  const me = round.find(socketId);
  if (!me) return round.settle();
  const refuse = (code: number, reason: string): QueueEffects => {
    round.countDeparture(me.entry);
    round.drop(me, code, reason);
    return round.settle();
  };

  if (typeof raw !== 'string') return refuse(CLOSE.BINARY, 'só texto');
  if (raw.length > LIMITS.frameBytes || new TextEncoder().encode(raw).length > LIMITS.frameBytes) {
    return refuse(CLOSE.TOO_BIG, 'mensagem grande demais');
  }
  const message = parseQueueMessage(raw);
  if (!message) return refuse(CLOSE.ABUSE, 'mensagem inválida');

  if (message.t === 'confirm') {
    if (!me.entry) return refuse(CLOSE.ABUSE, 'esperava enter');
    confirm(round, me as Waiting, message.match);
    return round.settle();
  }

  if (me.entry) return refuse(CLOSE.ABUSE, 'enter repetido');
  if (message.protocol !== PROTOCOL_VERSION) return refuse(CLOSE.PROTOCOL, 'protocolo incompatível');
  if (blocked) {
    round.end(me, 'ACCOUNT_BLOCKED');
    return round.settle();
  }
  const nickname = normalizeNickname(message.nickname);
  if (nickname === null || !isNicknameAllowed(nickname)) {
    round.end(me, 'BAD_NICKNAME');
    return round.settle();
  }
  if (message.fresh) round.effects.metrics.push('search');
  const inside = round.inQueue();
  if (ctx.roomsToday >= QUEUE.roomsPerDay) {
    round.effects.metrics.push('day_limit');
    round.end(me, 'DAY_LIMIT');
    return round.settle();
  }
  // A outra aba do mesmo navegador vai sair: ela não conta para o teto.
  if (inside.filter((socket) => socket.entry.browser !== message.browser).length >= QUEUE.capacity) {
    round.effects.metrics.push('full');
    round.end(me, 'FULL');
    return round.settle();
  }
  for (const socket of inside) {
    if (socket.entry.browser === message.browser) round.drop(socket, CLOSE.OTHER_TAB, 'aberta em outra aba');
  }
  round.setEntry(me, {
    nickname,
    ...(message.look ? { look: normalizeLook(message.look) } : {}),
    ...(place ? { place } : {}),
    browser: message.browser,
    ...(account === undefined ? {} : { account }),
    enteredAt: ctx.now,
    match: null,
  });
  round.sendWaiting(me as Waiting, false);
  return round.settle();
}

function confirm(round: Round, me: Waiting, matchId: string): void {
  const match = me.entry.match;
  if (match?.id !== matchId || match.confirmed) return;
  round.setEntry(me, { ...me.entry, match: { ...match, confirmed: true } });
  const other = round.opponentOf(me);
  if (!other?.entry.match?.confirmed) return;
  const [first, second] = [me, other].sort(byAge) as [Waiting, Waiting];
  round.effects.room = {
    match: matchId,
    socketIds: [first.socketId, second.socketId],
    seats: [seatOf(first.entry), seatOf(second.entry)],
  };
}

/** `sockets` já vem sem o que fechou. Quem o próprio servidor fechou chega sem `entry` e não conta. */
export function onQueueClose(sockets: QueueSocket[], closed: QueueSocket, ctx: QueueContext): QueueEffects {
  const round = new Round(sockets, ctx);
  round.countDeparture(closed.entry);
  return round.settle();
}

/** Trata os prazos vencidos. A casca o chama também na abertura de um socket, para o prazo do `enter` entrar no alarme. */
export function onQueueAlarm(sockets: QueueSocket[], ctx: QueueContext): QueueEffects {
  const round = new Round(sockets, ctx);
  for (const socket of [...round.sockets]) {
    if (!socket.entry && socket.connectedAt + QUEUE.helloMs <= ctx.now) round.drop(socket, CLOSE.HELLO, 'sem enter');
  }
  const failed = new Set<string>();
  for (const socket of round.inQueue()) {
    const { match, enteredAt } = socket.entry;
    if (!match) {
      if (enteredAt + QUEUE.limitMs <= ctx.now) round.timeout(socket);
    } else if (match.deadlineAt <= ctx.now) {
      if (!match.confirmed) {
        round.countDeparture(socket.entry);
        round.end(socket, 'NO_ANSWER');
      } else if (round.opponentOf(socket)?.entry.match?.confirmed) {
        // Os dois confirmaram e a sala não veio: o objeto caiu no meio da criação. Ninguém tem culpa: os dois voltam.
        failed.add(match.id);
      }
    }
  }
  for (const id of failed) giveBack(round, id);
  return round.settle();
}

/** A sala do par falhou: devolve à fila quem ainda está. */
function giveBack(round: Round, matchId: string): void {
  round.effects.metrics.push('room_failed');
  for (const socket of round.inQueue()) if (socket.entry.match?.id === matchId) round.release(socket);
}

/**
 * Depois de tentar criar a sala: entrega os assentos ou, com `room: null`, devolve à fila quem ainda está. O assento sai da posição em
 * `request.socketIds`: um dos dois pode ter fechado enquanto a sala era criada (o outro cai no prazo de chegada dela).
 */
export function onRoomResult(sockets: QueueSocket[], request: RoomRequest, room: MatchedRoom | null, ctx: QueueContext): QueueEffects {
  const round = new Round(sockets, ctx);
  if (!room) {
    giveBack(round, request.match);
    return round.settle();
  }
  round.effects.metrics.push('room');
  const seats: SeatId[] = ['p1', 'p2'];
  request.socketIds.forEach((socketId, i) => {
    const socket = round.find(socketId);
    const playerId = seats[i]!;
    if (!socket) return;
    round.send(socketId, { t: 'seat', code: room.code, token: room.tokens[playerId], playerId });
    round.drop(socket, CLOSE.LEAVE, 'sala pronta');
  });
  return round.settle();
}
