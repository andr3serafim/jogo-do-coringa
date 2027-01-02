import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';

let bank: Bank;
let ana: string;
let bia: string;

beforeAll(async () => {
  bank = await Bank.open();
}, 60_000);
afterAll(() => bank.close());

beforeEach(async () => {
  await bank.reset();
  await bank.set('coins_on', 1, '-infinity');
  await bank.set('shop_on', 1, '-infinity');
  ana = await bank.account();
  bia = await bank.account();
});

afterEach(async () => {
  expect(await bank.mismatches()).toEqual([]);
});

interface ShopItem {
  id: string;
  price: number;
}
/** Uma medalha que a compra deu. */
interface Won {
  id: string;
  step: number;
  medal: string;
  coins: number;
  items: Record<string, number>;
}
/** O que a pessoa usa. */
interface Worn {
  frame: string | null;
  title: string | null;
}
interface Bought {
  result: 'YOURS' | 'PRICE' | 'SHORT' | 'GONE';
  price: number | null;
  achievements: Won[];
  wallet: { coins: number | null; items: Record<string, number> };
}

const BORBOLETA = 'moldura-borboleta';
/** A vitrine aprovada em 30/12/2026, na ordem da tela. */
const SHOP: ShopItem[] = [
  { id: BORBOLETA, price: 200 },
  { id: 'moldura-eclipse', price: 300 },
  { id: 'moldura-casa', price: 400 },
  { id: 'titulo-cara-de-pau', price: 100 },
  { id: 'titulo-carta-na-manga', price: 150 },
  { id: 'titulo-lenda-de-cordel', price: 200 },
];

/** Uma função de dentro, chamada como dono do banco. */
const inside = async <T>(sql: string, params: unknown[] = []): Promise<T> => (await bank.query<{ out: T }>(`select private.${sql} as out`, params))[0]!.out;
/** Um presente do autor, ou uma devolução, com guizos, itens ou os dois. */
const gift = (reason: string, coins: number, items: Record<string, number> = {}, account = ana): Promise<boolean> =>
  inside('deliver($1, $2, $3, $4, $5::jsonb)', [account, `autor:${reason}`, 'GIFT', coins, JSON.stringify(items)]);

/** Chama uma função pública como a web o faz; a recusa vira o código do erro. */
async function call<T>(sql: string, params: unknown[] = [], account = ana): Promise<T> {
  const { rows, code } = await bank.as<{ out: T }>('authenticated', `select public.${sql} as out`, params, account);
  if (code !== undefined) throw new Error(code);
  return rows[0]!.out;
}
/** Compra pelo preço que a pessoa viu. */
const buy = (item: string | null, price: number | null, account = ana): Promise<Bought> => call('buy($1, $2)', [item, price], account);
/** As linhas de compra da Ana, da mais velha para a mais nova. */
const purchases = async (): Promise<unknown[]> =>
  (await bank.wallet(ana)).filter(({ reason }) => reason === 'BUY').map(({ source, coins, items }) => ({ source, coins, items }));
const coins = (account = ana): Promise<number> => inside('coins_of($1)', [account]);
/** Muda o preço de um item no catálogo. */
const reprice = (id: string, price: number): Promise<void> =>
  bank.set('shop', SHOP.map((item) => (item.id === id ? { id, price } : item)), '-infinity');

