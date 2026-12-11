// O selo da quadra (pedido do autor, 2026-12-11, Q3): figura de quatro cartas e "+V", um botão com a dica (mouse, foco) e o balão (toque),
// e o "novo" enquanto a quadra recém-formada não foi vista.
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { openTip } from '../../src/ui/table/mark-tip.ts';
import { QuadSeal } from '../../src/ui/table/QuadSeal.tsx';
import { useQuadNews } from '../../src/ui/table/quad-news.ts';

afterEach(() => {
  act(() => openTip(null));
});

const seal = () => screen.getByRole('button', { name: /^Quadra de 3 · \+3 no Ataque: / });
const tip = () => document.querySelector('[data-dica-marca]');

describe('<QuadSeal />', () => {
  it('mostra a figura e +3, e o nome acessível diz a regra', () => {
    render(<QuadSeal id="p1:ATK:quadra:3" value={3} count={4} row="ATK" fresh={false} onSeen={() => undefined} />);
    expect(seal()).toHaveAttribute('data-quadra', '3');
    expect(seal()).toHaveTextContent('+3');
    expect(seal().querySelector('svg[data-arte="quadra"]')).not.toBeNull();
    expect(seal().getAttribute('aria-label')).toContain('Cada quadra nova dá 1 Ressurreição.');
    expect(tip()).toBeNull();
  });

  it('passar o mouse abre a dica; tocar abre o balão', () => {
    render(<QuadSeal id="p1:ATK:quadra:3" value={3} count={4} row="ATK" fresh={false} onSeen={() => undefined} />);
    fireEvent.pointerEnter(seal(), { pointerType: 'mouse' });
    expect(tip()).toHaveAttribute('data-tipo', 'dica');
    expect(tip()).toHaveTextContent('Quadra de 3 · +3 no Ataque');
    fireEvent.pointerLeave(seal(), { pointerType: 'mouse' });
    expect(tip()).toBeNull();
    fireEvent.click(seal());
    expect(tip()).toHaveAttribute('data-tipo', 'balao');
  });

  it('com fresh, mostra o novo e avisa quando o jogador olha', () => {
    const seen: number[] = [];
    render(<QuadSeal id="p1:ATK:quadra:3" value={3} count={4} row="ATK" fresh onSeen={(value) => seen.push(value)} />);
    // O chip fica ao lado do botão, não dentro: o texto à vista do botão (+3) tem de caber no nome dele (axe, label-content-name-mismatch).
    expect(seal().parentElement!.querySelector('[data-marca-novo]')).not.toBeNull();
    expect(seal().getAttribute('aria-label')).toContain(seal().textContent!);
    expect(seal().getAttribute('aria-label')).toMatch(/, novo$/);
    fireEvent.pointerEnter(seal(), { pointerType: 'mouse' });
    expect(seen).toEqual([3]);
  });
});

describe('useQuadNews', () => {
  it('a quadra que já estava no primeiro desenho não é nova', () => {
    const { result } = renderHook(({ quads }) => useQuadNews(quads), { initialProps: { quads: [3] as readonly number[] } });
    expect(result.current.fresh.size).toBe(0);
  });

  it('a quadra que se forma depois é nova até ser vista, e some do conjunto quando a quadra desfaz', () => {
    const { result, rerender } = renderHook(({ quads }) => useQuadNews(quads), { initialProps: { quads: [] as readonly number[] } });
    rerender({ quads: [3] });
    expect([...result.current.fresh]).toEqual([3]);
    rerender({ quads: [3, 7] });
    expect([...result.current.fresh].sort()).toEqual([3, 7]);
    act(() => result.current.seen(3));
    expect([...result.current.fresh]).toEqual([7]);
    rerender({ quads: [3] });
    expect(result.current.fresh.size).toBe(0);
  });
});
