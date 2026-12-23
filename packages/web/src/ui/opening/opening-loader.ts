// A abertura com os decks (spec 2026-12-22-busca-casual §2.4) mora num pedaço à parte, fora do JavaScript inicial. A espera da busca e a sala
// o pedem com antecedência; se ele não chegou quando a partida começa, a mesa abre direto. O mesmo jeito da intro (`ui/intro/intro-loader.ts`).
import type { ComponentType } from 'react';
import type { OpeningProps } from './Opening.tsx';

let loaded: ComponentType<OpeningProps> | null = null;
let pending: Promise<ComponentType<OpeningProps>> | null = null;

/** Carrega a cena uma vez só. A falha (a rede caiu) é repassada a quem pediu, e a próxima chamada tenta de novo. */
export function loadOpening(): Promise<ComponentType<OpeningProps>> {
  pending ??= import('./Opening.tsx').then(
    (module) => {
      loaded = module.Opening;
      return module.Opening;
    },
    (error: unknown) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}

/** Esquece o pedaço carregado. Só para os testes. */
export function forgetOpening(): void {
  loaded = null;
  pending = null;
}

/** A cena, se o pedaço já chegou; `null` enquanto não. */
export const loadedOpening = (): ComponentType<OpeningProps> | null => loaded;
