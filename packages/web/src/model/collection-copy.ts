// Os textos da coleção (`/colecao`) e das portas dela e da loja, na Jornada: os do protótipo aprovado em 30/12/2026
// (`docs/superpowers/specs/2026-12-30-loja-direcoes/`) e os que o autor aprovou no mesmo dia, para quem não tem conta e para a falta de resposta.
import type { Item } from './items.ts';

export const COLLECTION_LINE = 'O que você usa';
export const COLLECTION_LOADING_TEXT = 'Abrindo a coleção…';
export const NO_COLLECTION_TEXT = 'Não deu para abrir a coleção agora. O que é seu está guardado.';
export const COLLECTION_GUEST_TEXT = 'A coleção é de quem tem conta. Sem conta, você troca o deck e o Coringa em Opções.';
export const NOT_KEPT_TEXT = 'Não deu para guardar a troca agora. Você continua com a de antes.';

export const STAGE_LABEL = 'Como você aparece na abertura';
export const FRAME_TITLE = 'Moldura';
export const TITLE_TITLE = 'Título';
export const LOOK_TITLE = 'Deck e Coringa';
export const NEXT_ROOM_NOTE = 'O que você trocar aqui vale a partir da próxima sala.';

/** A opção de não usar nada, em cada lugar. */
export const NOTHING = {
  frame: { name: 'Insígnia', note: 'Da sua patente' },
  title: { name: 'Sem título', note: 'Só a patente' },
} as const;
export const IN_USE_NOTE = 'Em uso';
const FROM_NOTE = { shop: 'Da loja', card: 'Da Carta do dia', achievement: 'De conquista' } as const;
export const fromNote = ({ from }: Item): string => (from === null ? '' : FROM_NOTE[from]);

export const SHOP_LABEL = 'Loja';
export const SHOP_DOOR_LINE = 'Molduras e títulos';
export const TO_SHOP_LABEL = 'Ir à loja';
export const DOORS_LABEL = 'Loja e coleção';
