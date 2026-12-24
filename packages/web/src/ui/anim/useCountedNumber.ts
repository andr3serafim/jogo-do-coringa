// A vida e os totais contam até o valor novo na hora deles (spec §4.1; spec 2026-12-23-cinco-melhorias §3): a vida, na batida que a muda; os
// totais, quando o golpe acaba. A `view` já traz o valor de depois; estes ganchos só decidem o que a tela mostra: o número parado até a hora,
// a contagem, e o valor novo em seguida (ou na hora, sem batida de dano, com movimento reduzido ou no pulo).
import type { PlayerId } from '@coringa/engine';
import { useEffect, useState } from 'react';
import { SCENE_MOMENTS } from '../../model/scene-moments.ts';
import { useAnim } from './context.ts';

/** A vida do perdedor da Exódia escorre de `drainAt` até a rachadura do retrato. */
const DRAIN_MS = SCENE_MOMENTS.EXODIA.crackAt - SCENE_MOMENTS.EXODIA.drainAt;

/**
 * O total de uma fileira como a tela mostra. `account` é o número que a conta do golpe usou nela (`accountOf`): enquanto o golpe toca vale
 * ele, e não o último da mesa parada, que pode ser de antes do J recém-jogado.
 */
export function useCountedNumber(value: number, account: number | null = null): number {
  const { phase, ms } = useAnim().totals;
  // O último número parado: é dele que a contagem parte.
  const [still, setStill] = useState(value);
  const [tween, setTween] = useState<number | null>(null);
  // Aonde a contagem em curso vai: cortada por um passo novo, o número assenta ali, sem voltar para onde ela partiu.
  const [goal, setGoal] = useState<number | null>(null);
  const next = phase === 'idle' ? value : phase === 'hold' ? (account ?? goal ?? still) : still;
  if (next !== still) setStill(next);
  const target = phase === 'count' ? value : null;
  if (target !== goal) setGoal(target);

  useEffect(() => {
    if (phase !== 'count' || still === value) return;
    const start = performance.now();
    let frame = 0;
    const step = () => {
      const t = Math.min(1, (performance.now() - start) / Math.max(1, ms));
      setTween(Math.round(still + (value - still) * t));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      setTween(null);
    };
  }, [phase, ms, still, value]);

  return phase === 'count' ? (tween ?? still) : next;
}

/**
 * A vida de `player` como a tela mostra (decisoes.md 2026-11-01 (1)): cada batida que mexe nela conta da vida em que a anterior
 * parou até a próxima (o golpe desce, a cura sobe junto com o "+N"), e as outras batidas a deixam parada. `target` é onde a
 * batida de agora a leva: abaixo de `shown`, um golpe (o rastro espera e escorre até lá); acima, uma cura (o trecho verde).
 *
 * A vida de antes é a última que a mesa mostrou parada. Se ela não fecha com as mudanças da linha do tempo (um `state` novo
 * chegou com a mesa ainda tocando), vale a de depois menos as mudanças. Os eventos trazem a mudança exata da vida do motor
 * (conferido em 2026-11-01 nas partidas de referência), e o golpe que mata a leva abaixo de 0, como a `view`.
 */
export function useCountedLife(player: PlayerId, value: number, drained = false): { shown: number; target: number } {
  const { life } = useAnim();
  const { playing, done, step, ms, total } = life(player);
  const [before, setBefore] = useState(value);
  const [tween, setTween] = useState<number | null>(null);
  if (!playing && before !== value) setBefore(value);
  const start = before + total === value ? before : value - total;
  const from = start + done;
  // A Exódia leva a vida do perdedor a zero (sub-projeto 6 §7.3), escorrendo até a rachadura do retrato.
  const to = drained ? 0 : from + step;
  const span = drained ? DRAIN_MS : ms;

  useEffect(() => {
    if (!playing || from === to) return;
    const begin = performance.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (performance.now() - begin) / Math.max(1, span));
      setTween(Math.round(from + (to - from) * t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setTween(null);
    };
  }, [playing, from, to, span]);

  if (!playing) return drained ? { shown: 0, target: 0 } : { shown: value, target: value };
  return { shown: tween ?? from, target: to };
}
