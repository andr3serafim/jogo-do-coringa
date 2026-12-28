// O XP da vitória no treino (progressão, §3.1 e §3.2). Online quem conta a partida é o servidor; aqui só o navegador sabe dela, e é ele quem a
// declara, assim que a sala vira `FINISHED`. A mesa nunca espera por isso. Derrota, desistência, tutorial e convidado não valem nada.
import type { PlayerId } from '@coringa/engine';
import { useEffect, useMemo, useState } from 'react';
import type { TrainingAnswer } from '../../app/progress.ts';
import type { GameXp } from '../../model/game-xp.ts';
import type { TrainingLevel } from '../../model/local-room.ts';
import type { Progress } from '../../model/progress.ts';
import type { SessionSnapshot } from '../../model/session.ts';
import { levelBeforeGame } from '../../model/xp-growth.ts';
import { useAccount } from '../account-context.ts';
import { useProgress } from '../progress-context.ts';

export interface TrainingXpOptions {
  me: PlayerId;
  /** O nível do bot; `undefined` online e no tutorial. */
  level: TrainingLevel | undefined;
  /** O da partida guardada na conta (`useRecordPastGame`), sorteado uma vez: com ele, a mesma vitória nunca paga de novo. */
  gameId: string | null;
}

/** `known`: o que se sabia do nível antes da vitória. */
function shown(answer: TrainingAnswer, known: Progress | null): GameXp | null {
  switch (answer.kind) {
    case 'line':
    case 'capped': {
      const { level, have, need } = answer.progress;
      if (answer.kind === 'capped') return { kind: 'capped', level, have, need };
      return { kind: 'line', line: answer.line, level, have, need, before: levelBeforeGame(answer.line, answer.progress, known) };
    }
    case 'late':
      return { kind: 'late' };
    case 'failed':
      return { kind: 'lost' };
    case 'off':
      return null;
  }
}

export function useTrainingXp({ room }: SessionSnapshot, { me, level, gameId }: TrainingXpOptions): GameXp | null {
  const { account } = useAccount();
  const { store: levels, off } = useProgress();
  const owner = account?.id ?? null;
  const outcome = room?.status === 'FINISHED' ? room.outcome : undefined;
  const id = level !== undefined && outcome?.cause === 'NORMAL' && outcome.result?.winner === me ? gameId : null;

  // De quem é a vitória: de quem estava na conta quando ela veio. Outra conta que entre com o painel aberto não a pede nem a vê.
  const [winner, setWinner] = useState<{ id: string; owner: string } | null>(null);
  if (id !== null && owner !== null && winner?.id !== id) setWinner({ id, owner });
  const mine = winner !== null && winner.id === id && winner.owner === owner;

  const [found, setFound] = useState<{ id: string; xp: GameXp | null } | null>(null);
  useEffect(() => {
    if (!mine || id === null || level === undefined || levels === null) return;
    let live = true;
    const known = levels.getSnapshot().progress;
    void levels.recordTraining(id, level).then((answer) => {
      if (live) setFound({ id, xp: shown(answer, known) });
    });
    return () => {
      live = false;
    };
  }, [mine, id, level, levels]);

  return useMemo(() => {
    if (!mine || off) return null;
    return found?.id === id ? found.xp : { kind: 'waiting' };
  }, [mine, off, found, id]);
}
