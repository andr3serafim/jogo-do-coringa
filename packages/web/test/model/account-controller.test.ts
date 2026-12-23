// @vitest-environment jsdom
// O controlador da conta: publica quem está na conta, e só carrega o cliente do Supabase quando a pessoa age.
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { AccountController, type AuthPort } from '../../src/app/account.ts';
import { loadAuth } from '../../src/app/supabase.ts';
import { ACCOUNT_KEY, readAccount } from '../../src/model/account.ts';
import { loadNickname, safeStore, saveNickname, type KeyValueStore } from '../../src/model/storage.ts';

const session = (id = 'u1', user_metadata: object = {}) => JSON.stringify({ access_token: 't', user: { id, user_metadata } });

type FakeAuth = { [K in keyof AuthPort]: Mock<AuthPort[K]> };

function setup(options: { signedIn?: string; auth?: (store: KeyValueStore) => Partial<AuthPort> } = {}) {
  const { store } = safeStore(undefined);
  if (options.signedIn !== undefined) store.set(ACCOUNT_KEY, options.signedIn);
  const auth: FakeAuth = {
    signIn: vi.fn<AuthPort['signIn']>(() => Promise.resolve()),
    exchange: vi.fn<AuthPort['exchange']>(() => Promise.resolve(store.set(ACCOUNT_KEY, session()))),
    signOut: vi.fn<AuthPort['signOut']>(() => Promise.resolve(store.remove(ACCOUNT_KEY))),
    deleteAccount: vi.fn<AuthPort['deleteAccount']>(() => Promise.resolve(store.remove(ACCOUNT_KEY))),
    setNickname: vi.fn<AuthPort['setNickname']>((apelido) => Promise.resolve(store.set(ACCOUNT_KEY, session('u1', { apelido })))),
  };
  for (const [name, action] of Object.entries(options.auth?.(store) ?? {})) auth[name as 'exchange'].mockImplementation(action as AuthPort['exchange']);
  const load = vi.fn(() => Promise.resolve<AuthPort>(auth));
  const controller = new AccountController({ store, loadAuth: load, origin: 'https://jogo.test' });
  const heard = vi.fn();
  controller.subscribe(heard);
  return { store, auth, load, controller, heard };
}