describe('o catálogo', () => {
  it('a migração deixa a loja desligada, com a vitrine aprovada', async () => {
    const migrated = await Bank.open();
    const rows = await migrated.query(`select key, value from private.game_values where key in ('shop_on', 'shop') order by key`);
    await migrated.close();
    expect(rows).toEqual([
      { key: 'shop', value: SHOP },
      { key: 'shop_on', value: 0 },
    ]);
  }, 60_000);

  it.each([
    [1, 1, true],
    [0, 1, false],
    [1, 0, false],
    [0, 0, false],
  ])('guizos em %i e loja em %i: aberta, %s', async (coins, shop, open) => {
    await bank.set('coins_on', coins, '-infinity');
    await bank.set('shop_on', shop, '-infinity');
    expect(await inside('shop_open()')).toBe(open);
  });

  it('sem o interruptor, fechada', async () => {
    await bank.query(`delete from private.game_values where key = 'shop_on'`);
    expect(await inside('shop_open()')).toBe(false);
  });

  it('sai na ordem em que foi escrito', async () => {
    expect(await inside('shop_items()')).toEqual(SHOP);
  });

  it('um preço marcado para depois não vale agora', async () => {
    await bank.set('shop', [{ id: BORBOLETA, price: 1 }], '2099-01-01T00:00:00Z');
    expect(await inside('shop_items()')).toEqual(SHOP);
  });

  const ITEM = SHOP[0]!;
  it.each<[string, unknown]>([
    ['falta', undefined],
    ['não é lista', 'lixo'],
    ['não é lista', { [ITEM.id]: 200 }],
    ['está vazio', []],
    ['tem o que não é item', [ITEM, 5]],
    ['repete um id', [ITEM, SHOP[1], { ...ITEM, price: 250 }]],
    ['não diz o id', [{ price: 200 }]],
    ['tem id que não é nome', [{ id: 5, price: 200 }]],
    ['não diz o preço', [{ id: ITEM.id }]],
    ['tem preço zero', [{ ...ITEM, price: 0 }]],
    ['tem preço negativo', [{ ...ITEM, price: -200 }]],
    ['tem preço quebrado', [{ ...ITEM, price: 1.5 }]],
    ['tem preço que não é número', [{ ...ITEM, price: '200' }]],
    ['tem preço que não cabe', [{ ...ITEM, price: 3_000_000_000 }]],
  ])('%s (%j): erro', async (_, broken) => {
    await bank.query(`delete from private.game_values where key = 'shop'`);
    if (broken !== undefined) await bank.set('shop', broken, '-infinity');
    await expect(inside('shop_items()')).rejects.toMatchObject({ code: '22000' });
  });
});

describe('o que é de quem', () => {
  const owned = (item: string | null, account = ana): Promise<boolean> => inside('owned($1, $2)', [account, item]);

  it('dado, é da pessoa, e só dela', async () => {
    await gift('presente', 0, { [BORBOLETA]: 1 });
    expect([await owned(BORBOLETA), await owned('moldura-casa'), await owned(BORBOLETA, bia)]).toEqual([true, false, false]);
  });

  it('dado e tirado, já não é; dado outra vez, volta a ser', async () => {
    await gift('presente', 0, { [BORBOLETA]: 1, ovo: 1 });
    await gift('engano', 0, { [BORBOLETA]: -1 });
    expect([await owned(BORBOLETA), await owned('ovo')]).toEqual([false, true]);
    await gift('de-novo', 0, { [BORBOLETA]: 1 });
    expect(await owned(BORBOLETA)).toBe(true);
  });

  it('nada não é de ninguém', async () => {
    await gift('presente', 5);
    expect(await owned(null)).toBe(false);
  });
});

