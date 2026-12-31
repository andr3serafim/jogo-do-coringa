import type { XpTable } from '@coringa/protocol';
import type { Receipt } from '../core/receipts.ts';
import type { Card, LogLine } from '../core/types.ts';
import { withDeadline } from './deadline.ts';

/** `status` 0: o banco nem chegou a responder. */
export interface BankFailure {
  ok: false;
  status: number;
  code?: string;
}

export type Delivery = { ok: true } | BankFailure;

export type Reply<T> = { ok: true; value: T } | BankFailure;

/** `SUPABASE_SECRET_KEY` é um segredo do Worker: não está no `wrangler.jsonc`, e sem ela nada se pergunta ao banco. */
export type BankEnv = Env & { SUPABASE_SECRET_KEY?: string | undefined };

/** Menor que a primeira espera da fila de saída: duas tentativas do mesmo recibo não correm juntas. */
const TIMEOUT_MS = 8_000;

/** Para o que alguém espera na tela, ou que a partida dispensa: numa tentativa só. */
const QUICK_TIMEOUT_MS = 3_000;

/** Para o que segura quem quer jogar. */
const DOOR_TIMEOUT_MS = 1_000;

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

/** Uma pergunta rápida. `read` confere a forma da resposta e devolve `undefined` se ela não serve. */
async function ask<T>(
  fn: string,
  args: object,
  env: BankEnv,
  read: (value: unknown) => T | undefined,
  timeoutMs = QUICK_TIMEOUT_MS,
): Promise<Reply<T>> {
  const reply = await callBank(fn, args, env, timeoutMs);
  if (!reply.ok) return reply;
  const value = read(reply.value);
  return value === undefined ? { ok: false, status: reply.status, code: 'BAD_REPLY' } : { ok: true, value };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isCount = (value: unknown, min: number): value is number => Number.isInteger(value) && (value as number) >= min;

/** O nome de um item no banco, ou nulo. O maior de hoje tem 25 letras. */
const isItem = (value: unknown): value is string | null => value === null || (typeof value === 'string' && value.length <= 60);

/** O nível e o apelido oficial de uma conta, com a moldura e o título em uso. O banco de antes da loja não manda os dois. */
export function seatCard(account: string, env: BankEnv): Promise<Reply<Card>> {
  return ask('seat_card', { account }, env, (value) => {
    if (!isRecord(value)) return undefined;
    const { level, nickname, frame = null, title = null } = value;
    if ((level !== null && !isCount(level, 1)) || (nickname !== null && typeof nickname !== 'string')) return undefined;
    if (!isItem(frame) || !isItem(title)) return undefined;
    return { level, nickname, frame, title };
  });
}

/** Se a conta está bloqueada. É a única pergunta que segura quem quer jogar: por isso o prazo curto. */
export function isBlocked(account: string, env: BankEnv): Promise<Reply<boolean>> {
  return ask('is_blocked', { account }, env, (value) => (typeof value === 'boolean' ? value : undefined), DOOR_TIMEOUT_MS);
}

/** Soma um aos acessos de hoje, de quem tem conta ou de quem não tem. Não leva mais nada. */
export function countVisit(signed: boolean, env: BankEnv): Promise<Reply<null>> {
  return ask('count_visit', { signed }, env, () => null);
}

/** Uma pergunta que ficou sem resposta: só a função e o motivo. */
export function logBankFailure(fn: string, { status, code }: BankFailure): void {
  const line: LogLine = { evt: 'bank.failed', code: '', fn, status, ...(code === undefined ? {} : { reason: code }) };
  console.log(JSON.stringify(line));
}

/** Quanto cada fim de partida vale; `null` com o XP desligado. */
export function xpTable(env: BankEnv): Promise<Reply<XpTable | null>> {
  return ask('xp_table', {}, env, (value) => {
    if (value === null) return null;
    if (!isRecord(value)) return undefined;
    const { win, special, final, loss } = value;
    if (!isCount(win, 0) || !isCount(special, 0) || !isCount(final, 0) || !isCount(loss, 0)) return undefined;
    return { win, special, final, loss };
  });
}

export type Claim = { ok: true; nickname: string } | { ok: false; error: 'EMPTY' | 'NO_ACCOUNT' | 'TAKEN' } | { ok: false; error: 'TOO_SOON'; until: string };

/** Reserva o apelido para a conta. Repetir o pedido é seguro: o apelido que já é dela continua dela. */
export function claimNickname(account: string, nickname: string, env: BankEnv): Promise<Reply<Claim>> {
  return ask('claim_nickname', { account, nickname }, env, (value) => {
    if (!isRecord(value)) return undefined;
    if (value.ok === true) return typeof value.nickname === 'string' ? { ok: true, nickname: value.nickname } : undefined;
    const { error, until } = value;
    if (error === 'TOO_SOON') return typeof until === 'string' ? { ok: false, error, until } : undefined;
    return error === 'EMPTY' || error === 'NO_ACCOUNT' || error === 'TAKEN' ? { ok: false, error } : undefined;
  });
}
