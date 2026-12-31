// Tudo o que o banco vende tem nome, figura e frase na web: sem isso, o item sumiria da loja ou apareceria mudo.
import { describe, expect, it } from 'vitest';
import { itemOf } from '../../src/model/items.ts';
import { PHRASES } from '../../src/model/shop-copy.ts';
import { bankShop } from '../achievements-fixtures.ts';
import { SHOP } from '../wallet-fixtures.ts';

describe('os textos da loja', () => {
  it('cada item do catálogo do banco tem a sua frase, e nenhuma sobra', () => {
    const ids = bankShop().map(({ id }) => id);
    expect(Object.keys(PHRASES)).toEqual(ids);
    expect(ids.every((id) => itemOf(id, 'frame') ?? itemOf(id, 'title'))).toBe(true);
  });

  it('a vitrine dos testes é a do banco', () => {
    expect(SHOP).toEqual(bankShop());
  });
});
