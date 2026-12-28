// O emblema de cada par do seletor da aparência (`LookChoice`): o Coringa do jogo no Cordel, a pata no Bestial, a lua no Celestial, a coroa no
// Humano e o ankh no Egípcio. Desenhos do projeto, na cor do texto de quem os usa. Decorativos: o nome da raça está no botão.
import type { DeckId } from '@coringa/protocol';
import type { ReactNode } from 'react';
import { Coringa } from './cards/Coringa.tsx';

const SHAPE: Record<Exclude<DeckId, 'cordel'>, ReactNode> = {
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
      {SHAPE[deck]}
    </svg>
  );
}
