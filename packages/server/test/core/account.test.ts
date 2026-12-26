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
    h.apply(h.core.setCard('p1', MARIA, { level: 7, nickname: 'Mariazinha' }, h.sockets, h.now));
    h.apply(h.core.setCard('p2', JOAO, { level: 1, nickname: null }, h.sockets, h.now));
    await h.playToEnd();
    for (const sock of [p1, p2]) await h.send(sock, { t: 'rematch', want: true });
    expect(h.core.record).toMatchObject({ status: 'PLAYING', gameNo: 2 });
    expect(accounts(h.core.record)).toEqual([MARIA, JOAO]);

    const seen = JSON.stringify([h.sent, h.closed, h.logs, h.core.info(), made.value]);
    expect(h.messages(p1, 'replay')).toHaveLength(1);
    for (const account of [MARIA, JOAO]) expect(seen).not.toContain(account);
  });
});

/** O que o banco diz de quem sentou: o nível e o apelido oficial (progressão, E2). Chega quando chegar. */
describe('o cartão da cadeira', () => {
  /** Maria e João na sala, os dois com conta, os sockets abertos e ainda no lobby. */
  async function lobby(): Promise<{ h: Harness; p1: FakeSocket; p2: FakeSocket }> {
    const h = new Harness('cartao');
    const maria = await h.create('Maria', undefined, undefined, MARIA);
    const joao = await h.join('João', undefined, JOAO);
    return { h, p1: await sit(h, maria.token), p2: await sit(h, joao.token) };
  }
  async function playing(): Promise<{ h: Harness; p1: FakeSocket; p2: FakeSocket }> {
    const room = await lobby();
    for (const sock of [room.p1, room.p2]) await room.h.send(sock, { t: 'ready', ready: true });
    expect(room.h.core.record!.status).toBe('PLAYING');
    return room;
  }
  const card = (h: Harness, seat: 'p1' | 'p2', account: string, level: number | null, nickname: string | null = null): void =>
    h.apply(h.core.setCard(seat, account, { level, nickname }, h.sockets, h.now));
  const seats = (h: Harness, sock: FakeSocket) => h.messages(sock, 'room').at(-1)!.seats;

  it('grava e avisa os dois, com a partida já correndo', async () => {
    const { h, p1, p2 } = await playing();
    const [persisted, before] = [h.persisted, h.messages(p1, 'room').length];
    card(h, 'p2', JOAO, 12, 'Joãozinho');
    expect(h.persisted).toBe(persisted + 1);
    expect(h.messages(p1, 'room')).toHaveLength(before + 1);
    for (const sock of [p1, p2]) {
      expect(seats(h, sock)[1]).toMatchObject({ nickname: 'Joãozinho', level: 12 });
      expect(seats(h, sock)[0]).not.toHaveProperty('level');
    }
  });

  it('no lobby o nível fica escondido: ninguém recusa adversário forte. Na largada ele aparece', async () => {
    const { h, p1, p2 } = await lobby();
    card(h, 'p1', MARIA, 40);
    expect(h.core.record!.seats[0]!.level).toBe(40);
    expect(seats(h, p2)[0]).not.toHaveProperty('level');
    for (const sock of [p1, p2]) await h.send(sock, { t: 'ready', ready: true });
    expect(seats(h, p2)[0]).toMatchObject({ level: 40 });
  });

  it('sem apelido oficial, vale o digitado; um que não tem a forma certa também não entra', async () => {
    const { h, p1 } = await playing();
    card(h, 'p1', MARIA, 3);
    expect(seats(h, p1)[0]).toMatchObject({ nickname: 'Maria', level: 3 });
    card(h, 'p1', MARIA, 3, 'x'.repeat(21));
    expect(seats(h, p1)[0]).toMatchObject({ nickname: 'Maria', level: 3 });
  });

  it('com o XP desligado (sem nível), nada muda nem é mandado', async () => {
    const { h } = await playing();
    const [persisted, sent] = [h.persisted, h.sent.length];
    card(h, 'p1', MARIA, null);
    expect([h.persisted, h.sent.length]).toEqual([persisted, sent]);
    expect(h.core.record!.seats[0]).not.toHaveProperty('level');
  });

  it('quem saiu do lobby não deixa o cartão para quem sentou no lugar', async () => {
    const { h, p2 } = await lobby();
    await h.send(p2, { t: 'leave' });
    await h.join('Bia');
    card(h, 'p2', JOAO, 30, 'Joãozinho');
    expect(h.core.record!.seats[1]).toMatchObject({ nickname: 'Bia' });
    expect(h.core.record!.seats[1]).not.toHaveProperty('level');
  });

  it('o nível continua na revanche', async () => {
    const { h, p1, p2 } = await playing();
    card(h, 'p1', MARIA, 9);
    await h.playToEnd();
    for (const sock of [p1, p2]) await h.send(sock, { t: 'rematch', want: true });
    expect(h.core.record).toMatchObject({ status: 'PLAYING', gameNo: 2 });
    expect(seats(h, p2)[0]).toMatchObject({ level: 9 });
  });

  it('o relógio da sala não muda, com o cartão aceito ou ignorado', async () => {
    const { h } = await playing();
    const alarm = h.alarm;
    expect(alarm).not.toBeNull();
    card(h, 'p1', MARIA, 9);
    expect(h.alarm).toBe(alarm);
    card(h, 'p1', JOAO, 9);
    expect(h.alarm).toBe(alarm);
    expect(h.core.record!.seats[0]!.level).toBe(9);
  });

  it('sala que já acabou: nada', () => {
    const effects = new Harness().core.setCard('p1', MARIA, { level: 9, nickname: null }, [], 1);
    expect(effects).toMatchObject({ persist: false, send: [], alarm: null });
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
