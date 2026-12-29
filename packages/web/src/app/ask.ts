// Um pedido ao banco pelo que é de quem está na conta. Não rejeita, não espera para sempre, e nada de uma conta chega à outra. Só as telas da conta o
// importam: não entra no JavaScript inicial.
import type { AccountController, AuthPort } from './account.ts';
import { limited } from './limited.ts';

/** A resposta lida por `parse`. `null`: convidado, sem resposta, resposta que não se lê, ou a conta que mudou no caminho. */
export async function ask<T>(controller: AccountController, action: (port: AuthPort) => Promise<unknown>, parse: (value: unknown) => T | null): Promise<T | null> {
  const owner = controller.getSnapshot()?.id;
  if (owner === undefined) return null;
  const same = () => controller.getSnapshot()?.id === owner;
  try {
    const request = controller.run((port) => {
      // O banco responde por quem está na conta neste instante, e o cliente pode ter demorado a chegar.
      if (!same()) throw new Error('a conta mudou');
      return action(port);
    });
    const value = await limited(request);
    return same() ? parse(value) : null;
  } catch {
    return null;
  }
}
