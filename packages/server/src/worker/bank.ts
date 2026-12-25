import type { Receipt } from '../core/receipts.ts';
import type { Card } from '../core/types.ts';
import { withDeadline } from './deadline.ts';

/** `status` 0: o banco nem chegou a responder. */
export interface BankFailure {
  ok: false;
  status: number;
  code?: string;
}

export type Delivery = { ok: true } | BankFailure;

/** `SUPABASE_SECRET_KEY` é um segredo do Worker: não está no `wrangler.jsonc`, e sem ela nada se pergunta ao banco. */
export type BankEnv = Env & { SUPABASE_SECRET_KEY?: string | undefined };

/** Menor que a primeira espera da fila de saída: duas tentativas do mesmo recibo não correm juntas. */
const TIMEOUT_MS = 8_000;

/** O nível é enfeite: se o banco demora mais que isto, a partida segue sem ele. */
const CARD_TIMEOUT_MS = 3_000;

/** Só o código do erro do banco (`23503`, `PGRST202`): o texto dele pode trazer o identificador da conta. */
async function errorCode(res: Response): Promise<{ code?: string }> {
  const body = (await res.json().catch(() => null)) as { code?: unknown } | null;
  return typeof body?.code === 'string' && /^[A-Z0-9]{5,10}$/.test(body.code) ? { code: body.code } : {};
}

/** Chama uma função do banco: a única porta do servidor do jogo para ele. Nunca lança. `value` é `null` quando ela não devolve nada. */
export async function callBank(
  fn: string,
  args: object,
  env: BankEnv,
  timeoutMs = TIMEOUT_MS,
): Promise<{ ok: true; status: number; value: unknown } | BankFailure> {
  const key = env.SUPABASE_SECRET_KEY;
  if (!key) return { ok: false, status: 0, code: 'NO_KEY' };
  try {
    return await withDeadline(timeoutMs, async (signal) => {
      const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
        method: 'POST',
        headers: { apikey: key, 'content-type': 'application/json' },
        body: JSON.stringify(args),
        // Um desvio levaria a chave a outro endereço.
        redirect: 'manual',
        signal,
      });
      if (!res.ok) return { ok: false, status: res.status, ...(await errorCode(res)) };
      return { ok: true, status: res.status, value: await res.json().catch(() => null) };
    });
  } catch {
    return { ok: false, status: 0, code: 'NETWORK' };
  }
}

/** Entrega um recibo ao banco. */
export async function deliver(receipt: Receipt, env: BankEnv): Promise<Delivery> {
  const reply = await callBank('record_receipt', { receipt }, env);
  return reply.ok ? { ok: true } : reply;
}

/** O nível e o apelido oficial de uma conta, numa tentativa só. */
export async function seatCard(account: string, env: BankEnv): Promise<{ ok: true; card: Card } | BankFailure> {
  const reply = await callBank('seat_card', { account }, env, CARD_TIMEOUT_MS);
  if (!reply.ok) return reply;
  const { level, nickname } = (reply.value ?? {}) as Partial<Record<keyof Card, unknown>>;
  const levelOk = level === null || (Number.isInteger(level) && (level as number) >= 1);
  if (!levelOk || (nickname !== null && typeof nickname !== 'string')) return { ok: false, status: reply.status, code: 'BAD_CARD' };
  return { ok: true, card: { level: level as number | null, nickname } };
}
