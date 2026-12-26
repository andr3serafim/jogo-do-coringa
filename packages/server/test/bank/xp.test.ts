import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';

/** O XP em que cada nível começa (Anexo A da progressão). */
const LEVELS = [
  0, 100, 300, 600, 1000, 1400, 1800, 2200, 2600, 3000, 3600, 4200, 4800, 5400, 6000, 6600, 7200, 7800, 8400, 9000, 9900, 10800, 11700, 12600, 13500,
  14400, 15300, 16200, 17100, 18000, 19300, 20600, 21900, 23200, 24500, 25800, 27100, 28400, 29700, 31000, 32900, 34800, 36700, 38600, 40500, 42400,
  44300, 46200, 48100, 50000,
];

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

/** Uma hora do dia 26/12/2026, em Brasília. */
const at = (time: string, day = '2026-12-26'): string => `${day}T${time}-03:00`;

/** Uma partida entre as duas contas: um recibo para cada, na ordem em que o servidor os entrega. */
async function match(winner: string, loser: string, endedAt: string): Promise<void> {
  await bank.receipt(winner, { opponent: loser, result: 'WIN', endedAt });
  await bank.receipt(loser, { opponent: winner, result: 'LOSS', hpLeft: 0, endedAt });
}

const left = (account: string, endedAt: string, cause: 'CONCEDE' | 'AFK' | 'RECONNECT_TIMEOUT' = 'CONCEDE'): Promise<void> =>
  bank.receipt(account, { opponent: bia, result: 'LOSS', cause, finalBlow: null, leftBy: 'SELF', endedAt });

const xps = async (account: string): Promise<number[]> => (await bank.log(account)).map((row) => row.xp);

it('o banco dos testes é o Postgres 17, como o de verdade', async () => {
  const [row] = await bank.query<{ v: number }>(`select current_setting('server_version_num')::integer as v`);
  expect(row!.v).toBeGreaterThanOrEqual(170_000);
  expect(row!.v).toBeLessThan(180_000);
});

it('a migração deixa o XP e a punição desligados', async () => {
  const migrated = await Bank.open();
  const rows = await migrated.query(`select key, value from private.game_values where key in ('xp_on', 'leave_on') order by key`);
  await migrated.close();
  expect(rows).toEqual([
    { key: 'leave_on', value: 0 },
    { key: 'xp_on', value: 0 },
  ]);
}, 60_000);

describe('a curva', () => {
  it('cada nível começa no XP do Anexo A, e 1 a menos ainda é o anterior', async () => {
    const rows = await bank.query<{ level: number; before: number; start: number }>(
      `select private.level_of(xp) as level, private.level_of(xp - 1) as before, private.level_start(n::integer) as start
       from unnest($1::integer[]) with ordinality as l (xp, n) where n > 1 order by n`,
      [LEVELS],
    );
    expect(rows).toEqual(LEVELS.slice(1).map((start, i) => ({ level: i + 2, before: i + 1, start })));
  });

  it('0 é o nível 1, e depois do 50 são 2.000 por nível, sem fim', async () => {
    const [row] = await bank.query(
      `select private.level_of(0) as zero, private.level_of(51999) as last50, private.level_of(52000) as first51, private.level_of(150000) as l100,
              private.level_start(1) as start1, private.level_start(51) as start51, private.level_start(100) as start100`,
    );
    expect(row).toEqual({ zero: 1, last50: 50, first51: 51, l100: 100, start1: 0, start51: 52_000, start100: 150_000 });
  });
});

