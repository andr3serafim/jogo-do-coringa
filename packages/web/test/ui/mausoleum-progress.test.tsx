// A contagem rumo ao Mausoléu no placar (pedido do autor, 2026-12-07): cada coleta numérica pela Ressurreição põe um Mausoléu em miniatura
// na ponta da barra de vida, nos dois lados, a partir da primeira; sem número à vista. Na ativação, as miniaturas brilham e somem (a conta é
// do motor; o tempo, do `mausoleumTally`).
import { COLLECTIONS_TO_ACTIVATE } from '@coringa/engine';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { MausoleumTally } from '../../src/model/mausoleum-motion.ts';
import { AnimContext, IDLE_ANIM } from '../../src/ui/anim/context.ts';
import { openTip } from '../../src/ui/table/mark-tip.ts';
import { MausoleumProgress, mausoleumProgressText } from '../../src/ui/table/MausoleumProgress.tsx';
import { scenarioAt } from '../fixtures.ts';

afterEach(() => {
  act(() => openTip(null));
});

const tableAt = (resurrectSameTurn = true) => scenarioAt({ round: 7, config: { resurrectSameTurn } }).view;
const minis = (button: HTMLElement) => button.querySelectorAll('[data-miniatura]');

describe('a contagem rumo ao Mausoléu', () => {
  it('não aparece antes da primeira coleta', () => {
    const view = tableAt();
    view.self = { ...view.self, numericResurrectionProgress: 0 };
    render(<MausoleumProgress view={view} player={view.self} self />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('uma miniatura do Mausoléu por coleta, sem número à vista; o nome acessível leva a conta e a meta', () => {
    const view = tableAt();
    view.self = { ...view.self, numericResurrectionProgress: 1 };
    render(<MausoleumProgress view={view} player={view.self} self />);
    const count = screen.getByRole('button', { name: /^Rumo ao Mausoléu, 1 de 3: / });
    expect(COLLECTIONS_TO_ACTIVATE).toBe(3);
    expect(minis(count)).toHaveLength(1);
    // A cripta da miniatura é a própria dela, de poucos traços grossos: a do botão não se lê neste tamanho (2026-12-31).
    expect(minis(count)[0]!.querySelector('svg[data-arte="mausoleu-mini"]')).not.toBeNull();
    expect(count).toHaveTextContent(/^$/);
    expect(count).not.toHaveAttribute('data-sumindo');
    expect(count).toHaveAccessibleName(`Rumo ao Mausoléu, 1 de 3: ${mausoleumProgressText(true, 1)}`);
    fireEvent.pointerEnter(count, { pointerType: 'mouse' });
    expect(document.querySelector('[data-dica-marca]')).toHaveTextContent('Mausoléu temporário');
  });

  it('do lado do oponente, duas miniaturas e a dica fala dele', () => {
    const view = tableAt();
    view.opponent = { ...view.opponent, numericResurrectionProgress: 2 };
    render(<MausoleumProgress view={view} player={view.opponent} self={false} />);
    expect(minis(screen.getByRole('button', { name: /^Rumo ao Mausoléu, 2 de 3: Ele já trouxe 2 de 3 / }))).toHaveLength(2);
  });

  it('na ativação, as três brilham e somem uma depois da outra, a partir do instante da batida', () => {
    const view = tableAt();
    view.self = { ...view.self, numericResurrectionProgress: 0 };
    const tally = (): MausoleumTally => ({ count: 3, vanishAtMs: 3220 });
    render(
      <AnimContext.Provider value={{ ...IDLE_ANIM, busy: true, mausoleumTally: tally }}>
        <MausoleumProgress view={view} player={view.self} self />
      </AnimContext.Provider>,
    );
    const count = screen.getByRole('button', { name: /^Rumo ao Mausoléu, 3 de 3: / });
    expect(count).toHaveAttribute('data-sumindo');
    const all = [...minis(count)] as HTMLElement[];
    expect(all).toHaveLength(3);
    expect(all.map((mini) => mini.style.getPropertyValue('--rumo-atraso'))).toEqual(['3.22s', '3.31s', '3.4s']);
    for (const mini of all) expect(mini.querySelector('[data-brilho]')).not.toBeNull();
  });

  it('sem o Mausoléu nas regras, não há contagem', () => {
    const view = tableAt(false);
    view.self = { ...view.self, numericResurrectionProgress: 2 };
    render(<MausoleumProgress view={view} player={view.self} self />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('o texto da contagem', () => {
  it('diz quanto já foi, a meta e o que ela dá, para quem nunca jogou', () => {
    expect(mausoleumProgressText(true, 2)).toBe(
      'Você já trouxe 2 de 3 cartas numéricas do cemitério com a Ressurreição. Na 3ª, você ganha um Mausoléu temporário e recolhe também uma especial.',
    );
  });
});
