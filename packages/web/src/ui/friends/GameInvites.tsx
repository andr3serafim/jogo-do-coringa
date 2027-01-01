// Os convites para uma partida, em `/amigos`: os que chegaram e os que a pessoa mandou. Quem os traz é o vigia (`app/friend-watch.ts`), que já conferiu a sala.
import { useRef, useState } from 'react';
import { undoChallenge } from '../../app/challenge-friend.ts';
import { friendWatchOf } from '../../app/friend-watch.ts';
import type { RoomApi } from '../../app/room-api.ts';
import { navigate } from '../../app/router.ts';
import {
  ACCEPT_LABEL,
  acceptLabel,
  invitedNote,
  invitesTitle,
  NOT_DONE_TEXT,
  NOT_NOW_LABEL,
  notNowLabel,
  OPEN_ROOM_LABEL,
  openRoomLabel,
  sentInviteNote,
  sentInvitesTitle,
  UNDO_LABEL,
  undoLabel,
  UNDONE_CLOSED_TEXT,
  UNDONE_TEXT,
} from '../../model/friends-copy.ts';
import type { Invite, SentInvite } from '../../model/invites.ts';
import { loadSeat, type KeyValueStore } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { useFriendNews } from '../friend-news-context.ts';
import { MenuPanel, StampButton } from '../menu/parts.tsx';
import { useNow } from '../useNow.ts';
import type { FriendNotice } from './Notice.tsx';
import { PersonRow } from './PersonRow.tsx';
import { useAcceptInvite } from './useAcceptInvite.ts';

export interface GameInvitesProps {
  api: RoomApi;
  store: KeyValueStore;
  /** O recado do que aconteceu, no alto da tela. */
  onTell: (notice: FriendNotice) => void;
  /** A linha saiu com o botão, que tinha o foco. */
  onGone: () => void;
}

export function GameInvites({ api, store, onTell, onGone }: GameInvitesProps) {
  const { controller } = useAccount();
  const { invites, mine } = useFriendNews();
  const now = useNow();
  const waiting = mine.filter(({ accepted, seen }) => !accepted && !seen);
  const { accept, busy, failed } = useAcceptInvite(api, store);
  const [undoing, setUndoing] = useState(false);
  const flying = useRef(false);
  if (controller === null) return null;

  function dismiss({ id }: Invite) {
    void friendWatchOf(controller!).dismiss(id);
    onGone();
  }
  async function undo(invite: SentInvite) {
    if (flying.current) return;
    flying.current = true;
    setUndoing(true);
    const undone = await undoChallenge({ api, store, controller: controller! }, invite);
    flying.current = false;
    setUndoing(false);
    onTell({ text: undone === 'silent' ? NOT_DONE_TEXT : undone === 'closed' ? UNDONE_CLOSED_TEXT : UNDONE_TEXT });
  }

  return (
    <>
      {invites.length === 0 ? null : (
        <MenuPanel title={invitesTitle(invites.length)}>
          <ul className="am-lista">
            {invites.map((invite) => (
              <PersonRow key={invite.id} person={invite} frame={invite.frame} note={invitedNote(invite.hp, invite.at, now)}>
                <StampButton size="small" tone="gold" aria-label={acceptLabel(invite.nickname)} disabled={busy} onClick={() => void accept(invite)}>
                  {ACCEPT_LABEL}
                </StampButton>
                <StampButton size="small" aria-label={notNowLabel(invite.nickname)} onClick={() => dismiss(invite)}>
                  {NOT_NOW_LABEL}
                </StampButton>
              </PersonRow>
            ))}
          </ul>
          {failed ? (
            <p role="alert" className="menu-erro">
              {NOT_DONE_TEXT}
            </p>
          ) : null}
        </MenuPanel>
      )}
      {waiting.length === 0 ? null : (
        <MenuPanel title={sentInvitesTitle(waiting.length)}>
          <ul className="am-lista">
            {waiting.map((invite) => (
              <PersonRow key={invite.id} person={invite} frame={invite.frame} note={sentInviteNote(invite.hp, invite.at, now)}>
                {/* A sala só se abre no aparelho que tem o assento dela. */}
                {loadSeat(store, invite.room) === null ? null : (
                  <StampButton size="small" tone="gold" aria-label={openRoomLabel(invite.nickname)} onClick={() => navigate(`/s/${invite.room}`)}>
                    {OPEN_ROOM_LABEL}
                  </StampButton>
                )}
                <StampButton size="small" aria-label={undoLabel(invite.nickname)} disabled={undoing} onClick={() => void undo(invite)}>
                  {UNDO_LABEL}
                </StampButton>
              </PersonRow>
            ))}
          </ul>
        </MenuPanel>
      )}
    </>
  );
}
