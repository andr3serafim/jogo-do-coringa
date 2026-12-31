/** Tipos das mensagens do WebSocket e das respostas HTTP (spec §3, §4.3, §4.4). Só tipos. */
import type { Action, GameEvent, GameResult, PlayerId, PlayerView, Replay, RuleErrorCode } from '@coringa/engine';
import type { Look } from './looks.ts';

/** Ação que o jogador pode enviar: o servidor injeta `TIMEOUT` e `FORFEIT`. */
export type PlayerAction = Exclude<Action, { type: 'TIMEOUT' } | { type: 'FORFEIT' }>;

export type RoomStatus = 'LOBBY' | 'PLAYING' | 'FINISHED';

export type OutcomeCause = 'NORMAL' | 'RECONNECT_TIMEOUT' | 'AFK' | 'CONCEDE' | 'ABANDONED';

/** Como a partida foi vencida no jogo. */
export type FinalBlow = 'ATTACK' | 'ABSOLUTE_ATTACK' | 'REFLECT' | 'EXODIA';

export interface Outcome {
  gameNo: number;
  /** `null` quando a partida acabou sem resultado (`ABANDONED`). */
  result: GameResult | null;
  cause: OutcomeCause;
  /** Quanto a partida durou, em ms, do começo ao fim (o painel de fim mostra, U5 do sub-projeto 5). Sem ele, o painel não diz. */
  durationMs?: number;
  /** Só quando houve golpe: falta na desistência e no W.O. (progressão, E2). */
  finalBlow?: FinalBlow;
}

export interface SeatInfo {
  playerId: PlayerId;
  nickname: string;
  connected: boolean;
  ready: boolean;
  wantsRematch: boolean;
  /** Instante em que o W.O. por reconexão vence, para a interface mostrar a contagem. */
  woAt?: number;
  /**
   * A aparência que o jogador trouxe ao criar a sala ou ao entrar (decks e raças, fatia 3), já normalizada pelo servidor. Sem ela (quem
   * estava no padrão, ou a sala de antes do deploy), o padrão.
   */
  look?: Look;
  /** O nível da conta (progressão, E2), fora do lobby. Falta no convidado e quando o banco ainda não o disse. */
  level?: number;
  /** A moldura e o título que a conta usa (progressão, E5), pelo nome no banco. Fora do lobby, como o nível; faltam em quem não usa. */
  frame?: string;
  title?: string;
}

export interface Score {
  p1: number;
  p2: number;
}

/** `RESURRECTION`: a janela da Ressurreição depois da revelação do Equipar (ponto 16). `LUCK_SLOT`: a escolha da especial sorteada pelo Slot da Sorte, ou o
 * destino da carta da Compra extra (regras 20). `EXTRA_DRAW`: a janela da Compra extra da trinca do Equipar (regras 24). */
export type DeadlineKind = 'EQUIP' | 'ORDER' | 'TURN' | 'REACTION' | 'RESURRECTION' | 'EXTRA_DRAW' | 'LUCK_SLOT';

export interface Deadline {
  kind: DeadlineKind;
  /** Instante (relógio do servidor, em ms) do prazo. */
  at: number;
  players: PlayerId[];
  /**
   * Folga de cena (sub-projeto 6 §9): instante (relógio do servidor) em que o relógio começa a correr. Antes dele, o tempo
   * mostrado fica parado em `at − runsFrom`. Só vem quando ainda está no futuro.
   */
  runsFrom?: number;
}

/** Cliente → servidor (§4.3). */
export type ClientMessage =
  | { t: 'hello'; protocol: number; token: string; lastSeq?: number }
  | { t: 'ready'; ready: boolean }
  | { t: 'leave' }
  | { t: 'act'; id: string; epoch: number; action: PlayerAction; auto?: true }
  | { t: 'concede'; id: string }
  | { t: 'chat'; id: string; text: string }
  | { t: 'rematch'; want: boolean }
  /** O GIRAR do Slot `slot` (0, 1, … entre os `LuckSlotDrawn` do passo `seq`): só o dono manda, sem `ack`. */
  | { t: 'spin'; seq: number; slot: number };

