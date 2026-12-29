// O recado de um pedido que escreve: a espera, o acerto, a recusa, ou a falta de resposta com o botão de tentar de novo. É para ele que o foco vai
// quando o pedido começa: o botão que o fez fica travado, ou some com a janela.
import { useEffect, useRef, type ReactNode } from 'react';
import { DOING, doneText, refusedText, silentText } from '../../model/admin-copy.ts';
import type { Player } from '../../model/admin.ts';
import { TRY_AGAIN_LABEL } from '../../model/progress-copy.ts';
import { StampButton } from '../menu/parts.tsx';
import type { DeedState } from './useAdmin.ts';

function textOf(state: DeedState, player: Player): string {
  const { kind } = state.deed;
  switch (state.state) {
    case 'sending':
      return DOING[kind];
    case 'done':
      return doneText(kind, player);
    case 'silent':
      return silentText(kind);
    case 'refused':
      return refusedText(kind, state.code);
  }
}

export interface DeedLineProps {
  state: DeedState;
  player: Player;
  onAgain: () => void;
  /** Os botões esperam. */
  disabled?: boolean;
  /** Ao lado do "Tentar de novo". */
  children?: ReactNode;
}

export function DeedLine({ state, player, onAgain, disabled = false, children = null }: DeedLineProps) {
  const line = useRef<HTMLParagraphElement>(null);
  const phase = state.state;
  useEffect(() => {
    // Quem já foi para outro lugar enquanto esperava (o Início, o Histórico) fica lá.
    if (phase === 'sending' || disabled || document.activeElement === null || document.activeElement === document.body) line.current?.focus();
  }, [phase, disabled]);
  return (
    <div className="pn-recado" data-tom={phase === 'done' ? 'certo' : phase === 'sending' ? undefined : 'erro'}>
      <p ref={line} tabIndex={-1} role="status">
        {textOf(state, player)}
      </p>
      {phase === 'silent' ? (
        <div className="pn-botoes">
          <StampButton size="small" tone="gold" disabled={disabled} onClick={onAgain}>
            {TRY_AGAIN_LABEL}
          </StampButton>
          {children}
        </div>
      ) : null}
    </div>
  );
}
