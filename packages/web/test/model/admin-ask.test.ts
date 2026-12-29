// @vitest-environment jsdom
// Os pedidos do painel: nenhum rejeita nem espera para sempre, a recusa se distingue da falta de resposta, e nada é feito em nome de outra conta.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountController, AuthPort } from '../../src/app/account.ts';
import { askDeed, askHistory, askPlayers, type Deed } from '../../src/app/admin.ts';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { KeyValueStore } from '../../src/model/storage.ts';
import { fourPeriods, pageOf, ZE } from '../admin-fixtures.ts';
import { fakeAccount, flush, sessionOf } from '../ui/account-harness.tsx';

/** Outra aba entrou com outra conta. */
const enter = (keys: KeyValueStore, controller: AccountController, id: string) => {
  const detach = controller.attach(window);
  keys.set(ACCOUNT_KEY, sessionOf(id));
  window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
  detach();
};
const refusal = (code?: string): Error => Object.assign(new Error('não'), code === undefined ? {} : { code });

const LETTER = { id: 'c9', body: 'Oi', coins: 100, items: { ovo: 1 } } as const;
const SEND: Deed = { kind: 'send', player: 'p1', letter: LETTER };

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('os pedidos do painel', () => {
  it('a página pedida e o histórico, já conferidos', async () => {
    const { controller, auth } = fakeAccount({ players: pageOf(), history: fourPeriods() });
    expect(await askPlayers(controller, 3)).toEqual({ kind: 'done', value: pageOf() });
    expect(auth.adminPlayers).toHaveBeenCalledExactlyOnceWith(3);
    expect(await askHistory(controller)).toEqual({ kind: 'done', value: fourPeriods() });
  });

  it.each<[Deed, 'adminSend' | 'adminUndo' | 'adminBlock' | 'adminUnblock', unknown[]]>([
    [SEND, 'adminSend', ['p1', LETTER]],
    [{ kind: 'undo', player: 'p1', letter: 'c1' }, 'adminUndo', ['c1']],
    [{ kind: 'block', player: 'p1', reason: 'Ofendeu' }, 'adminBlock', ['p1', 'Ofendeu']],
    [{ kind: 'unblock', player: 'p1' }, 'adminUnblock', ['p1']],
  ])('%j chama só a função dela, e devolve a conta como ficou', async (deed, name, args) => {
    const { controller, auth } = fakeAccount({ changed: ZE });
    expect(await askDeed(controller, deed)).toEqual({ kind: 'done', value: ZE });
    expect(auth[name]).toHaveBeenCalledExactlyOnceWith(...args);
    for (const other of ['adminSend', 'adminUndo', 'adminBlock', 'adminUnblock'] as const) if (other !== name) expect(auth[other]).not.toHaveBeenCalled();
  });

  it('quem não administra, e quem administra e foi bloqueado: a tela se esconde', async () => {
    const common = fakeAccount();
    expect([await askPlayers(common.controller, 1), await askHistory(common.controller), await askDeed(common.controller, SEND)]).toEqual(Array(3).fill({ kind: 'hidden' }));
    const { controller } = fakeAccount({ blocked: true, players: pageOf() });
    expect(await askPlayers(controller, 1)).toEqual({ kind: 'hidden' });
  });

  it.each(['P0002', 'NMAIL', '55000', '22023', '23505'] as const)('%s é uma recusa, com o código', async (code) => {
    const { controller, auth } = fakeAccount();
    auth.adminSend.mockRejectedValueOnce(refusal(code));
    expect(await askDeed(controller, SEND)).toEqual({ kind: 'refused', code });
  });

  // O cliente do Supabase devolve código vazio sem rede, nenhum num 503 e `PGRST303` com a sessão vencida.
  it.each([[''], [undefined], ['PGRST303'], ['57014']])('o código %j não é recusa: é falta de resposta, e se pode repetir', async (code) => {
    const { controller, auth } = fakeAccount();
    auth.adminSend.mockRejectedValueOnce(refusal(code));
    expect(await askDeed(controller, SEND)).toEqual({ kind: 'silent' });
  });

  it('resposta que não se lê, ou nenhuma: silêncio', async () => {
    const { controller, auth } = fakeAccount({ players: 'estragada', history: {}, changed: null });
    expect([await askPlayers(controller, 1), await askHistory(controller), await askDeed(controller, SEND)]).toEqual(Array(3).fill({ kind: 'silent' }));
    auth.adminSend.mockReturnValueOnce(new Promise(() => undefined));
    const hung = askDeed(controller, SEND);
    await vi.advanceTimersByTimeAsync(REQUEST_LIMIT_MS);
    expect(await hung).toEqual({ kind: 'silent' });
  });

  it('o convidado não pergunta', async () => {
    const { controller, load } = fakeAccount({ signedIn: false });
    expect(await askPlayers(controller, 1)).toEqual({ kind: 'silent' });
    expect(load).not.toHaveBeenCalled();
  });

  it('a conta que mudou antes de o cliente chegar não manda nada', async () => {
    const { controller, auth, load, store } = fakeAccount({ changed: ZE });
    let arrive: (port: AuthPort) => void = () => undefined;
    load.mockReturnValueOnce(new Promise<typeof auth>((resolve) => (arrive = resolve as (port: AuthPort) => void)));
    const asked = askDeed(controller, SEND);
    enter(store, controller, 'u2');
    arrive(auth);
    expect(await asked).toEqual({ kind: 'silent' });
    expect(auth.adminSend).not.toHaveBeenCalled();
  });

  it.each<[string, (answer: { resolve: (value: unknown) => void; reject: (error: unknown) => void }) => void]>([
    ['a página', ({ resolve }) => resolve(pageOf())],
    ['a recusa', ({ reject }) => reject(refusal('42501'))],
  ])('%s de quem saiu no meio não chega a quem entrou', async (_name, settle) => {
    const { controller, auth, store } = fakeAccount();
    let answer!: Parameters<typeof settle>[0];
    auth.adminPlayers.mockReturnValueOnce(new Promise((resolve, reject) => (answer = { resolve, reject })));
    const asked = askPlayers(controller, 1);
    await flush();
    enter(store, controller, 'u2');
    settle(answer);
    expect(await asked).toEqual({ kind: 'silent' });
  });
});
