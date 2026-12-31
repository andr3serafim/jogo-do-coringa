// O pedido de compra. Quem decide o preço, o saldo e a posse é o banco (`buy`, em `supabase/migrations/`); o preço que vai é só o que a pessoa viu.
// Repetir o pedido não cobra de novo: o que já é dela volta `yours`. Só a loja o faz, e por isso não entra no JavaScript inicial.
import { isLevel, parseWon, type Won } from '../model/progress.ts';
import { isRecord } from '../model/storage.ts';
import { parseWallet, type Wallet } from '../model/wallet.ts';
import type { AccountController } from './account.ts';
import { ask } from './ask.ts';

export type Bought =
  /** O item é da pessoa: comprado agora, ou antes. */
  | { kind: 'yours'; achievements: Won[]; wallet: Wallet }
  /** O preço mudou desde que ela o viu, e agora é este. */
  | { kind: 'price'; price: number; wallet: Wallet }
  /** Faltam guizos, ou o item saiu da loja. */
  | { kind: 'short' | 'gone'; wallet: Wallet };

function parseBought(value: unknown): Bought | null {
  if (!isRecord(value)) return null;
  // Sem carteira, os guizos foram desligados: não há saldo para mostrar.
  const wallet = parseWallet(value.wallet);
  if (wallet === null) return null;
  switch (value.result) {
    case 'YOURS':
      return { kind: 'yours', achievements: parseWon(value.achievements), wallet };
    case 'PRICE':
      return isLevel(value.price) ? { kind: 'price', price: value.price, wallet } : null;
    case 'SHORT':
      return { kind: 'short', wallet };
    case 'GONE':
      return { kind: 'gone', wallet };
    default:
      return null;
  }
}

/** Não rejeita: `null` é sem resposta, e a compra pode ter entrado ou não. */
export const askBuy = (controller: AccountController, item: string, price: number): Promise<Bought | null> =>
  ask(controller, (port) => port.buy(item, price), parseBought);