describe('quanto a partida vale', () => {
  it.each([
    ['ATTACK', 100],
    ['ABSOLUTE_ATTACK', 150],
    ['REFLECT', 150],
    ['EXODIA', 300],
  ] as const)('vitória com %s: %i', async (finalBlow, xp) => {
    await bank.receipt(ana, { opponent: bia, finalBlow, endedAt: at('12:00:00') });
    expect(await bank.log(ana)).toMatchObject([{ reason: 'WIN', pool: 'PEOPLE', day: '2026-12-26', full_xp: xp, xp }]);
  });

  it('derrota completa: 20, seja qual for o golpe', async () => {
    await bank.receipt(ana, { opponent: bia, result: 'LOSS', finalBlow: 'EXODIA', endedAt: at('12:00:00') });
    expect(await bank.log(ana)).toMatchObject([{ reason: 'LOSS', full_xp: 20, xp: 20 }]);
  });

  it('guarda o nível de antes e o de depois', async () => {
    await bank.receipt(ana, { opponent: bia, finalBlow: 'EXODIA', endedAt: at('12:00:00') });
    expect(await bank.log(ana)).toMatchObject([{ level_before: 1, level_after: 3 }]);
    expect(await bank.profile(ana)).toEqual({ xp: 300, level: 3, top_level: 3 });
  });

  it('vale o preço do dia em que se jogou, e não o do dia em que o recibo chegou', async () => {
    await bank.set('xp_win', 500, at('00:00:00', '2026-12-27'));
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00', '2026-12-27') });
    expect(await xps(ana)).toEqual([100, 500]);
  });

  it('o adversário saiu, ou os dois caíram: nada', async () => {
    await bank.receipt(ana, { opponent: bia, cause: 'CONCEDE', finalBlow: null, leftBy: 'OPPONENT', endedAt: at('12:00:00') });
    await bank.receipt(ana, { opponent: bia, result: 'NONE', cause: 'ABANDONED', finalBlow: null, endedAt: at('13:00:00') });
    expect(await bank.log(ana)).toMatchObject([
      { reason: 'OPPONENT_LEFT', full_xp: 0, xp: 0 },
      { reason: 'NO_RESULT', full_xp: 0, xp: 0 },
    ]);
  });
});

describe('contra a mesma conta', () => {
  it('a partir da 4ª partida, depois de 3 vitórias, nada para os dois', async () => {
    for (const hour of ['12', '13', '14', '15']) await match(ana, bia, at(`${hour}:00:00`));
    expect(await xps(ana)).toEqual([100, 100, 100, 0]);
    expect(await xps(bia)).toEqual([20, 20, 20, 0]);
  });

  it('quem perdeu as 3 também não ganha ao vencer a 4ª, e o dia seguinte recomeça', async () => {
    for (const hour of ['12', '13', '14']) await match(ana, bia, at(`${hour}:00:00`));
    await match(bia, ana, at('15:00:00'));
    await match(bia, ana, at('15:00:00', '2026-12-27'));
    expect(await xps(ana)).toEqual([100, 100, 100, 0, 20]);
    expect(await xps(bia)).toEqual([20, 20, 20, 0, 100]);
    expect((await bank.log(bia))[3]).toMatchObject({ reason: 'WIN', full_xp: 100, xp: 0 });
  });

  it('2 a 2 ainda paga: o limite é de um dos dois chegar a 3', async () => {
    await match(ana, bia, at('12:00:00'));
    await match(bia, ana, at('13:00:00'));
    await match(ana, bia, at('14:00:00'));
    await match(bia, ana, at('15:00:00'));
    await match(ana, bia, at('16:00:00'));
    await match(ana, bia, at('17:00:00'));
    expect(await xps(ana)).toEqual([100, 20, 100, 20, 100, 0]);
  });

  it('a vitória por saída não gasta o limite', async () => {
    for (const hour of ['09', '10', '11']) {
      await bank.receipt(ana, { opponent: bia, cause: 'CONCEDE', finalBlow: null, leftBy: 'OPPONENT', endedAt: at(`${hour}:00:00`) });
    }
    await match(ana, bia, at('12:00:00'));
    expect(await xps(ana)).toEqual([0, 0, 0, 100]);
  });

  it('os limites são por adversário', async () => {
    for (const hour of ['12', '13', '14', '15']) await match(ana, bia, at(`${hour}:00:00`));
    await match(ana, await bank.account(), at('16:00:00'));
    expect((await xps(ana)).at(-1)).toBe(100);
  });

  it('recibos fora de ordem: no máximo 3 vitórias pagas', async () => {
    for (const hour of ['15', '12', '14', '13']) await match(ana, bia, at(`${hour}:00:00`));
    expect((await xps(ana)).sort()).toEqual([0, 100, 100, 100]);
    expect((await xps(bia)).sort()).toEqual([0, 20, 20, 20]);
  });
});

