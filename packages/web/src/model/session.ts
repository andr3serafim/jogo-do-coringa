// Sessão da sala (spec §1.5, §3.9, §6.2–§6.4). Puro: sem React nem DOM; relógio e timers entram por
// `SessionDeps`. Guarda o que a mesa precisa de uma conexão: estado, sala, jogada em voo, aviso e fim.
//
// A interface lê `snapshot()` (via `useSyncExternalStore`): um objeto novo a cada mudança e o mesmo
// enquanto nada muda. Toda mudança passa por `#update`, que também recalcula o que a sessão deriva do
// que guarda por dentro (rascunho do Equipar, confirmação e marcas).
//
// Automações (spec §3.5, §3.6, §3.7): o passe automático, a ordem automática e o envio antecipado do
// Equipar saem daqui, sempre por `deps.setTimer`/`deps.clearTimer`. Só o passe e a ordem levam `auto`.
import type { Destination, EquipSpecial, PlayerId, PlayerView } from '@coringa/engine';
import {
  SLOW_RETRY_CODES,
  type AckMessage,
  type ChatMessage,
  type ConnectionEvent,
  type Deadline,
  type PlayerAction,
  type ReplayMessage,
  type RoomConnection,
  type RoomMessage,
  type StateMessage,
} from '@coringa/protocol';
import { isPassOnlyReaction } from './automation.ts';
import { AUTO_PASS_NOTICE, RATE_NOTICE } from './copy.ts';
import { completeDraft, equipAction, EQUIP_AUTO_SEND_MS, nextDestinations, openingAccepts, remainingCards, shouldAutoSendEquip, type EquipPick } from './equip.ts';
import { desolationAfter } from './desolation.ts';
import { keptLocksAfter, NO_KEPT, type KeptLocks } from './kept-locks.ts';
import { appendHistory, appendNote, EMPTY_HISTORY, forGame, returnNote, roomNames, type HistoryState } from './history.ts';
import { computeMarks, NO_MARKS, ownSpentIds, type Marks } from './marks.ts';
import { legalFor } from './plays.ts';
import { DEFAULT_PREFS, type Prefs } from './storage.ts';

const isFusionWindow = (state: StateMessage): boolean => state.view.phase.kind === 'RESURRECTION' && state.view.phase.source === 'FUSION';
export type ConnStatus = 'connecting' | 'open' | 'reconnecting' | 'stopped';
export type StopReason = 'ROOM_GONE' | 'PROTOCOL' | 'AUTH' | 'OTHER_TAB' | 'LEFT' | 'NO_SHOW';

export interface Notice {
  kind: 'rate' | 'rule' | 'autoPass' | 'storage';
  text: string;
}

export type ChatEntry = ChatMessage & { serial: number };

const CHAT_VISIBLE_LIMIT = 50;

