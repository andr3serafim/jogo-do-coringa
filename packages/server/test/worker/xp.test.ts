import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import { get, post } from './helpers.ts';

/** Quanto a partida vale (progressão, E2), para dizer ao convidado o que ele teria ganhado. */

const TABLE = { win: 100, special: 150, final: 300, loss: 20 };

let answer: () => Response | Promise<Response>;
let fetched: MockInstance<typeof fetch>;
let logs: MockInstance<typeof console.log>;
/** A resposta boa fica guardada na instância, que atravessa os testes: cada um começa uma hora depois do anterior. */
let clock = Date.now();

beforeEach(() => {
  clock += 3_600_000;
  vi.setSystemTime(clock);
  answer = () => Response.json(TABLE);
  logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  fetched = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer());
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('GET /api/xp', () => {
  it('dez pedidos fazem uma pergunta ao banco; dez minutos depois, outra', async () => {
    for (let i = 0; i < 10; i += 1) {
      const res = await get('/api/xp');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(TABLE);
    }
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(String(fetched.mock.calls[0]![0])).toBe('https://contas.test/rest/v1/rpc/xp_table');
    vi.setSystemTime(clock + 600_000);
    expect((await get('/api/xp')).status).toBe(200);
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it.each<[string, () => Response | Promise<Response>, object[]]>([
    ['com o banco fora', () => Promise.reject(new Error('sem rota')), [{ evt: 'bank.failed', code: '', fn: 'xp_table', status: 0, reason: 'NETWORK' }]],
    ['com o banco recusando', () => Response.json({ code: 'PGRST202' }, { status: 404 }), [{ evt: 'bank.failed', code: '', fn: 'xp_table', status: 404, reason: 'PGRST202' }]],
    ['com uma tabela torta', () => Response.json({ ...TABLE, loss: '20' }), [{ evt: 'bank.failed', code: '', fn: 'xp_table', status: 200, reason: 'BAD_REPLY' }]],
    ['com o XP desligado, sem queixa no log', () => Response.json(null), []],
  ])('%s, 503, e o pedido seguinte tenta de novo', async (_name, broken, lines) => {
    answer = broken;
    const res = await get('/api/xp');
    expect(res.status).toBe(503);
    expect(((await res.json()) as { error: string }).error).toBe('UNAVAILABLE');
    expect(logs.mock.calls.map(([line]) => JSON.parse(String(line)) as object)).toEqual(lines);
    answer = () => Response.json(TABLE);
    expect((await get('/api/xp')).status).toBe(200);
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it('só GET', async () => {
    expect((await post('/api/xp', {})).status).toBe(404);
    expect(fetched).not.toHaveBeenCalled();
  });
});
