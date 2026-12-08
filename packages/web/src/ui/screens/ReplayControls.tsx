// Os controles do replay, na barra de baixo da mesa (o lugar da barra de ação): o passo de agora, o seletor de rodada, os botões e
// o caminho de volta à lista. Só vista: quem decide o que cada botão faz é o `ReplayViewer`.
//
// Botão "desligado" é `aria-disabled`, e não o atributo `disabled`: o botão apertado pode ser o que acaba de se desligar (o
// "Próximo passo" no último passo), e um botão `disabled` perde o foco, que iria para o `body` e deixaria o teclado e o leitor
// de tela sem lugar. Com `aria-disabled` ele segue focado, o leitor diz "indisponível" e o clique não anda: abre o balão que diz
// por quê (spec 2026-12-02-botao-barrado-balao-design.md §4).
//
// O `data-sem-pulo` na seção tira estes controles do "toque pula as batidas" do `Stage`: o clique em "Pausar" ou em "Próximo
// passo", no meio de uma cena, é um clique, e não um pulo que o engoliria.
import { useId } from 'react';
import {
  REPLAY_CONTROLS_LABEL,
  REPLAY_NEXT_LABEL,
  REPLAY_PAUSE_LABEL,
  REPLAY_PLAY_LABEL,
  REPLAY_PREVIOUS_LABEL,
  REPLAY_ROUND_LABEL,
  REPLAY_START_LABEL,
  stepCounterText,
} from '../../model/past-games-copy.ts';
import { REPLAY_AT_END_TEXT, REPLAY_AT_START_TEXT } from '../../model/blocked-copy.ts';
import { BACK_TO_LIST_LABEL } from '../../model/copy.ts';
import type { ReplayTrack } from '../../model/replay-track.ts';
import { AppLink } from '../parts.tsx';
import { BlockedSeal, useBlockedTip } from '../tip/useBlockedTip.tsx';

export interface ReplayControlsProps {
  /** O passo de agora (0 é o começo) e quantos passos existem para ver. */
  frame: number;
  total: number;
  playing: boolean;
  rounds: ReplayTrack['rounds'];
  /** A rodada do passo de agora. */
  round: number;
  /** Os avisos da partida (outra versão das regras, resultado que não bate com o guardado, replay que parou), ao alto. */
  notices: readonly string[];
  onStart: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToggle: () => void;
  /** O primeiro passo da rodada escolhida. */
  onRound: (frame: number) => void;
}

// Os carimbos da mesa no Feltro (spec 2026-11-19-mesa-feltro-design.md §5): papel com a borda de tinta e a sombra de madeira, como os do
// Equipar e os das telas do menu; o Tocar, o de ouro, com o tipo de madeira.
const BUTTON = 'carimbo relative min-h-11 px-2 py-1.5 text-sm font-bold leading-tight';
const SECONDARY = BUTTON;
const PRIMARY = `${BUTTON} carimbo-ouro font-madeira font-normal uppercase tracking-[0.04em]`;

interface ControlProps {
  label: string;
  /** Por que o botão está apagado; null: aceso. */
  why: string | null;
  onClick: () => void;
  className: string;
}

function Control({ label, why, onClick, className }: ControlProps) {
  const { anchorRef, open, handlers, tip } = useBlockedTip<HTMLButtonElement>(why);
  const reasonId = useId();
  const off = why !== null;
  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        aria-disabled={off ? true : undefined}
        aria-describedby={off ? reasonId : undefined}
        aria-expanded={off ? open : undefined}
        data-barrado={off ? '' : undefined}
        {...(handlers ?? { onClick })}
        className={className}
      >
        {label}
        {off ? <BlockedSeal /> : null}
      </button>
      {/* Fora do botão, para o nome dele seguir o de sempre. */}
      {off ? (
        <span id={reasonId} hidden>
          {why}
        </span>
      ) : null}
      {tip}
    </>
  );
}

export function ReplayControls({
  frame,
  total,
  playing,
  rounds,
  round,
  notices,
  onStart,
  onPrevious,
  onNext,
  onToggle,
  onRound,
}: ReplayControlsProps) {
  const roundId = useId();
  const atStart = frame <= 0;
  const atEnd = frame >= total;
  const startWhy = atStart ? REPLAY_AT_START_TEXT : null;
  return (
    <section aria-label={REPLAY_CONTROLS_LABEL} data-sem-pulo className="flex flex-col gap-2.5">
      {notices.map((text) => (
        <p key={text} className="text-sm font-bold leading-snug text-ouro">
          {text}
        </p>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {/* Tocando, o contador não é anunciado a cada passo (o histórico já é uma região viva). */}
        <p
          role="status"
          aria-live={playing ? 'off' : 'polite'}
          data-numero
          className="font-texto text-base font-bold tabular-nums"
        >
          {stepCounterText(frame, total)}
        </p>
        <div className="flex items-center gap-2">
          <label htmlFor={roundId} className="text-[11px] font-bold uppercase tracking-[0.12em]">
            {REPLAY_ROUND_LABEL}
          </label>
          <select
            id={roundId}
            value={String(round)}
            onChange={(event) => {
              const chosen = rounds.find((entry) => String(entry.round) === event.target.value);
              if (chosen !== undefined) onRound(chosen.frame);
            }}
            className="min-h-11 border-2 border-papel bg-tinta px-2 font-texto text-base tabular-nums text-papel"
          >
            {rounds.map((entry) => (
              <option key={entry.round} value={String(entry.round)}>
                {entry.round}
              </option>
            ))}
          </select>
        </div>
      </div>
      {/* No celular, dois por linha (metade cada); no PC, os quatro numa linha (pedido do autor, 2026-12-08). */}
      <div className="grid grid-cols-2 gap-2 pc:grid-cols-4">
        <Control label={REPLAY_START_LABEL} why={startWhy} onClick={onStart} className={SECONDARY} />
        <Control label={REPLAY_PREVIOUS_LABEL} why={startWhy} onClick={onPrevious} className={SECONDARY} />
        <Control label={REPLAY_NEXT_LABEL} why={atEnd ? REPLAY_AT_END_TEXT : null} onClick={onNext} className={SECONDARY} />
        <Control
          label={playing ? REPLAY_PAUSE_LABEL : REPLAY_PLAY_LABEL}
          why={!playing && atEnd ? REPLAY_AT_END_TEXT : null}
          onClick={onToggle}
          className={PRIMARY}
        />
      </div>
      <AppLink to="/partidas" look="botao" className="w-full pc:w-auto pc:min-w-60 pc:self-center">
        {BACK_TO_LIST_LABEL}
      </AppLink>
    </section>
  );
}
