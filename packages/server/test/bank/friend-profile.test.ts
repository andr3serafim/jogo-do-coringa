import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Receipt } from '../../src/core/receipts.ts';
import { Bank } from './bank.ts';
import type { Role } from './bank.ts';
import { Friends } from './friends.ts';

interface Medal {
  id?: string;
  secret: boolean;
  steps?: { medal: string; at: string | null }[];
}
interface Profile {
  result: string;
  nickname: string;
  level: number | null;
  worn: { frame: string | null; title: string | null };
  podium: number | null;
  look: { deck: string; race: string } | null;
  wins: number;
  items: string[];
  medals: number | null;
  achievements: Medal[] | null;
}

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
  for (const key of ['friends_on', 'coins_on', 'achievements_on']) await bank.set(key, 1, '-infinity');
  friends = new Friends(bank);
  ana = await friends.person('Ana');
  bia = await friends.person('Bia');
  caio = await friends.person('Caio');
});

const NOBODY = '00000000-0000-4000-8000-000000000000';
const hours = (count: number): string => new Date(Date.now() - count * 3_600_000).toISOString();
const table = (name: string): Promise<unknown[]> => bank.query(`select * from private.${name} as t order by t::text`);

/** A partida entre a Ana e a Bia, com os recibos que chegaram ao banco. */
async function played(over: Partial<Receipt> = {}, sides: ('ana' | 'bia')[] = ['ana', 'bia'], ago = 0): Promise<void> {
  const endedAt = hours(ago);
  const both = { room: 'K7M2QX-1000', gameNo: 1, ...over, endedAt };
  if (sides.includes('ana')) await bank.receipt(ana, { opponent: bia, ...both });
  if (sides.includes('bia')) await bank.receipt(bia, { opponent: ana, ...both, result: 'LOSS' });
}
const state = (account: string, room = 'K7M2QX', game = 1): Promise<string> => friends.call(account, 'game_friend($1, $2)', [room, game]);
const press = (account: string, room = 'K7M2QX', game = 1): Promise<string> => friends.call(account, 'ask_rival($1, $2)', [room, game]);
const profile = (account: string, friendship: string | null): Promise<Profile> => friends.call(account, 'friend_profile($1)', [friendship]);
const news = async (account: string): Promise<{ requests: number }> => ({ requests: (await friends.news(account)).requests });
const bar = (account: string, other: string): Promise<unknown> =>
  bank.query('insert into private.barred (account, other, id) values ($1, $2, gen_random_uuid())', [account, other]);
/** As duas já amigas; devolve o id da amizade. */
async function befriended(one = bia, two = ana): Promise<string> {
  await friends.ask(one, await friends.code(two));
  return (await friends.ask(two, await friends.code(one))).friends.friends.at(-1)!.id;
}

describe('quem pode chamar', () => {
  const CALLS = [`game_friend('K7M2QX', 1)`, `ask_rival('K7M2QX', 1)`, 'friend_profile(null)', 'friend_news()'];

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

  it.each([`rival_of('${NOBODY}', 'K7M2QX', 1)`, `rival_state('${NOBODY}', '${NOBODY}', 'INVITE')`])('private.%s: ninguém', async (fn) => {
    for (const role of ['anon', 'authenticated', 'service_role'] as Role[]) {
      expect((await bank.as(role, `select private.${fn}`, [], ana)).code).toBe('42501');
    }
  });
});

