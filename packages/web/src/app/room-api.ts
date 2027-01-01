// A porta da interface para o servidor: HTTP (criar, entrar, consultar) e a conexão da sala. As telas só
// conhecem `RoomApi`; os testes trocam o HTTP e a conexão por falsos (spec §9).
import {
  claimNickname,
  createRoom,
  joinRoom,
  roomInfo,
  RoomClient,
  type CreateRoomResponse,
  type JoinRoomResponse,
  type Look,
  type NicknameResponse,
  type RoomClientOptions,
  type RoomConnection,
  type RoomInfoResponse,
  type XpTable,
} from '@coringa/protocol';
import { Session, type SessionDeps } from '../model/session.ts';
import { loadPrefs, saveLastSeq, type KeyValueStore, type SeatSession } from '../model/storage.ts';
import { fetchVersion } from './health.ts';
import { fetchXpTable } from './xp-table.ts';

export interface RoomApi {
  /** Cria a sala; `hp` é a vida inicial escolhida (sem ele, a padrão); `look`, a aparência de quem cria (fora do padrão, fatia 3); `novice`, quem nunca jogou. */
  create(nickname: string, hp?: number, look?: Look, novice?: boolean): Promise<CreateRoomResponse>;
  /** Entra na sala; `look` é a aparência de quem entra (fora do padrão, fatia 3). */
  join(code: string, nickname: string, look?: Look, novice?: boolean): Promise<JoinRoomResponse>;
  info(code: string): Promise<RoomInfoResponse>;
  /** A versão publicada, de `/api/health` (spec §2.4); `null` se não deu para saber. Opcional: os falsos de teste não têm. */
  version?: () => Promise<string | null>;
  /** Quanto vale cada fim de partida; `null` se não deu para saber. Opcional, pelo mesmo motivo. */
  xpTable?: () => Promise<XpTable | null>;
  /** Reserva o apelido de quem está na conta; a recusa rejeita com `HttpError`, e o `code` diz o motivo. Opcional, pelo mesmo motivo. */
  claim?: (nickname: string) => Promise<NicknameResponse>;
  /**
   * Abre a conexão da sala com o assento salvo e devolve a sessão dela. Quem recebe a sessão chama
   * `dispose()` ao sair: isso também fecha a conexão (veja `RoomSession`).
   */
  connect(code: string, seat: SeatSession): Session;
}

/**
 * `RoomClient` cujo `wake()` também reabre uma conexão que parou de vez (4009: "Usar aqui", spec §6.3).
 * Sem isso, o `wake()` do cliente não faz nada depois de um fechamento final.
 */
class ReopenableClient extends RoomClient {
  #stopped = false;
  /** `close()` fecha para sempre: depois dele, nem o `wake()` reabre. */
  #closed = false;

  constructor(options: RoomClientOptions) {
    super(options);
    this.subscribe((event) => {
      if (event.type === 'closed') this.#stopped = event.final;
      else if (event.type === 'open') this.#stopped = false;
    });
  }

  override close(): void {
    this.#closed = true;
    super.close();
  }

  override wake(): void {
    if (this.#closed) return;
    if (this.#stopped) {
      this.#stopped = false;
      this.connect();
      return;
    }
    super.wake();
  }
}

/** Uma `Session` que é dona da conexão: o `dispose()` solta a sessão e fecha o socket, nessa ordem. */
class RoomSession extends Session {
  readonly #closeConnection: () => void;

  constructor(connection: RoomConnection, deps: SessionDeps, prefs: ReturnType<typeof loadPrefs>, close: () => void) {
    super(connection, deps, prefs);
    this.#closeConnection = close;
  }

  override dispose(): void {
    super.dispose();
    this.#closeConnection();
  }
}

export interface RoomApiOptions {
  store: KeyValueStore;
  /** Origem do servidor; o padrão é a do próprio site. */
  server?: string;
  /** Cria o cliente da conexão; os testes entregam uma conexão falsa. */
  makeClient?: (options: RoomClientOptions) => RoomConnection;
  fetchImpl?: typeof fetch;
  /** O login de quem está na conta (`AccountController.login`), lido a cada sala. Sem ele, todo mundo é convidado. */
  login?: () => Promise<string | null>;
}

export function createRoomApi({ store, server, makeClient, fetchImpl, login }: RoomApiOptions): RoomApi {
  const origin = server ?? window.location.origin;
  const build = makeClient ?? ((options: RoomClientOptions): RoomConnection => new ReopenableClient(options));
  return {
    create: async (nickname, hp, look, novice) => createRoom(origin, nickname, fetchImpl, hp, look, (await login?.()) ?? undefined, novice),
    join: async (code, nickname, look, novice) => joinRoom(origin, code, nickname, fetchImpl, look, (await login?.()) ?? undefined, novice),
    info: (code) => roomInfo(origin, code, fetchImpl),
    version: () => fetchVersion(origin, fetchImpl),
    xpTable: () => fetchXpTable(origin, fetchImpl),
    claim: async (nickname) => {
      const token = await login?.();
      if (!token) throw new Error('sem login');
      return claimNickname(origin, nickname, token, fetchImpl);
    },
    connect(code, seat) {
      const client = build({
        server: origin,
        code,
        token: seat.token,
        ...(seat.lastSeq === undefined ? {} : { lastSeq: seat.lastSeq }),
      });
      const session = new RoomSession(
        client,
        {
          now: () => Date.now(),
          setTimer: (fn, ms) => setTimeout(fn, ms),
          clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
          // O `lastSeq` de cada `state` fica guardado: a página recarregada pede os eventos perdidos (spec §6.1).
          onSeq: (seq) => saveLastSeq(store, code, seq),
        },
        loadPrefs(store),
        () => client.close(),
      );
      client.connect();
      return session;
    },
  };
}
