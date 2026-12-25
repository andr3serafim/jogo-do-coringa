// O pacote do deck Egípcio: as URLs das nove imagens, por chave. Chega por `import()` (`../load.ts`), nunca pelo JavaScript inicial. O id é
// `egito` porque `egipcio` já é o da raça (K, J, Q, A e o Coringa), e os dois dividem o mesmo mapa de pacotes.
import { urlsByKey } from '../pack-urls.ts';

const files = import.meta.glob<string>('./*.webp', { eager: true, query: '?url', import: 'default' });

/** As URLs das imagens deste pacote, por chave. */
export const urls = urlsByKey(files, {
  '02-escaravelho': '02',
  '03-escorpiao-negro': '03',
  '04-mumia': '04',
  '05-apofis': '05',
  '06-isis': '06',
  '07-escorpiao-rei': '07',
  '08-anubis': '08',
  '09-horus': '09',
  '10-ra': '10',
});
