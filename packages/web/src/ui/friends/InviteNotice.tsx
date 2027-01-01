// O aviso de um convite para uma partida, no pé das telas de menu: um amigo que chama, ou o que aceitou e já está na sala. Não pega o foco: a pessoa está
// fazendo outra coisa. Quem decide se ele aparece é o `Invites`.
import { useEffect, useState } from 'react';
import { friendWatchOf } from '../../app/friend-watch.ts';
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
  NOT_NOW_LABEL,
  roomOpenNote,
} from '../../model/friends-copy.ts';
import type { Invite, SentInvite } from '../../model/invites.ts';
import { useAccount } from '../account-context.ts';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { useMenuMotion } from '../menu/menu-theme.tsx';
import { followLink, StampButton } from '../menu/parts.tsx';
import './invite-notice.css';

export interface InviteNoticeProps {
  /** Vem antes dos que chegaram: o amigo está na sala, esperando. */
  arrived: SentInvite | null;
  invites: Invite[];
  /** A pessoa está na Busca: ir à sala a tira da fila, e o Voltar não pode cair nela de novo. */
  searching: boolean;
}

export function InviteNotice({ arrived, invites, searching }: InviteNoticeProps) {
  const { controller } = useAccount();
  const { reduced } = useMenuMotion();
  // "há 6 min" anda com a tela parada.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const shown = arrived ?? invites[0];
  if (shown === undefined || controller === null) return null;
  const { id, nickname, level, frame, room, hp, at } = shown;
  const more = arrived === null ? invites.length - 1 : invites.length;

  function enter() {
    if (arrived !== null) void friendWatchOf(controller!).dismiss(id);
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
      <div className="am-aviso-pe">
        <StampButton size="small" tone="gold" onClick={enter}>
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
