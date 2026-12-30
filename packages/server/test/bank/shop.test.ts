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
