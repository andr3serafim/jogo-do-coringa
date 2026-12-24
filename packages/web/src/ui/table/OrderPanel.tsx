// A escolha da ordem (spec §3.6), no lugar da barra de ação. Quem tem a iniciativa vê a linha do porquê e os dois botões, com "Atacar
// primeiro" pré-selecionado, e escolhe quando quiser: a ordem não sai mais sozinha (decisoes.md 2026-11-02 (9), ponto 7). A pergunta e o
// "Escolha quando quiser" saíram da vista (decisoes.md 2026-11-26 (7), ponto 6): a pergunta segue para o leitor de tela; online, o prazo
// é o relógio do placar. O outro jogador vê "Duda está escolhendo a ordem…".
import type { Action, PlayerView } from '@coringa/engine';
import { actionText } from '@coringa/sim/text';
import type { RefObject } from 'react';
import { DEFEND_TIP, orderQuestionText, orderWaitingText } from '../../model/copy.ts';
import type { Notice } from '../../model/session.ts';
import { useLitButton } from './context.ts';
import { MAIN_ICON, NoticeLine, TileButton } from './controls.tsx';
import { AttackIcon, DefenseIcon } from './icons.tsx';
import { orderReasonText, type TableNames } from './labels.ts';

export interface OrderPanelProps {
  view: PlayerView;
  names: TableNames;
  /** É a sua vez de escolher (a lista legal tem `CHOOSE_ORDER`). */
  choosing: boolean;
  /** Controles desligados: jogada em voo, reconexão ou prazo esgotado. */
  disabled: boolean;
  /** O aviso de uma jogada recusada (devagar, regra do motor). */
  notice: Notice | null;
  onChoose: (action: OrderAction) => void;
  panelRef: RefObject<HTMLElement | null>;
}

export type OrderAction = Extract<Action, { type: 'CHOOSE_ORDER' | 'DEFEND' }>;

const FIRST: OrderAction = { type: 'CHOOSE_ORDER', first: true };

export function OrderPanel({ view, names, choosing, disabled, notice, onChoose, panelRef }: OrderPanelProps) {
  const lit = useLitButton();
  // Com Defender (regras 16), o escudo é Defender no lugar de atacar em segundo.
  const other: OrderAction = view.config.defendChoice === true ? { type: 'DEFEND' } : { type: 'CHOOSE_ORDER', first: false };
  if (!choosing) {
    return (
      <section aria-label="Escolha da ordem" className="flex flex-col gap-2 text-papel">
        <p className="text-sm leading-snug">{orderWaitingText(names.opponent)}</p>
      </section>
    );
  }
  return (
    <section
      ref={panelRef}
      data-painel
      tabIndex={-1}
      aria-label="Escolha da ordem"
      className="flex flex-col gap-2.5 text-papel pc:grid pc:grid-cols-[35fr_30fr] pc:items-center pc:gap-0"
    >
      <div className="pc:min-w-0 pc:px-3 pc:text-center">
        <p className="sr-only">{orderQuestionText(view.config)}</p>
        <p data-numero className="font-texto text-xs leading-snug tabular-nums">
          {orderReasonText(view)}
        </p>
      </div>
      {/* No PC, o texto centrado na coluna do meio e os botões na dos botões (decisoes.md 2026-11-27 (2)); o aviso fica sob o texto. */}
      <div data-botoes-principais className="botoes-linha pc:col-start-2 pc:row-start-1 pc:justify-self-center">
        {/* Só a figura (decisoes.md 2026-11-28 (5)): a espada, atacar primeiro (a pré-selecionada, em ouro); o escudo, esperar o ataque. */}
        <TileButton
          tone="ouro"
          wide
          label={actionText(FIRST, view)}
          icon={<AttackIcon className={MAIN_ICON} />}
          data-preselecionada=""
          data-acesa={lit('CHOOSE_ORDER')}
          disabled={disabled}
          onClick={() => onChoose(FIRST)}
        />
        <TileButton
          tone="papel"
          wide
          label={actionText(other, view)}
          hint={other.type === 'DEFEND' ? DEFEND_TIP : undefined}
          icon={<DefenseIcon className={MAIN_ICON} />}
          disabled={disabled}
          onClick={() => onChoose(other)}
        />
      </div>
      <NoticeLine notice={notice} />
    </section>
  );
}
