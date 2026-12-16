// A especial que o Slot da Sorte sorteou e pede escolha (o Ás com alvo e o Selvagem; spec do Slot, item 4), no lugar da barra de ação: o dono
// escolhe como usá-la no diálogo (`GraveyardDialog`, modo `luck`), que abre sozinho quando a cena do sorteio acaba; este painel reabre o diálogo
// se ele foi fechado. Quem espera vê só a frase de espera. O resto da especial (J, Q, K e o Ás sem alvo) o motor resolve sem perguntar.
import type { RefObject } from 'react';
import { LUCK_CHOOSE_LABEL, LUCK_PANEL_TEXT, LUCK_PANEL_TITLE, luckWaitingText } from '../../model/resurrection-copy.ts';
import type { Notice } from '../../model/session.ts';
import { MAIN_ICON, NoticeLine, TileButton } from './controls.tsx';
import type { TableNames } from './labels.ts';
import { ResurrectIcon } from './ResurrectIcon.tsx';

export interface LuckPanelProps {
  names: TableNames;
  /** É a sua especial (a lista legal tem `USE_LUCK_SPECIAL`). */
  deciding: boolean;
  /** Controles desligados: jogada em voo, reconexão, cena em curso ou prazo esgotado. */
  disabled: boolean;
  notice: Notice | null;
  /** Abre o diálogo da escolha. */
  onChoose: () => void;
  panelRef: RefObject<HTMLElement | null>;
}

const LABEL = 'Slot da Sorte';

export function LuckPanel({ names, deciding, disabled, notice, onChoose, panelRef }: LuckPanelProps) {
  if (!deciding) {
    return (
      <section aria-label={LABEL} className="flex flex-col gap-2 text-papel">
        <p className="text-sm leading-snug">{luckWaitingText(names.opponent)}</p>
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
        <p className="font-bold leading-snug">{LUCK_PANEL_TITLE}</p>
        <p className="text-sm leading-snug">{LUCK_PANEL_TEXT}</p>
      </div>
      <div data-botoes-principais className="botoes-linha pc:col-start-2 pc:row-start-1 pc:justify-self-center">
        <TileButton tone="especial" wide label={LUCK_CHOOSE_LABEL} icon={<ResurrectIcon className={MAIN_ICON} />} disabled={disabled} onClick={onChoose} />
      </div>
      <NoticeLine notice={notice} />
    </section>
  );
}
