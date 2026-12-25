// A conta lida da sessão que o cliente do Supabase guarda no navegador, e o que a volta do Google traz no endereço.
import { describe, expect, it } from 'vitest';
import { ACCOUNT_KEY, initialOf, parseSignInReturn, readAccount, readLogin } from '../../src/model/account.ts';
import { safeStore } from '../../src/model/storage.ts';

const PHOTO = 'https://lh3.googleusercontent.com/a/foto=s96-c';

function withSession(session: unknown) {
  const { store } = safeStore(undefined);
  store.set(ACCOUNT_KEY, typeof session === 'string' ? session : JSON.stringify(session));
  return store;
}
const user = (user_metadata: unknown, email?: unknown) => ({ access_token: 't', user: { id: 'u1', email, user_metadata } });

describe('readLogin', () => {
  it('é o token da sessão, com a hora em que vence em milissegundos', () => {
    expect(readLogin(withSession({ access_token: 'a.b.c', expires_at: 1_800_000_000 }))).toEqual({ token: 'a.b.c', expiresAt: 1_800_000_000_000 });
  });

  it('sem a hora, vale como vencido', () => {
    for (const expires_at of [undefined, null, 'amanhã']) {
      expect(readLogin(withSession({ access_token: 'a.b.c', expires_at }))).toEqual({ token: 'a.b.c', expiresAt: 0 });
    }
  });

  it('sem sessão, ou com uma que não se lê, é nenhum', () => {
    expect(readLogin(safeStore(undefined).store)).toBeNull();
    for (const session of ['{', 'null', '[]', {}, { access_token: '' }, { access_token: 7 }]) expect(readLogin(withSession(session))).toBeNull();
  });
});

describe('readAccount', () => {
  it('o apelido é o da conta, nunca o nome do Google', () => {
    expect(readAccount(withSession(user({ full_name: 'Maria Souza', name: 'Maria', apelido: 'Duda', avatar_url: PHOTO })))).toEqual({
      id: 'u1',
      nickname: 'Duda',
      email: null,
      photo: PHOTO,
      saved: {},
    });
    expect(readAccount(withSession(user({ full_name: 'Maria Souza', name: 'Maria' })))).toEqual({ id: 'u1', nickname: null, email: null, photo: null, saved: {} });
  });

  it('um apelido que o jogo recusaria conta como nenhum', () => {
    for (const apelido of ['', '   ', 'a'.repeat(21), 7, null]) {
      expect(readAccount(withSession(user({ apelido })))?.nickname).toBeNull();
    }
  });

  it('o e-mail é o que o serviço guarda para a conta, nunca o dos dados que a pessoa pode mudar', () => {
    expect(readAccount(withSession(user({ email: 'outra@exemplo.test' }, 'maria@exemplo.test')))?.email).toBe('maria@exemplo.test');
    for (const email of [undefined, null, '', 7]) {
      expect(readAccount(withSession(user({ email: 'outra@exemplo.test' }, email)))?.email).toBeNull();
    }
  });

  it('a foto vem de avatar_url ou picture, e só do endereço das fotos do Google', () => {
    expect(readAccount(withSession(user({ picture: PHOTO })))?.photo).toBe(PHOTO);
    for (const avatar_url of ['http://lh3.googleusercontent.com/a', 'https://exemplo.test/a.png', 'https://lh3.googleusercontent.com.exemplo.test/a', 'javascript:1', 3]) {
      expect(readAccount(withSession(user({ avatar_url })))?.photo).toBeNull();
    }
  });

  it('sem sessão, ou com uma estragada, é convidado', () => {
    expect(readAccount(safeStore(undefined).store)).toBeNull();
    for (const broken of ['{', '[]', 'null', '"x"', {}, { user: null }, { user: {} }, { user: { id: '' } }, { user: { id: 3 } }]) {
      expect(readAccount(withSession(broken))).toBeNull();
    }
    expect(readAccount(withSession({ user: { id: 'u1' } }))).toEqual({ id: 'u1', nickname: null, email: null, photo: null, saved: {} });
  });
});

describe('initialOf', () => {
  it.each([
    ['  érica', 'É'],
    ['🃏 Zé', '🃏'],
    ['', '?'],
    [null, '?'],
  ])('%s → %s', (name, initial) => {
    expect(initialOf(name)).toBe(initial);
  });
});

describe('parseSignInReturn', () => {
  it.each([
    ['?code=abc', '', { kind: 'code', code: 'abc' }],
    ['?error=access_denied&error_description=x', '', { kind: 'cancelled' }],
    ['', '#error=access_denied', { kind: 'cancelled' }],
    ['?error=server_error', '', { kind: 'failed' }],
    ['?error=server_error&code=abc', '', { kind: 'failed' }],
    ['?code=', '', { kind: 'none' }],
    ['', '', { kind: 'none' }],
  ])('%s %s', (search, hash, expected) => {
    expect(parseSignInReturn(search, hash)).toEqual(expected);
  });
});
