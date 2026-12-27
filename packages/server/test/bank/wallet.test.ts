import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';

let bank: Bank;
let ana: string;
let bia: string;

beforeAll(async () => {
  bank = await Bank.open();
}, 60_000);
afterAll(() => bank.close());

beforeEach(async () => {
  await bank.reset();
  await bank.set('coins_on', 1, '-infinity');
  ana = await bank.account();
  bia = await bank.account();
});

afterEach(async () => {
  expect(await bank.mismatches()).toEqual([]);
});

/** Uma hora do dia 26/12/2026, em Brasília. */
const at = (time: string, day = '2026-12-26'): string => `${day}T${time}-03:00`;
/** Os guizos de cada partida, da mais velha para a mais nova. */
const fromGames = async (account: string): Promise<number[]> =>
  (await bank.wallet(account)).filter(({ reason }) => reason === 'GAME').map(({ coins }) => coins);
const xps = async (account: string): Promise<number[]> => (await bank.log(account)).map((row) => row.xp);

it('a migração deixa os guizos e a Carta do dia desligados', async () => {
  const migrated = await Bank.open();
  const rows = await migrated.query(`select key, value from private.game_values where key in ('coins_on', 'daily_on') order by key`);
  await migrated.close();
  expect(rows).toEqual([
    { key: 'coins_on', value: 0 },
    { key: 'daily_on', value: 0 },
  ]);
}, 60_000);

describe('os guizos da partida', () => {
  it.each([
    [320, 13],
    [500, 15],
    [100, 11],
    [99, 10],
    [0, 10],
  ])('vitória com %i de vida: %i', async (hpLeft, coins) => {
    await bank.receipt(ana, { opponent: bia, hpLeft, endedAt: at('12:00:00') });
    expect((await bank.wallet(ana)).filter(({ reason }) => reason === 'GAME')).toMatchObject([
      { source: `partida:K7M2QX-${Date.parse(at('11:50:00'))}:1`, coins, items: {}, origin: 'EARNED' },
    ]);
  });

  it('derrota completa: 2, seja qual for a vida', async () => {
    await bank.receipt(ana, { opponent: bia, result: 'LOSS', hpLeft: 0, endedAt: at('12:00:00') });
    expect(await fromGames(ana)).toEqual([2]);
  });

  it('o Juízo Final paga o mesmo que as outras vitórias', async () => {
    await bank.receipt(ana, { opponent: bia, finalBlow: 'EXODIA', hpLeft: 250, endedAt: at('12:00:00') });
    expect(await fromGames(ana)).toEqual([12]);
  });

  it('alguém saiu, ou a partida não teve resultado: nada', async () => {
    await bank.receipt(ana, { opponent: bia, result: 'LOSS', cause: 'CONCEDE', finalBlow: null, leftBy: 'SELF', endedAt: at('12:00:00') });
    await bank.receipt(ana, { opponent: bia, cause: 'AFK', finalBlow: null, leftBy: 'OPPONENT', endedAt: at('13:00:00') });
    await bank.receipt(ana, { opponent: bia, result: 'NONE', cause: 'ABANDONED', finalBlow: null, endedAt: at('14:00:00') });
    expect(await bank.wallet(ana)).toEqual([]);
  });

  it('a que alcança o limite do dia paga os guizos inteiros, e a seguinte, nada', async () => {
    for (const hour of ['10', '11', '12']) await bank.receipt(ana, { result: 'LOSS', hpLeft: 0, endedAt: at(`${hour}:00:00`) });
    await bank.receipt(ana, { hpLeft: 320, endedAt: at('13:00:00') });
    await bank.receipt(ana, { hpLeft: 320, endedAt: at('14:00:00') });
    expect(await xps(ana)).toEqual([20, 20, 20, 40, 0]);
    expect(await fromGames(ana)).toEqual([2, 2, 2, 13]);
  });

  it('a quarta vitória sobre a mesma conta: nada para os dois', async () => {
    for (const hour of ['12', '13', '14', '15']) {
      await bank.receipt(ana, { opponent: bia, hpLeft: 50, endedAt: at(`${hour}:00:00`) });
      await bank.receipt(bia, { opponent: ana, result: 'LOSS', hpLeft: 0, endedAt: at(`${hour}:00:00`) });
    }
    expect(await fromGames(ana)).toEqual([10, 10, 10]);
    expect(await fromGames(bia)).toEqual([2, 2, 2]);
  });

  it('o mesmo recibo duas vezes: uma linha', async () => {
    for (let i = 0; i < 2; i += 1) await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    expect(await fromGames(ana)).toEqual([11]);
  });
});

