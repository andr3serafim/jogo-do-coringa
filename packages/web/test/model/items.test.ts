// O prêmio por escrito e os itens que a web conhece. Item novo no banco não aparece até a web saber o nome e o desenho dele.
import { describe, expect, it } from 'vitest';
import { coinsText, ownedItems, prizeText } from '../../src/model/items.ts';
import { FRAME, prize } from '../wallet-fixtures.ts';

describe('os prêmios por escrito', () => {
  it('os guizos, com o plural e o ponto dos milhares', () => {
    expect([0, 1, 30, 1_200].map(coinsText)).toEqual(['0 guizos', '1 guizo', '30 guizos', '1.200 guizos']);
  });

  it.each([
    [prize(5), '5 guizos'],
    [prize(50, { ovo: 1 }), '50 guizos e um ovo'],
    [prize(30, FRAME), '30 guizos e a Moldura do Almanaque'],
    [prize(0, FRAME), 'a Moldura do Almanaque'],
    [prize(30, { ...FRAME, ovo: 1 }), '30 guizos, um ovo e a Moldura do Almanaque'],
    [prize(5, { broa: 1 }), '5 guizos'],
    [prize(0, { broa: 1 }), ''],
  ])('%j é "%s"', (value, text) => {
    expect(prizeText(value)).toBe(text);
  });

  it('da mochila, só os conhecidos, sempre na mesma ordem', () => {
    const owned = ownedItems({ ...FRAME, broa: 3, ovo: 2 });
    expect(owned.map(({ item, amount }) => [item.name, amount])).toEqual([
      ['Ovo surpresa', 2],
      ['Moldura do Almanaque', 1],
    ]);
  });
});
