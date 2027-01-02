// Onde o vigia dos convites fica ligado (progressão, §7): em toda tela de menu, para quem está na conta e com os amigos ligados no banco. É do JavaScript
// inicial, e por isso só isto: quem pergunta, e o aviso do pé da tela, chegam por `import()`.
import { useEffect, useState, type ComponentType } from 'react';
import type { RoomApi } from '../app/room-api.ts';
import { useRoute, type Route } from '../app/router.ts';
import type { KeyValueStore } from '../model/storage.ts';
import type { InvitesProps } from './friends/Invites.tsx';
import { useMail } from './mail-context.ts';
import { useProgress } from './progress-context.ts';

/** Onde há uma partida, ou alguém chegando ou que já saiu: nada se pergunta. Tela nova de partida entra aqui. */
const AWAY: readonly Route['name'][] = ['room', 'training', 'tutorial', 'pastGame', 'signIn', 'farewell'];

export interface InviteWatchProps {
  api: RoomApi;
  store: KeyValueStore;
  /** A abertura do jogo está por cima. */
  covered: boolean;
}

export function InviteWatch({ api, store, covered }: InviteWatchProps) {
  const { name } = useRoute();
  const { store: levels, progress } = useProgress();
  const { blocked } = useMail();
  const here = !AWAY.includes(name);
  // Quase toda tela já pergunta pelo nível, que diz se os amigos estão ligados. Numa que não pergunta, quem o faz é esta.
  useEffect(() => {
    if (here && levels?.asked === false) void levels.refresh();
  }, [here, levels]);

  const on = here && progress?.friends === true && !blocked;
  const [known, setKnown] = useState<{ Invites: ComponentType<InvitesProps> } | null>(null);
  useEffect(() => {
    // Se o pedaço não chega, a volta de uma partida o pede de novo.
    if (on && known === null) import('./friends/Invites.tsx').then(setKnown, () => undefined);
  }, [on, known]);
  return on && known !== null ? <known.Invites api={api} store={store} screen={name} covered={covered} /> : null;
}
