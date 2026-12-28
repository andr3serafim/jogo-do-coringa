// @vitest-environment jsdom
// Os pedidos do correio: nenhum rejeita, nenhum espera para sempre, a conta bloqueada se distingue da falta de resposta, e nada de uma conta chega à
// outra.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountController, AuthPort } from '../../src/app/account.ts';
import { askGift, askLetters } from '../../src/app/letters.ts';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { KeyValueStore } from '../../src/model/storage.ts';
import { after, mailOfThree } from '../mail-fixtures.ts';
import { fakeAccount, flush, sessionOf } from '../ui/account-harness.tsx';

/** Outra aba entrou com outra conta. */
const enter = (keys: KeyValueStore, controller: AccountController, id: string) => {
  const detach = controller.attach(window);
  keys.set(ACCOUNT_KEY, sessionOf(id));
  window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
  detach();
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('o correio', () => {
  it('traz as cartas, já conferidas', async () => {
    const { controller } = fakeAccount({ letters: mailOfThree() });
    expect(await askLetters(controller)).toEqual({ kind: 'mail', mail: mailOfThree() });
  });

  it('pega o presente da carta pedida, e devolve o correio de agora', async () => {
    const taken = after(mailOfThree(), 567, 'c3');
    const { controller, auth } = fakeAccount({ taken });
    expect(await askGift(controller, 'c3')).toEqual({ kind: 'mail', mail: taken });
    expect(auth.takeGift).toHaveBeenCalledExactlyOnceWith('c3');
  });

  it('a conta bloqueada tem resposta própria', async () => {
    const { controller } = fakeAccount({ blocked: true });
    expect([await askLetters(controller), await askGift(controller, 'c3')]).toEqual([{ kind: 'blocked' }, { kind: 'blocked' }]);
  });

  it('guizos desligados, sem rede, resposta estragada ou nenhuma: silêncio', async () => {
    const { controller, auth } = fakeAccount({ letters: 'estragada' });
    expect(await askLetters(controller)).toEqual({ kind: 'silent' });
    for (const error of [Object.assign(new Error('guizos desligados'), { code: '55000' }), new Error('sem rede')]) {
      auth.takeGift.mockRejectedValueOnce(error);
      expect(await askGift(controller, 'c3')).toEqual({ kind: 'silent' });
    }
    auth.takeGift.mockReturnValueOnce(new Promise(() => undefined));
    const hung = askGift(controller, 'c3');
    await vi.advanceTimersByTimeAsync(REQUEST_LIMIT_MS);
    expect(await hung).toEqual({ kind: 'silent' });
  });

  it('o convidado não pergunta', async () => {
    const { controller, load } = fakeAccount({ signedIn: false });
    expect(await askLetters(controller)).toEqual({ kind: 'silent' });
    expect(load).not.toHaveBeenCalled();
  });

  it('a conta que mudou antes de o cliente chegar não pega nada', async () => {
    const { controller, auth, load, store } = fakeAccount();
    let arrive: (port: AuthPort) => void = () => undefined;
    load.mockReturnValueOnce(new Promise<typeof auth>((resolve) => (arrive = resolve as (port: AuthPort) => void)));
    const asked = askGift(controller, 'c3');
    enter(store, controller, 'u2');
    arrive(auth);
    expect(await asked).toEqual({ kind: 'silent' });
    expect(auth.takeGift).not.toHaveBeenCalled();
  });

  it.each<[string, (answer: { resolve: (value: unknown) => void; reject: (error: unknown) => void }) => void]>([
    ['as cartas', ({ resolve }) => resolve(mailOfThree())],
    ['a recusa', ({ reject }) => reject(Object.assign(new Error('bloqueada'), { code: 'BLOCK' }))],
  ])('%s de quem saiu no meio não chega a quem entrou', async (_name, settle) => {
    const { controller, auth, store } = fakeAccount();
    let answer!: Parameters<typeof settle>[0];
    auth.letters.mockReturnValueOnce(new Promise((resolve, reject) => (answer = { resolve, reject })));
    const asked = askLetters(controller);
    await flush();
    enter(store, controller, 'u2');
    settle(answer);
    expect(await asked).toEqual({ kind: 'silent' });
  });
});
