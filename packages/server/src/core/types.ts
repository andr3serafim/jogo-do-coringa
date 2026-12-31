import type { GameEvent, GameResult, GameState, PlayerId, Replay, ReplayStep } from '@coringa/engine';
import type { AckMessage, Look, Outcome, OutcomeCause, PlayerAction, RoomOrigin, RoomStatus, Score, ServerMessage } from '@coringa/protocol';
import type { FinalBlow, SeatFeats } from './feats.ts';
import type { LoginRefusal } from './login.ts';
import type { Receipt } from './receipts.ts';

export type SeatId = 'p1' | 'p2';

export interface SeatRecord {
  id: SeatId;
  nickname: string;
  /** SHA-256 hex do token; o token em si nunca é gravado. */
  tokenHash: string;
  ready: boolean;
  wantsRematch: boolean;
  /** Instante em que o jogador ficou sem socket autenticado, ou `null` se está conectado. */
  offlineSince: number | null;
  /**
   * A aparência normalizada que o corpo trouxe ao criar ou entrar (decks e raças, fatia 3). Sem ela (quem estava no padrão, ou o
   * registro de antes do deploy), o padrão: o Cordel.
   */
  look?: Look;
  /** O identificador da conta de quem criou ou entrou com o login conferido. Só serve ao recibo e ao cartão: nunca vai a mensagem nem a log. */
  account?: string;
  /** Nunca jogou, pelo que o navegador dele disse ao criar ou entrar: a partida 1 da sala sai sem os efeitos. */
  novice?: true;
  /** O nível da conta, do cartão que o banco mandou. Falta no convidado, com o XP desligado e enquanto o banco não responde. */
  level?: number;
  /** A moldura e o título em uso, do mesmo cartão. Faltam em quem não usa. */
  frame?: string;
  title?: string;
}

/**
 * O que o banco diz de uma conta para a cadeira. `level` nulo: o XP está desligado. `nickname` nulo: ela ainda não reservou um. `frame` e `title`
 * nulos: não usa nenhum.
 */
export interface Card {
  level: number | null;
  nickname: string | null;
  frame: string | null;
  title: string | null;
}

/** A aparência como o corpo a traz: a forma já conferida pelo esquema, o id ainda não (o núcleo normaliza). */
export interface LookInput {
  deck: string;
  race: string;
}

/** Um lado do par que a fila da busca formou, para a sala que nasce com os dois assentos. */
export interface MatchedSeat {
  nickname: string;
  look?: LookInput;
  account?: string;
}

/** A sala da busca recém-criada: o código e o token de cada assento (o único momento em que os tokens existem em claro). */
export interface MatchedRoom {
  code: string;
  tokens: Record<SeatId, string>;
}

/** O formato da partida gravada vem do motor; reexportado para o resto do núcleo do servidor. */
export type { Replay, ReplayStep };

/** Eventos sem redação de um passo, com o `seq` dele (anel de passos recentes, spec §4.7). */
export interface StepRecord {
  seq: number;
  events: GameEvent[];
}

export interface GameRecord {
  gameNo: number;
  seed: string;
  state: GameState;
  startedAt: number;
  steps: ReplayStep[];
  recent: StepRecord[];
  phaseStartedAt: number;
  phaseDeadlineAt: number | null;
  /**
   * Folga de cena (sub-projeto 6 §9): até este instante o relógio da decisão fica parado (a cena rara está tocando). Opcional:
   * o registro de antes do campo vale `null`.
   */
  clockRunsFrom?: number | null;
  /** Tempo de turno que sobrou quando K ou Reflect abriram a janela de reação no meio do turno (turno pausado durante a janela). */
  pausedTurnMs: number | null;
  /** PASS sob piso de reação, ou decisão pós-fusão sob animação; `auto` não zera os estouros. */
  heldPass: { epoch: number; id: string; auto?: true; action?: Extract<PlayerAction, { type: 'RESURRECT_PLUS' }> } | null;
  /**
   * Depois de um Ás do respondente na janela, o PASS dele fica guardado até aqui: o momento do Ás que o atacante vê, até o fim do impacto
   * (bloco A dos pontos do playtest, `decisoes.md` 2026-11-03 (5), A9a). Opcional: o registro de antes do campo vale `null`.
   */
  passHeldUntil?: number | null;
  /**
   * Os giros do último passo com Slot da Sorte: o `seq` dele, o instante em que saiu (`stepAt`) e, na ordem, o instante aceito de cada
   * `spin` do dono (`spunAt`). O `commitStep` o troca a cada passo com `LuckSlotDrawn` e o mantém nos outros. Opcional: o registro de
   * antes do campo ignora o `spin`.
   */
  slotSpins?: { seq: number; stepAt: number; spunAt: number[] };
  strikes: Record<SeatId, number>;
  acks: Record<SeatId, AckMessage[]>;
  cause: OutcomeCause | null;
  /** Os feitos de cada um até aqui. Opcional: a partida que já corria no deploy que os trouxe não os tem. */
  feats?: SeatFeats;
  /** Como a partida foi vencida; falta enquanto ela corre e quando ninguém levou golpe. */
  finalBlow?: FinalBlow;
}

