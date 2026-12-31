// O comportamento da dica e do balão das figuras da mesa (as marcas do Coringa, decisoes.md 2026-11-23 (8); o disco da jogada recusada no
// Equipar, 2026-11-25 (6); os botões barrados): a dica abre ao passar o mouse e ao focar pelo teclado; o balão, ao clicar, tocar ou
// apertar Enter. Um por vez (`mark-tip.ts`); fecha ao tocar fora, no Esc (que ele marca, para não pular a cena nem abrir o menu), ao rolar
// o que contém a figura e ao redimensionar (`useDismiss`).
import { useEffect, useRef, useState, type FocusEvent, type PointerEvent, type RefObject } from 'react';
import type { TipKind } from '../tip/TipCard.tsx';
import { currentTip, openTip, useOpenTip } from './mark-tip.ts';

export interface MarkTipHandlers {
  onPointerEnter: (event: PointerEvent<HTMLElement>) => void;
  onPointerLeave: (event: PointerEvent<HTMLElement>) => void;
  onPointerDown: () => void;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onBlur: (event: FocusEvent<HTMLElement>) => void;
  onClick: () => void;
}

/**
 * Fecha o cartão aberto preso a `anchor`: toque fora, Esc (marcado), rolagem do que o contém e redimensionar. Com `passEscape`, o Esc fecha o
 * cartão e segue para a mesa.
 */
export function useDismiss(open: boolean, anchor: RefObject<HTMLElement | null>, close: () => void, passEscape = false): void {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });

  useEffect(() => {
    if (!open) return;
    const dismiss = () => latest.current();
    const outside = (event: globalThis.PointerEvent) => {
      if (!anchor.current?.contains(event.target as Node)) dismiss();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (!passEscape) event.preventDefault();
      dismiss();
    };
    // Só o rolar que mexe a figura (a página, ou o campo que a contém) solta o cartão dela; o histórico, que desce sozinho a cada batida,
    // não o fecha.
    const scrolled = (event: Event) => {
      const target = event.target;
      if (target === document || (target instanceof Node && anchor.current !== null && target.contains(anchor.current))) dismiss();
    };
    // Na captura: o Esc chega aqui antes dos ouvintes da mesa (o pulo das batidas, o menu), que ignoram o evento já marcado.
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    document.addEventListener('scroll', scrolled, true);
    window.addEventListener('resize', dismiss);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape, true);
      document.removeEventListener('scroll', scrolled, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [open, anchor, passEscape]);
}

/**
 * O cartão da figura `id`, preso ao botão `button`: se está aberto, se é dica ou balão, e os tratadores que o botão leva. Com `looseTip`, a dica
 * (que abre sozinha, no mouse e no foco) não gasta o Esc: ele a fecha e faz o que faria sem ela. O balão, que a pessoa abriu, gasta.
 */
export function useMarkTip(id: string, button: RefObject<HTMLElement | null>, looseTip = false): { open: boolean; kind: TipKind; handlers: MarkTipHandlers } {
  const open = useOpenTip() === id;
  /** Como abriu: a dica do mouse fecha ao sair, a do foco ao perdê-lo; o toque abre o balão, que fica. */
  const [how, setHow] = useState<'hover' | 'focus' | 'tap'>('tap');
  /** O foco que veio de um toque ou clique (o clique decide sozinho, e o foco não abre de novo). */
  const pressed = useRef(false);

  // A figura que sai com o cartão aberto o fecha.
  useEffect(
    () => () => {
      if (currentTip() === id) openTip(null);
    },
    [id],
  );

  useDismiss(open, button, () => openTip(null), looseTip && how !== 'tap');

  const handlers: MarkTipHandlers = {
    onPointerEnter: (event) => {
      // O mouse que volta ao que já está aberto não rebaixa o balão a dica.
      if (event.pointerType !== 'mouse' || currentTip() === id) return;
      setHow('hover');
      openTip(id);
    },
    onPointerLeave: (event) => {
      if (event.pointerType === 'mouse' && how === 'hover' && currentTip() === id) openTip(null);
    },
    onPointerDown: () => {
      pressed.current = true;
    },
    onFocus: () => {
      if (!pressed.current && currentTip() !== id) {
        setHow('focus');
        openTip(id);
      }
      pressed.current = false;
    },
    onBlur: () => {
      if (how === 'focus' && currentTip() === id) openTip(null);
    },
    onClick: () => {
      // A dica (do mouse ou do foco) vira balão; o balão aberto fecha; fechado, abre o balão.
      if (open && how === 'tap') {
        openTip(null);
        return;
      }
      setHow('tap');
      openTip(id);
    },
  };
  return { open, kind: how === 'tap' ? 'balao' : 'dica', handlers };
}
