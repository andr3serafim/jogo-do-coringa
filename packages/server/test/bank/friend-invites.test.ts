import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';
import type { Role } from './bank.ts';
import { Friends } from './friends.ts';
import type { News } from './friends.ts';

let bank: Bank;
let friends: Friends;
let ana: string;
let bia: string;
let caio: string;
/** A amizade da Bia com o Caio, e a da Ana com o Caio. */
let withCaio: string;
let anaCaio: string;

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
  withCaio = await befriended(bia, caio);
  anaCaio = await befriended(ana, caio);
});

const NOBODY = '00000000-0000-4000-8000-000000000000';
async function befriended(one: string, two: string): Promise<string> {
  await friends.ask(one, await friends.code(two));
  const { id } = (await friends.list(two)).received[0]!;
  await friends.answer(two, id, true);
  return id;
}
/** A Bia convida o Caio; devolve o id do convite. */
async function invited(room = 'K7M2QX'): Promise<string> {
  const answer = await friends.invite(bia, withCaio, room);
  expect(answer.result).toBe('SENT');
  return answer.news.mine.find(({ friend }) => friend === withCaio)!.id;
}
/** O tempo passa para os convites. */
const pass = (hours: number): Promise<unknown> =>
  bank.query(
    `update private.friend_invites set sent_at = sent_at - make_interval(hours => $1), accepted_at = accepted_at - make_interval(hours => $1),
       declined_at = declined_at - make_interval(hours => $1), seen_at = seen_at - make_interval(hours => $1)`,
    [hours],
  );
const rows = (): Promise<{ id: string; room: string }[]> => bank.query('select * from private.friend_invites order by id');
const EMPTY: News = { requests: 0, invites: [], mine: [] };

describe('quem pode chamar', () => {
  const CALLS = [`invite_friend('${NOBODY}', 'K7M2QX', 300)`, `accept_invite('${NOBODY}')`, `dismiss_invite('${NOBODY}')`, `undo_invite('${NOBODY}')`];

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
    await bank.query(`insert into private.blocks (account, reason) values ($1, 'teste')`, [ana]);
    await expect(friends.call(ana, fn)).rejects.toThrow('BLOCK');
  });

  it.each(['invite_cutoff()', `invites_answer('OK')`, `secret_items('${NOBODY}')`])('private.%s: ninguém', async (fn) => {
    for (const role of ['anon', 'authenticated', 'service_role'] as Role[]) {
      expect((await bank.as(role, `select private.${fn}`, [], ana)).code).toBe('42501');
    }
  });

  it('o convite vale 24 horas', async () => {
    expect(await bank.query(`select value from private.game_values where key = 'friend_invite_hours'`)).toEqual([{ value: 24 }]);
  });
});

