// O balão do selo da quadra (pedido do autor, 2026-12-11, Q3): o nome diz o bônus e a fileira; o texto, a regra com a conta de cartas da mesa.
import { describe, expect, it } from 'vitest';
import { quadSealName, quadSealText } from '../../src/model/copy.ts';

describe('o texto do selo da quadra', () => {
  it('o nome diz o valor, o bônus e a fileira', () => {
    expect(quadSealName(3, 'ATK')).toBe('Quadra de 3 · +3 no Ataque');
    expect(quadSealName(7, 'DEF')).toBe('Quadra de 7 · +7 na Defesa');
  });

  it('o texto conta as cartas que estão na fileira e explica a regra', () => {
    expect(quadSealText(3, 5)).toMatch(/^5 cartas de valor 3 nesta fileira \(4 ou mais iguais formam a quadra\)\./);
    expect(quadSealText(3, 4)).toBe(
      '4 cartas de valor 3 nesta fileira (4 ou mais iguais formam a quadra). O valor delas soma uma vez ao total. Cada quadra nova dá 1 Ressurreição. Se ficarem menos de 4, a quadra e o bônus somem.',
    );
  });
});
