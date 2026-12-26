// A conexão com a fila da busca (spec 2026-12-22-busca-casual §4.1): entra, mantém o socket vivo, reconecta e publica um retrato, que a tela
// só desenha. Puro: socket, relógio, timers e sorteio entram por `QueueSessionDeps`. Não é o `RoomClient`: aqui não há token, `ack` nem `seq`,
// e cair com o par formado perde o par (quem volta entra no fim da fila).
import type { PlayerId } from '@coringa/engine';
import {
  CLOSE,
  FINAL_CLOSE_CODES,
  PING_INTERVAL_MS,
  PONG_TIMEOUT_MS,
  PROTOCOL_VERSION,
  RECONNECT_DELAYS_MS,
  RECONNECT_JITTER,
  SLOW_RETRY_MS,
  type Look,
  type QueueClientMessage,
  type QueueEndReason,
  type QueuePlayer,
  type QueueServerMessage,
} from '@coringa/protocol';

export type QueueStop = 'OTHER_TAB' | 'PROTOCOL' | 'LIMITED' | 'REFUSED';

/** Os instantes (`since`, `endsAt`, `deadlineAt`) já estão no relógio local. */
export type QueueSnapshot =
  /** Antes do primeiro `waiting`. */
  | { kind: 'connecting' }
  | { kind: 'reconnecting' }
  | { kind: 'waiting'; since: number; endsAt: number; retry: boolean }
  | { kind: 'found'; match: string; me: QueuePlayer; opponent: QueuePlayer; deadlineAt: number; confirmed: boolean }
  | { kind: 'seat'; code: string; token: string; playerId: PlayerId; nickname: string }
  | { kind: 'ended'; reason: QueueEndReason }
  | { kind: 'stopped'; reason: QueueStop };

/** O que a sessão usa de um WebSocket. `send` só é chamado depois do `onopen`. */
export interface QueueSocket {
  send(data: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((data: unknown) => void) | null;
  onclose: ((code: number) => void) | null;
}

export interface QueueSessionDeps {
  open(): QueueSocket;
  now(): number;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
  random(): number;
  /** A pessoa tocou em Buscar desde o último `enter`? Lido na hora de mandar: uma conexão descartada antes de abrir não o gasta. */
  takeFresh(): boolean;
  /** O login de quem está na conta, ou `null`. Nunca rejeita. O `enter` espera por ele; sem esta porta, sai assim que o socket abre. */
  login?(): Promise<string | null>;
}

export interface QueueEntrant {
  nickname: string;
  look?: Look;
  browser: string;
}

const STOP_BY_CODE: Partial<Record<number, QueueStop>> = {
  [CLOSE.OTHER_TAB]: 'OTHER_TAB',
  [CLOSE.PROTOCOL]: 'PROTOCOL',
  [CLOSE.LIMITED]: 'LIMITED',
};

function parse(data: unknown): QueueServerMessage | null {
  if (typeof data !== 'string') return null;
  try {
    const value = JSON.parse(data) as unknown;
    return typeof value === 'object' && value !== null && 't' in value ? (value as QueueServerMessage) : null;
  } catch {
    return null;
  }
}

export class QueueSession {
  readonly #deps: QueueSessionDeps;
  readonly #player: QueueEntrant;
  readonly #listeners = new Set<() => void>();
  #snapshot: QueueSnapshot = { kind: 'connecting' };
  #socket: QueueSocket | null = null;
  #open = false;
  #disposed = false;
  #attempt = 0;
  #pingTimer: unknown = null;
  /** O último `ping` periódico ainda não teve resposta. */
  #unanswered = false;
  #pongTimer: unknown = null;
  #retryTimer: unknown = null;
  /** A espera agendada é a longa, do 1008: a volta à aba não a encurta. */
  #retrySlow = false;

