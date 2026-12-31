// As insígnias das patentes (`art/gerador/insignias.ts`) e as molduras que a pessoa usa no lugar delas (`art/gerador/molduras.ts`): só os endereços;
// cada imagem só é pedida quando aparece.
import type { RankId } from '../../model/ranks.ts';

const URLS = import.meta.glob<string>('../../assets/patentes/*.webp', { query: '?url', import: 'default', eager: true });

export const frameUrl = (rank: RankId): string | undefined => URLS[`../../assets/patentes/${rank}.webp`];

/** Só as molduras: o retrato vai no JavaScript inicial, que não leva o catálogo dos itens (`model/items.ts`). */
const WORN = import.meta.glob<string>('../../assets/guizos/moldura-*.webp', { query: '?url', import: 'default', eager: true });

/** A imagem da moldura com este nome no banco; nada se não há nenhuma, ou se a web não a conhece. */
export const wornFrameUrl = (id: string | null | undefined): string | undefined => WORN[`../../assets/guizos/${id}.webp`];
