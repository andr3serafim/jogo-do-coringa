// Os itens que a web conhece, e o prêmio por escrito. Quem diz o que a pessoa tem é o banco; o nome e o desenho são daqui. Item que ele mandar e
// esta tabela não tiver não aparece: a web velha encontra item novo.
import { numberText } from './progress-copy.ts';
import type { Prize } from './progress.ts';

export type ItemId = 'ovo' | 'moldura-almanaque';

export interface Item {
  /** O nome no banco, que é também o da imagem (`src/assets/guizos/`). */
  id: ItemId;
  name: string;
  /** No meio de uma frase. */
  short: string;
  /** Na mochila, embaixo do nome. */
  note: string;
  /** Só a Carta do dia o dá. */
  cardOnly: boolean;
}

const ITEMS: readonly Item[] = [
  { id: 'ovo', name: 'Ovo surpresa', short: 'um ovo', note: 'Por enquanto, fechado.', cardOnly: false },
  { id: 'moldura-almanaque', name: 'Moldura do Almanaque', short: 'a Moldura do Almanaque', note: 'Por enquanto, guardada.', cardOnly: true },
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
