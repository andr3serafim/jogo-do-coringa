import { env, evictAllDurableObjects, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import type { Receipt } from '../../src/core/receipts.ts';
import { TIMERS } from '../../src/core/timers.ts';
import type { RoomRecord } from '../../src/core/types.ts';
import { deliver } from '../../src/worker/bank.ts';
import { JOAO, MARIA, newSigner } from '../core/login-kit.ts';
import { get, rpcOf, startGame } from './helpers.ts';
import type { TestSocket } from './helpers.ts';

const signer = await newSigner('chave-de-teste', undefined, (env as unknown as { TEST_SIGNER: string }).TEST_SIGNER);
const stubFor = (code: string) => env.ROOMS.getByName(code);

const up = (): Response => new Response(null, { status: 204 });
const down = (): Response => Response.json({ code: '23503', message: `Key (opponent)=(${JOAO}) is not present`, details: MARIA }, { status: 409 });

/** O banco de mentira: guarda o que aceitou e responde o que `answer` mandar. */
let answer: () => Response | Promise<Response>;
let saved: Receipt[];
let fetched: MockInstance<typeof fetch>;
let logs: MockInstance<typeof console.log>;

beforeEach(() => {
  answer = up;
  saved = [];
  logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  fetched = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    // A conta bloqueada e o cartão da cadeira são de outros testes (`blocked.test.ts`, `card.test.ts`).
    if (rpcOf(url) === 'is_blocked') return Response.json(false);
    if (rpcOf(url) === 'seat_card') return Response.json({ level: null, nickname: null });
    const { receipt } = JSON.parse(String(init!.body)) as { receipt: Receipt };
    const res = await answer();
    if (res.ok) saved.push(receipt);
    return res;
  });
});

afterEach(() => {
  // Nenhuma linha do console mostra de quem é a conta, em nenhum dos casos daqui.
  const lines = logs.mock.calls.map((call) => String(call[0])).join('\n');
  vi.restoreAllMocks();
  vi.useRealTimers();
  expect(lines).not.toContain(MARIA);
  expect(lines).not.toContain(JOAO);
});

/** As chamadas ao banco que levam recibo. */
const deliveries = () => fetched.mock.calls.filter(([url]) => String(url).endsWith('/record_receipt'));

const lines = (evt: string): object[] =>
  logs.mock.calls.map((call) => JSON.parse(String(call[0])) as { evt: string }).filter((line) => line.evt === evt);

async function play() {
  return startGame({ p1: await signer.sign(MARIA, Date.now()), p2: await signer.sign(JOAO, Date.now()) });
}

const keys = (code: string): Promise<string[]> =>
  runInDurableObject(stubFor(code), (_instance, state) => [...state.storage.kv.list()].map(([key]) => key));

const alarmOf = (code: string): Promise<number | null> => runInDurableObject(stubFor(code), (_instance, state) => state.storage.getAlarm());

const finished = (socket: TestSocket, gameNo = 1) =>
  socket.waitFor(() => socket.of('room').find((room) => room.status === 'FINISHED' && room.gameNo === gameNo), `fim da partida ${gameNo}`);

/** Adianta o relógio e dispara o alarme do objeto. */
async function later(code: string, ms: number): Promise<void> {
  vi.setSystemTime(Date.now() + ms);
  expect(await runDurableObjectAlarm(stubFor(code))).toBe(true);
}

const until = (what: () => boolean | Promise<boolean>) => vi.waitFor(async () => expect(await what()).toBe(true), { timeout: 3_000, interval: 10 });

const waiting = async (code: string): Promise<boolean> => (await keys(code)).includes('outbox');

