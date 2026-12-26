// As insígnias das patentes (`art/gerador/insignias.ts`): só os endereços; cada imagem só é pedida quando aparece.
import type { RankId } from '../../model/ranks.ts';

const URLS = import.meta.glob<string>('../../assets/patentes/*.webp', { query: '?url', import: 'default', eager: true });

export const frameUrl = (rank: RankId): string | undefined => URLS[`../../assets/patentes/${rank}.webp`];
