import { env, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import type { RoomRecord } from '../../src/core/types.ts';
import { seatCard } from '../../src/worker/bank.ts';
import { JOAO, MARIA, newSigner } from '../core/login-kit.ts';
import { get, makeRoom, open, openQueue, rpcOf, startGame } from './helpers.ts';
import type { QueueTestSocket } from './helpers.ts';

/** O nível e o apelido oficial de quem sentou (progressão, E2), a moldura e o título (E5): vêm do banco em segundo plano, e ninguém espera por eles. */

const signer = await newSigner('chave-de-teste', undefined, (env as unknown as { TEST_SIGNER: string }).TEST_SIGNER);
const login = (account: string): Promise<string> => signer.sign(account, Date.now());

const CARDS: Record<string, object> = {
  [MARIA]: { level: 12, nickname: 'Mariazinha', frame: 'moldura-borboleta', title: 'titulo-cem-risos' },
  // O banco de antes da loja: sem a moldura nem o título.
  [JOAO]: { level: 3, nickname: null },
};

/** O banco de mentira: responde o cartão da conta pedida, ou o que `answer` mandar. */
let answer: ((account: string) => Response | Promise<Response>) | null;
let fetched: MockInstance<typeof fetch>;
let logs: MockInstance<typeof console.log>;

beforeEach(() => {
  answer = null;
  logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  fetched = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    if (rpcOf(url) === 'is_blocked') return Response.json(false);
    if (rpcOf(url) !== 'seat_card') return new Response(null, { status: 204 });
    const { account } = JSON.parse(String(init!.body)) as { account: string };
    return answer ? answer(account) : Response.json(CARDS[account]);
  });
});

afterEach(() => {
  const lines = logs.mock.calls.map((call) => String(call[0])).join('\n');
  vi.restoreAllMocks();
  for (const account of [MARIA, JOAO]) expect(lines).not.toContain(account);
});

const failures = (): object[] =>
  logs.mock.calls.map((call) => JSON.parse(String(call[0])) as { evt: string }).filter((line) => line.evt === 'card.failed');
const until = (what: () => boolean | Promise<boolean>) => vi.waitFor(async () => expect(await what()).toBe(true), { timeout: 3_000, interval: 10 });
const seatsOf = async (code: string): Promise<RoomRecord['seats']> =>
  (await runInDurableObject(env.ROOMS.getByName(code), (_instance, state) => state.storage.kv.get<Pick<RoomRecord, 'seats'>>('room')))!.seats;