describe('comprar', () => {
  const LINE = { source: `compra:${BORBOLETA}:1`, coins: -200, items: { [BORBOLETA]: 1 } };

  describe('paga uma vez', () => {
    beforeEach(() => gift('teste', 500));

    it('com guizos: o item entra, e o preço sai, numa linha só', async () => {
      expect(await buy(BORBOLETA, 200)).toMatchObject({ result: 'YOURS', price: null, achievements: [], wallet: { coins: 300, items: { [BORBOLETA]: 1 } } });
      expect(await purchases()).toEqual([LINE]);
    });

    it('a resposta que se perdeu volta igual, sem cobrar', async () => {
      const first = await buy(BORBOLETA, 200);
      expect(await buy(BORBOLETA, 200)).toEqual(first);
      expect(await purchases()).toEqual([LINE]);
    });

    it.each<[string, () => Promise<unknown>]>([
      ['o preço mudou', () => reprice(BORBOLETA, 250)],
      ['o item saiu da vitrine', () => bank.set('shop', SHOP.slice(1), '-infinity')],
      ['a loja fechou', () => bank.set('shop_on', 0, '-infinity')],
      ['o catálogo estragou', () => bank.set('shop', 'lixo', '-infinity')],
    ])('pedir de novo quando %s: segue sendo dela, sem cobrar', async (_, change) => {
      await buy(BORBOLETA, 200);
      await change();
      expect(await buy(BORBOLETA, 200)).toMatchObject({ result: 'YOURS', price: null, wallet: { coins: 300 } });
      expect(await purchases()).toEqual([LINE]);
    });

    it('o que veio de presente já é dela: nada a cobrar', async () => {
      await gift('presente', 0, { [BORBOLETA]: 1 });
      expect(await buy(BORBOLETA, 200)).toMatchObject({ result: 'YOURS', achievements: [], wallet: { coins: 500 } });
      expect(await purchases()).toEqual([]);
    });

    it('a de um não é do outro', async () => {
      await gift('teste', 200, {}, bia);
      await buy(BORBOLETA, 200);
      expect(await coins(bia)).toBe(200);
      expect(await buy(BORBOLETA, 200, bia)).toMatchObject({ result: 'YOURS', wallet: { coins: 0 } });
    });

    it('devolvida à mão, dá para comprar de novo, e a segunda também cobra uma vez', async () => {
      await buy(BORBOLETA, 200);
      await gift('devolucao', 200, { [BORBOLETA]: -1 });
      expect(await buy(BORBOLETA, 200)).toMatchObject({ result: 'YOURS', wallet: { coins: 300, items: { [BORBOLETA]: 1 } } });
      await buy(BORBOLETA, 200);
      expect(await purchases()).toEqual([LINE, { ...LINE, source: `compra:${BORBOLETA}:2` }]);
      expect(await coins()).toBe(300);
    });
  });

  describe('recusa', () => {
    it.each([200, 199, 0, null])('o preço que a pessoa viu (%j) não é o de agora: diz o de agora, e não cobra', async (seen) => {
      await gift('teste', 500);
      await reprice(BORBOLETA, 250);
      expect(await buy(BORBOLETA, seen)).toMatchObject({ result: 'PRICE', price: 250, achievements: [], wallet: { coins: 500, items: {} } });
      expect(await purchases()).toEqual([]);
    });

    it('com um guizo a menos, não; com a conta exata, sim', async () => {
      await gift('teste', 199);
      expect(await buy(BORBOLETA, 200)).toMatchObject({ result: 'SHORT', price: 200, achievements: [], wallet: { coins: 199, items: {} } });
      expect(await purchases()).toEqual([]);
      await gift('troco', 1);
      expect(await buy(BORBOLETA, 200)).toMatchObject({ result: 'YOURS', wallet: { coins: 0 } });
    });

    it.each(['ovo', 'titulo-cem-risos', 'nada', '', null])('%j não está à venda', async (item) => {
      await gift('teste', 5000);
      expect(await buy(item, 200)).toMatchObject({ result: 'GONE', price: null, achievements: [], wallet: { coins: 5000 } });
      expect(await purchases()).toEqual([]);
    });

    it.each([
      ['shop_on', 500],
      ['coins_on', null],
    ])('com %s desligado, nada está à venda', async (key, shown) => {
      await gift('teste', 500);
      await bank.set(key, 0, '-infinity');
      expect(await buy(BORBOLETA, 200)).toMatchObject({ result: 'GONE', price: null, wallet: { coins: shown } });
      expect(await purchases()).toEqual([]);
    });

    it('o catálogo estragado é erro, e o saldo fica como estava', async () => {
      await gift('teste', 500);
      await reprice('moldura-casa', 0);
      await expect(buy(BORBOLETA, 200)).rejects.toThrow('22000');
      expect(await coins()).toBe(500);
    });
  });

  describe('o que acontece antes', () => {
    it('o recibo que esperava é pago, e já conta para o saldo', async () => {
      // No nível 2, com o prêmio dele já pago: a vitória só soma os guizos dela.
      await bank.give(ana, 100);
      await bank.query('select private.apply_pending($1)', [ana]);
      await gift('teste', 195 - (await coins()));
      await bank.set('xp_on', 0, '-infinity');
      await bank.receipt(ana, { opponent: bia, hpLeft: 320, endedAt: '2026-12-26T12:00:00-03:00' });
      expect(await coins()).toBe(195);
      await bank.set('xp_on', 1, '-infinity');
      expect(await buy(BORBOLETA, 200)).toMatchObject({ result: 'YOURS', wallet: { coins: 8 } });
    });

    it('com o XP desligado também se compra', async () => {
      await bank.set('xp_on', 0, '-infinity');
      await gift('teste', 200);
      expect(await buy(BORBOLETA, 200)).toMatchObject({ result: 'YOURS', wallet: { coins: 0 } });
    });

    it('a medalha que já era devida soma ao saldo, e não passa por prêmio da compra', async () => {
      await bank.receipt(ana, { opponent: bia, hpLeft: 120, endedAt: '2026-12-26T12:00:00-03:00' });
      // A vitória, 11; o nível 2, 20.
      await gift('teste', 175 - 31);
      await bank.set('achievements_on', 1, '-infinity');
      // Estreia, 10; Primeiro riso, 15.
      expect(await buy(BORBOLETA, 200)).toMatchObject({ result: 'YOURS', achievements: [], wallet: { coins: 0 } });
      expect((await bank.achievements(ana)).map(({ medal, cause }) => [medal, cause])).toEqual([
        ['estreia:1', null],
        ['primeiro-riso:1', null],
      ]);
    });
  });

  describe('quem', () => {
    it('sem sessão e com a conta bloqueada, recusa', async () => {
      await expect(buy(BORBOLETA, 200, '')).rejects.toThrow('42501');
      await gift('teste', 500);
      await bank.query(`insert into private.blocks (account, reason) values ($1, 'teste')`, [ana]);
      await expect(buy(BORBOLETA, 200)).rejects.toThrow('BLOCK');
      expect(await purchases()).toEqual([]);
    });

    it('a conta excluída com a sessão ainda aberta: não está à venda, sem erro', async () => {
      await gift('teste', 500);
      await bank.query('delete from auth.users where id = $1', [ana]);
      expect(await buy(BORBOLETA, 200)).toMatchObject({ result: 'GONE', price: null, achievements: [], wallet: { coins: 0, items: {} } });
      expect(await bank.query('select account from private.wallet_log union all select account from private.profiles')).toEqual([]);
    });

    it('das funções de dentro, a web só chama a da compra e a do uso, e o servidor do jogo, a da cadeira', async () => {
      const open = await bank.query<{ name: string; role: string }>(
        `select p.pronamespace::regnamespace || '.' || p.proname as name, r.role from pg_proc as p, unnest(array['anon', 'authenticated', 'service_role']) as r (role)
         where p.pronamespace in ('private'::regnamespace, 'public'::regnamespace) and has_function_privilege(r.role, p.oid, 'execute')
           and p.proname in ('shop_open', 'shop_items', 'owned', 'times_bought', 'buy', 'worn', 'wear', 'seat_card') order by name`,
      );
      expect(open).toEqual([
        { name: 'private.buy', role: 'authenticated' },
        { name: 'private.seat_card', role: 'service_role' },
        { name: 'private.wear', role: 'authenticated' },
        { name: 'public.buy', role: 'authenticated' },
        { name: 'public.seat_card', role: 'service_role' },
        { name: 'public.wear', role: 'authenticated' },
      ]);
    });
  });
});

