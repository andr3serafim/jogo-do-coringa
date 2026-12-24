// A janela da Ressurreição (ponto 16 do playtest), no lugar da barra de ação, logo depois da revelação do Equipar: quem formou quadra
// pode ressuscitar agora, antes do ataque, ou guardar a Ressurreição para depois. "Ressuscitar" abre o cemitério (o mesmo diálogo da
// fase principal, com a troca da última carta e a fileira protegida); "Guardar" passa. Quem espera vê "Duda formou quadra e decide…".
import type { RefObject } from 'react';
import { RESURRECT_LABEL } from '../../model/copy.ts';
import {
  DISCARD_RESURRECTION_LABEL,
  FUSION_COLLECTION_LABEL,
  FUSION_WINDOW_TEXT,
  KEEP_RESURRECTION_LABEL,
  RESURRECTION_WINDOW_TEXT,
  RESURRECTION_WINDOW_TITLE,
  SAME_TURN_WINDOW_TEXT,
  fusionWaitingText,
  resurrectionWaitingText,
} from '../../model/resurrection-copy.ts';
import type { Notice } from '../../model/session.ts';
import { useLitButton } from './context.ts';
import { MAIN_ICON, NoticeLine, TileButton } from './controls.tsx';
import { PassSkipIcon } from './icons.tsx';
import type { TableNames } from './labels.ts';
import { ResurrectIcon } from './ResurrectIcon.tsx';

export interface ResurrectionPanelProps {
  names: TableNames;
  /** É a sua janela (a lista legal tem a Ressurreição e o passe). */
  deciding: boolean;
  /** Controles desligados: jogada em voo, reconexão ou prazo esgotado. */
  disabled: boolean;
  sameTurn?: boolean;
  fusion?: boolean;
  /** O aviso de uma jogada recusada (devagar, regra do motor). */
  notice: Notice | null;
  /** Abre o cemitério para escolher a carta e a fileira. */
  onResurrect: () => void;
  /** Passa a janela: a Ressurreição fica guardada. */
  onKeep: () => void;
  panelRef: RefObject<HTMLElement | null>;
}

const LABEL = 'Janela da Ressurreição';

export function ResurrectionPanel({ names, deciding, disabled, sameTurn, fusion, notice, onResurrect, onKeep, panelRef }: ResurrectionPanelProps) {
  const lit = useLitButton();
  if (!deciding) {
    return (
      <section aria-label={LABEL} className="flex flex-col gap-2 text-papel">
        <p className="text-sm leading-snug">{fusion ? fusionWaitingText(names.opponent) : resurrectionWaitingText(names.opponent)}</p>
      </section>
    );
  }
  return (
    <section
      ref={panelRef}
      data-painel
      tabIndex={-1}
      aria-label={LABEL}
      className="flex flex-col gap-2.5 text-papel pc:grid pc:grid-cols-[35fr_30fr] pc:items-center pc:gap-0"
    >
      <div className="pc:min-w-0 pc:px-3 pc:text-center">
        <p className="font-bold leading-snug">{fusion ? 'Ressurreição S+' : RESURRECTION_WINDOW_TITLE}</p>
        <p className="text-sm leading-snug">{fusion ? FUSION_WINDOW_TEXT : sameTurn ? SAME_TURN_WINDOW_TEXT : RESURRECTION_WINDOW_TEXT}</p>
      </div>
      {/* No PC, o texto centrado na coluna do meio e os botões na dos botões (decisoes.md 2026-11-27 (2)); o aviso fica sob o texto. */}
      <div data-botoes-principais className="botoes-linha pc:col-start-2 pc:row-start-1 pc:justify-self-center">
        {/* Só a figura (decisoes.md 2026-11-28 (5)): a lápide em tinta das jogadas especiais; o Guardar, o pular de papel. */}
        <TileButton tone="especial" wide label={fusion ? FUSION_COLLECTION_LABEL : RESURRECT_LABEL} icon={<ResurrectIcon className={MAIN_ICON} />} disabled={disabled} data-acesa={lit('RESURRECT')} onClick={onResurrect} />
        <TileButton tone="papel" wide label={fusion || sameTurn ? DISCARD_RESURRECTION_LABEL : KEEP_RESURRECTION_LABEL} icon={<PassSkipIcon className={MAIN_ICON} />} disabled={disabled} onClick={onKeep} />
      </div>
      <NoticeLine notice={notice} />
    </section>
  );
}
