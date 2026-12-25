// @vitest-environment jsdom
// O controlador da conta: publica quem está na conta, guarda as escolhas dela na conta e só carrega o cliente do Supabase para quem entrou.
import { LIMITS, type Look } from '@coringa/protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountController, type AuthPort } from '../../src/app/account.ts';
import { loadAuth } from '../../src/app/supabase.ts';
import { ACCOUNT_KEY, readAccount } from '../../src/model/account.ts';
import type { PastGame } from '../../src/model/past-games.ts';
import { loadLevel, loadNickname, loadPrefs, loadTutorialState, safeStore, saveChoices, saveNickname, type KeyValueStore } from '../../src/model/storage.ts';
import { fakeAccount, sessionOf as session } from '../ui/account-harness.tsx';

const LOOK: Look = { deck: 'bestiario', race: 'egipcio' };

function setup(options: { signedIn?: string; auth?: (store: KeyValueStore) => Partial<AuthPort>; before?: (store: KeyValueStore) => void } = {}) {
  const { store } = safeStore(undefined);
  options.before?.(store);
  if (options.signedIn !== undefined) store.set(ACCOUNT_KEY, options.signedIn);
  const fake = fakeAccount({ signedIn: false, store });
  for (const [name, action] of Object.entries(options.auth?.(store) ?? {})) fake.auth[name as 'exchange'].mockImplementation(action as AuthPort['exchange']);
  const controller = options.signedIn === undefined ? fake.controller : new AccountController({ store, loadAuth: fake.load, origin: 'https://jogo.test' });
  const heard = vi.fn();
  controller.subscribe(heard);
  return { store, auth: fake.auth, load: fake.load, controller, heard };
}

