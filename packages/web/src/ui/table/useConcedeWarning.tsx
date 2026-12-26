// O texto da confirmação de Desistir (progressão, §3.4): quanto de XP custa sair agora. O preço é o do banco, perguntado a cada abertura do menu.
import type { PlayerId } from '@coringa/engine';
import { useEffect, type ReactNode } from 'react';
import type { SessionSnapshot } from '../../model/session.ts';
import type { KeyValueStore } from '../../model/storage.ts';
import { CONCEDE_START, concedeExtra, numberText } from '../../model/progress-copy.ts';
import { useProgress } from '../progress-context.ts';
import { useSeatOwner } from './useGameXp.ts';

export interface ConcedeWarningOptions {
  me: PlayerId;
  store: KeyValueStore | undefined;
  menuOpen: boolean;
  /** O treino não tem XP. */
  training: boolean;
}

/** `undefined`: nada a dizer sobre XP, e vale o texto do menu. */
export function useConcedeWarning({ room }: SessionSnapshot, { me, store, menuOpen, training }: ConcedeWarningOptions): ReactNode {
  const { store: levels, progress, off } = useProgress();
  const { ownership } = useSeatOwner(room, me, store);
  const costs = !training && !off && (ownership === 'mine' || ownership === 'unproven');
  useEffect(() => {
    if (menuOpen && costs) void levels?.refresh();
  }, [menuOpen, costs, levels]);

  if (!costs || progress?.nextLoss === null) return undefined;
  if (progress === null) return `${CONCEDE_START} pode perder XP.`;
  // A perda para no zero: quem tem menos que o preço perde só o que tem.
  const loss = Math.min(progress.nextLoss, progress.xp);
  if (loss === 0) return undefined;
  return (
    <>
      {CONCEDE_START} <b className="whitespace-nowrap font-extrabold text-ouro">{numberText(loss)} de XP</b>.{concedeExtra(loss)}
    </>
  );
}
