// O retrato de cada Coringa, para o perfil. Pedir o pacote da raça (`looks/load.ts`) traria também os cinco artefatos dela, que aqui não aparecem.
import type { RaceId } from '@coringa/protocol';

const files = import.meta.glob<string>('../../looks/*/retrato-*.webp', { eager: true, query: '?url', import: 'default' });

/** Sem retrato: o Bufão, que é o emblema do Cordel (`LookEmblem`). */
export const portraitOf = (race: RaceId): string | undefined => Object.entries(files).find(([path]) => path.includes(`/${race}/`))?.[1];
