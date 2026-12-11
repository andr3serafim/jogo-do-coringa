// O pacote do deck Humano: as URLs das nove imagens, por chave. Chega por `import()` (`../load.ts`), nunca pelo JavaScript inicial.
import { urlsByKey } from '../pack-urls.ts';

const files = import.meta.glob<string>('./*.webp', { eager: true, query: '?url', import: 'default' });

/** As URLs das imagens deste pacote, por chave. */
export const urls = urlsByKey(files, {
  '02-guerreiro': '02',
  '03-arqueiro': '03',
  '04-assassino': '04',
  '05-cavaleiro-negro': '05',
  '06-rei-barbaro': '06',
  '07-alta-sacerdotisa': '07',
  '08-arquimago': '08',
  '09-paladino': '09',
  '10-imortal': '10',
});
