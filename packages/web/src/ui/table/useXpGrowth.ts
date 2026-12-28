// O relógio da barra de XP do fim da partida (`model/xp-growth.ts`): um passo por quadro, até ela encher. Começa quando o XP aparece no painel; quem
// o recolhe e reabre a vê de novo, como o carimbo. Com movimento reduzido não há passo nenhum.
import { useEffect, useMemo, useState } from 'react';
import type { GameXp } from '../../model/game-xp.ts';
import { growthAt, growthOf, type XpGrowthStep } from '../../model/xp-growth.ts';

export function useXpGrowth(xp: GameXp, reduced: boolean): XpGrowthStep | null {
  const growth = useMemo(() => (reduced ? null : growthOf(xp)), [xp, reduced]);
  const [ms, setMs] = useState(0);

  useEffect(() => {
    if (growth === null) return;
    // Conta do primeiro quadro: numa aba escondida ele não vem, e a barra espera a pessoa voltar.
    let start: number | null = null;
    let frame = 0;
    const step = (now: number) => {
      start ??= now;
      setMs(now - start);
      if (!growthAt(growth, now - start).done) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      setMs(0);
    };
  }, [growth]);

  return useMemo(() => (growth === null ? null : growthAt(growth, ms)), [growth, ms]);
}