describe('o recibo vai ao banco', () => {
  it('com o banco no ar, os dois chegam assim que a partida acaba, e nada fica esperando', async () => {
    const { room, p1, p2 } = await play();
    p1.send({ t: 'concede', id: 'c' });
    await finished(p2);
    await until(async () => saved.length === 2 && !(await waiting(room.code)));
    expect(saved.map(({ account, opponent, result, leftBy }) => [account, opponent, result, leftBy])).toEqual([
      [MARIA, JOAO, 'LOSS', 'SELF'],
      [JOAO, MARIA, 'WIN', 'OPPONENT'],
    ]);
    const [url, init] = deliveries()[0]!;
    expect(String(url)).toBe('https://contas.test/rest/v1/rpc/record_receipt');
    expect(new Headers(init!.headers).get('apikey')).toBe('segredo-de-mentira');
    // O alarme volta a ser só o da sala.
    expect(await alarmOf(room.code)).toBeGreaterThan(Date.now() + 60_000);
  });

  it.each<[string, () => Response | Promise<Response>, object]>([
    ['recusando', down, { status: 409, reason: '23503' }],
    ['com erro sem código', () => new Response('<html>', { status: 502 }), { status: 502 }],
    ['fora do ar', () => Promise.reject(new DOMException('demorou', 'TimeoutError')), { status: 0, reason: 'NETWORK' }],
  ])('com o banco %s, a partida acaba igual, e os recibos chegam depois, uma vez', async (_name, broken, failure) => {
    answer = broken;
    const { room, p1, p2 } = await play();
    p1.send({ t: 'concede', id: 'c' });
    expect((await finished(p1)).outcome).toMatchObject({ cause: 'CONCEDE' });
    await finished(p2);
    await until(() => lines('receipt.failed').length === 2);
    expect(lines('receipt.failed')[0]).toEqual({ evt: 'receipt.failed', code: room.code, gameNo: 1, ...failure });
    expect(saved).toEqual([]);

    answer = up;
    await evictAllDurableObjects();
    await later(room.code, 10_000);
    await until(async () => saved.length === 2 && !(await waiting(room.code)));
    await later(room.code, 60_000);
    expect(deliveries()).toHaveLength(4);
  });

  it('a revanche não espera a entrega, e no fim chegam os recibos das duas partidas', async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    answer = () => held.then(up);
    const { p1, p2 } = await play();
    p1.send({ t: 'concede', id: 'c1' });
    await finished(p1);
    for (const socket of [p1, p2]) socket.send({ t: 'rematch', want: true });
    await p1.waitFor(() => p1.of('room').find((room) => room.status === 'PLAYING' && room.gameNo === 2), 'revanche');
    expect(saved).toEqual([]);
    p2.send({ t: 'concede', id: 'c2' });
    await finished(p1, 2);
    release();
    await until(() => saved.length === 4);
    expect(saved.map(({ account, gameNo }) => `${gameNo} ${account}`).sort()).toEqual([`1 ${MARIA}`, `1 ${JOAO}`, `2 ${MARIA}`, `2 ${JOAO}`]);
  });

  it('sem a chave, nem tenta, e o motivo vai ao log', async () => {
    expect(await deliver({} as Receipt, { ...env, SUPABASE_SECRET_KEY: undefined })).toEqual({ ok: false, status: 0, code: 'NO_KEY' });
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe('o recibo que espera sobrevive à sala', () => {
  /** Uma partida acabada com o banco fora do ar, e a sala vencida logo depois. */
  async function expired(): Promise<string> {
    answer = down;
    const { room, p1, p2 } = await play();
    p1.send({ t: 'concede', id: 'c' });
    await finished(p2);
    await until(() => lines('receipt.failed').length === 2);
    await later(room.code, TIMERS.hardExpiryMs);
    await until(() => lines('receipt.failed').length === 4);
    expect((await get(`/api/rooms/${room.code}`)).status).toBe(404);
    expect(await keys(room.code)).toEqual(['outbox']);
    return room.code;
  }

  it('entregue o último, não sobra nada da sala', async () => {
    const code = await expired();
    answer = up;
    await later(code, 60_000);
    await until(async () => saved.length === 2 && (await keys(code)).length === 0);
    expect(await alarmOf(code)).toBeNull();
  });

  it('uma sala nova no mesmo código não o perde, e continua de pé depois da entrega', async () => {
    const code = await expired();
    expect(await stubFor(code).create(code, 'Nova')).toMatchObject({ ok: true });
    answer = up;
    await later(code, 60_000);
    await until(async () => saved.length === 2 && !(await waiting(code)));
    expect((await get(`/api/rooms/${code}`)).status).toBe(200);
    expect(await alarmOf(code)).not.toBeNull();
  });

  it('depois de 7 dias desiste, registra e apaga o que restava', async () => {
    const code = await expired();
    await later(code, 7 * 86_400_000);
    await until(async () => (await keys(code)).length === 0);
    expect(lines('receipt.dropped')).toEqual([1, 2].map(() => ({ evt: 'receipt.dropped', code, gameNo: 1 })));
    expect(await alarmOf(code)).toBeNull();
  });

  it('um deploy que encerra as salas não o perde', async () => {
    answer = down;
    const { room, p1, p2 } = await play();
    p1.send({ t: 'concede', id: 'c' });
    await finished(p2);
    await until(() => lines('receipt.failed').length === 2);
    await runInDurableObject(stubFor(room.code), (_instance, state) => {
      const record = state.storage.kv.get<RoomRecord>('room')!;
      state.storage.kv.put('room', { ...record, schema: -1 });
    });
    await evictAllDurableObjects();
    answer = up;
    await later(room.code, 10_000);
    await until(async () => saved.length === 2 && (await keys(room.code)).length === 0);
    expect(lines('room.reset')).toHaveLength(1);
  });
});
