// Os textos da loja (`/loja`) e da janela de compra: os do protótipo aprovado em 30/12/2026 (`docs/superpowers/specs/2026-12-30-loja-direcoes/`), e o do
// item que saiu da loja, que o autor aprovou em 31/12/2026. Só a tela os importa.
import type { Item, ItemId } from './items.ts';
import { numberText } from './progress-copy.ts';

export const SHOP_LINE = 'Molduras e títulos, por guizos';
export const SHOP_LOADING_TEXT = 'Abrindo a loja…';
export const NO_SHOP_TEXT = 'Não deu para abrir a loja agora. Os seus guizos estão guardados.';
export const SHOP_GUEST_TEXT =
  'A loja é de quem tem conta: é nela que ficam os guizos e o que você compra. Sem conta, todos os decks e Coringas de hoje continuam seus.';
export const FRAMES_TITLE = 'Molduras';
export const TITLES_TITLE = 'Títulos';
export const FOREVER_TEXT = 'O que você compra é seu para sempre.';
export const SOLD_OUT_TEXT = 'Tudo o que está à venda já é seu.';
export const TO_COLLECTION_LABEL = 'Ver a coleção';

/** A frase de cada item à venda. Item novo na loja ganha a dele aqui. */
export const PHRASES: Partial<Record<ItemId, string>> = {
  'moldura-borboleta': 'Pousou em você e ficou.',
  'moldura-eclipse': 'O sol e a lua brigam por você.',
  'moldura-casa': 'A casa sempre ganha.',
  'titulo-cara-de-pau': 'Blefa e nem pisca.',
  'titulo-carta-na-manga': 'Sempre tem mais uma.',
  'titulo-lenda-de-cordel': 'Já virou folheto na feira.',
};

/** A moldura é "sua"; o título, "seu". */
const yours = ({ kind }: Item): string => (kind === 'frame' ? 'sua' : 'seu');
export const ownedText = (item: Item): string => `É ${yours(item)}`;
export const IN_USE_TEXT = 'Em uso';
export const USE_LABEL = 'Usar';
export const wearName = ({ short }: Item): string => `Usar ${short}`;
export const buyName = ({ short }: Item, price: number): string => `Comprar ${short} por ${numberText(price)} guizos`;
/** "Faltam", ou "Falta" quando é um só. */
export const missingLabel = (missing: number): string => (missing === 1 ? 'Falta' : 'Faltam');

export const PRICE_LABEL = 'Preço';
export const HAVE_LABEL = 'Você tem';
export const LEFT_LABEL = 'Fica com';
export const BUYING_LABEL = 'Comprando…';
export const BACK_LABEL = 'Voltar';
export const buyLabel = (price: number): string => `Comprar por ${numberText(price)}`;
export const keepText = (item: Item): string => `É ${yours(item)} para sempre. Compra não tem devolução.`;
export const EARN_TEXT = 'Uma vitória online dá uns 13 guizos. A Carta do dia, os níveis e as conquistas também dão.';
export const PRICE_CHANGED_TEXT = 'O preço mudou. Nada foi cobrado: veja o novo e decida.';
export const UNSURE_TEXT = 'Não deu para saber se a compra entrou. Tente de novo: ela nunca é cobrada duas vezes.';
export const ITEM_GONE_TEXT = 'Este item saiu da loja. Nada foi cobrado.';

export const boughtTitle = (item: Item): string => `${ownedText(item)}!`;
export const boughtText = ({ short }: Item): string => `${short.charAt(0).toUpperCase()}${short.slice(1)} já está na sua coleção.`;
export const USE_NOW_LABEL = 'Usar agora';
export const BACK_TO_SHOP_LABEL = 'Voltar à loja';
