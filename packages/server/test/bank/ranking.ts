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

/** As segundas-feiras dos testes. O ranking liga na sexta, 01/01/2027, e a primeira semana dele é a do dia 4. */
export const WEEKS = ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'] as const;

export const turnOn = (bank: Bank, since = at('2027-01-01', '20:00:00')): Promise<void> => bank.set('rank_on', 1, since);

/** Uma conta com apelido; `shown` é a chave de aparecer. */
export async function player(bank: Bank, nickname?: string, shown = true): Promise<string> {
  const id = await bank.account();
  if (nickname !== undefined) {
    const { rows, code } = await bank.as<{ out: { ok: boolean } }>('service_role', 'select public.claim_nickname($1, $2) as out', [id, nickname]);
    if (code !== undefined || !rows[0]!.out.ok) throw new Error(`claim_nickname: ${code ?? JSON.stringify(rows)}`);
  }
  await show(bank, id, shown);
  return id;
}

/** A chave como dono do banco, sem passar por `set_ranking`. */
export async function show(bank: Bank, account: string, shown: boolean): Promise<void> {
  await bank.query(
    'insert into private.profiles (account, rank_shown) values ($1, $2) on conflict (account) do update set rank_shown = excluded.rank_shown',
    [account, shown],
  );
}

/** Vitórias e derrotas de uma conta num dia, cada uma contra uma conta nova, que não entrega recibo: uma por minuto, as derrotas primeiro. */
export async function plays(bank: Bank, account: string, day: string, wins: number, losses = 0, hour = '12'): Promise<void> {
  for (let n = 0; n < losses + wins; n += 1) {
    const endedAt = at(day, `${hour}:${String(n).padStart(2, '0')}:00`);
    await bank.receipt(account, { opponent: await bank.account(), result: n < losses ? 'LOSS' : 'WIN', endedAt });
  }
}

/** Gente que só enche a semana: uma partida cada, contra quem não tem conta. Não pontua nem aparece. */
export async function crowd(bank: Bank, size: number, day: string): Promise<void> {
  for (let n = 0; n < size; n += 1) await bank.receipt(await bank.account(), { endedAt: at(day) });
}

/** Chama uma função pública como a web o faz; a recusa vira o código do erro. */
export async function call<T>(bank: Bank, account: string, sql: string, params: unknown[] = []): Promise<T> {
  const { rows, code } = await bank.as<{ out: T }>('authenticated', `select public.${sql} as out`, params, account);
  if (code !== undefined) throw new Error(code);
  return rows[0]!.out;
}
