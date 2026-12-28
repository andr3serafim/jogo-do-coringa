import { DurableObject } from 'cloudflare:workers';
import { generateCode } from '@coringa/protocol';
import type { Place } from '@coringa/protocol';
import { decodePlace, PLACE_HEADER } from '../core/place.ts';
import { loginOf, onQueueAlarm, onQueueClose, onQueueMessage, onRoomResult } from '../core/queue-core.ts';
import type { QueueContext, QueueEffects, QueueEntry, QueueSocket, RoomRequest } from '../core/queue-core.ts';
import { dayKey, hourKey } from '../core/queue-stats.ts';
import type { Metric } from '../core/queue-stats.ts';
import { ROOM_LIMITS } from '../core/timers.ts';
import type { MatchedRoom } from '../core/types.ts';
import { isAccountBlocked } from './blocked.ts';
import { accountFrom } from './login-keys.ts';

/** O nome do único objeto da fila. */
export const QUEUE_NAME = 'casual';

const DAY_MS = 86_400_000;
const STATS_DAYS = 90;

/** A pessoa na fila mora no anexo do socket: sobrevive à hibernação e some com a conexão. Nada dela vai ao storage nem ao log. */
interface Attachment {
  socketId: string;
  connectedAt: number;
  lastMessageAt: number;
  place?: Place;
  entry: QueueEntry | null;
}

export interface StatsRow extends Record<string, SqlStorageValue> {
  hour: string;
  metric: string;
  n: number;
}

const randomBytes = (n: number): Uint8Array => crypto.getRandomValues(new Uint8Array(n));

const attachmentOf = (ws: WebSocket): Attachment | null => ws.deserializeAttachment() as Attachment | null;

const isOpen = (ws: WebSocket): boolean => ws.readyState === WebSocket.READY_STATE_OPEN;

function logError(error: unknown): void {
  const failure = error instanceof Error ? error : new Error(String(error));
  console.log(JSON.stringify({ evt: 'error', code: '', message: failure.message, stack: failure.stack }));
}

/**
 * Casca do objeto da fila da busca casual (spec 2026-12-22-busca-casual §4.1), no molde da `Room`: as decisões estão no `queue-core`; aqui ficam
 * os sockets hibernáveis, o alarme único, a criação da sala e os contadores (o único dado no storage).
 */
