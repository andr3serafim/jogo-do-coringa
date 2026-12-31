// Os itens que a web conhece, e o prêmio por escrito. Quem diz o que a pessoa tem é o banco; o nome e o desenho são daqui. Item que ele mandar e
// esta tabela não tiver não aparece: a web velha encontra item novo.
import { numberText } from './progress-copy.ts';
import type { Prize } from './progress.ts';

export type FrameId = 'moldura-borboleta' | 'moldura-eclipse' | 'moldura-casa' | 'moldura-almanaque';
export type TitleId =
  | 'titulo-cara-de-pau'
  | 'titulo-carta-na-manga'
  | 'titulo-lenda-de-cordel'
  | 'titulo-cem-risos'
  | 'titulo-dono-da-roda'
  | 'titulo-arauto-do-juizo'
  | 'titulo-quem-ri-por-ultimo';
export type ItemId = 'ovo' | FrameId | TitleId;
/** As imagens dos itens (`src/assets/guizos/`): os títulos usam todos a mesma fita. */
export type Piece = 'ovo' | FrameId | 'titulo';
export type ItemKind = 'egg' | 'frame' | 'title';

export interface Item {
  /** O nome no banco. */
  id: ItemId;
  kind: ItemKind;
  art: Piece;
  name: string;
  /** No meio de uma frase. */
  short: string;
  /** Só o nome próprio: "Casa", "Cara de Pau". */
  label: string;
  /** De onde ele vem: da loja, só da Carta do dia ou de uma conquista. O ovo, por enquanto, só vem de presente. */
  from: 'shop' | 'card' | 'achievement' | null;
}

const frame = (id: FrameId, of: string, label: string, from: Item['from']): Item => ({
  id,
  kind: 'frame',
  art: id,
  name: `Moldura ${of} ${label}`,
  short: `a Moldura ${of} ${label}`,
  label,
  from,
});
const title = (id: TitleId, label: string, from: Item['from']): Item => ({
  id,
  kind: 'title',
  art: 'titulo',
  name: `Título “${label}”`,
  short: `o título “${label}”`,
  label,
  from,
});

const ITEMS: readonly Item[] = [
  { id: 'ovo', kind: 'egg', art: 'ovo', name: 'Ovo surpresa', short: 'um ovo', label: 'Ovo surpresa', from: null },
  frame('moldura-borboleta', 'da', 'Borboleta', 'shop'),
  frame('moldura-eclipse', 'do', 'Eclipse', 'shop'),
  frame('moldura-casa', 'da', 'Casa', 'shop'),
  frame('moldura-almanaque', 'do', 'Almanaque', 'card'),
  title('titulo-cara-de-pau', 'Cara de Pau', 'shop'),
  title('titulo-carta-na-manga', 'Carta na Manga', 'shop'),
  title('titulo-lenda-de-cordel', 'Lenda de Cordel', 'shop'),
  title('titulo-cem-risos', 'Cem Risos', 'achievement'),
  title('titulo-dono-da-roda', 'Dono da Roda', 'achievement'),
  title('titulo-arauto-do-juizo', 'Arauto do Juízo', 'achievement'),
  title('titulo-quem-ri-por-ultimo', 'Quem Ri por Último', 'achievement'),
];

/** A moldura ou o título conhecido com este nome; nulo se não há, se a web não o conhece ou se é do outro tipo. */
export const itemOf = (id: string | null | undefined, kind: ItemKind): Item | null => ITEMS.find((item) => item.id === id && item.kind === kind) ?? null;

/** Os itens conhecidos, sempre na mesma ordem. */
export const ownedItems = (items: Record<string, number>): { item: Item; amount: number }[] =>
  ITEMS.map((item) => ({ item, amount: items[item.id] ?? 0 })).filter(({ amount }) => amount > 0);

/** Os itens que uma carta do correio pode levar: dos que o banco deixa (`allowed`), os conhecidos que não são só da Carta do dia. */
export const giftItems = (allowed: readonly string[]): Item[] => ITEMS.filter(({ id, from }) => from !== 'card' && allowed.includes(id));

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
