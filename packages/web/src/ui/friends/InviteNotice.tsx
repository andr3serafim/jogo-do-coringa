// O aviso de um convite para uma partida, no pé das telas de menu: um amigo que chama, ou o que aceitou e já está na sala. Não pega o foco: a pessoa está
// fazendo outra coisa. Quem decide se ele aparece é o `Invites`.
import { friendWatchOf } from '../../app/friend-watch.ts';
import type { RoomApi } from '../../app/room-api.ts';
import { navigate } from '../../app/router.ts';
import { initialOf } from '../../model/account.ts';
import {
  ACCEPT_LABEL,
  acceptedTitle,
  challengedTitle,
  ENTER_ROOM_LABEL,
  INVITE_TITLE,
  invitedNote,
  moreInvitesText,
  NOT_DONE_TEXT,
  NOT_NOW_LABEL,
  roomOpenNote,
} from '../../model/friends-copy.ts';
import type { Invite, SentInvite } from '../../model/invites.ts';
import type { KeyValueStore } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { useMenuMotion } from '../menu/menu-theme.tsx';
import { followLink, StampButton } from '../menu/parts.tsx';
import { useNow } from '../useNow.ts';
import { useAcceptInvite } from './useAcceptInvite.ts';
import './invite-notice.css';

export interface InviteNoticeProps {
  api: RoomApi;
  store: KeyValueStore;
  /** Vem antes dos que chegaram: o amigo está na sala, esperando. */
  arrived: SentInvite | null;
  invites: Invite[];
  /** A pessoa está na Busca: ir à sala a tira da fila, e o Voltar não pode cair nela de novo. */
  searching: boolean;
}

export function InviteNotice({ api, store, arrived, invites, searching }: InviteNoticeProps) {
  const { controller } = useAccount();
  const { reduced } = useMenuMotion();
  const now = useNow();
  const { accept, busy, failed } = useAcceptInvite(api, store, searching);
  const invite = invites[0];
  const shown = arrived ?? invite;
  if (shown === undefined || controller === null) return null;
  const { id, nickname, level, frame, room, hp, at } = shown;
  const more = arrived === null ? invites.length - 1 : invites.length;

  function enter() {
    if (arrived === null) return void accept(invite!);
    void friendWatchOf(controller!).dismiss(id);
    navigate(`/s/${room}`, { replace: searching });
  }
  function dismiss() {
    void friendWatchOf(controller!).dismiss(id);
    // O aviso some com o botão, que tinha o foco: ele volta ao título da tela.
    if (more === 0) document.querySelector<HTMLElement>('.menu h1[tabindex]')?.focus({ preventScroll: true });
  }

  return (
    <section aria-label={INVITE_TITLE} className="am-aviso" data-movimento-reduzido={reduced ? '' : undefined}>
      <div className="am-aviso-quem">
        <LevelFrame level={level ?? 1} size="medal" frame={frame}>
          {initialOf(nickname)}
        </LevelFrame>
        <p>
          {/* Só o nome é anunciado: a hora muda sozinha, e seria lida a cada minuto. */}
          <span role="status">
            <b>{arrived === null ? challengedTitle(nickname) : acceptedTitle(nickname)}</b>
          </span>{' '}
          <small>{arrived === null ? invitedNote(hp, at, now) : roomOpenNote(hp)}</small>
        </p>
      </div>
      {failed ? (
        <p role="alert" className="menu-erro">
          {NOT_DONE_TEXT}
        </p>
      ) : null}
      <div className="am-aviso-pe">
        <StampButton size="small" tone="gold" disabled={busy} onClick={enter}>
          {arrived === null ? ACCEPT_LABEL : ENTER_ROOM_LABEL}
        </StampButton>
        <StampButton size="small" onClick={dismiss}>
          {NOT_NOW_LABEL}
        </StampButton>
      </div>
      {more === 0 ? null : (
        <a href="/amigos" onClick={followLink('/amigos')} className="am-aviso-mais">
          {moreInvitesText(more)}
        </a>
      )}
    </section>
  );
}