describe('contra convidados', () => {
  it('100 no dia, somados', async () => {
    await bank.receipt(ana, { endedAt: at('12:00:00') });
    await bank.receipt(ana, { endedAt: at('13:00:00') });
    expect(await bank.log(ana)).toMatchObject([
      { pool: 'GUEST', full_xp: 100, xp: 100 },
      { pool: 'GUEST', full_xp: 100, xp: 0 },
    ]);
  });

  it('a partida que alcança o limite paga o que falta para ele', async () => {
    await bank.receipt(ana, { result: 'LOSS', endedAt: at('12:00:00') });
    await bank.receipt(ana, { endedAt: at('13:00:00') });
    expect(await bank.log(ana)).toMatchObject([
      { full_xp: 20, xp: 20 },
      { full_xp: 100, xp: 80 },
    ]);
  });

  it('o limite não gasta o de contas, nem o contrário', async () => {
    await bank.receipt(ana, { endedAt: at('12:00:00') });
    await bank.receipt(ana, { opponent: bia, endedAt: at('13:00:00') });
    expect(await xps(ana)).toEqual([100, 100]);
  });

  it('o dia vira à meia-noite de Brasília', async () => {
    await bank.receipt(ana, { endedAt: at('23:59:59') });
    await bank.receipt(ana, { endedAt: at('00:00:00', '2026-12-27') });
    expect(await bank.log(ana)).toMatchObject([
      { day: '2026-12-26', xp: 100 },
      { day: '2026-12-27', xp: 100 },
    ]);
  });

  it('o recibo de ontem que chega hoje conta no limite de ontem', async () => {
    await bank.receipt(ana, { endedAt: at('12:00:00', '2026-12-27') });
    await bank.receipt(ana, { endedAt: at('12:00:00') });
    expect(await xps(ana)).toEqual([100, 100]);
  });
});

describe('sair da partida', () => {
  it.each(['CONCEDE', 'AFK', 'RECONNECT_TIMEOUT'] as const)('com a punição desligada, sair por %s não custa', async (cause) => {
    await bank.give(ana, 1000);
    await left(ana, at('12:00:00'), cause);
    expect((await bank.log(ana))[1]).toMatchObject({ reason: 'LEFT_FREE', full_xp: 0, xp: 0 });
  });

  it('a saída de antes de ligar é de graça, mesmo chegando depois, e não conta como a primeira do dia', async () => {
    await bank.give(ana, 1000);
    await bank.set('leave_on', 1, at('12:00:00'));
    await left(ana, at('11:00:00'));
    await left(ana, at('14:00:00'));
    expect((await bank.log(ana)).slice(1)).toMatchObject([
      { reason: 'LEFT_FREE', xp: 0 },
      { reason: 'LEFT', xp: -50 },
    ]);
  });

  it('50, 100, 150 e 150, e o nível pode cair', async () => {
    await bank.give(ana, 1000);
    await bank.set('leave_on', 1, at('00:00:00'));
    for (const hour of ['12', '13', '14', '15']) await left(ana, at(`${hour}:00:00`));
    expect((await xps(ana)).slice(1)).toEqual([-50, -100, -150, -150]);
    expect(await bank.profile(ana)).toEqual({ xp: 550, level: 3, top_level: 5 });
  });

  it('a conta recomeça no dia seguinte', async () => {
    await bank.give(ana, 1000);
    await bank.set('leave_on', 1, at('00:00:00'));
    await left(ana, at('12:00:00'));
    await left(ana, at('12:00:00', '2026-12-27'));
    expect((await xps(ana)).slice(1)).toEqual([-50, -50]);
  });

  it('o XP nunca fica abaixo de zero, e a saída seguinte já é a segunda', async () => {
    await bank.give(ana, 30);
    await bank.set('leave_on', 1, at('00:00:00'));
    await left(ana, at('12:00:00'));
    await left(ana, at('13:00:00'));
    expect((await bank.log(ana)).slice(1)).toMatchObject([
      { full_xp: -50, xp: -30 },
      { full_xp: -100, xp: 0 },
    ]);
  });

  it('não olha o limite do dia, e o que ela tira não devolve limite de convidado', async () => {
    await bank.set('leave_on', 1, at('00:00:00'));
    await bank.receipt(ana, { endedAt: at('12:00:00') });
    await bank.receipt(ana, { result: 'LOSS', cause: 'AFK', finalBlow: null, leftBy: 'SELF', endedAt: at('13:00:00') });
    await bank.receipt(ana, { endedAt: at('14:00:00') });
    expect(await xps(ana)).toEqual([100, -50, 0]);
  });

  it('o maior nível já alcançado fica', async () => {
    await bank.give(ana, 900);
    await bank.set('leave_on', 1, at('00:00:00'));
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    await left(ana, at('13:00:00'));
    expect(await bank.profile(ana)).toEqual({ xp: 950, level: 4, top_level: 5 });
  });
});

