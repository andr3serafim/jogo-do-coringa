// As novidades dos amigos, para as telas: o número do medalhão e os convites.
import { useSyncExternalStore } from 'react';
import { friendNewsOf, NO_FRIEND_NEWS, type FriendNewsSnapshot } from '../app/friend-news.ts';
import { useAccount } from './account-context.ts';

const nobody = (): FriendNewsSnapshot => NO_FRIEND_NEWS;
const silent = () => () => undefined;

export function useFriendNews(): FriendNewsSnapshot {
  const { account, controller } = useAccount();
  const store = controller === null || account === null ? null : friendNewsOf(controller);
  return useSyncExternalStore(store?.subscribe ?? silent, store?.getSnapshot ?? nobody);
}
