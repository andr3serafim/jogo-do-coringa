// As novidades dos amigos, como o banco as manda (`friend_news`): os pedidos, os convites para uma partida por responder e os que a pessoa mandou. É do
// JavaScript inicial, e por isso só lê: os textos moram no `friends-copy.ts`. Um convite torto sai, e os outros ficam.
import { normalizeCode } from '@coringa/protocol';
import type { Friend } from './friends.ts';
import { isCount, isLevel, isTime } from './progress.ts';
import { isRecord } from './storage.ts';

/** O que os dois lados do convite têm: o amigo, a sala e a vida. `id` é o do convite. */
interface AnyInvite extends Friend {
  /** O id da amizade. */
  friend: string;
  room: string;
  hp: number;
  at: string;
}

/** Um amigo chama. `host`: o apelido com que ele criou a sala, por onde se sabe se ela ainda é a dele. */
export interface Invite extends AnyInvite {
  host: string;
}

export interface SentInvite extends AnyInvite {
  accepted: boolean;
  /** Quem mandou já sabe que o amigo chegou. */
  seen: boolean;
}

export interface News {
  requests: number;
  /** O mais novo primeiro. */
  invites: Invite[];
  mine: SentInvite[];
}

const filled = (value: unknown): value is string => typeof value === 'string' && value !== '';

function readInvite(value: unknown): AnyInvite | null {
  if (!isRecord(value)) return null;
  const { id, friend, nickname, level, frame, room, hp, at } = value;
  if (!filled(id) || !filled(friend) || !filled(nickname) || !filled(room) || normalizeCode(room) !== room) return null;
  if ((level !== null && !isLevel(level)) || !isLevel(hp) || !isTime(at)) return null;
  return { id, friend, nickname, level, frame: typeof frame === 'string' ? frame : null, room, hp, at };
}

const rows = <T>(list: unknown, more: (row: Record<string, unknown>) => T | null): (AnyInvite & T)[] =>
  (Array.isArray(list) ? list : []).flatMap((value: unknown) => {
    const invite = readInvite(value);
    const rest = invite === null ? null : more(value as Record<string, unknown>);
    return invite === null || rest === null ? [] : [{ ...invite, ...rest }];
  });

/** `null`: não dá para ler. O banco de antes não manda os convites, e então não há nenhum. */
export function readNews(value: unknown): News | null {
  if (!isRecord(value) || !isCount(value.requests)) return null;
  return {
    requests: value.requests,
    invites: rows(value.invites, ({ host }) => (filled(host) ? { host } : null)),
    mine: rows(value.mine, ({ accepted, seen }) => (typeof accepted === 'boolean' && typeof seen === 'boolean' ? { accepted, seen } : null)),
  };
}
