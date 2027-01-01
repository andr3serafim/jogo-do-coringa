// A sala de um convite: o banco não sabe dela, e quem diz se ainda espera é o servidor do jogo.
import { HttpError } from '@coringa/protocol';
import type { Invite, SentInvite } from '../model/invites.ts';
import type { RoomApi } from './room-api.ts';

/** `unknown`: o servidor do jogo não respondeu. */
export type Standing = 'open' | 'closed' | 'unknown';

const noRoom = (error: unknown): Standing => (error instanceof HttpError && error.status === 404 ? 'closed' : 'unknown');

/**
 * A sala do convite ainda espera? Fechada: não existe, encheu, já começou, ou quem chamou não está nela. `seated`: a pessoa já tem lugar ali, e é por ela
 * que a sala está cheia.
 */
export function roomOf(api: RoomApi, { room, host }: Pick<Invite, 'room' | 'host'>, seated = false): Promise<Standing> {
  return api
    .info(room)
    .then(({ status, nicknames, full }) => (status === 'LOBBY' && (!full || seated) && nicknames.includes(host) ? 'open' : 'closed'), noRoom);
}

/** A sala de quem mandou ainda não virou partida? */
export function stillWaits(api: RoomApi, { room }: Pick<SentInvite, 'room'>): Promise<Standing> {
  return api.info(room).then(({ status }) => (status === 'LOBBY' ? 'open' : 'closed'), noRoom);
}
