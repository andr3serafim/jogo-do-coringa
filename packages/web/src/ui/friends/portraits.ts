// O retrato de cada Coringa, para o perfil. Pedir o pacote da raça (`looks/load.ts`) traria também os cinco artefatos dela, que aqui não aparecem.
//
// `no-inline`: com o mesmo endereço do pacote (`?url`), cada retrato viraria um pedaço dividido entre os dois, citado no JavaScript inicial (smoke).
import type { RaceId } from '@coringa/protocol';

const files = import.meta.glob<string>('../../looks/*/retrato-*.webp', { eager: true, query: '?url&no-inline', import: 'default' });

/** Sem retrato: o Bufão, que é o emblema do Cordel (`LookEmblem`). */
export const portraitOf = (race: RaceId): string | undefined => Object.entries(files).find(([path]) => path.includes(`/${race}/`))?.[1];
