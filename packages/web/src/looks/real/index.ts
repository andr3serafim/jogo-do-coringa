// O pacote da raça Corte Real (o Coringa Bufão Real): as URLs dos cinco artefatos, por chave, e o retrato do placar. Chega por
// `import()` (`../load.ts`), nunca pelo JavaScript inicial.
import { urlsByKey } from '../pack-urls.ts';

const files = import.meta.glob<string>('./*.webp', { eager: true, query: '?url', import: 'default' });

/** As URLs das imagens deste pacote, por chave. */
export const urls = urlsByKey(files, {
  'k-coroa': 'K',
  'j-espada': 'J',
  'q-escudo': 'Q',
  'a-laminas': 'A',
  'coringa-bufao-real': 'WILD',
});

/** O retrato quadrado do Bufão Real, para o placar. */
export const portrait = files['./retrato-bufao-real.webp'] ?? '';
