// A conta da trama do pano: todo deck entra o mesmo número de vezes, nenhum emblema encosta num igual, e o ladrilho se repete sem emenda. Vale
// para os decks de hoje e para os que vierem.
import { DECK_IDS } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { WEAVE_CELL_H, WEAVE_CELL_W, weaveTile } from '../../src/model/menu-weave.ts';

const decks = (count: number) => Array.from({ length: count }, (_, i) => `deck-${i}`);

/** O emblema de um lugar qualquer do pano, com o ladrilho repetido para todos os lados. */
function reader(items: readonly string[]) {
  const { width, height, spots } = weaveTile(items);
  const wrap = (value: number, size: number) => ((value % size) + size) % size;
  return (x: number, y: number) => spots.find((spot) => spot.x === wrap(x, width) && spot.y === wrap(y, height))?.item;
}

describe('a trama do pano dos menus', () => {
  it.each([DECK_IDS.length, 5, 6, 7, 8, 9, 10, 11])('com %i decks: todos entram por igual e nenhum encosta num igual, nem na emenda', (count) => {
    const items = decks(count);
    const { spots } = weaveTile(items);
    for (const item of items) expect(spots.filter((spot) => spot.item === item)).toHaveLength(spots.length / count);

    const at = reader(items);
    const near = [
      [WEAVE_CELL_W, 0],
      [WEAVE_CELL_W / 2, WEAVE_CELL_H / 2],
      [-WEAVE_CELL_W / 2, WEAVE_CELL_H / 2],
      [0, WEAVE_CELL_H],
    ] as const;
    for (const { item, x, y } of spots) {
      for (const [dx, dy] of near) {
        const other = at(x + dx, y + dy);
        expect(other).toBeDefined();
        expect(other).not.toBe(item);
      }
    }
  });
});
