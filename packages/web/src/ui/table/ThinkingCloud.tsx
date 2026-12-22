// A nuvem de pensamento no canto de cima, à direita, do retrato do oponente (pedido do autor, 2026-12-22, no lugar do balão com texto que
// ficava no campo dele, atrás da fita das batidas): surge do retrato num estalo, flutua devagar, e os três pontos saltam um depois do outro.
// Só desenho; o "Duda está pensando." é do leitor de tela. Com movimento reduzido, fica parada. Desenho original do projeto.
import type { Transition } from 'motion/react';
import * as m from 'motion/react-m';

/** O salto dos pontos: cada um sobe na sua vez e descansa até a seguinte. */
const HOP: Transition = { duration: 1.2, times: [0, 0.18, 0.36, 1], ease: 'easeInOut', repeat: Infinity };
const FLOAT: Transition = { duration: 2.6, ease: 'easeInOut', repeat: Infinity };

export function ThinkingCloud({ text, reduced }: { text: string; reduced: boolean }) {
  return (
    <span data-pensando className="nuvem-pensando">
      <m.svg
        viewBox="0 0 56 46"
        aria-hidden="true"
        focusable="false"
        className="block w-full overflow-visible"
        animate={reduced ? undefined : { y: [0, -2, 0] }}
        transition={FLOAT}
      >
        <g fill="var(--color-papel)" stroke="var(--color-tinta)" strokeWidth="2.4" strokeLinejoin="round">
          {/* O rabo: duas bolinhas que sobem da cabeça até a nuvem. */}
          <circle cx="8" cy="42" r="2.3" />
          <circle cx="14" cy="36.5" r="3.4" />
          <path d="M17 31 A8.6 8.6 0 0 1 13.5 14.6 A10.5 10.5 0 0 1 32 8 A8.8 8.8 0 0 1 46 14.4 A8.6 8.6 0 0 1 43 31 Z" />
        </g>
        {[21, 30, 39].map((cx, i) => (
          <m.circle
            key={cx}
            cx={cx}
            cy="21"
            r="3.2"
            fill="var(--color-tinta)"
            animate={reduced ? undefined : { y: [0, -5, 0, 0] }}
            transition={{ ...HOP, delay: i * 0.16 }}
          />
        ))}
      </m.svg>
      <span className="sr-only">{text}</span>
    </span>
  );
}
