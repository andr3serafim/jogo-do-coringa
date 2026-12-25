/**
 * A fila de saída dos recibos: o que o banco ainda não confirmou. Mora fora do registro da sala, porque a revanche troca a partida, a expiração apaga
 * a sala e um `STATE_SCHEMA` novo a encerra, e nada disso pode levar o recibo junto.
 */
import type { Receipt } from './receipts.ts';

export interface Pending {
  receipt: Receipt;
  attempts: number;
  nextAt: number;
  expiresAt: number;
}

/** A espera depois de cada tentativa; a última se repete. */
export const RETRY_MS: readonly number[] = [10_000, 60_000, 300_000, 1_800_000, 3_600_000];

/** Tempo de sobra para consertar uma chave errada ou uma migração que faltou. */
export const KEEP_MS = 7 * 86_400_000;

const same = (a: Receipt, b: Receipt): boolean => a.account === b.account && a.room === b.room && a.gameNo === b.gameNo;

export function enqueue(outbox: Pending[], receipts: Receipt[], now: number): Pending[] {
  const fresh = receipts.filter((receipt) => !outbox.some((pending) => same(pending.receipt, receipt)));
  return [...outbox, ...fresh.map((receipt) => ({ receipt, attempts: 0, nextAt: now, expiresAt: now + KEEP_MS }))];
}

/**
 * Os recibos que estão na hora, já com a próxima tentativa marcada: quem chama grava a fila antes de mandar, e uma instância que morre no meio do
 * envio tenta de novo sozinha. `expired` são os que saíram da fila sem o banco os receber.
 */
export function takeDue(outbox: Pending[], now: number): { outbox: Pending[]; due: Receipt[]; expired: Receipt[] } {
  const kept: Pending[] = [];
  const due: Receipt[] = [];
  const expired: Receipt[] = [];
  for (const pending of outbox) {
    if (now >= pending.expiresAt) {
      expired.push(pending.receipt);
    } else if (now < pending.nextAt) {
      kept.push(pending);
    } else {
      due.push(pending.receipt);
      const wait = RETRY_MS[Math.min(pending.attempts, RETRY_MS.length - 1)]!;
      kept.push({ ...pending, attempts: pending.attempts + 1, nextAt: now + wait });
    }
  }
  return { outbox: kept, due, expired };
}

/** Dá baixa no recibo que o banco confirmou. */
export function settle(outbox: Pending[], receipt: Receipt): Pending[] {
  return outbox.filter((pending) => !same(pending.receipt, receipt));
}

export function nextAt(outbox: Pending[]): number | null {
  return outbox.length === 0 ? null : Math.min(...outbox.map((pending) => pending.nextAt));
}
