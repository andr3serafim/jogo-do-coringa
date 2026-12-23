// O controlador da conta (desenho das contas, 2026-12-23): um só, criado no `App`, publica quem entrou às telas (`ui/account-context.ts`).
// Ao nascer só lê a sessão guardada; o cliente do Supabase chega quando a pessoa entra, sai, exclui a conta ou joga com um apelido novo.
// Nada do jogo espera por ele. Depois de toda operação, com sucesso ou falha, relê a sessão: o cliente pode tê-la apagado no meio (sessão
// vencida), e o evento `storage` não dispara na própria aba.
import { ACCOUNT_KEY, readAccount, type Account } from '../model/account.ts';
import { saveNickname, type KeyValueStore } from '../model/storage.ts';

/** O que o jogo usa do serviço de contas; cada chamada rejeita se der errado. */
export interface AuthPort {
  /** Leva a página ao Google, que volta a `redirectTo`. */
  signIn(redirectTo: string): Promise<void>;
  exchange(code: string): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
  setNickname(nickname: string): Promise<void>;
}

export interface AccountDeps {
  store: KeyValueStore;
  loadAuth: () => Promise<AuthPort>;
  origin: string;
}

export class AccountController {
  readonly #deps: AccountDeps;
  readonly #listeners = new Set<() => void>();
  #account: Account | null;
  #auth: Promise<AuthPort> | null = null;
  #finishing: { code: string; done: Promise<void> } | null = null;

  constructor(deps: AccountDeps) {
    this.#deps = deps;
    this.#account = readAccount(deps.store);
  }

  readonly getSnapshot = (): Account | null => this.#account;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };

  /** Acompanha o que outra aba fez na conta. `key: null` é o armazenamento inteiro apagado. */
  attach(target: Window): () => void {
    const onStorage = (event: StorageEvent) => {
      if (event.key === ACCOUNT_KEY || event.key === null) this.#refresh();
    };
    target.addEventListener('storage', onStorage);
    return () => target.removeEventListener('storage', onStorage);
  }

  signIn(): Promise<void> {
    return this.#run((auth) => auth.signIn(`${this.#deps.origin}/entrar`));
  }

  /** Troca o código da volta do Google pela sessão. O código serve uma vez: pedir de novo o mesmo devolve a mesma troca. */
  finish(code: string): Promise<void> {
    if (this.#finishing?.code !== code) this.#finishing = { code, done: this.#exchange(code) };
    return this.#finishing.done;
  }

  async #exchange(code: string): Promise<void> {
    await this.#run((auth) => auth.exchange(code));
    // O apelido da conta vale neste aparelho: é ele que os campos de jogar online mostram.
    if (this.#account?.nickname) saveNickname(this.#deps.store, this.#account.nickname);
  }

  /** Sai deste aparelho. Não falha: sem rede, a sessão some daqui do mesmo jeito. */
  async signOut(): Promise<void> {
    try {
      await this.#run((auth) => auth.signOut());
    } catch {
      this.#deps.store.remove(ACCOUNT_KEY);
      this.#refresh();
    }
  }

  deleteAccount(): Promise<void> {
    return this.#run((auth) => auth.deleteAccount());
  }

  /** O apelido com que a pessoa acabou de jogar fica na conta. Por melhor esforço: a partida não espera nem mostra a falha. */
  async keepNickname(nickname: string): Promise<void> {
    if (this.#account === null || this.#account.nickname === nickname) return;
    await this.#run((auth) => auth.setNickname(nickname)).catch(() => undefined);
  }

  async #run(action: (auth: AuthPort) => Promise<void>): Promise<void> {
    try {
      this.#auth ??= this.#deps.loadAuth();
      const auth = await this.#auth.catch((error: unknown) => {
        this.#auth = null;
        throw error;
      });
      await action(auth);
    } finally {
      this.#refresh();
    }
  }

  #refresh(): void {
    const next = readAccount(this.#deps.store);
    // O mesmo objeto enquanto nada muda: o `useSyncExternalStore` compara por identidade.
    if (JSON.stringify(next) === JSON.stringify(this.#account)) return;
    this.#account = next;
    for (const listener of this.#listeners) listener();
  }
}
