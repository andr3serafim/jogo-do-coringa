// @vitest-environment jsdom
// Os pedidos das telas de amigos: não rejeitam, não esperam para sempre, e sabem se é o banco que os tem desligados.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountController } from '../../src/app/account.ts';
import { askFriends } from '../../src/app/friends.ts';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { mailOf } from '../../src/app/mail.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { KeyValueStore } from '../../src/model/storage.ts';
import { answered, friendsOf, NINA } from '../friends-fixtures.ts';
import { blockedError, fakeAccount, flush, sessionOf } from '../ui/account-harness.tsx';

/** Outra aba entrou com outra conta. */
const enter = (keys: KeyValueStore, controller: AccountController, id: string) => {
  const detach = controller.attach(window);
  keys.set(ACCOUNT_KEY, sessionOf(id));
  window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
  detach();
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('askFriends', () => {
  it('manda a função com os argumentos dela, e devolve a resposta por ler', async () => {
    const { controller, auth } = fakeAccount({ friends: { answer_friend: answered('FRIENDS') } });
    expect(await askFriends(controller, 'answer_friend', { request: NINA.id, accept: true })).toEqual(answered('FRIENDS'));
    expect(auth.friends).toHaveBeenCalledExactlyOnceWith('answer_friend', { request: NINA.id, accept: true });
  });

  it('nula é "desligados", que não é o mesmo que sem resposta', async () => {
    const { controller, auth } = fakeAccount({ friends: { my_friends: null } });
    expect(await askFriends(controller, 'my_friends', {})).toBe('off');
    auth.friends.mockRejectedValueOnce(new Error('sem rede'));
    expect(await askFriends(controller, 'my_friends', {})).toBeNull();
  });

  it('passados 10 s, é sem resposta', async () => {
    const { controller, auth } = fakeAccount();
    auth.friends.mockReturnValueOnce(new Promise(() => undefined));
    const hung = askFriends(controller, 'my_friends', {});
    await vi.advanceTimersByTimeAsync(REQUEST_LIMIT_MS);
    expect(await hung).toBeNull();
  });

  it('a recusa da conta bloqueada chega às telas', async () => {
    const { controller, auth } = fakeAccount();
    auth.friends.mockRejectedValueOnce(blockedError());
    expect(await askFriends(controller, 'my_friends', {})).toBeNull();
    expect(mailOf(controller).getSnapshot().blocked).toBe(true);
  });

  it('se a conta mudou no caminho, a resposta é jogada fora, e o bloqueio de uma não passa à outra', async () => {
    const { controller, auth, store } = fakeAccount();
    let settle: [(value: unknown) => void, (error: unknown) => void] | null = null;
    const held = () => new Promise<unknown>((resolve, reject) => (settle = [resolve, reject]));
    auth.friends.mockImplementationOnce(held);
    const first = askFriends(controller, 'my_friends', {});
    await flush();
    enter(store, controller, 'u2');
    settle![0](friendsOf());
    expect(await first).toBeNull();

    auth.friends.mockImplementationOnce(held);
    const second = askFriends(controller, 'my_friends', {});
    await flush();
    enter(store, controller, 'u3');
    settle![1](blockedError());
    expect(await second).toBeNull();
    expect(mailOf(controller).getSnapshot().blocked).toBe(false);
  });

  it('o convidado não pergunta nada', async () => {
    const { controller, load } = fakeAccount({ signedIn: false });
    expect(await askFriends(controller, 'my_friends', {})).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });
});
