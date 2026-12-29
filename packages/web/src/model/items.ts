// Os itens que a web conhece, e o prêmio por escrito. Quem diz o que a pessoa tem é o banco; o nome e o desenho são daqui. Item que ele mandar e
// esta tabela não tiver não aparece: a web velha encontra item novo.
import { numberText } from './progress-copy.ts';
import type { Prize } from './progress.ts';

export type ItemId =
  | 'ovo'
  | 'moldura-almanaque'
  | 'titulo-cem-risos'
  | 'titulo-dono-da-roda'
  | 'titulo-arauto-do-juizo'
  | 'titulo-quem-ri-por-ultimo';
/** As imagens dos itens (`src/assets/guizos/`): os títulos usam todos a mesma fita. */
export type Piece = 'ovo' | 'moldura-almanaque' | 'titulo';

export interface Item {
  /** O nome no banco. */
  id: ItemId;
  art: Piece;
  name: string;
  /** No meio de uma frase. */
  short: string;
  /** Na mochila, embaixo do nome. */
  note: string;
  /** Só a Carta do dia o dá. */
  cardOnly: boolean;
}

const titleItem = (id: ItemId, name: string): Item => ({
  id,
  art: 'titulo',
  name: `Título “${name}”`,
  short: `o título “${name}”`,
  note: 'Por enquanto, guardado.',
  cardOnly: false,
});

const ITEMS: readonly Item[] = [
  { id: 'ovo', art: 'ovo', name: 'Ovo surpresa', short: 'um ovo', note: 'Por enquanto, fechado.', cardOnly: false },
  {
    id: 'moldura-almanaque',
    art: 'moldura-almanaque',
    name: 'Moldura do Almanaque',
    short: 'a Moldura do Almanaque',
    note: 'Por enquanto, guardada.',
    cardOnly: true,
  },
  titleItem('titulo-cem-risos', 'Cem Risos'),
  titleItem('titulo-dono-da-roda', 'Dono da Roda'),
  titleItem('titulo-arauto-do-juizo', 'Arauto do Juízo'),
  titleItem('titulo-quem-ri-por-ultimo', 'Quem Ri por Último'),
];

/** Os itens conhecidos, sempre na mesma ordem. */
export const ownedItems = (items: Record<string, number>): { item: Item; amount: number }[] =>
  ITEMS.map((item) => ({ item, amount: items[item.id] ?? 0 })).filter(({ amount }) => amount > 0);

/** Os itens que uma carta do correio pode levar: dos que o banco deixa (`allowed`), os conhecidos que não são só da Carta do dia. */
export const giftItems = (allowed: readonly string[]): Item[] => ITEMS.filter(({ id, cardOnly }) => !cardOnly && allowed.includes(id));

/** Os itens conhecidos que um movimento pôs ou tirou. */
export const movedItems = (items: Record<string, number>): Item[] => ITEMS.filter(({ id }) => (items[id] ?? 0) !== 0);

/** "1 guizo", "1.200 guizos". */
export const coinsText = (coins: number): string => `${numberText(coins)} ${Math.abs(coins) === 1 ? 'guizo' : 'guizos'}`;

/** "30 guizos e a Moldura do Almanaque"; vazio se nada nele se conhece. */
export function prizeText({ coins, items }: Prize): string {
  const parts = [...(coins === 0 ? [] : [coinsText(coins)]), ...ownedItems(items).map(({ item }) => item.short)];
  const last = parts.pop() ?? '';
  return parts.length === 0 ? last : `${parts.join(', ')} e ${last}`;
}
