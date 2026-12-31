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
