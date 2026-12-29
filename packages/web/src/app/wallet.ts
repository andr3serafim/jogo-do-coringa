// Os pedidos da carteira ao banco: os guizos, a mochila e a Carta do dia. Só a Jornada os faz, e por isso não entram no JavaScript inicial. Nenhum
// rejeita: `null` é sem resposta, os guizos desligados, ou a conta que mudou no caminho.
import { parseTurn, parseWallet, type Turn, type Wallet } from '../model/wallet.ts';
import type { AccountController } from './account.ts';
import { ask } from './ask.ts';

export const askWallet = (controller: AccountController): Promise<Wallet | null> => ask(controller, (port) => port.wallet(), parseWallet);

/** Vira a carta `card`. Repetir o mesmo número nunca vira outra: a resposta que se perdeu volta igual. */
export const askTurn = (controller: AccountController, card: number): Promise<Turn | null> => ask(controller, (port) => port.turnCard(card), parseTurn);