describe('o cartão chega à cadeira', () => {
  it('de quem criou e de quem entrou, e aparece na mesa', async () => {
    const { room, p2 } = await startGame({ p1: await login(MARIA), p2: await login(JOAO) });
    await p2.waitFor(() => p2.room!.seats.every((seat) => seat.level !== undefined), 'os dois níveis');
    expect(p2.room!.seats).toMatchObject([
      { nickname: 'Mariazinha', level: 12, frame: 'moldura-borboleta', title: 'titulo-cem-risos' },
      { nickname: 'Bia', level: 3 },
    ]);
    for (const key of ['frame', 'title']) expect(p2.room!.seats[1]).not.toHaveProperty(key);
    const [url, init] = fetched.mock.calls.find(([asked]) => rpcOf(asked) !== 'is_blocked')!;
    expect(String(url)).toBe('https://contas.test/rest/v1/rpc/seat_card');
    expect(init).toMatchObject({ method: 'POST', redirect: 'manual' });
    expect(new Headers(init!.headers).get('apikey')).toBe('segredo-de-mentira');
    expect(JSON.stringify([p2.messages, await (await get(`/api/rooms/${room.code}`)).json()])).not.toMatch(new RegExp(`${MARIA}|${JOAO}`));
  });

  it('pela busca, os dois níveis já vêm no `room` da largada', async () => {
    const sockets: QueueTestSocket[] = [];
    for (const [nickname, account] of [['Maria', MARIA], ['Joao', JOAO]] as const) {
      const socket = await openQueue();
      sockets.push(socket);
      socket.enter(nickname, await login(account));
      await socket.waitFor(() => socket.messages.length > 0, 'resposta ao enter');
    }
    for (const socket of sockets) await socket.confirm();
    const [maria, joao] = [await sockets[0]!.next('seat'), await sockets[1]!.next('seat')];
    await until(async () => (await seatsOf(maria.code)).every((seat) => seat.level !== undefined));
    const p1 = await open(maria.code);
    const p2 = await open(joao.code);
    await p1.hello(maria.token);
    for (const key of ['level', 'frame', 'title']) expect(p1.room!.seats[0]).not.toHaveProperty(key);
    await p2.hello(joao.token);
    const started = await p1.waitFor(() => p1.of('room').find((room) => room.status === 'PLAYING'), 'largada');
    expect(started.seats.map((seat) => seat.level)).toEqual([12, 3]);
    expect(started.seats.map((seat) => seat.frame)).toEqual(['moldura-borboleta', undefined]);
    for (const socket of sockets) await socket.waitClosed();
  });

  it('o convidado não pergunta nada', async () => {
    await startGame();
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe('sem o banco, a sala corre igual', () => {
  it('criar e entrar respondem antes de o banco responder', async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    answer = async (account) => {
      await held;
      return Response.json(CARDS[account]);
    };
    const { room, p1 } = await startGame({ p1: await login(MARIA), p2: await login(JOAO) });
    expect(p1.room!.status).toBe('PLAYING');
    expect((await seatsOf(room.code)).map((seat) => seat.level)).toEqual([undefined, undefined]);
    release();
    await p1.waitFor(() => p1.room!.seats[0]!.level === 12, 'o nível depois');
  });

  it.each<[string, () => Response | Promise<Response>, object]>([
    ['recusando', () => Response.json({ code: 'PGRST202', message: `nada para ${MARIA}` }, { status: 404 }), { status: 404, reason: 'PGRST202' }],
    ['com erro', () => new Response('<html>', { status: 500 }), { status: 500 }],
    ['fora do ar', () => Promise.reject(new Error(`sem rota até ${MARIA}`)), { status: 0, reason: 'NETWORK' }],
    ['respondendo outra coisa', () => Response.json({ level: 'doze', nickname: 7 }), { status: 200, reason: 'BAD_REPLY' }],
    ['mandando um número de moldura', () => Response.json({ level: 12, nickname: null, frame: 5, title: null }), { status: 200, reason: 'BAD_REPLY' }],
    ['mandando um título de 61 letras', () => Response.json({ level: 12, nickname: null, frame: null, title: 't'.repeat(61) }), { status: 200, reason: 'BAD_REPLY' }],
  ])('com o banco %s, joga-se sem o nível, e sai uma linha no log', async (_name, broken, failure) => {
    answer = broken;
    const { room, p1 } = await startGame({ p1: await login(MARIA) });
    await until(() => failures().length === 1);
    expect(failures()).toEqual([{ evt: 'card.failed', code: room.code, ...failure }]);
    expect(p1.room!.seats[0]).toMatchObject({ nickname: 'Ana' });
    expect(p1.room!.seats[0]).not.toHaveProperty('level');
  });

  it('o banco pendurado: desiste em 3 segundos, sem tentar de novo', async () => {
    vi.useFakeTimers();
    try {
      answer = () => new Promise<Response>(() => undefined);
      fetched.mockImplementation((_url, init) => new Promise((_resolve, reject) => init!.signal!.addEventListener('abort', () => reject(new Error('abortou')))));
      const asked = seatCard(MARIA, env);
      await vi.advanceTimersByTimeAsync(2_999);
      const early = await Promise.race([asked, Promise.resolve('esperando')]);
      expect(early).toBe('esperando');
      await vi.advanceTimersByTimeAsync(1);
      expect(await asked).toEqual({ ok: false, status: 0, code: 'NETWORK' });
      expect(fetched).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('sem a moldura e o título na resposta, os dois são nulos; com 60 letras, passam', async () => {
    expect(await seatCard(JOAO, env)).toEqual({ ok: true, value: { level: 3, nickname: null, frame: null, title: null } });
    const frame = 'm'.repeat(60);
    answer = () => Response.json({ level: null, nickname: null, frame, title: null });
    expect(await seatCard(JOAO, env)).toEqual({ ok: true, value: { level: null, nickname: null, frame, title: null } });
  });

  it('sem a chave, nem tenta', async () => {
    expect(await seatCard(MARIA, { ...env, SUPABASE_SECRET_KEY: undefined })).toEqual({ ok: false, status: 0, code: 'NO_KEY' });
    expect(fetched).not.toHaveBeenCalled();
  });

  it('a sala criada continua de pé com o cartão pendente', async () => {
    answer = () => new Promise<Response>(() => undefined);
    const { code } = await makeRoom({ p1: await login(MARIA) });
    expect((await get(`/api/rooms/${code}`)).status).toBe(200);
  });
});
