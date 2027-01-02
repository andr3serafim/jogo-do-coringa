import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';
import { at, crowd, leave, match, player, plays, show, turnOn, WEEKS } from './ranking.ts';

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

type Board = 'WEEK' | 'ALL' | 'LEVEL';
const WEEK = WEEKS[0];

/** A lista como a pessoa a veria: o lugar, a conta e o valor. */
const list = (board: Board, week: string = WEEK): Promise<{ place: number; account: string; score: number }[]> =>
  bank.query('select place, account, score from private.rank_list($1, $2)', [board, week]);
const order = async (board: Board, week?: string): Promise<string[]> => (await list(board, week)).map((row) => row.account);
const place = async (board: Board, account: string, week: string = WEEK): Promise<number | null> =>
  (await bank.query<{ place: number | null }>('select private.rank_place($1, $2, $3) as place', [board, week, account]))[0]!.place;
const ask = async <T>(sql: string): Promise<T> => (await bank.query<{ out: T }>(`select ${sql} as out`))[0]!.out;

describe('o relógio do ranking', () => {
  it('as funções do ranking só leem a hora por rank_now', async () => {
    const all = await bank.query<{ name: string; body: string }>(
      "select p.proname as name, p.prosrc as body from pg_proc as p join pg_namespace as n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname ~ 'rank|podium|week' and p.proname <> 'rank_now'",
    );
    expect(all.length).toBeGreaterThan(6);
    // Sem a hora, `value_of` e `number_of` usam a de agora, que os testes não param.
    const loose = /\bnow\(\)|clock_timestamp|current_(date|timestamp)|(value_of|number_of)\('\w+'\)/;
    expect(all.filter(({ body }) => loose.test(body.replaceAll('rank_now()', ''))).map(({ name }) => name)).toEqual([]);
  });

  it('o banco de teste para o relógio, e o reset o solta', async () => {
    await bank.clock(at(WEEK));
    expect(await ask<Date>('private.rank_now()')).toEqual(new Date(at(WEEK)));
    await bank.reset();
    expect(await ask<boolean>('private.rank_now() = now()')).toBe(true);
  });
});

describe('a ordem das listas', () => {
  describe.each(['WEEK', 'ALL'] as const)('vitórias, %s', (board) => {
    it('mais vitórias na frente', async () => {
      const [one, two] = [await player(bank, 'Ana'), await player(bank, 'Bia')];
      await plays(bank, one, WEEK, 1);
      await plays(bank, two, WEEK, 2, 3);
      expect(await list(board)).toEqual([{ place: 1, account: two, score: 2 }, { place: 2, account: one, score: 1 }]);
    });

    it('empate: menos derrotas', async () => {
      const [one, two] = [await player(bank, 'Ana'), await player(bank, 'Bia')];
      await plays(bank, one, WEEK, 2, 1, '09');
      await plays(bank, two, WEEK, 2, 0, '12');
      expect(await order(board)).toEqual([two, one]);
    });

    it('empate de novo: quem venceu a última primeiro, e a derrota de depois não mexe na hora', async () => {
      const [one, two] = [await player(bank, 'Ana'), await player(bank, 'Bia')];
      await plays(bank, one, WEEK, 1, 1, '12');
      await plays(bank, two, WEEK, 1, 0, '11');
      await plays(bank, two, WEEK, 0, 1, '15');
      expect(await order(board)).toEqual([two, one]);
    });

    it('empate em tudo: sempre a mesma ordem', async () => {
      const ids = [await player(bank, 'Ana'), await player(bank, 'Bia'), await player(bank, 'Caio')];
      for (const id of ids) await plays(bank, id, WEEK, 1);
      expect(await order(board)).toEqual([...ids].sort());
      expect(await Promise.all(ids.map((id) => place(board, id)))).toEqual(ids.map((id) => [...ids].sort().indexOf(id) + 1));
    });
  });

  it('nível: mais XP na frente, dentro do mesmo nível também', async () => {
    const [one, two] = [await player(bank, 'Ana', false), await player(bank, 'Bia', false)];
    await bank.query('delete from private.profiles');
    await bank.give(one, 120);
    await bank.give(two, 180);
    for (const id of [one, two]) await show(bank, id, true);
    expect(await list('LEVEL')).toEqual([{ place: 1, account: two, score: 180 }, { place: 2, account: one, score: 120 }]);
  });

  it('nível empatado: quem chegou ao XP primeiro, e a partida que não mexeu no XP não conta', async () => {
    const [one, two] = [await player(bank, 'Ana'), await player(bank, 'Bia')];
    await plays(bank, one, WEEK, 1, 0, '12');
    await plays(bank, two, WEEK, 1, 0, '11');
    await bank.receipt(two, { opponent: one, result: 'NONE', cause: 'ABANDONED', finalBlow: null, endedAt: at(WEEK, '18:00:00') });
    expect(await order('LEVEL')).toEqual([two, one]);
  });

  it('o geral começa em rank_since', async () => {
    const one = await player(bank, 'Ana');
    await plays(bank, one, '2026-12-24', 2);
    await plays(bank, one, '2026-12-25', 1);
    expect(await list('ALL')).toEqual([{ place: 1, account: one, score: 1 }]);
    await bank.set('rank_since', '2026-12-26', '-infinity');
    expect(await list('ALL')).toEqual([]);
  });
});

