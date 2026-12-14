// O cemitério que vira monte (spec do ritmo de leitura, 2026-12-14): quando o monte acaba, versos saem da lápide, um depois do outro, e
// fazem a curva da saída ao cemitério (`model/exit-curve.ts`) até o monte. Só desenho: `aria-hidden`, sem `data-card-id` (os voos e as
// cenas procuram as cartas de verdade por ele). Cada verso entra na camada dos efeitos na hora dele e sai no fim do assentar; a lápide
// segura o cemitério de antes até o último descolar (`graveHold`, no `Stage`). O pulo, o `state` seguinte e o movimento reduzido chegam
// aqui como `reshuffle === null`: as cópias saem na hora.
import { useLayoutEffect } from 'react';
import { exitCurveFrames } from '../../model/exit-curve.ts';
import { RESHUFFLE, type Reshuffle } from '../../model/table-motion.ts';
import { useFxLayer } from './FxLayer.tsx';

export function ReshuffleLayer({ reshuffle }: { reshuffle: Reshuffle | null }) {
  const fx = useFxLayer();
  useLayoutEffect(() => {
    const layer = fx.layer();
    const stage = layer?.parentElement ?? null;
    if (reshuffle === null || layer === null || stage === null) return;
    const graveEl = stage.querySelector('[data-cemiterio]');
    const deckEl = stage.querySelector('[data-monte] .monte-pilha') ?? stage.querySelector('[data-monte]');
    if (graveEl === null || deckEl === null) return;
    const box = layer.getBoundingClientRect();
    const grave = graveEl.getBoundingClientRect();
    const deck = deckEl.getBoundingClientRect();
    const dx = deck.left + deck.width / 2 - (grave.left + grave.width / 2);
    const dy = deck.top + deck.height / 2 - (grave.top + grave.height / 2);
    const backs: HTMLElement[] = [];
    const moves: (Animation | undefined)[] = [];
    const timers: number[] = [];
    const { staggerMs, liftAtMs, flightMs, settleMs } = RESHUFFLE;
    for (let i = 0; i < reshuffle.backs; i += 1) {
      const startMs = reshuffle.startMs + i * staggerMs;
      timers.push(
        window.setTimeout(() => {
          const back = document.createElement('span');
          back.setAttribute('data-reembaralhando', '');
          back.setAttribute('aria-hidden', 'true');
          back.className = 'reembaralhar-verso';
          // No centro da lápide; o tamanho é o do verso do monte (`styles.css`).
          back.style.left = `${(grave.left + grave.width / 2 - box.left).toFixed(1)}px`;
          back.style.top = `${(grave.top + grave.height / 2 - box.top).toFixed(1)}px`;
          layer.appendChild(back);
          backs.push(back);
          moves.push(back.animate?.(exitCurveFrames(dx, dy), { duration: flightMs, delay: liftAtMs, easing: 'linear', fill: 'forwards' }));
          // Assenta sumindo na pilha do monte.
          moves.push(back.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: settleMs, delay: liftAtMs + flightMs, fill: 'forwards' }));
        }, startMs),
        window.setTimeout(() => backs.shift()?.remove(), startMs + liftAtMs + flightMs + settleMs),
      );
    }
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      moves.forEach((move) => move?.cancel());
      backs.forEach((back) => back.remove());
    };
  }, [reshuffle, fx]);
  return null;
}