describe('a hora que vale é a da partida', () => {
  it('a de antes de ligar os guizos paga XP, e nenhum guizo', async () => {
    await bank.set('coins_on', 0, '-infinity');
    await bank.set('coins_on', 1, at('12:00:00'));
    await bank.receipt(ana, { opponent: bia, endedAt: at('11:59:59') });
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    expect(await xps(ana)).toEqual([100, 100]);
    expect(await fromGames(ana)).toEqual([11]);
  });

  it('o recibo que chega três dias depois paga os valores do dia em que se jogou', async () => {
    await bank.set('coins_win', 50, at('00:00:00', '2026-12-27'));
    await bank.set('coins_hp', 10, at('00:00:00', '2026-12-27'));
    await bank.receipt(ana, { opponent: bia, hpLeft: 200, endedAt: at('12:00:00', '2026-12-29') });
    await bank.receipt(ana, { opponent: bia, hpLeft: 200, endedAt: at('12:00:00') });
    expect((await fromGames(ana)).sort((a, b) => a - b)).toEqual([12, 70]);
  });

  it('os interruptores faltando valem desligado: o XP não espera por eles', async () => {
    await bank.query(`delete from private.game_values where key = 'coins_on'`);
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    expect(await xps(ana)).toEqual([100]);
    expect(await bank.wallet(ana)).toEqual([]);
  });

  it.each(['coins_win', 'coins_hp'])('sem o valor %s, o recibo espera inteiro, e o XP e os guizos entram juntos depois', async (key) => {
    const [value] = await bank.query<{ value: number }>('delete from private.game_values where key = $1 returning value', [key]);
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    expect(await xps(ana)).toEqual([]);
    expect(await bank.wallet(ana)).toEqual([]);

    await bank.set(key, value!.value, '-infinity');
    await bank.receipt(ana, { opponent: bia, endedAt: at('13:00:00') });
    expect(await xps(ana)).toEqual([100, 100]);
    expect(await fromGames(ana)).toEqual([11, 11]);
  });

  it('um ganho posto em zero não prende o XP, e não deixa linha', async () => {
    await bank.set('coins_loss', 0, '-infinity');
    await bank.set('coins_hp', 0, '-infinity');
    await bank.receipt(ana, { opponent: bia, result: 'LOSS', hpLeft: 0, endedAt: at('12:00:00') });
    await bank.receipt(ana, { opponent: bia, hpLeft: 400, endedAt: at('13:00:00') });
    expect(await xps(ana)).toEqual([20, 100]);
    expect(await fromGames(ana)).toEqual([10]);
  });
});

describe('o extrato', () => {
  it('o saldo é a soma das linhas, e a mesma fonte nunca paga duas vezes', async () => {
    const deliver = async (source: string, coins: number, items = {}): Promise<unknown> =>
      (await bank.query<{ out: boolean }>(`select private.deliver($1, $2, 'GIFT', $3, $4::jsonb) as out`, [ana, source, coins, JSON.stringify(items)]))[0]!.out;
    expect(await deliver('autor:teste', 50)).toBe(true);
    expect(await deliver('autor:teste', 70)).toBe(false);
    expect(await deliver('autor:acerto', -20)).toBe(true);
    expect(await deliver('autor:ovo', 0, { ovo: 1 })).toBe(true);
    expect(await deliver('autor:nada', 0)).toBe(false);
    expect(await bank.query('select private.coins_of($1) as ana, private.coins_of($2) as bia', [ana, bia])).toEqual([{ ana: 30, bia: 0 }]);
    expect((await bank.wallet(ana)).map(({ source }) => source).sort()).toEqual(['autor:acerto', 'autor:ovo', 'autor:teste']);
  });

  it('a linha guarda o dia de Brasília em que foi escrita, na mesma hora', async () => {
    await bank.query(`select private.deliver($1, 'autor:teste', 'GIFT', 1)`, [ana]);
    const [row] = await bank.query(`select day = private.game_day(at) as same, at = date_trunc('milliseconds', at) as millis, now() - at < interval '1 minute' as fresh
      from private.wallet_log`);
    expect(row).toEqual({ same: true, millis: true, fresh: true });
  });

  it('ninguém lê a tabela nem chama as funções de dentro', async () => {
    for (const role of ['anon', 'authenticated', 'service_role'] as const) {
      expect((await bank.as(role, 'select * from private.wallet_log', [], ana)).code).toBe('42501');
      expect((await bank.as(role, `select private.deliver($1, 'autor:eu', 'GIFT', 999)`, [ana], ana)).code).toBe('42501');
      expect((await bank.as(role, 'select private.coins_of($1)', [ana], ana)).code).toBe('42501');
    }
    expect(await bank.query(`select relrowsecurity as rls from pg_class where oid = 'private.wallet_log'::regclass`)).toEqual([{ rls: true }]);
  });

  it('excluir a conta apaga os guizos dela, e só os dela', async () => {
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    await bank.receipt(bia, { opponent: ana, result: 'LOSS', hpLeft: 0, endedAt: at('12:00:00') });
    await bank.query('delete from auth.users where id = $1', [ana]);
    expect(await bank.wallet(ana)).toEqual([]);
    expect(await fromGames(bia)).toEqual([2]);
  });
});
