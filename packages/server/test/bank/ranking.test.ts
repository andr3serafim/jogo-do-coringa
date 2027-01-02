import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';
import { at, leave, match } from './ranking.ts';

const MIGRATION = '20270102000000_ranking.sql';
const SAT = '2026-12-26';
const SUN = '2026-12-27';

let bank: Bank;
let ana: string;
let bia: string;

beforeAll(async () => {
  bank = await Bank.open();
}, 60_000);
afterAll(() => bank.close());

beforeEach(async () => {
  await bank.reset();
  ana = await bank.account();
  bia = await bank.account();
});

afterEach(async () => {
  expect(await bank.mismatches()).toEqual([]);
});

/** O motivo de cada partida da conta, e se ela contou no ranking. */
const ranked = async (account: string, from = bank): Promise<unknown[]> => (await from.log(account)).map((row) => [row.reason, row['ranked']]);

describe('o que conta no ranking', () => {
  it('a vitória vale 1, e a derrota, −1', async () => {
    await match(bank, ana, bia, at(SAT));
    expect(await ranked(ana)).toEqual([['WIN', 1]]);
    expect(await ranked(bia)).toEqual([['LOSS', -1]]);
  });

  it('sair vale −1 para quem saiu e nada para quem ficou, com a punição desligada ou ligada', async () => {
    await bank.set('leave_on', 1, at(SUN, '00:00:00'));
    await leave(bank, ana, bia, at(SAT));
    await leave(bank, ana, bia, at(SUN));
    expect(await ranked(ana)).toEqual([['LEFT_FREE', -1], ['LEFT', -1]]);
    expect(await ranked(bia)).toEqual([['OPPONENT_LEFT', 0], ['OPPONENT_LEFT', 0]]);
  });

  it('a partida que os dois abandonaram não conta', async () => {
    await bank.receipt(ana, { opponent: bia, result: 'NONE', cause: 'ABANDONED', finalBlow: null, endedAt: at(SAT) });
    expect(await ranked(ana)).toEqual([['NO_RESULT', 0]]);
  });

  it('contra quem não tem conta, nada conta', async () => {
    await bank.set('leave_on', 1, at(SUN, '00:00:00'));
    await bank.receipt(ana, { endedAt: at(SAT, '12:00:00') });
    await bank.receipt(ana, { result: 'LOSS', endedAt: at(SAT, '13:00:00') });
    await bank.receipt(ana, { result: 'LOSS', cause: 'CONCEDE', finalBlow: null, leftBy: 'SELF', endedAt: at(SAT, '14:00:00') });
    await bank.receipt(ana, { result: 'LOSS', cause: 'CONCEDE', finalBlow: null, leftBy: 'SELF', endedAt: at(SUN) });
    expect(await ranked(ana)).toEqual([['WIN', 0], ['LOSS', 0], ['LEFT_FREE', 0], ['LEFT', 0]]);
  });

  it('o treino não conta', async () => {
    const { code } = await bank.as('authenticated', `select public.record_training($1, 'facil')`, [crypto.randomUUID()], ana);
    expect(code).toBeUndefined();
    expect(await ranked(ana)).toEqual([['TRAINING', 0]]);
  });

  describe('depois de 3 vitórias sobre a mesma conta no dia', () => {
    beforeEach(async () => {
      for (const hour of ['12', '13', '14']) await match(bank, ana, bia, at(SAT, `${hour}:00:00`));
    });

    it('a 4ª não conta para nenhum dos dois', async () => {
      await match(bank, bia, ana, at(SAT, '15:00:00'));
      expect((await ranked(ana)).at(-1)).toEqual(['LOSS', 0]);
      expect((await ranked(bia)).at(-1)).toEqual(['WIN', 0]);
    });

    it('nem a saída conta', async () => {
      await leave(bank, bia, ana, at(SAT, '15:00:00'));
      expect((await ranked(bia)).at(-1)).toEqual(['LEFT_FREE', 0]);
    });

    it('contra outra conta, conta', async () => {
      await match(bank, ana, await bank.account(), at(SAT, '15:00:00'));
      expect((await ranked(ana)).at(-1)).toEqual(['WIN', 1]);
    });

    it('no dia seguinte, volta a contar', async () => {
      await leave(bank, bia, ana, at(SUN));
      await match(bank, bia, ana, at(SUN, '13:00:00'));
      expect((await ranked(bia)).slice(-2)).toEqual([['LEFT_FREE', -1], ['WIN', 1]]);
    });
  });

  it('a saída não gasta o limite: depois de duas, as três completas contam, e a 4ª, não', async () => {
    for (const hour of ['09', '10']) await leave(bank, bia, ana, at(SAT, `${hour}:00:00`));
    for (const hour of ['12', '13', '14', '15']) await match(bank, ana, bia, at(SAT, `${hour}:00:00`));
    expect((await ranked(ana)).slice(-4)).toEqual([['WIN', 1], ['WIN', 1], ['WIN', 1], ['WIN', 0]]);
  });

  it('o recibo atrasado conta no dia em que a partida acabou', async () => {
    for (const hour of ['12', '13', '14']) await match(bank, ana, bia, at(SUN, `${hour}:00:00`));
    await match(bank, ana, bia, at(SAT));
    expect((await bank.log(ana))[0]).toMatchObject({ day: SAT, reason: 'WIN', ranked: 1 });
  });
});

describe('as partidas de antes da migração', () => {
  /** Uma semana com um pouco de tudo, a mesma nos dois bancos. */
  async function play(on: Bank): Promise<Record<string, unknown[]>> {
    await on.set('xp_on', 1, '-infinity');
    await on.set('leave_on', 1, at(SUN, '00:00:00'));
    const [one, two] = [await on.account(), await on.account()];
    await leave(on, two, one, at(SAT, '11:00:00'));
    for (const hour of ['12', '13', '14', '15']) await match(on, one, two, at(SAT, `${hour}:00:00`));
    await leave(on, two, one, at(SAT, '16:00:00'));
    await leave(on, two, one, at(SUN, '11:00:00'));
    await match(on, two, one, at(SUN, '12:00:00'));
    await on.receipt(one, { endedAt: at(SUN, '13:00:00') });
    await on.receipt(one, { result: 'LOSS', cause: 'AFK', finalBlow: null, leftBy: 'SELF', endedAt: at(SUN, '14:00:00') });
    await on.receipt(one, { opponent: two, result: 'NONE', cause: 'ABANDONED', finalBlow: null, endedAt: at(SUN, '15:00:00') });
    return { one: [one], two: [two] };
  }

  it('ficam iguais às de um banco que já nasceu com ela', async () => {
    const old = await Bank.open({ until: MIGRATION });
    const before = await play(old);
    await old.apply(MIGRATION);
    const now = await play(bank);
    for (const who of ['one', 'two']) {
      const filled = await ranked(before[who]![0] as string, old);
      expect(filled).toEqual(await ranked(now[who]![0] as string));
      expect(new Set(filled.map((row) => (row as unknown[])[1])).size).toBe(3);
    }
    await old.close();
  }, 60_000);
});
