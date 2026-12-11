// A carta grande da inspeção (spec 2026-12-10, parte 4): o diálogo com a carta redesenhada (sem id de carta de verdade), o papel do
// Selvagem, o giro 3D e o reflexo que seguem o ponteiro, e nada disso com movimento reduzido.
import type { Card } from '@coringa/engine';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Inspectable } from '../../src/model/inspect.ts';
import { AnimContext, IDLE_ANIM } from '../../src/ui/anim/context.ts';
import { InspectCard } from '../../src/ui/table/InspectCard.tsx';

const seven: Card = { id: 'c7', kind: 'NUM', value: 7, suit: 'copas' };
const target = (card: Card, extra: Partial<Inspectable> = {}): Inspectable => ({ card, owner: null, inHand: false, ...extra });

describe('InspectCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('amplia a carta quando ela ganha tamanho depois de abrir (o diálogo abre depois do primeiro efeito)', () => {
    let notify: () => void = () => undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          notify = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    // Na abertura a carta ainda não tem caixa (o `<dialog>` fechado); depois, a da mão: 81 × 112.
    let size = { width: 0, height: 0 };
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => size.width);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => size.height);
    render(<InspectCard target={target(seven)} onClose={() => undefined} />);
    const face = document.querySelector<HTMLElement>('[data-inspecao-giro]')!.firstElementChild as HTMLElement;
    expect(face.style.scale).toBe('1');
    size = { width: 81, height: 112 };
    act(() => notify());
    expect(Number(face.style.scale)).toBeGreaterThan(1);
  });

  it('fechada (sem alvo), não há diálogo aberto', () => {
    render(<InspectCard target={null} onClose={() => undefined} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('abre o diálogo com o nome da carta, e a carta grande não leva o id de uma carta de verdade', () => {
    render(<InspectCard target={target(seven)} onClose={() => undefined} />);
    const dialog = screen.getByRole('dialog', { name: '7 de copas' });
    expect(dialog.querySelector('[data-card-id]')).toBeNull();
    expect(document.querySelectorAll('[data-card-id]')).toHaveLength(0);
  });

  it('o Selvagem abre com o papel da zona', () => {
    render(<InspectCard target={target({ id: 'w', kind: 'WILD' }, { as: 'J' })} onClose={() => undefined} />);
    expect(screen.getByRole('dialog', { name: 'Coringa Selvagem como J' })).toBeInTheDocument();
  });

  it('o botão Fechar e o Esc fecham', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<InspectCard target={target(seven)} onClose={onClose} />);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar' }));
    expect(onClose).toHaveBeenCalledOnce();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('o ponteiro sobre a carta a gira em 3D, e o reflexo acompanha', () => {
    render(<InspectCard target={target(seven)} onClose={() => undefined} />);
    const turn = document.querySelector<HTMLElement>('[data-inspecao-giro]')!;
    expect(document.querySelector('[data-inspecao-reflexo]')).not.toBeNull();
    fireEvent.pointerMove(turn, { pointerId: 1, clientX: 5, clientY: 5 });
    expect(turn.style.transform).toContain('rotateX');
    expect(turn.style.transform).toContain('perspective');
  });

  it('o dedo que gira a carta não vira rolagem (sem pointercancel no meio do giro)', () => {
    render(<InspectCard target={target(seven)} onClose={() => undefined} />);
    expect(document.querySelector('[data-inspecao-giro]')).toHaveClass('touch-none');
  });

  it('o X e o fundo são da inspeção: o toque neles não é engolido pelo palco que pula as batidas (data-sem-pulo)', () => {
    render(<InspectCard target={target(seven)} onClose={() => undefined} />);
    expect(screen.getByRole('dialog').closest('[data-sem-pulo]')).not.toBeNull();
  });

  it('com movimento reduzido: sem giro e sem reflexo', () => {
    render(
      <AnimContext value={{ ...IDLE_ANIM, reduced: true }}>
        <InspectCard target={target(seven)} onClose={() => undefined} />
      </AnimContext>,
    );
    const turn = document.querySelector<HTMLElement>('[data-inspecao-giro]')!;
    fireEvent.pointerMove(turn, { pointerId: 1, clientX: 5, clientY: 5 });
    expect(turn.style.transform).toBe('');
    expect(document.querySelector('[data-inspecao-reflexo]')).toBeNull();
  });
});
