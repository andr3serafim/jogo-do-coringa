import { env } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import { handle } from '../../src/worker/router.ts';
import { MARIA, newSigner } from '../core/login-kit.ts';
import { get, post, rpcOf } from './helpers.ts';

/** Reservar o apelido (progressão, E2): o servidor confere a forma e as palavras; quem decide a disputa é o banco. */

const signer = await newSigner('chave-de-teste', undefined, (env as unknown as { TEST_SIGNER: string }).TEST_SIGNER);
const bearer = async (): Promise<Record<string, string>> => ({ authorization: `Bearer ${await signer.sign(MARIA, Date.now())}` });

const WANTED = 'Mariazinha';
/** O que o banco diz da reserva. A pergunta da conta bloqueada (`blocked.test.ts`) só passa por aqui com `asksBlocked`. */
let answer: (init: RequestInit) => Response | Promise<Response>;
let asksBlocked: boolean;
let fetched: MockInstance<typeof fetch>;
let logs: MockInstance<typeof console.log>;

beforeEach(() => {
  answer = () => Response.json({ ok: true, nickname: WANTED });
  asksBlocked = false;
  logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  fetched = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => (rpcOf(url) === 'is_blocked' && !asksBlocked ? Response.json(false) : answer(init!)));
});

afterEach(() => {
  const lines = logs.mock.calls.map((call) => String(call[0])).join('\n');
  vi.restoreAllMocks();
  vi.useRealTimers();
  // Nem o apelido nem de quem ele é saem no console, em nenhum dos casos daqui.
  for (const secret of [MARIA, WANTED]) expect(lines).not.toContain(secret);
});

const claims = () => fetched.mock.calls.filter(([url]) => rpcOf(url) === 'claim_nickname');
const claim = async (nickname: unknown = WANTED, headers?: Record<string, string>) => post('/api/nickname', { nickname }, undefined, headers ?? (await bearer()));
const body = async (res: Response): Promise<Record<string, unknown>> => (await res.json()) as Record<string, unknown>;

describe('POST /api/nickname', () => {
  it('reservado: 200 com o apelido, e o banco recebe a conta do login', async () => {
    const res = await claim(`  ${WANTED} `);
    expect(res.status).toBe(200);
    expect(await body(res)).toEqual({ nickname: WANTED });
    expect(claims()).toHaveLength(1);
    const [url, init] = claims()[0]!;
    expect(String(url)).toBe('https://contas.test/rest/v1/rpc/claim_nickname');
    expect(JSON.parse(String(init!.body))).toEqual({ account: MARIA, nickname: WANTED });
  });

  it.each<[string, unknown]>([
    ['vazio', '   '],
    ['comprido demais', 'x'.repeat(21)],
    ['de outro tipo', 7],
  ])('fora da forma (%s): 400 BAD_NICKNAME, sem chamar o banco', async (_name, nickname) => {
    const res = await claim(nickname);
    expect([res.status, (await body(res)).error]).toEqual([400, 'BAD_NICKNAME']);
    expect(fetched).not.toHaveBeenCalled();
  });

  it('corpo quebrado: 400; grande demais: 413', async () => {
    expect((await post('/api/nickname', '{', undefined, await bearer())).status).toBe(400);
    expect((await claim('x'.repeat(2_000))).status).toBe(413);
  });

  it('palavra do filtro: 400 BLOCKED, sem chamar o banco', async () => {
    const res = await claim('Rei da Merda');
    expect([res.status, (await body(res)).error]).toEqual([400, 'BLOCKED']);
    expect(fetched).not.toHaveBeenCalled();
  });

  it('sem login, ou com um que não vale: 401 NO_LOGIN, sem chamar o banco', async () => {
    const expired = { authorization: `Bearer ${await signer.sign(MARIA, Date.now() - 7_200_000)}` };
    for (const headers of [{}, expired]) {
      const res = await claim(WANTED, headers);
      expect([res.status, (await body(res)).error]).toEqual([401, 'NO_LOGIN']);
    }
    expect(fetched).not.toHaveBeenCalled();
  });

  it.each<[string, object, number, object]>([
    ['EMPTY', { ok: false, error: 'EMPTY' }, 400, { error: 'BAD_NICKNAME' }],
    ['NO_ACCOUNT (a conta foi apagada, e o login ainda não venceu)', { ok: false, error: 'NO_ACCOUNT' }, 401, { error: 'NO_LOGIN' }],
    ['TAKEN', { ok: false, error: 'TAKEN' }, 409, { error: 'TAKEN' }],
    ['TOO_SOON', { ok: false, error: 'TOO_SOON', until: '2027-01-24T20:00:00+00:00' }, 409, { error: 'TOO_SOON', until: '2027-01-24T20:00:00+00:00' }],
  ])('o banco disse %s', async (_name, reply, status, expected) => {
    answer = () => Response.json(reply);
    const res = await claim();
    expect(res.status).toBe(status);
    expect(await body(res)).toEqual({ ...expected, message: expect.any(String) });
    expect(logs).not.toHaveBeenCalled();
  });

  it.each<[string, () => Response | Promise<Response>, object]>([
    ['recusando', () => Response.json({ code: '23505', message: `${WANTED} de ${MARIA}` }, { status: 409 }), { status: 409, reason: '23505' }],
    ['fora do ar', () => Promise.reject(new Error(`sem rota para ${MARIA}`)), { status: 0, reason: 'NETWORK' }],
    ['respondendo outra coisa', () => Response.json({ ok: false, error: WANTED }), { status: 200, reason: 'BAD_REPLY' }],
  ])('com o banco %s: 503, e só o motivo no log', async (_name, broken, failure) => {
    answer = broken;
    const res = await claim();
    expect([res.status, (await body(res)).error]).toEqual([503, 'UNAVAILABLE']);
    expect(logs.mock.calls.map(([line]) => JSON.parse(String(line)) as object)).toEqual([{ evt: 'bank.failed', code: '', fn: 'claim_nickname', ...failure }]);
  });

  it('com o banco pendurado, responde 503 em 4 segundos: 1 da conta bloqueada e 3 da reserva', async () => {
    const headers = { ...(await bearer()), 'content-type': 'application/json', 'cf-connecting-ip': '10.9.0.1' };
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    asksBlocked = true;
    answer = (init) => new Promise((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(new Error('abortou'))));
    const asked = handle(new Request('https://x/api/nickname', { method: 'POST', headers, body: JSON.stringify({ nickname: WANTED }) }), env);
    await vi.waitFor(() => expect(fetched).toHaveBeenCalled());
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.waitFor(() => expect(claims()).toHaveLength(1));
    await vi.advanceTimersByTimeAsync(3_000);
    expect((await asked).status).toBe(503);
  });

  it('acima do limite por IP: 429; e só POST', async () => {
    const limited = { ...env, JOIN_LIMITER: { limit: async () => ({ success: false }) } } as unknown as Env;
    const req = new Request('https://x/api/nickname', { method: 'POST', headers: await bearer(), body: JSON.stringify({ nickname: WANTED }) });
    expect((await handle(req, limited)).status).toBe(429);
    expect((await get('/api/nickname')).status).toBe(404);
    expect(fetched).not.toHaveBeenCalled();
  });
});
