// O cadeado da carta que fica (regra 8, decisoes.md 2026-11-30 (3)): pequeno, no canto superior direito da carta, com a dica curta do motivo.
// É um botão com a dica das figuras da mesa (`useMarkTip`): abre no mouse, no foco e no toque, e o toque não pula a cena (`data-sem-pulo`).
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KEPT_TEXT } from '../../src/model/copy.ts';
import type { KeptLock as Lock } from '../../src/model/kept-locks.ts';
import { AnimContext, IDLE_ANIM } from '../../src/ui/anim/context.ts';
import { KeptLock } from '../../src/ui/table/KeptLock.tsx';
import { openTip } from '../../src/ui/table/mark-tip.ts';

afterEach(() => {
  act(() => openTip(null));
});

const tip = () => document.querySelector('[data-dica-marca]');
const EMPTY: Lock = { cardId: 'c1', player: 'p2', row: 'ATK', reason: 'EMPTY_DEFENSE', started: true };
const NO_ATTACK: Lock = { cardId: 'c2', player: 'p2', row: 'DEF', reason: 'NO_ATTACK', started: true };

describe('<KeptLock />', () => {
  it('o texto da dica é só o motivo, como o autor pediu', () => {
    expect(KEPT_TEXT).toEqual({ EMPTY_DEFENSE: 'Defesa vazia: a carta fica.', NO_ATTACK: 'Sem ataque: a carta fica.', FROZEN: 'Fileira congelada: a carta fica.' });
  });

  it('é um botão com o motivo no nome acessível, o cadeado e o data-sem-pulo', () => {
    render(<KeptLock lock={EMPTY} />);
    const button = screen.getByRole('button', { name: 'Defesa vazia: a carta fica.' });
    expect(button).toHaveAttribute('data-cadeado-fica', 'EMPTY_DEFENSE');
    expect(button).toHaveAttribute('data-sem-pulo');
    expect(button.querySelector('[data-arte="cadeado"]')).not.toBeNull();
    // No vértice do canto superior direito, pequeno (a figura de 16 px; 18 no PC), com a área de toque de 24 px.
    expect(button).toHaveClass('size-6', '-right-3', '-top-3');
  });

  it('a dica abre no mouse e fecha ao sair; abre no toque e no foco', () => {
    render(<KeptLock lock={NO_ATTACK} />);
    const button = screen.getByRole('button', { name: 'Sem ataque: a carta fica.' });
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    expect(tip()).toHaveTextContent('Sem ataque: a carta fica.');
    fireEvent.pointerLeave(button, { pointerType: 'mouse' });
    expect(tip()).toBeNull();
    fireEvent.click(button);
    expect(tip()).not.toBeNull();
    act(() => openTip(null));
    act(() => button.focus());
    expect(tip()).not.toBeNull();
  });

  it('chega com um sopro; com movimento reduzido, parado', () => {
    const calls: unknown[] = [];
    const original = Element.prototype.animate;
    Element.prototype.animate = function (...args: unknown[]) {
      calls.push(args);
      return { cancel() {} } as Animation;
    } as typeof Element.prototype.animate;
    try {
      const { unmount } = render(<KeptLock lock={EMPTY} />);
      expect(calls).toHaveLength(1);
      unmount();
      render(
        <AnimContext value={{ ...IDLE_ANIM, reduced: true }}>
          <KeptLock lock={EMPTY} />
        </AnimContext>,
      );
      expect(calls).toHaveLength(1);
    } finally {
      Element.prototype.animate = original;
    }
  });
});
