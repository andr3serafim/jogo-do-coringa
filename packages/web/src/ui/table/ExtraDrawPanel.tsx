// A janela da Compra extra (regras 24, autor em 2026-12-24), no lugar da barra de ação, logo depois da revelação do Equipar: quem formou trinca
// compra a carta agora, ou a perde. O botão destrava quando os fios de luz da trinca chegam ao monte (o fim das batidas, no `disabled`).
import type { PlayerAction } from '@coringa/protocol';
import type { RefObject } from 'react';
import { DISCARD_RESURRECTION_LABEL, EXTRA_DRAW_LABEL, EXTRA_WINDOW_TEXT, extraWindowWaitingText } from '../../model/resurrection-copy.ts';
import type { Notice } from '../../model/session.ts';
import { MAIN_ICON, NoticeLine, TileButton } from './controls.tsx';
import { ExtraDrawIcon, PassSkipIcon } from './icons.tsx';
import type { TableNames } from './labels.ts';

export interface ExtraDrawPanelProps {
  names: TableNames;
  /** É a sua janela (a lista legal tem a Compra extra). */
  deciding: boolean;
  /** Controles desligados: cena em curso, jogada em voo, reconexão ou prazo esgotado. */
  disabled: boolean;
  notice: Notice | null;
  onSend: (action: PlayerAction) => void;
  panelRef: RefObject<HTMLElement | null>;
}

export function ExtraDrawPanel({ names, deciding, disabled, notice, onSend, panelRef }: ExtraDrawPanelProps) {
  if (!deciding) {
    return (
      <section aria-label={EXTRA_DRAW_LABEL} className="flex flex-col gap-2 text-papel">
        <p className="text-sm leading-snug">{extraWindowWaitingText(names.opponent)}</p>
      </section>
    );
  }
  return (
    <section
      ref={panelRef}
      data-painel
      tabIndex={-1}
      aria-label={EXTRA_DRAW_LABEL}
      className="flex flex-col gap-2.5 text-papel pc:grid pc:grid-cols-[35fr_30fr] pc:items-center pc:gap-0"
    >
      <div className="pc:min-w-0 pc:px-3 pc:text-center">
        <p className="font-bold leading-snug">{EXTRA_DRAW_LABEL}</p>
        <p className="text-sm leading-snug">{EXTRA_WINDOW_TEXT}</p>
      </div>
      <div data-botoes-principais className="botoes-linha pc:col-start-2 pc:row-start-1 pc:justify-self-center">
        <TileButton tone="especial" wide label={EXTRA_DRAW_LABEL} icon={<ExtraDrawIcon className={MAIN_ICON} />} disabled={disabled} onClick={() => onSend({ type: 'EXTRA_DRAW' })} />
        <TileButton tone="papel" wide label={DISCARD_RESURRECTION_LABEL} icon={<PassSkipIcon className={MAIN_ICON} />} disabled={disabled} onClick={() => onSend({ type: 'PASS' })} />
      </div>
      <NoticeLine notice={notice} />
    </section>
  );
}
