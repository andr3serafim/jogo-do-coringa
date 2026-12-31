import { CODE_ALPHABET } from '@coringa/protocol';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';
import type { Role } from './bank.ts';
import { Friends } from './friends.ts';
import type { Answer, FriendList } from './friends.ts';

let bank: Bank;
let friends: Friends;
let ana: string;
let bia: string;

beforeAll(async () => {
  bank = await Bank.open();
}, 60_000);
afterAll(() => bank.close());

beforeEach(async () => {
  await bank.reset();
  await bank.set('friends_on', 1, '-infinity');
  friends = new Friends(bank);
  ana = await friends.person('Ana');
  bia = await friends.person('Bia');
});

const CODE = new RegExp(`^[${CODE_ALPHABET}]{8}$`);
const NOBODY = '00000000-0000-4000-8000-000000000000';
/** Uma função de dentro, chamada como dono do banco. */
const inside = async <T>(sql: string, params: unknown[] = []): Promise<T> => (await bank.query<{ out: T }>(`select private.${sql} as out`, params))[0]!.out;

/** Todas as funções de amigos que a web chama. */
const CALLS = ['my_friends()', 'set_doors(true, true)', 'new_friend_code()'];

describe('quem pode chamar', () => {
  it.each(CALLS)('%s: só quem está na conta', async (fn) => {
    for (const role of ['anon', 'authenticated', 'service_role'] as Role[]) {
      for (const schema of ['public', 'private']) {
        const { code } = await bank.as(role, `select ${schema}.${fn}`, [], ana);
        expect([schema, role, code]).toEqual([schema, role, role === 'authenticated' ? undefined : '42501']);
      }
    }
  });

  it.each(CALLS)('%s: sem sessão, recusa; bloqueada no painel, também; e, com os amigos desligados, nada', async (fn) => {
    expect((await bank.as('authenticated', `select public.${fn}`)).code).toBe('42501');
    await bank.set('friends_on', 0, '-infinity');
    expect(await friends.call(ana, fn)).toBeNull();
    await bank.query(`delete from private.game_values where key = 'friends_on'`);
    expect(await friends.call(ana, fn)).toBeNull();
    await bank.query(`insert into private.blocks (account, reason) values ($1, 'teste')`, [ana]);
    await expect(friends.call(ana, fn)).rejects.toThrow('BLOCK');
  });

  it.each(['friends_open()', `lock_pair('${NOBODY}', '${NOBODY}')`, 'new_code()'])('private.%s: ninguém', async (fn) => {
    for (const role of ['anon', 'authenticated', 'service_role'] as Role[]) {
      expect((await bank.as(role, `select private.${fn}`, [], ana)).code).toBe('42501');
    }
  });

  it.each(['friendships', 'friend_requests', 'barred'])('ninguém lê a tabela %s direto', async (table) => {
    for (const role of ['anon', 'authenticated', 'service_role'] as Role[]) {
      expect((await bank.as(role, `select * from private.${table}`, [], ana)).code).toBe('42501');
    }
    expect(await bank.query('select relrowsecurity as rls from pg_class where oid = $1::regclass', [`private.${table}`])).toEqual([{ rls: true }]);
  });
});

it('a migração deixa os amigos desligados, com os números aprovados', async () => {
  const migrated = await Bank.open();
  const rows = await migrated.query(`select key, value from private.game_values where key like 'friend%' order by key collate "C"`);
  await migrated.close();
  expect(rows).toEqual([
    { key: 'friend_asks_day', value: 20 },
    { key: 'friend_days', value: 30 },
    { key: 'friend_finds_day', value: 100 },
    { key: 'friend_limit', value: 100 },
    { key: 'friends_on', value: 0 },
  ]);
}, 60_000);

describe('a primeira visita', () => {
  it('conta nova: fechada a estranhos, sem ninguém', async () => {
    expect(await friends.list(ana)).toEqual({
      code: expect.stringMatching(CODE),
      asked: false,
      doors: { nickname: false, queue: false },
      limit: 100,
      friends: [],
      received: [],
      sent: [],
      barred: [],
    } satisfies FriendList);
  });

  it('responder que não também é responder', async () => {
    const answer = await friends.doors(ana, false, false);
    expect(answer.result).toBe('OK');
    expect(answer.friends).toEqual({ ...(await friends.list(ana)), asked: true, doors: { nickname: false, queue: false } });
  });

  it('cada chave é uma, e trocar depois não apaga a primeira resposta', async () => {
    expect((await friends.doors(ana, true, false)).friends.doors).toEqual({ nickname: true, queue: false });
    const [first] = await bank.query('select doors_at from private.profiles where account = $1', [ana]);
    expect((await friends.doors(ana, false, true)).friends.doors).toEqual({ nickname: false, queue: true });
    expect(await bank.query('select doors_at from private.profiles where account = $1', [ana])).toEqual([first]);
    expect((await friends.list(bia)).doors).toEqual({ nickname: false, queue: false });
  });
});

describe('o código', () => {
  it('nasce na primeira visita, e é sempre o mesmo, um para cada conta', async () => {
    const code = await friends.code(ana);
    expect(await friends.code(ana)).toBe(code);
    expect(await friends.code(bia)).not.toBe(code);
  });

  it('gerar outro troca o código, e só o de quem pediu', async () => {
    const [mine, hers] = [await friends.code(ana), await friends.code(bia)];
    const answer = await friends.call<Answer>(ana, 'new_friend_code()');
    expect(answer).toEqual({ result: 'OK', friends: { ...(await friends.list(ana)), code: expect.stringMatching(CODE) } });
    expect(answer.friends.code).not.toBe(mine);
    expect(await friends.code(ana)).toBe(answer.friends.code);
    expect(await friends.code(bia)).toBe(hers);
  });

  it('sem apelido não há código, nem pedindo outro; com ele, nasce', async () => {
    const nameless = await friends.person();
    expect((await friends.list(nameless)).code).toBeNull();
    expect(await friends.call<Answer>(nameless, 'new_friend_code()')).toMatchObject({ result: 'NO_NICKNAME', friends: { code: null } });
    await friends.name(nameless, 'Duda');
    expect(await friends.code(nameless)).toMatch(CODE);
  });

  it('usa o alfabeto inteiro das salas, em qualquer lugar', async () => {
    const codes = (await bank.query<{ code: string }>('select private.new_code() as code from generate_series(1, 600)')).map(({ code }) => code);
    expect(codes.filter((code) => !CODE.test(code))).toEqual([]);
    expect(new Set(codes).size).toBe(600);
    for (let place = 0; place < 8; place++) expect(new Set(codes.map((code) => code[place])).size, `lugar ${place + 1}`).toBe(CODE_ALPHABET.length);
  });
});

describe('a trava dos dois', () => {
  it('vale em qualquer ordem, e diz se uma das contas já não existe', async () => {
    expect(await inside('lock_pair($1, $2)', [ana, bia])).toBe(true);
    expect(await inside('lock_pair($1, $2)', [bia, ana])).toBe(true);
    expect(await inside('lock_pair($1, $2)', [ana, NOBODY])).toBe(false);
    expect(await inside('lock_pair($1, $2)', [NOBODY, ana])).toBe(false);
  });

  it('serve a quem nunca abriu o jogo com a conta', async () => {
    const [new1, new2] = [await bank.account(), await bank.account()];
    expect(await inside('lock_pair($1, $2)', [new1, new2])).toBe(true);
    expect(await bank.query('select count(*)::integer as n from private.profiles where account in ($1, $2)', [new1, new2])).toEqual([{ n: 2 }]);
  });
});
