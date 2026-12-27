// Os pacotes de arte (spec dos decks e raças, §5): cada um chega por `import()` quando uma aparência o cita, junto com a fonte Cinzel. Nada
// daqui alcança, por `import` estático, os módulos de URLs, as imagens ou a fonte: o smoke da web confere que ficam fora do pacote inicial.
import type { ArtKey, PackId } from '../model/looks.ts';
import { forgetReady, markReady } from './ready.ts';

export { readyPack, readyPortrait } from './ready.ts';

export type PackUrls = Partial<Record<ArtKey, string>>;

/** Um módulo de pacote: as URLs por chave e, no de raça, o retrato do placar (do mesmo chunk). */
interface PackModule {
  urls: PackUrls;
  portrait?: string;
}

type Loaders = Record<PackId, () => Promise<PackModule>>;

const LOADERS: Loaders = {
  bestial: () => import('./bestial/index.ts'),
  celeste: () => import('./celeste/index.ts'),
  bestiario: () => import('./bestiario/index.ts'),
  celestial: () => import('./celestial/index.ts'),
  egipcio: () => import('./egipcio/index.ts'),
  egito: () => import('./egito/index.ts'),
  humano: () => import('./humano/index.ts'),
  real: () => import('./real/index.ts'),
};

let loaders: Loaders = LOADERS;
const requested = new Map<PackId, Promise<PackUrls>>();

/** Aquece as imagens no cache do navegador, sem esperar por elas (no Node, onde não há `Image`, não faz nada). */
function warm(urls: readonly string[]): void {
  if (typeof Image === 'undefined') return;
  for (const url of urls) new Image().src = url;
}

/**
 * Pede o pacote (uma vez só por pacote: a promessa fica guardada) e, junto, a fonte. Quando chega, ele fica pronto para ler sem esperar
 * (`readyPack`). Rejeita se o `import()` falhar (sem rede, chunk antigo depois de um deploy): quem chama cai no cordel (F3), e a promessa
 * rejeitada sai do mapa, para o pedido seguinte (uma nova montagem) tentar de novo.
 */
export function loadPack(id: PackId): Promise<PackUrls> {
  let promise = requested.get(id);
  if (promise === undefined) {
    const made = Promise.all([loaders[id](), import('./font.css')]).then(([pack]) => {
      markReady(id, pack.urls, pack.portrait);
      warm(pack.portrait ? [...Object.values(pack.urls), pack.portrait] : Object.values(pack.urls));
      return pack.urls;
    });
    made.catch(() => {
      if (requested.get(id) === made) requested.delete(id);
    });
    requested.set(id, made);
    promise = made;
  }
  return promise;
}

/**
 * Só para os testes: o que foi pedido e o que chegou é do módulo, e vaza entre os testes do mesmo arquivo. Esquece tudo e, com `fake`,
 * troca o `import()` de cada pacote dado.
 */
export function resetPacks(fake: Partial<Loaders> = {}): void {
  requested.clear();
  forgetReady();
  loaders = { ...LOADERS, ...fake };
}
