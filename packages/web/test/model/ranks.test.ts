import { describe, expect, it } from 'vitest';
import { nextRank, rankOf, RANKS } from '../../src/model/ranks.ts';

describe('as patentes (progressão, §3.5)', () => {
  it('são as oito aprovadas, cada uma com o nível em que começa', () => {
    expect(RANKS.map(({ name, from }) => [name, from])).toEqual([
      ['Aprendiz', 1],
      ['Escudeiro', 5],
      ['Cavaleiro', 10],
      ['Barão', 15],
      ['Dama', 20],
      ['Rei', 30],
      ['Ás', 40],
      ['Coringa', 50],
    ]);
  });

  it.each([
    [1, 'aprendiz'],
    [4, 'aprendiz'],
    [5, 'escudeiro'],
    [9, 'escudeiro'],
    [10, 'cavaleiro'],
    [15, 'barao'],
    [29, 'dama'],
    [30, 'rei'],
    [40, 'as'],
    [50, 'coringa'],
    [73, 'coringa'],
    [0, 'aprendiz'],
  ])('o nível %i é %s', (level, id) => {
    expect(rankOf(level).id).toBe(id);
  });

  it('a próxima patente, ou nenhuma na última', () => {
    expect(nextRank(9)?.name).toBe('Cavaleiro');
    expect(nextRank(10)?.name).toBe('Barão');
    expect(nextRank(50)).toBeNull();
  });
});