describe('o fim da partida', () => {
  it('sala por link: pedir, aceitar do outro lado, e o botão some', async () => {
    await played();
    expect([await state(ana), await state(bia)]).toEqual(['ASK', 'ASK']);
    expect(await press(ana)).toBe('SENT');
    expect([await state(ana), await state(bia)]).toEqual(['SENT', 'RECEIVED']);
    expect((await friends.list(bia)).received).toMatchObject([{ nickname: 'Ana', origin: 'INVITE' }]);
    expect(await press(ana)).toBe('SENT');
    expect(await press(bia)).toBe('FRIENDS');
    expect([await state(ana), await state(bia)]).toEqual(['NONE', 'NONE']);
    expect(await press(ana)).toBe('NONE');
  });

  it('antes do recibo de quem pede, espera, mesmo com o do outro já no banco', async () => {
    await played({}, ['bia']);
    expect([await state(ana), await press(ana)]).toEqual(['WAIT', 'WAIT']);
    expect(await state(bia)).toBe('ASK');
  });

  it('a partida de outros, outro número e outra sala são como recibo que não chegou', async () => {
    await played();
    expect([await state(caio), await press(caio)]).toEqual(['WAIT', 'WAIT']);
    for (const [room, game] of [['K7M2QX', 2], ['K7M2Q', 1], ['K7M2Q%', 1], ['', 1]] as const) expect(await state(ana, room, game), room).toBe('WAIT');
  });

  it('contra convidado, contra si mesma ou contra quem excluiu a conta, nada', async () => {
    await bank.receipt(ana, { opponent: null, room: 'K7M2QX-1000', endedAt: hours(0) });
    await bank.receipt(ana, { opponent: ana, room: 'ABC234-1000', endedAt: hours(0) });
    await bank.receipt(ana, { opponent: caio, room: 'DEF567-1000', endedAt: hours(0) });
    await friends.call(caio, 'delete_my_account()');
    for (const room of ['K7M2QX', 'ABC234', 'DEF567']) expect([await state(ana, room), await press(ana, room)], room).toEqual(['NONE', 'NONE']);
  });

  it('sem apelido de um dos lados, ou com a outra conta bloqueada no painel, nada', async () => {
    const nameless = await friends.person();
    await bank.receipt(ana, { opponent: nameless, room: 'ABC234-1000', endedAt: hours(0) });
    await bank.receipt(nameless, { opponent: ana, room: 'ABC234-1000', endedAt: hours(0) });
    expect([await state(ana, 'ABC234'), await state(nameless, 'ABC234'), await press(nameless, 'ABC234')]).toEqual(['NONE', 'NONE', 'NONE']);
    await played();
    await bank.query(`insert into private.blocks (account, reason) values ($1, 'teste')`, [bia]);
    expect([await state(ana), await press(ana)]).toEqual(['NONE', 'NONE']);
  });

  it('pela Busca, só se o outro ligou a chave; o pedido já feito continua depois de ela desligar', async () => {
    await played({ origin: 'QUEUE' });
    expect([await state(ana), await press(ana)]).toEqual(['NONE', 'NONE']);
    await friends.doors(ana, true, true);
    expect(await state(ana)).toBe('NONE');
    await friends.doors(bia, false, true);
    expect([await state(ana), await press(ana)]).toEqual(['ASK', 'SENT']);
    expect((await friends.list(bia)).received).toMatchObject([{ origin: 'QUEUE' }]);
    await friends.doors(bia, false, false);
    await friends.doors(ana, false, false);
    expect([await state(ana), await state(bia)]).toEqual(['SENT', 'RECEIVED']);
    expect(await press(bia)).toBe('FRIENDS');
  });

  it('o mesmo código em duas salas: vale a mais nova', async () => {
    await bank.receipt(ana, { opponent: caio, room: 'K7M2QX-1000', endedAt: hours(3) });
    await played({ room: 'K7M2QX-2000' });
    expect(await press(ana)).toBe('SENT');
    expect((await friends.list(ana)).sent.map(({ nickname }) => nickname)).toEqual(['Bia']);
  });

  it('vale por um dia', async () => {
    await played({}, ['ana', 'bia'], 23);
    expect(await state(ana)).toBe('ASK');
    await played({ gameNo: 2 }, ['ana', 'bia'], 25);
    expect([await state(ana, 'K7M2QX', 2), await press(ana, 'K7M2QX', 2)]).toEqual(['NONE', 'NONE']);
  });

  it('com os 20 pedidos gastos, some; aceitar o do outro não gasta', async () => {
    await played();
    await bank.query('update private.profiles set friend_day = private.game_day(now()), friend_asks = 20 where account = $1', [ana]);
    expect([await state(ana), await press(ana)]).toEqual(['NONE', 'NONE']);
    await press(bia);
    expect([await state(ana), await press(ana)]).toEqual(['RECEIVED', 'FRIENDS']);
  });

  it('com a lista cheia, some, também para aceitar; o que já foi pedido segue "enviado"', async () => {
    await played();
    await press(bia);
    await friends.crowd(bia, 100);
    expect(await state(bia)).toBe('SENT');
    await friends.crowd(ana, 100);
    expect([await state(ana), await press(ana)]).toEqual(['NONE', 'NONE']);
  });

  it('só ler não muda nada', async () => {
    await played();
    const before = [await table('profiles'), await table('friend_requests')];
    await state(ana);
    expect([await table('profiles'), await table('friend_requests')]).toEqual(before);
  });
});

