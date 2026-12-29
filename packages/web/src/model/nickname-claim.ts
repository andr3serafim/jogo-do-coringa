// A reserva do apelido de quem está na conta (progressão, §7). Quem decide é o banco; aqui se traduz a resposta dele no que a tela faz.
import { HttpError, type NicknameResponse } from '@coringa/protocol';

export type Refusal = 'TAKEN' | 'TOO_SOON' | 'BLOCKED' | 'INVALID';

export type Claim =
  /** Joga com este: já era da conta, acabou de ser reservado, ou não há como reservar agora e ela não tem outro. */
  | { kind: 'play'; nickname: string }
  /** `until`: quando dá para trocar (`TOO_SOON`). */
  | { kind: 'refused'; reason: Refusal; until?: string }
  /** O banco não respondeu: a conta segue com o apelido que já tinha. */
  | { kind: 'kept'; nickname: string }
  /** A conta está bloqueada, e não joga online. */
  | { kind: 'blocked' };

/** O servidor do jogo recusou porque a conta está bloqueada. */
export const saysBlocked = (error: unknown): boolean => error instanceof HttpError && error.code === 'ACCOUNT_BLOCKED';

const REFUSALS: Record<string, Refusal> = { TAKEN: 'TAKEN', TOO_SOON: 'TOO_SOON', BLOCKED: 'BLOCKED', BAD_NICKNAME: 'INVALID' };

/** `confirmed` é o apelido que o banco já disse ser da conta, e nunca a cópia guardada nela, que pode ter perdido o dono. Não rejeita. */
export async function settleNickname(
  typed: string,
  confirmed: string | null,
  ask: (nickname: string) => Promise<NicknameResponse>,
): Promise<Claim> {
  if (typed === confirmed) return { kind: 'play', nickname: typed };
  try {
    return { kind: 'play', nickname: (await ask(typed)).nickname };
  } catch (error) {
    if (saysBlocked(error)) return { kind: 'blocked' };
    const reason = error instanceof HttpError && error.code !== undefined ? REFUSALS[error.code] : undefined;
    if (reason !== undefined) return { kind: 'refused', reason, ...((error as HttpError).until === undefined ? {} : { until: (error as HttpError).until }) };
    return confirmed === null ? { kind: 'play', nickname: typed } : { kind: 'kept', nickname: confirmed };
  }
}
