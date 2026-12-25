import { PROTOCOL_VERSION } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { loginOf } from '../../src/core/queue-core.ts';
import type { RoomRecord } from '../../src/core/types.ts';
import { CODE, Harness } from './harness.ts';
import type { FakeSocket } from './harness.ts';
import { JOAO, MARIA } from './login-kit.ts';

/** A conta de cada um na cadeira (progressão, E1): só o servidor sabe dela. */

const accounts = (record: RoomRecord | null): (string | undefined)[] => record!.seats.map((seat) => seat.account);

async function sit(h: Harness, token: string): Promise<FakeSocket> {
  const sock = h.open();
  await h.send(sock, h.hello(token));
  return sock;
}

describe('a conta na cadeira', () => {
  it('fica com quem criou e com quem entrou', async () => {
    const h = new Harness();
    await h.create('Maria', undefined, undefined, MARIA);
    await h.join('João', undefined, JOAO);
    expect(accounts(h.core.record)).toEqual([MARIA, JOAO]);
  });

  it('o convidado não tem a chave', async () => {
    const h = new Harness();
    await h.create('Maria', undefined, undefined, MARIA);
    await h.join('Bia');
    expect(h.core.record!.seats[1]).not.toHaveProperty('account');
  });

  it('vem da busca com cada um do par', async () => {
    const h = new Harness();
    h.apply((await h.core.createMatched(CODE, [{ nickname: 'Maria', account: MARIA }, { nickname: 'Bia' }], h.now)).effects);
    expect(accounts(h.core.record)).toEqual([MARIA, undefined]);
    expect(h.core.record!.seats[1]).not.toHaveProperty('account');
  });

  it('da busca à revanche, nenhuma mensagem, resposta ou linha de log a mostra', async () => {
    const h = new Harness('sigilo');
    const made = await h.core.createMatched(CODE, [{ nickname: 'Maria', account: MARIA }, { nickname: 'João', account: JOAO }], h.now);
    if (!made.ok) throw new Error(made.error);
    h.apply(made.effects);
    const p1 = await sit(h, made.value.tokens.p1);
    const p2 = await sit(h, made.value.tokens.p2);
    await h.playToEnd();
    for (const sock of [p1, p2]) await h.send(sock, { t: 'rematch', want: true });
    expect(h.core.record).toMatchObject({ status: 'PLAYING', gameNo: 2 });
    expect(accounts(h.core.record)).toEqual([MARIA, JOAO]);

    const seen = JSON.stringify([h.sent, h.closed, h.logs, h.core.info(), made.value]);
    expect(h.messages(p1, 'replay')).toHaveLength(1);
    for (const account of [MARIA, JOAO]) expect(seen).not.toContain(account);
  });
});

describe('loginOf', () => {
  const enter = { t: 'enter', protocol: PROTOCOL_VERSION, nickname: 'Maria', browser: 'navegador-de-teste-maria', fresh: true };

  it('tira o login da entrada na fila, e só dela', () => {
    expect(loginOf(JSON.stringify({ ...enter, login: 'a.b.c' }))).toBe('a.b.c');
    expect(loginOf(JSON.stringify(enter))).toBeNull();
    expect(loginOf(JSON.stringify({ t: 'confirm', match: 'm-1' }))).toBeNull();
    expect(loginOf(JSON.stringify({ ...enter, login: 7 }))).toBeNull();
    expect(loginOf('{')).toBeNull();
    expect(loginOf(new ArrayBuffer(4))).toBeNull();
  });
});
