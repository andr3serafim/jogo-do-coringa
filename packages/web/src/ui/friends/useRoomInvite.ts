// O convite de um amigo, visto da Sala de espera (progressão, §7). De quem mandou: o recado de a quem foi, e "já vi" quando o amigo chega. De quem recebeu: dizer
// a quem chamou que chegou. O convidado, e quem não tem amigos, não veem nada disso.
import type { PlayerId } from '@coringa/engine';
import type { RoomMessage } from '@coringa/protocol';
import { useEffect, useRef, useState } from 'react';
import { friendWatchOf } from '../../app/friend-watch.ts';
import { untoldOf } from '../../model/invite-intent.ts';
import type { SentInvite } from '../../model/invites.ts';
import { useAccount } from '../account-context.ts';
import { useFriendNews } from '../friend-news-context.ts';

export interface RoomInvite {
  /** O que a pessoa mandou para esta sala, e o amigo ainda não aceitou. */
  sent: SentInvite | null;
  /** O amigo a quem o aviso não chegou. */
  untold: string | null;
  /** A pessoa sai da sala: o amigo não deve achá-la vazia. */
  undo: () => void;
}

export function useRoomInvite(room: RoomMessage | null, me: PlayerId | null): RoomInvite {
  const { account, controller } = useAccount();
  const { mine } = useFriendNews();
  const watch = controller === null || account === null ? null : friendWatchOf(controller);
  const code = room?.code ?? null;
  const others = (room?.seats ?? []).filter(({ playerId }) => playerId !== me).map(({ nickname }) => nickname);

  // Ao abrir, uma pergunta só. Quem já estava na sala é quem pode ter chamado: quem chega depois é o convidado.
  const [found] = useState(others);
  useEffect(() => {
    if (watch !== null && code !== null) void watch.arrive(code, found);
  }, [watch, code, found]);

  const sent = mine.find((invite) => invite.room === code) ?? null;
  // O amigo entrou com esta tela aberta: a pessoa já viu, e o aviso de "aceitou" não precisa vir. Outra pessoa, pelo link, não o gasta.
  const arrived = sent !== null && !sent.seen && others.includes(sent.nickname) ? sent.id : null;
  const told = useRef<string | null>(null);
  useEffect(() => {
    if (watch === null || arrived === null || told.current === arrived) return;
    told.current = arrived;
    void watch.dismiss(arrived);
  }, [watch, arrived]);

  return {
    sent: sent?.accepted === false ? sent : null,
    untold: sent === null && code !== null ? untoldOf(code) : null,
    undo: () => {
      if (watch !== null && sent !== null) void watch.send('undo_invite', { invite: sent.id });
    },
  };
}
