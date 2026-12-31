// O pedido de amizade no fim da partida (progressão, §7): pergunta ao banco se quem jogou comigo pode ser meu amigo, e faz o pedido, ou o aceite. A
// pergunta começa quando a sala vira `FINISHED`, como a do XP (`useGameXp`): o recibo ainda pode estar a caminho do banco. Sem resposta, não há botão.
import type { PlayerId } from '@coringa/engine';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { askFriends } from '../../app/friends.ts';
import { GAME_WAITS_MS } from '../../app/progress.ts';
import type { SessionSnapshot } from '../../model/session.ts';
import type { KeyValueStore } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { useProgress } from '../progress-context.ts';
import { useSeatOwner } from './useGameXp.ts';

/** `accept`: o outro já tinha pedido. `failed`: o toque ficou sem resposta, e dá para repetir. */
export type FriendStep = 'ask' | 'accept' | 'sent' | 'friends' | 'failed';

export interface GameFriendOptions {
  me: PlayerId;
  store: KeyValueStore | undefined;
  training: boolean;
}

/** O que o banco responde à pergunta. O que não está aqui (`NONE`, e o que a web não conhece) é nenhum botão. */
const SHOWN: Record<string, FriendStep> = { ASK: 'ask', RECEIVED: 'accept', SENT: 'sent' };
/** E ao toque. O resto (a lista cheia, os 20 do dia, a pessoa que não aceita mais) tira o botão: a mesa não é lugar de explicar. */
const DONE: Record<string, FriendStep> = { SENT: 'sent', FRIENDS: 'friends' };

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export function useGameFriend({ room }: SessionSnapshot, { me, store, training }: GameFriendOptions): { step: FriendStep; press: () => void } | null {
  const { controller } = useAccount();
  const { progress } = useProgress();
  const { ownership } = useSeatOwner(room, me, store);
  const outcome = !training && room?.status === 'FINISHED' ? room.outcome : undefined;
  const code = room?.code;
  const gameNo = outcome?.gameNo;
  /** Diz de que partida é a resposta: a da 1 não aparece no fim da 2. */
  const key = code === undefined || gameNo === undefined ? null : `${code}-${gameNo}`;
  const asks = ownership !== null && ownership !== 'other' && progress?.friends === true;

  const [found, setFound] = useState<{ key: string; step: FriendStep | null } | null>(null);
  useEffect(() => {
    if (key === null || code === undefined || gameNo === undefined || !asks || controller === null) return;
    let live = true;
    void (async () => {
      for (const ms of GAME_WAITS_MS) {
        await wait(ms);
        if (!live) return;
        const answer = await askFriends(controller, 'game_friend', { room: code, game_no: gameNo });
        if (!live) return;
        // O recibo ainda não chegou ao banco, ou a resposta se perdeu.
        if (answer === 'WAIT' || answer === null) continue;
        setFound({ key, step: SHOWN[String(answer)] ?? null });
        return;
      }
    })();
    return () => {
      live = false;
    };
  }, [key, code, gameNo, asks, controller]);

  /** A partida do toque que está no ar: outro, nela, não faz nada. */
  const flying = useRef<string | null>(null);
  const press = useCallback(() => {
    if (key === null || code === undefined || gameNo === undefined || controller === null || flying.current === key) return;
    flying.current = key;
    void askFriends(controller, 'ask_rival', { room: code, game_no: gameNo }).then((answer) => {
      if (flying.current === key) flying.current = null;
      const step = answer === null ? 'failed' : (DONE[String(answer)] ?? null);
      setFound((before) => (before?.key === key ? { key, step } : before));
    });
  }, [key, code, gameNo, controller]);

  const step = asks && key !== null && found?.key === key ? found.step : null;
  return useMemo(() => (step === null ? null : { step, press }), [step, press]);
}