describe('o recibo nunca se perde', () => {
  it('o mesmo recibo duas vezes: um pagamento', async () => {
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    expect(await xps(ana)).toEqual([100]);
  });

  it('com o XP desligado o recibo espera, e é pago quando liga', async () => {
    await bank.set('xp_on', 0, '-infinity');
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    expect(await bank.log(ana)).toEqual([]);
    expect(await bank.profile(ana)).toBeUndefined();
    await bank.set('xp_on', 1, '-infinity');
    await bank.receipt(ana, { opponent: bia, endedAt: at('13:00:00') });
    expect(await xps(ana)).toEqual([100, 100]);
  });

  it('a conta que falha não segura as outras, e é refeita depois', async () => {
    const [value] = await bank.query<{ value: number }>(`delete from private.game_values where key = 'xp_loss' returning value`);
    await bank.receipt(ana, { opponent: bia, result: 'LOSS', endedAt: at('12:00:00') });
    await bank.receipt(ana, { opponent: bia, endedAt: at('13:00:00') });
    expect(await xps(ana)).toEqual([100]);
    expect(bank.warnings.length).toBeGreaterThan(0);
    expect(bank.warnings.join()).not.toContain(ana);

    await bank.set('xp_loss', value!.value, '-infinity');
    await bank.receipt(ana, { opponent: bia, endedAt: at('14:00:00') });
    expect(await xps(ana)).toEqual([20, 100, 100]);
  });

  it.each(['curve', 'xp_win', 'guest_cap', 'pair_wins', 'leave_xp'])('sem o valor %s, o recibo fica gravado e espera, em vez de valer zero', async (key) => {
    await bank.set('leave_on', 1, at('00:00:00'));
    await bank.query('delete from private.game_values where key = $1', [key]);
    if (key === 'leave_xp') await left(ana, at('12:00:00'));
    else await bank.receipt(ana, { opponent: key === 'guest_cap' ? null : bia, endedAt: at('12:00:00') });
    expect(await bank.query('select account from private.receipts')).toEqual([{ account: ana }]);
    expect(await bank.log(ana)).toEqual([]);
  });

  it('o adversário exclui a conta: o XP dado fica, e a partida seguinte paga', async () => {
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    await bank.query('delete from auth.users where id = $1', [bia]);
    await bank.receipt(ana, { opponent: bia, endedAt: at('13:00:00') });
    expect(await xps(ana)).toEqual([100, 100]);
  });

  it('excluir a conta apaga o perfil e o extrato dela, e só os dela', async () => {
    await match(ana, bia, at('12:00:00'));
    await bank.query('delete from auth.users where id = $1', [ana]);
    expect(await bank.log(ana)).toEqual([]);
    expect(await bank.profile(ana)).toBeUndefined();
    expect(await xps(bia)).toEqual([20]);
  });
});
