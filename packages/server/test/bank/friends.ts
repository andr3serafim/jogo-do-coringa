import { expect } from 'vitest';
import type { Bank } from './bank.ts';

export interface Person {
  nickname: string;
  level: number | null;
}
export interface FriendList {
  code: string | null;
  asked: boolean;
  doors: { nickname: boolean; queue: boolean };
  limit: number;
  friends: (Person & { id: string; frame: string | null })[];
  received: (Person & { id: string; origin: string; at: string })[];
  sent: (Person & { id: string; at: string })[];
  barred: (Person & { id: string })[];
}
export interface Found {
  result: string;
  id: string | null;
  person: Person | null;
}
/** Um convite que chegou e espera resposta. `friend` é o id da amizade. */
export interface Invite extends Person {
  id: string;
  friend: string;
  frame: string | null;
  room: string;
  host: string;
  hp: number;
  at: string;
}
export interface SentInvite extends Omit<Invite, 'host'> {
  accepted: boolean;
  seen: boolean;
}
export interface News {
  requests: number;
  invites: Invite[];
  mine: SentInvite[];
}
/** O que as funções do convite devolvem. */
export interface InviteAnswer {
  result: string;
  news: News;
}
/** O que toda função que escreve devolve: o que aconteceu e a lista como ficou. */
export interface Answer {
  result: string;
  friends: FriendList;
}

/** Os amigos de um banco de teste, pela porta da web. */
export class Friends {
  readonly bank: Bank;
  /** Todas as contas criadas aqui: o identificador de nenhuma pode sair do banco. */
  readonly #accounts: string[] = [];

  constructor(bank: Bank) {
    this.bank = bank;
  }

  /** Uma conta, com o apelido que ela reservou, se há. */
  async person(nickname?: string): Promise<string> {
    const id = await this.bank.account();
    this.#accounts.push(id);
    if (nickname !== undefined) await this.name(id, nickname);
    return id;
  }

  async name(account: string, nickname: string): Promise<void> {
    const { rows, code } = await this.bank.as<{ out: { ok: boolean } }>('service_role', 'select public.claim_nickname($1, $2) as out', [account, nickname]);
    if (code !== undefined || !rows[0]!.out.ok) throw new Error(`claim_nickname: ${code ?? JSON.stringify(rows)}`);
  }

  /** Chama uma função pública como a web o faz; a recusa vira o código do erro. Nenhuma resposta pode trazer o identificador de uma conta. */
  async call<T>(account: string, sql: string, params: unknown[] = []): Promise<T> {
    const { rows, code } = await this.bank.as<{ out: T }>('authenticated', `select public.${sql} as out`, params, account);
    if (code !== undefined) throw new Error(code);
    const text = JSON.stringify(rows);
    for (const id of this.#accounts) expect(text).not.toContain(id);
    return rows[0]!.out;
  }

  list(account: string): Promise<FriendList> {
    return this.call(account, 'my_friends()');
  }

  async code(account: string): Promise<string> {
    return (await this.list(account)).code!;
  }

  doors(account: string, nickname: boolean, queue: boolean): Promise<Answer> {
    return this.call(account, 'set_doors($1, $2)', [nickname, queue]);
  }

  find(account: string, handle: string | null): Promise<Found> {
    return this.call(account, 'find_friend($1)', [handle]);
  }

  ask(account: string, handle: string): Promise<Answer> {
    return this.call(account, 'ask_friend($1)', [handle]);
  }

  answer(account: string, request: string | null, accept: boolean): Promise<Answer> {
    return this.call(account, 'answer_friend($1, $2)', [request, accept]);
  }

  cancel(account: string, request: string): Promise<Answer> {
    return this.call(account, 'cancel_request($1)', [request]);
  }

  remove(account: string, friendship: string): Promise<Answer> {
    return this.call(account, 'remove_friend($1)', [friendship]);
  }

  bar(account: string, id: string): Promise<Answer> {
    return this.call(account, 'bar_friend($1)', [id]);
  }

  unbar(account: string, id: string): Promise<Answer> {
    return this.call(account, 'unbar($1)', [id]);
  }

  news(account: string): Promise<News> {
    return this.call(account, 'friend_news()');
  }

  invite(account: string, friendship: string | null, room: string | null = 'K7M2QX', hp: number | null = 300): Promise<InviteAnswer> {
    return this.call(account, 'invite_friend($1, $2, $3)', [friendship, room, hp]);
  }

  accept(account: string, invite: string | null): Promise<InviteAnswer> {
    return this.call(account, 'accept_invite($1)', [invite]);
  }

  dismiss(account: string, invite: string | null): Promise<InviteAnswer> {
    return this.call(account, 'dismiss_invite($1)', [invite]);
  }

  undo(account: string, invite: string | null): Promise<InviteAnswer> {
    return this.call(account, 'undo_invite($1)', [invite]);
  }

  /** Enche a lista de uma conta, sem passar pelos pedidos. */
  async crowd(account: string, size: number): Promise<void> {
    await this.bank.query(
      `with people as (insert into auth.users (id) select gen_random_uuid() from generate_series(1, $2::integer) returning id)
       insert into private.friendships (id, low, high) select gen_random_uuid(), least(p.id, $1::uuid), greatest(p.id, $1::uuid) from people as p`,
      [account, size],
    );
  }

  /** O tempo passa para tudo o que é dos amigos: as horas guardadas ficam mais velhas. */
  async pass(days: number): Promise<void> {
    await this.bank.query(
      `update private.friend_requests set sent_at = sent_at - make_interval(days => $1), refused_at = refused_at - make_interval(days => $1),
         cancelled_at = cancelled_at - make_interval(days => $1)`,
      [days],
    );
    await this.bank.query('update private.profiles set friend_day = friend_day - $1::integer', [days]);
  }
}