describe('AccountController', () => {
  it('com sessão guardada, publica a conta sem carregar o cliente, e o objeto não muda à toa', () => {
    const { controller, load } = setup({ signedIn: session() });
    expect(controller.getSnapshot()).toEqual({ id: 'u1', nickname: null, photo: null });
    expect(controller.getSnapshot()).toBe(controller.getSnapshot());
    expect(load).not.toHaveBeenCalled();
  });

  it('entrar leva a /entrar deste site', async () => {
    const { controller, auth } = setup();
    await controller.signIn();
    expect(auth.signIn).toHaveBeenCalledExactlyOnceWith('https://jogo.test/entrar');
  });

  it('o mesmo código é trocado uma vez só, mesmo pedido duas (modo estrito)', async () => {
    const { controller, auth, heard } = setup();
    await Promise.all([controller.finish('abc'), controller.finish('abc')]);
    expect(auth.exchange).toHaveBeenCalledExactlyOnceWith('abc');
    expect(controller.getSnapshot()?.id).toBe('u1');
    expect(heard).toHaveBeenCalledOnce();
  });

  it('a troca que falha rejeita, segue convidado, e outro código tenta de novo', async () => {
    const { controller, auth } = setup();
    auth.exchange.mockRejectedValueOnce(new Error('usado'));
    await expect(controller.finish('velho')).rejects.toThrow('usado');
    expect(controller.getSnapshot()).toBeNull();
    await controller.finish('novo');
    expect(controller.getSnapshot()?.id).toBe('u1');
  });

  it('ao entrar, o apelido da conta passa a ser o deste aparelho; conta sem apelido não mexe no que há', async () => {
    const withName = setup({ auth: (store) => ({ exchange: () => Promise.resolve(store.set(ACCOUNT_KEY, session('u1', { apelido: 'Duda' }))) }) });
    saveNickname(withName.store, 'Outro');
    await withName.controller.finish('abc');
    expect(loadNickname(withName.store)).toBe('Duda');

    const without = setup();
    saveNickname(without.store, 'Bia');
    await without.controller.finish('abc');
    expect(loadNickname(without.store)).toBe('Bia');
  });

  it('o apelido usado vai para a conta só quando há conta e ele mudou, e a falha não aparece no jogo', async () => {
    const guest = setup();
    await guest.controller.keepNickname('Duda');
    expect(guest.load).not.toHaveBeenCalled();

    const { controller, auth } = setup({ signedIn: session() });
    await controller.keepNickname('Duda');
    expect(controller.getSnapshot()?.nickname).toBe('Duda');
    await controller.keepNickname('Duda');
    expect(auth.setNickname).toHaveBeenCalledExactlyOnceWith('Duda');
    auth.setNickname.mockRejectedValueOnce(new Error('sem rede'));
    await expect(controller.keepNickname('Bia')).resolves.toBeUndefined();
    expect(controller.getSnapshot()?.nickname).toBe('Duda');
  });

  it('sair sempre sai deste aparelho, mesmo se o cliente não chegar', async () => {
    const { controller, load } = setup({ signedIn: session() });
    load.mockRejectedValueOnce(new Error('sem rede'));
    await controller.signOut();
    expect(controller.getSnapshot()).toBeNull();
    // A falha ao carregar não fica guardada.
    await controller.signIn();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('excluir: a falha mantém a conta; com a sessão já apagada, publica convidado', async () => {
    const kept = setup({ signedIn: session(), auth: () => ({ deleteAccount: () => Promise.reject(new Error('fora do ar')) }) });
    await expect(kept.controller.deleteAccount()).rejects.toThrow('fora do ar');
    expect(kept.controller.getSnapshot()?.id).toBe('u1');

    const lost = setup({
      signedIn: session(),
      auth: (store) => ({ deleteAccount: () => (store.remove(ACCOUNT_KEY), Promise.reject(new Error('sessão vencida'))) }),
    });
    await expect(lost.controller.deleteAccount()).rejects.toThrow('sessão vencida');
    expect(lost.controller.getSnapshot()).toBeNull();

    const gone = setup({ signedIn: session() });
    await gone.controller.deleteAccount();
    expect(gone.controller.getSnapshot()).toBeNull();
  });

  it('acompanha o que outra aba fez na conta, e ignora as outras chaves', () => {
    const { controller, store, heard } = setup();
    const detach = controller.attach(window);
    store.set(ACCOUNT_KEY, session());
    window.dispatchEvent(new StorageEvent('storage', { key: 'coringa:prefs' }));
    expect(heard).not.toHaveBeenCalled();
    window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
    expect(controller.getSnapshot()?.id).toBe('u1');
    store.remove(ACCOUNT_KEY);
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(controller.getSnapshot()).toBeNull();
    detach();
    store.set(ACCOUNT_KEY, session());
    window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
    expect(controller.getSnapshot()).toBeNull();
  });
});

// Com o cliente de verdade e a rede falsa: avisa se uma versão nova do `supabase-js` mudar o que guarda ou o que pede.
describe('loadAuth (o supabase-js de verdade)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('troca o código, guarda o que `readAccount` lê, grava o apelido, apaga a conta e sai', async () => {
    const { store } = safeStore(undefined);
    const calls: { method: string; path: string; body: unknown }[] = [];
    let metadata: Record<string, unknown> = { full_name: 'Maria Souza' };
    const user = () => ({ id: 'u1', aud: 'authenticated', app_metadata: {}, user_metadata: metadata, created_at: '2026-12-23T00:00:00Z' });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      const text = await request.text();
      calls.push({ method: request.method, path: url.pathname, body: text === '' ? null : JSON.parse(text) });
      if (url.pathname === '/auth/v1/token') {
        return json({ access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: user() });
      }
      if (url.pathname === '/auth/v1/user') {
        metadata = { ...metadata, ...(JSON.parse(text) as { data: object }).data };
        return json(user());
      }
      return new Response(null, { status: 204 });
    });
    const auth = await loadAuth(store);
    // O que o cliente deixou guardado ao sair para o Google.
    store.set(`${ACCOUNT_KEY}-code-verifier`, JSON.stringify('verificador'));
    await auth.exchange('abc');
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/auth/v1/token', body: { auth_code: 'abc', code_verifier: 'verificador' } });
    expect(readAccount(store)).toEqual({ id: 'u1', nickname: null, photo: null });

    await auth.setNickname('Duda');
    expect(calls.at(-1)).toMatchObject({ method: 'PUT', path: '/auth/v1/user', body: { data: { apelido: 'Duda' } } });
    expect(readAccount(store)?.nickname).toBe('Duda');

    await auth.deleteAccount();
    expect(calls.map((call) => call.path)).toContain('/rest/v1/rpc/delete_my_account');
    expect(readAccount(store)).toBeNull();
  });

  it('um código sem o verificador deste aparelho rejeita', async () => {
    const { store } = safeStore(undefined);
    vi.stubGlobal('fetch', () => Promise.reject(new Error('não devia pedir')));
    await expect((await loadAuth(store)).exchange('abc')).rejects.toThrow();
  });
});