export class Queue extends DurableObject<Env> {
  /** Alarme que a plataforma tem agora; `undefined` até a primeira leitura. */
  #alarm: number | null | undefined;
  /** Fim da última entrada: cada uma espera a anterior, inclusive a que cria a sala. */
  #last: Promise<unknown> = Promise.resolve();
  /** O dia (UTC) da última limpeza dos contadores nesta vida da instância. */
  #cleaned = '';

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS stats (hour TEXT, metric TEXT, n INTEGER, PRIMARY KEY (hour, metric))');
  }

  /** Entradas em série: sem isto, uma mensagem chegaria no meio da criação da sala e decidiria sobre um par que já saiu. */
  #enter(run: (now: number) => Promise<void>): Promise<void> {
    const entry = this.#last.then(async () => {
      try {
        await run(Date.now());
      } catch (error) {
        logError(error);
        this.#alarm = undefined;
        throw error;
      }
    });
    this.#last = entry.catch(() => undefined);
    return entry;
  }

  #socketOf(ws: WebSocket, { socketId, connectedAt, lastMessageAt, entry }: Attachment): QueueSocket {
    const pinged = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0;
    return { socketId, connectedAt, lastSeenAt: Math.max(lastMessageAt, pinged), entry };
  }

  /** Os sockets abertos, menos `except` (o que acabou de fechar pode ainda aparecer na lista do runtime). */
  #sockets(except?: WebSocket): QueueSocket[] {
    const sockets: QueueSocket[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = attachmentOf(ws);
      if (ws !== except && attachment && isOpen(ws)) sockets.push(this.#socketOf(ws, attachment));
    }
    return sockets;
  }

  #context(now: number): QueueContext {
    const roomsToday = (): number => {
      const day = dayKey(now);
      const query = "SELECT COALESCE(SUM(n), 0) AS n FROM stats WHERE hour BETWEEN ? AND ? AND metric = 'room'";
      return this.ctx.storage.sql.exec<{ n: number }>(query, `${day}T00`, `${day}T23`).one().n;
    };
    // Lido só por quem usa (o `enter`): a soma varre as horas do dia.
    return {
      now,
      randomBytes,
      get roomsToday() {
        return roomsToday();
      },
    };
  }

  /** Aplica os efeitos em ordem: anexos, envios, fechamentos, alarme, contadores e, por último, a sala do par confirmado. */
  async #apply(effects: QueueEffects): Promise<void> {
    const byId = new Map(this.ctx.getWebSockets().map((ws) => [attachmentOf(ws)?.socketId, ws]));
    for (const { socketId, entry } of effects.entries) {
      const ws = byId.get(socketId);
      const attachment = ws && attachmentOf(ws);
      if (ws && attachment) ws.serializeAttachment({ ...attachment, entry } satisfies Attachment);
    }
    // Socket que acabou de fechar não é erro: a entrada do fechamento dele vem a seguir.
    const tolerant = (socketId: string, op: (ws: WebSocket) => void): void => {
      const ws = byId.get(socketId);
      if (!ws) return;
      try {
        op(ws);
      } catch (error) {
        if (isOpen(ws)) throw error;
      }
    };
    for (const { socketId, message } of effects.send) tolerant(socketId, (ws) => ws.send(JSON.stringify(message)));
    for (const { socketId, code, reason } of effects.close) tolerant(socketId, (ws) => ws.close(code, reason));

    if (this.#alarm === undefined) this.#alarm = await this.ctx.storage.getAlarm();
    if (effects.alarm !== this.#alarm) {
      if (effects.alarm === null) await this.ctx.storage.deleteAlarm();
      else await this.ctx.storage.setAlarm(effects.alarm);
      this.#alarm = effects.alarm;
    }
    this.#count(effects.metrics);

    if (effects.room) {
      const room = await this.#createRoom(effects.room);
      // A lista é relida: alguém pode ter fechado enquanto a sala era criada.
      const now = Date.now();
      await this.#apply(onRoomResult(this.#sockets(), effects.room, room, this.#context(now)));
    }
  }

  /** A sala do par, ou `null` se não deu: o núcleo devolve os dois à fila. */
  async #createRoom({ seats }: RoomRequest): Promise<MatchedRoom | null> {
    try {
      for (let attempt = 0; attempt < ROOM_LIMITS.createAttempts; attempt += 1) {
        const code = generateCode(randomBytes);
        const result = await this.env.ROOMS.getByName(code).createMatched(code, seats);
        if (result.ok) return result.value;
        if (result.error !== 'EXISTS') return null;
      }
    } catch (error) {
      logError(error);
    }
    return null;
  }

  #count(metrics: Metric[]): void {
    if (metrics.length === 0) return;
    const { sql } = this.ctx.storage;
    const now = Date.now();
    const today = dayKey(now);
    if (this.#cleaned !== today) {
      sql.exec('DELETE FROM stats WHERE hour < ?', hourKey(now - STATS_DAYS * DAY_MS));
      this.#cleaned = today;
    }
    for (const metric of metrics) {
      sql.exec('INSERT INTO stats (hour, metric, n) VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', hourKey(now), metric);
    }
  }

  /** O que a sala da busca conta: largada, fim e revanche. */
  async report(metrics: Metric[]): Promise<void> {
    this.#count(metrics);
  }

  /** Os contadores das horas de hoje e dos `days - 1` dias anteriores, em UTC. */
  async stats(days: number): Promise<StatsRow[]> {
    const from = dayKey(Date.now() - (days - 1) * DAY_MS);
    return this.ctx.storage.sql.exec<StatsRow>('SELECT hour, metric, n FROM stats WHERE hour >= ? ORDER BY hour, metric', from).toArray();
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('esperava um WebSocket', { status: 426 });
    }
    const place = decodePlace(request.headers.get(PLACE_HEADER));
    const { 0: client, 1: server } = new WebSocketPair();
    await this.#enter(async (now) => {
      this.ctx.acceptWebSocket(server);
      const attachment: Attachment = {
        socketId: crypto.randomUUID(),
        connectedAt: now,
        lastMessageAt: now,
        ...(place ? { place } : {}),
        entry: null,
      };
      server.serializeAttachment(attachment);
      // O prazo do `enter` deste socket entra no alarme.
      const sockets = [...this.#sockets(server), this.#socketOf(server, attachment)];
      await this.#apply(onQueueAlarm(sockets, this.#context(now)));
    });
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    // Antes da vez dela: a fila é uma só, e nem uma chave nova nem o banco podem parar a busca de todo mundo.
    const login = loginOf(message);
    const account = login === null ? undefined : await accountFrom(login, this.env, Date.now());
    const blocked = await isAccountBlocked(account, this.env);
    await this.#enter(async (now) => {
      const attachment = attachmentOf(ws);
      // Mensagem que estava no ar de um socket que a fila já fechou.
      if (!attachment || !isOpen(ws)) return;
      ws.serializeAttachment({ ...attachment, lastMessageAt: now } satisfies Attachment);
      await this.#apply(onQueueMessage(this.#sockets(), attachment.socketId, message, attachment.place, this.#context(now), account, blocked));
    });
  }

  override async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    try {
      await this.#closed(ws);
    } finally {
      // Completa o aperto de mãos do fechamento, como na `Room`.
      try {
        ws.close(code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code) ? code : 1000, reason);
      } catch {
        /* já estava fechado */
      }
    }
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.#closed(ws);
  }

  async #closed(ws: WebSocket): Promise<void> {
    await this.#enter(async (now) => {
      const attachment = attachmentOf(ws);
      if (!attachment) return;
      // O fechamento e o erro podem vir os dois: a entrada sai do anexo para não contar duas vezes.
      ws.serializeAttachment({ ...attachment, entry: null } satisfies Attachment);
      await this.#apply(onQueueClose(this.#sockets(ws), this.#socketOf(ws, attachment), this.#context(now)));
    });
  }

  override async alarm(): Promise<void> {
    await this.#enter(async (now) => {
      this.#alarm = null; // o que disparou já foi consumido pela plataforma
      await this.#apply(onQueueAlarm(this.#sockets(), this.#context(now)));
    });
  }
}
