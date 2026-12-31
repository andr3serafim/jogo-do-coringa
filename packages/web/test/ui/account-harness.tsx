// A conta de mentira dos testes: um `AuthPort` com o banco em memória, o `AccountController` de verdade por cima dele e o provedor das telas.
import type { ReactNode } from 'react';
import { vi, type Mock } from 'vitest';
import { AccountController, type AuthPort, type FriendCalls, type GameRow } from '../../src/app/account.ts';
import { historyOf } from '../../src/app/history.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { PastGame } from '../../src/model/past-games.ts';
import type { Progress } from '../../src/model/progress.ts';
import { safeStore, type KeyValueStore } from '../../src/model/storage.ts';
import { AccountContext } from '../../src/ui/account-context.ts';

export const sessionOf = (id = 'u1', user_metadata: object = {}, email?: string): string =>
  JSON.stringify({ access_token: 't', user: { id, email, user_metadata } });

/** O que o banco responde a tudo, menos às partidas, quando a conta está bloqueada. */
export const blockedError = (): Error => Object.assign(new Error('esta conta está bloqueada'), { code: 'BLOCK' });

/** O que o banco responde às funções do painel a quem não administra. */
export const refusedError = (): Error => Object.assign(new Error('permissão negada'), { code: '42501' });

export type FakeAuth = { [K in keyof AuthPort]: Mock<AuthPort[K]> };

export interface AccountOptions {
  /** `false`: convidado. */
  signedIn?: boolean;
  data?: object;
  email?: string;
  store?: KeyValueStore;
  /** As partidas que já estão na conta, da mais nova para a mais velha. */
  games?: PastGame[];
  /** O que `my_progress` responde (padrão: nada que dê para mostrar). */
  progress?: unknown;
  /** O que `record_training` responde (padrão: o limite do dia já gasto). */
  training?: unknown;
  /** O que `my_wallet` e `turn_card` respondem (padrão: nada que dê para mostrar). */
  wallet?: unknown;
  turn?: unknown;
  /** O que `my_achievements` responde (padrão: desligadas). */
  achievements?: unknown;
  /** O que `wear` responde (padrão: o pedido vale, sobre o `worn` de `progress`). */
  wear?: unknown;
  /** O que `buy` responde (padrão: nada que dê para mostrar). */
  bought?: unknown;
  /** O que `my_mail`, `my_letters` e `take_gift` respondem (padrão: nenhuma carta). */
  mail?: unknown;
  letters?: unknown;
  taken?: unknown;
  /** O que as funções do painel respondem: a página, o histórico e a conta depois de uma ação (padrão: a recusa, como a qualquer pessoa). */
  players?: unknown;
  history?: unknown;
  changed?: unknown;
  /** O que as funções de amigos respondem, cada uma a sua (padrão: nulo, que é desligados). A que é função recebe os argumentos do pedido. */
  friends?: { [K in keyof FriendCalls]?: unknown };
  /** A conta está bloqueada: o banco recusa tudo dela, menos as partidas, sair e excluir. */
  blocked?: boolean;
}

export function fakeAccount({ signedIn = true, data = {}, email, store = safeStore(undefined).store, games = [], progress = null, training = { xp: 0 }, wallet = null, turn = null, achievements = null, wear, bought = null, mail = 0, letters = { letters: [], coins: null }, taken = letters, players, history, changed, friends = {}, blocked = false }: AccountOptions = {}) {
  if (signedIn) store.set(ACCOUNT_KEY, sessionOf('u1', data, email));
  /** As linhas da conta, da mais nova para a mais velha. */
  const rows: GameRow[] = games.map((game) => ({ id: game.id, data: game }));
  const reply = (value: unknown) => () => (blocked ? Promise.reject(blockedError()) : Promise.resolve(value));
  const adminReply = (value: unknown) => (value === undefined && !blocked ? () => Promise.reject(refusedError()) : reply(value));
  const drop = (keep: (row: GameRow) => boolean) => void rows.splice(0, rows.length, ...rows.filter(keep));
  /** O que a pessoa usa, como o banco o guarda. */
  let worn = (progress as Partial<Progress> | null)?.worn ?? { frame: null, title: null };
  const auth: FakeAuth = {
    signIn: vi.fn(() => Promise.resolve()),
    exchange: vi.fn(() => Promise.resolve(store.set(ACCOUNT_KEY, sessionOf('u1', data, email)))),
    signOut: vi.fn(() => Promise.resolve(store.remove(ACCOUNT_KEY))),
    deleteAccount: vi.fn(() => Promise.resolve(store.remove(ACCOUNT_KEY))),
    refresh: vi.fn(() => Promise.resolve()),
    updateData: vi.fn((patch: Record<string, unknown>) => {
      const { user } = JSON.parse(store.get(ACCOUNT_KEY)!) as { user: { id: string; user_metadata: object } };
      return Promise.resolve(store.set(ACCOUNT_KEY, sessionOf(user.id, { ...user.user_metadata, ...patch }, email)));
    }),
    listGames: vi.fn(() => Promise.resolve([...rows])),
    saveGame: vi.fn((_owner: string, game: PastGame) => {
      const known = rows.find((row) => row.id === game.id);
      if (known === undefined) rows.unshift({ id: game.id, data: game });
      else if (game.replay !== undefined && (known.data as PastGame).replay === undefined) known.data = game;
      return Promise.resolve();
    }),
    deleteGame: vi.fn((_owner: string, id: string) => Promise.resolve(drop((row) => row.id !== id))),
    clearGames: vi.fn(() => Promise.resolve(drop(() => false))),
    progress: vi.fn(reply(progress)),
    dismissLosses: vi.fn(() => (blocked ? Promise.reject(blockedError()) : Promise.resolve())),
    recordTraining: vi.fn(reply(training)),
    wallet: vi.fn(reply(wallet)),
    turnCard: vi.fn(reply(turn)),
    achievements: vi.fn(reply(achievements)),
    wear: vi.fn((slot, item) => reply(wear ?? (worn = { ...worn, [slot]: item }))()),
    buy: vi.fn(reply(bought)),
    mail: vi.fn(reply(mail)),
    letters: vi.fn(reply(letters)),
    takeGift: vi.fn(reply(taken)),
    adminPlayers: vi.fn(adminReply(players)),
    adminHistory: vi.fn(adminReply(history)),
    adminSend: vi.fn(adminReply(changed)),
    adminUndo: vi.fn(adminReply(changed)),
    adminBlock: vi.fn(adminReply(changed)),
    adminUnblock: vi.fn(adminReply(changed)),
    friends: vi.fn((call, args) => {
      const answer = friends[call];
      return reply(typeof answer === 'function' ? (answer as (sent: unknown) => unknown)(args) : (answer ?? null))();
    }),
  };
  const load = vi.fn(() => Promise.resolve(auth as AuthPort));
  const controller = new AccountController({ store, loadAuth: load, origin: 'https://jogo.test' });
  const wrapper = ({ children }: { children: ReactNode }) => <AccountContext value={controller}>{children}</AccountContext>;
  return { store, auth, load, controller, history: historyOf(controller), rows, saved: () => rows.map((row) => row.data as PastGame), wrapper };
}

/** Deixa as promessas em curso acabarem, sem depender dos relógios (que podem ser falsos). */
export async function flush(): Promise<void> {
  for (let i = 0; i < 40; i++) await Promise.resolve();
}
