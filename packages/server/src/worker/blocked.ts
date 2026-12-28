import type { LogLine } from '../core/types.ts';
import { isBlocked } from './bank.ts';
import type { BankEnv } from './bank.ts';

/**
 * A pergunta das quatro portas do jogo (criar, entrar, buscar e trocar de apelido): esta conta está bloqueada? O convidado não custa pergunta.
 * Sem resposta que sirva, a pessoa joga: o banco fora do ar não pode parar o jogo de todo mundo.
 */
export async function isAccountBlocked(account: string | undefined, env: BankEnv): Promise<boolean> {
  if (account === undefined) return false;
  const reply = await isBlocked(account, env);
  if (reply.ok) return reply.value;
  const { status, code } = reply;
  console.log(JSON.stringify({ evt: 'bank.failed', code: '', fn: 'is_blocked', status, ...(code === undefined ? {} : { reason: code }) } satisfies LogLine));
  return false;
}
