import { env, evictAllDurableObjects, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it } from 'vitest';
import { hourKey } from '../../src/core/queue-stats.ts';
import type { RoomRecord } from '../../src/core/types.ts';
import { handle } from '../../src/worker/router.ts';
import { get, makeRoom, open, openQueue, uniqueIp } from './helpers.ts';
import type { QueueTestSocket, TestSocket } from './helpers.ts';

const queue = () => env.QUEUE.getByName('casual');

const opened: QueueTestSocket[] = [];

async function enterQueue(nickname: string, headers?: Record<string, string>, cf?: Record<string, string>): Promise<QueueTestSocket> {
  const socket = await openQueue(headers, cf);
  opened.push(socket);
  socket.enter(nickname);
  await socket.waitFor(() => socket.messages.length > 0, 'resposta ao enter');
  return socket;
}

/** Ana e Bia pareadas e confirmadas: devolve o assento de cada uma. */
async function matched() {
  const ana = await enterQueue('Ana');
  const bia = await enterQueue('Bia');
  await ana.confirm();
  await bia.confirm();
  return { ana: await ana.next('seat'), bia: await bia.next('seat'), sockets: [ana, bia] };
}

async function sit(seat: { code: string; token: string }): Promise<TestSocket> {
  const socket = await open(seat.code);
  await socket.hello(seat.token);
  return socket;
}

async function counts(): Promise<Record<string, number>> {
  const rows = await queue().stats(1);
  return Object.fromEntries(rows.map(({ metric, n }) => [metric, n]));
}