export type AgendaItem =
  | { kind: 'phase'; at: number; epoch: number }
  | { kind: 'reactionMin'; at: number; epoch: number }
  | { kind: 'reconnect'; at: number; seat: SeatId; gameNo: number }
  | { kind: 'presenceSweep'; at: number; gameNo: number }
  /** Só na sala da busca: se os dois não conectarem até aqui, ela fecha com 4010. */
  | { kind: 'arrival'; at: number }
  | { kind: 'idleExpiry'; at: number }
  | { kind: 'hardExpiry'; at: number };

export interface RoomRecord {
  schema: number;
  code: string;
  createdAt: number;
  status: RoomStatus;
  seats: SeatRecord[];
  score: Score;
  gameNo: number;
  outcome: Outcome | null;
  seq: number;
  epoch: number;
  game: GameRecord | null;
  /** A vida inicial que a sala escolheu (sub-projeto 5); sem ela (salas de antes), a padrão do motor. */
  hp?: number;
  /** De onde a sala veio: a busca casual. Sem ela, a sala é a de link. */
  origin?: RoomOrigin;
  agenda: AgendaItem[];
}

export interface SocketInfo {
  socketId: string;
  seat: SeatId | null;
  connectedAt: number;
  lastSeenAt: number;
}

/** Uma linha JSON por fato, sem dado sensível (spec §10.4). */
export type LogLine =
  | { evt: 'room.created'; code: string; playerId: PlayerId; origin?: RoomOrigin }
  | { evt: 'room.joined'; code: string; playerId: PlayerId; origin?: RoomOrigin }
  | { evt: 'game.started'; code: string; gameNo: number; origin?: RoomOrigin }
  | {
      evt: 'game.ended';
      code: string;
      gameNo: number;
      result: GameResult | null;
      cause: OutcomeCause;
      rounds: number;
      durationMs: number;
      steps: number;
      origin?: RoomOrigin;
    }
  | { evt: 'game.replay'; code: string; gameNo: number; replay: Replay }
  | { evt: 'player.disconnected'; code: string; playerId: PlayerId; gameNo: number }
  | { evt: 'player.reconnected'; code: string; playerId: PlayerId; gameNo: number }
  | { evt: 'wo.applied'; code: string; gameNo: number; loser: PlayerId; cause: OutcomeCause }
  | { evt: 'room.expired'; code: string; status: RoomStatus; reason: string }
  | { evt: 'room.reset'; code: string; status: RoomStatus; reason: string }
  /** O login não valeu, e a pessoa joga como convidada. Só o motivo: nem o token nem a conta. */
  | { evt: 'login.refused'; code: string; reason: LoginRefusal }
  /** O banco não confirmou o recibo, que segue na fila de saída. `status` 0: nem chegou a responder. */
  | { evt: 'receipt.failed'; code: string; gameNo: number; status: number; reason?: string }
  /** O nível de uma cadeira não veio, e a partida corre sem ele. `status` 0: o banco nem chegou a responder. */
  | { evt: 'card.failed'; code: string; status: number; reason?: string }
  /** Uma pergunta ao banco feita por uma rota HTTP não teve resposta que sirva. `status` 0: ele nem chegou a responder. */
  | { evt: 'bank.failed'; code: string; fn: string; status: number; reason?: string }
  /** O recibo saiu da fila sem o banco o receber. */
  | { evt: 'receipt.dropped'; code: string; gameNo: number }
  | { evt: 'protocol.violation'; code: string; kind: 'MALFORMED' | 'RATE' | 'ORIGIN' | 'AUTH' }
  | { evt: 'error'; code: string; message: string; stack?: string };

/** O que o núcleo pede para a casca executar depois de cada entrada. */
export interface Effects {
  send: { socketId: string; message: ServerMessage }[];
  close: { socketId: string; code: number; reason: string }[];
  attach: { socketId: string; seat: SeatId }[];
  persist: boolean;
  /** Alarme desejado (`nextAlarm(agenda)`); a casca só chama `setAlarm` quando ele muda. */
  alarm: number | null;
  deleteAll: boolean;
  /** Os recibos da partida que acabou agora: a casca os guarda na fila de saída, que sobrevive à revanche e à sala. */
  receipts: Receipt[];
  logs: LogLine[];
}

export interface CoreDeps {
  randomBytes(n: number): Uint8Array;
  /** Semente da partida que começa (`gameNo` é o número dela). Só o E2E fixa; sem isto vem de `randomBytes`. */
  newSeed?(gameNo: number): string;
}

export type CoreResult<T, E extends string> =
  | { ok: true; value: T; effects: Effects }
  | { ok: false; error: E; effects: Effects };