describe('quem aparece', () => {
  let ids: string[];
  /** Quatro contas, da que mais venceu para a que menos venceu. */
  beforeEach(async () => {
    ids = [await player(bank, 'Ana'), await player(bank, 'Bia'), await player(bank, 'Caio'), await player(bank, 'Duda')];
    for (const [n, id] of ids.entries()) await plays(bank, id, WEEK, 4 - n);
  });

  it.each([
    ['escondida', (id: string) => show(bank, id, false)],
    ['tirada pelo painel', (id: string) => bank.query('update private.profiles set rank_out_at = now() where account = $1', [id])],
    ['bloqueada', (id: string) => bank.query("insert into private.blocks (account, reason) values ($1, 'teste')", [id])],
    ['sem apelido', (id: string) => bank.query('delete from private.nicknames where account = $1', [id])],
  ])('a conta %s não sai em lista nenhuma, a numeração não pula, e o lugar dos outros não a conta', async (_name, hide) => {
    await hide(ids[1]!);
    for (const board of ['WEEK', 'ALL', 'LEVEL'] as const) {
      expect((await list(board)).map((row) => [row.place, row.account])).toEqual([[1, ids[0]], [2, ids[2]], [3, ids[3]]]);
      expect(await Promise.all(ids.map((id) => place(board, id)))).toEqual([1, 2, 2, 3]);
    }
  });

  it('só derrotas, ou nenhuma partida: sem lugar nas vitórias', async () => {
    const [loser, idle] = [await player(bank, 'Edu'), await player(bank, 'Fabi')];
    await plays(bank, loser, WEEK, 0, 2);
    for (const board of ['WEEK', 'ALL'] as const) {
      expect(await place(board, loser)).toBeNull();
      expect(await place(board, idle)).toBeNull();
      expect(await order(board)).toEqual(ids);
    }
    expect(await place('LEVEL', loser)).toBe(5);
    expect(await place('LEVEL', idle)).toBeNull();
  });
});

describe('a semana', () => {
  it('vira à meia-noite de domingo para segunda, em Brasília', async () => {
    const one = await player(bank, 'Ana');
    await bank.receipt(one, { opponent: ana, endedAt: at('2027-01-10', '23:59:59') });
    await bank.receipt(one, { opponent: ana, endedAt: at('2027-01-11', '00:00:00') });
    await bank.receipt(one, { opponent: bia, endedAt: at('2027-01-11', '00:01:00') });
    expect((await list('WEEK', WEEKS[0]))[0]).toMatchObject({ score: 1 });
    expect((await list('WEEK', WEEKS[1]))[0]).toMatchObject({ score: 2 });
    expect(await ask(`private.week_of('${at('2027-01-10', '23:59:59')}')::text`)).toBe(WEEKS[0]);
    expect(await ask(`private.week_of('${at('2027-01-11', '00:00:00')}')::text`)).toBe(WEEKS[1]);
  });

  const start = (): Promise<string | null> => ask('private.rank_start()::text');
  const open = (): Promise<boolean> => ask('private.rank_open()');

  it('nasce desligado', async () => {
    expect(await start()).toBeNull();
    expect(await open()).toBe(false);
  });

  it('ligado na sexta, começa na segunda; ligado numa segunda às 10h, começa na outra', async () => {
    await turnOn(bank);
    await bank.clock(at('2027-01-02'));
    expect(await start()).toBe('2027-01-04');
    expect(await open()).toBe(true);
    await bank.reset();
    await turnOn(bank, at('2027-01-04', '10:00:00'));
    expect(await start()).toBe('2027-01-11');
  });

  it('desligado e religado, a primeira data fica', async () => {
    await turnOn(bank);
    await bank.set('rank_on', 0, at('2027-01-06'));
    await bank.clock(at('2027-01-07'));
    expect(await open()).toBe(false);
    await turnOn(bank, at('2027-01-20'));
    await bank.clock(at('2027-01-21'));
    expect(await start()).toBe('2027-01-04');
    expect(await open()).toBe(true);
  });

  it('ligado sem data não abre, em vez de fechar semanas desde o começo dos tempos', async () => {
    await turnOn(bank, '-infinity');
    expect(await start()).toBeNull();
    expect(await open()).toBe(false);
  });

  it('sem o XP ligado, não abre', async () => {
    await turnOn(bank);
    await bank.set('xp_on', 0, at('2027-01-05'));
    await bank.clock(at('2027-01-06'));
    expect(await open()).toBe(false);
  });

  it('conta as contas que jogaram online, contra qualquer um e mesmo saindo', async () => {
    const played = (week: string = WEEK): Promise<number> => ask(`private.week_played('${week}')`);
    await crowd(bank, 8, WEEK);
    await leave(bank, ana, bia, at('2027-01-10', '23:00:00'));
    expect(await played()).toBe(10);
    // Nada disto soma: outra partida da mesma conta, a que os dois abandonaram e o treino, que é de hoje.
    await match(bank, ana, bia, at(WEEK));
    await bank.receipt(await bank.account(), { opponent: ana, result: 'NONE', cause: 'ABANDONED', finalBlow: null, endedAt: at(WEEK) });
    const trainer = await bank.account();
    await bank.as('authenticated', "select public.record_training($1, 'facil')", [crypto.randomUUID()], trainer);
    await bank.query("update private.xp_log set day = $2 where account = $1", [trainer, WEEK]);
    expect(await played()).toBe(10);
    expect(await played(WEEKS[1])).toBe(0);
  });
});
