// As partidas anteriores da conta (desenho das contas, 2026-12-23, §4.2): grava, lista e apaga no banco, e guarda na memória da página as
// jogadas nela e a última lista lida. A mesa não espera por nada daqui: `record` e `attach` respondem na hora, e a gravação segue sozinha.
// O dono é quem está na conta quando a partida acaba; trocar ou sair da conta esvazia a memória. Só as telas sob demanda importam este módulo.
import type { Replay } from '@coringa/engine';
import { parsePastGame, type PastGame } from '../model/past-games.ts';
import type { AccountController, AuthPort } from './account.ts';

/** As tentativas de gravar: na hora, e depois destas esperas (ms). */
export const SAVE_DELAYS_MS = [0, 2_000, 5_000];
/** Passando disto, um pedido conta como falho: a rede pendurada não prende a fila nem a tela da lista. */
export const REQUEST_LIMIT_MS = 10_000;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** `request`, ou a rejeição se ele passar do limite. */
function limited<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('sem resposta do banco')), REQUEST_LIMIT_MS);
    request.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/** A partida como ela volta do banco, ou `null` se a forma está errada. */
const asStored = (game: unknown): PastGame | null => parsePastGame(JSON.parse(JSON.stringify(game)));

export class GameHistory {
  readonly #controller: AccountController;
  readonly #listeners = new Set<() => void>();
  readonly #played = new Map<string, PastGame>();
  readonly #failed = new Set<string>();
  #listed: PastGame[] = [];
  #owner: string | null = null;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(controller: AccountController) {
    this.#controller = controller;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };

  /** As três tentativas de guardar a partida falharam. */
  failed(id: string): boolean {
    return this.#failed.has(id);
  }

  /** Guarda a partida que acabou. Devolve-a na hora, como ficou; `null` sem conta ou com a forma errada. */
  record(game: PastGame): PastGame | null {
    if (this.#sync() === null) return null;
    const known = this.peek(game.id);
    // A volta a uma sala terminada: a partida já está aqui, talvez com o replay.
    if (known !== null) return known;
    return this.#keep(asStored(game));
  }

  /** Acrescenta o replay, que online chega depois. `null` se a partida não está mais na memória (a conta trocou). */
  attach(id: string, replay: Replay): PastGame | null {
    this.#sync();
    const game = this.peek(id);
    if (game === null || game.replay !== undefined) return game;
    const next = asStored({ ...game, replay });
    return next?.replay === undefined ? game : this.#keep(next);
  }

  /** A partida, se está na memória da página. */
  peek(id: string): PastGame | null {
    this.#sync();
    return this.#played.get(id) ?? this.#listed.find((game) => game.id === id) ?? null;
  }

  /** As partidas da conta, da mais nova para a mais velha. Rejeita sem conexão. A linha de forma errada sai, e as boas ficam. */
  async list(): Promise<PastGame[]> {
    const rows = await this.#ask((port, owner) => port.listGames(owner));
    // O `id` é o da linha: é por ele que se apaga.
    this.#listed = rows.map(({ id, data }) => parsePastGame(typeof data === 'object' ? { ...data, id } : null)).filter((game) => game !== null);
    return this.#listed;
  }

  async find(id: string): Promise<PastGame | null> {
    return this.peek(id) ?? (await this.list()).find((game) => game.id === id) ?? null;
  }

  async remove(id: string): Promise<void> {
    // Fora da memória antes do pedido: uma gravação que ainda esperava desiste dela.
    this.#played.delete(id);
    await this.#ask((port, owner) => port.deleteGame(owner, id));
    this.#listed = this.#listed.filter((game) => game.id !== id);
  }

  async clear(): Promise<void> {
    this.#played.clear();
    await this.#ask((port, owner) => port.clearGames(owner));
    this.#listed = [];
  }

  /** Quem está na conta agora. Se mudou, a memória era de outra pessoa e sai. */
  #sync(): string | null {
    const id = this.#controller.getSnapshot()?.id ?? null;
    if (id !== this.#owner) {
      this.#owner = id;
      this.#played.clear();
      this.#failed.clear();
      this.#listed = [];
    }
    return id;
  }

  #keep(game: PastGame | null): PastGame | null {
    if (game === null) return null;
    this.#played.set(game.id, game);
    void this.#save(game.id);
    return game;
  }

  async #save(id: string): Promise<void> {
    const owner = this.#owner;
    const current = () => (this.#sync() === owner ? this.#played.get(id) : undefined);
    for (const delay of SAVE_DELAYS_MS) {
      // A espera fica fora da fila: a lista não fica presa atrás dela.
      if (delay > 0) await wait(delay);
      if (current() === undefined) return;
      try {
        await this.#ask(async (port, asked) => {
          const game = current();
          if (game !== undefined) await port.saveGame(asked, game);
        });
        this.#mark(id, false);
        return;
      } catch {
        // Tenta de novo, até acabarem as esperas.
      }
    }
    if (current() !== undefined) this.#mark(id, true);
  }

  #mark(id: string, failed: boolean): void {
    if (this.#failed.has(id) === failed) return;
    if (failed) this.#failed.add(id);
    else this.#failed.delete(id);
    for (const listener of this.#listeners) listener();
  }

  /** Um pedido por vez, na ordem: a lista vem depois da partida que acabou de ser gravada. Rejeita se a conta trocou no caminho. */
  #ask<T>(action: (port: AuthPort, owner: string) => Promise<T>): Promise<T> {
    const owner = this.#sync();
    const same = () => {
      if (owner === null || this.#sync() !== owner) throw new Error('a conta mudou');
      return owner;
    };
    const run = this.#queue.then(async () => {
      same();
      const result = await limited(this.#controller.run((port) => action(port, same())));
      same();
      return result;
    });
    this.#queue = run.catch(() => undefined);
    return run;
  }
}

const histories = new WeakMap<AccountController, GameHistory>();

/** O histórico desta conta: um por controlador, que é um por página. */
export function historyOf(controller: AccountController): GameHistory {
  const known = histories.get(controller) ?? new GameHistory(controller);
  histories.set(controller, known);
  return known;
}
