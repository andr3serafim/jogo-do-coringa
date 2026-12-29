// @vitest-environment jsdom
// Os pedidos da carteira: nenhum rejeita, nenhum espera para sempre, e nada de uma conta chega à outra.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountController, AuthPort } from '../../src/app/account.ts';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { askTurn, askWallet } from '../../src/app/wallet.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { KeyValueStore } from '../../src/model/storage.ts';
import { fakeAccount, flush, sessionOf } from '../ui/account-harness.tsx';
import { dailyCard, prize, walletOf } from '../wallet-fixtures.ts';

const turned = { card: { number: 10, ...prize(3) }, wallet: walletOf({ coins: 470, card: dailyCard(10, false) }), achievements: [] };

/** Outra aba entrou com outra conta. */
const enter = (keys: KeyValueStore, controller: AccountController, id: string) => {
  const detach = controller.attach(window);
  keys.set(ACCOUNT_KEY, sessionOf(id));
  window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
  detach();
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('a carteira', () => {
  it('traz a resposta do banco, já conferida', async () => {
    const { controller } = fakeAccount({ wallet: walletOf() });
    expect(await askWallet(controller)).toEqual(walletOf());
  });

  it('vira a carta do número pedido', async () => {
    const { controller, auth } = fakeAccount({ turn: turned });
    expect(await askTurn(controller, 10)).toEqual(turned);
    expect(auth.turnCard).toHaveBeenCalledExactlyOnceWith(10);
  });

  it('sem rede, com a resposta estragada ou sem resposta nenhuma, é null', async () => {
    const { controller, auth } = fakeAccount({ wallet: 'estragada' });
    expect(await askWallet(controller)).toBeNull();
    auth.turnCard.mockRejectedValueOnce(new Error('sem rede'));
    expect(await askTurn(controller, 10)).toBeNull();
    auth.turnCard.mockReturnValueOnce(new Promise(() => undefined));
    const hung = askTurn(controller, 10);
    await vi.advanceTimersByTimeAsync(REQUEST_LIMIT_MS);
    expect(await hung).toBeNull();
  });

  it('o convidado não pergunta nada', async () => {
    const { controller, load } = fakeAccount({ signedIn: false });
    expect([await askWallet(controller), await askTurn(controller, 1)]).toEqual([null, null]);
    expect(load).not.toHaveBeenCalled();
  });

  it('se a conta mudou antes de o pedido sair, nenhuma carta se vira', async () => {
    const { controller, auth, load, store } = fakeAccount({ turn: turned });
    let arrive: (port: AuthPort) => void = () => undefined;
    load.mockReturnValueOnce(new Promise((resolve) => (arrive = resolve)));
    const asked = askTurn(controller, 10);
    await flush();
    enter(store, controller, 'u2');
    arrive(auth);
    expect(await asked).toBeNull();
    expect(auth.turnCard).not.toHaveBeenCalled();
  });

  it('se ela mudou no caminho, a resposta é jogada fora', async () => {
    const { controller, auth, store } = fakeAccount();
    let answer: (value: unknown) => void = () => undefined;
    auth.wallet.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const asked = askWallet(controller);
    await flush();
    enter(store, controller, 'u2');
    answer(walletOf());
    expect(await asked).toBeNull();
  });
});
