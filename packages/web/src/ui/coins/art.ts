// O guizo e os itens em tamanho grande (`art/gerador/guizos.ts`): só os endereços; cada imagem só é pedida quando aparece.
import type { ItemId } from '../../model/items.ts';

const URLS = import.meta.glob<string>('../../assets/guizos/*.webp', { query: '?url', import: 'default', eager: true });

export const pieceUrl = (piece: ItemId | 'guizo'): string | undefined => URLS[`../../assets/guizos/${piece}.webp`];