describe('o fim da partida e o bloqueio', () => {
  it('por link, quem foi bloqueado pede e lê "enviado", e nada chega', async () => {
    await played();
    await bar(ana, bia);
    expect([await state(bia), await press(bia), await state(bia)]).toEqual(['ASK', 'SENT', 'SENT']);
    expect((await friends.list(ana)).received).toEqual([]);
    expect(await news(ana)).toEqual({ requests: 0 });
    // O código que dava "ninguém" continua dando.
    expect((await friends.find(bia, await friends.code(ana))).result).toBe('NOBODY');
  });

  it.each([
    ['sem pedido', false, 'NONE'],
    ['com um pedido vivo', true, 'SENT'],
  ])('pela Busca, %s: igual à chave desligada', async (_, asked, expected) => {
    const seen: string[] = [];
    for (const barred of [true, false]) {
      await bank.query('delete from private.barred');
      await bank.query('delete from private.friend_requests');
      await played({ origin: 'QUEUE', room: `K7M2QX-${barred ? 1 : 2}000` });
      await friends.doors(ana, false, true);
      if (asked) await press(bia);
      if (barred) await bar(ana, bia);
      else await friends.doors(ana, false, false);
      seen.push(await state(bia), await press(bia));
    }
    expect(seen).toEqual([expected, expected, expected, expected]);
  });

  it.each(['INVITE', 'QUEUE'] as const)('quem bloqueou não vê o botão (%s)', async (origin) => {
    await played({ origin });
    await friends.doors(bia, false, true);
    await bar(ana, bia);
    expect([await state(ana), await press(ana)]).toEqual(['NONE', 'NONE']);
  });
});