  /** Já nasce conectando. */
  constructor(deps: QueueSessionDeps, player: QueueEntrant) {
    this.#deps = deps;
    this.#player = player;
    this.#connect();
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  snapshot(): QueueSnapshot {
    return this.#snapshot;
  }

  /** O toque em Jogar: só vale com o par na tela, uma vez. */
  confirm(): void {
    const current = this.#snapshot;
    if (current.kind !== 'found' || current.confirmed || !this.#open) return;
    this.#send({ t: 'confirm', match: current.match });
    this.#publish({ ...current, confirmed: true });
  }

  /** Outra busca, depois de um fim ou de uma parada. */
  restart(): void {
    if (this.#disposed || (this.#snapshot.kind !== 'ended' && this.#snapshot.kind !== 'stopped')) return;
    this.#attempt = 0;
    this.#publish({ kind: 'connecting' });
    this.#connect();
  }

  /** A aba voltou à vista, ou a rede voltou: reconecta já, ou sonda o socket, que pode ter morrido calado. */
  wake(): void {
    if (this.#disposed) return;
    if (this.#retryTimer !== null) {
      if (this.#retrySlow) return;
      this.#clearRetry();
      this.#connect();
      return;
    }
    if (!this.#open || this.#pongTimer !== null) return;
    this.#socket?.send('ping');
    this.#pongTimer = this.#deps.setTimer(() => {
      this.#pongTimer = null;
      this.#replaceDeadSocket();
    }, PONG_TIMEOUT_MS);
  }

  dispose(): void {
    this.#disposed = true;
    this.#listeners.clear();
    this.#clearRetry();
    this.#release()?.close();
  }

  #publish(next: QueueSnapshot): void {
    this.#snapshot = next;
    for (const listener of [...this.#listeners]) listener();
  }

  #send(message: QueueClientMessage): void {
    this.#socket?.send(JSON.stringify(message));
  }

  #connect(): void {
    const socket = this.#deps.open();
    this.#socket = socket;
    socket.onopen = () => {
      this.#open = true;
      this.#armPing();
      const login = this.#deps.login?.();
      if (login === undefined) this.#enter(null);
      // A conexão pode ter caído, ou a pessoa saído, enquanto ele não vinha.
      else void login.then((token) => this.#socket === socket && this.#enter(token));
    };
    socket.onmessage = (data) => this.#receive(data);
    socket.onclose = (code) => this.#closed(code);
  }

  #enter(login: string | null): void {
    const { nickname, look, browser } = this.#player;
    const player = { nickname, ...(look ? { look } : {}), browser, ...(login === null ? {} : { login }) };
    this.#send({ t: 'enter', protocol: PROTOCOL_VERSION, ...player, fresh: this.#deps.takeFresh() });
  }

  /** Solta o socket de agora: os handlers saem, para um evento atrasado dele não mexer no próximo. */
  #release(): QueueSocket | null {
    const socket = this.#socket;
    this.#socket = null;
    this.#open = false;
    this.#unanswered = false;
    if (this.#pingTimer !== null) this.#deps.clearTimer(this.#pingTimer);
    this.#pingTimer = null;
    this.#clearPong();
    if (socket) {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
    }
    return socket;
  }

  #clearPong(): void {
    if (this.#pongTimer !== null) this.#deps.clearTimer(this.#pongTimer);
    this.#pongTimer = null;
  }

  #clearRetry(): void {
    if (this.#retryTimer !== null) this.#deps.clearTimer(this.#retryTimer);
    this.#retryTimer = null;
  }

  #armPing(): void {
    this.#pingTimer = this.#deps.setTimer(() => {
      this.#pingTimer = null;
      if (this.#unanswered) {
        this.#replaceDeadSocket();
        return;
      }
      this.#unanswered = true;
      this.#socket?.send('ping');
      this.#armPing();
    }, PING_INTERVAL_MS);
  }

  #receive(data: unknown): void {
    // Qualquer coisa que chega prova que a conexão vive.
    this.#unanswered = false;
    this.#clearPong();
    if (data === 'pong') return;
    const message = parse(data);
    if (message === null) return;
    switch (message.t) {
      case 'waiting': {
        const offset = message.serverNow - this.#deps.now();
        this.#attempt = 0;
        this.#publish({ kind: 'waiting', since: message.since - offset, endsAt: message.endsAt - offset, retry: message.retry === true });
        return;
      }
      case 'found': {
        const offset = message.serverNow - this.#deps.now();
        const { match, me, opponent } = message;
        this.#publish({ kind: 'found', match, me, opponent, deadlineAt: message.deadlineAt - offset, confirmed: false });
        return;
      }
      case 'seat':
        this.#finish({ kind: 'seat', code: message.code, token: message.token, playerId: message.playerId, nickname: this.#player.nickname });
        return;
      case 'ended':
        this.#finish({ kind: 'ended', reason: message.reason });
        return;
    }
  }

  /** Não há mais o que ouvir: o fechamento que o servidor manda em seguida não pode virar outra coisa. */
  #finish(last: QueueSnapshot): void {
    this.#release()?.close();
    this.#publish(last);
  }

  #closed(code: number): void {
    this.#release();
    const stop = STOP_BY_CODE[code] ?? (FINAL_CLOSE_CODES.includes(code) ? 'REFUSED' : null);
    if (stop !== null) {
      this.#publish({ kind: 'stopped', reason: stop });
      return;
    }
    this.#retrySlow = code === CLOSE.ABUSE;
    const base = RECONNECT_DELAYS_MS[Math.min(this.#attempt, RECONNECT_DELAYS_MS.length - 1)]!;
    this.#attempt += 1;
    const delay = this.#retrySlow ? SLOW_RETRY_MS : base * (1 + (this.#deps.random() * 2 - 1) * RECONNECT_JITTER);
    this.#retryTimer = this.#deps.setTimer(() => {
      this.#retryTimer = null;
      this.#connect();
    }, delay);
    this.#publish({ kind: 'reconnecting' });
  }

  #replaceDeadSocket(): void {
    this.#release()?.close();
    this.#publish({ kind: 'reconnecting' });
    // Quem ouviu o aviso pode ter descartado a sessão.
    if (!this.#disposed) this.#connect();
  }
}
