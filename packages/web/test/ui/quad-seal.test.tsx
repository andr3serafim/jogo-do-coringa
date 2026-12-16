// O selo da quadra (pedido do autor, 2026-12-11, Q3): figura de quatro cartas e "+V", um botão com a dica (mouse, foco) e o balão (toque),
// sem o selo "novo" (retirado em 2026-12-16).
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { openTip } from '../../src/ui/table/mark-tip.ts';
import { QuadSeal } from '../../src/ui/table/QuadSeal.tsx';

afterEach(() => {
  act(() => openTip(null));
});

const seal = () => screen.getByRole('button', { name: /^Quadra de 3 · \+3 no Ataque: / });
const tip = () => document.querySelector('[data-dica-marca]');

describe('<QuadSeal />', () => {
  it('mostra a figura e +3, e o nome acessível diz a regra', () => {
    render(<QuadSeal id="p1:ATK:quadra:3" value={3} count={4} row="ATK" />);
    expect(seal()).toHaveAttribute('data-quadra', '3');
    expect(seal()).toHaveTextContent('+3');
    expect(seal().querySelector('svg[data-arte="quadra"]')).not.toBeNull();
    expect(seal().getAttribute('aria-label')).toContain('Cada quadra nova dá 1 Ressurreição.');
    expect(tip()).toBeNull();
  });

  it('passar o mouse abre a dica; tocar abre o balão', () => {
    render(<QuadSeal id="p1:ATK:quadra:3" value={3} count={4} row="ATK" />);
    fireEvent.pointerEnter(seal(), { pointerType: 'mouse' });
    expect(tip()).toHaveAttribute('data-tipo', 'dica');
    expect(tip()).toHaveTextContent('Quadra de 3 · +3 no Ataque');
    fireEvent.pointerLeave(seal(), { pointerType: 'mouse' });
    expect(tip()).toBeNull();
    fireEvent.click(seal());
    expect(tip()).toHaveAttribute('data-tipo', 'balao');
  });
});