describe('o perfil do amigo', () => {
  const EMPTY = { frame: null, title: null };

  it('com tudo: nível, o que usa, o que tem, as vitórias e as medalhas', async () => {
    const friendship = await befriended();
    await bank.query(`update auth.users set raw_user_meta_data = $2::jsonb where id = $1`, [
      bia,
      JSON.stringify({ apelido: 'Bia', email: 'bia@exemplo.com', full_name: 'Beatriz', coringa_look: { deck: 'celestial', race: 'corvo', foto: 'x' } }),
    ]);
    for (const [n, items] of [{ 'moldura-casa': 1, ovo: 2 }, { 'titulo-cem-risos': 1 }, { 'moldura-almanaque': 1 }].entries()) {
      await bank.query('select private.deliver($1, $2, $3, $4, $5::jsonb)', [bia, `autor:${n}`, 'GIFT', 77, JSON.stringify(items)]);
    }
    // Uma compra devolvida: já não é dela.
    await bank.query('select private.deliver($1, $2, $3, $4, $5::jsonb)', [bia, 'autor:volta', 'GIFT', 0, '{"moldura-almanaque": -1}']);
    await friends.call(bia, 'wear($1, $2)', ['frame', 'moldura-casa']);
    await friends.call(bia, 'wear($1, $2)', ['title', 'titulo-cem-risos']);
    await bank.receipt(bia, { opponent: ana, room: 'AAA222-1', endedAt: hours(5), result: 'WIN' });
    await bank.receipt(bia, { opponent: null, room: 'AAA222-2', endedAt: hours(4), result: 'WIN' });
    await bank.receipt(bia, { opponent: ana, room: 'AAA222-3', endedAt: hours(3), result: 'WIN', cause: 'CONCEDE', finalBlow: null, leftBy: 'OPPONENT' });
    await bank.receipt(bia, { opponent: ana, room: 'AAA222-4', endedAt: hours(2), result: 'LOSS' });

    const seen = await profile(ana, friendship);
    const { achievements, medals, ...rest } = seen;
    expect(rest).toEqual({
      result: 'OK',
      nickname: 'Bia',
      level: (await bank.profile(bia))!.level,
      worn: { frame: 'moldura-casa', title: 'titulo-cem-risos' },
      podium: null,
      look: { deck: 'celestial', race: 'corvo' },
      wins: 2,
      items: ['moldura-casa', 'titulo-cem-risos'],
    });
    const won = achievements!.flatMap(({ steps }) => steps ?? []).filter(({ at }) => at !== null);
    expect(won.length).toBeGreaterThan(0);
    expect(medals).toBe(won.length);
    expect(achievements!.find(({ id }) => id === 'estreia')).toEqual({ id: 'estreia', secret: false, steps: [{ medal: 'bronze', at: expect.any(String) }] });
    expect(achievements!.find(({ id }) => id === 'embalo')).toEqual({
      id: 'embalo',
      secret: false,
      steps: ['bronze', 'prata', 'ouro'].map((medal) => ({ medal, at: null })),
    });
    // Nada do que ele não aprovou mostrar.
    expect(JSON.stringify(seen)).not.toMatch(/exemplo|Beatriz|foto|"ovo"|coins|guizos|losses|have/);
    // O próprio, como os amigos o veem.
    expect(await profile(bia, null)).toEqual(seen);
  });

  it('conta nova: tudo vazio, com as medalhas por ganhar na ordem do catálogo', async () => {
    const seen = await profile(ana, await befriended());
    expect(seen).toEqual({
      result: 'OK', nickname: 'Bia', level: 1, worn: EMPTY, look: null, podium: null, wins: 0, items: [], medals: 0, achievements: expect.any(Array),
    });
    const [catalog] = await bank.query<{ ids: string[] }>(
      `select jsonb_agg(case when a.entry -> 'secret' = 'true' then null else a.entry ->> 'id' end order by a.place) as ids
       from jsonb_array_elements(private.achievement_catalog()) with ordinality as a (entry, place)`,
    );
    expect(seen.achievements!.map(({ id }) => id ?? null)).toEqual(catalog!.ids);
    expect(seen.achievements!.filter(({ id }) => id === undefined)).toEqual([{ secret: true }, { secret: true }]);
  });

  it('desligados: sem nível com o XP, e sem medalhas com as conquistas', async () => {
    const friendship = await befriended();
    await bank.set('achievements_on', 0, '-infinity');
    expect(await profile(ana, friendship)).toMatchObject({ level: 1, medals: null, achievements: null });
    await bank.set('xp_on', 0, '-infinity');
    expect(await profile(ana, friendship)).toMatchObject({ level: null });
  });

  it('quem só pediu, quem foi removido, quem foi bloqueado e quem não tem nada com isso não veem', async () => {
    const GONE = { result: 'GONE' };
    const request = (await friends.ask(bia, await friends.code(ana))).friends.sent[0]!.id;
    expect([await profile(bia, request), await profile(ana, request)]).toEqual([GONE, GONE]);
    await friends.answer(ana, request, true);
    expect((await profile(bia, request)).nickname).toBe('Ana');
    expect(await profile(caio, request)).toEqual(GONE);
    await friends.remove(ana, request);
    expect(await profile(bia, request)).toEqual(GONE);
    const again = await befriended();
    await friends.bar(ana, again);
    expect([await profile(bia, again), await profile(ana, again)]).toEqual([GONE, GONE]);
  });

  it.each<[string, unknown]>([
    ['com número', { deck: 5, race: 'corvo' }],
    ['com texto de 41 letras', { deck: 'celestial', race: 'x'.repeat(41) }],
    ['pela metade', { deck: 'celestial' }],
    ['que é uma lista', ['celestial', 'corvo']],
    ['que é um texto', 'celestial'],
    ['nula', null],
  ])('aparência %s: nenhuma', async (_, look) => {
    await bank.query('update auth.users set raw_user_meta_data = $2::jsonb where id = $1', [bia, JSON.stringify({ coringa_look: look })]);
    expect((await profile(ana, await befriended())).look).toBeNull();
  });

  it('aparência com 40 letras passa: quem a confere é a web', async () => {
    const look = { deck: 'd'.repeat(40), race: 'r'.repeat(40) };
    await bank.query('update auth.users set raw_user_meta_data = $2::jsonb where id = $1', [bia, JSON.stringify({ coringa_look: look })]);
    expect((await profile(ana, await befriended())).look).toEqual(look);
  });

  it('ler não escreve nada na conta de ninguém, nem paga o que esperava', async () => {
    const friendship = await befriended();
    await bank.set('xp_on', 0, '-infinity');
    await bank.receipt(bia, { opponent: ana, endedAt: hours(1) });
    await bank.set('xp_on', 1, '-infinity');
    const all = async (): Promise<unknown> => [await table('profiles'), await table('xp_log'), await table('wallet_log')];
    const before = await all();
    await profile(ana, friendship);
    await profile(bia, null);
    expect(await all()).toEqual(before);
  });
});

