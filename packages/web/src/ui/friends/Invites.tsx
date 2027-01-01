// O vigia ligado (`app/friend-watch.ts`) e, com um convite à espera, o aviso dele. Quem diz onde isto fica montado é o `InviteWatch`.
import { useEffect } from 'react';
import { friendWatchOf } from '../../app/friend-watch.ts';
import type { RoomApi } from '../../app/room-api.ts';
import type { Route } from '../../app/router.ts';
import type { KeyValueStore } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { useFriendNews } from '../friend-news-context.ts';
import { InviteNotice } from './InviteNotice.tsx';

export interface InvitesProps {
  api: RoomApi;
  store: KeyValueStore;
  screen: Route['name'];
  covered: boolean;
}

export function Invites({ api, store, screen, covered }: InvitesProps) {
  const { account, controller } = useAccount();
  const { invites, arrived } = useFriendNews();
  const owner = account?.id;
  useEffect(() => (controller === null || owner === undefined ? undefined : friendWatchOf(controller).watch({ api, store })), [controller, owner, api, store]);
  // Cada volta ao Início pergunta de novo.
  useEffect(() => {
    if (controller !== null && screen === 'home') void friendWatchOf(controller).ask();
  }, [controller, screen]);
  // A lista dos amigos tem o painel dela.
  if (covered || screen === 'friends' || (arrived === null && invites.length === 0)) return null;
  return <InviteNotice api={api} store={store} arrived={arrived} invites={invites} searching={screen === 'search'} />;
}
