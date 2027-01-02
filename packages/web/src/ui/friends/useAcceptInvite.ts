// "Aceitar" um convite, no aviso e em `/amigos`. Antes de ir à sala, confere se ela ainda espera, com quem chamou dentro: sem resposta, a pessoa fica onde está
// (na Busca, sem perder a fila). Quem entra, ou diz que já fechou, é o `RoomGate`.
import { useRef, useState } from 'react';
import { roomOf } from '../../app/invite-room.ts';
import type { RoomApi } from '../../app/room-api.ts';
import { navigate } from '../../app/router.ts';
import { requestAccept } from '../../model/invite-intent.ts';
import type { Invite } from '../../model/invites.ts';
import { loadSeat, type KeyValueStore } from '../../model/storage.ts';
import { useBeforeMatch } from '../fullscreen/fullscreen-context.ts';

export interface AcceptState {
  accept: (invite: Invite) => void;
  /** Conferindo a sala. */
  busy: boolean;
  /** O último toque ficou sem resposta. */
  failed: boolean;
}

/** `replace`: a pessoa está na Busca, e o Voltar da sala não cai nela de novo. */
export function useAcceptInvite(api: RoomApi, store: KeyValueStore, replace = false): AcceptState {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const flying = useRef(false);
  const before = useBeforeMatch();

  async function enter(invite: Invite) {
    if (flying.current) return;
    flying.current = true;
    setFailed(false);
    setBusy(true);
    const from = window.location.pathname;
    const standing = await roomOf(api, invite, loadSeat(store, invite.room) !== null);
    flying.current = false;
    setBusy(false);
    // A pessoa já foi a outra tela: a sala não a puxa.
    if (window.location.pathname !== from) return;
    if (standing === 'unknown') return setFailed(true);
    requestAccept(invite, standing);
    navigate(`/s/${invite.room}`, { replace });
  }
  const accept = (invite: Invite) => {
    // Quem está na Busca já respondeu ao entrar nela, e a fila segue correndo.
    if (replace) void enter(invite);
    else before(() => void enter(invite));
  };
  return { accept, busy, failed };
}
