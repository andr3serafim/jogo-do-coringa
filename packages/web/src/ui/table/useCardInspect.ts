// Segurar para inspecionar uma carta (spec 2026-12-10, parte 4). Genérico como o `useCardDrag`: não sabe de mesa, só de `[data-card-id]`.
//
// - O `pointerdown` do ponteiro primário (botão 0) sobre uma carta que `canInspect` aceita começa a espera. Lido em captura na janela, sem
//   segurar nem impedir nada: o toque segue até o botão como sempre, e o arrasto (`useCardDrag`) lê o mesmo `pointerdown` em paralelo.
// - Aos `INSPECT_SHOW_MS` o gancho devolve o `HoldState` (a barra aparece); aos `INSPECT_OPEN_MS` chama `onOpen(id)`, pede ao arrasto que
//   cancele (`CANCEL_DRAG_EVENT`: a carta aberta não pode ter um arrasto começando por baixo) e, quando o dedo sobe, engole o clique que
//   o soltar manda depois.
//   O engolidor desarma no próximo `pointerdown` ou tecla, ou depois da folga: o toque no X ou no fundo da carta aberta chega.
// - Cancelam a espera, sem abrir: soltar, `pointercancel`, andar `DRAG_THRESHOLD_PX` (é arrasto), a janela perder o foco, `Esc`, `enabled`
//   virando falso, e a carta sair do DOM ou da `view` (`canInspect` falso na hora de abrir).
// - O menu do toque longo do sistema (`contextmenu`) é impedido nas cartas e não cancela: o Android o manda antes dos 600 ms.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CANCEL_DRAG_EVENT, DRAG_THRESHOLD_PX } from './useCardDrag.ts';

/** Quanto segurar até a barra aparecer: o toque rápido não pisca nada. */
export const INSPECT_SHOW_MS = 150;
/** Quanto segurar até a carta abrir. */
export const INSPECT_OPEN_MS = 600;

/** Quanto o clique do soltar que abriu a carta pode demorar (o toque no celular chega em outra tarefa); o mesmo do `useCardDrag`. */
const CLICK_GRACE_MS = 400;

const CARD = '[data-card-id]';

/** A espera à vista: onde a carta está e onde a barra mora (o diálogo aberto da carta, que está na camada de cima, ou o `body`). */
export interface HoldState {
  rect: DOMRect;
  host: HTMLElement;
}

export interface CardInspectOptions {
  enabled: boolean;
  canInspect: (cardId: string) => boolean;
  onOpen: (cardId: string) => void;
}

const cardOf = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>(CARD) : null;

export function useCardInspect(options: CardInspectOptions): HoldState | null {
  const [hold, setHold] = useState<HoldState | null>(null);
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  const { enabled } = options;

  useEffect(() => {
    if (!enabled) return;
    let wait: { pointerId: number; startX: number; startY: number; card: HTMLElement; id: string; timers: number[] } | null = null;
    let stopSwallow: (() => void) | null = null;

    const swallowClick = () => {
      stopSwallow?.();
      const onClick = (event: MouseEvent) => {
        // Sem ponteiro (teclado, leitor de tela): passa, como no arrasto.
        if (event.detail === 0) return;
        event.stopPropagation();
        event.preventDefault();
        stopSwallow?.();
      };
      const release = () => stopSwallow?.();
      const timer = window.setTimeout(release, CLICK_GRACE_MS);
      window.addEventListener('click', onClick, true);
      window.addEventListener('pointerdown', release, true);
      window.addEventListener('keydown', release, true);
      stopSwallow = () => {
        window.removeEventListener('click', onClick, true);
        window.removeEventListener('pointerdown', release, true);
        window.removeEventListener('keydown', release, true);
        window.clearTimeout(timer);
        stopSwallow = null;
      };
    };

    const stopWait = () => {
      if (wait === null) return;
      for (const timer of wait.timers) window.clearTimeout(timer);
      wait = null;
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onEnd, true);
      window.removeEventListener('pointercancel', onEnd, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', stopWait);
      setHold(null);
    };

    const onMove = (event: PointerEvent) => {
      if (wait === null || event.pointerId !== wait.pointerId) return;
      if (Math.hypot(event.clientX - wait.startX, event.clientY - wait.startY) >= DRAG_THRESHOLD_PX) stopWait();
    };
    const onEnd = (event: PointerEvent) => {
      if (wait !== null && event.pointerId === wait.pointerId) stopWait();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') stopWait();
    };

    /**
     * Depois de abrir, o dedo ainda está na carta: o engolidor arma quando ele sobe (a folga conta do `pointerup`, por mais que se tenha
     * segurado). O `pointercancel` não arma nada: o navegador não manda clique depois dele.
     */
    let stopAwaitUp: (() => void) | null = null;
    const awaitUp = (pointerId: number) => {
      stopAwaitUp?.();
      const onUp = (event: PointerEvent) => {
        if (event.pointerId !== pointerId) return;
        stopAwaitUp?.();
        if (event.type === 'pointerup') swallowClick();
      };
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', onUp, true);
      stopAwaitUp = () => {
        window.removeEventListener('pointerup', onUp, true);
        window.removeEventListener('pointercancel', onUp, true);
        stopAwaitUp = null;
      };
    };

    const open = () => {
      const current = wait;
      if (current === null) return;
      stopWait();
      if (!current.card.isConnected || !latest.current.canInspect(current.id)) return;
      window.dispatchEvent(new Event(CANCEL_DRAG_EVENT));
      awaitUp(current.pointerId);
      latest.current.onOpen(current.id);
    };

    const onDown = (event: PointerEvent) => {
      stopWait();
      if (event.button !== 0 || !event.isPrimary) return;
      const card = cardOf(event.target);
      const id = card?.dataset.cardId;
      if (card == null || id === undefined || !latest.current.canInspect(id)) return;
      const show = window.setTimeout(() => {
        if (wait?.card !== card) return;
        setHold({ rect: card.getBoundingClientRect(), host: card.closest<HTMLElement>('dialog[open]') ?? document.body });
      }, INSPECT_SHOW_MS);
      wait = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, card, id, timers: [show, window.setTimeout(open, INSPECT_OPEN_MS)] };
      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onEnd, true);
      window.addEventListener('pointercancel', onEnd, true);
      window.addEventListener('keydown', onKeyDown, true);
      window.addEventListener('blur', stopWait);
    };

    const onContextMenu = (event: MouseEvent) => {
      if (cardOf(event.target) !== null) event.preventDefault();
    };

    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('contextmenu', onContextMenu, true);
    return () => {
      stopWait();
      stopSwallow?.();
      stopAwaitUp?.();
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('contextmenu', onContextMenu, true);
    };
  }, [enabled]);

  return hold;
}