export interface SessionSnapshot {
  status: ConnStatus;
  stop: StopReason | null;
  /** Reconectando depois de 1008/4029: o cliente espera ~30 s. */
  slowRetry: boolean;
  me: PlayerId | null;
  room: RoomMessage | null;
  chatConnected: boolean;
  chatMessages: readonly ChatEntry[];
  state: StateMessage | null;
  /**
   * A abertura com os decks está no ar (spec 2026-12-22-busca-casual §2.4): o `state` da largada, ao vivo, veio com a marca do servidor. Os
   * passos seguintes não a encerram (o outro pode ter pulado e jogado); encerram-na `endOpening()`, a queda, o `state` da volta e o fim da
   * partida. O treino e o tutorial nunca a ligam.
   */
  opening: boolean;
  /** O sorteio da iniciativa está para tocar, ou no ar, sobre a mesa: o `state` da largada veio com a marca. Encerra-o `endDrawing()`, a queda e o `state` da volta. */
  drawing: boolean;
  /**
   * O replay da partida em curso na sala (o `gameNo` dele é o do `room`): chega no fim da partida. O treino o entrega antes
   * do `room` em `FINISHED`; online o servidor manda o `room` e só depois o `replay` (e na volta do `hello` com a sala
   * terminada, o `room`, o `state` e o `replay`, nessa ordem). Volta a `null` quando começa outra partida. Um replay de
   * outra partida é ignorado.
   */
  replay: ReplayMessage | null;
  /** `legalActions` da `view` de `state`, sem `TIMEOUT` nem `FORFEIT`. */
  legal: PlayerAction[];
  /** Uma jogada foi enviada e o `ack` ainda não chegou. */
  pending: boolean;
  /**
   * A escolha pós-fusão chegou ao servidor e espera o fim da animação para valer (`ack` com `held`, ou o `fusionChoiceReceived` do
   * `state` na reconexão): os controles ficam travados até a época mudar.
   */
  choiceHeld: boolean;
  notice: Notice | null;
  /** Relógio local (`deps.now`) da chegada do último `state`. */
  receivedAt: number;
  /** As escolhas do Equipar (carta e destino), na ordem em que as cartas entram. Zera quando a época muda. */
  equipDraft: EquipPick[];
  /** As especiais da mão que entram no Equipar do começo (regras 19 e 26), na ordem dos toques. Zera quando a época muda. */
  equipSpecials: EquipSpecial[];
  /** `thisPage`: esta página confirmou; `earlier`: a `view` já diz que sim (página recarregada). */
  equipConfirmed: 'none' | 'thisPage' | 'earlier';
  /** O que mudou na mesa desde a sua última jogada voluntária e ainda não foi visto. */
  marks: Marks;
  /**
   * `seq` do último passo que é seu: as linhas do histórico com `seq` maior são "novas" (spec §10.5). Na jogada voluntária
   * é o `seq` do `state` da base das marcas; o `ack` com `seq` o leva até o passo da jogada (o que ela mesma causou não é
   * novo). `null` sem base: nenhuma jogada voluntária nesta partida.
   */
  marksBaseSeq: number | null;
  /** As linhas da partida em curso, em ordem (spec §3.1). */
  history: HistoryState;
  /** As fileiras desoladas (`rowKey`), da Devastação até uma carta voltar (sub-projeto 6 §7.4). Some se a página recarregar. */
  desolated: ReadonlySet<string>;
  /** Os cadeados das cartas que ficaram (regra 8, decisoes.md 2026-11-30 (3)), até o fim do turno seguinte. Some se a página recarregar. */
  kept: KeptLocks;
  /**
   * O `seq` do `state` desta partida que trouxe a primeira cura passiva (`Healed` da Defesa que curou algo), de qualquer lado: a faixa
   * que explica a regra toca nele (bloco A dos pontos do playtest, ponto 9; decisoes.md 2026-11-03 (5), A7). Some se a página recarregar.
   */
  firstHealSeq: number | null;
  /** As preferências do jogador (a mesa lê "reduzir animações" daqui; o menu as troca por `setPrefs`). */
  prefs: Prefs;
  /**
   * Os giros do Slot da Sorte que o servidor repassou (`spin`), do passo `seq` (o do `state`), na ordem: a mesa do oponente gira a
   * roleta com eles. Zera a cada `state`.
   */
  slotSpins: { seq: number; slots: readonly number[] } | null;
  /**
   * O prazo que o último `spin` trouxe para o passo `seq`: o giro encurta o relógio sem `state` novo (um `state` trocaria a linha do
   * tempo da mesa). Quem mostra ou usa o prazo lê `liveDeadline`. Zera a cada `state`.
   */
  deadlineOverride: { seq: number; deadline: Deadline | null } | null;
}

/**
 * O prazo que vale agora: o do último `spin` do passo do `state` (encurtado pelo giro do Slot), ou o do `state`. A chave do prazo (o
 * anúncio do relógio, a urgência) segue no `state.deadline`: o prazo encurtado é o mesmo prazo, só mais curto.
 */
export function liveDeadline(snapshot: Pick<SessionSnapshot, 'state' | 'deadlineOverride'>): Deadline | null {
  const { state, deadlineOverride } = snapshot;
  if (state === null) return null;
  return deadlineOverride !== null && deadlineOverride.seq === state.seq ? deadlineOverride.deadline : state.deadline;
}

/** Campos que a sessão deriva do que guarda por dentro: nunca entram num `patch`. */
type Derived = 'equipDraft' | 'equipSpecials' | 'equipConfirmed' | 'marks' | 'marksBaseSeq' | 'history' | 'desolated' | 'kept' | 'firstHealSeq' | 'prefs';

export interface SessionDeps {
  now(): number;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
  /** Chamado a cada `state`, com o `seq` dele (para guardar o `lastSeq`). */
  onSeq?(seq: number): void;
}

/** Quanto tempo um aviso fica na tela. */
export const NOTICE_MS = 4_000;
const AUTO_PASS_RETRY_MS = 1_000;

