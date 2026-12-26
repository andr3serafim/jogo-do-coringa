/** Passando disto, um pedido ao banco conta como falho: a rede pendurada não prende nem as telas nem as filas. */
export const REQUEST_LIMIT_MS = 10_000;

/** `request`, ou a rejeição se ele passar do limite. */
export function limited<T>(request: Promise<T>, ms = REQUEST_LIMIT_MS): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('sem resposta do banco')), ms);
    request.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
