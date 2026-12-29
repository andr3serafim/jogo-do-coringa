// @vitest-environment jsdom
// O que o Início sabe do correio: quantas cartas esperam e se a conta está bloqueada. Uma resposta velha não desfaz a nova, e nada de uma conta
// chega à outra.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountController } from '../../src/app/account.ts';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { mailOf } from '../../src/app/mail.ts';
import { progressOf } from '../../src/app/progress.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { KeyValueStore } from '../../src/model/storage.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { blockedError, fakeAccount, flush, sessionOf } from '../ui/account-harness.tsx';

/** Outra aba entrou com outra conta. */
const enter = (keys: KeyValueStore, controller: AccountController, id: string) => {
  const detach = controller.attach(window);
  keys.set(ACCOUNT_KEY, sessionOf(id));
  window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
  detach();
};

const later = () => {
  let answer: (value: unknown) => void = () => undefined;
  let fail: (error: unknown) => void = () => undefined;
  const promise = new Promise<unknown>((resolve, reject) => {
    answer = resolve;
    fail = reject;
  });
  return { promise, answer: (value: unknown) => answer(value), fail: (error: unknown) => fail(error) };
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('MailStore', () => {
  it('é um por controlador, e começa sem saber de nada', () => {
    const { controller } = fakeAccount();
    const store = mailOf(controller);
    expect(mailOf(controller)).toBe(store);
    expect(store.getSnapshot()).toEqual({ count: null, blocked: false });
    expect(store.getSnapshot()).toBe(store.getSnapshot());
  });

  it.each([2, 0])('a resposta %i chega às telas', async (count) => {
    const { controller } = fakeAccount({ mail: count });
    const store = mailOf(controller);
    const heard = vi.fn();
    store.subscribe(heard);
    await store.refresh();
    expect(store.getSnapshot()).toEqual({ count, blocked: false });
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('bloqueada, diz isso e esquece o número; a próxima resposta boa a solta', async () => {
    const { controller, auth } = fakeAccount({ mail: 2 });
    const store = mailOf(controller);
    await store.refresh();
    auth.mail.mockRejectedValueOnce(blockedError());
    await store.refresh();
    expect(store.getSnapshot()).toEqual({ count: null, blocked: true });
    await store.refresh();
    expect(store.getSnapshot()).toEqual({ count: 2, blocked: false });
  });

  it.each<[string, () => Promise<unknown>]>([
    ['sem rede', () => Promise.reject(new Error('sem rede'))],
    ['sem permissão', () => Promise.reject(Object.assign(new Error('não pode'), { code: '42501' }))],
    ['com texto no lugar do número', () => Promise.resolve('2')],
    ['com número negativo', () => Promise.resolve(-1)],
    ['com nada', () => Promise.resolve(null)],
  ])('%s, fica o que já se sabia', async (_name, broken) => {
    const { controller, auth } = fakeAccount({ mail: 2 });
    const store = mailOf(controller);
    await store.refresh();
    auth.mail.mockImplementationOnce(broken);
    await store.refresh();
    expect(store.getSnapshot()).toEqual({ count: 2, blocked: false });
  });

  it('o pedido pendurado acaba em 10 segundos, e nada muda', async () => {
    const { controller, auth } = fakeAccount();
    const store = mailOf(controller);
    auth.mail.mockReturnValueOnce(new Promise(() => undefined));
    let done = false;
    void store.refresh().then(() => (done = true));
    await vi.advanceTimersByTimeAsync(REQUEST_LIMIT_MS);
    await flush();
    expect([done, store.getSnapshot()]).toEqual([true, { count: null, blocked: false }]);
  });

  it('a resposta velha que chega por último não desfaz a nova', async () => {
    const { controller, auth } = fakeAccount();
    const store = mailOf(controller);
    const [old, fresh] = [later(), later()];
    auth.mail.mockReturnValueOnce(old.promise).mockReturnValueOnce(fresh.promise);
    const asked = [store.refresh(), store.refresh()];
    await flush();
    fresh.answer(1);
    await flush();
    old.answer(5);
    await Promise.all(asked);
    expect(store.getSnapshot().count).toBe(1);
  });

  it.each<[string, (store: ReturnType<typeof mailOf>) => void, object]>([
    ['o que o correio acertou', (store) => store.noteCount(0), { count: 0, blocked: false }],
    ['a recusa do servidor do jogo', (store) => store.noteBlock(true), { count: null, blocked: true }],
  ])('%s vale mais que a pergunta que já tinha saído, e menos que a próxima', async (_name, note, expected) => {
    const { controller, auth } = fakeAccount({ mail: 3 });
    const store = mailOf(controller);
    const old = later();
    auth.mail.mockReturnValueOnce(old.promise);
    const asked = store.refresh();
    await flush();
    note(store);
    old.answer(2);
    await asked;
    expect(store.getSnapshot()).toEqual(expected);
    await store.refresh();
    expect(store.getSnapshot()).toEqual({ count: 3, blocked: false });
  });

  it('trocar de conta esvazia tudo, também com o pedido no ar', async () => {
    const { controller, auth, store: keys } = fakeAccount();
    const store = mailOf(controller);
    store.noteBlock(true);
    const old = later();
    auth.mail.mockReturnValueOnce(old.promise);
    const asked = store.refresh();
    await flush();
    enter(keys, controller, 'u2');
    expect(store.getSnapshot()).toEqual({ count: null, blocked: false });
    old.fail(blockedError());
    await asked;
    expect(store.getSnapshot()).toEqual({ count: null, blocked: false });
  });

  it('o convidado não pergunta nada, e nada se anota dele', async () => {
    const { controller, load } = fakeAccount({ signedIn: false });
    const store = mailOf(controller);
    await store.refresh();
    store.noteBlock(true);
    store.noteCount(4);
    expect(load).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toEqual({ count: null, blocked: false });
  });
});

describe('a Jornada também avisa', () => {
  it('a recusa de `my_progress` marca a conta, e a resposta boa a solta', async () => {
    const { controller, auth } = fakeAccount({ progress: progressOfLevel9() });
    const [mail, progress] = [mailOf(controller), progressOf(controller)];
    auth.progress.mockRejectedValueOnce(blockedError());
    await progress.refresh();
    expect(mail.getSnapshot().blocked).toBe(true);
    auth.progress.mockRejectedValueOnce(new Error('sem rede'));
    await progress.refresh();
    expect(mail.getSnapshot().blocked).toBe(true);
    await progress.refresh();
    expect(mail.getSnapshot().blocked).toBe(false);
  });
});
