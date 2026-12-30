import { env, runInDurableObject } from 'cloudflare:test';
import { PROTOCOL_VERSION } from '@coringa/protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import type { RoomRecord } from '../../src/core/types.ts';
import { handle } from '../../src/worker/router.ts';
import { JOAO, MARIA, newSigner } from '../core/login-kit.ts';
import { open, openQueue, post, rpcOf, startGame, uniqueIp } from './helpers.ts';
import type { QueueTestSocket } from './helpers.ts';

/** A conta bloqueada (painel, §4.2): não cria, não entra, não busca e não troca de apelido. O banco que não responde deixa jogar. */

const signer = await newSigner('chave-de-teste', undefined, (env as unknown as { TEST_SIGNER: string }).TEST_SIGNER);
const login = (account: string): Promise<string> => signer.sign(account, Date.now());
const bearer = async (account: string): Promise<Record<string, string>> => ({ authorization: `Bearer ${await login(account)}` });

type Answer = (init: RequestInit) => Response | Promise<Response>;
const hanging: Answer = (init) => new Promise((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(new Error('abortou'))));

/** Quem está bloqueado. `answer` troca a resposta de `is_blocked` inteira. */
let blocked: Set<string>;
let answer: Answer | null;
let fetched: MockInstance<typeof fetch>;
let logs: MockInstance<typeof console.log>;

beforeEach(() => {
  blocked = new Set();
  answer = null;
  logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  fetched = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const { account, nickname } = JSON.parse(String(init!.body)) as { account: string; nickname?: string };
    switch (rpcOf(url)) {
      case 'is_blocked':
        return answer ? answer(init!) : Response.json(blocked.has(account));
      case 'claim_nickname':
        return Response.json({ ok: true, nickname });
      case 'seat_card':
        return Response.json({ level: null, nickname: null });
      default:
        return new Response(null, { status: 204 });
    }
  });
});

afterEach(() => {
  const lines = logs.mock.calls.map((call) => String(call[0])).join('\n');
  vi.restoreAllMocks();
  vi.useRealTimers();
  for (const account of [MARIA, JOAO]) expect(lines).not.toContain(account);
});

const asked = (fn: string): number => fetched.mock.calls.filter(([url]) => rpcOf(url) === fn).length;
const failures = (): object[] =>
  logs.mock.calls.map(([line]) => JSON.parse(String(line)) as { evt: string }).filter((line) => line.evt === 'bank.failed');
const seatsOf = async (code: string): Promise<RoomRecord['seats']> =>
  (await runInDurableObject(env.ROOMS.getByName(code), (_instance, state) => state.storage.kv.get<Pick<RoomRecord, 'seats'>>('room')))!.seats;
const refusal = async (res: Response) => [res.status, await res.json()];
const REFUSED = [403, { error: 'ACCOUNT_BLOCKED', message: 'esta conta está bloqueada' }];

describe('criar, entrar e trocar de apelido', () => {
  it('bloqueada, não cria: 403, sem nenhuma sala tocada', async () => {
    blocked.add(MARIA);
    const getByName = vi.fn();
    const headers = { ...(await bearer(MARIA)), 'content-type': 'application/json', 'cf-connecting-ip': uniqueIp() };
    const request = new Request('https://x/api/rooms', { method: 'POST', headers, body: JSON.stringify({ nickname: 'Maria' }) });
    expect(await refusal(await handle(request, { ...env, ROOMS: { getByName } } as unknown as Env))).toEqual(REFUSED);
    expect(getByName).not.toHaveBeenCalled();
  });

  it('bloqueada, não entra: 403, e a cadeira segue livre para outra pessoa', async () => {
    blocked.add(JOAO);
    const created = (await (await post('/api/rooms', { nickname: 'Ana' })).json()) as { code: string };
    const path = `/api/rooms/${created.code}/join`;
    expect(await refusal(await post(path, { nickname: 'João' }, undefined, await bearer(JOAO)))).toEqual(REFUSED);
    expect(await seatsOf(created.code)).toHaveLength(1);
    expect((await post(path, { nickname: 'Bia' }, undefined, await bearer(MARIA))).status).toBe(200);
  });

  it('bloqueada, não troca de apelido: 403, e o banco nem recebe o pedido', async () => {
    blocked.add(MARIA);
    expect(await refusal(await post('/api/nickname', { nickname: 'Mariazinha' }, undefined, await bearer(MARIA)))).toEqual(REFUSED);
    expect(asked('claim_nickname')).toBe(0);
  });

  it('quem não está bloqueado cria, entra e troca de apelido, com uma pergunta por pedido', async () => {
    const created = await post('/api/rooms', { nickname: 'Maria' }, undefined, await bearer(MARIA));
    expect(created.status).toBe(201);
    const { code } = (await created.json()) as { code: string };
    expect((await post(`/api/rooms/${code}/join`, { nickname: 'João' }, undefined, await bearer(JOAO))).status).toBe(200);
    expect((await post('/api/nickname', { nickname: 'Mariazinha' }, undefined, await bearer(MARIA))).status).toBe(200);
    expect(asked('is_blocked')).toBe(3);
    expect(failures()).toEqual([]);
  });

  it('o convidado e o login vencido jogam, e ninguém pergunta por eles', async () => {
    const expired = { authorization: `Bearer ${await signer.sign(MARIA, Date.now() - 7_200_000)}` };
    for (const headers of [{}, expired]) expect((await post('/api/rooms', { nickname: 'Maria' }, undefined, headers)).status).toBe(201);
    expect(asked('is_blocked')).toBe(0);
  });
});

