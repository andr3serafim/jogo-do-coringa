// A inspeção de carta (spec 2026-12-10, parte 4): segurar uma carta mostra a barra aos 150 ms e pede a carta grande aos 600 ms; o toque
// curto segue sendo toque, e o soltar que abriu nunca vira jogada.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INSPECT_HOLD_TEXT } from '../../src/model/copy.ts';
import { InspectHoldBar } from '../../src/ui/table/InspectHoldBar.tsx';
import { CANCEL_DRAG_EVENT, DRAG_THRESHOLD_PX } from '../../src/ui/table/useCardDrag.ts';
import { INSPECT_OPEN_MS, INSPECT_SHOW_MS, useCardInspect } from '../../src/ui/table/useCardInspect.ts';

interface HarnessProps {
  enabled?: boolean;
  canInspect?: (id: string) => boolean;
  onOpen?: (id: string) => void;
  onClick?: (id: string) => void;
}

function Harness({ enabled = true, canInspect = () => true, onOpen = () => undefined, onClick = () => undefined }: HarnessProps) {
  const hold = useCardInspect({ enabled, canInspect, onOpen });
  return (
    <div>
      <button type="button" data-card-id="c1" onClick={() => onClick('c1')}>
        Carta 1
      </button>
      <button type="button" data-card-id="c2" onClick={() => onClick('c2')}>
        Carta 2
      </button>
      <button type="button" onClick={() => onClick('fora')}>
        Fora
      </button>
      {hold ? <InspectHoldBar hold={hold} /> : null}
    </div>
  );
}