/** Servidor → cliente (§4.4). */
export interface WelcomeMessage {
  t: 'welcome';
  protocol: number;
  playerId: PlayerId;
  serverNow: number;
}

/** De onde veio a sala: a busca casual. Sala sem origem é a de link. */
export type RoomOrigin = 'QUEUE';

export interface RoomMessage {
  t: 'room';
  code: string;
  status: RoomStatus;
  seats: SeatInfo[];
  score: Score;
  gameNo: number;
  outcome?: Outcome;
  expiresAt: number;
  /** A vida inicial que a sala escolheu na criação (sub-projeto 5); sem ela, a padrão do motor. */
  hp?: number;
  /** Presente na sala da busca, que larga sozinha e filtra o chat; ausente na sala por link. */
  origin?: RoomOrigin;
  /** Presente quando o servidor oferece o chat ao vivo. */
  chat?: true;
  /** Presente quando o servidor aceita o `spin` do Slot da Sorte: sem ele, o cliente não manda. */
  spin?: true;
}

export interface StateMessage {
  t: 'state';
  seq: number;
  epoch: number;
  view: PlayerView;
  events: GameEvent[];
  deadline: Deadline | null;
  pausedTurnMs?: number;
  /** Só para o dono: sua escolha pós-fusão foi recebida e aguarda o fim da animação. */
  fusionChoiceReceived?: true;
  serverNow: number;
  catchUp?: true;
  resync?: true;
  /** Só no `state` ao vivo que começa a partida 1: a abertura com os decks toca antes da mesa (`OPENING_MS`). Quem volta no meio não o recebe. */
  opening?: true;
  /** Só no `state` ao vivo que começa uma partida: o sorteio da iniciativa toca sobre a mesa (`INITIATIVE_DRAW_MS`). Quem volta no meio não o recebe. */
  drawing?: true;
}

/**
 * A partida `gameNo` gravada, do primeiro ao último passo. A ordem em relação ao `room` varia: o treino a publica antes do
 * `room` em `FINISHED`, o servidor depois. A `Session` aceita as duas, desde que o `room` da partida (o mesmo `gameNo`) já exista.
 */
export interface ReplayMessage {
  t: 'replay';
  gameNo: number;
  replay: Replay;
}

export interface ChatMessage {
  t: 'chat';
  playerId: PlayerId;
  nickname: string;
  text: string;
}

/**
 * O Slot `slot` do passo `seq` girou: o oponente começa o giro, e os dois acertam o relógio pelo `deadline` novo (o `spin` só encurta
 * o prazo, nunca o alonga).
 */
export interface SpinMessage {
  t: 'spin';
  seq: number;
  slot: number;
  deadline: Deadline | null;
}

export type AckCode =
  | RuleErrorCode
  | 'RATE_LIMITED'
  | 'BAD_MESSAGE'
  | 'NOT_PLAYING'
  | 'STALE_EPOCH'
  | 'ALREADY_PASSED'
  | 'CHAT_UNAVAILABLE'
  | 'CHAT_BLOCKED'
  | 'DISCONNECTED';

export type AckMessage =
  | { t: 'ack'; id: string; ok: true; seq?: number; held?: true }
  | { t: 'ack'; id: string; ok: false; code: AckCode; message: string };

export type ErrorCode = 'BAD_MESSAGE' | 'PROTOCOL_MISMATCH' | 'RATE_LIMITED' | 'WRONG_STATUS';

export interface ErrorMessage {
  t: 'error';
  code: ErrorCode;
  message: string;
}

export type ServerMessage = WelcomeMessage | RoomMessage | StateMessage | ReplayMessage | ChatMessage | SpinMessage | AckMessage | ErrorMessage;

/** Respostas HTTP (§3). */
export interface CreateRoomResponse {
  code: string;
  token: string;
  playerId: PlayerId;
}

/** `POST /api/nickname`. */
export interface NicknameResponse {
  nickname: string;
}

export interface JoinRoomResponse {
  token: string;
  playerId: PlayerId;
}

export interface RoomInfoResponse {
  code: string;
  status: RoomStatus;
  nicknames: string[];
  full: boolean;
}