async function until(check: () => Promise<boolean>, what: string): Promise<void> {
  const deadline = Date.now() + 4_000;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`esperei por: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

// A fila é um objeto só: um socket que sobra parearia com o teste seguinte, e o contador dele somaria.
afterEach(async () => {
  for (const socket of opened.splice(0)) if (!socket.closed) socket.ws.close(1000);
  await until(
    () => runInDurableObject(queue(), (_instance, state) => state.getWebSockets().every((ws) => ws.readyState !== WebSocket.READY_STATE_OPEN)),
    'a fila esvaziar',
  );
  await runInDurableObject(queue(), (_instance, state) => void state.storage.sql.exec('DELETE FROM stats'));
});

describe('da busca à mesa', () => {
  it('a sala por link soma nos contadores dela, sem passar pela fila', async () => {
    await makeRoom();
    await until(async () => (await counts()).invite_joined === 1, 'contador invite_joined');
    expect(await counts()).toEqual({ invite_created: 1, invite_joined: 1 });
  });

  it('dois desconhecidos chegam à mesa; os contadores somam a busca, a partida e a revanche', async () => {
    const seats = await matched();
    expect(seats.ana).toMatchObject({ playerId: 'p1' });
    expect(seats.bia).toMatchObject({ playerId: 'p2', code: seats.ana.code });
    for (const socket of seats.sockets) expect(await socket.waitClosed()).toMatchObject({ code: 1000 });

    const p1 = await sit(seats.ana);
    const p2 = await sit(seats.bia);
    for (const socket of [p1, p2]) {
      await socket.waitFor(() => socket.state, 'state');
      expect(socket.room).toMatchObject({ status: 'PLAYING', origin: 'QUEUE', chat: true });
    }
    await until(async () => (await counts()).started === 1, 'contador started');
    expect(await counts()).toEqual({ search: 2, pair: 1, paired_lt10: 2, room: 1, started: 1 });

    p1.send({ t: 'concede', id: 'desisto' });
    await p2.waitFor(() => p2.room?.status === 'FINISHED', 'fim da partida');
    p1.send({ t: 'rematch', want: true });
    p2.send({ t: 'rematch', want: true });
    await p1.waitFor(() => p1.room?.gameNo === 2 && p1.room.status === 'PLAYING', 'revanche');
    await until(async () => (await counts()).rematch === 1, 'contador rematch');
    expect(await counts()).toMatchObject({ started: 1, rematch: 1, ended_CONCEDE: 1 });

    p1.send({ t: 'concede', id: 'desisto-2' });
    await p2.waitFor(() => p2.room?.status === 'FINISHED' && p2.room.gameNo === 2, 'fim da revanche');
    expect(await counts()).toMatchObject({ started: 1, rematch: 1, ended_CONCEDE: 1 });
  });

  it('a hibernação na espera e no par não perde nada', async () => {
    const ana = await enterQueue('Ana');
    await evictAllDurableObjects();
    const bia = await enterQueue('Bia');
    expect((await ana.next('found')).opponent).toEqual({ nickname: 'Bia' });
    await evictAllDurableObjects();
    await ana.confirm();
    await evictAllDurableObjects();
    await bia.confirm();
    expect((await ana.next('seat')).code).toBe((await bia.next('seat')).code);
  });

  it('ping recebe pong sem acordar a fila', async () => {
    const ana = await enterQueue('Ana');
    ana.send('ping');
    await ana.waitFor(() => ana.pongs > 0, 'pong');
    expect(ana.of('waiting')).toHaveLength(1);
  });

  it('o prazo de confirmação vence pelo alarme', async () => {
    const ana = await enterQueue('Ana');
    const bia = await enterQueue('Bia');
    await ana.next('found');
    await runInDurableObject(queue(), (_instance, state) => {
      for (const ws of state.getWebSockets()) {
        const attachment = ws.deserializeAttachment() as { entry: { match: { deadlineAt: number } | null } | null };
        if (attachment.entry?.match) attachment.entry.match.deadlineAt = Date.now() - 1;
        ws.serializeAttachment(attachment);
      }
    });
    expect(await runDurableObjectAlarm(queue())).toBe(true);
    for (const socket of [ana, bia]) {
      expect(await socket.next('ended')).toEqual({ t: 'ended', reason: 'NO_ANSWER' });
      expect(await socket.waitClosed()).toMatchObject({ code: 1000 });
    }
  });

  it('socket que nunca manda enter tem prazo no alarme', async () => {
    opened.push(await openQueue());
    const alarm = await runInDurableObject(queue(), (_instance, state) => state.storage.getAlarm());
    expect(alarm! - Date.now()).toBeGreaterThan(5_000);
    expect(alarm! - Date.now()).toBeLessThanOrEqual(10_000);
  });

  it('um só entra na sala: ela fecha com 4010', async () => {
    const { ana } = await matched();
    const p1 = await sit(ana);
    const room = env.ROOMS.getByName(ana.code);
    await runInDurableObject(room, (_instance, state) => {
      const record = state.storage.kv.get<Record<string, unknown>>('room') as unknown as RoomRecord;
      record.agenda = record.agenda.map((item) => (item.kind === 'arrival' ? { ...item, at: Date.now() - 1 } : item));
      state.storage.kv.put('room', record);
    });
    await evictAllDurableObjects();
    expect(await runDurableObjectAlarm(room)).toBe(true);
    expect(await p1.waitClosed()).toMatchObject({ code: 4010 });
    expect((await get(`/api/rooms/${ana.code}`)).status).toBe(404);
  });
});

describe('localidade', () => {
  const cf = { country: 'BR', region: 'Bahia', regionCode: 'BA', city: 'Salvador' };

  it('o oponente vê o país e o estado, nunca a cidade; a sala não os guarda', async () => {
    const ana = await enterQueue('Ana', {}, cf);
    const bia = await enterQueue('Bia');
    expect((await bia.next('found')).opponent).toEqual({ nickname: 'Ana', place: { country: 'BR', region: 'Bahia', regionCode: 'BA' } });
    await ana.confirm();
    await bia.confirm();
    const { code } = await ana.next('seat');
    const stored = await runInDurableObject(env.ROOMS.getByName(code), (_instance, state) =>
      JSON.stringify([...state.storage.kv.list()]),
    );
    expect(stored).toContain('Ana');
    expect(stored).not.toMatch(/Bahia|place/);
  });

  it('a localidade forjada no cabeçalho é ignorada, com e sem a de verdade', async () => {
    const forged = { 'x-coringa-place': encodeURIComponent(JSON.stringify({ country: 'ZZ' })) };
    await enterQueue('Ana', forged);
    const bia = await enterQueue('Bia', forged, cf);
    const found = await bia.next('found');
    expect(found.opponent).toEqual({ nickname: 'Ana' });
    expect(found.me.place?.country).toBe('BR');
  });
});

describe('recusas', () => {
  it('sem Upgrade, 426; origem de outro site, 4003; outro método, 404', async () => {
    expect((await get('/api/queue/ws')).status).toBe(426);
    const foreign = await openQueue({ Origin: 'https://evil.example' });
    expect(await foreign.waitClosed()).toMatchObject({ code: 4003 });
    const posted = await handle(new Request('https://x/api/queue/ws', { method: 'POST' }), env);
    expect(posted.status).toBe(404);
  });

  it('a partir da 21ª conexão do mesmo IP no minuto, 4029', async () => {
    const ip = uniqueIp();
    for (let i = 0; i < 40; i += 1) {
      // De outra origem para não encher a fila: o limite vem antes dela.
      const socket = await openQueue({ 'cf-connecting-ip': ip, Origin: 'https://evil.example' });
      if ((await socket.waitClosed()).code === 4029) {
        expect(i).toBeGreaterThanOrEqual(20);
        return;
      }
    }
    throw new Error('o limite nunca estourou');
  });

  it('teto do dia: 80 salas hoje barram; 80 ontem não', async () => {
    const seed = (at: number) =>
      runInDurableObject(queue(), (_instance, state) => {
        state.storage.sql.exec('DELETE FROM stats');
        state.storage.sql.exec("INSERT INTO stats (hour, metric, n) VALUES (?, 'room', 80)", hourKey(at));
      });
    await seed(Date.now() - 86_400_000);
    expect((await enterQueue('Ana')).messages[0]).toMatchObject({ t: 'waiting' });
    await seed(Date.now());
    expect((await enterQueue('Bia')).messages[0]).toEqual({ t: 'ended', reason: 'DAY_LIMIT' });
  });
});

describe('contadores por HTTP', () => {
  const ask = (headers: Record<string, string>, secret?: string, query = '?days=1'): Promise<Response> =>
    handle(
      new Request(`https://x/api/queue/stats${query}`, { headers: { 'cf-connecting-ip': uniqueIp(), ...headers } }),
      (secret === undefined ? env : { ...env, STATS_TOKEN: secret }) as Env,
    );

  it('sem o segredo configurado ou sem o token certo, 404', async () => {
    expect((await ask({ Authorization: 'Bearer ' })).status).toBe(404);
    expect((await ask({ Authorization: 'Bearer undefined' })).status).toBe(404);
    expect((await ask({ Authorization: 'Bearer ' }, '')).status).toBe(404);
    expect((await ask({}, 'segredo-de-teste')).status).toBe(404);
    expect((await ask({ Authorization: 'Bearer outro' }, 'segredo-de-teste')).status).toBe(404);
  });

  it('com o token certo, as linhas; dias fora de 1 a 60, 400', async () => {
    await enterQueue('Ana');
    const auth = { Authorization: 'Bearer segredo-de-teste' };
    const res = await ask(auth, 'segredo-de-teste');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([{ hour: hourKey(Date.now()), metric: 'search', n: 1 }]);
    for (const query of ['?days=0', '?days=61', '?days=1.5', '?days=x', '']) {
      expect((await ask(auth, 'segredo-de-teste', query)).status).toBe(400);
    }
  });

  it('apaga as linhas com mais de 90 dias na gravação seguinte', async () => {
    await runInDurableObject(queue(), (_instance, state) => {
      for (const days of [89, 92]) {
        state.storage.sql.exec("INSERT INTO stats (hour, metric, n) VALUES (?, 'pair', 1)", hourKey(Date.now() - days * 86_400_000));
      }
    });
    await evictAllDurableObjects();
    await enterQueue('Ana');
    const left = await runInDurableObject(queue(), (_instance, state) =>
      state.storage.sql.exec("SELECT COUNT(*) AS n FROM stats WHERE metric = 'pair'").one().n,
    );
    expect(left).toBe(1);
  });
});
