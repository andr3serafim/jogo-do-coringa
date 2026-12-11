// A barra da inspeção (spec 2026-12-10, parte 4): enquanto se segura uma carta, por cima dela, o texto "Mantenha para inspecionar carta"
// e a barra que enche até a carta abrir. Texto à vista na mesa por exceção (pedido do autor). Só para o ponteiro: o leitor de tela já tem o
// nome da carta, então é `aria-hidden`. Mora no diálogo aberto da carta quando há um (o cemitério está na camada de cima, e um nó no
// `body` ficaria atrás dele); sem diálogo, no `body`. O enchimento é informação, não enfeite: igual com movimento reduzido.
// Centrada na carta, mas nunca fora da tela: numa carta pequena na borda do celular (Bônus, Guarda, a ponta da fileira), o texto é mais
// largo que a carta e encosta a `EDGE_PX` da borda. A largura é medida antes de pintar (`useLayoutEffect`), e o `left` é escrito ali.
import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { INSPECT_HOLD_TEXT } from '../../model/copy.ts';
import { INSPECT_OPEN_MS, INSPECT_SHOW_MS, type HoldState } from './useCardInspect.ts';

const EDGE_PX = 8;

export function InspectHoldBar({ hold }: { hold: HoldState }) {
  const { rect } = hold;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const half = node.offsetWidth / 2;
    const center = rect.left + rect.width / 2;
    const left = Math.max(EDGE_PX + half, Math.min(center, window.innerWidth - EDGE_PX - half));
    node.style.left = `${left}px`;
  }, [rect]);
  return createPortal(
    <div
      ref={ref}
      aria-hidden="true"
      data-inspecao-barra=""
      className="pointer-events-none fixed z-50 flex flex-col items-center gap-1"
      style={{ top: rect.top + rect.height / 2, translate: '-50% -50%' }}
    >
      <span className="whitespace-nowrap rounded-sm bg-tinta/90 px-1.5 py-0.5 font-texto text-[11px] font-bold leading-tight text-papel pc:text-xs">
        {INSPECT_HOLD_TEXT}
      </span>
      <span className="block h-2.5 w-24 overflow-hidden border-2 border-tinta bg-papel">
        <span
          data-inspecao-enche=""
          className="block h-full origin-left bg-ouro"
          style={{ animation: `inspecao-enche ${INSPECT_OPEN_MS - INSPECT_SHOW_MS}ms linear forwards` }}
        />
      </span>
    </div>,
    hold.host,
  );
}
