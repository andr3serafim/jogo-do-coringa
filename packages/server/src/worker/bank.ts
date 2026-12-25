import type { Receipt } from '../core/receipts.ts';

export type Delivery = { ok: true } | { ok: false; status: number; code?: string };

/** Menor que a primeira espera da fila de saída: duas tentativas do mesmo recibo não correm juntas. */
const TIMEOUT_MS = 8_000;

/** Só o código do erro do banco (`23503`, `PGRST202`): o texto dele pode trazer o identificador da conta. */
async function errorCode(res: Response): Promise<{ code?: string }> {
  const body = (await res.json().catch(() => null)) as { code?: unknown } | null;
  return typeof body?.code === 'string' && /^[A-Z0-9]{5,10}$/.test(body.code) ? { code: body.code } : {};
}

/** Entrega um recibo ao banco. Nunca lança. `SUPABASE_SECRET_KEY` é um segredo do Worker: não está no `wrangler.jsonc`, e sem ela nada é gravado. */
export async function deliver(receipt: Receipt, env: Env & { SUPABASE_SECRET_KEY?: string | undefined }): Promise<Delivery> {
  const key = env.SUPABASE_SECRET_KEY;
  if (!key) return { ok: false, status: 0, code: 'NO_KEY' };
  // E não `AbortSignal.timeout`: ele seguiria contando depois da resposta, e a sala não hibernaria até o prazo acabar.
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/record_receipt`, {
      method: 'POST',
      headers: { apikey: key, 'content-type': 'application/json' },
      body: JSON.stringify({ receipt }),
      // Um desvio levaria a chave a outro endereço.
      redirect: 'manual',
      signal: timeout.signal,
    });
    if (!res.ok) return { ok: false, status: res.status, ...(await errorCode(res)) };
    await res.body?.cancel();
    return { ok: true };
  } catch {
    return { ok: false, status: 0, code: 'NETWORK' };
  } finally {
    clearTimeout(timer);
  }
}