describe('AccountController', () => {
  it('com sessão guardada, publica a conta sem carregar o cliente, e o objeto não muda à toa', () => {
    const { controller, load } = setup({ signedIn: session() });
    expect(controller.getSnapshot()).toEqual({ id: 'u1', nickname: null, email: null, photo: null, saved: {} });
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

  it('com alguém na conta vale o apelido dela, e o do convidado volta na saída; conta sem apelido usa o deste navegador', async () => {
    const withName = setup({ auth: (store) => ({ exchange: () => Promise.resolve(store.set(ACCOUNT_KEY, session('u1', { apelido: 'Duda' }))) }) });
    saveNickname(withName.store, 'Outro');
    await withName.controller.finish('abc');
    expect(loadNickname(withName.store)).toBe('Duda');
    await withName.controller.signOut();
    expect(loadNickname(withName.store)).toBe('Outro');

    const without = setup();
    saveNickname(without.store, 'Bia');
    await without.controller.finish('abc');
    expect(loadNickname(without.store)).toBe('Bia');
  });

  it('o apelido vai para a conta só quando há conta e ele mudou; se não chegar, vale nesta página e vai no próximo envio', async () => {
    const guest = setup();
    await guest.controller.keep({ nickname: 'Duda' });
    expect(guest.load).not.toHaveBeenCalled();

    const { controller, auth, store } = setup({ signedIn: session() });
    await controller.keep({ nickname: 'Duda' });
    expect(controller.getSnapshot()?.nickname).toBe('Duda');
    await controller.keep({ nickname: 'Duda' });
    expect(auth.updateData).toHaveBeenCalledExactlyOnceWith({ apelido: 'Duda' });

    auth.updateData.mockRejectedValueOnce(new Error('sem rede'));
    await controller.keep({ nickname: 'Bia' });
    expect(controller.unsaved()).toBe(true);
    expect(loadNickname(store)).toBe('Bia');
    await controller.keep({ sound: false });
    expect(auth.updateData).toHaveBeenLastCalledWith({ apelido: 'Bia', coringa_sound: false });
    expect(controller.unsaved()).toBe(false);
    expect(readAccount(store)).toMatchObject({ nickname: 'Bia', saved: { sound: false } });
  });

  it('as escolhas de quem entrou ficam na conta, e as do convidado seguem intactas no navegador', async () => {
    const { controller, auth, store } = setup({
      signedIn: session('u1', { coringa_menuTheme: 'pink' }),
      before: (kept) => saveChoices(kept, { menuTheme: 'green', level: 'facil' }),
    });
    const before = store.get('coringa:prefs');
    expect(loadPrefs(store).menuTheme).toBe('pink');
    await controller.keep({ look: LOOK, musicVolume: 0.2, level: 'dificil', tutorial: 'done' });
    expect(auth.updateData).toHaveBeenCalledExactlyOnceWith({ coringa_look: LOOK, coringa_musicVolume: 0.2, coringa_level: 'dificil', coringa_tutorial: 'done' });
    expect(loadPrefs(store)).toMatchObject({ menuTheme: 'pink', look: LOOK, musicVolume: 0.2 });
    expect(loadLevel(store)).toBe('dificil');
    expect(loadTutorialState(store)).toBe('done');
    expect(store.get('coringa:prefs')).toBe(before);

    await controller.signOut();
    expect(loadPrefs(store)).toMatchObject({ menuTheme: 'green' });
    expect(loadPrefs(store).look).toBeUndefined();
    expect(loadLevel(store)).toBe('facil');
    expect(loadTutorialState(store)).toBeNull();
  });

  it('a conta nova começa com as escolhas deste navegador; a que já tem as suas não muda', async () => {
    const fresh = setup({ before: (store) => saveChoices(store, { look: LOOK, sound: false, level: 'facil' }) });
    await fresh.controller.finish('abc');
    await fresh.controller.keep({});
    expect(fresh.auth.updateData).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ coringa_look: LOOK, coringa_sound: false, coringa_level: 'facil' }));

    const known = setup({
      before: (store) => saveChoices(store, { look: LOOK }),
      auth: (store) => ({ exchange: () => Promise.resolve(store.set(ACCOUNT_KEY, session('u1', { coringa_sound: true }))) }),
    });
    await known.controller.finish('abc');
    await known.controller.keep({});
    expect(known.auth.updateData).not.toHaveBeenCalled();
    expect(loadPrefs(known.store).look).toBeUndefined();

    const untouched = setup();
    await untouched.controller.finish('abc');
    await untouched.controller.keep({});
    expect(untouched.auth.updateData).not.toHaveBeenCalled();
  });

  it('muitas trocas seguidas viram poucos envios, e a última é a que fica', async () => {
    const { controller, auth, store } = setup({ signedIn: session('u1', { coringa_sound: true }) });
    let answer = () => undefined as void;
    const update = auth.updateData.getMockImplementation()!;
    auth.updateData.mockImplementationOnce(async (data) => {
      await new Promise<void>((resolve) => (answer = resolve));
      await update(data);
    });
    const first = controller.keep({ musicVolume: 0.1 });
    await vi.waitFor(() => expect(auth.updateData).toHaveBeenCalledOnce());
    let last = first;
    for (const musicVolume of [0.2, 0.3, 0.4]) last = controller.keep({ musicVolume });
    // A resposta do primeiro envio não desfaz o que mudou depois.
    answer();
    await first;
    expect(loadPrefs(store).musicVolume).toBe(0.4);
    await last;
    expect(auth.updateData.mock.calls).toEqual([[{ coringa_musicVolume: 0.1 }], [{ coringa_musicVolume: 0.4 }]]);
    expect(readAccount(store)?.saved).toEqual({ sound: true, musicVolume: 0.4 });
  });

  it('ao abrir, traz o que mudou em outro aparelho; sem rede, segue com o que tinha; convidado não carrega nada', async () => {
    const guest = setup();
    await guest.controller.sync();
    expect(guest.load).not.toHaveBeenCalled();

    const { controller, auth, store, heard } = setup({
      signedIn: session('u1', { coringa_menuTheme: 'green' }),
      auth: (kept) => ({ refresh: () => Promise.resolve(kept.set(ACCOUNT_KEY, session('u1', { coringa_menuTheme: 'pink' }))) }),
    });
    await controller.sync();
    expect(heard).toHaveBeenCalledOnce();
    expect(loadPrefs(store).menuTheme).toBe('pink');
    auth.refresh.mockRejectedValueOnce(new Error('sem rede'));
    await expect(controller.sync()).resolves.toBeUndefined();
    expect(loadPrefs(store).menuTheme).toBe('pink');
  });

  it('ao sair, o aviso de que não deu para salvar sai junto', async () => {
    const { controller, auth } = setup({ signedIn: session('u1', { coringa_sound: true }) });
    auth.updateData.mockRejectedValueOnce(new Error('sem rede'));
    await controller.keep({ menuTheme: 'pink' });
    expect(controller.unsaved()).toBe(true);
    await controller.signOut();
    expect(controller.unsaved()).toBe(false);
  });

  it('quem já estava na conta antes de ela guardar escolhas: ao abrir, as deste navegador sobem uma vez', async () => {
    const before = (store: KeyValueStore) => saveChoices(store, { look: LOOK });
    const old = setup({ signedIn: session('u1', { apelido: 'Duda' }), before });
    await old.controller.sync();
    await old.controller.sync();
    expect(old.auth.updateData).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ coringa_look: LOOK }));

    // A outra já tem as suas, que a renovação traz; e sem rede não dá para saber: nada sobe.
    const known = setup({ signedIn: session(), before, auth: (store) => ({ refresh: () => Promise.resolve(store.set(ACCOUNT_KEY, session('u1', { coringa_sound: true }))) }) });
    await known.controller.sync();
    expect(known.auth.updateData).not.toHaveBeenCalled();
    const offline = setup({ signedIn: session(), before, auth: () => ({ refresh: () => Promise.reject(new Error('sem rede')) }) });
    await offline.controller.sync();
    expect(offline.auth.updateData).not.toHaveBeenCalled();
  });

  it('o que não chegou à conta de um não vale para o outro', async () => {
    const { controller, auth, store } = setup({ signedIn: session('u1', { coringa_sound: true }) });
    auth.updateData.mockRejectedValueOnce(new Error('sem rede'));
    await controller.keep({ menuTheme: 'pink' });
    expect(controller.unsaved()).toBe(true);
    store.set(ACCOUNT_KEY, session('u2', { coringa_sound: true }));
    await controller.sync();
    expect(controller.getSnapshot()?.id).toBe('u2');
    expect(controller.unsaved()).toBe(false);
    expect(loadPrefs(store).menuTheme).toBeUndefined();
    expect(readAccount(store)?.saved).toEqual({ sound: true });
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
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it.each([429, 500, 503, 540])('com a sessão vencida e o serviço respondendo %i (limite, falha, projeto pausado), ninguém sai da conta', async (status) => {
    vi.useFakeTimers();
    const { store } = safeStore(undefined);
    store.set(ACCOUNT_KEY, JSON.stringify({ access_token: 'e30.e30.e2e', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 1, user: { id: 'u1', user_metadata: {} } }));
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: 'indisponível' }), { status })));
    const auth = await loadAuth(store);
    const refused = expect(auth.refresh()).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(60_000);
    await refused;
    expect(fetch).toHaveBeenCalled();
    expect(readAccount(store)?.id).toBe('u1');
  });

  it('troca o código, guarda o que `readAccount` lê, grava as escolhas e as partidas, renova, apaga a conta e sai', async () => {
    const { store } = safeStore(undefined);
    const calls: { method: string; path: string; query: string; body: unknown; prefer: string | null }[] = [];
    let inserted: unknown[] = [{ id: 'abc234-1' }];
    let metadata: Record<string, unknown> = { full_name: 'Maria Souza' };
    const user = () => ({ id: 'u1', aud: 'authenticated', email: 'maria@exemplo.test', app_metadata: {}, user_metadata: metadata, created_at: '2026-12-23T00:00:00Z' });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      const text = await request.text();
      calls.push({ method: request.method, path: url.pathname, query: decodeURIComponent(url.search), body: text === '' ? null : JSON.parse(text), prefer: request.headers.get('prefer') });
      if (url.pathname === '/auth/v1/token') {
        return json({ access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: user() });
      }
      if (url.pathname === '/auth/v1/user') {
        metadata = { ...metadata, ...(JSON.parse(text) as { data: object }).data };
        return json(user());
      }
      if (url.pathname === '/rest/v1/partidas' && request.method === 'POST') return json(inserted, 201);
      if (url.pathname === '/rest/v1/partidas' && request.method === 'GET') return json([{ id: 'abc234-1', data: { rounds: 7 } }]);
      return new Response(null, { status: 204 });
    });
    const auth = await loadAuth(store);
    // O que o cliente deixou guardado ao sair para o Google.
    store.set(`${ACCOUNT_KEY}-code-verifier`, JSON.stringify('verificador'));
    await auth.exchange('abc');
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/auth/v1/token', body: { auth_code: 'abc', code_verifier: 'verificador' } });
    expect(readAccount(store)).toEqual({ id: 'u1', nickname: null, email: 'maria@exemplo.test', photo: null, saved: {} });

    await auth.updateData({ apelido: 'Duda', coringa_look: LOOK });
    expect(calls.at(-1)).toMatchObject({ method: 'PUT', path: '/auth/v1/user', body: { data: { apelido: 'Duda', coringa_look: LOOK } } });
    expect(readAccount(store)).toMatchObject({ nickname: 'Duda', email: 'maria@exemplo.test', saved: { look: LOOK } });

    metadata = { ...metadata, coringa_menuTheme: 'pink' };
    await auth.refresh();
    expect(calls.at(-1)).toMatchObject({ method: 'POST', path: '/auth/v1/token', query: '?grant_type=refresh_token' });
    expect(readAccount(store)).toMatchObject({ email: 'maria@exemplo.test', saved: { look: LOOK, menuTheme: 'pink' } });

    const rest = (from: number) => calls.slice(from).map(({ method, query, body }) => ({ method, query, body }));
    let from = calls.length;
    expect(await auth.listGames('u1')).toEqual([{ id: 'abc234-1', data: { rounds: 7 } }]);
    expect(rest(from)).toEqual([{ method: 'GET', query: '?select=id,data&user_id=eq.u1&order=created_at.desc,id.desc', body: null }]);

    const replay = { name: 'r', steps: [] };
    const game = { id: 'abc234-1', rounds: 7, replay } as unknown as PastGame;
    from = calls.length;
    await auth.saveGame('u1', game);
    expect(rest(from)).toEqual([{ method: 'POST', query: '?on_conflict=user_id,id&select=id', body: { user_id: 'u1', id: 'abc234-1', data: game } }]);
    expect(calls.at(-1)?.prefer).toContain('resolution=ignore-duplicates');
    // Já estava lá: só completa a linha que ainda está sem o replay.
    inserted = [];
    from = calls.length;
    await auth.saveGame('u1', game);
    expect(rest(from).slice(1)).toEqual([{ method: 'PATCH', query: '?user_id=eq.u1&id=eq.abc234-1&data->replay=is.null', body: { data: game } }]);
    from = calls.length;
    await auth.saveGame('u1', { id: 'abc234-1', rounds: 7 } as unknown as PastGame);
    expect(rest(from)).toHaveLength(1);

    from = calls.length;
    await auth.deleteGame('u1', 'abc234-1');
    await auth.clearGames('u1');
    expect(rest(from)).toEqual([
      { method: 'DELETE', query: '?user_id=eq.u1&id=eq.abc234-1', body: null },
      { method: 'DELETE', query: '?user_id=eq.u1', body: null },
    ]);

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

