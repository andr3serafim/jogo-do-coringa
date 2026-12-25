import { checkLogin } from '../core/login.ts';
import type { LoginKey } from '../core/login.ts';
import type { LogLine } from '../core/types.ts';
import { withDeadline } from './deadline.ts';

const TIMEOUT_MS = 2_000;
/** Um login assinado por uma chave desconhecida não pode virar um pedido de rede cada. */
const REFETCH_MS = 300_000;

/** As chaves buscadas nesta vida da instância; antes disso valem as fixas (`LOGIN_KEYS`), que dispensam a rede ao entrar na sala. */
let fetched: LoginKey[] | null = null;
let lastFetch = -Infinity;

const isSigningKey = (key: Record<string, unknown>): boolean =>
  key.kty === 'EC' && key.crv === 'P-256' && [key.kid, key.x, key.y].every((part) => typeof part === 'string');

/** Busca as chaves de agora do projeto; `false` se não deu, ou se a última busca foi há pouco. */
async function refetch(url: string, now: number): Promise<boolean> {
  if (now - lastFetch < REFETCH_MS) return false;
  lastFetch = now;
  try {
    const { keys } = await withDeadline(TIMEOUT_MS, async (signal) => {
      const res = await fetch(url, { signal });
      return (await res.json()) as { keys: Record<string, unknown>[] };
    });
    const usable = keys.filter(isSigningKey) as unknown as LoginKey[];
    if (usable.length === 0) return false;
    fetched = usable.map(({ kid, x, y }) => ({ kid, x, y }));
    return true;
  } catch {
    return false;
  }
}

/** O token do `Authorization: Bearer`, ou `null`. */
export function bearerOf(request: Request): string | null {
  return /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '')?.[1] ?? null;
}

/** A conta de quem mandou o login; sem login, ou com um que não vale, é convidado. Nunca lança. O log leva só o motivo. */
export async function accountFrom(token: string | null, env: Env, now: number): Promise<string | undefined> {
  if (token === null) return undefined;
  const issuer = `${env.SUPABASE_URL}/auth/v1`;
  const check = () => checkLogin(token, fetched ?? (JSON.parse(env.LOGIN_KEYS) as LoginKey[]), issuer, now);
  let result = await check();
  if (!result.ok && result.reason === 'KEY' && (await refetch(`${issuer}/.well-known/jwks.json`, now))) result = await check();
  if (result.ok) return result.account;
  console.log(JSON.stringify({ evt: 'login.refused', code: '', reason: result.reason } satisfies LogLine));
  return undefined;
}
