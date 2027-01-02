// "Sair do jogo" no menu da partida (spec 2027-01-02-sair-do-jogo §5). No meio de uma partida online, sair é desistir: a desistência vai primeiro, e
// a tela só troca quando a partida acabou e o replay chegou, para ela entrar nas partidas da conta como a de quem tocou em Desistir.
import { useCallback, useEffect, useRef, useState } from 'react';
import { leaveGame } from '../../app/leave-game.ts';
import type { Session, SessionSnapshot } from '../../model/session.ts';

/** O máximo que a saída espera. Passou, a pessoa sai assim mesmo, e quem encerra a partida é o W.O. de quem some. */
export const LEAVE_WAIT_MS = 3_000;

export function useLeaveMatch(session: Session, { room, replay, status, pending, choiceHeld }: SessionSnapshot, training: boolean): () => void {
  const [leaving, setLeaving] = useState(false);
  const conceded = useRef(false);
  const playing = !training && room?.status === 'PLAYING';

  // Com uma jogada no ar a sessão descartaria a desistência: ela espera a vez.
  const free = leaving && playing && status === 'open' && !pending && !choiceHeld;
  useEffect(() => {
    if (!free || conceded.current) return;
    conceded.current = true;
    session.concede().catch(() => undefined);
  }, [free, session]);

  const over = !playing && replay !== null && replay.gameNo === room?.outcome?.gameNo;
  const gone = leaving && (over || status === 'reconnecting');
  useEffect(() => {
    if (gone) leaveGame();
  }, [gone]);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(leaveGame, LEAVE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  return useCallback(() => (playing ? setLeaving(true) : leaveGame()), [playing]);
}
