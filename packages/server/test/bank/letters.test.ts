import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';
import type { Role } from './bank.ts';

interface Letter {
  id: string;
  body: string;
  coins: number;
  items: Record<string, number>;
  sentAt: string;
  read: boolean;
  taken: boolean;
}
interface Mail {
  letters: Letter[];
  coins: number | null;
}
interface Player {
  id: string;
  coins: number | null;
  letters: Letter[];
}

let bank: Bank;
let boss: string;
let ana: string;
let bia: string;

beforeAll(async () => {
  bank = await Bank.open();
}, 60_000);
afterAll(() => bank.close());

beforeEach(async () => {
  await bank.reset();
  await bank.set('coins_on', 1, '-infinity');
  boss = await bank.admin();
  ana = await bank.account();
  bia = await bank.account();
});

/** O que uma função pública responde a `who`, ou o código da recusa. */
async function call<T>(who: string, sql: string, params: unknown[] = [], role: Role = 'authenticated'): Promise<T | string> {
  const { rows, code } = await bank.as<{ out: T }>(role, `select public.${sql} as out`, params, who);
  return code ?? rows[0]!.out;
}

const newId = (): string => crypto.randomUUID();

interface Draft {
  id?: string | null;
  to?: string;
  body?: string | null;
  coins?: number | null;
  /** Como a tela escreve. */
  items?: string | null;
  who?: string;
}
const send = ({ id = newId(), to = ana, body = 'Oi', coins = 0, items = '{}', who = boss }: Draft = {}): Promise<Player | string> =>
  call<Player>(who, 'admin_send_letter($1, $2, $3, $4, $5::jsonb)', [to, id, body, coins, items]);
/** Manda e devolve o id: falha se não foi. */
async function sent(draft: Draft = {}): Promise<string> {
  const id = draft.id ?? newId();
  expect(await send({ ...draft, id })).toMatchObject({ id: draft.to ?? ana });
  return id;
}
const undo = (id: string): Promise<Player | string> => call<Player>(boss, 'admin_undo_letter($1)', [id]);
const mail = async (who = ana): Promise<Mail> => (await call<Mail>(who, 'my_letters()')) as Mail;
const take = async (id: string, who = ana): Promise<Mail> => (await call<Mail>(who, 'take_gift($1)', [id])) as Mail;
const envelope = (who = ana): Promise<number | string> => call<number>(who, 'my_mail()');
const wallet = async (who = ana): Promise<{ coins: number; items: Record<string, number> }> =>
  (await call<{ coins: number; items: Record<string, number> }>(who, 'my_wallet()')) as { coins: number; items: Record<string, number> };
/** Os movimentos de uma conta: a fonte sem o id da carta, os guizos e os itens. */
const moves = async (who = ana): Promise<unknown[]> =>
  (await bank.wallet(who)).map(({ source, reason, coins, items }) => [source.replace(/[0-9a-f-]{36}/, '<id>'), reason, coins, items]);
const spend = (coins: number, items = '{}'): Promise<unknown> =>
  bank.query(`select private.deliver($1, 'teste:gasto', 'GIFT', $2, $3::jsonb)`, [ana, -coins, items]);
const block = (account: string): Promise<unknown> => bank.query(`insert into private.blocks (account, reason) values ($1, 'teste')`, [account]);
const count = async (): Promise<number> => (await bank.query<{ n: number }>('select count(*)::integer as n from private.letters'))[0]!.n;

