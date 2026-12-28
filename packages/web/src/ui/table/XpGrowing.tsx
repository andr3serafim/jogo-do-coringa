// A região do XP no fim da partida: o passo da barra que cresce (`useXpGrowth`), para as peças de dentro, e o que troca ao subir de nível.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import type { GameXp } from '../../model/game-xp.ts';
import type { XpGrowthStep } from '../../model/xp-growth.ts';
import { rng, sparks } from '../anim/particles.ts';
import { LevelUp } from './LevelUp.tsx';
import { useXpGrowth } from './useXpGrowth.ts';
import { emberTrail } from './xp-sparks.ts';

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
  const [step, skip] = useXpGrowth(xp, reduced);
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
      {xp.kind === 'line' && step !== null && step.scene !== null ? (
        <LevelUp from={xp.line.levelBefore} to={xp.line.levelAfter} phase={step.scene} onSkip={skip} />
      ) : null}
    </div>
  );
}

/** A barra com as faíscas que saltam da ponta dela enquanto sobe, e o estouro quando chega. Fora do React: cada uma sai sozinha. */
export function Sparkling({ children }: { children: ReactNode }) {
  const step = useGrowing();
  const layer = useRef<HTMLSpanElement>(null);
  const tip = useRef(0);
  const filling = step?.filling === true;
  useEffect(() => {
    tip.current = step === null ? 0 : step.have / step.need;
  }, [step]);

  useEffect(() => {
    const el = layer.current;
    if (!filling || el === null) return;
    const timers: number[] = [];
    const random = rng(1_971);
    const at = () => ({ x: Math.min(tip.current, 1) * el.clientWidth, y: el.clientHeight / 2 });
    const timer = window.setInterval(() => emberTrail(timers, el, at(), random), 45);
    return () => {
      window.clearInterval(timer);
      // As que já saíram terminam o voo: os temporizadores delas só as tiram da página.
      sparks(timers, el, at(), 14, 46, random);
    };
  }, [filling]);

  return (
    <span className="xp-barra">
      {children}
      <span ref={layer} className="xp-faiscas" aria-hidden="true" />
    </span>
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
