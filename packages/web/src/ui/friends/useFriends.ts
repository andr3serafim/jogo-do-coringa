// A lista dos amigos e o pedido que escreve, para as telas: um por vez, e a resposta dele já traz a lista como ficou, sem a tela fazer conta.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FriendCalls } from '../../app/account.ts';
import { friendWatchOf } from '../../app/friend-watch.ts';
import { askFriends } from '../../app/friends.ts';
import { readAnswer, readFriends, type Answer, type FriendList } from '../../model/friends.ts';
import { useAccount } from '../account-context.ts';

/** As que escrevem e respondem com o que aconteceu e a lista. */
type WriteCall = 'answer_friend' | 'ask_friend' | 'bar_friend' | 'cancel_request' | 'new_friend_code' | 'remove_friend' | 'set_doors' | 'unbar';
export type Sending = { [K in WriteCall]: { call: K; args: FriendCalls[K] } }[WriteCall];

/** `silent`: sem resposta, e o banco pode ter feito o que se pediu. `busy`: há outro no ar, e este não saiu. `off`: os amigos estão desligados. */
export type Outcome = Answer['result'] | 'silent' | 'busy' | 'off';

export interface FriendsState {
  /** `off`: os amigos estão desligados no banco. */
  status: 'loading' | 'ready' | 'failed' | 'off';
  list: FriendList | null;
  /** O relógio da última lista, para "hoje" e "ontem". */
  now: number;
  /** O pedido que escreve, no ar. */
  sending: Sending | null;
  /** Pergunta de novo pela lista. */
  ask: () => Promise<FriendList | null>;
  send: <K extends WriteCall>(call: K, args: FriendCalls[K]) => Promise<Outcome>;
}

/** A de uma conta (`key`, na tela). `on`: falso para quem não pergunta nada, a conta bloqueada. */
export function useFriends(on: boolean): FriendsState {
  const { controller } = useAccount();
  const [{ status, list, now }, setState] = useState<Pick<FriendsState, 'status' | 'list' | 'now'>>(() => ({ status: 'loading', list: null, now: Date.now() }));
  const [sending, setSending] = useState<Sending | null>(null);
  const flying = useRef(false);
  /** A pergunta que vale: a lista pedida antes de outra, ou antes da resposta de quem escreveu, já nasce velha. */
  const latest = useRef(0);

  const ask = useCallback(async () => {
    if (controller === null) return null;
    const mine = ++latest.current;
    const answer = await askFriends(controller, 'my_friends', {});
    if (mine !== latest.current) return null;
    const next = readFriends(answer);
    if (next !== null) friendWatchOf(controller).noteRequests(next.received.length);
    setState((before) => {
      if (next !== null) return { status: 'ready', list: next, now: Date.now() };
      // A lista que já está na tela vale mais que uma pergunta sem resposta.
      return { ...before, status: answer === 'off' ? 'off' : before.list === null ? 'failed' : before.status };
    });
    return next;
  }, [controller]);

  const send = useCallback(
    async <K extends WriteCall>(call: K, args: FriendCalls[K]): Promise<Outcome> => {
      if (controller === null || flying.current) return 'busy';
      flying.current = true;
      setSending({ call, args } as Sending);
      const answer = await askFriends(controller, call, args);
      flying.current = false;
      setSending(null);
      if (answer === 'off') {
        setState((before) => ({ ...before, status: 'off' }));
        return 'off';
      }
      const read = readAnswer(answer);
      if (read === null) return 'silent';
      latest.current += 1;
      friendWatchOf(controller).noteRequests(read.friends.received.length);
      setState({ status: 'ready', list: read.friends, now: Date.now() });
      // O convite de quem saiu da lista sai com a amizade, e esta resposta não fala dele.
      if (call === 'remove_friend' || call === 'bar_friend') void friendWatchOf(controller).refresh();
      return read.result;
    },
    [controller],
  );

  useEffect(() => {
    if (on) void ask();
  }, [on, ask]);

  return { status, list, now, sending, ask, send };
}
