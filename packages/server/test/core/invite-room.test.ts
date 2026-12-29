import { describe, expect, it } from 'vitest';
import { TIMERS } from '../../src/core/timers.ts';
import { CODE, Harness } from './harness.ts';

// A sala por link espera o amigo por 24 h (convite, §3.2). Antes, sumia 30 min depois que o último saía, e o link mandado morria junto.

const MINUTE = 60_000;
const expiry = (h: Harness, kind: 'idleExpiry' | 'hardExpiry'): number | undefined =>
  h.core.record?.agenda.find((item) => item.kind === kind)?.at;

/** Ana criou, abriu a sala, mandou o link e fechou o jogo. */
async function sentAndLeft(): Promise<Harness> {
  const h = new Harness();
  const ana = await h.create('Ana');
  const p1 = h.open();
  await h.send(p1, h.hello(ana.token));
  h.advance(MINUTE);
  h.close(p1);
  return h;
}

describe('a sala por link espera o amigo', () => {
  it('com quem convidou fora, dura até 24 h da criação', async () => {
    const h = await sentAndLeft();
    const { createdAt } = h.core.record!;
    h.advance(createdAt + TIMERS.hardExpiryMs - h.now - 1);
    expect(h.core.info()).toMatchObject({ status: 'LOBBY', nicknames: ['Ana'], full: false });
    h.advance(1);
    expect(h.deleted).toBe(true);
  });

  it('sem ninguém sentado, volta aos 30 min: não há mais quem convide', async () => {
    const h = new Harness();
    const ana = await h.create('Ana');
    const p1 = h.open();
    await h.send(p1, h.hello(ana.token));
    await h.send(p1, { t: 'leave' });
    expect(expiry(h, 'idleExpiry')).toBe(h.now + TIMERS.idleExpiryMs);
  });

  it('largada na última hora, a partida não morre no meio: o teto conta de novo a partir dela', async () => {
    const { h, p1, p2 } = await Harness.lobby();
    h.advance(TIMERS.hardExpiryMs - 10 * MINUTE);
    await h.send(p1, { t: 'ready', ready: true });
    await h.send(p2, { t: 'ready', ready: true });
    expect(h.core.record!.status).toBe('PLAYING');
    expect(expiry(h, 'hardExpiry')).toBe(h.now + TIMERS.hardExpiryMs);
  });

  it('quem fica perde o pronto quando o outro sai: o próximo que chegar não larga a partida sozinho', async () => {
    const { h, p1, p2 } = await Harness.lobby();
    await h.send(p1, { t: 'ready', ready: true });
    await h.send(p2, { t: 'leave' });
    expect(h.messages(p1, 'room').at(-1)!.seats).toMatchObject([{ playerId: 'p1', ready: false }]);
    const caio = await h.join('Caio');
    const next = h.open();
    await h.send(next, h.hello(caio.token));
    await h.send(next, { t: 'ready', ready: true });
    expect(h.core.record!.status).toBe('LOBBY');
  });

  it('a revanche não renova o teto', async () => {
    const { h, p1, p2 } = await Harness.playing();
    const limit = expiry(h, 'hardExpiry');
    h.now += 10 * MINUTE;
    await h.send(p1, { t: 'concede', id: 'fim' });
    await h.send(p1, { t: 'rematch', want: true });
    await h.send(p2, { t: 'rematch', want: true });
    expect(h.core.record!.gameNo).toBe(2);
    expect(expiry(h, 'hardExpiry')).toBe(limit);
  });

  it('terminada a partida, a sala vazia some em 30 min', async () => {
    const { h, p1, p2 } = await Harness.playing();
    await h.send(p1, { t: 'concede', id: 'fim' });
    h.close(p1);
    h.close(p2);
    expect(expiry(h, 'idleExpiry')).toBe(h.now + TIMERS.idleExpiryMs);
  });

  it('a sala da busca não ganha as 24 h', async () => {
    const { h } = await Harness.matched();
    expect(expiry(h, 'idleExpiry')).toBe(h.now + TIMERS.idleExpiryMs);
  });
});

describe('o que a sala diz ao log', () => {
  it('a da busca se identifica ao nascer; a por link, não', async () => {
    const { h } = await Harness.matched();
    expect(h.logs).toEqual([
      { evt: 'room.created', code: CODE, playerId: 'p1', origin: 'QUEUE' },
      { evt: 'room.joined', code: CODE, playerId: 'p2', origin: 'QUEUE' },
    ]);
    const link = await Harness.lobby();
    expect(link.h.logs).toEqual([
      { evt: 'room.created', code: CODE, playerId: 'p1' },
      { evt: 'room.joined', code: CODE, playerId: 'p2' },
    ]);
  });
});
