// O pacote da raça Celestial (o Coringa Lua Bufona): as URLs dos cinco artefatos, por chave, e o retrato do placar. Chega por
// `import()` (`../load.ts`), nunca pelo JavaScript inicial.
import { urlsByKey } from '../pack-urls.ts';

const files = import.meta.glob<string>('./*.webp', { eager: true, query: '?url', import: 'default' });

/** As URLs das imagens deste pacote, por chave. */
export const urls = urlsByKey(files, {
  'k-coroa': 'K',
  'j-lanca': 'J',
  'q-egide': 'Q',
  'a-adaga': 'A',
  'coringa-lua': 'WILD',
});

/** O retrato quadrado da Lua Bufona, para o placar. */
export const portrait = files['./retrato-lua.webp'] ?? '';