describe('mandar', () => {
  it('a carta espera no correio, e o saldo não muda até a pessoa pegar', async () => {
    const id = newId();
    expect(await send({ id, body: '  Parabéns!\n', coins: 50, items: '{"ovo": 1}' })).toMatchObject({
      id: ana,
      coins: 0,
      letters: [{ id, body: 'Parabéns!', coins: 50, items: { ovo: 1 }, read: false, taken: false }],
    });
    expect(await moves()).toEqual([]);
    expect(await envelope()).toBe(1);
    expect(await envelope(bia)).toBe(0);
  });

  it('o mesmo pedido outra vez responde igual, e há uma carta', async () => {
    const draft = { id: newId(), coins: 50, items: '{"ovo": 1}' };
    expect(await send(draft)).toEqual(await send(draft));
    expect(await count()).toBe(1);
  });

  it('a resposta se perdeu, e algo mudou antes de tentar de novo: a carta que foi continua mandada', async () => {
    const draft = { id: newId(), coins: 50, items: '{"ovo": 1}' };
    await sent(draft);
    await bank.set('coins_on', 0, '-infinity');
    expect(await send(draft)).toMatchObject({ letters: [{ id: draft.id }] });
    await bank.set('letter_items', [], '-infinity');
    expect(await send(draft)).toMatchObject({ letters: [{ id: draft.id }] });
    await block(ana);
    expect(await send(draft)).toMatchObject({ letters: [{ id: draft.id }] });
    expect(await count()).toBe(1);
  });

  it('o mesmo id com outra coisa dentro, ou para outra pessoa: recusado, e a primeira fica como era', async () => {
    const first = { id: newId(), body: 'Oi', coins: 5, items: '{}' };
    await sent(first);
    const codes = [];
    for (const change of [{ body: 'Outra' }, { coins: 6 }, { items: '{"ovo": 1}' }, { to: bia }]) codes.push(await send({ ...first, ...change }));
    expect(codes).toEqual(['23505', '23505', '23505', '23505']);
    expect((await mail()).letters).toMatchObject([{ id: first.id, body: 'Oi', coins: 5, items: {} }]);
    expect((await mail(bia)).letters).toEqual([]);
  });

  it.each<[string, Draft]>([
    ['sem id', { id: null }],
    ['guizos negativos', { coins: -1 }],
    ['mais de 1.000 guizos', { coins: 1001 }],
    ['guizos sem número', { coins: null }],
    ['item fora da lista', { items: '{"moldura-almanaque": 1}' }],
    ['dois do mesmo item', { items: '{"ovo": 2}' }],
    ['item com texto', { items: '{"ovo": "1"}' }],
    ['itens que não são um objeto', { items: '["ovo"]' }],
    ['sem itens escritos', { items: null }],
    ['sem mensagem', { body: null }],
    ['mensagem só com espaços', { body: '   ' }],
    ['mensagem só com quebras de linha', { body: '\n\t\r\n' }],
    ['mensagem com 301 letras', { body: 'x'.repeat(301) }],
  ])('recusada: %s', async (_, draft) => {
    expect(await send(draft)).toBe('22023');
    expect(await count()).toBe(0);
  });

  it('cabem 300 letras e 1.000 guizos', async () => {
    await sent({ body: '🃏'.repeat(300), coins: 1000 });
    expect((await mail()).letters).toMatchObject([{ coins: 1000 }]);
  });

  it('o item é gravado como o número inteiro 1, escrito como vier: senão a carteira da pessoa não abriria mais', async () => {
    const id = await sent({ items: '{"ovo": 1.0}' });
    await take(id);
    expect(await wallet()).toMatchObject({ items: { ovo: 1 } });
    expect(await undo(id)).toMatchObject({ id: ana });
    expect(await wallet()).toMatchObject({ items: {} });
  });

  it('sem a lista de itens no banco, item nenhum passa; a carta sem item vai', async () => {
    await bank.query(`delete from private.game_values where key = 'letter_items'`);
    expect(await send({ items: '{"ovo": 1}' })).toBe('22000');
    expect(await count()).toBe(0);
    await sent();
  });

  it('item novo entra só mudando a lista', async () => {
    await bank.set('letter_items', ['ovo', 'chapeu'], '-infinity');
    await take(await sent({ items: '{"chapeu": 1, "ovo": 1}' }));
    expect(await wallet()).toMatchObject({ items: { ovo: 1, chapeu: 1 } });
  });

  it('conta que não existe', async () => {
    expect(await send({ to: newId() })).toBe('P0002');
  });

  it('conta bloqueada não recebe carta nova, e o código não é o de quem pede estar bloqueado', async () => {
    await block(ana);
    expect(await send()).toBe('NMAIL');
    expect(await count()).toBe(0);
  });

  it('com os guizos desligados, só vai a que não leva presente', async () => {
    await bank.set('coins_on', 0, '-infinity');
    expect([await send({ coins: 5 }), await send({ items: '{"ovo": 1}' })]).toEqual(['55000', '55000']);
    await sent();
    expect(await count()).toBe(1);
  });

  it('quem administra pode escrever a si mesmo', async () => {
    const id = await sent({ to: boss, coins: 10 });
    expect(await take(id, boss)).toMatchObject({ coins: 10 });
  });
});

/** Várias cartas de uma vez, na mesma hora: o id é que as põe em ordem. */
const pile = (size: number): Promise<unknown> =>
  bank.query(`insert into private.letters (id, account, body, sent_at) select gen_random_uuid(), $1, 'nº ' || n, now() from generate_series(1, $2::integer) as n`, [
    ana,
    size,
  ]);

