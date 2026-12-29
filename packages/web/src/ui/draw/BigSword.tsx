// A espada da iniciativa de perto: a mesma silhueta da que mora no placar (`InitiativeSword`, 40 × 130, a ponta em cima), com o acabamento que o
// tamanho pede: os dois lados da lâmina, o sulco, o ouro com volume e o cordão do punho. Encolhida no pouso, ela vira a outra sem emenda.
import { useId } from 'react';

/** A caixa do desenho e o eixo do giro, no meio da guarda. */
export const SWORD_BOX = { w: 40, h: 130, pivot: 90 } as const;

const BLADE = 'M20 2 L28 20 L28 86 L12 86 L12 20 Z';
const GUARD = 'M2 88 Q2 84 6 84 L34 84 Q38 84 38 88 L38 92 Q38 96 34 96 L6 96 Q2 96 2 92 Z';

export function BigSword({ shine = false }: { shine?: boolean }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 40 130" className="block size-full overflow-visible" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-ouro`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9a6" />
          <stop offset="0.4" stopColor="#f5c238" />
          <stop offset="1" stopColor="#b9801f" />
        </linearGradient>
        <radialGradient id={`${id}-pomo`} cx="0.38" cy="0.32" r="0.8">
          <stop offset="0" stopColor="#ffefbd" />
          <stop offset="0.5" stopColor="#f5c238" />
          <stop offset="1" stopColor="#a8741c" />
        </radialGradient>
        <clipPath id={`${id}-lamina`}>
          <path d={BLADE} />
        </clipPath>
        <linearGradient id={`${id}-lampejo`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={BLADE} fill="#fdfcf6" />
      <path d="M20 2 L28 20 L28 86 L20 86 Z" fill="#c4c3ba" />
      <path d="M20 2 L20 20 L12 20 Z" fill="#dedcd1" />
      <path d="M20 2 L28 20 L20 20 Z" fill="#a9a89f" />
      <path d="M18.6 24 H21.4 V78 L20 82 L18.6 78 Z" fill="#8f8e86" />
      <path d="M18.6 24 H19.5 V79.4 L18.6 78 Z" fill="#5c5b55" />
      {shine ? (
        <g clipPath={`url(#${id}-lamina)`}>
          <g transform="skewY(-30)">
            <rect className="sorteio-lampejo" x="0" y="0" width="40" height="26" fill={`url(#${id}-lampejo)`} />
          </g>
        </g>
      ) : null}
      <path d={BLADE} fill="none" stroke="var(--color-tinta)" strokeWidth="2.2" strokeLinejoin="round" />
      <rect x="15" y="95" width="10" height="23" fill="#3a2114" stroke="var(--color-tinta)" strokeWidth="2" />
      <path d="M15 100.5 L25 98 M15 105.5 L25 103 M15 110.5 L25 108 M15 115.5 L25 113" stroke="#f5c238" strokeWidth="1.5" />
      <path d={GUARD} fill={`url(#${id}-ouro)`} stroke="var(--color-tinta)" strokeWidth="2.2" />
      <path d="M6 87 H34" stroke="#fff6d8" strokeWidth="1.1" strokeLinecap="round" opacity="0.85" />
      <circle cx="20" cy="90" r="3" fill="#8a5a14" stroke="var(--color-tinta)" strokeWidth="1" />
      <circle cx="19.4" cy="89.4" r="1.4" fill="#ffefbd" />
      <circle cx="20" cy="122" r="7" fill={`url(#${id}-pomo)`} stroke="var(--color-tinta)" strokeWidth="2.2" />
    </svg>
  );
}

/** A sombra dura dela no pano, fora do giro da luz: sempre para baixo e para a direita. */
export function SwordShade() {
  return (
    <svg viewBox="0 0 40 130" className="block size-full overflow-visible" aria-hidden="true" focusable="false">
      <path d={`${BLADE} ${GUARD} M14 94 H26 V118 H14 Z`} fill="var(--color-tinta)" />
      <circle cx="20" cy="122" r="8" fill="var(--color-tinta)" />
    </svg>
  );
}
