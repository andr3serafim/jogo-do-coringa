// O vigia das novidades dos amigos: pergunta ao banco de tempos em tempos com uma tela de menu aberta, confere com o servidor do jogo se a sala de cada
// convite ainda espera e escreve no quadro (`app/friend-news.ts`). Nada espera por ele, e nenhum pedido daqui rejeita. Entra sob demanda.
import { readNews, type News } from '../model/invites.ts';
import { isRecord, loadSeat, type KeyValueStore } from '../model/storage.ts';
import type { AccountController, FriendCalls } from './account.ts';
import { friendNewsOf, NO_FRIEND_NEWS, type FriendNews, type FriendNewsSnapshot } from './friend-news.ts';
import { askFriends } from './friends.ts';
import { roomOf, stillWaits, type Standing } from './invite-room.ts';
import type { RoomApi } from './room-api.ts';

/** De quanto em quanto tempo se pergunta com a aba à vista; e depois de quanto tempo sem toque nem tecla isso vira o quê. */
export const PACE_MS = 20_000;
export const REST_AFTER_MS = 600_000;
export const REST_MS = 60_000;
/** A pergunta que outra tela acabou de fazer serve também a esta. */
const SAME_MS = 1_000;

/** Quanto esperar antes de cada tentativa de dizer a quem chamou que a pessoa chegou. */
const ARRIVE_WAITS_MS: readonly number[] = [0, 2_000, 5_000];

/** O que o banco diz; sem saber, nada. */
type Told = Omit<FriendNewsSnapshot, 'arrived'>;

/** O que se usa para saber da sala de um convite. */
export interface Place {
  api: RoomApi;
  store: KeyValueStore;
}

const RESULTS = ['SENT', 'OK', 'GONE'] as const;
type InviteCall = 'invite_friend' | 'accept_invite' | 'dismiss_invite' | 'undo_invite';
/** O que o banco fez. `off`: os amigos estão desligados. `null`: sem resposta, e ele pode ter feito o que se pediu. */
export type InviteOutcome = (typeof RESULTS)[number] | 'off' | null;

export class FriendWatch {
  readonly #controller: AccountController;
  readonly #board: FriendNews;
  /** O que o banco disse por último, com os convites de toda sala. */
  #told: Told = NO_FRIEND_NEWS;
  #owner: string | null = null;
  /** O número da última pergunta que saiu, e o da mais nova que já se resolveu. */
  #asked = 0;
  #answered = 0;
  /** O número da última vez que a lista dos amigos contou os pedidos. */
  #counted = 0;
  #askedAt = -Infinity;
  /** A última pergunta, no ar ou já respondida. */
  #asking: Promise<void> = Promise.resolve();
  #place: Place | null = null;
  /** O que se soube da sala de cada convite, desde que a pessoa voltou às telas de menu. `null`: perguntando. */
  #rooms = new Map<string, Standing | null>();
  /** Os que a pessoa já respondeu nesta página: uma resposta que saiu antes não os traz de volta. */
  #hidden = new Set<string>();

  constructor(controller: AccountController) {
    this.#controller = controller;
    this.#board = friendNewsOf(controller);
  }