describe('usar', () => {
  const TITLE = 'titulo-cara-de-pau';
  const NOTHING: Worn = { frame: null, title: null };
  const wear = (slot: string | null, item: string | null, account = ana): Promise<Worn> => call('wear($1, $2)', [slot, item], account);
  const progress = (account = ana): Promise<{ worn: Worn; shop: boolean }> => call('my_progress()', [], account);
  /** O que o servidor do jogo recebe para a cadeira. */
  const seat = async (account = ana): Promise<Worn & { level: number | null; nickname: string | null }> => {
    const { rows, code } = await bank.as<{ out: Worn & { level: number | null; nickname: string | null } }>(
      'service_role',
      'select public.seat_card($1) as out',
      [account],
    );
    if (code !== undefined) throw new Error(code);
    return rows[0]!.out;
  };

  beforeEach(() => gift('presente', 0, { [BORBOLETA]: 1, 'moldura-eclipse': 1, [TITLE]: 1 }));

  it('a moldura e o título que são dela: em uso, no progresso e na cadeira', async () => {
    expect(await wear('frame', BORBOLETA)).toEqual({ frame: BORBOLETA, title: null });
    expect(await wear('title', TITLE)).toEqual({ frame: BORBOLETA, title: TITLE });
    expect(await wear('frame', 'moldura-eclipse')).toEqual({ frame: 'moldura-eclipse', title: TITLE });
    expect((await progress()).worn).toEqual({ frame: 'moldura-eclipse', title: TITLE });
    expect(await seat()).toEqual({ level: 1, nickname: null, frame: 'moldura-eclipse', title: TITLE });
  });

  it.each([
    ['frame', 'moldura-casa'],
    ['frame', TITLE],
    ['frame', 'moldura-inventada'],
    ['frame', ''],
    ['title', 'titulo-carta-na-manga'],
    ['title', BORBOLETA],
  ])('em %s, %s não é dela ou não é desse lugar: fica o que estava', async (slot, item) => {
    await wear('frame', BORBOLETA);
    await wear('title', TITLE);
    expect(await wear(slot, item)).toEqual({ frame: BORBOLETA, title: TITLE });
    expect((await progress()).worn).toEqual({ frame: BORBOLETA, title: TITLE });
  });

  it('nulo tira, e só daquele lugar', async () => {
    await wear('frame', BORBOLETA);
    await wear('title', TITLE);
    expect(await wear('frame', null)).toEqual({ frame: null, title: TITLE });
    expect(await wear('title', null)).toEqual(NOTHING);
  });

  it.each(['deck', 'FRAME', '', null])('o lugar %j não existe: erro', async (slot) => {
    await expect(wear(slot, BORBOLETA)).rejects.toThrow('22023');
  });

  it('com a loja, os guizos e o XP desligados, a pessoa segue usando e trocando o que é dela', async () => {
    for (const key of ['shop_on', 'coins_on', 'xp_on']) await bank.set(key, 0, '-infinity');
    expect(await wear('frame', BORBOLETA)).toEqual({ frame: BORBOLETA, title: null });
    expect((await progress()).worn).toEqual({ frame: BORBOLETA, title: null });
    expect(await seat()).toEqual({ level: null, nickname: null, frame: BORBOLETA, title: null });
  });

  it('o presente desfeito leva a moldura em uso, e o título fica', async () => {
    await wear('frame', BORBOLETA);
    await wear('title', TITLE);
    await gift('presente-desfeito', 0, { [BORBOLETA]: -1 });
    expect((await progress()).worn).toEqual({ frame: null, title: TITLE });
    expect(await seat()).toMatchObject({ frame: null, title: TITLE });
  });

  it('a compra não veste nada sozinha, e o que ela traz já se pode usar', async () => {
    await gift('teste', 400);
    await buy('moldura-casa', 400);
    expect((await progress()).worn).toEqual(NOTHING);
    expect(await wear('frame', 'moldura-casa')).toEqual({ frame: 'moldura-casa', title: null });
  });

  it('a de um não aparece no outro', async () => {
    await wear('frame', BORBOLETA);
    expect((await progress(bia)).worn).toEqual(NOTHING);
    expect(await wear('frame', BORBOLETA, bia)).toEqual(NOTHING);
  });

  it('sem sessão e com a conta bloqueada, recusa', async () => {
    await expect(wear('frame', BORBOLETA, '')).rejects.toThrow('42501');
    await bank.query(`insert into private.blocks (account, reason) values ($1, 'teste')`, [ana]);
    await expect(wear('frame', BORBOLETA)).rejects.toThrow('BLOCK');
  });

  it('a conta excluída com a sessão ainda aberta: nada em uso, sem erro nem perfil novo', async () => {
    await bank.query('delete from auth.users where id = $1', [ana]);
    expect(await wear('frame', BORBOLETA)).toEqual(NOTHING);
    expect(await seat()).toMatchObject(NOTHING);
    expect(await bank.query('select account from private.profiles')).toEqual([]);
  });

  it('o progresso diz se a loja está aberta', async () => {
    expect((await progress()).shop).toBe(true);
    await bank.set('shop_on', 0, '-infinity');
    expect((await progress()).shop).toBe(false);
  });
});

