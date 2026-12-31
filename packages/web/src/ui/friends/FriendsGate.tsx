// O que vem antes da lista, em "Amigos" e em "Adicionar": a conta bloqueada, os amigos desligados, a espera, a falta de resposta e a conta sem apelido.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { RoomApi } from '../../app/room-api.ts';
import { navigate } from '../../app/router.ts';
import { CHOOSE_NICKNAME_LABEL } from '../../model/copy.ts';
import { FRIENDS_LOADING_TEXT, NICKNAME_TEXT, NICKNAME_TITLE, NO_FRIENDS_TEXT, NOT_DONE_TEXT } from '../../model/friends-copy.ts';
import type { FriendList } from '../../model/friends.ts';
import { NO_ANSWER_TITLE } from '../../model/progress-copy.ts';
import type { KeyValueStore } from '../../model/storage.ts';
import { useMail } from '../mail-context.ts';
import { BlockedPanel } from '../menu/BlockedNotice.tsx';
import { MenuPanel, StampButton } from '../menu/parts.tsx';
import { RetryPanel } from '../menu/RetryPanel.tsx';
import { NicknameField } from '../NicknameField.tsx';
import { useNickname } from '../useNickname.ts';
import type { FriendsState } from './useFriends.ts';

interface NicknamePanelProps {
  api: RoomApi;
  store: KeyValueStore;
  ask: FriendsState['ask'];
}

/** Sem apelido não há código, pedido nem busca. O campo é o de Jogar online, e quem reserva é o servidor. */
function NicknamePanel({ api, store, ask }: NicknamePanelProps) {
  const nickname = useNickname(api, store);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function claim(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setFailed(false);
    setBusy(true);
    // Sem resposta, `settle` devolve o apelido do mesmo jeito, que é o que serve para jogar. Aqui, quem diz se ele ficou é a lista, que vem com o código.
    const settled = await nickname.settle();
    const list = settled === null ? null : await ask();
    setBusy(false);
    setFailed(settled !== null && (list === null || list.code === null));
  }
  return (
    <MenuPanel title={NICKNAME_TITLE}>
      <p>{NICKNAME_TEXT}</p>
      <form onSubmit={(event) => void claim(event)} className="flex flex-col gap-4" noValidate>
        <div>
          <NicknameField nickname={nickname} busy={busy} hint="De 1 a 20 caracteres." enterKeyHint="go" />
        </div>
        {failed ? (
          <p role="alert" className="menu-erro">
            {NOT_DONE_TEXT}
          </p>
        ) : null}
        <StampButton type="submit" tone="gold" disabled={busy}>
          {CHOOSE_NICKNAME_LABEL}
        </StampButton>
      </form>
    </MenuPanel>
  );
}

/** Desligados no banco: é como se a tela não existisse. */
function GoHome() {
  useEffect(() => navigate('/', { replace: true }), []);
  return null;
}

export interface FriendsGateProps {
  friends: FriendsState;
  api: RoomApi;
  store: KeyValueStore;
  children: (list: FriendList) => ReactNode;
}

export function FriendsGate({ friends: { status, list, ask }, api, store, children }: FriendsGateProps) {
  const { blocked } = useMail();
  if (blocked) return <BlockedPanel />;
  if (status === 'off') return <GoHome />;
  if (list === null) {
    return status === 'failed' ? <RetryPanel title={NO_ANSWER_TITLE} text={NO_FRIENDS_TEXT} ask={async () => void (await ask())} order={0} /> : <p role="status">{FRIENDS_LOADING_TEXT}</p>;
  }
  if (list.code === null) return <NicknamePanel api={api} store={store} ask={ask} />;
  return children(list);
}
