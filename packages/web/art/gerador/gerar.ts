/// <reference types="node" />
/**
 * Grava os SVG das cartas desenhadas por código em `packages/web/art/<deck>/<arquivo>.svg`. Roda no Node puro, fora do `pnpm check`:
 *
 *   node art/gerador/gerar.ts                 # todas
 *   node art/gerador/gerar.ts bestiario/02    # só as que começam assim
 *
 * Depois, `node art/gerador/render.ts` faz o WebP do jogo, o PNG grande e a folha de contato.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCard, type CardSpec } from './lib.ts';
import { morcego } from './bestiario/02-morcego.ts';
import { aranha } from './bestiario/03-aranha.ts';
import { lobo } from './bestiario/04-lobo.ts';
import { urso } from './bestiario/05-urso.ts';
import { grifo } from './bestiario/06-grifo.ts';
import { fenix } from './bestiario/07-fenix.ts';
import { hidra } from './bestiario/08-hidra.ts';
import { kraken } from './bestiario/09-kraken.ts';
import { dragao } from './bestiario/10-dragao.ts';
import { borboleta } from './celestial/02-borboleta.ts';
import { beijaFlor } from './celestial/03-beija-flor.ts';
import { cervo } from './celestial/04-cervo-branco.ts';
import { unicornio } from './celestial/05-unicornio.ts';
import { pegaso } from './celestial/06-pegaso.ts';
import { leaoAlado } from './celestial/07-leao-alado.ts';
import { aguia } from './celestial/08-aguia-gigante.ts';
import { baleia } from './celestial/09-baleia-celeste.ts';
import { arcanjo } from './celestial/10-arcanjo.ts';
import { mascara } from './egipcio/k-mascara.ts';
import { khopesh } from './egipcio/j-khopesh.ts';
import { escudo } from './egipcio/q-escudo.ts';
import { adaga } from './egipcio/a-adaga.ts';
import { anubis } from './egipcio/coringa-anubis.ts';
import { escaravelho } from './egito/02-escaravelho.ts';
import { escorpiao } from './egito/03-escorpiao-negro.ts';
import { mumia } from './egito/04-mumia.ts';
import { apofis } from './egito/05-apofis.ts';
import { isis } from './egito/06-isis.ts';
import { escorpiaoRei } from './egito/07-escorpiao-rei.ts';
import { anubisJuiz } from './egito/08-anubis.ts';
import { horus } from './egito/09-horus.ts';
import { ra } from './egito/10-ra.ts';
import { guerreiro } from './humano/02-guerreiro.ts';
import { reiBarbaro } from './humano/06-rei-barbaro.ts';
import { imortal } from './humano/10-imortal.ts';
import { bufaoReal } from './real/coringa-bufao-real.ts';
import { paladino } from './humano/09-paladino.ts';
import { arquimago } from './humano/08-arquimago.ts';
import { sacerdotisa } from './humano/07-alta-sacerdotisa.ts';
import { cavaleiroNegro } from './humano/05-cavaleiro-negro.ts';
import { assassino } from './humano/04-assassino.ts';
import { arqueiro } from './humano/03-arqueiro.ts';
import { laminas } from './real/a-laminas.ts';
import { escudoPaladino } from './real/q-escudo.ts';
import { espada } from './real/j-espada.ts';
import { coroa } from './real/k-coroa.ts';
import { bode } from './bestial/coringa-bode.ts';
import { coroaAlfa } from './bestial/k-coroa.ts';
import { presa } from './bestial/j-presa.ts';
import { carapaca } from './bestial/q-carapaca.ts';
import { armadilha } from './bestial/a-armadilha.ts';
import { lua } from './celeste/coringa-lua.ts';
import { lancaAmanhecer } from './celeste/j-lanca.ts';
import { egideLua } from './celeste/q-egide.ts';
import { adagaEclipse } from './celeste/a-adaga.ts';
import { coroaAurora } from './celeste/k-coroa.ts';

export const CARDS: readonly CardSpec[] = [morcego, aranha, lobo, urso, grifo, fenix, hidra, kraken, dragao, borboleta, beijaFlor, cervo, unicornio, pegaso, leaoAlado, aguia, baleia, arcanjo, mascara, khopesh, escudo, adaga, anubis, escaravelho, escorpiao, mumia, apofis, isis, escorpiaoRei, anubisJuiz, horus, ra, guerreiro, reiBarbaro, imortal, bufaoReal, coroa, espada, escudoPaladino, laminas, arqueiro, assassino, cavaleiroNegro, sacerdotisa, arquimago, paladino, bode, coroaAlfa, presa, carapaca, armadilha, coroaAurora, lancaAmanhecer, egideLua, adagaEclipse, lua];

const ART = join(import.meta.dirname, '..');

const filters = process.argv.slice(2);
for (const spec of CARDS) {
  const name = `${spec.deck}/${spec.file}`;
  if (filters.length && !filters.some((x) => name.startsWith(x))) continue;
  mkdirSync(join(ART, spec.deck), { recursive: true });
  writeFileSync(join(ART, spec.deck, `${spec.file}.svg`), buildCard(spec));
  console.log(`gravado: art/${name}.svg`);
}