describe('ler', () => {
  it('a primeira leitura diz o que é novo, e a segunda, não', async () => {
    await sent();
    expect((await mail()).letters.map(({ read }) => read)).toEqual([false]);
    expect((await mail()).letters.map(({ read }) => read)).toEqual([true]);
  });

  it('a mais nova primeiro, e só as da própria conta', async () => {
    for (const body of ['um', 'dois', 'três']) {
      const id = await sent({ body });
      await bank.query(`update private.letters set sent_at = now() - make_interval(days => $2) where id = $1`, [id, { um: 3, dois: 2, três: 1 }[body]]);
    }
    await sent({ to: bia, body: 'da Bia' });
    expect((await mail()).letters.map(({ body }) => body)).toEqual(['três', 'dois', 'um']);
    expect((await mail(bia)).letters.map(({ body }) => body)).toEqual(['da Bia']);
  });

  it('o envelope: por ler, ou com presente por pegar', async () => {
    await sent();
    const gift = await sent({ coins: 5 });
    expect(await envelope()).toBe(2);
    await mail();
    expect(await envelope()).toBe(1);
    await take(gift);
    expect(await envelope()).toBe(0);
  });

  it('olhar o envelope não marca nada como lido', async () => {
    await sent();
    await envelope();
    expect((await mail()).letters[0]!.read).toBe(false);
  });

  it('com mais de 50, o envelope conta as que a tela mostra, zera, e as de fora seguem por ler', async () => {
    await pile(55);
    expect(await envelope()).toBe(50);
    const { letters } = await mail();
    expect(letters).toHaveLength(50);
    expect(await envelope()).toBe(0);
    const unread = await bank.query<{ id: string }>('select id from private.letters where read_at is null');
    expect(unread).toHaveLength(5);
    expect(letters.filter(({ id }) => unread.some((row) => row.id === id))).toEqual([]);
  });

  it('um presente velho por pegar não some atrás de 50 cartas novas', async () => {
    const old = await sent({ coins: 5 });
    await bank.query(`update private.letters set sent_at = now() - interval '1 year', read_at = now() where id = $1`, [old]);
    await pile(55);
    const { letters } = await mail();
    expect(letters).toHaveLength(50);
    expect(letters.at(-1)!.id).toBe(old);
    expect(await envelope()).toBe(1);
    await take(old);
    expect((await mail()).letters.some(({ id }) => id === old)).toBe(false);
  });

  it('o saldo vem junto, e some com os guizos desligados', async () => {
    await take(await sent({ coins: 7 }));
    expect((await mail()).coins).toBe(7);
    await bank.set('coins_on', 0, '-infinity');
    expect((await mail()).coins).toBeNull();
  });

  it('conta excluída com a sessão ainda aberta: vazio, sem erro', async () => {
    await bank.query('delete from auth.users where id = $1', [ana]);
    expect([await mail(), await envelope()]).toEqual([{ letters: [], coins: 0 }, 0]);
  });
});

describe('pegar', () => {
  it('o presente entra uma vez, por mais que se repita', async () => {
    const id = await sent({ coins: 50, items: '{"ovo": 1}' });
    for (let i = 0; i < 3; i += 1) expect(await take(id)).toMatchObject({ coins: 50, letters: [{ id, taken: true }] });
    expect(await moves()).toEqual([['correio:<id>', 'GIFT', 50, { ovo: 1 }]]);
  });

  it('só o ovo, ou só os guizos', async () => {
    await take(await sent({ items: '{"ovo": 1}' }));
    await take(await sent({ coins: 3 }));
    expect(await wallet()).toMatchObject({ coins: 3, items: { ovo: 1 } });
  });

  it('a carta de outra pessoa, a que não existe e a que não leva nada: nada entra, sem erro', async () => {
    const id = await sent({ coins: 50 });
    const empty = await sent({ to: bia });
    expect(await take(id, bia)).toMatchObject({ coins: 0, letters: [{ id: empty, taken: false }] });
    expect(await take(newId(), bia)).toMatchObject({ coins: 0 });
    expect(await take(empty, bia)).toMatchObject({ coins: 0, letters: [{ id: empty, taken: false }] });
    expect(await moves(bia)).toEqual([]);
    expect(await envelope()).toBe(1);
  });

  it('guizos desligados depois de mandar: recusado, e o presente continua lá', async () => {
    const id = await sent({ coins: 50 });
    await bank.set('coins_on', 0, '-infinity');
    expect(await take(id)).toBe('55000');
    await bank.set('coins_on', 1, '-infinity');
    expect(await take(id)).toMatchObject({ coins: 50 });
  });
});

