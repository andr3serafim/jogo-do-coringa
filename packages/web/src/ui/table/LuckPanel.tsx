// A especial que o Slot da Sorte sorteou e pede escolha (o Ás com alvo e o Selvagem; spec do Slot, item 4), no lugar da barra de ação: o dono
// escolhe como usá-la no diálogo (`GraveyardDialog`, modo `luck`), que abre sozinho quando a cena do sorteio acaba; este painel reabre o diálogo
// se ele foi fechado. A Compra extra (regras 20) usa o mesmo painel, também para a fileira da numérica (`extra`). Quem espera vê só a frase de espera. O resto da especial (J, Q, K e o Ás sem alvo) o motor resolve sem perguntar.
import type { Card } from '@coringa/engine';
import type { RefObject } from 'react';
import { EXTRA_CHOOSE_LABEL, EXTRA_DRAW_LABEL, extraPanelText, extraWaitingText, LUCK_CHOOSE_LABEL, LUCK_PANEL_TEXT, LUCK_PANEL_TITLE, luckWaitingText } from '../../model/resurrection-copy.ts';
import type { Notice } from '../../model/session.ts';
import { MAIN_ICON, NoticeLine, TileButton } from './controls.tsx';
import { ExtraDrawIcon } from './icons.tsx';
import type { TableNames } from './labels.ts';
import { ResurrectIcon } from './ResurrectIcon.tsx';

export interface LuckPanelProps {
  names: TableNames;
  /** A carta da Compra extra; `null` no Slot da Sorte. */
  extra: Card | null;
  /** A numérica da Compra extra também pode ser descartada (regras 29). */
  discardable: boolean;
  /** É a sua carta (a lista legal tem `USE_LUCK_SPECIAL`, `PLACE_EXTRA` ou `DISCARD_EXTRA`). */
  deciding: boolean;
  /** Controles desligados: jogada em voo, reconexão, cena em curso ou prazo esgotado. */
  disabled: boolean;
  notice: Notice | null;
  /** Abre o diálogo da escolha. */
  onChoose: () => void;
  panelRef: RefObject<HTMLElement | null>;
}

export function LuckPanel({ names, extra, discardable, deciding, disabled, notice, onChoose, panelRef }: LuckPanelProps) {
  const label = extra ? EXTRA_DRAW_LABEL : LUCK_PANEL_TITLE;
  if (!deciding) {
    return (
      <section aria-label={label} className="flex flex-col gap-2 text-papel">
        {/* A numérica da Compra extra: a frase é só do leitor de tela (pedido do autor, 2027-01-02). */}
        <p className={extra?.kind === 'NUM' ? 'sr-only' : 'text-sm leading-snug'}>{extra ? extraWaitingText(names.opponent, extra) : luckWaitingText(names.opponent)}</p>
      </section>
    );
  }
  return (
    <section
      ref={panelRef}
      data-painel
      tabIndex={-1}
      aria-label={label}
      className="flex flex-col gap-2.5 text-papel pc:grid pc:grid-cols-[35fr_30fr] pc:items-center pc:gap-0"
    >
      <div className="pc:min-w-0 pc:px-3 pc:text-center">
        <p className="font-bold leading-snug">{label}</p>
        {/* A numérica da Compra extra: a frase é só do leitor de tela (pedido do autor, 2027-01-02). */}
        <p className={extra?.kind === 'NUM' ? 'sr-only' : 'text-sm leading-snug'}>{extra ? extraPanelText(extra, discardable) : LUCK_PANEL_TEXT}</p>
      </div>
      <div data-botoes-principais className="botoes-linha pc:col-start-2 pc:row-start-1 pc:justify-self-center">
        <TileButton tone="especial" wide label={extra ? EXTRA_CHOOSE_LABEL : LUCK_CHOOSE_LABEL} icon={extra ? <ExtraDrawIcon className={MAIN_ICON} /> : <ResurrectIcon className={MAIN_ICON} />} disabled={disabled} onClick={onChoose} />
      </div>
      <NoticeLine notice={notice} />
    </section>
  );
}
