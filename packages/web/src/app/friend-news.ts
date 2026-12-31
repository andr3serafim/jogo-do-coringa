// O que o Início sabe dos amigos de quem está na conta: quantos pedidos esperam. Nada espera por ele, e nenhum pedido daqui rejeita. A lista em si é das
// telas (`app/friends.ts`), fora do JavaScript inicial.
import { isCount } from '../model/progress.ts';
import { isRecord } from '../model/storage.ts';
import type { AccountController } from './account.ts';
import { limited } from './limited.ts';

export interface FriendNewsSnapshot {
  /** Quantos pedidos de amizade esperam resposta. `null`: ainda não se sabe, ou os amigos estão desligados. */
  requests: number | null;
}

const EMPTY: FriendNewsSnapshot = { requests: null };

export class FriendNews {
  readonly #controller: AccountController;
  readonly #listeners = new Set<() => void>();
  #snapshot = EMPTY;
  #owner: string | null = null;
  /** O número da última pergunta que saiu, e o da mais nova que já se resolveu. */
  #asked = 0;
  #answered = 0;

  constructor(controller: AccountController) {
    this.#controller = controller;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };

  readonly getSnapshot = (): FriendNewsSnapshot => {
    this.#sync();
    return this.#snapshot;
  };

  /** Pergunta de novo. Sem resposta que sirva, fica o que já se sabia. */
  async refresh(): Promise<void> {
    const owner = this.#sync();
    if (owner === null) return;
    const turn = ++this.#asked;
    let requests: number | null;
    try {
      const news = await limited(this.#controller.run((port) => port.friends('friend_news', {})));
      if (news === null) requests = null;
      else if (isRecord(news) && isCount(news.requests)) requests = news.requests;
      else return;
    } catch {
      return;
    }
    if (this.#sync() !== owner || turn < this.#answered) return;
    this.#answered = turn;
    this.#publish({ requests });
  }

  /** A tela dos amigos acabou de receber a lista: o medalhão já volta certo. Vale mais que toda pergunta que já saiu. */
  noteRequests(requests: number): void {
    if (this.#sync() === null) return;
    this.#answered = ++this.#asked;
    this.#publish({ requests });
  }

  /** Quem está na conta agora. Se mudou, o que está na memória era de outra pessoa e sai. */
  #sync(): string | null {
    const id = this.#controller.getSnapshot()?.id ?? null;
    if (id !== this.#owner) {
      this.#owner = id;
      this.#snapshot = EMPTY;
    }
    return id;
  }

  #publish(snapshot: FriendNewsSnapshot): void {
    this.#snapshot = snapshot;
    for (const listener of this.#listeners) listener();
  }
}

const stores = new WeakMap<AccountController, FriendNews>();

/** As novidades desta conta: uma por controlador, que é um por página. */
export function friendNewsOf(controller: AccountController): FriendNews {
  const known = stores.get(controller) ?? new FriendNews(controller);
  stores.set(controller, known);
  return known;
}