describe('a conquista secreta', () => {
  /** A Última gargalhada: vencer com o Juízo Final e quase sem vida. */
  const laugh = (account: string, room: string): Promise<void> =>
    bank.receipt(account, { opponent: null, room, endedAt: hours(1), result: 'WIN', finalBlow: 'EXODIA', hp: 500, hpLeft: 1 });
  const secrets = async (account: string, friendship: string): Promise<Medal[]> => (await profile(account, friendship)).achievements!.filter(({ secret }) => secret);

  it('que eu não ganhei é só "???", tenha o amigo ganhado ou não, e conta no total', async () => {
    const [withBia, withCaio] = [await befriended(bia, ana), await befriended(caio, ana)];
    await laugh(bia, 'AAA222-1');
    expect(await secrets(ana, withBia)).toEqual([{ secret: true }, { secret: true }]);
    expect(await secrets(ana, withBia)).toEqual(await secrets(ana, withCaio));
    const seen = await profile(ana, withBia);
    expect(seen.medals).toBe(1 + seen.achievements!.flatMap(({ steps }) => steps ?? []).filter(({ at }) => at !== null).length);
  });

  it('o título que só ela dá some da coleção do amigo para quem não a ganhou; em uso, fica na fita', async () => {
    const LAUGH = 'titulo-quem-ri-por-ultimo';
    const friendship = await befriended();
    await laugh(bia, 'AAA222-1');
    // A mesma vitória dá também um título que não é segredo.
    const HERALD = 'titulo-arauto-do-juizo';
    expect((await bank.wallet(bia)).some(({ items }) => LAUGH in items)).toBe(true);
    expect((await profile(ana, friendship)).items).toEqual([HERALD]);
    // Quem o tem o vê no próprio perfil.
    expect((await profile(bia, null)).items).toEqual([HERALD, LAUGH]);
    await friends.call(bia, 'wear($1, $2)', ['title', LAUGH]);
    expect(await profile(ana, friendship)).toMatchObject({ worn: { title: LAUGH }, items: [HERALD] });
    await laugh(ana, 'AAA222-2');
    expect((await profile(ana, friendship)).items).toEqual([HERALD, LAUGH]);
  });

  it('o título que ela dá, ganho de presente, aparece no próprio perfil mesmo sem a medalha', async () => {
    await bank.query('select private.deliver($1, $2, $3, $4, $5::jsonb)', [bia, 'autor:1', 'GIFT', 0, '{"titulo-quem-ri-por-ultimo": 1}']);
    expect((await profile(bia, null)).items).toEqual(['titulo-quem-ri-por-ultimo']);
    expect((await profile(ana, await befriended())).items).toEqual([]);
  });

  it('que eu ganhei aparece, com a hora do amigo ou por ganhar', async () => {
    const [withBia, withCaio] = [await befriended(bia, ana), await befriended(caio, ana)];
    await laugh(ana, 'AAA222-1');
    await laugh(bia, 'AAA222-2');
    const shown = (at: unknown): Medal[] => [{ id: 'ultima-gargalhada', secret: true, steps: [{ medal: 'ouro', at }] }, { secret: true }] as Medal[];
    expect(await secrets(ana, withBia)).toEqual(shown(expect.any(String)));
    expect(await secrets(ana, withCaio)).toEqual(shown(null));
  });
});

describe('a contagem do Início', () => {
  it('só os pedidos à vista: o surdo, o recusado, o cancelado e o vencido não contam', async () => {
    expect(await news(ana)).toEqual({ requests: 0 });
    await friends.ask(bia, await friends.code(ana));
    await friends.ask(caio, await friends.code(ana));
    expect(await news(ana)).toEqual({ requests: 2 });
    expect(await news(bia)).toEqual({ requests: 0 });
    const [last, first] = (await friends.list(ana)).received;
    await friends.answer(ana, last!.id, false);
    expect(await news(ana)).toEqual({ requests: 1 });
    await bank.query('update private.friend_requests set muted = true where id = $1', [first!.id]);
    expect(await news(ana)).toEqual({ requests: 0 });
    await bank.query('update private.friend_requests set muted = false, cancelled_at = now() where id = $1', [first!.id]);
    expect(await news(ana)).toEqual({ requests: 0 });
    await bank.query('update private.friend_requests set cancelled_at = null where id = $1', [first!.id]);
    expect(await news(ana)).toEqual({ requests: 1 });
    await friends.pass(30);
    expect(await news(ana)).toEqual({ requests: 0 });
  });
});
