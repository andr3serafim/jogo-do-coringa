// Os amigos de mentira dos testes, como o banco os manda (`my_friends` e as que escrevem, `supabase/migrations/`): a Bia, com dois pedidos por responder.
import type { FriendList, FriendProfile } from '../src/model/friends.ts';
import type { Invite, News, SentInvite } from '../src/model/invites.ts';

/** Um id de amizade, de pedido ou de bloqueio, no formato do banco. */
export const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const CAIO = { id: uuid(1), nickname: 'Caio', level: 24, frame: 'moldura-casa' };
export const DUDA = { id: uuid(2), nickname: 'Duda', level: 7, frame: null };
export const NINA = { id: uuid(3), nickname: 'Nina', level: 12, origin: 'CODE' as const, at: '2026-12-31T12:00:00.123456+00:00' };
export const APARECIDA = { id: uuid(4), nickname: 'Maria Aparecida Lima', level: 9, origin: 'INVITE' as const, at: '2026-12-30T12:00:00+00:00' };
export const ZECA = { id: uuid(5), nickname: 'Zeca', level: 28, at: '2026-12-30T12:00:00+00:00' };
export const RAFA = { id: uuid(6), nickname: 'Rafa', level: 18 };

export const friendsOf = (extra: Partial<FriendList> = {}): FriendList => ({
  code: 'K7QX2MPA',
  asked: true,
  doors: { nickname: false, queue: false },
  limit: 100,
  friends: [CAIO, DUDA],
  received: [NINA, APARECIDA],
  sent: [ZECA],
  barred: [RAFA],
  ...extra,
});

/** `quantos` amigos, em ordem de apelido. */
export const crowd = (many: number): FriendList['friends'] =>
  Array.from({ length: many }, (_, i) => ({ id: uuid(100 + i), nickname: `Amigo ${String(i + 1).padStart(3, '0')}`, level: 1 + (i % 50), frame: null }));

/** O que o banco responde a quem escreve: o que aconteceu, e a lista como ficou. */
export const answered = (result: string, extra: Partial<FriendList> = {}): { result: string; friends: FriendList } => ({ result, friends: friendsOf(extra) });

/** O perfil do Caio, como o banco o manda (`friend_profile`). */
export const profileAnswer = (extra: object = {}): Record<string, unknown> => ({
  result: 'OK',
  nickname: 'Caio',
  level: 24,
  worn: { frame: 'moldura-casa', title: 'titulo-lenda-de-cordel' },
  look: { deck: 'egito', race: 'egipcio' },
  wins: 128,
  items: ['moldura-casa', 'moldura-eclipse', 'titulo-lenda-de-cordel'],
  medals: 4,
  achievements: [
    { id: 'estreia', secret: false, steps: [{ medal: 'bronze', at: '2026-12-27T12:00:00+00:00' }] },
    { id: 'primeiro-riso', secret: false, steps: [{ medal: 'bronze', at: '2026-12-28T12:00:00+00:00' }] },
    {
      id: 'riso-solto',
      secret: false,
      steps: [
        { medal: 'bronze', at: '2026-12-29T12:00:00+00:00' },
        { medal: 'prata', at: '2026-12-30T12:00:00+00:00' },
        { medal: 'ouro', at: null },
      ],
    },
    { id: 'embalo', secret: false, steps: [{ medal: 'bronze', at: null }] },
    { secret: true },
    { id: 'dois-raios', secret: true, steps: [{ medal: 'ouro', at: null }] },
  ],
  ...extra,
});

export const profileOf = (extra: Partial<FriendProfile> = {}): FriendProfile => ({
  nickname: 'Caio',
  level: 24,
  worn: { frame: 'moldura-casa', title: 'titulo-lenda-de-cordel' },
  look: { deck: 'egito', race: 'egipcio' },
  wins: 128,
  items: ['moldura-casa', 'moldura-eclipse', 'titulo-lenda-de-cordel'],
  medals: {
    won: 4,
    total: 8,
    hidden: 1,
    list: [
      { id: 'estreia', steps: [{ medal: 'bronze', at: '2026-12-27T12:00:00+00:00' }] },
      { id: 'primeiro-riso', steps: [{ medal: 'bronze', at: '2026-12-28T12:00:00+00:00' }] },
      {
        id: 'riso-solto',
        steps: [
          { medal: 'bronze', at: '2026-12-29T12:00:00+00:00' },
          { medal: 'prata', at: '2026-12-30T12:00:00+00:00' },
          { medal: 'ouro', at: null },
        ],
      },
      { id: 'embalo', steps: [{ medal: 'bronze', at: null }] },
      { id: 'dois-raios', steps: [{ medal: 'ouro', at: null }] },
    ],
  },
  ...extra,
});

const AGO = (minutes: number): string => new Date(Date.now() - minutes * 60_000).toISOString();

/** O Caio chama, com a sala dele. */
export const inviteOf = (extra: Partial<Invite> = {}): Invite => ({
  id: uuid(50),
  friend: CAIO.id,
  nickname: 'Caio',
  level: 24,
  frame: 'moldura-casa',
  room: 'K7M2QX',
  host: 'Caio',
  hp: 300,
  at: AGO(0),
  ...extra,
});
export const fromDuda = (extra: Partial<Invite> = {}): Invite =>
  inviteOf({ id: uuid(51), friend: DUDA.id, nickname: 'Duda', level: 7, frame: null, room: 'H7K2QP', host: 'Duda', hp: 500, at: AGO(6), ...extra });

/** O que a pessoa mandou ao Caio. */
export const sentInvite = (extra: Partial<SentInvite> = {}): SentInvite => ({
  id: uuid(60),
  friend: CAIO.id,
  nickname: 'Caio',
  level: 24,
  frame: 'moldura-casa',
  room: 'B8N3RY',
  hp: 300,
  at: AGO(120),
  accepted: false,
  seen: false,
  ...extra,
});

export const newsOf = (extra: Partial<News> = {}): News => ({ requests: 0, invites: [], mine: [], ...extra });
