// A mini carta do menu (decisoes.md 2026-11-18 (3) e (4)): papel, o índice do naipe nos cantos e o símbolo da entrada no meio. A linha do
// Início (`MenuItem`) é o link inteiro; a carta dela respira e, sob o mouse, inclina em 3D com a conta da mão do jogo (`Hand.tsx`: até 13°,
// a sombra acompanhando), escrita direto no estilo do invólucro (sem redesenhar); no toque, sobe 8 px e inclina para o lado do dedo. Com
// movimento reduzido, nada disso.
import type { CSSProperties } from 'react';
import { navigate } from '../../app/router.ts';
import { suitPath } from '../cards/Suit.tsx';
import { Coin } from '../coins/Coin.tsx';
import { useMenuTilt } from './useMenuTilt.ts';

export type MiniCardKind = 'online' | 'practice' | 'journey' | 'options';

/** O naipe de cada entrada (♥ ♠ ♣ ♦) e se é vermelho. */
const SUIT = {
  online: ['copas', true],
  practice: ['espadas', false],
  journey: ['paus', false],
  options: ['ouros', true],
} as const;

/** Os símbolos: o globo, as espadas cruzadas, a trilha com a bandeira e a regulagem (traço de 24 × 24). */
export function EntryIcon({ kind, className }: { kind: MiniCardKind; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === 'online' ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c3.5 3.2 3.5 14.8 0 18M12 3c-3.5 3.2-3.5 14.8 0 18" />
        </>
      ) : kind === 'practice' ? (
        <path d="M4 4l10 10M12 16l4-4M14 14l4.5 4.5M20 4L10 14M8 12l4 4M10 14l-4.5 4.5" />
      ) : kind === 'journey' ? (
        <path d="M4 21h9a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h4M15 11V2.5l5.5 2.6L15 7.6" />
      ) : (
        <>
          <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="10" cy="17" r="2" />
        </>
      )}
    </svg>
  );
}

/** O selo vermelho do tutorial por fazer. */
export function TutorialSeal({ className = 'menu-selo' }: { className?: string }) {
  return (
    <svg data-selo-tutorial="" viewBox="0 0 40 40" aria-hidden="true" focusable="false" className={className}>
      <polygon
        points="39,20 31.1,24.6 33.4,33.4 24.6,31.1 20,39 15.4,31.1 6.6,33.4 8.9,24.6 1,20 8.9,15.4 6.6,6.6 15.4,8.9 20,1 24.6,8.9 33.4,6.6 31.1,15.4"
        fill="var(--color-vermelho)"
        stroke="var(--color-tinta)"
        strokeWidth="2"
      />
      <circle cx="20" cy="20" r="6" fill="var(--color-ouro)" stroke="var(--color-tinta)" strokeWidth="2" />
    </svg>
  );
}

export interface MiniCardProps {
  kind: MiniCardKind;
  /** O selo do tutorial por fazer. */
  seal?: boolean;
  /** O guizo no canto: há uma Carta do dia para virar. */
  dot?: boolean;
}

export function MiniCard({ kind, seal = false, dot = false }: MiniCardProps) {
  const [suit, red] = SUIT[kind];
  const pip = (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="menu-indice" fill={red ? 'var(--color-vermelho)' : 'currentColor'}>
      <path d={suitPath(suit)} />
    </svg>
  );
  return (
    <span className="menu-mini" aria-hidden="true">
      {pip}
      {pip}
      <EntryIcon kind={kind} className="menu-mini-icone" />
      {seal ? <TutorialSeal /> : null}
      {dot ? (
        <span data-ponto="" className="gz-ponto">
          <Coin size={22} />
        </span>
      ) : null}
    </span>
  );
}

export interface MenuItemProps extends MiniCardProps {
  to: string;
  name: string;
  line: string;
  /** A posição na lista: o tempo da respiração e da entrada. */
  index: number;
}

/** Uma linha do menu do Início: um link de verdade (abre em outra aba), que no clique simples navega pelo roteador. */
export function MenuItem({ to, kind, name, line, seal, dot, index }: MenuItemProps) {
  const { tilt, handlers } = useMenuTilt<HTMLAnchorElement>({ shadow: true });
  return (
    <a
      href={to}
      className="menu-item"
      style={{ '--i': index } as CSSProperties}
      onClick={(event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        navigate(to);
      }}
      {...handlers}
    >
      <span ref={tilt} data-inclina="" className="menu-inclina">
        <MiniCard kind={kind} seal={seal} dot={dot} />
      </span>
      <span>
        <span className="menu-item-nome">{name}</span>
        {/* O nome do link é o texto visível inteiro, entrada e linha (WCAG 2.5.3: o axe barra um nome que não o contenha); o espaço separa as palavras. */}{' '}
        <span className="menu-item-linha">
          {line}
        </span>
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="menu-seta" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 5l7 7-7 7" />
      </svg>
    </a>
  );
}
