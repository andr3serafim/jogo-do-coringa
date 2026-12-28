// A região do XP no fim da partida: o passo da barra que cresce (`useXpGrowth`), para as peças de dentro, e o que troca ao subir de nível.
import { createContext, useContext, type ReactNode } from 'react';
import type { GameXp } from '../../model/game-xp.ts';
import type { XpGrowthStep } from '../../model/xp-growth.ts';
import { useXpGrowth } from './useXpGrowth.ts';

/** O passo de agora; `null` parada, com os números do banco. */
const Growing = createContext<XpGrowthStep | null>(null);

export const useGrowing = (): XpGrowthStep | null => useContext(Growing);

export interface XpRegionProps {
  xp: GameXp;
  /** Como a folha de estilos o vê (`data-estado`). */
  state: string;
  reduced: boolean;
  children: ReactNode;
}

/** A região viva do XP, com o relógio da barra: o conteúdo vem pronto de fora, e a cada quadro só se redesenha quem lê o passo. */
export function XpRegion({ xp, state, reduced, children }: XpRegionProps) {
  const step = useXpGrowth(xp, reduced);
  return (
    <div
      role="status"
      data-xp-fim
      className="xp-fim"
      data-estado={state}
      data-parado={reduced ? '' : undefined}
      data-crescendo={step === null || step.done ? undefined : ''}
    >
      <Growing value={step}>{children}</Growing>
    </div>
  );
}

/** O que troca quando a barra do nível de antes enche. O novo já está na página, no lugar dele: nada se mexe em volta, e o leitor de tela ouve só ele. */
export function Turn({ old, children }: { old: ReactNode; children: ReactNode }) {
  const waiting = useGrowing()?.old === true;
  return (
    <span className="xp-troca" data-espera={waiting ? '' : undefined}>
      {waiting ? <span aria-hidden="true">{old}</span> : null}
      <span>{children}</span>
    </span>
  );
}
