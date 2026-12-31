// @vitest-environment jsdom
// O número do medalhão dos amigos: uma resposta velha não desfaz a nova, e nada de uma conta chega à outra.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountController } from '../../src/app/account.ts';
import { friendNewsOf } from '../../src/app/friend-news.ts';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { KeyValueStore } from '../../src/model/storage.ts';
import { fakeAccount, flush, sessionOf } from '../ui/account-harness.tsx';

/** Outra aba entrou com outra conta. */
const enter = (keys: KeyValueStore, controller: AccountController, id: string) => {
  const detach = controller.attach(window);
  keys.set(ACCOUNT_KEY, sessionOf(id));
  window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
  detach();
};

const later = () => {
  let answer: (value: unknown) => void = () => undefined;
  const promise = new Promise<unknown>((resolve) => (answer = resolve));
  return { promise, answer: (value: unknown) => answer(value) };
};

const withNews = (requests: unknown) => fakeAccount({ friends: { friend_news: { requests } } });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('FriendNews', () => {
  it('é um por controlador, e começa sem saber de nada', () => {
    const { controller } = withNews(2);
    const news = friendNewsOf(controller);
    expect(friendNewsOf(controller)).toBe(news);
    expect(news.getSnapshot()).toEqual({ requests: null });
    expect(news.getSnapshot()).toBe(news.getSnapshot());
  });

  it.each([2, 0])('a resposta %i chega às telas', async (requests) => {
    const { controller, auth } = withNews(requests);
    const news = friendNewsOf(controller);
    const heard = vi.fn();
    news.subscribe(heard);
    await news.refresh();
    expect(auth.friends).toHaveBeenCalledExactlyOnceWith('friend_news', {});
    expect(news.getSnapshot()).toEqual({ requests });
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it.each<[string, () => Promise<unknown>]>([
    ['sem rede', () => Promise.reject(new Error('sem rede'))],
    ['com texto no lugar do número', () => Promise.resolve({ requests: '2' })],
    ['com número negativo', () => Promise.resolve({ requests: -1 })],
    ['com o número solto', () => Promise.resolve(2)],
  ])('%s, fica o que já se sabia', async (_name, broken) => {
    const { controller, auth } = withNews(2);
    const news = friendNewsOf(controller);
    await news.refresh();
    auth.friends.mockImplementationOnce(broken);
    await news.refresh();
    expect(news.getSnapshot()).toEqual({ requests: 2 });
  });

  it('desligados no banco, o número some', async () => {
    const { controller, auth } = withNews(2);
    const news = friendNewsOf(controller);
    await news.refresh();
    auth.friends.mockResolvedValueOnce(null);
    await news.refresh();
    expect(news.getSnapshot()).toEqual({ requests: null });
  });

  it('o pedido pendurado acaba em 10 segundos, e nada muda', async () => {
    const { controller, auth } = withNews(2);
    const news = friendNewsOf(controller);
    auth.friends.mockReturnValueOnce(new Promise(() => undefined));
    let done = false;
    void news.refresh().then(() => (done = true));
    await vi.advanceTimersByTimeAsync(REQUEST_LIMIT_MS);
    await flush();
    expect([done, news.getSnapshot()]).toEqual([true, { requests: null }]);
  });

  it('a resposta velha que chega por último não desfaz a nova', async () => {
    const { controller, auth } = withNews(0);
    const news = friendNewsOf(controller);
    const [old, fresh] = [later(), later()];
    auth.friends.mockReturnValueOnce(old.promise).mockReturnValueOnce(fresh.promise);
    const asked = [news.refresh(), news.refresh()];
    await flush();
    fresh.answer({ requests: 1 });
    await flush();
    old.answer({ requests: 5 });
    await Promise.all(asked);
    expect(news.getSnapshot().requests).toBe(1);
  });

  it('o que a lista contou vale mais que a pergunta que já tinha saído, e menos que a próxima', async () => {
    const { controller, auth } = withNews(3);
    const news = friendNewsOf(controller);
    const old = later();
    auth.friends.mockReturnValueOnce(old.promise);
    const asked = news.refresh();
    await flush();
    news.noteRequests(1);
    old.answer({ requests: 2 });
    await asked;
    expect(news.getSnapshot()).toEqual({ requests: 1 });
    await news.refresh();
    expect(news.getSnapshot()).toEqual({ requests: 3 });
  });

  it('a resposta de uma conta não chega à outra', async () => {
    const { controller, auth, store } = withNews(3);
    const news = friendNewsOf(controller);
    news.noteRequests(4);
    const old = later();
    auth.friends.mockReturnValueOnce(old.promise);
    const asked = news.refresh();
    await flush();
    enter(store, controller, 'u2');
    expect(news.getSnapshot()).toEqual({ requests: null });
    old.answer({ requests: 2 });
    await asked;
    expect(news.getSnapshot()).toEqual({ requests: null });
  });

  it('o convidado não pergunta nada, e nada se anota dele', async () => {
    const { controller, load } = fakeAccount({ signedIn: false });
    const news = friendNewsOf(controller);
    await news.refresh();
    news.noteRequests(4);
    expect(load).not.toHaveBeenCalled();
    expect(news.getSnapshot()).toEqual({ requests: null });
  });
});
