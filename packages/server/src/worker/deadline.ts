/**
 * Roda `op` com um sinal que a aborta depois de `ms`. E não `AbortSignal.timeout`: ele segue contando depois da resposta, e o Durable Object não
 * hiberna até o prazo acabar.
 */
export async function withDeadline<T>(ms: number, op: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await op(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}