describe('convidar', () => {
  it('sem convite, nada de novo', async () => {
    expect(await friends.news(caio)).toEqual(EMPTY);
  });

  it('aparece só para o amigo, com quem chama, a sala e a vida; e quem convidou vê o que mandou', async () => {
    const answer = await friends.invite(bia, withCaio, 'K7M2QX', 500);
    const id = expect.stringMatching(/^[0-9a-f-]{36}$/) as string;
    const at = expect.any(String) as string;
    const mine = { id, friend: withCaio, nickname: 'Caio', level: 1, frame: null, room: 'K7M2QX', hp: 500, at, accepted: false, seen: false };
    expect(answer).toEqual({ result: 'SENT', news: { ...EMPTY, mine: [mine] } });
    const invite = { id, friend: withCaio, nickname: 'Bia', level: 1, frame: null, room: 'K7M2QX', host: 'Bia', hp: 500, at };
    expect(await friends.news(caio)).toEqual({ ...EMPTY, invites: [invite] });
    expect(await friends.news(ana)).toEqual(EMPTY);
    expect(await friends.news(bia)).toEqual(answer.news);
  });

  it('traz a moldura de quem chama, e o nível some com o XP desligado', async () => {
    await bank.query('select private.deliver($1, $2, $3, $4, $5::jsonb)', [bia, 'autor:1', 'GIFT', 0, '{"moldura-casa": 1}']);
    await friends.call(bia, 'wear($1, $2)', ['frame', 'moldura-casa']);
    await invited();
    const [seen] = (await friends.news(caio)).invites;
    expect(seen).toMatchObject({ frame: (await friends.list(caio)).friends.find(({ nickname }) => nickname === 'Bia')!.frame });
    await bank.set('xp_on', 0, '-infinity');
    expect((await friends.news(caio)).invites[0]!.level).toBeNull();
  });

  it('o segundo ao mesmo amigo fica no lugar do primeiro, com outro id, também depois de "Agora não" e de aceito', async () => {
    const first = await invited('AAA222');
    await friends.dismiss(caio, first);
    const second = await invited('BBB333');
    expect(second).not.toBe(first);
    expect((await friends.news(caio)).invites).toMatchObject([{ id: second, room: 'BBB333' }]);
    await friends.accept(caio, second);
    await friends.dismiss(bia, second);
    const third = await invited('CCC444');
    expect((await friends.news(bia)).mine).toMatchObject([{ id: third, room: 'CCC444', accepted: false, seen: false }]);
    expect((await friends.news(caio)).invites).toMatchObject([{ id: third, room: 'CCC444' }]);
    expect(await rows()).toHaveLength(1);
    // O toque atrasado no que já não existe.
    expect((await friends.accept(caio, first)).result).toBe('GONE');
  });

  it('convidar de novo recomeça as 24 horas', async () => {
    await invited();
    await pass(23);
    const id = await invited();
    await pass(2);
    expect((await friends.news(caio)).invites).toMatchObject([{ id }]);
  });

  it('os dois se convidam: um de cada lado', async () => {
    await invited('AAA222');
    await friends.invite(caio, withCaio, 'BBB333');
    expect(await friends.news(bia)).toMatchObject({ invites: [{ room: 'BBB333', nickname: 'Caio' }], mine: [{ room: 'AAA222' }] });
    expect(await friends.news(caio)).toMatchObject({ invites: [{ room: 'AAA222', nickname: 'Bia' }], mine: [{ room: 'BBB333' }] });
  });

  it('o mais novo vem primeiro, dos dois lados', async () => {
    await invited('AAA222');
    await pass(1);
    await friends.invite(ana, anaCaio, 'BBB333');
    expect((await friends.news(caio)).invites.map(({ nickname }) => nickname)).toEqual(['Ana', 'Bia']);
    const withAna = await befriended(bia, ana);
    await friends.invite(bia, withAna, 'CCC444');
    expect((await friends.news(bia)).mine.map(({ nickname }) => nickname)).toEqual(['Ana', 'Caio']);
  });

  it('quem não é amigo, a amizade de outros, a inventada e a que acabou: não há a quem', async () => {
    for (const [who, friendship] of [[ana, withCaio], [bia, NOBODY], [bia, null]] as const) {
      expect((await friends.invite(who, friendship)).result).toBe('GONE');
    }
    const request = (await friends.ask(bia, await friends.code(ana))).friends.sent[0]!.id;
    expect((await friends.invite(bia, request)).result).toBe('GONE');
    await friends.remove(caio, withCaio);
    expect(await friends.invite(bia, withCaio)).toEqual({ result: 'GONE', news: EMPTY });
    expect(await rows()).toEqual([]);
  });

  it.each<[string | null, number | null]>([
    ['K7M2Q', 300], ['K7M2QXX', 300], ['k7m2qx', 300], ['K7M2Q0', 300], ['K7M2Q1', 300], ['K7M2 X', 300], ['', 300], [null, 300],
    ['K7M2QX', 0], ['K7M2QX', -5], ['K7M2QX', 1001], ['K7M2QX', null],
  ])('sala %j com %j de vida não é convite', async (room, hp) => {
    await expect(friends.invite(bia, withCaio, room, hp)).rejects.toThrow('22023');
    expect(await rows()).toEqual([]);
  });

  it.each([1, 1000])('%i de vida vale', async (hp) => {
    expect((await friends.invite(bia, withCaio, 'K7M2QX', hp)).result).toBe('SENT');
  });
});

describe('aceitar', () => {
  it('some dos recebidos, e quem convidou fica sabendo; repetir diz o mesmo', async () => {
    const id = await invited();
    const answer = await friends.accept(caio, id);
    expect(answer).toEqual({ result: 'OK', news: EMPTY });
    expect((await friends.news(bia)).mine).toMatchObject([{ id, accepted: true, seen: false }]);
    const before = await rows();
    expect(await friends.accept(caio, id)).toEqual(answer);
    expect(await rows()).toEqual(before);
  });

  it('o próprio, o de outra pessoa, o inventado e o desfeito não estão mais aqui', async () => {
    const id = await invited();
    for (const [who, invite] of [[bia, id], [ana, id], [caio, NOBODY], [caio, null]] as const) expect((await friends.accept(who, invite)).result).toBe('GONE');
    expect((await friends.news(bia)).mine).toMatchObject([{ accepted: false }]);
    await friends.undo(bia, id);
    expect(await friends.accept(caio, id)).toEqual({ result: 'GONE', news: EMPTY });
  });

  it('depois de "Agora não", ainda vale: a pessoa mudou de ideia e entrou', async () => {
    const id = await invited();
    await friends.dismiss(caio, id);
    expect((await friends.accept(caio, id)).result).toBe('OK');
    expect((await friends.news(bia)).mine).toMatchObject([{ accepted: true }]);
  });
});

