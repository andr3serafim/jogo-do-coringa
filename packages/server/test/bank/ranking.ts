import type { Bank } from './bank.ts';

/** Uma hora de Brasília. */
export const at = (day: string, time = '12:00:00'): string => `${day}T${time}-03:00`;

/** Uma partida completa entre duas contas: um recibo para cada, como o servidor os entrega. */
export async function match(bank: Bank, winner: string, loser: string, endedAt: string): Promise<void> {
  await bank.receipt(winner, { opponent: loser, result: 'WIN', endedAt });
  await bank.receipt(loser, { opponent: winner, result: 'LOSS', hpLeft: 0, endedAt });
}

/** `quitter` sai no meio da partida. */
export async function leave(bank: Bank, quitter: string, stayer: string, endedAt: string): Promise<void> {
  const ended = { cause: 'CONCEDE', finalBlow: null, endedAt } as const;
  await bank.receipt(quitter, { ...ended, opponent: stayer, result: 'LOSS', leftBy: 'SELF' });
  await bank.receipt(stayer, { ...ended, opponent: quitter, result: 'WIN', leftBy: 'OPPONENT' });
}
