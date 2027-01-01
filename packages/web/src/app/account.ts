// O controlador da conta (desenho das contas, 2026-12-23): um só, criado no `App`, publica quem entrou às telas (`ui/account-context.ts`).
// Ao nascer só lê a sessão guardada, e o menu já abre com as escolhas da conta. Com alguém na conta, o cliente do Supabase chega logo depois
// (`sync`), para trazer o que mudou em outro aparelho; para o convidado, só se ele entrar.
// Nada do jogo espera por ele. Depois de toda operação, com sucesso ou falha, relê a sessão: o cliente pode tê-la apagado no meio (sessão
// vencida), e o evento `storage` não dispara na própria aba.
import { LIMITS } from '@coringa/protocol';
import { ACCOUNT_KEY, heldData, holdData, readAccount, readLogin, releaseData, SAVED_PREFIX, type Account } from '../model/account.ts';
import type { Draft } from '../model/admin.ts';
import type { TrainingLevel } from '../model/local-room.ts';
import type { PastGame } from '../model/past-games.ts';
import type { Worn } from '../model/progress.ts';
import { browserChoices, type Choices, type KeyValueStore } from '../model/storage.ts';

/** Uma partida como o banco a devolve: `data` ainda por validar. */
export interface GameRow {
  id: string;
  data: unknown;
}

/** O que se troca na coleção: a moldura ou o título. */
export type WearSlot = keyof Worn;

/** As funções de amigos do banco, com o que cada uma pede. As respostas vêm por validar (`model/friends.ts`), e a nula é que estão desligadas. */
export interface FriendCalls {
  my_friends: Record<never, never>;
  friend_news: Record<never, never>;
  new_friend_code: Record<never, never>;
  set_doors: { nickname: boolean; queue: boolean };
  /** `handle`: um código ou um apelido inteiro, como foi digitado. */
  find_friend: { handle: string };
  ask_friend: { handle: string };
  answer_friend: { request: string; accept: boolean };
  cancel_request: { request: string };
  remove_friend: { friendship: string };
  /** O id da amizade ou o do pedido que chegou. */
  bar_friend: { id: string };
  unbar: { id: string };
  /** Nulo: o próprio perfil, como os amigos o veem. */
  friend_profile: { friendship: string | null };
  /** O que o fim daquela partida mostra, e o toque no botão dele. */
  game_friend: { room: string; game_no: number };
  ask_rival: { room: string; game_no: number };
  /** O convite para uma partida (`app/challenge-friend.ts`): a sala já existe quando ele sai. */
  invite_friend: { friendship: string; room: string; hp: number };
  accept_invite: { invite: string };
  /** De quem recebeu, "Agora não"; de quem mandou, já viu que o amigo chegou. */
  dismiss_invite: { invite: string };
  undo_invite: { invite: string };
}

