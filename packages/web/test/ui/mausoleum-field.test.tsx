import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlayerField } from '../../src/ui/table/PlayerField.tsx';
import { scenarioAt } from '../fixtures.ts';

describe('ícone de Mausoléu em campo', () => {
  it('mostra a posse permanente e explica a coleta e a trava no medalhão', () => {
    const { view } = scenarioAt({ round: 7 });
    view.mausoleum = { permanentOwner: view.me, temporary: null };
    view.graveyardBlockedThroughRound = 9;
    render(<PlayerField side="self" view={view} player={view.self} name="Você" />);
    const mark = screen.getByRole('button', { name: /Mausoléu permanente/ });
    expect(mark).toHaveAttribute('data-marca', 'mausoleu');
    expect(mark).toHaveAccessibleName(/bloqueado até o fim da rodada 9/i);
    fireEvent.focus(mark);
    expect(document.querySelector('[data-dica-marca]')).toHaveTextContent(/numérica.*especial/);
  });

  it('mostra o temporário no campo do dono e encerra o ícone quando ele expira', () => {
    const { view } = scenarioAt({ round: 7 });
    view.mausoleum = { permanentOwner: null, temporary: { owner: view.opponent.id, expiresAfterAttackRound: 7 } };
    const { rerender } = render(<PlayerField side="opponent" view={view} player={view.opponent} name="Duda" />);
    expect(screen.getByRole('button', { name: /Mausoléu temporário/ })).toBeInTheDocument();
    view.mausoleum = { permanentOwner: null, temporary: null };
    rerender(<PlayerField side="opponent" view={view} player={view.opponent} name="Duda" />);
    expect(screen.queryByRole('button', { name: /Mausoléu/ })).not.toBeInTheDocument();
  });
});