describe('o banco que não responde deixa jogar', () => {
  it.each<[string, Answer, object]>([
    ['recusando', () => Response.json({ code: '57014', message: MARIA }, { status: 500 }), { status: 500, reason: '57014' }],
    ['fora do ar', () => Promise.reject(new Error(`sem rota para ${MARIA}`)), { status: 0, reason: 'NETWORK' }],
    ['respondendo outra coisa', () => Response.json({ blocked: true }), { status: 200, reason: 'BAD_REPLY' }],
    ['respondendo nada', () => new Response(null, { status: 204 }), { status: 204, reason: 'BAD_REPLY' }],
  ])('%s: a sala nasce, e só o motivo vai ao log', async (_name, broken, failure) => {
    answer = broken;
    expect((await post('/api/rooms', { nickname: 'Maria' }, undefined, await bearer(MARIA))).status).toBe(201);
    expect(failures()).toEqual([{ evt: 'bank.failed', code: '', fn: 'is_blocked', ...failure }]);
  });

  it('pendurado: segue em 1 segundo', async () => {
    const headers = { ...(await bearer(MARIA)), 'content-type': 'application/json', 'cf-connecting-ip': uniqueIp() };
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    // Espera o pedido pela promessa: o `vi.waitFor` adianta o relógio falso a cada volta, e o prazo venceria antes dos 999 ms.
    const asking = new Promise<AbortSignal>((resolve) => {
      answer = (init) => {
        resolve(init.signal!);
        return hanging(init);
      };
    });
    const creating = handle(new Request('https://x/api/rooms', { method: 'POST', headers, body: JSON.stringify({ nickname: 'Maria' }) }), env);
    const signal = await asking;
    await vi.advanceTimersByTimeAsync(999);
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(signal.aborted).toBe(true);
    expect((await creating).status).toBe(201);
    expect(failures()).toEqual([{ evt: 'bank.failed', code: '', fn: 'is_blocked', status: 0, reason: 'NETWORK' }]);
  });
});

describe('a busca', () => {
  const opened: QueueTestSocket[] = [];
  const queueSocket = async (): Promise<QueueTestSocket> => {
    const socket = await openQueue();
    opened.push(socket);
    return socket;
  };
  const stats = async (): Promise<Record<string, number>> =>
    Object.fromEntries((await env.QUEUE.getByName('casual').stats(1)).map(({ metric, n }) => [metric, n]));

  // A fila é uma só: um socket esquecido pareia com o teste seguinte.
  afterEach(async () => {
    for (const socket of opened.splice(0)) if (!socket.closed) socket.ws.close(1000);
    await runInDurableObject(env.QUEUE.getByName('casual'), async (_instance, state) => {
      while (state.getWebSockets().some((ws) => ws.readyState === WebSocket.READY_STATE_OPEN)) await new Promise((resolve) => setTimeout(resolve, 10));
      state.storage.sql.exec('DELETE FROM stats');
    });
  });

  it('bloqueada: a busca termina na hora, e não conta como busca', async () => {
    blocked.add(MARIA);
    const maria = await queueSocket();
    maria.enter('Maria', await login(MARIA));
    expect(await maria.next('ended')).toEqual({ t: 'ended', reason: 'ACCOUNT_BLOCKED' });
    expect(await maria.waitClosed()).toMatchObject({ code: 1000 });
    expect(maria.of('waiting')).toEqual([]);
    // As salas por link dos outros testes deste arquivo contam à parte (`invite_`).
    expect(Object.keys(await stats()).filter((metric) => !metric.startsWith('invite_'))).toEqual([]);
  });

  it('com o banco pendurado para uma pessoa, as outras entram e acham par sem esperar por ela', async () => {
    answer = hanging;
    const maria = await queueSocket();
    maria.enter('Maria', await login(MARIA));
    await vi.waitFor(() => expect(asked('is_blocked')).toBe(1));
    const [ana, bia] = [await queueSocket(), await queueSocket()];
    ana.enter('Ana');
    bia.enter('Bia');
    await Promise.all([ana.next('found'), bia.next('found')]);
    expect(maria.messages).toEqual([]);
    await maria.next('waiting');
  });

  it('o protocolo velho fecha como sempre, também para ela', async () => {
    blocked.add(MARIA);
    const maria = await queueSocket();
    maria.send({ t: 'enter', protocol: PROTOCOL_VERSION - 1, nickname: 'Maria', browser: 'navegador-de-teste-velho', fresh: true, login: await login(MARIA) });
    expect(await maria.waitClosed()).toMatchObject({ code: 4001 });
    expect(maria.messages).toEqual([]);
  });
});

describe('quem já estava sentado', () => {
  it('termina a partida: reconecta com o token e joga', async () => {
    const { room, p1 } = await startGame({ p1: await login(MARIA), p2: await login(JOAO) });
    blocked.add(MARIA);
    p1.ws.close(1000);
    const back = await open(room.code);
    await back.hello(room.tokens.p1);
    const state = await back.waitFor(() => back.state, 'state de volta');
    if (state.view.self.pending.length > 0) expect(await back.act(back.equip())).toMatchObject({ ok: true });
    expect(asked('is_blocked')).toBe(2);
  });

  it('a sala que ela já tinha aceita quem chega depois', async () => {
    const { code } = (await (await post('/api/rooms', { nickname: 'Maria' }, undefined, await bearer(MARIA))).json()) as { code: string };
    blocked.add(MARIA);
    expect((await post(`/api/rooms/${code}/join`, { nickname: 'Bia' })).status).toBe(200);
    expect(await seatsOf(code)).toHaveLength(2);
  });
});
