import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import { get, post, rpcOf, withinMinute } from './helpers.ts';

/** Os acessos do dia (painel, §6): só o número, com e sem conta. A resposta é sempre 204, e ninguém espera pelo banco. */

const OWN = { origin: 'https://x' };

let answer: () => Response | Promise<Response>;
let fetched: MockInstance<typeof fetch>;
let logs: MockInstance<typeof console.log>;

beforeEach(() => {
  answer = () => new Response(null, { status: 204 });
  logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  fetched = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer());
});

afterEach(() => void vi.restoreAllMocks());

const visit = (body: unknown = { signed: false }, headers: Record<string, string> = OWN, ip?: string) => post('/api/visit', body, ip, headers);

describe('POST /api/visit', () => {
  it.each([true, false])('do próprio site, com signed %s: 204, e o banco conta um', async (signed) => {
    const res = await visit({ signed });
    expect([res.status, await res.text()]).toEqual([204, '']);
    await vi.waitFor(() => expect(fetched).toHaveBeenCalledTimes(1));
    const [url, init] = fetched.mock.calls[0]!;
    expect(rpcOf(url)).toBe('count_visit');
    expect(JSON.parse(String(init!.body))).toEqual({ signed });
  });

  it.each<[string, unknown, Record<string, string>]>([
    ['de outro site', { signed: true }, { origin: 'https://outro.example' }],
    ['do computador de quem programa', { signed: true }, { origin: 'http://localhost:5173' }],
    ['sem origem', { signed: true }, {}],
    ['com o corpo quebrado', '{', OWN],
    ['com o corpo grande demais', { signed: true, resto: 'x'.repeat(2_000) }, OWN],
    ['sem dizer se há conta', {}, OWN],
    ['com outra coisa no lugar', { signed: 'sim' }, OWN],
    ['com um corpo que não é objeto', 'null', OWN],
  ])('%s: 204, e nada se conta', async (_name, body, headers) => {
    expect((await visit(body, headers)).status).toBe(204);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(fetched).not.toHaveBeenCalled();
    expect(logs).not.toHaveBeenCalled();
  });

  it('responde sem esperar o banco', async () => {
    let answered = false;
    answer = async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
      answered = true;
      return new Response(null, { status: 204 });
    };
    expect((await visit()).status).toBe(204);
    expect(answered).toBe(false);
    await vi.waitFor(() => expect(answered).toBe(true));
  });

  it('o banco recusando: 204, e só o motivo vai ao log', async () => {
    answer = () => Response.json({ code: '42501', message: 'x' }, { status: 403 });
    expect((await visit()).status).toBe(204);
    await vi.waitFor(() => expect(logs).toHaveBeenCalledTimes(1));
    expect(JSON.parse(String(logs.mock.calls[0]![0]))).toEqual({ evt: 'bank.failed', code: '', fn: 'count_visit', status: 403, reason: '42501' });
  });

  it('acima do limite do IP deixa de contar, e não gasta o limite de entrar em sala', async () => {
    await withinMinute(async (ip) => {
      fetched.mockClear();
      for (let i = 0; i < 70; i += 1) expect((await visit({ signed: false }, OWN, ip)).status).toBe(204);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(fetched).toHaveBeenCalledTimes(60);
      expect((await get('/api/rooms/K7M2QX', ip)).status).toBe(404);
    });
  }, 15_000);

  it('só POST', async () => {
    expect((await get('/api/visit')).status).toBe(404);
    expect(fetched).not.toHaveBeenCalled();
  });
});
