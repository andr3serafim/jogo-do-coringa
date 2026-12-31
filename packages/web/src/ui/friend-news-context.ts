// O número do medalhão dos amigos, para as telas.
import { useMemo, useSyncExternalStore } from 'react';
import { friendNewsOf, type FriendNews, type FriendNewsSnapshot } from '../app/friend-news.ts';
import { useAccount } from './account-context.ts';

const NOBODY: FriendNewsSnapshot = { requests: null };
const nobody = (): FriendNewsSnapshot => NOBODY;
const silent = () => () => undefined;

export interface FriendNewsState extends FriendNewsSnapshot {
  store: FriendNews | null;
}

export function useFriendNews(): FriendNewsState {
  const { account, controller } = useAccount();
  const store = controller === null || account === null ? null : friendNewsOf(controller);
  const snapshot = useSyncExternalStore(store?.subscribe ?? silent, store?.getSnapshot ?? nobody);
  return useMemo(() => ({ store, ...snapshot }), [store, snapshot]);
}
