// A contagem rumo ao Mausoléu no placar (pedido do autor, 2026-12-07): cada coleta numérica pela Ressurreição põe um Mausoléu em miniatura
// na ponta da barra de vida, e a terceira ativa o Mausoléu temporário (regra 11.5.1; a conta é do motor, `numericResurrectionProgress` e
// `COLLECTIONS_TO_ACTIVATE`). À vista dos dois, só a partir da primeira coleta; as miniaturas se repetem (uma por coleta, sem número à
// vista) e, na ativação, brilham e somem quando a pilha vira Mausoléu (`mausoleumTally`; a contagem zera e fica parada enquanto ele dura).
// O nome acessível leva o número (WCAG 2.5.3), e a dica (o `TipCard` das marcas) explica a meta para quem nunca jogou.
import { COLLECTIONS_TO_ACTIVATE, type PlayerView, type PublicPlayer } from '@coringa/engine';
import { useRef, type CSSProperties } from 'react';
import { useAnim } from '../anim/context.ts';
import { TipCard } from '../tip/TipCard.tsx';
import { MausoleumIcon } from './MausoleumIcon.tsx';
import { useMarkTip } from './useMarkTip.ts';

export const MAUSOLEUM_PROGRESS_NAME = 'Rumo ao Mausoléu';

/** O intervalo entre o sumiço de uma miniatura e o da seguinte. */
const VANISH_STAGGER_MS = 90;

/** A linha da dica, do lado de quem a vê. */
export function mausoleumProgressText(self: boolean, done: number, total = COLLECTIONS_TO_ACTIVATE): string {
  const who = self ? 'Você já trouxe' : 'Ele já trouxe';
  const gains = self ? 'você ganha' : 'ele ganha';
  return `${who} ${done} de ${total} cartas numéricas do cemitério com a Ressurreição. Na ${total}ª, ${gains} um Mausoléu temporário e recolhe também uma especial.`;
}

/** A contagem de `player`, ou nada antes da primeira coleta (e no modo de regras sem Mausoléu). */
export function MausoleumProgress({ view, player, self }: { view: PlayerView; player: PublicPlayer; self: boolean }) {
  const button = useRef<HTMLButtonElement>(null);
  const { open, kind, handlers } = useMarkTip(`${player.id}-rumo-mausoleu`, button);
  const anim = useAnim();
  const { count, vanishAtMs } = anim.mausoleumTally(player.id, player.numericResurrectionProgress ?? 0);
  if (view.config.resurrectSameTurn !== true || count < 1) return null;
  const total = COLLECTIONS_TO_ACTIVATE;
  const text = mausoleumProgressText(self, count, total);
  return (
    <button
      ref={button}
      type="button"
      data-rumo-mausoleu={count}
      data-sumindo={vanishAtMs === null ? undefined : ''}
      // O toque abre a dica e preserva a batida do palco, como nas marcas do campo.
      data-sem-pulo=""
      aria-label={`${MAUSOLEUM_PROGRESS_NAME}, ${count} de ${total}: ${text}`}
      aria-expanded={open}
      className="-my-1.5 inline-flex min-h-6 flex-none cursor-help items-center gap-1.5 rounded-full px-0.5 pc:gap-2.5"
      {...handlers}
    >
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          data-miniatura=""
          className="rumo-esfera relative grid size-[18px] flex-none place-items-center rounded-full pc:size-7"
          style={vanishAtMs === null ? undefined : ({ '--rumo-atraso': `${(vanishAtMs + i * VANISH_STAGGER_MS) / 1000}s` } as CSSProperties)}
        >
          {vanishAtMs === null ? null : <span data-brilho="" className="absolute -inset-1.5 rounded-full bg-[#fff3c4]" />}
          <MausoleumIcon tiny className="relative z-[1] size-3 pc:size-5" />
        </span>
      ))}
      {open ? <TipCard anchor={button} kind={kind} name={MAUSOLEUM_PROGRESS_NAME} text={text} /> : null}
    </button>
  );
}
