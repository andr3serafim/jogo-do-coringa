// O que o Início sabe do correio de quem está na conta: quantas cartas esperam e se a conta está bloqueada. Nada espera por ele, e nenhum pedido
// daqui rejeita. "Bloqueada" só escolhe o que aparece: quem recusa é o servidor, e a pessoa desbloqueada joga na primeira tentativa. As cartas em
// si são da tela (`app/letters.ts`), fora do JavaScript inicial.
import { BLOCKED_CODE, bankCode, type AccountController } from './account.ts';
import { limited } from './limited.ts';

export interface MailSnapshot {
  /** Quantas cartas estão por abrir, ou com um presente por pegar. `null`: ainda não se sabe. */
  count: number | null;
  blocked: boolean;
}

const EMPTY: MailSnapshot = { count: null, blocked: false };

export class MailStore {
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

  readonly getSnapshot = (): MailSnapshot => {
    this.#sync();
    return this.#snapshot;
  };

  /** Pergunta de novo. Sem resposta que sirva, fica o que já se sabia. */
  async refresh(): Promise<void> {
    const owner = this.#sync();
    if (owner === null) return;
    const turn = ++this.#asked;
    let next: MailSnapshot;
    try {
      const count = await limited(this.#controller.run((port) => port.mail()));
      if (!Number.isInteger(count) || (count as number) < 0) return;
      next = { count: count as number, blocked: false };
    } catch (error) {
      if (bankCode(error) !== BLOCKED_CODE) return;
      next = { count: null, blocked: true };
    }
    if (this.#sync() !== owner || turn < this.#answered) return;
    this.#answered = turn;
    this.#publish(next);
  }

  /** O que outra resposta contou: a do progresso, a do correio ou a do servidor do jogo. */
  noteBlock(blocked: boolean): void {
    if (this.#sync() === null || this.#snapshot.blocked === blocked) return;
    this.#note({ count: null, blocked });
  }

  /** O correio acabou de mostrar as cartas: o envelope já volta certo, antes da próxima resposta. */
  noteCount(count: number): void {
    if (this.#sync() !== null) this.#note({ count, blocked: false });
  }

  /** Vale mais que toda pergunta que já saiu. */
  #note(snapshot: MailSnapshot): void {
    this.#answered = ++this.#asked;
    this.#publish(snapshot);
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

  #publish(snapshot: MailSnapshot): void {
    this.#snapshot = snapshot;
    for (const listener of this.#listeners) listener();
  }
}

const stores = new WeakMap<AccountController, MailStore>();

/** O correio desta conta: um por controlador, que é um por página. */
export function mailOf(controller: AccountController): MailStore {
  const known = stores.get(controller) ?? new MailStore(controller);
  stores.set(controller, known);
  return known;
}