const POINTER = { pointerId: 1, button: 0, isPrimary: true };
const CLICK = { detail: 1 };
const el = (name: string) => screen.getByRole('button', { name });
const down = (name = 'Carta 1', x = 10, y = 10) => fireEvent.pointerDown(el(name), { ...POINTER, clientX: x, clientY: y });
const move = (x: number, y: number) => fireEvent.pointerMove(el('Carta 1'), { ...POINTER, clientX: x, clientY: y });
const up = (name = 'Carta 1') => fireEvent.pointerUp(el(name), { ...POINTER, clientX: 10, clientY: 10 });
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const bar = () => screen.queryByText(INSPECT_HOLD_TEXT);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useCardInspect: segurar para inspecionar', () => {
  it('o texto da barra é o pedido do autor', () => {
    expect(INSPECT_HOLD_TEXT).toBe('Mantenha para inspecionar carta');
    expect([INSPECT_SHOW_MS, INSPECT_OPEN_MS]).toEqual([150, 600]);
  });

  it('o toque curto segue sendo toque: o clique chega, nada abre, nenhuma barra', () => {
    const onOpen = vi.fn();
    const onClick = vi.fn();
    render(<Harness onOpen={onOpen} onClick={onClick} />);
    down();
    wait(100);
    up();
    fireEvent.click(el('Carta 1'), CLICK);
    wait(1000);
    expect(onClick).toHaveBeenCalledWith('c1');
    expect(onOpen).not.toHaveBeenCalled();
    expect(bar()).toBeNull();
  });

  it('a barra aparece aos 150 ms, não antes', () => {
    render(<Harness />);
    down();
    wait(149);
    expect(bar()).toBeNull();
    wait(1);
    expect(bar()).not.toBeNull();
  });

  it('aos 600 ms pede a carta, a barra some, e o clique do soltar não chega à carta', () => {
    const onOpen = vi.fn();
    const onClick = vi.fn();
    render(<Harness onOpen={onOpen} onClick={onClick} />);
    down();
    wait(600);
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('c1');
    expect(bar()).toBeNull();
    up();
    fireEvent.click(el('Carta 1'), CLICK);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('segurar bem mais que 600 ms: o clique do soltar, tarde, também não chega à carta (a folga conta do pointerup)', () => {
    const onClick = vi.fn();
    render(<Harness onClick={onClick} />);
    down();
    wait(600);
    wait(1000);
    up();
    fireEvent.click(el('Carta 1'), CLICK);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('depois de abrir, o próximo toque (no X, no fundo, noutro botão) chega: o engolidor desarma no pointerdown', () => {
    const onClick = vi.fn();
    render(<Harness onClick={onClick} />);
    down();
    wait(600);
    up();
    fireEvent.pointerDown(el('Fora'), { ...POINTER, clientX: 300, clientY: 300 });
    fireEvent.click(el('Fora'), CLICK);
    expect(onClick).toHaveBeenCalledExactlyOnceWith('fora');
  });

  it(`andar ${DRAG_THRESHOLD_PX} px antes dos 600 ms é arrasto: cancela; ${DRAG_THRESHOLD_PX - 1} px é tremida e não cancela`, () => {
    const onOpen = vi.fn();
    const first = render(<Harness onOpen={onOpen} />);
    down();
    wait(200);
    move(10 + DRAG_THRESHOLD_PX, 10);
    expect(bar()).toBeNull();
    wait(600);
    expect(onOpen).not.toHaveBeenCalled();
    up();
    first.unmount();
    render(<Harness onOpen={onOpen} />);
    down();
    move(10 + DRAG_THRESHOLD_PX - 1, 10);
    wait(600);
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it.each([
    ['pointercancel', () => fireEvent.pointerCancel(el('Carta 1'), POINTER)],
    ['Esc', () => fireEvent.keyDown(window, { key: 'Escape' })],
    ['a janela perder o foco', () => fireEvent.blur(window)],
    ['soltar antes', () => up()],
  ])('%s cancela a espera sem abrir', (_name, cancel) => {
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);
    down();
    wait(300);
    cancel();
    expect(bar()).toBeNull();
    wait(600);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('carta que não se inspeciona (fora da view) não começa nada', () => {
    const onOpen = vi.fn();
    render(<Harness canInspect={(id) => id !== 'c1'} onOpen={onOpen} />);
    down();
    wait(600);
    expect(bar()).toBeNull();
    expect(onOpen).not.toHaveBeenCalled();
    down('Carta 2');
    wait(600);
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('c2');
  });

  it('a carta que sai da view no meio da espera cancela', () => {
    const onOpen = vi.fn();
    let inView = true;
    render(<Harness canInspect={() => inView} onOpen={onOpen} />);
    down();
    wait(300);
    inView = false;
    wait(600);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('com o gesto desligado, nada começa', () => {
    const onOpen = vi.fn();
    render(<Harness enabled={false} onOpen={onOpen} />);
    down();
    wait(600);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('ao abrir, pede uma vez ao arrasto que cancele o gesto pendente', () => {
    const cancelDrag = vi.fn();
    window.addEventListener(CANCEL_DRAG_EVENT, cancelDrag);
    render(<Harness />);
    down();
    wait(599);
    expect(cancelDrag).not.toHaveBeenCalled();
    wait(1);
    expect(cancelDrag).toHaveBeenCalledOnce();
    window.removeEventListener(CANCEL_DRAG_EVENT, cancelDrag);
  });

  it('o menu do toque longo do sistema não abre numa carta, e não cancela a espera (o Android o manda antes dos 600 ms)', () => {
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);
    down();
    wait(450);
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    el('Carta 1').dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
    wait(150);
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('fora das cartas, o menu do sistema segue normal', () => {
    render(<Harness />);
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    el('Fora').dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(false);
  });

  it('o segundo dedo e o botão direito não começam nada', () => {
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);
    fireEvent.pointerDown(el('Carta 1'), { pointerId: 2, button: 0, isPrimary: false, clientX: 10, clientY: 10 });
    fireEvent.pointerDown(el('Carta 2'), { pointerId: 1, button: 2, isPrimary: true, clientX: 10, clientY: 10 });
    wait(600);
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe('InspectHoldBar', () => {
  it('fica no diálogo aberto da carta (o cemitério está na camada de cima); sem diálogo, no body', () => {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    document.body.append(dialog);
    const rect = new DOMRect(20, 30, 100, 140);
    const { rerender } = render(<InspectHoldBar hold={{ rect, host: dialog }} />);
    expect(dialog.querySelector('[data-inspecao-barra]')).not.toBeNull();
    rerender(<InspectHoldBar hold={{ rect, host: document.body }} />);
    expect(dialog.querySelector('[data-inspecao-barra]')).toBeNull();
    expect(document.body.querySelector(':scope > [data-inspecao-barra]')).not.toBeNull();
    dialog.remove();
  });

  it('não sai da tela: numa carta pequena na borda, o texto encosta a 8 px da borda; no meio, fica centrado na carta', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(180);
    const bar = () => document.querySelector<HTMLElement>('[data-inspecao-barra]')!;
    const at = (left: number) => ({ rect: new DOMRect(left, 30, 30, 42), host: document.body });
    const { rerender } = render(<InspectHoldBar hold={at(window.innerWidth - 40)} />);
    expect(bar().style.left).toBe(`${window.innerWidth - 8 - 90}px`);
    rerender(<InspectHoldBar hold={at(10)} />);
    expect(bar().style.left).toBe(`${8 + 90}px`);
    rerender(<InspectHoldBar hold={at(400)} />);
    expect(bar().style.left).toBe('415px');
    vi.restoreAllMocks();
  });
});
