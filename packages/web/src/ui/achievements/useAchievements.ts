// As conquistas de quem está na conta, para a tela delas e para a Jornada.
import { useCallback, useEffect, useRef, useState } from 'react';
import { askAchievements } from '../../app/achievements.ts';
import type { Achievements } from '../../model/achievements.ts';
import { useAccount } from '../account-context.ts';

export interface AchievementsState {
  /** `off`: o banco as desligou depois de o nível chegar. */
  status: 'loading' | 'ready' | 'off' | 'failed';
  achievements: Achievements | null;
  /** Pergunta de novo. Sem resposta, as que havia ficam. */
  ask: () => Promise<void>;
}

/** `on`: elas estão ligadas (`progress.achievements`); desligadas, ninguém pergunta nada. */
export function useAchievements(on: boolean): AchievementsState {
  const { controller } = useAccount();
  const [state, setState] = useState<Pick<AchievementsState, 'status' | 'achievements'>>({ status: 'loading', achievements: null });
  /** O pedido que vale: a resposta de um mais velho não desfaz a de um mais novo. */
  const latest = useRef(0);

  const ask = useCallback(async () => {
    if (controller === null) return;
    const mine = ++latest.current;
    const answer = await askAchievements(controller);
    if (mine !== latest.current) return;
    setState((before) => {
      if (answer.kind === 'ready') return { status: 'ready', achievements: answer.achievements };
      return answer.kind === 'failed' && before.achievements !== null ? before : { status: answer.kind, achievements: null };
    });
  }, [controller]);

  useEffect(() => {
    if (on) void ask();
  }, [on, ask]);

  return { ...state, ask };
}