describe('a carteira', () => {
  interface Move {
    reason: string;
    coins: number;
    items: Record<string, number>;
  }
  const wallet = (): Promise<{ coins: number | null; shop: ShopItem[] | null; log: Move[] }> => call('my_wallet()');

  it('com a loja aberta, traz o catálogo na ordem dele', async () => {
    expect((await wallet()).shop).toEqual(SHOP);
  });

  it.each(['shop_on', 'coins_on'])('com %s desligado, não há loja', async (key) => {
    await bank.set(key, 0, '-infinity');
    expect((await wallet()).shop).toBeNull();
  });

  it('a compra no extrato: os guizos e o item, sem a fonte nem a conta', async () => {
    await gift('teste', 500);
    await buy(BORBOLETA, 200);
    const seen = await wallet();
    expect(seen.log[0]).toEqual({
      reason: 'BUY',
      level: null,
      card: null,
      won: null,
      achievement: null,
      place: null,
      coins: -200,
      items: { [BORBOLETA]: 1 },
      at: expect.any(String) as string,
    });
    for (const secret of [ana, 'compra']) expect(JSON.stringify(seen)).not.toContain(secret);
  });

  it('na mesma hora, a medalha fica acima da compra que a deu', async () => {
    await bank.set('achievements_on', 1, '-infinity');
    await gift('teste', 500, { 'titulo-a': 1, 'titulo-b': 1 });
    await buy(BORBOLETA, 200);
    await bank.query('update private.wallet_log set at = now()');
    const reasons = (await wallet()).log.map(({ reason }) => reason);
    expect(reasons.filter((reason) => reason !== 'GIFT')).toEqual(['ACHIEVEMENT', 'BUY']);
    expect(reasons.at(-1)).toBe('BUY');
  });

  it('o catálogo estragado fecha a loja e avisa no log, sem derrubar a carteira', async () => {
    await gift('teste', 500);
    await reprice('moldura-casa', 0);
    expect(await wallet()).toMatchObject({ coins: 500, shop: null, log: [{ reason: 'GIFT' }] });
    expect(bank.warnings).toEqual(['loja fechada: 22000']);
  });

  it('com a loja desligada, o catálogo estragado não avisa nada', async () => {
    await bank.set('shop_on', 0, '-infinity');
    await reprice('moldura-casa', 0);
    expect((await wallet()).shop).toBeNull();
    expect(bank.warnings).toEqual([]);
  });
});