const STOP_BY_CODE: Record<number, StopReason> = {
  4000: 'ROOM_GONE',
  4001: 'PROTOCOL',
  4003: 'AUTH',
  4009: 'OTHER_TAB',
  4010: 'NO_SHOW',
  1000: 'LEFT',
};

/** O motivo de parada de um fechamento final (spec §6.3); `null` para os que reconectam. */
export function stopReasonFor(code: number): StopReason | null {
  return STOP_BY_CODE[code] ?? null;
}

/** Recusas que só esperam o `state` que as explica (spec §6.4). */
const WAIT_CODES: ReadonlySet<string> = new Set([
  'STALE_EPOCH',
  'DISCONNECTED',
  'ALREADY_PASSED',
  'NOT_PLAYING',
  'NOT_YOUR_TURN',
  'WRONG_PHASE',
  'GAME_OVER',
  'ALREADY_SUBMITTED',
]);

/** O que a interface faz com um `ack` (spec §6.4). */
export function ackOutcome(ack: AckMessage): 'ok' | 'wait' | 'rate' | 'rule' {
  if (ack.ok) return 'ok';
  if (WAIT_CODES.has(ack.code)) return 'wait';
  if (ack.code === 'RATE_LIMITED') return 'rate';
  return 'rule';
}

type Outcome = ReturnType<typeof ackOutcome> | 'skipped';

const noop = (): void => undefined;

function sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((x) => b.has(x));
}

function sameMarks(a: Marks, b: Marks): boolean {
  return a === b || (sameSet(a.cards, b.cards) && sameSet(a.zones, b.zones));
}

export class Session {
  readonly #connection: RoomConnection;
  readonly #deps: SessionDeps;
  readonly #listeners = new Set<() => void>();
  readonly #unsubscribe: () => void;
  #snapshot: SessionSnapshot;
  #chatSerial = 0;
  #prefs: Prefs;
  #noticeTimer: unknown = null;
  #disposed = false;

  /** Época do último `state`: o rascunho e os agendamentos valem para uma época só. */
  #epoch: number | null = null;

  // Equipar
  #draft: EquipPick[] = [];
  #specials: EquipSpecial[] = [];
  /** A ordem dos toques do Equipar (numérica ou especial), para o Desfazer tirar o último. */
  #equipSteps: Array<'card' | 'special'> = [];
  #equipSentEpoch: number | null = null;
  /** Época em que o envio antecipado (ou a confirmação) já foi tentado: não se tenta sozinho de novo. */
  #equipAutoEpoch: number | null = null;
  #equipTimer: unknown = null;

  // Passe automático
  #autoPassEpoch: number | null = null;
  #autoPassLost = false;
  #autoPassRetryEpoch: number | null = null;
  #autoPassRetryTimer: unknown = null;

