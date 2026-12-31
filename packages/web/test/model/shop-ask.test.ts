// @vitest-environment jsdom
// O pedido de compra: não rejeita, não espera para sempre, e o que não dá para ler é sem resposta. Quem decide é o banco.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountController } from '../../src/app/account.ts';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { askBuy } from '../../src/app/shop.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { KeyValueStore } from '../../src/model/storage.ts';
import { won } from '../achievements-fixtures.ts';
import { fakeAccount, flush, sessionOf } from '../ui/account-harness.tsx';
import { SHOP, walletOf } from '../wallet-fixtures.ts';

const wallet = walletOf({ shop: SHOP });
const answer = (result: string, extra: object = {}) => ({ result, price: null, achievements: [], wallet, ...extra });

/** Outra aba entrou com outra conta. */
const enter = (keys: KeyValueStore, controller: AccountController, id: string) => {
  const detach = controller.attach(window);
  keys.set(ACCOUNT_KEY, sessionOf(id));
  window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
  detach();
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('askBuy', () => {
  it('pede o item com o preço que a pessoa viu', async () => {
    const { controller, auth } = fakeAccount({ bought: answer('YOURS') });
    await askBuy(controller, 'moldura-casa', 400);
    expect(auth.buy).toHaveBeenCalledExactlyOnceWith('moldura-casa', 400);
  });

  it.each([
    ['é dela, com as medalhas que a compra deu', answer('YOURS', { achievements: [won('colecionador', 15)] }), { kind: 'yours', achievements: [won('colecionador', 15)], wallet }],
    ['o preço mudou', answer('PRICE', { price: 350 }), { kind: 'price', price: 350, wallet }],
    ['faltam guizos', answer('SHORT', { price: 400 }), { kind: 'short', wallet }],
    ['saiu da loja', answer('GONE', { wallet: walletOf() }), { kind: 'gone', wallet: walletOf() }],
  ])('%s', async (_, bought, read) => {
    const { controller } = fakeAccount({ bought });
    expect(await askBuy(controller, 'moldura-casa', 400)).toEqual(read);
  });

  it.each([
    ['um resultado desconhecido', answer('LATER')],
    ['o preço que mudou sem dizer para quanto', answer('PRICE')],
    ['os guizos desligados', answer('GONE', { wallet: walletOf({ coins: null as never }) })],
    ['sem a carteira', answer('YOURS', { wallet: null })],
    ['nada', null],
    ['um texto', 'YOURS'],
  ])('%s é sem resposta', async (_, bought) => {
    const { controller } = fakeAccount({ bought });
    expect(await askBuy(controller, 'moldura-casa', 400)).toBeNull();
  });

  it('sem rede, ou passados 10 s, também', async () => {
    const { controller, auth } = fakeAccount();
    auth.buy.mockRejectedValueOnce(new Error('sem rede'));
    expect(await askBuy(controller, 'moldura-casa', 400)).toBeNull();
    auth.buy.mockReturnValueOnce(new Promise(() => undefined));
    const hung = askBuy(controller, 'moldura-casa', 400);
    await vi.advanceTimersByTimeAsync(REQUEST_LIMIT_MS);
    expect(await hung).toBeNull();
  });

  it('o convidado não compra nada', async () => {
    const { controller, load } = fakeAccount({ signedIn: false });
    expect(await askBuy(controller, 'moldura-casa', 400)).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('se a conta mudou no caminho, a resposta é jogada fora', async () => {
    const { controller, auth, store } = fakeAccount();
    let arrive: (value: unknown) => void = () => undefined;
    auth.buy.mockReturnValueOnce(new Promise((resolve) => (arrive = resolve)));
    const asked = askBuy(controller, 'moldura-casa', 400);
    await flush();
    enter(store, controller, 'u2');
    arrive(answer('YOURS'));
    expect(await asked).toBeNull();
  });
});
