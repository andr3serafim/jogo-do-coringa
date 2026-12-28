// A trama do pano dos menus (autor, 2026-12-28): a malha de ogivas com um emblema por casa, na ordem dos decks. Pura: só a conta de onde cada
// emblema cai. O desenho está em `ui/menu/MenuWeave.tsx`, e o emblema de cada deck, no `LookEmblem`.
//
// As fileiras se encaixam (as ímpares, meia casa para o lado), e cada uma começa dois decks adiante da de cima. Com cinco decks ou mais, nenhum
// emblema encosta num igual, nem na fileira, nem na de cima, nem na de duas acima; o deck novo entra na conta sozinho.

/** Uma casa da malha, na unidade do desenho. */
export const WEAVE_CELL_W = 124;
export const WEAVE_CELL_H = 168;

/** Quantos decks cada fileira anda em relação à de cima. */
const ROW_STEP = 2;

export interface WeaveSpot<T> {
  item: T;
  /** O centro do emblema no ladrilho. */
  x: number;
  y: number;
}

export interface WeaveTile<T> {
  width: number;
  height: number;
  spots: WeaveSpot<T>[];
}

/** O menor ladrilho que se repete sem emenda: uma coluna por deck, e tantas fileiras (sempre um número par) quantas a volta completa pede. */
export function weaveTile<T>(items: readonly T[]): WeaveTile<T> {
  const cols = items.length;
  const rows = cols % 2 === 0 ? cols : cols * 2;
  const spots = Array.from({ length: rows }, (_, row) =>
    items.map((_item, col) => ({
      item: items[(col + row * ROW_STEP) % cols]!,
      x: (col + (row % 2 === 0 ? 0.25 : 0.75)) * WEAVE_CELL_W,
      y: ((row + 0.5) * WEAVE_CELL_H) / 2,
    })),
  ).flat();
  return { width: cols * WEAVE_CELL_W, height: (rows * WEAVE_CELL_H) / 2, spots };
}