describe('"Agora não"', () => {
  it('some para quem recebeu, e quem convidou não percebe; repetir diz o mesmo', async () => {
    const id = await invited();
    const before = await friends.news(bia);
    expect(await friends.dismiss(caio, id)).toEqual({ result: 'OK', news: EMPTY });
    expect(await friends.dismiss(caio, id)).toEqual({ result: 'OK', news: EMPTY });
    expect(await friends.news(bia)).toEqual(before);
  });

  it('de quem mandou, é "já vi": o do amigo continua', async () => {
    const id = await invited();
    expect((await friends.dismiss(bia, id)).news.mine).toMatchObject([{ id, accepted: false, seen: true }]);
    expect((await friends.news(caio)).invites).toMatchObject([{ id }]);
    await friends.accept(caio, id);
    expect((await friends.news(bia)).mine).toMatchObject([{ accepted: true, seen: true }]);
  });

  it('o de outra pessoa não muda', async () => {
    const id = await invited();
    const before = await rows();
    for (const invite of [id, NOBODY, null]) expect((await friends.dismiss(ana, invite)).result).toBe('OK');
    expect(await rows()).toEqual(before);
  });
});

describe('desfazer', () => {
  it('some dos dois lados, e repetir diz o mesmo', async () => {
    const id = await invited();
    expect(await friends.undo(bia, id)).toEqual({ result: 'OK', news: EMPTY });
    expect(await friends.undo(bia, id)).toEqual({ result: 'OK', news: EMPTY });
    expect(await friends.news(caio)).toEqual(EMPTY);
  });

  it('só quem mandou desfaz', async () => {
    const id = await invited();
    for (const who of [caio, ana]) expect((await friends.undo(who, id)).result).toBe('OK');
    expect((await friends.news(caio)).invites).toMatchObject([{ id }]);
  });
});

describe('o fim do convite', () => {
  it('com 23 horas, vale; com 24, some dos dois lados, não se aceita, e a próxima pergunta o apaga', async () => {
    const id = await invited();
    await pass(23);
    expect((await friends.news(caio)).invites).toMatchObject([{ id }]);
    expect((await friends.news(bia)).mine).toMatchObject([{ id }]);
    await pass(1);
    expect((await friends.accept(caio, id)).result).toBe('GONE');
    expect(await rows()).toEqual([]);
  });

  it('vencido, não aparece em nenhum dos dois, e a pergunta de qualquer pessoa o apaga', async () => {
    await invited();
    await pass(24);
    expect([await friends.news(bia), await friends.news(caio)]).toEqual([EMPTY, EMPTY]);
    await invited();
    await pass(24);
    await friends.news(ana);
    expect(await rows()).toEqual([]);
  });

  it.each([
    ['remover', () => friends.remove(caio, withCaio)],
    ['bloquear', () => friends.bar(caio, withCaio)],
    ['excluir a conta de quem convidou', () => friends.call(bia, 'delete_my_account()')],
    ['excluir a conta de quem recebeu', () => friends.call(caio, 'delete_my_account()')],
  ])('%s leva os convites dos dois lados', async (_, end) => {
    await friends.invite(caio, withCaio, 'BBB333');
    await invited();
    await end();
    expect(await rows()).toEqual([]);
  });

  it('quem foi bloqueado e quem foi só removido leem o mesmo ao convidar e no que já tinham mandado', async () => {
    const seen: unknown[] = [];
    for (const leave of ['bar_friend', 'remove_friend']) {
      const friendship = leave === 'bar_friend' ? withCaio : await befriended(bia, caio);
      const id = (await friends.invite(bia, friendship)).news.mine[0]!.id;
      await friends.call(caio, `${leave}($1)`, [friendship]);
      seen.push([await friends.news(bia), await friends.invite(bia, friendship), await friends.undo(bia, id), await friends.dismiss(bia, id)]);
      if (leave === 'bar_friend') {
        await friends.unbar(caio, friendship);
        await bank.query('delete from private.friend_requests');
      }
    }
    expect(seen[0]).toEqual(seen[1]);
  });
});

it('a contagem segue junto: pedidos e convites na mesma resposta', async () => {
  await friends.ask(bia, await friends.code(ana));
  await friends.invite(caio, anaCaio);
  expect(await friends.news(ana)).toMatchObject({ requests: 1, invites: [{ nickname: 'Caio' }], mine: [] });
});
