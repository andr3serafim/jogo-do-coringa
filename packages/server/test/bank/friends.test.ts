import { CODE_ALPHABET } from '@coringa/protocol';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';
import type { Role } from './bank.ts';
import { Friends } from './friends.ts';
import type { Answer, Found, FriendList } from './friends.ts';

let bank: Bank;
let friends: Friends;
let ana: string;
let bia: string;
let caio: string;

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
  caio = await friends.person('Caio');
});

const CODE = new RegExp(`^[${CODE_ALPHABET}]{8}$`);
const NOBODY = '00000000-0000-4000-8000-000000000000';
/** Uma função de dentro, chamada como dono do banco. */
const inside = async <T>(sql: string, params: unknown[] = []): Promise<T> => (await bank.query<{ out: T }>(`select private.${sql} as out`, params))[0]!.out;

/** Todas as funções de amigos que a web chama. */
const CALLS = [
  'my_friends()',
  'set_doors(true, true)',
  'new_friend_code()',
  `find_friend('Zeca')`,
  `ask_friend('Zeca')`,
  `answer_friend('${NOBODY}', true)`,
  `cancel_request('${NOBODY}')`,
  `remove_friend('${NOBODY}')`,
  `bar_friend('${NOBODY}')`,
  `unbar('${NOBODY}')`,
];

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

  it.each([
    'friends_open()',
    `lock_pair('${NOBODY}', '${NOBODY}')`,
    'new_code()',
    `reach('Zeca')`,
    `standing('${NOBODY}', '${NOBODY}', 'CODE')`,
    `ask('${NOBODY}', '${NOBODY}', 'CODE')`,
    `friends_of('${NOBODY}')`,
    `other_of('${NOBODY}', '${NOBODY}')`,
  ])('private.%s: ninguém', async (fn) => {
    for (const role of ['anon', 'authenticated', 'service_role'] as Role[]) {
      expect((await bank.as(role, `select private.${fn}`, [], ana)).code).toBe('42501');
    }
  });

  it.each(['friendships', 'friend_requests', 'barred', 'friend_invites'])('ninguém lê a tabela %s direto', async (table) => {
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
    { key: 'friend_invite_hours', value: 24 },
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

/** Um pedido da Bia à Ana, pelo código, e o id dele na lista da Ana. */
async function asked(from = bia, to = ana): Promise<string> {
  expect((await friends.ask(from, await friends.code(to))).result).toBe('SENT');
  return (await friends.list(to)).received[0]!.id;
}
/** As duas já amigas; devolve o id da amizade. */
async function befriended(one = bia, two = ana): Promise<string> {
  const request = await asked(one, two);
  expect((await friends.answer(two, request, true)).result).toBe('FRIENDS');
  return request;
}
/** Tudo o que há entre pessoas, para provar que nada mudou. */
const everything = (): Promise<unknown[]> =>
  bank.query(`select (select jsonb_agg(f order by f.id) from private.friendships as f) as friendships,
    (select jsonb_agg(r order by r.id) from private.friend_requests as r) as requests, (select jsonb_agg(b order by b.id) from private.barred as b) as barred`);
const spent = async (account: string): Promise<{ finds: number; asks: number }> =>
  (await bank.query<{ finds: number; asks: number }>('select friend_finds as finds, friend_asks as asks from private.profiles where account = $1', [account]))[0]!;

describe('achar', () => {
  it('pelo código, com espaço ou hífen no meio e em minúsculas', async () => {
    const code = await friends.code(ana);
    const found: Found = { result: 'FOUND', id: null, person: { nickname: 'Ana', level: 1 } };
    for (const handle of [code, `${code.slice(0, 4)} ${code.slice(4)}`.toLowerCase(), ` ${code.slice(0, 4)}-${code.slice(4)} `]) {
      expect(await friends.find(bia, handle), handle).toEqual(found);
    }
  });

  it('gerado outro código, o antigo não acha ninguém', async () => {
    const old = await friends.code(ana);
    const { code } = (await friends.call<Answer>(ana, 'new_friend_code()')).friends;
    expect((await friends.find(bia, old)).result).toBe('NOBODY');
    expect((await friends.find(bia, code!)).result).toBe('FOUND');
  });

  it('pelo apelido inteiro, com outra caixa, acento e espaço, se a pessoa deixou', async () => {
    await friends.doors(caio, true, false);
    for (const handle of ['Caio', ' cáIO ', 'C a i o']) expect((await friends.find(bia, handle)).person, handle).toEqual({ nickname: 'Caio', level: 1 });
  });

  it('um pedaço, a chave desligada, o apelido solto, o vazio e o que não existe dão a mesma resposta', async () => {
    await friends.doors(caio, true, false);
    await friends.doors(ana, false, true);
    await friends.name(caio, 'Caíque');
    const nobody: Found = { result: 'NOBODY', id: null, person: null };
    for (const handle of ['Caíq', 'Ana', 'Caio', '', '  ', null, 'Zeca', '7HTR 4WPN']) expect(await friends.find(bia, handle), String(handle)).toEqual(nobody);
    expect((await friends.find(bia, 'caique')).result).toBe('FOUND');
  });

  it('a si mesma, pelos dois caminhos', async () => {
    for (const handle of [await friends.code(ana), 'ana']) expect(await friends.find(ana, handle)).toEqual({ result: 'SELF', id: null, person: null });
  });

  it('a conta bloqueada no painel não aparece', async () => {
    const code = await friends.code(ana);
    await bank.query(`insert into private.blocks (account, reason) values ($1, 'teste')`, [ana]);
    expect((await friends.find(bia, code)).result).toBe('NOBODY');
  });

  it('amigo, pedido meu e pedido dela aparecem com o id, também com as chaves desligadas', async () => {
    const friendship = await befriended();
    const request = await asked(caio, ana);
    const person = { nickname: 'Ana', level: 1 };
    expect(await friends.find(bia, 'Ana')).toEqual({ result: 'FRIEND', id: friendship, person });
    expect(await friends.find(caio, 'Ana')).toEqual({ result: 'SENT', id: request, person });
    expect(await friends.find(ana, 'Caio')).toEqual({ result: 'RECEIVED', id: request, person: { nickname: 'Caio', level: 1 } });
  });

  it('com o XP desligado, sem nível', async () => {
    await bank.set('xp_on', 0, '-infinity');
    expect((await friends.find(bia, await friends.code(ana))).person).toEqual({ nickname: 'Ana', level: null });
  });

  it('sem apelido, não procura nem pede, e não gasta nada', async () => {
    const nameless = await friends.person();
    const code = await friends.code(ana);
    expect(await friends.find(nameless, code)).toEqual({ result: 'NO_NICKNAME', id: null, person: null });
    expect((await friends.ask(nameless, code)).result).toBe('NO_NICKNAME');
    expect(await spent(nameless)).toEqual({ finds: 0, asks: 0 });
  });

  it('a 101ª busca do dia espera, também para pedir, e no dia seguinte volta', async () => {
    const code = await friends.code(ana);
    for (let n = 1; n <= 99; n++) await friends.find(bia, 'ninguém');
    expect((await friends.ask(bia, code)).result).toBe('SENT');
    expect(await friends.find(bia, code)).toEqual({ result: 'WAIT', id: null, person: null });
    expect((await friends.ask(bia, await friends.code(caio))).result).toBe('WAIT');
    expect(await spent(bia)).toEqual({ finds: 100, asks: 1 });
    await friends.pass(1);
    expect((await friends.find(bia, code)).result).toBe('SENT');
    expect(await spent(bia)).toEqual({ finds: 1, asks: 0 });
  });
});

it('quem registra como apelido o código de outra pessoa não fica no lugar dela', async () => {
  const code = await friends.code(caio);
  const impostor = await friends.person(`${code.slice(0, 4)} ${code.slice(4)}`);
  await friends.doors(impostor, true, true);
  expect((await friends.find(bia, code)).person?.nickname).toBe('Caio');
  expect((await friends.ask(bia, code)).friends.sent.map(({ nickname }) => nickname)).toEqual(['Caio']);
  expect((await friends.list(caio)).received).toHaveLength(1);
  expect((await friends.list(impostor)).received).toEqual([]);
});

describe('pedir', () => {
  it('aparece dos dois lados, com a origem', async () => {
    const answer = await friends.ask(bia, await friends.code(ana));
    const at = expect.any(String);
    const id = expect.any(String);
    expect(answer).toEqual({ result: 'SENT', friends: await friends.list(bia) });
    expect(answer.friends.sent).toEqual([{ id, nickname: 'Ana', level: 1, at }]);
    expect((await friends.list(ana)).received).toEqual([{ id: answer.friends.sent[0]!.id, nickname: 'Bia', level: 1, origin: 'CODE', at }]);
    await friends.doors(ana, true, false);
    await friends.ask(caio, 'ana');
    expect((await friends.list(ana)).received.map(({ nickname, origin }) => [nickname, origin])).toEqual([['Caio', 'NICKNAME'], ['Bia', 'CODE']]);
  });

  it('repetir não faz outro pedido nem gasta outro', async () => {
    await asked();
    expect((await friends.ask(bia, await friends.code(ana))).friends.sent).toHaveLength(1);
    expect(await spent(bia)).toEqual({ finds: 2, asks: 1 });
  });

  it('a si mesma, a ninguém e a quem já é amigo não gasta pedido', async () => {
    const mine = await friends.code(ana);
    await befriended();
    expect((await friends.ask(ana, mine)).result).toBe('SELF');
    expect((await friends.ask(ana, 'ninguém')).result).toBe('NOBODY');
    expect((await friends.ask(ana, await friends.code(bia))).result).toBe('FRIEND');
    expect(await spent(ana)).toEqual({ finds: 3, asks: 0 });
  });

  it('o 21º do dia espera, cancelar não devolve o gasto, e quem recusou também conta', async () => {
    const people = await Promise.all(Array.from({ length: 20 }, (_, n) => friends.person(`Pessoa ${n + 1}`)));
    for (const one of people) expect((await friends.ask(bia, await friends.code(one))).result).toBe('SENT');
    expect((await friends.ask(bia, await friends.code(ana))).result).toBe('DAY');
    const { sent } = await friends.list(bia);
    expect(sent).toHaveLength(20);
    const id = sent.find(({ nickname }) => nickname === 'Pessoa 7')!.id;
    await friends.answer(people[6]!, id, false);
    expect((await friends.cancel(bia, id)).result).toBe('OK');
    expect((await friends.ask(bia, await friends.code(people[6]!))).result).toBe('DAY');
    expect((await friends.list(ana)).received).toEqual([]);
    await friends.pass(1);
    expect((await friends.ask(bia, await friends.code(ana))).result).toBe('SENT');
  });

  it('os dois pedem: uma amizade e nenhum pedido, sem gastar o do segundo', async () => {
    const request = await asked();
    const answer = await friends.ask(ana, await friends.code(bia));
    expect(answer.result).toBe('FRIENDS');
    expect(answer.friends).toMatchObject({ friends: [{ id: request, nickname: 'Bia' }], received: [], sent: [] });
    expect(await friends.list(bia)).toMatchObject({ friends: [{ id: request, nickname: 'Ana' }], received: [], sent: [] });
    expect((await spent(ana)).asks).toBe(0);
  });

  it('com 100 amigos, a lista está cheia, também para quem já me pediu', async () => {
    await friends.crowd(ana, 100);
    expect((await friends.ask(ana, await friends.code(bia))).result).toBe('FULL');
    await asked();
    expect((await friends.ask(ana, await friends.code(bia))).result).toBe('FULL');
    expect((await friends.list(ana)).received).toHaveLength(1);
    expect((await spent(ana)).asks).toBe(0);
  });
});

describe('o tempo de um pedido', () => {
  it('29 dias, vivo; 30, some dos dois lados e do banco', async () => {
    await asked();
    await friends.pass(29);
    expect((await friends.list(ana)).received).toHaveLength(1);
    expect((await friends.list(bia)).sent).toHaveLength(1);
    await friends.pass(1);
    expect((await friends.find(bia, await friends.code(ana))).result).toBe('FOUND');
    expect((await friends.list(caio)).received).toEqual([]);
    expect(await bank.query('select from private.friend_requests')).toEqual([]);
    expect((await friends.list(ana)).received).toEqual([]);
    expect((await friends.list(bia)).sent).toEqual([]);
  });

  it('recusado no dia 29 e refeito no 31: quem pediu lê "enviado", e nada chega', async () => {
    const request = await asked();
    await friends.pass(29);
    await friends.answer(ana, request, false);
    await friends.pass(2);
    expect((await friends.list(bia)).sent).toEqual([]);
    expect((await friends.ask(bia, await friends.code(ana))).result).toBe('SENT');
    expect((await friends.list(bia)).sent).toHaveLength(1);
    expect((await friends.list(ana)).received).toEqual([]);
  });

  it('refeito 30 dias depois da recusa, chega', async () => {
    await friends.answer(ana, await asked(), false);
    await friends.pass(30);
    await asked();
  });

  it('cancelar e pedir de novo não apaga a recusa', async () => {
    const request = await asked();
    await friends.answer(ana, request, false);
    await friends.cancel(bia, request);
    expect((await friends.ask(bia, await friends.code(ana))).result).toBe('SENT');
    expect((await friends.list(ana)).received).toEqual([]);
  });

  it('cancelar sem recusa e pedir de novo chega', async () => {
    await friends.cancel(bia, await asked());
    await asked();
  });
});

describe('responder', () => {
  it('aceitar: os dois se veem, com o nível e a moldura, e repetir diz o mesmo', async () => {
    await bank.set('coins_on', 1, '-infinity');
    await inside('deliver($1, $2, $3, $4, $5::jsonb)', [bia, 'autor:teste', 'GIFT', 0, '{"moldura-casa": 1}']);
    await friends.call(bia, 'wear($1, $2)', ['frame', 'moldura-casa']);
    const request = await asked();
    const answer = await friends.answer(ana, request, true);
    expect(answer).toMatchObject({ result: 'FRIENDS', friends: { received: [], friends: [{ id: request, nickname: 'Bia', level: 1, frame: 'moldura-casa' }] } });
    expect((await friends.list(bia)).friends).toEqual([{ id: request, nickname: 'Ana', level: 1, frame: null }]);
    expect((await friends.list(bia)).sent).toEqual([]);
    expect(await friends.answer(ana, request, true)).toEqual(answer);
    expect(await friends.answer(ana, request, false)).toEqual(answer);
  });

  it('recusar é em silêncio, e repetir diz o mesmo', async () => {
    const request = await asked();
    const before = await friends.list(bia);
    const answer = await friends.answer(ana, request, false);
    expect(answer).toMatchObject({ result: 'REFUSED', friends: { received: [], friends: [] } });
    expect(await friends.answer(ana, request, false)).toEqual(answer);
    expect(await friends.list(bia)).toEqual(before);
    expect(await friends.find(bia, await friends.code(ana))).toMatchObject({ result: 'SENT', id: request });
  });

  it('quem recusou ainda pode aceitar, por outro aparelho, ou pedir de volta: amigos na hora', async () => {
    const request = await asked();
    await friends.answer(ana, request, false);
    expect((await friends.answer(ana, request, true)).result).toBe('FRIENDS');
    const other = await asked(caio, ana);
    await friends.answer(ana, other, false);
    expect((await friends.ask(ana, await friends.code(caio))).result).toBe('FRIENDS');
  });

  it('o pedido de outra pessoa, o inventado, o próprio, o cancelado e o vencido não estão mais aqui', async () => {
    const request = await asked();
    const before = await everything();
    for (const [who, id] of [[caio, request], [bia, request], [ana, crypto.randomUUID()], [ana, null]] as const) {
      for (const accept of [true, false]) expect((await friends.answer(who, id, accept)).result).toBe('GONE');
    }
    expect(await everything()).toEqual(before);
    await friends.cancel(bia, request);
    expect((await friends.answer(ana, request, true)).result).toBe('GONE');
    const late = await asked();
    await friends.pass(30);
    expect((await friends.answer(ana, late, true)).result).toBe('GONE');
    expect((await friends.list(ana)).friends).toEqual([]);
  });
});

describe('o limite de 100', () => {
  it('o 100º entra; o 101º espera na lista até alguém sair', async () => {
    await friends.crowd(ana, 99);
    await befriended();
    const request = await asked(caio, ana);
    const full = await friends.answer(ana, request, true);
    expect(full.result).toBe('FULL');
    expect(full.friends.friends).toHaveLength(100);
    expect(full.friends.received.map(({ id }) => id)).toEqual([request]);
    expect((await friends.remove(ana, full.friends.friends[0]!.id)).result).toBe('OK');
    expect((await friends.answer(ana, request, true)).result).toBe('FRIENDS');
  });

  it('a lista cheia é a de quem pediu', async () => {
    const request = await asked();
    await friends.crowd(bia, 100);
    const answer = await friends.answer(ana, request, true);
    expect(answer).toMatchObject({ result: 'FULL_OTHER', friends: { friends: [], received: [{ id: request }] } });
    expect((await friends.ask(ana, await friends.code(bia))).result).toBe('FULL_OTHER');
  });
});

describe('cancelar', () => {
  it('some dos dois lados, e repetir diz o mesmo', async () => {
    const request = await asked();
    expect(await friends.cancel(bia, request)).toMatchObject({ result: 'OK', friends: { sent: [] } });
    expect((await friends.list(ana)).received).toEqual([]);
    expect((await friends.cancel(bia, request)).result).toBe('OK');
  });

  it('já aceito: são amigos. De outra pessoa, ou inventado: não está mais aqui', async () => {
    const request = await asked();
    const before = await everything();
    for (const [who, id] of [[ana, request], [caio, request], [bia, crypto.randomUUID()]] as const) expect((await friends.cancel(who, id)).result).toBe('GONE');
    expect(await everything()).toEqual(before);
    await friends.answer(ana, request, true);
    expect(await friends.cancel(bia, request)).toMatchObject({ result: 'FRIENDS', friends: { friends: [{ id: request }] } });
  });
});

describe('remover', () => {
  it('some dos dois lados, e um pedido novo chega', async () => {
    const friendship = await befriended();
    expect(await friends.remove(ana, friendship)).toMatchObject({ result: 'OK', friends: { friends: [] } });
    expect((await friends.list(bia)).friends).toEqual([]);
    expect((await friends.remove(ana, friendship)).result).toBe('OK');
    await asked();
  });

  it('a amizade de outras pessoas fica como está, por qualquer porta', async () => {
    const friendship = await befriended();
    const before = await everything();
    expect((await friends.remove(caio, friendship)).result).toBe('OK');
    expect((await friends.unbar(caio, friendship)).result).toBe('OK');
    for (const answer of [await friends.bar(caio, friendship), await friends.cancel(caio, friendship), await friends.answer(caio, friendship, true)]) {
      expect(answer.result).toBe('GONE');
    }
    expect(await everything()).toEqual(before);
  });
});

describe('bloquear', () => {
  const barredBia = (id: string) => [{ id, nickname: 'Bia', level: 1 }];

  it('pela amizade: desfaz, e repetir diz o mesmo', async () => {
    const friendship = await befriended();
    const answer = await friends.bar(ana, friendship);
    expect(answer).toMatchObject({ result: 'OK', friends: { friends: [], barred: barredBia(friendship) } });
    expect(await friends.bar(ana, friendship)).toEqual(answer);
    expect(await friends.list(bia)).toMatchObject({ friends: [], sent: [], received: [], barred: [] });
  });

  it.each(['à vista', 'recusado', 'cancelado'])('por um pedido %s', async (how) => {
    const request = await asked();
    if (how === 'recusado') await friends.answer(ana, request, false);
    if (how === 'cancelado') await friends.cancel(bia, request);
    expect((await friends.bar(ana, request)).friends).toMatchObject({ received: [], barred: barredBia(request) });
    expect((await friends.bar(ana, request)).result).toBe('OK');
  });

  it('o pedido dela some até desbloquear, e o "enviado" dela segue igual o tempo todo', async () => {
    const request = await asked();
    const before = await friends.list(bia);
    expect((await friends.bar(ana, request)).friends.received).toEqual([]);
    expect(await friends.list(bia)).toEqual(before);
    expect(await friends.unbar(ana, request)).toMatchObject({ result: 'OK', friends: { barred: [], received: [{ id: request, nickname: 'Bia' }] } });
    expect((await friends.unbar(ana, request)).result).toBe('OK');
    expect(await friends.list(bia)).toEqual(before);
  });

  it('desbloquear esquece também a recusa de antes: o pedido parado volta, e dá para aceitar', async () => {
    const request = await asked();
    await friends.answer(ana, request, false);
    await friends.bar(ana, request);
    const before = await friends.list(bia);
    expect((await friends.unbar(ana, request)).friends.received).toMatchObject([{ id: request }]);
    expect(await friends.list(bia)).toEqual(before);
    expect((await friends.answer(ana, request, true)).result).toBe('FRIENDS');
  });

  it('recusada, cancelou, e a Ana desbloqueou: o pedido novo dela chega', async () => {
    const request = await asked();
    await friends.answer(ana, request, false);
    await friends.bar(ana, request);
    await friends.cancel(bia, request);
    expect((await friends.unbar(ana, request)).friends.received).toEqual([]);
    await friends.ask(bia, await friends.code(ana));
    expect((await friends.list(ana)).received).toMatchObject([{ nickname: 'Bia' }]);
  });

  it('o pedido feito durante o bloqueio aparece ao desbloquear, com a hora em que saiu', async () => {
    const friendship = await befriended();
    await friends.bar(ana, friendship);
    await inside('ask($1, $2, $3)', [bia, ana, 'INVITE']);
    const before = await friends.list(bia);
    expect((await friends.list(ana)).received).toEqual([]);
    expect((await friends.unbar(ana, friendship)).friends.received).toMatchObject([{ id: before.sent[0]!.id, origin: 'INVITE', at: before.sent[0]!.at }]);
    expect(await friends.list(bia)).toEqual(before);
  });

  it('sem bloqueio a desfazer, a recusa fica: o id do pedido recusado não serve de atalho', async () => {
    const request = await asked();
    await friends.answer(ana, request, false);
    expect((await friends.unbar(ana, request)).friends.received).toEqual([]);
  });

  it('desbloquear uma pessoa não mexe na recusa de outra', async () => {
    await friends.answer(ana, await asked(caio, ana), false);
    const request = await asked();
    await friends.bar(ana, request);
    expect((await friends.unbar(ana, request)).friends.received).toMatchObject([{ nickname: 'Bia' }]);
  });

  it('cancela o meu pedido a ela', async () => {
    const old = await asked();
    await friends.cancel(bia, old);
    expect((await friends.ask(ana, await friends.code(bia))).result).toBe('SENT');
    expect((await friends.bar(ana, old)).friends.sent).toEqual([]);
    expect((await friends.list(bia)).received).toEqual([]);
  });

  it('quem bloqueou também não acha nem pede, até desbloquear', async () => {
    const friendship = await befriended();
    const code = await friends.code(bia);
    await friends.bar(ana, friendship);
    expect((await friends.find(ana, code)).result).toBe('NOBODY');
    expect((await friends.ask(ana, code)).result).toBe('NOBODY');
    await friends.unbar(ana, friendship);
    expect((await friends.find(ana, code)).result).toBe('FOUND');
    await asked();
  });

  it('aceitar depois, por uma tela velha noutro aparelho, não faz amizade', async () => {
    const request = await asked();
    await friends.bar(ana, request);
    for (const accept of [true, false]) expect((await friends.answer(ana, request, accept)).result).toBe('GONE');
    expect((await friends.list(ana)).friends).toEqual([]);
  });

  it('um pedido surdo não serve de porta: quem o recebeu nunca o viu', async () => {
    await friends.answer(ana, await asked(), false);
    await friends.cancel(bia, (await friends.list(bia)).sent[0]!.id);
    await friends.ask(bia, await friends.code(ana));
    const deaf = (await friends.list(bia)).sent[0]!.id;
    expect((await friends.bar(ana, deaf)).result).toBe('GONE');
    expect((await friends.answer(ana, deaf, true)).result).toBe('GONE');
  });
});

describe('quem foi bloqueado não percebe', () => {
  /** O que a Bia recebe, com a mesma história até ali, se a Ana a bloqueou e se a causa foi inocente. */
  async function twice<T>(setup: () => Promise<unknown>, innocent: () => Promise<unknown>, look: () => Promise<T>): Promise<[T, T]> {
    const seen: T[] = [];
    for (const cause of [() => bank.query(`insert into private.barred (account, other, id) values ($1, $2, gen_random_uuid())`, [ana, bia]), innocent]) {
      await bank.query('delete from private.barred');
      await bank.query('delete from private.friend_requests');
      await bank.query('update private.profiles set friend_finds = 0, friend_asks = 0');
      await setup();
      await cause();
      seen.push(await look());
    }
    return [seen[0]!, seen[1]!];
  }
  /** Sem o id e a hora, que são outros a cada pedido. */
  const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value, (key, one: unknown) => ((key === 'id' || key === 'at') && one !== null ? key : one)));
  const request = (over: string): Promise<unknown> =>
    bank.query(`insert into private.friend_requests (sender, target, origin, muted, refused_at) values ($1, $2, 'INVITE', ${over})`, [bia, ana]);
  const PAST: [string, () => Promise<unknown>][] = [
    ['sem pedido', () => Promise.resolve()],
    ['com um pedido vivo de antes', () => request('false, now()')],
    ['com um pedido surdo', () => request('true, null')],
  ];

  it.each(PAST)('pelo código, %s: igual a um código trocado', async (_, setup) => {
    const code = await friends.code(ana);
    const change = (): Promise<unknown> => friends.call(ana, 'new_friend_code()');
    const look = async (): Promise<unknown> => plain([await friends.find(bia, code), await friends.ask(bia, code), await spent(bia)]);
    const [barred, innocent] = await twice(setup, change, look);
    expect(barred).toEqual(innocent);
    expect(barred).toMatchObject([{ result: 'NOBODY' }, { result: 'NOBODY' }, { finds: 2, asks: 0 }]);
  });

  it.each(PAST)('pelo apelido, %s: igual a uma chave desligada', async (past, setup) => {
    const open = async (): Promise<void> => {
      await friends.doors(ana, true, false);
      await setup();
    };
    const look = async (): Promise<unknown> => plain([await friends.find(bia, 'Ana'), await friends.ask(bia, 'Ana'), await spent(bia)]);
    const [barred, innocent] = await twice(open, () => friends.doors(ana, false, false), look);
    expect(barred).toEqual(innocent);
    const result = past === 'sem pedido' ? 'NOBODY' : 'SENT';
    expect(barred).toMatchObject([{ result }, { result }, { finds: 2, asks: 0 }]);
  });

  it.each([[0], [20]])('com %i pedidos gastos, pedir dá o mesmo a quem foi bloqueado e a quem não foi', async (asks) => {
    const spend = (): Promise<unknown> => bank.query('update private.profiles set friend_day = private.game_day(now()), friend_asks = $2 where account = $1', [bia, asks]);
    const look = async (): Promise<unknown> => [await inside('ask($1, $2, $3)', [bia, ana, 'INVITE']), await spent(bia), plain(await friends.list(bia))];
    const [barred, innocent] = await twice(spend, () => Promise.resolve(), look);
    expect(barred).toEqual(innocent);
    expect(barred).toMatchObject([asks === 0 ? 'SENT' : 'DAY', { asks: asks === 0 ? 1 : 20 }, {}]);
  });

  it('a amizade velha responde igual a quem foi bloqueado e a quem foi só removido', async () => {
    const seen: unknown[] = [];
    for (const leave of ['bar_friend', 'remove_friend']) {
      const friendship = await befriended();
      await friends.call(ana, `${leave}($1)`, [friendship]);
      seen.push([await friends.bar(bia, friendship), await friends.remove(bia, friendship), await friends.cancel(bia, friendship), await friends.answer(bia, friendship, true)]);
      await friends.unbar(ana, friendship);
    }
    expect(seen[0]).toEqual(seen[1]);
    expect(seen[0]).toMatchObject([{ result: 'GONE' }, { result: 'OK' }, { result: 'GONE' }, { result: 'GONE' }]);
  });
});

it('excluir a conta: some da lista, dos pedidos e dos bloqueados do outro, e nada dela sobra', async () => {
  const duda = await friends.person('Duda');
  await befriended(bia, ana);
  await asked(bia, caio);
  await friends.bar(duda, await asked(bia, duda));
  await friends.call(bia, 'delete_my_account()');
  expect(await friends.list(ana)).toMatchObject({ friends: [] });
  expect(await friends.list(caio)).toMatchObject({ received: [] });
  expect(await friends.list(duda)).toMatchObject({ barred: [] });
  expect(await everything()).toEqual([{ friendships: null, requests: null, barred: null }]);
});
