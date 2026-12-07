import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlayerField } from '../../src/ui/table/PlayerField.tsx';
import { scenarioAt } from '../fixtures.ts';

describe('ícone de Mausoléu em campo', () => {
  it('mostra a posse permanente e explica a coleta e a trava de quem é dono no medalhão', () => {
    const { view } = scenarioAt({ round: 7, config: { resurrectSameTurn: true } });
    view.mausoleum = { permanentOwner: view.me };
    view.self = { ...view.self, collectionBlockedThroughRound: 9 };
    render(<PlayerField side="self" view={view} player={view.self} name="Você" />);
    const mark = screen.getByRole('button', { name: /Mausoléu permanente/ });
    expect(mark).toHaveAttribute('data-marca', 'mausoleu');
    expect(mark).toHaveAccessibleName(/As suas coletas estão bloqueadas até o fim da rodada 9./);
    fireEvent.focus(mark);
    expect(document.querySelector('[data-dica-marca]')).toHaveTextContent(/numérica.*especial/);
  });

  it('o Mausoléu do oponente aparece no campo dele, à vista de quem não é dono', () => {
    const { view } = scenarioAt({ round: 7, config: { resurrectSameTurn: true } });
    view.mausoleum = { permanentOwner: view.opponent.id };
    render(<PlayerField side="opponent" view={view} player={view.opponent} name="Duda" />);
    expect(screen.getByRole('button', { name: /Mausoléu permanente/ })).not.toHaveAccessibleName(/bloqueada/);
  });

  it('mostra o temporário no campo do dono e encerra o ícone quando ele expira', () => {
    const { view } = scenarioAt({ round: 7, config: { resurrectSameTurn: true } });
    view.opponent = { ...view.opponent, temporaryMausoleumThroughRound: 7 };
    const { rerender } = render(<PlayerField side="opponent" view={view} player={view.opponent} name="Duda" />);
    expect(screen.getByRole('button', { name: /Mausoléu temporário/ })).toHaveAccessibleName(/Quando ele forma uma quadra, pode recolher do cemitério 1 carta numérica e 1 especial. Ele acaba no fim da rodada 7./);
    const expired = { ...view.opponent };
    delete expired.temporaryMausoleumThroughRound;
    rerender(<PlayerField side="opponent" view={{ ...view, opponent: expired }} player={expired} name="Duda" />);
    expect(screen.queryByRole('button', { name: /Mausoléu/ })).not.toBeInTheDocument();
  });

  it('sem Mausoléu, nenhum dos campos mostra a figura', () => {
    const { view } = scenarioAt({ round: 7, config: { resurrectSameTurn: true } });
    view.mausoleum = { permanentOwner: view.opponent.id };
    render(<PlayerField side="self" view={view} player={view.self} name="Você" />);
    expect(screen.queryByRole('button', { name: /Mausoléu/ })).not.toBeInTheDocument();
  });
});
