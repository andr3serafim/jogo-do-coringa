import { env, runInDurableObject } from 'cloudflare:test';
import type { CreateRoomResponse } from '@coringa/protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomRecord } from '../../src/core/types.ts';
import { accountFrom } from '../../src/worker/login-keys.ts';
import { JOAO, MARIA, newSigner } from '../core/login-kit.ts';
import { openQueue, post, rpcOf } from './helpers.ts';

const signer = await newSigner('chave-de-teste', undefined, (env as unknown as { TEST_SIGNER: string }).TEST_SIGNER);
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

async function accounts(code: string): Promise<(string | undefined)[]> {
  const room = await runInDurableObject(env.ROOMS.getByName(code), (_instance, state) => state.storage.kv.get<Pick<RoomRecord, 'seats'>>('room'));
  return room!.seats.map((seat) => seat.account);
}

async function create(headers: Record<string, string>): Promise<string> {
  const res = await post('/api/rooms', { nickname: 'Maria' }, undefined, headers);
  expect(res.status).toBe(201);
  return ((await res.json()) as CreateRoomResponse).code;
}

// Quem entra com a conta faz o servidor perguntar ao banco se ela está bloqueada (`blocked.test.ts`) e o cartão dela (`card.test.ts`): aqui ele
// diz que não e que nada sabe, e ninguém sai para a rede.
beforeEach(
  () =>
    void vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (url) => Response.json(rpcOf(url) === 'is_blocked' ? false : { level: null, nickname: null })),
);
afterEach(() => void vi.restoreAllMocks());

describe('o login ao criar, entrar e buscar', () => {
  it('criar e entrar põem a conta na cadeira', async () => {
    const code = await create(bearer(await signer.sign(MARIA, Date.now())));
    const joined = await post(`/api/rooms/${code}/join`, { nickname: 'João' }, undefined, bearer(await signer.sign(JOAO, Date.now())));
    expect(joined.status).toBe(200);
    expect(await accounts(code)).toEqual([MARIA, JOAO]);
  });

  it('sem login, ou com um que não vale, cria do mesmo jeito, como convidado', async () => {
    const logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const expired = await signer.sign(MARIA, Date.now() - 7_200_000);
    for (const headers of [{}, bearer(expired), bearer('e30.e30.e2e'), bearer('x'.repeat(4096)), { authorization: 'Basic bWFyaWE6MTIz' }]) {
      expect(await accounts(await create(headers))).toEqual([undefined]);
    }
    const lines = logs.mock.calls.map(([line]) => String(line));
    expect(lines.filter((line) => line.includes('login.refused')).map((line) => JSON.parse(line) as object)).toEqual([
      { evt: 'login.refused', code: '', reason: 'EXPIRED' },
      { evt: 'login.refused', code: '', reason: 'FORM' },
      { evt: 'login.refused', code: '', reason: 'TOO_BIG' },
    ]);
    expect(lines.join()).not.toContain(MARIA);
  });

  it('pela busca, a conta chega à sala do par', async () => {
    const maria = await openQueue();
    maria.enter('Maria', await signer.sign(MARIA, Date.now()));
    await maria.next('waiting');
    const bia = await openQueue();
    bia.enter('Bia', 'e30.e30.e2e');
    await maria.confirm();
    await bia.confirm();
    expect(await accounts((await maria.next('seat')).code)).toEqual([MARIA, undefined]);
    expect(JSON.stringify([maria.messages, bia.messages])).not.toContain(MARIA);
    for (const socket of [maria, bia]) await socket.waitClosed();
  });
});

// Cada teste está a dias do outro: a espera entre as buscas da chave nova vale por instância, e a instância é uma só.
describe('a troca da chave que assina os logins', () => {
  const DAY = 86_400_000;
  const answer = (keys: object[]) => vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ keys }));
  const jwk = (key: object) => ({ kty: 'EC', crv: 'P-256', alg: 'ES256', ...key });

  it('com as contas fora do ar é convidado, e a busca não se repete a cada pedido', async () => {
    const now = Date.now() + 10 * DAY;
    const fresh = await newSigner('nova');
    const fetched = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('fora do ar'));
    for (let i = 0; i < 10; i += 1) expect(await accountFrom(await fresh.sign(MARIA, now), env, now + i)).toBeUndefined();
    expect(fetched).toHaveBeenCalledTimes(1);
    // A de antes segue valendo, sem rede.
    expect(await accountFrom(await signer.sign(MARIA, now), env, now)).toBe(MARIA);
    expect(fetched).toHaveBeenCalledTimes(1);
  });

  it('a chave nova é buscada sozinha, e a revogada deixa de valer', async () => {
    const now = Date.now() + 20 * DAY;
    const fresh = await newSigner('nova');
    const fetched = answer([jwk(fresh.key), { kty: 'RSA', kid: 'outra', n: 'x', e: 'y' }]);
    expect(await accountFrom(await fresh.sign(MARIA, now), env, now)).toBe(MARIA);
    expect(String(fetched.mock.calls[0]![0])).toBe('https://contas.test/auth/v1/.well-known/jwks.json');
    expect(await accountFrom(await fresh.sign(JOAO, now), env, now)).toBe(JOAO);
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(await accountFrom(await signer.sign(MARIA, now), env, now)).toBeUndefined();
  });

  it('quem fecha a busca enquanto a chave nova não chega não fica na fila', async () => {
    vi.setSystemTime(Date.now() + 30 * DAY);
    let release!: () => void;
    const held = new Promise<Response>((resolve) => (release = () => resolve(new Response(null, { status: 503 }))));
    const fetched = vi.spyOn(globalThis, 'fetch').mockImplementation(() => held);
    const gone = await openQueue();
    gone.enter('Maria', await (await newSigner('mais-nova')).sign(MARIA, Date.now()));
    await vi.waitFor(() => expect(fetched).toHaveBeenCalledTimes(1));
    gone.ws.close(1000, 'desistiu');
    await gone.waitClosed();
    release();
    const bia = await openQueue();
    bia.enter('Bia');
    await bia.next('waiting');
    vi.useRealTimers();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(bia.of('found')).toEqual([]);
    bia.ws.close(1000, 'fim');
    await bia.waitClosed();
  });

  it('a troca do `fetch` vale também para o Worker e para a sala', async () => {
    const other = await newSigner('desconhecida');
    const fetched = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(null, { status: 503 }));
    vi.setSystemTime(Date.now() + 40 * DAY);
    try {
      await create(bearer(await other.sign(MARIA, Date.now())));
      expect(fetched).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
