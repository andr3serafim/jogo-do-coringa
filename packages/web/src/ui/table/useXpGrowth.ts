// O relógio da barra de XP do fim da partida (`model/xp-growth.ts`): um passo por quadro, até ela encher. Começa quando o XP aparece no painel, e uma
// vez só: quem o recolhe e reabre já vê o fim, sem a comemoração outra vez na frente dos botões. Com movimento reduzido não há passo nenhum.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameXp } from '../../model/game-xp.ts';
import { growthAt, growthOf, skipTo, type XpGrowth, type XpGrowthStep } from '../../model/xp-growth.ts';

/** O mais que um quadro anda: numa aba escondida eles não vêm, e a cena espera a pessoa voltar em vez de passar sem ela. */
const MAX_FRAME_MS = 100;

/** Os ganhos que já começaram a crescer nesta página. */
const played = new WeakSet<GameXp>();

const same = (a: XpGrowthStep, b: XpGrowthStep): boolean => (Object.keys(b) as (keyof XpGrowthStep)[]).every((key) => a[key] === b[key]);

/** O passo de agora e como pular a comemoração do nível novo. */
export function useXpGrowth(xp: GameXp, reduced: boolean): [XpGrowthStep | null, () => void] {
  const growth = useMemo(() => (reduced || played.has(xp) ? null : growthOf(xp)), [xp, reduced]);
  const [seen, setSeen] = useState<{ growth: XpGrowth; step: XpGrowthStep } | null>(null);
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
      const next = growthAt(growth, now.current);
      // Na espera e na comemoração os quadros se repetem: o mesmo objeto não redesenha nada.
      setSeen((last) => (last?.growth === growth && same(last.step, next) ? last : { growth, step: next }));
      if (!next.done) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [growth, xp]);

  const skip = useCallback(() => {
    if (growth !== null) now.current = Math.max(now.current, skipTo(growth));
  }, [growth]);
  const first = useMemo(() => (growth === null ? null : growthAt(growth, 0)), [growth]);
  return [seen !== null && seen.growth === growth ? seen.step : first, skip];
}
