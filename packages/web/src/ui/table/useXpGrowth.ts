// O relógio da barra de XP do fim da partida (`model/xp-growth.ts`): um passo por quadro, até ela encher. Começa quando o XP aparece no painel, e uma
// vez só: quem o recolhe e reabre já vê o fim, sem a comemoração outra vez na frente dos botões. Com movimento reduzido não há passo nenhum.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameXp } from '../../model/game-xp.ts';
import { growthAt, growthOf, skipTo, type XpGrowthStep } from '../../model/xp-growth.ts';

/** O mais que um quadro anda: numa aba escondida eles não vêm, e a cena espera a pessoa voltar em vez de passar sem ela. */
const MAX_FRAME_MS = 100;

/** Os ganhos que já começaram a crescer nesta página. */
const played = new WeakSet<GameXp>();

/** O passo de agora e como pular a comemoração do nível novo. */
export function useXpGrowth(xp: GameXp, reduced: boolean): [XpGrowthStep | null, () => void] {
  const growth = useMemo(() => (reduced || played.has(xp) ? null : growthOf(xp)), [xp, reduced]);
  const [ms, setMs] = useState(0);
  const now = useRef(0);

  useEffect(() => {
    if (growth === null) return;
    now.current = 0;
    let last: number | null = null;
    let frame = 0;
    const step = (at: number) => {
      played.add(xp);
      now.current += Math.min(at - (last ?? at), MAX_FRAME_MS);
      last = at;
      setMs(now.current);
      if (!growthAt(growth, now.current).done) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      setMs(0);
    };
  }, [growth, xp]);

  const skip = useCallback(() => {
    if (growth !== null) now.current = Math.max(now.current, skipTo(growth));
  }, [growth]);
  return [useMemo(() => (growth === null ? null : growthAt(growth, ms)), [growth, ms]), skip];
}
