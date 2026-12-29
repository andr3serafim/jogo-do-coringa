// A cena do sorteio da iniciativa mora num pedaço à parte, fora do JavaScript inicial, como a abertura com os decks. O treino e a sala a pedem
// com antecedência; se ela não chegou quando a partida começa, a mesa abre direto.
import type { ComponentType } from 'react';
import type { InitiativeDrawProps } from './InitiativeDraw.tsx';

let loaded: ComponentType<InitiativeDrawProps> | null = null;
let pending: Promise<ComponentType<InitiativeDrawProps>> | null = null;

/** Carrega a cena uma vez só. A falha (a rede caiu) é repassada a quem pediu, e a próxima chamada tenta de novo. */
export function loadDraw(): Promise<ComponentType<InitiativeDrawProps>> {
  pending ??= import('./InitiativeDraw.tsx').then(
    (module) => {
      loaded = module.InitiativeDraw;
      return module.InitiativeDraw;
    },
    (error: unknown) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}

/** Esquece o pedaço carregado. Só para os testes. */
export function forgetDraw(): void {
  loaded = null;
  pending = null;
}

/** A cena, se o pedaço já chegou; `null` enquanto não. */
export const loadedDraw = (): ComponentType<InitiativeDrawProps> | null => loaded;
