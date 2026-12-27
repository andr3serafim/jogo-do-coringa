// O pacote da raça Bestial (o Coringa Bode Bufão): as URLs dos cinco artefatos, por chave, e o retrato do placar. Chega por
// `import()` (`../load.ts`), nunca pelo JavaScript inicial.
import { urlsByKey } from '../pack-urls.ts';

const files = import.meta.glob<string>('./*.webp', { eager: true, query: '?url', import: 'default' });

/** As URLs das imagens deste pacote, por chave. */
export const urls = urlsByKey(files, {
  'k-coroa': 'K',
  'j-presa': 'J',
  'q-carapaca': 'Q',
  'a-armadilha': 'A',
  'coringa-bode': 'WILD',
});

/** O retrato quadrado do Bode Bufão, para o placar. */
export const portrait = files['./retrato-bode.webp'] ?? '';