describe('o login para o servidor do jogo', () => {
  const NOW = 1_800_000_000_000;
  /** A sessão com um token que vence daqui a `seconds`. */
  const expiring = (seconds: number, token = 'velho') => JSON.stringify({ ...JSON.parse(session()), access_token: token, expires_at: NOW / 1000 + seconds });

  beforeEach(() => void vi.useFakeTimers({ now: NOW }));
  afterEach(() => void vi.useRealTimers());

  it('convidado: nenhum, sem carregar o cliente', async () => {
    const { controller, load } = setup();
    expect(await controller.login()).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('com mais de um minuto pela frente, é o guardado, sem rede', async () => {
    const { controller, load } = setup({ signedIn: expiring(61) });
    expect(await controller.login()).toBe('velho');
    expect(load).not.toHaveBeenCalled();
  });

  it('quase vencido, renova antes e manda o novo', async () => {
    const { controller, auth } = setup({ signedIn: expiring(59), auth: (store) => ({ refresh: () => Promise.resolve(store.set(ACCOUNT_KEY, expiring(3600, 'novo'))) }) });
    expect(await controller.login()).toBe('novo');
    expect(auth.refresh).toHaveBeenCalledOnce();
  });

  it('a renovação que falha, ou que passa de 2 s, não segura ninguém: vai o que há, e o servidor decide', async () => {
    const failing = setup({ signedIn: expiring(-5), auth: () => ({ refresh: () => Promise.reject(new Error('fora do ar')) }) });
    expect(await failing.controller.login()).toBe('velho');

    const slow = setup({ signedIn: expiring(59), auth: () => ({ refresh: () => new Promise(() => undefined) }) });
    const settled = vi.fn();
    void slow.controller.login().then(settled);
    await vi.advanceTimersByTimeAsync(1_999);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toHaveBeenCalledExactlyOnceWith('velho');
  });

  it('a sessão que some na renovação vira convidado', async () => {
    const { controller } = setup({ signedIn: expiring(-5), auth: (store) => ({ refresh: () => Promise.resolve(store.remove(ACCOUNT_KEY)) }) });
    expect(await controller.login()).toBeNull();
  });

  it('um login que o servidor nem leria não é mandado', async () => {
    const at = (bytes: number) => setup({ signedIn: expiring(3600, 'x'.repeat(bytes)) }).controller.login();
    expect(await at(LIMITS.loginBytes)).toHaveLength(LIMITS.loginBytes);
    expect(await at(LIMITS.loginBytes + 1)).toBeNull();
  });
});
