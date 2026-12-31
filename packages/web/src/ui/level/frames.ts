// As insígnias das patentes (`art/gerador/insignias.ts`) e as molduras que a pessoa usa no lugar delas (`art/gerador/molduras.ts`): só os endereços;
// cada imagem só é pedida quando aparece. E as peças que acompanham a moldura (`art/gerador/placas.ts`).
import { rankOf, type RankId } from '../../model/ranks.ts';

const URLS = import.meta.glob<string>('../../assets/patentes/*.webp', { query: '?url', import: 'default', eager: true });

export const frameUrl = (rank: RankId): string | undefined => URLS[`../../assets/patentes/${rank}.webp`];

/** Só as molduras: o retrato vai no JavaScript inicial, que não leva o catálogo dos itens (`model/items.ts`). */
const WORN = import.meta.glob<string>('../../assets/guizos/moldura-*.webp', { query: '?url', import: 'default', eager: true });

/** A imagem da moldura com este nome no banco; nada se não há nenhuma, ou se a web não a conhece. */
export const wornFrameUrl = (id: string | null | undefined): string | undefined => WORN[`../../assets/guizos/${id}.webp`];

/**
 * As peças no metal da moldura à vista, a que a pessoa usa ou a insígnia da patente: a placa do nível, os medalhões do correio e dos amigos e o contador deles.
 * `no-inline`: as de menos de 4 KB iriam para o JavaScript inicial, em base64.
 */
const PIECES = import.meta.glob<string>('../../assets/placas/*.webp', { query: '?url&no-inline', import: 'default', eager: true });

export const pieceUrl = (piece: 'placa' | 'correio' | 'amigos' | 'conta', level: number, frame: string | null | undefined): string | undefined =>
  PIECES[`../../assets/placas/${piece}-${wornFrameUrl(frame) === undefined ? rankOf(level).id : frame}.webp`];
