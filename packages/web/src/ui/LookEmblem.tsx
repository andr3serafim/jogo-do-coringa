// O emblema de cada deck, no seletor da aparência (`LookChoice`) e na trama do pano dos menus (`menu/MenuWeave.tsx`): o Coringa do jogo no
// Cordel, a pata no Bestial, a lua no Celestial, a coroa no Humano e o ankh no Egípcio. Desenhos do projeto, na cor de quem os usa.
// Decorativos: o nome da raça está no botão.
import type { DeckId } from '@coringa/protocol';
import type { ReactNode } from 'react';
import { Coringa } from './cards/Coringa.tsx';

/**
 * A forma de cada um, de uma cor só, na caixa de 24 × 24. É a que a trama tece: deck novo sem forma aqui não passa no typecheck. A do Cordel é o
 * chapéu do Coringa; no botão, ele aparece inteiro, em duas cores.
 */
export const DECK_SHAPE: Record<DeckId, ReactNode> = {
  cordel: (
    <>
      <path d="M6 17.6C6.3 13 4.3 10.3 2.9 13.2C1 6.6 7.2 3.9 10 9C10.5 6.7 11 5.3 12 3.6C13 5.3 13.5 6.7 14 9C16.8 3.9 23 6.6 21.1 13.2C19.7 10.3 17.7 13 18 17.6Z" />
      <rect x="5.4" y="18.7" width="13.2" height="2.7" rx="1" />
      <circle cx="2.7" cy="14.7" r="1.7" />
      <circle cx="12" cy="2.9" r="1.7" />
      <circle cx="21.3" cy="14.7" r="1.7" />
    </>
  ),
  bestiario: (
    <>
      <path d="M12 12c-3 0-5.6 2.6-5.6 5 0 1.8 1.3 2.6 2.9 2.6 1.1 0 1.7-.5 2.7-.5s1.6.5 2.7.5c1.6 0 2.9-.8 2.9-2.6 0-2.4-2.6-5-5.6-5z" />
      <ellipse cx="4.9" cy="11.4" rx="1.8" ry="2.5" transform="rotate(-24 4.9 11.4)" />
      <ellipse cx="9.2" cy="7.2" rx="1.9" ry="2.8" transform="rotate(-8 9.2 7.2)" />
      <ellipse cx="14.8" cy="7.2" rx="1.9" ry="2.8" transform="rotate(8 14.8 7.2)" />
      <ellipse cx="19.1" cy="11.4" rx="1.8" ry="2.5" transform="rotate(24 19.1 11.4)" />
    </>
  ),
  celestial: (
    <>
      <path d="M13.6 3.2A9 9 0 1 0 20.8 15 7.4 7.4 0 0 1 13.6 3.2z" />
      <path d="M18.4 3.4l1 2.7 2.7 1-2.7 1-1 2.7-1-2.7-2.7-1 2.7-1z" />
    </>
  ),
  humano: <path d="M3 7.4l4.6 3.8L12 4.2l4.4 7L21 7.4l-1.9 9.4H4.9zM4.9 18.2h14.2v2.2H4.9z" />,
  egito: (
    <path
      fillRule="evenodd"
      d="M12 2.2c-2.7 0-4.5 2-4.5 4.4 0 1.8 1.2 3.5 2.9 5H4.6v3h5.9v7.2h3v-7.2h5.9v-3h-5.8c1.7-1.5 2.9-3.2 2.9-5 0-2.4-1.8-4.4-4.5-4.4zm0 2.7c1.1 0 1.8.8 1.8 1.8 0 1.2-.8 2.4-1.8 3.4-1-1-1.8-2.2-1.8-3.4 0-1 .7-1.8 1.8-1.8z"
    />
  ),
};

export function LookEmblem({ deck }: { deck: DeckId }) {
  if (deck === 'cordel') return <Coringa className="size-full" />;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor" className="size-full">
      {DECK_SHAPE[deck]}
    </svg>
  );
}