/** O que o jogo usa do serviço de contas; cada chamada rejeita se der errado. */
export interface AuthPort {
  /** Leva a página ao Google, que volta a `redirectTo`. */
  signIn(redirectTo: string): Promise<void>;
  exchange(code: string): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
  /** Traz da conta o que mudou em outro aparelho. */
  refresh(): Promise<void>;
  /** Junta `data` aos dados da pessoa, sem mexer nas outras chaves. */
  updateData(data: Record<string, unknown>): Promise<void>;
  /** As partidas de `owner`, da mais nova para a mais velha. */
  listGames(owner: string): Promise<GameRow[]>;
  /** Grava a partida; se ela já está lá sem replay e esta o tem, completa a linha. Repetir não duplica. */
  saveGame(owner: string, game: PastGame): Promise<void>;
  deleteGame(owner: string, id: string): Promise<void>;
  clearGames(owner: string): Promise<void>;
  /** O nível, o XP e as últimas partidas de quem está na conta, ainda por validar (`model/progress.ts`). */
  progress(): Promise<unknown>;
  /** A pessoa viu o que perdeu ao sair, até a hora `until`, que vai como veio do banco. */
  dismissLosses(until: string): Promise<void>;
  /** A vitória no treino `id`, contra o bot de `level`. Repetir o mesmo `id` não paga de novo. A resposta vem por validar (`model/progress.ts`). */
  recordTraining(id: string, level: TrainingLevel): Promise<unknown>;
  /** Os guizos, a mochila e a Carta do dia de quem está na conta, ainda por validar (`model/wallet.ts`). */
  wallet(): Promise<unknown>;
  /** Vira a Carta do dia de número `card`. Repetir o mesmo número não vira outra. A resposta vem por validar (`model/wallet.ts`). */
  turnCard(card: number): Promise<unknown>;
  /** As conquistas de quem está na conta, ainda por validar (`model/achievements.ts`). Nula: desligadas. */
  achievements(): Promise<unknown>;
  /** Passa a usar `item` no lugar `slot`; `null` tira o que havia. A resposta é o que a pessoa usa agora, por validar: o banco não troca pelo que não é dela. */
  wear(slot: WearSlot, item: string | null): Promise<unknown>;
  /** Compra `item`; `price` é o preço que a pessoa viu, e o banco recusa se já é outro. Repetir não cobra de novo. A resposta vem por validar (`app/shop.ts`). */
  buy(item: string, price: number): Promise<unknown>;
  /** Quantas cartas do correio estão por abrir, ou com um presente por pegar, ainda por validar (`app/mail.ts`). */
  mail(): Promise<unknown>;
  /** As cartas do correio, que com isso ficam lidas, ainda por validar (`model/mail.ts`). */
  letters(): Promise<unknown>;
  /** Pega o presente da carta `letter`. Repetir não paga de novo. A resposta são as cartas de agora, por validar (`model/mail.ts`). */
  takeGift(letter: string): Promise<unknown>;
  // O painel: o banco recusa os seis a quem não administra. As respostas vêm por validar (`model/admin.ts`), e quem os chama é `app/admin.ts`.
  /** As contas da página `page`, a partir de 1. */
  adminPlayers(page: number): Promise<unknown>;
  adminHistory(): Promise<unknown>;
  /** Manda a carta. Os quatro que escrevem devolvem a conta como ficou, e repeti-los não faz de novo. */
  adminSend(player: string, letter: Draft): Promise<unknown>;
  adminUndo(letter: string): Promise<unknown>;
  adminBlock(player: string, reason: string): Promise<unknown>;
  adminUnblock(player: string): Promise<unknown>;
  /** Uma porta só para as funções de amigos. Quem as chama é `app/friends.ts`. */
  friends<K extends keyof FriendCalls>(call: K, args: FriendCalls[K]): Promise<unknown>;
}

/** O código com que o banco recusa tudo de uma conta bloqueada. */
export const BLOCKED_CODE = 'BLOCK';

/** O código do erro do banco (`BLOCK`, `42501`, `55000`); `null` se o pedido nem chegou a ele. */
export function bankCode(error: unknown): string | null {
  const code = (error as { code?: unknown } | null | undefined)?.code;
  return typeof code === 'string' ? code : null;
}