describe('desfazer', () => {
  it('antes de pegar: some, e não há mais o que pegar', async () => {
    const id = await sent({ coins: 50 });
    expect(await undo(id)).toMatchObject({ id: ana, coins: 0, letters: [] });
    expect(await take(id)).toEqual({ letters: [], coins: 0 });
    expect(await envelope()).toBe(0);
    expect(await moves()).toEqual([]);
  });

  it('depois de pegar: o saldo e a mochila voltam ao que eram', async () => {
    await spend(-30);
    const id = await sent({ coins: 50, items: '{"ovo": 1}' });
    await take(id);
    expect(await undo(id)).toMatchObject({ coins: 30, letters: [] });
    expect(await wallet()).toMatchObject({ coins: 30, items: {} });
    expect(await moves()).toContainEqual(['correio:<id>:volta', 'GIFT', -50, { ovo: -1 }]);
  });

  it('com parte já gasta: volta só o que sobrou, e o saldo para em zero', async () => {
    const id = await sent({ coins: 50, items: '{"ovo": 1}' });
    await take(id);
    await spend(30, '{"ovo": -1}');
    expect(await undo(id)).toMatchObject({ coins: 0 });
    expect(await wallet()).toMatchObject({ coins: 0, items: {} });
    expect(await moves()).toContainEqual(['correio:<id>:volta', 'GIFT', -20, {}]);
    const [row] = await bank.query<{ ovos: number }>(`select sum((items ->> 'ovo')::integer)::integer as ovos from private.wallet_log where account = $1`, [ana]);
    expect(row!.ovos).toBe(0);
  });

  it('com tudo gasto: a carta some, e nada mais muda', async () => {
    const id = await sent({ coins: 50 });
    await take(id);
    await spend(50);
    expect(await undo(id)).toMatchObject({ coins: 0, letters: [] });
    expect(await moves()).toHaveLength(2);
  });

  it('com o saldo já negativo por um acerto à mão, desfazer não dá guizos', async () => {
    const id = await sent({ coins: 50 });
    await take(id);
    await spend(60);
    expect(await undo(id)).toMatchObject({ coins: -10 });
    await bank.query(`select private.deliver($1, 'autor:acerto', 'GIFT', 10)`, [ana]);
  });

  it('duas vezes é o mesmo que uma, mesmo que o saldo tenha subido no meio', async () => {
    const id = await sent({ coins: 50 });
    await take(id);
    await spend(30);
    await undo(id);
    await bank.query(`select private.deliver($1, 'autor:outro', 'GIFT', 100)`, [ana]);
    expect(await undo(id)).toMatchObject({ coins: 100 });
  });

  it('com os guizos desligados depois de pegar, a carta some e a volta entra', async () => {
    const id = await sent({ coins: 50 });
    await take(id);
    await bank.set('coins_on', 0, '-infinity');
    expect(await undo(id)).toMatchObject({ coins: null, letters: [] });
    await bank.set('coins_on', 1, '-infinity');
    expect(await wallet()).toMatchObject({ coins: 0 });
  });

  it('a de uma conta bloqueada também se desfaz', async () => {
    const id = await sent({ coins: 50 });
    await block(ana);
    expect(await undo(id)).toMatchObject({ letters: [] });
  });

  it('a carta que não existe', async () => {
    expect(await undo(newId())).toBe('P0002');
  });

  it('o mesmo pedido de mandar, depois de desfeita, não a traz de volta', async () => {
    const draft = { id: newId(), coins: 5 };
    await sent(draft);
    await undo(draft.id);
    expect(await send(draft)).toMatchObject({ letters: [] });
    expect(await envelope()).toBe(0);
  });
});

describe('quem pode', () => {
  it('mandar e desfazer: só quem administra', async () => {
    const id = await sent();
    const refusals = async (sql: string, params: unknown[]): Promise<unknown[]> => [
      await call(ana, sql, params),
      await call('', sql, params),
      await call('', sql, params, 'anon'),
      await call('', sql, params, 'service_role'),
    ];
    const no = ['42501', '42501', '42501', '42501'];
    expect(await refusals('admin_send_letter($1, $2, $3, $4, $5::jsonb)', [ana, newId(), 'Oi', 0, '{}'])).toEqual(no);
    expect(await refusals('admin_undo_letter($1)', [id])).toEqual(no);
    expect((await mail()).letters).toHaveLength(1);
  });

  it.each(['my_mail()', 'my_letters()', 'take_gift(gen_random_uuid())'])('%s: só quem está na conta, e não a bloqueada', async (sql) => {
    expect([await call('', sql), await call('', sql, [], 'anon'), await call('', sql, [], 'service_role')]).toEqual(['42501', '42501', '42501']);
    await block(ana);
    expect(await call(ana, sql)).toBe('BLOCK');
  });
});

afterEach(async () => {
  expect(await bank.mismatches()).toEqual([]);
  const [row] = await bank.query<{ n: number }>(
    'select count(*)::integer as n from (select account from private.wallet_log group by account having sum(coins) < 0) as t',
  );
  expect(row!.n).toBe(0);
});