  // Marcas: `base` é a `view` da última jogada voluntária; `seen`, o que o jogador já viu desde então; `spent`, as cartas
  // suas que saíram do campo por um ataque seu desde a base (o passe do oponente não move a base, e elas não são "novo").
  #base: PlayerView | null = null;
  #baseSeq: number | null = null;
  #seen: ReadonlySet<string> = new Set();
  #spent: ReadonlySet<string> = new Set();
  // Histórico: as linhas de todo `state` que chegou (a sessão vê todos, ao contrário de um componente).
  #history: HistoryState = EMPTY_HISTORY;
  #desolated: ReadonlySet<string> = new Set();
  #kept: KeptLocks = NO_KEPT;
  #firstHealSeq: number | null = null;
  #marksCache: {
    view: PlayerView | null;
    base: PlayerView | null;
    seen: ReadonlySet<string>;
    spent: ReadonlySet<string>;
    value: Marks;
  } = { view: null, base: null, seen: this.#seen, spent: this.#spent, value: NO_MARKS };

  constructor(connection: RoomConnection, deps: SessionDeps, prefs: Prefs = DEFAULT_PREFS) {
    this.#connection = connection;
    this.#deps = deps;
    this.#prefs = prefs;
    const state = connection.state;
    this.#epoch = state?.epoch ?? null;
    if (connection.room) this.#history = forGame(this.#history, connection.room.gameNo);
    if (state) {
      this.#history = appendHistory(this.#history, state, this.#names(state, connection.room));
      this.#desolated = desolationAfter(this.#desolated, state.events, state.view);
      this.#kept = keptLocksAfter(this.#kept, state);
      this.#noteHeal(state);
    }
    this.#snapshot = this.#derive({
      status: 'connecting',
      stop: null,
      slowRetry: false,
      me: connection.playerId,
      room: connection.room,
      chatConnected: false,
      chatMessages: [],
      state,
      opening: state?.opening === true,
      drawing: state?.drawing === true,
      replay: null,
      legal: state ? legalFor(state.view) : [],
      choiceHeld: state !== null && isFusionWindow(state) && state.fusionChoiceReceived === true,
      pending: false,
      notice: null,
      receivedAt: state ? deps.now() : 0,
      slotSpins: null,
      deadlineOverride: null,
    });
    this.#unsubscribe = connection.subscribe((event) => this.#onEvent(event));
    if (state) this.#reconcile();
  }

  /** O relógio local da sessão (`deps.now`): é o do instante `receivedAt` do snapshot. */
  now(): number {
    return this.#deps.now();
  }

  /** Tempo que falta para o prazo, pelo relógio do servidor (a conexão conhece o deslocamento). */
  remainingMs(deadline: Deadline): number {
    return this.#connection.remainingMs(deadline);
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  snapshot(): SessionSnapshot {
    return this.#snapshot;
  }

  /** Troca as preferências. */
  setPrefs(prefs: Prefs): void {
    this.#prefs = prefs;
    this.#reconcile();
  }

  /**
   * Manda uma jogada. Com outra em voo (`pending`), não manda nada: a mesa já desliga os controles,
   * mas dois toques rápidos chegam antes de ela redesenhar. Sem `auto`, a jogada é voluntária: troca a
   * base das marcas.
   */
  async play(action: PlayerAction, options?: { auto?: boolean }): Promise<void> {
    await this.#send(() => this.#connection.act(action, options), { voluntary: options?.auto !== true });
  }

  /** A abertura acabou, foi pulada ou não vai tocar: a mesa assume. */
  endOpening(): void {
    this.#update({ opening: false });
  }

  /** O sorteio acabou, foi pulado ou não vai tocar. */
  endDrawing(): void {
    this.#update({ drawing: false });
  }

  ready(value: boolean): void {
    this.#connection.ready(value);
  }

  /** Avisa o servidor do giro do seu Slot (`seq` do passo, `slot` o índice do Slot nele): sem ack, e só a um servidor que anuncia o `spin`. */
  spin(seq: number, slot: number): void {
    this.#connection.spin?.(seq, slot);
  }

  async sendChat(text: string): Promise<string | null> {
    if (!this.#snapshot.chatConnected) return 'Sem conexão com o chat.';
    const ack = await this.#connection.sendChat?.(text);
    if (ack?.ok) return null;
    return ack?.message ?? 'Sem conexão com o chat.';
  }

  leave(): void {
    this.#connection.leave();
  }

  rematch(want: boolean): void {
    this.#connection.rematch(want);
  }

  async concede(): Promise<void> {
    await this.#send(() => this.#connection.concede(), { voluntary: true });
  }

  /** A aba voltou: a conexão reconecta já ou sonda o socket. Depois do `dispose()`, não faz nada. */
  wake(): void {
    if (this.#disposed) return;
    this.#connection.wake();
  }

  /**
   * Põe uma numérica pendente no destino, se ele leva a uma montagem legal (E2: em qualquer ordem). Sem `cardId`, a primeira que
   * falta, na ordem de compra; uma carta já escolhida ou que não está pendente não entra.
   */
  equipChoose(destination: Destination, cardId?: string): void {
    const { state, legal } = this.#snapshot;
    if (!state || !this.#canEquip()) return;
    const remaining = remainingCards(state.view, this.#draft);
    const card = cardId === undefined ? remaining[0] : remaining.find((c) => c.id === cardId);
    if (!card) return;
    if (!nextDestinations(state.view, legal, this.#draft).includes(destination)) return;
    this.#draft = [...this.#draft, { cardId: card.id, destination }];
    this.#equipSteps = [...this.#equipSteps, 'card'];
    this.#update({});
    this.#reconcileEquip();
  }

  equipUndo(): void {
    if (this.#equipSteps.length === 0 || !this.#canEquip()) return;
    if (this.#equipSteps.at(-1) === 'special') this.#specials = this.#specials.slice(0, -1);
    else this.#draft = this.#draft.slice(0, -1);
    this.#equipSteps = this.#equipSteps.slice(0, -1);
    this.#update({});
    this.#reconcileEquip();
  }

  equipReset(): void {
    if (this.#equipSteps.length === 0 || !this.#canEquip()) return;
    this.#clearEquipDraft();
    this.#update({});
    this.#reconcileEquip();
  }

  /**
   * Põe uma especial da mão no rascunho do Equipar do começo (regras 19; o Selvagem vai com o papel, regras 26). Só as que a regra do motor
   * aceita (`openingAccepts`); a escolhida sai da mão desenhada, e o Desfazer ou o Recomeçar a devolvem.
   */
  equipAddSpecial(special: EquipSpecial): void {
    const { state, legal } = this.#snapshot;
    if (!state || !this.#canEquip() || !openingAccepts(state.view, legal, this.#specials, special)) return;
    this.#specials = [...this.#specials, special];
    this.#equipSteps = [...this.#equipSteps, 'special'];
    this.#update({});
    this.#reconcileEquip();
  }

  #clearEquipDraft(): void {
    this.#draft = [];
    this.#specials = [];
    this.#equipSteps = [];
  }

  /** Confirma o rascunho (o que faltar sai da regra de estouro do motor). */
  async equipConfirm(): Promise<void> {
    if (!this.#canEquip()) return;
    await this.#sendEquip();
  }

  /** O jogador viu a carta ou a zona (`zone:<nome>`): a marca apaga. */
  markSeen(key: string): void {
    if (this.#seen.has(key)) return;
    this.#seen = new Set([...this.#seen, key]);
    this.#update({});
  }

  /** Para de ouvir a conexão e de agendar timers. Não fecha a conexão: quem a criou a fecha. */
  dispose(): void {
    this.#disposed = true;
    this.#unsubscribe();
    this.#listeners.clear();
    this.#clearNoticeTimer();
    this.#clearEquipTimer();
    this.#clearAutoPassRetry();
  }

  async #send(
    dispatch: () => Promise<AckMessage>,
    { voluntary, notice }: { voluntary: boolean; notice?: Notice },
  ): Promise<Outcome> {
    if (this.#disposed || this.#snapshot.pending || this.#snapshot.choiceHeld) return 'skipped';
    const current = this.#snapshot.notice;
    const transient = current?.kind === 'rate' || current?.kind === 'rule';
    if (transient) this.#clearNoticeTimer();
    if (voluntary) {
      this.#base = this.#snapshot.state?.view ?? null;
      this.#baseSeq = this.#snapshot.state?.seq ?? null;
      this.#seen = new Set();
      this.#spent = new Set();
    }
    this.#update({ pending: true, notice: notice ?? (transient ? null : current) });
    let ack: AckMessage;
    try {
      ack = await dispatch();
    } catch (error) {
      if (!this.#disposed) this.#update({ pending: false });
      throw error;
    }
    if (this.#disposed) return 'skipped';
    const outcome = ackOutcome(ack);
    if (notice?.kind === 'autoPass' && !ack.ok && ack.code === 'DISCONNECTED') this.#autoPassLost = true;
    if (voluntary && ack.ok && ack.seq !== undefined && ack.seq > (this.#baseSeq ?? -1)) this.#baseSeq = ack.seq;
    if (outcome === 'rate') this.#update({ pending: false, notice: this.#notice({ kind: 'rate', text: RATE_NOTICE }) });
    else if (outcome === 'rule' && !ack.ok) {
      this.#update({ pending: false, notice: this.#notice({ kind: 'rule', text: ack.message }) });
    } else this.#update({ pending: false, ...(ack.ok && ack.held && this.#inFusionWindow() ? { choiceHeld: true } : {}) });
    this.#reconcileAutoPass();
    return outcome;
  }

  /** A janela da especial pós-fusão: só nela o `held` é a escolha retida até o fim da animação (na reação, é o passe guardado). */
  #inFusionWindow(): boolean {
    const { state } = this.#snapshot;
    return state !== null && isFusionWindow(state);
  }

  #onEvent(event: ConnectionEvent): void {
    switch (event.type) {
      case 'open':
        this.#update({ status: 'open', stop: null, slowRetry: false });
        return;
      case 'room': {
        this.#syncGame(event.room.gameNo);
        const me = this.#connection.playerId;
        const note = me === null ? null : returnNote(this.#snapshot.room, event.room, me);
        if (note !== null) this.#history = appendNote(this.#history, note);
        // Outra partida: o replay da anterior não vale mais (o `room` em FINISHED da mesma partida o mantém).
        const stale = this.#snapshot.replay !== null && this.#snapshot.replay.gameNo !== event.room.gameNo;
        this.#update({
          room: event.room,
          chatConnected: event.room.chat === true,
          ...(stale ? { replay: null } : {}),
          ...(event.room.status === 'PLAYING' ? {} : { opening: false, drawing: false }),
          // O assento vago do lobby é de quem entrar: a conversa era com quem saiu.
          ...(event.room.seats.length < 2 ? { chatMessages: [] } : {}),
        });
        return;
      }
      case 'chat':
        if (this.#snapshot.chatConnected) {
          const previous = this.#snapshot.chatMessages.slice(1 - CHAT_VISIBLE_LIMIT);
          this.#update({
            chatMessages: [...previous, { ...event.message, serial: ++this.#chatSerial }],
          });
        }
        return;
      case 'spin': {
        // Só o do passo da mesa: um `spin` atrasado de outro passo não gira nada, e o prazo dele é o que o `state` já trouxe (o
        // servidor só encurta o relógio enquanto nenhum passo veio depois do Slot). Sem `state` novo: a linha do tempo segue a mesma.
        const { spin } = event;
        const { state, slotSpins } = this.#snapshot;
        if (state === null || spin.seq !== state.seq) return;
        const slots = slotSpins?.seq === spin.seq ? slotSpins.slots : [];
        this.#update({
          slotSpins: { seq: spin.seq, slots: slots.includes(spin.slot) ? slots : [...slots, spin.slot] },
          deadlineOverride: { seq: spin.seq, deadline: spin.deadline },
        });
        // O envio antecipado do Equipar segue o prazo novo.
        this.#reconcileEquip();
        return;
      }
      case 'replay': {
        // Só o replay da partida da sala: sem sala, ou de outra partida, não há a que juntá-lo.
        if (event.replay.gameNo === this.#snapshot.room?.gameNo) this.#update({ replay: event.replay });
        return;
      }
      case 'state': {
        const { state } = event;
        this.#deps.onSeq?.(state.seq);
        this.#history = appendHistory(this.#history, state, this.#names(state, this.#snapshot.room));
        this.#desolated = desolationAfter(this.#desolated, state.events, state.view);
        this.#kept = keptLocksAfter(this.#kept, state);
        this.#noteHeal(state);
        const spent = ownSpentIds(state.events, state.view.me);
        if (spent.length > 0) this.#spent = new Set([...this.#spent, ...spent]);
        // Só volta a tentar o passe perdido com um estado atualizado da conexão.
        if (this.#autoPassLost) {
          this.#autoPassLost = false;
          this.#autoPassEpoch = null;
        }
        const newEpoch = state.epoch !== this.#epoch;
        if (newEpoch) this.#startEpoch(state.epoch);
        const notice = this.#snapshot.notice;
        this.#update({
          state,
          opening: state.opening === true || (this.#snapshot.opening && !state.catchUp && !state.resync),
          drawing: state.drawing === true || (this.#snapshot.drawing && !state.catchUp && !state.resync),
          legal: legalFor(state.view),
          // Só dentro da janela da fusão: aplicada a escolha (de volta ao Ataque, com ou sem época nova), os controles voltam.
          choiceHeld: isFusionWindow(state) && (state.fusionChoiceReceived === true || (this.#snapshot.choiceHeld && !newEpoch)),
          receivedAt: this.#deps.now(),
          slotSpins: null,
          deadlineOverride: null,
          ...(newEpoch && notice?.kind === 'autoPass' ? { notice: null } : {}),
        });
        this.#reconcile();
        return;
      }
      case 'error':
        if (event.error.code === 'RATE_LIMITED') {
          this.#update({ notice: this.#notice({ kind: 'rate', text: RATE_NOTICE }) });
        }
        return;
      case 'closed':
        if (event.final) {
          this.#update({ status: 'stopped', stop: stopReasonFor(event.code) ?? 'PROTOCOL', slowRetry: false, chatConnected: false, chatMessages: [], opening: false, drawing: false });
        } else {
          this.#update({ status: 'reconnecting', slowRetry: SLOW_RETRY_CODES.includes(event.code), chatConnected: false, chatMessages: [], opening: false, drawing: false });
        }
        return;
    }
  }

  /** Partida nova (outro `gameNo`): o histórico e a base das marcas da anterior não valem mais. */
  #syncGame(gameNo: number): void {
    const before = this.#history.gameNo;
    this.#history = forGame(this.#history, gameNo);
    if (before === null || before === gameNo) return;
    this.#base = null;
    this.#baseSeq = null;
    this.#seen = new Set();
    this.#spent = new Set();
    this.#desolated = new Set();
    this.#kept = NO_KEPT;
    this.#firstHealSeq = null;
  }

  /** A primeira cura passiva da partida: guarda o `seq` do `state` que a trouxe. */
  #noteHeal(state: StateMessage): void {
    if (this.#firstHealSeq !== null) return;
    if (state.events.some((event) => event.type === 'Healed' && event.source === 'DEFENSE' && event.amount > 0)) this.#firstHealSeq = state.seq;
  }

  #names(state: StateMessage, room: RoomMessage | null) {
    return roomNames(state.view.me, room?.seats ?? []);
  }

  /** Época nova: o rascunho e os agendamentos da anterior não valem mais. */
  #startEpoch(epoch: number): void {
    this.#epoch = epoch;
    this.#clearAutoPassRetry();
    if (this.#equipSteps.length > 0 || this.#draft.length > 0) this.#clearEquipDraft();
    this.#clearEquipTimer();
  }

  // -------------------------------------------------------------------------------------------
  // Automações

  /** Reavalia as três automações contra o `state` atual. Idempotente. */
  #reconcile(): void {
    if (this.#disposed) return;
    this.#update({});
    this.#reconcileEquip();
    this.#reconcileAutoPass();
  }

  /** Passe automático: sai assim que a janela abre, uma vez por época (spec §3.7). */
  #reconcileAutoPass(): void {
    const { state, legal, pending, status } = this.#snapshot;
    if (this.#disposed || !state || pending || this.#autoPassLost) return;
    if (status === 'reconnecting' || status === 'stopped') return;
    if (this.#autoPassEpoch === state.epoch || !isPassOnlyReaction(state.view, legal)) return;
    this.#autoPassEpoch = state.epoch;
    void this.#send(() => this.#connection.act({ type: 'PASS' }, { auto: true }), {
      voluntary: false,
      notice: { kind: 'autoPass', text: AUTO_PASS_NOTICE },
    }).then((outcome) => {
      if (outcome === 'rate') this.#retryAutoPassAfterRate(state.epoch);
    }).catch(noop);
  }

  /** Uma segunda tentativa dá tempo para o servidor repor o limite de mensagens. */
  #retryAutoPassAfterRate(epoch: number): void {
    if (this.#disposed || this.#epoch !== epoch || this.#autoPassRetryEpoch === epoch) return;
    this.#autoPassRetryEpoch = epoch;
    this.#autoPassRetryTimer = this.#deps.setTimer(() => {
      this.#autoPassRetryTimer = null;
      this.#autoPassEpoch = null;
      this.#reconcileAutoPass();
    }, AUTO_PASS_RETRY_MS);
  }

  #clearAutoPassRetry(): void {
    if (this.#autoPassRetryTimer === null) return;
    this.#deps.clearTimer(this.#autoPassRetryTimer);
    this.#autoPassRetryTimer = null;
  }

  /** Envio antecipado do Equipar: com ≥ 1 escolha, quando faltam 1500 ms, sem `auto` (spec §3.5). */
  #reconcileEquip(): void {
    this.#clearEquipTimer();
    const { state, legal, equipConfirmed } = this.#snapshot;
    // O prazo encurtado pelo giro do Slot vale aqui também: o envio antecipado sai 1500 ms antes do prazo de verdade.
    const deadline = liveDeadline(this.#snapshot);
    if (this.#disposed || !state || !deadline || deadline.kind !== 'EQUIP') return;
    if (!legal.some((a) => a.type === 'EQUIP')) return;
    const gates = {
      chosen: this.#draft.length + this.#specials.length,
      submitted: equipConfirmed !== 'none',
      sent: this.#equipAutoEpoch === state.epoch,
    };
    // Com tempo de sobra, `shouldAutoSendEquip` só diz se as outras condições valem.
    if (!shouldAutoSendEquip({ ...gates, remainingMs: 0 })) return;
    // O tempo de verdade até o prazo, sem o relógio parado da folga de cena (que mostra menos do que falta).
    const { kind, at, players } = deadline;
    const remainingMs = this.#connection.remainingMs({ kind, at, players });
    if (shouldAutoSendEquip({ ...gates, remainingMs })) {
      void this.#sendEquip().catch(noop);
      return;
    }
    this.#equipTimer = this.#deps.setTimer(() => {
      this.#equipTimer = null;
      void this.#sendEquip().catch(noop);
    }, remainingMs - EQUIP_AUTO_SEND_MS);
  }

  #clearEquipTimer(): void {
    if (this.#equipTimer === null) return;
    this.#deps.clearTimer(this.#equipTimer);
    this.#equipTimer = null;
  }

  /** Dá para montar agora: há `EQUIP` legal e esta página ainda não confirmou. */
  #canEquip(): boolean {
    const { legal, equipConfirmed } = this.#snapshot;
    return equipConfirmed === 'none' && legal.some((a) => a.type === 'EQUIP');
  }

  /**
   * Manda o rascunho completado pela regra do motor. É jogada voluntária (sem `auto`). Depois de uma
   * tentativa, o envio antecipado não se repete sozinho nesta época; o `Confirmar` continua valendo.
   */
  async #sendEquip(): Promise<void> {
    const { state, pending } = this.#snapshot;
    if (this.#disposed || !state || pending) return;
    const epoch = state.epoch;
    const action = equipAction(completeDraft(state.view, this.#draft), this.#specials);
    this.#clearEquipTimer();
    this.#equipAutoEpoch = epoch;
    this.#equipSentEpoch = epoch;
    let outcome: Outcome = 'skipped';
    try {
      outcome = await this.#send(() => this.#connection.act(action), { voluntary: true });
    } finally {
      // Sem `ok`, a `view` diz o que vale (`equipSubmitted`), e o rascunho volta a poder ser confirmado.
      if (outcome !== 'ok' && this.#equipSentEpoch === epoch) {
        this.#equipSentEpoch = null;
        if (!this.#disposed) this.#update({});
      }
    }
  }

  // -------------------------------------------------------------------------------------------

  /** Mostra o aviso e agenda o sumiço, trocando o prazo do anterior. */
  #notice(notice: Notice): Notice {
    this.#clearNoticeTimer();
    this.#noticeTimer = this.#deps.setTimer(() => {
      this.#noticeTimer = null;
      this.#update({ notice: null });
    }, NOTICE_MS);
    return notice;
  }

  #clearNoticeTimer(): void {
    if (this.#noticeTimer === null) return;
    this.#deps.clearTimer(this.#noticeTimer);
    this.#noticeTimer = null;
  }

  #confirmedFor(state: StateMessage | null): SessionSnapshot['equipConfirmed'] {
    if (state === null) return 'none';
    if (this.#equipSentEpoch === state.epoch) return 'thisPage';
    return state.view.self.equipSubmitted ? 'earlier' : 'none';
  }

  /** As marcas, no mesmo objeto enquanto a conta der o mesmo conjunto. */
  #marksFor(state: StateMessage | null): Marks {
    const view = state?.view ?? null;
    const cache = this.#marksCache;
    if (cache.view === view && cache.base === this.#base && cache.seen === this.#seen && cache.spent === this.#spent) {
      return cache.value;
    }
    const computed = view === null ? NO_MARKS : computeMarks(this.#base, view, this.#seen, this.#spent);
    const value = sameMarks(cache.value, computed) ? cache.value : computed;
    this.#marksCache = { view, base: this.#base, seen: this.#seen, spent: this.#spent, value };
    return value;
  }

  /** Acrescenta ao snapshot o que a sessão guarda por dentro. */
  #derive(snapshot: Omit<SessionSnapshot, Derived>): SessionSnapshot {
    return {
      ...snapshot,
      equipDraft: this.#draft,
      equipSpecials: this.#specials,
      equipConfirmed: this.#confirmedFor(snapshot.state),
      marks: this.#marksFor(snapshot.state),
      marksBaseSeq: this.#baseSeq,
      history: this.#history,
      desolated: this.#desolated,
      kept: this.#kept,
      firstHealSeq: this.#firstHealSeq,
      prefs: this.#prefs,
    };
  }

  /**
   * O único caminho de mudança: junta o `patch` (e o `me` da conexão) ao snapshot, recalcula os campos
   * derivados e avisa os ouvintes. Sem diferença, o snapshot continua sendo o mesmo objeto e ninguém é
   * avisado.
   */
  #update(patch: Partial<Omit<SessionSnapshot, Derived>>): void {
    const next = this.#derive({ ...this.#snapshot, ...patch, me: this.#connection.playerId });
    const changed = (Object.keys(next) as (keyof SessionSnapshot)[]).some((k) => next[k] !== this.#snapshot[k]);
    if (!changed) return;
    this.#snapshot = next;
    for (const listener of [...this.#listeners]) listener();
  }
}
