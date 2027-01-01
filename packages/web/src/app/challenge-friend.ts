// Desafiar um amigo, e desfazer (progressão, §7). O banco só guarda o aviso: a sala é a de sempre, do servidor do jogo. Entra sob demanda.
import type { SentInvite } from '../model/invites.ts';
import type { Friend } from '../model/friends.ts';
import { forgetSeat, loadSeat, neverPlayed, type SeatSession } from '../model/storage.ts';
import type { AccountController } from './account.ts';
import { friendWatchOf } from './friend-watch.ts';
import { openRoom, type RoomDeps } from './open-room.ts';

export interface ChallengeDeps extends RoomDeps {
  controller: AccountController;
}

/** `told` falso: a sala existe, e o aviso não chegou, ou não se sabe. */
export interface Challenged {
  room: string;
  told: boolean;
}

/** Cria a sala, guarda o assento e só então avisa. `nickname`: o que a conta tem no banco, por onde o amigo reconhece a sala. Rejeita só se ela não nasceu. */
export async function challengeFriend(deps: ChallengeDeps, nickname: string, friend: Pick<Friend, 'id'>, hp: number): Promise<Challenged> {
  const room = await openRoom(deps, nickname, hp, neverPlayed(deps.store));
  const outcome = await friendWatchOf(deps.controller).send('invite_friend', { friendship: friend.id, room, hp });
  return { room, told: outcome === 'SENT' };
}

/** Quanto se espera pela sala ao sair dela. */
export const UNDO_LIMIT_MS = 6_000;

/** `closed`: a sala também se foi. `undone`: só o convite. `silent`: sem resposta do banco, e nada mudou. */
export type Undone = 'closed' | 'undone' | 'silent';

/** Tira o convite e, se o assento está neste aparelho, sai da sala. */
export async function undoChallenge(deps: ChallengeDeps, { id, room }: Pick<SentInvite, 'id' | 'room'>): Promise<Undone> {
  const outcome = await friendWatchOf(deps.controller).send('undo_invite', { invite: id });
  if (outcome === null || outcome === 'off') return 'silent';
  const seat = loadSeat(deps.store, room);
  if (seat === null || !(await leaveRoom(deps, room, seat))) return 'undone';
  forgetSeat(deps.store, room);
  return 'closed';
}

/** Sai de uma sala que espera, sem abrir a tela dela. Falso: a partida já começou, ou a sala não respondeu. */
function leaveRoom({ api }: RoomDeps, code: string, seat: SeatSession): Promise<boolean> {
  return new Promise((resolve) => {
    const session = api.connect(code, seat);
    let leaving = false;
    let over = false;
    const end = (left: boolean) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      unsubscribe();
      session.dispose();
      resolve(left);
    };
    const look = () => {
      const { room, stop } = session.snapshot();
      if (stop !== null) return end(leaving || stop === 'ROOM_GONE');
      // Antes de a sala responder, o pedido de sair se perderia.
      if (room === null || leaving) return;
      if (room.status !== 'LOBBY') return end(false);
      leaving = true;
      session.leave();
    };
    const timer = setTimeout(() => end(false), UNDO_LIMIT_MS);
    const unsubscribe = session.subscribe(look);
    look();
  });
}