/** Com menos que isto pela frente, o login é renovado antes de ir. */
const LOGIN_MARGIN_MS = 60_000;
/** O quanto a pessoa espera pela renovação antes de criar a sala, entrar ou buscar. */
const LOGIN_WAIT_MS = 2_000;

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
  #unsaved = false;
  #saving: Promise<void> = Promise.resolve();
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
    return this.run((auth) => auth.signIn(`${this.#deps.origin}/entrar`));
  }

  /** Troca o código da volta do Google pela sessão. O código serve uma vez: pedir de novo o mesmo devolve a mesma troca. */
  finish(code: string): Promise<void> {
    if (this.#finishing?.code !== code) this.#finishing = { code, done: this.#exchange(code) };
    return this.#finishing.done;
  }

  async #exchange(code: string): Promise<void> {
    await this.run((auth) => auth.exchange(code));
    // A conta nova começa com as escolhas que a pessoa já tinha neste navegador. Entrar não espera por isso.
    void this.keep({});
  }

  /**
   * Ao abrir o jogo com alguém na conta: traz as escolhas feitas em outro aparelho e, se a conta ainda não tem nenhuma, leva as deste navegador.
   * Sem rede, valem as da última vez, e nada sobe: a conta pode ter escolhas que este aparelho ainda não viu.
   */
  async sync(): Promise<void> {
    if (this.#account === null) return;
    try {
      await this.run((auth) => auth.refresh());
    } catch {
      return;
    }
    await this.keep({});
  }

  /** Sai deste aparelho. Não falha: sem rede, a sessão some daqui do mesmo jeito. */
  async signOut(): Promise<void> {
    try {
      await this.run((auth) => auth.signOut());
    } catch {
      this.#deps.store.remove(ACCOUNT_KEY);
      this.#refresh();
    }
  }

  deleteAccount(): Promise<void> {
    return this.run((auth) => auth.deleteAccount());
  }

  /**
   * O login que vai ao servidor do jogo, ou `null` para o convidado. Nunca rejeita, e não segura a pessoa: se a renovação falhar ou demorar, vai
   * o que há, e o servidor, que tem a hora certa, decide. Com um que não vale, joga-se como convidado.
   */
  readonly login = async (): Promise<string | null> => {
    if (this.#account === null) return null;
    const { store } = this.#deps;
    if ((readLogin(store)?.expiresAt ?? 0) - Date.now() <= LOGIN_MARGIN_MS) {
      const renewed = this.run((auth) => auth.refresh()).catch(() => undefined);
      await Promise.race([renewed, new Promise((resolve) => setTimeout(resolve, LOGIN_WAIT_MS))]);
    }
    const token = readLogin(store)?.token ?? null;
    return token === null || token.length > LIMITS.loginBytes ? null : token;
  };

  /** A última mudança de quem está na conta não chegou a ela: vale só até fechar a página. */
  readonly unsaved = (): boolean => this.#unsaved && this.#account !== null && heldData(this.#deps.store, this.#account.id) !== null;

  /**
   * Guarda as escolhas na conta: o apelido, o tema, o som, o deck, o Coringa… Valem na hora, antes de o banco responder. Os envios vão um por
   * vez, cada um com tudo o que ainda não chegou: uma barra arrastada não vira dezenas de pedidos, e o que falhou vai junto no próximo. Sem
   * conta não faz nada.
   */
  keep(choices: Choices): Promise<void> {
    const owner = this.#account;
    if (owner === null) return Promise.resolve();
    const { store } = this.#deps;
    const { nickname, ...rest } = Object.keys(owner.saved).length === 0 ? { ...browserChoices(store), ...choices } : choices;
    const data: Record<string, unknown> = {};
    if (nickname !== undefined && nickname !== owner.nickname) data.apelido = nickname;
    for (const [key, value] of Object.entries(rest)) {
      if (JSON.stringify(value) !== JSON.stringify(owner.saved[key])) data[SAVED_PREFIX + key] = value;
    }
    if (Object.keys(data).length > 0) holdData(store, owner.id, data);
    else if (heldData(store, owner.id) === null) return Promise.resolve();
    this.#setUnsaved(false);
    this.#refresh();
    this.#saving = this.#saving.then(() => this.#send(owner.id));
    return this.#saving;
  }

  async #send(owner: string): Promise<void> {
    const { store } = this.#deps;
    const mine = () => (this.#account?.id === owner ? heldData(store, owner) : null);
    if (mine() === null) return;
    try {
      await this.run(async (auth) => {
        const data = mine();
        if (data === null) return;
        await auth.updateData(data);
        releaseData(store, owner, data);
      });
      this.#setUnsaved(false);
    } catch {
      if (mine() !== null) this.#setUnsaved(true);
    }
  }

  #setUnsaved(unsaved: boolean): void {
    if (this.#unsaved === unsaved) return;
    this.#unsaved = unsaved;
    for (const listener of this.#listeners) listener();
  }

  /** Faz um pedido com o cliente da conta, que chega aqui se ainda não chegou. */
  async run<T>(action: (auth: AuthPort) => Promise<T>): Promise<T> {
    try {
      this.#auth ??= this.#deps.loadAuth();
      const auth = await this.#auth.catch((error: unknown) => {
        this.#auth = null;
        throw error;
      });
      return await action(auth);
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
