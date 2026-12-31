// O perfil de um amigo ou, sem o id da amizade, o próprio, como os amigos o veem.
import { useCallback, useEffect, useRef, useState } from 'react';
import { askFriends } from '../../app/friends.ts';
import { readProfile, type FriendProfile } from '../../model/friends.ts';
import { isRecord } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';

/** `gone`: não é mais amigo, ou nunca foi. `nameless`: o próprio, de quem ainda não tem apelido. `off`: os amigos estão desligados no banco. */
export type ProfileView = FriendProfile | 'loading' | 'failed' | 'gone' | 'nameless' | 'off';

function viewOf(answer: unknown, own: boolean): ProfileView {
  if (answer === 'off') return 'off';
  if (own && isRecord(answer) && answer.nickname === null) return 'nameless';
  return readProfile(answer) ?? 'failed';
}

/** `on`: falso para quem não pergunta nada, a conta bloqueada. */
export function useProfile(friendship: string | null, on: boolean): { view: ProfileView; ask: () => Promise<void> } {
  const { controller } = useAccount();
  const [view, setView] = useState<ProfileView>('loading');
  const latest = useRef(0);

  const ask = useCallback(async () => {
    if (controller === null) return;
    const mine = ++latest.current;
    const answer = await askFriends(controller, 'friend_profile', { friendship });
    if (mine !== latest.current) return;
    setView(viewOf(answer, friendship === null));
  }, [controller, friendship]);

  useEffect(() => {
    if (on) void ask();
  }, [on, ask]);

  return { view, ask };
}
