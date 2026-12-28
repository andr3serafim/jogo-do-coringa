// Os pedidos da carteira ao banco: os guizos, a mochila e a Carta do dia. Só a Jornada os faz, e por isso não entram no JavaScript inicial. Nenhum
// rejeita: `null` é sem resposta, os guizos desligados, ou a conta que mudou no caminho.
import { parseTurn, parseWallet, type Turn, type Wallet } from '../model/wallet.ts';
import type { AccountController, AuthPort } from './account.ts';
import { limited } from './limited.ts';

async function ask<T>(controller: AccountController, action: (port: AuthPort) => Promise<unknown>, parse: (value: unknown) => T | null): Promise<T | null> {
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

export const askWallet = (controller: AccountController): Promise<Wallet | null> => ask(controller, (port) => port.wallet(), parseWallet);

/** Vira a carta `card`. Repetir o mesmo número nunca vira outra: a resposta que se perdeu volta igual. */
export const askTurn = (controller: AccountController, card: number): Promise<Turn | null> => ask(controller, (port) => port.turnCard(card), parseTurn);