  /** Pergunta de novo. Sem resposta que sirva, fica o que já se sabia. */
  refresh(): Promise<void> {
    return (this.#asking = this.#refresh());
  }

  async #refresh(): Promise<void> {
    const owner = this.#sync();
    if (owner === null) return;
    const turn = ++this.#asked;
    this.#askedAt = Date.now();
    const answer = await askFriends(this.#controller, 'friend_news', {});
    const told: Told | null = answer === 'off' ? NO_FRIEND_NEWS : readNews(answer);
    if (told === null || this.#sync() !== owner || turn < this.#answered) return;
    this.#answered = turn;
    // A lista contou os pedidos depois de esta pergunta sair; dos convites ela não fala, e os daqui servem.
    this.#take(turn < this.#counted ? { ...told, requests: this.#told.requests } : told);
  }

  /** O mesmo; se alguém acabou de perguntar, é aquela resposta que serve. */
  ask(): Promise<void> {
    return Date.now() - this.#askedAt >= SAME_MS ? this.refresh() : this.#asking;
  }

  /** A tela dos amigos acabou de receber a lista: o medalhão já volta certo. Só na contagem vale mais que toda pergunta que já saiu. */
  noteRequests(requests: number): void {
    if (this.#sync() === null) return;
    this.#counted = ++this.#asked;
    this.#take({ ...this.#told, requests });
  }

  /** As funções do convite. A resposta já acerta o quadro, e vale mais que toda pergunta que já saiu: ela pode ter lido o banco antes. */
  async send<K extends InviteCall>(call: K, args: FriendCalls[K]): Promise<InviteOutcome> {
    const answer = await askFriends(this.#controller, call, args);
    if (answer === 'off') return 'off';
    if (!isRecord(answer)) return null;
    const news: News | null = readNews(answer.news);
    const result = RESULTS.find((known) => known === answer.result);
    if (news === null || result === undefined) return null;
    if (this.#sync() !== null) this.#note(news);
    return result;
  }

  /** "Agora não", ou "já vi" de quem mandou. Some da tela na hora, e não volta nesta página mesmo que o pedido não chegue. */
  async dismiss(invite: string): Promise<void> {
    this.#sync();
    this.#hidden.add(invite);
    this.#publish();
    await this.send('dismiss_invite', { invite });
  }

  /**
   * A pessoa sentou numa sala, com estas outras dentro. Se há um convite de uma delas para ali, quem chamou fica sabendo, tenha a pessoa vindo pelo aviso ou
   * pelo link. Só se chama com o assento garantido: "Caio aceitou!" nunca mente.
   */
  async arrive(room: string, others: readonly string[]): Promise<void> {
    await this.ask();
    const owner = this.#sync();
    const invite = this.#told.invites.find((each) => each.room === room && others.includes(each.host));
    if (invite === undefined) return;
    for (const ms of ARRIVE_WAITS_MS) {
      if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms));
      if (this.#sync() !== owner || (await this.send('accept_invite', { invite: invite.id })) !== null) return;
    }
  }

  /**
   * A pessoa está numa tela de menu: pergunta agora, de tempos em tempos com a aba à vista, e ao voltar para ela. O que já se sabia das salas se esquece,
   * porque ela pode estar voltando de uma partida. Devolve como parar.
   */
  watch(place: Place): () => void {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let touchedAt = Date.now();
    const rested = () => Date.now() - touchedAt >= REST_AFTER_MS;
    const ask = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      void this.ask();
      timer = setTimeout(ask, rested() ? REST_MS : PACE_MS);
    };
    const touch = () => {
      const back = rested();
      touchedAt = Date.now();
      if (back) ask();
    };
    this.#sync();
    this.#place = place;
    this.#rooms = new Map();
    this.#look();
    ask();
    document.addEventListener('visibilitychange', ask);
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', ask);
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
      this.#place = null;
    };
  }

  /** Quem está na conta agora. Se mudou, o que está na memória era de outra pessoa e sai. */
  #sync(): string | null {
    const id = this.#board.sync();
    if (id !== this.#owner) {
      this.#owner = id;
      this.#told = NO_FRIEND_NEWS;
      this.#rooms = new Map();
      this.#hidden = new Set();
    }
    return id;
  }

  #note(told: Told): void {
    this.#answered = ++this.#asked;
    this.#take(told);
  }

  #take(told: Told): void {
    this.#told = told;
    this.#look();
  }

  /** Pergunta pela sala de cada convite que ainda não se conferiu, e mostra o que já dá. */
  #look(): void {
    const { invites, mine } = this.#told;
    const place = this.#place;
    if (place !== null) {
      const seated = (room: string) => loadSeat(place.store, room) !== null;
      for (const invite of invites) void this.#check(invite.id, () => roomOf(place.api, invite, seated(invite.room)));
      for (const sent of mine) {
        if (sent.accepted && !sent.seen && seated(sent.room)) void this.#check(sent.id, () => stillWaits(place.api, sent));
      }
    }
    this.#publish();
  }

  async #check(invite: string, ask: () => Promise<Standing>): Promise<void> {
    const rooms = this.#rooms;
    if (rooms.has(invite) || this.#hidden.has(invite)) return;
    rooms.set(invite, null);
    const standing = await ask();
    this.#sync();
    // Trocou a conta, ou a pessoa saiu do menu e voltou: outra conferência já está no ar.
    if (rooms !== this.#rooms) return;
    rooms.set(invite, standing);
    if (standing === 'closed') return this.dismiss(invite);
    this.#publish();
    // Não se sabe se a sala de quem aceitou espera: a próxima resposta do banco pergunta de novo.
    if (standing === 'unknown' && this.#told.mine.some(({ id }) => id === invite)) rooms.delete(invite);
  }

  #publish(): void {
    const { requests, invites, mine } = this.#told;
    const stands = ({ id }: { id: string }, ...known: Standing[]) => !this.#hidden.has(id) && known.includes(this.#rooms.get(id) ?? 'closed');
    this.#board.publish({
      requests,
      invites: invites.filter((invite) => stands(invite, 'open', 'unknown')),
      mine,
      arrived: mine.find((sent) => stands(sent, 'open')) ?? null,
    });
  }
}

const watches = new WeakMap<AccountController, FriendWatch>();

/** O vigia desta conta: um por controlador, como o quadro. */
export function friendWatchOf(controller: AccountController): FriendWatch {
  const known = watches.get(controller) ?? new FriendWatch(controller);
  watches.set(controller, known);
  return known;
}
