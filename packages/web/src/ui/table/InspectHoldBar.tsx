// A barra da inspeção (spec 2026-12-10, parte 4): enquanto se segura uma carta, por cima dela, o texto "Mantenha para inspecionar carta"
// e a barra que enche até a carta abrir. Texto à vista na mesa por exceção (pedido do autor). Só para o ponteiro: o leitor de tela já tem o
// nome da carta, então é `aria-hidden`. Mora no diálogo aberto da carta quando há um (o cemitério está na camada de cima, e um nó no
// `body` ficaria atrás dele); sem diálogo, no `body`. O enchimento é informação, não enfeite: igual com movimento reduzido.
import { createPortal } from 'react-dom';
import { INSPECT_HOLD_TEXT } from '../../model/copy.ts';
import { INSPECT_OPEN_MS, INSPECT_SHOW_MS, type HoldState } from './useCardInspect.ts';

export function InspectHoldBar({ hold }: { hold: HoldState }) {
  const { rect } = hold;
  return createPortal(
    <div
      aria-hidden="true"
      data-inspecao-barra=""
      className="pointer-events-none fixed z-50 flex flex-col items-center gap-1"
      style={{ left: rect.left + rect.width / 2, top: rect.top + rect.height / 2, translate: '-50% -50%' }}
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
