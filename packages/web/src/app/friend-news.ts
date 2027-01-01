// O quadro das novidades dos amigos, que as telas de menu leem: quantos pedidos esperam, os convites para uma partida e quem aceitou o da pessoa. Quem
// pergunta ao banco e escreve aqui é o vigia (`app/friend-watch.ts`), que fica fora do JavaScript inicial.
import type { Invite, SentInvite } from '../model/invites.ts';
import type { AccountController } from './account.ts';

export interface FriendNewsSnapshot {
  /** Quantos pedidos de amizade esperam resposta. `null`: ainda não se sabe, ou os amigos estão desligados. */
  requests: number | null;
  /** Os convites por responder, o mais novo primeiro. Só os de sala que ainda espera. */
  invites: Invite[];
  /** Os que a pessoa mandou. */
  mine: SentInvite[];
  /** O dela que um amigo aceitou, se a sala ainda espera e o assento está neste aparelho. */
  arrived: SentInvite | null;
}

export const NO_FRIEND_NEWS: FriendNewsSnapshot = { requests: null, invites: [], mine: [], arrived: null };

export class FriendNews {
  readonly #controller: AccountController;
  readonly #listeners = new Set<() => void>();
  #snapshot = NO_FRIEND_NEWS;
  #owner: string | null = null;

  constructor(controller: AccountController) {
    this.#controller = controller;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };

  readonly getSnapshot = (): FriendNewsSnapshot => {
    this.sync();
    return this.#snapshot;
  };

  /** Quem está na conta agora. Se mudou, o que está no quadro era de outra pessoa e sai. */
  sync(): string | null {
    const id = this.#controller.getSnapshot()?.id ?? null;
    if (id !== this.#owner) {
      this.#owner = id;
      this.#snapshot = NO_FRIEND_NEWS;
    }
    return id;
  }

  /** Sem novidade, segue o mesmo objeto, e ninguém redesenha. */
  publish(snapshot: FriendNewsSnapshot): void {
    if (JSON.stringify(snapshot) === JSON.stringify(this.#snapshot)) return;
    this.#snapshot = snapshot;
    for (const listener of this.#listeners) listener();
  }
}

const stores = new WeakMap<AccountController, FriendNews>();

/** O quadro desta conta: um por controlador, que é um por página. */
export function friendNewsOf(controller: AccountController): FriendNews {
  const known = stores.get(controller) ?? new FriendNews(controller);
  stores.set(controller, known);
  return known;
}
