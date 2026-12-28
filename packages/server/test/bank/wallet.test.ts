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

describe('os prêmios de nível', () => {
  /** O que cada nível pagou: `{ 'nivel:3': 30, 'nivel:5:ovo': { ovo: 1 } }`. */
  const prizes = async (account: string): Promise<Record<string, unknown>> =>
    Object.fromEntries(
      (await bank.wallet(account)).filter(({ reason }) => reason === 'LEVEL').map(({ source, coins, items }) => [source, coins === 0 ? items : coins]),
    );
  /** O que acontece sempre que a web pergunta pelo progresso. */
  const visit = (account: string): Promise<unknown> => bank.query('select private.apply_pending($1)', [account]);
  const train = async (id: string, level = 'dificil'): Promise<unknown> =>
    (await bank.as<{ out: unknown }>('authenticated', 'select public.record_training($1, $2) as out', [id, level], ana)).rows[0]?.out;
  const UNTIL_7 = { 'nivel:2': 20, 'nivel:3': 30, 'nivel:4': 20, 'nivel:5': 50, 'nivel:5:ovo': { ovo: 1 }, 'nivel:6': 60, 'nivel:7': 20 };

  it('chegar ao nível 2 paga 20, no mesmo recibo', async () => {
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    expect(await prizes(ana)).toEqual({ 'nivel:2': 20 });
  });

  it('quem salta níveis recebe todos', async () => {
    await bank.give(ana, 100);
    await visit(ana);
    await bank.set('xp_on', 0, '-infinity');
    for (const hour of ['12', '13']) await bank.receipt(ana, { opponent: bia, finalBlow: 'EXODIA', endedAt: at(`${hour}:00:00`) });
    expect(await prizes(ana)).toEqual({ 'nivel:2': 20 });
    await bank.set('xp_on', 1, '-infinity');
    await visit(ana);
    expect(await prizes(ana)).toEqual({ 'nivel:2': 20, 'nivel:3': 30, 'nivel:4': 20 });
  });

  it('o nível 5 dá 50 guizos e um ovo', async () => {
    await bank.give(ana, 950);
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    expect(await prizes(ana)).toMatchObject({ 'nivel:5': 50, 'nivel:5:ovo': { ovo: 1 } });
  });

  it('cair de nível e subir de novo não paga outra vez', async () => {
    await bank.give(ana, 310);
    await bank.set('leave_on', 1, at('00:00:00'));
    await visit(ana);
    await bank.receipt(ana, { opponent: bia, result: 'LOSS', cause: 'CONCEDE', finalBlow: null, leftBy: 'SELF', endedAt: at('12:00:00') });
    expect(await bank.profile(ana)).toMatchObject({ level: 2, top_level: 3 });
    await bank.receipt(ana, { opponent: bia, endedAt: at('13:00:00') });
    expect(await bank.profile(ana)).toMatchObject({ level: 3 });
    expect(await prizes(ana)).toEqual({ 'nivel:2': 20, 'nivel:3': 30 });
  });

  it('quem já estava no nível 7 recebe o atrasado ao ligar, uma vez só, mesmo que hoje esteja abaixo', async () => {
    await bank.set('coins_on', 0, '-infinity');
    await bank.give(ana, 1800);
    await bank.query('update private.profiles set xp = 0 where account = $1', [ana]);
    await bank.query('update private.xp_log set xp = 0 where account = $1', [ana]);
    await visit(ana);
    expect(await bank.wallet(ana)).toEqual([]);
    await bank.set('coins_on', 1, '-infinity');
    await visit(ana);
    await visit(ana);
    expect(await prizes(ana)).toEqual(UNTIL_7);
  });

  it('acima do 50, 20 por nível', async () => {
    await bank.give(ana, 54_000);
    await visit(ana);
    const paid = await prizes(ana);
    expect(paid).toMatchObject({ 'nivel:49': 20, 'nivel:50': 500, 'nivel:51': 20, 'nivel:52': 20 });
    // Até o 50, dez níveis têm valor próprio (§10) e 39 pagam 20; mais o 51 e o 52.
    expect(await bank.query('select private.coins_of($1) as total', [ana])).toEqual([{ total: 1910 + 39 * 20 + 40 }]);
  });

  it('subir de nível no treino paga o nível, e nada pelo treino', async () => {
    await bank.give(ana, 90);
    expect(await train('a1')).toEqual({ xp: 40 });
    expect(await bank.wallet(ana)).toMatchObject([{ source: 'nivel:2', coins: 20 }]);
  });

  it('com os guizos desligados, ninguém recebe', async () => {
    await bank.set('coins_on', 0, '-infinity');
    await bank.give(ana, 90);
    await train('a1');
    await visit(ana);
    expect(await bank.wallet(ana)).toEqual([]);
  });

  it.each([
    ['level_prizes', undefined],
    ['level_prizes', 'lixo'],
    ['level_prizes', { 3: 'abc' }],
    ['level_items', undefined],
    ['level_items', 'lixo'],
    ['level_items', { 3: 'lixo' }],
    ['level_coins', undefined],
  ])('%s estragado (%j): o XP entra, nada é pago errado, e o conserto paga tudo', async (key, broken) => {
    const [value] = await bank.query<{ value: unknown }>('delete from private.game_values where key = $1 returning value', [key]);
    if (broken !== undefined) await bank.set(key, broken, '-infinity');
    await bank.give(ana, 290);
    expect(await train('a1')).toEqual({ xp: 40 });
    await bank.receipt(ana, { opponent: bia, endedAt: at('12:00:00') });
    expect(await xps(ana)).toEqual([290, 100, 40]);
    expect(await prizes(ana)).toEqual({});
    expect(bank.warnings.length).toBeGreaterThan(0);
    expect(bank.warnings.join()).not.toContain(ana);

    await bank.set(key, value!.value, '-infinity');
    await visit(ana);
    expect(await prizes(ana)).toEqual({ 'nivel:2': 20, 'nivel:3': 30 });
  });

  it('o nível comum posto em zero não paga nada, e os outros seguem', async () => {
    await bank.set('level_coins', 0, '-infinity');
    await bank.give(ana, 300);
    await visit(ana);
    expect(await prizes(ana)).toEqual({ 'nivel:3': 30 });
  });

  it('um item novo num nível já pago chega sozinho, sem repetir os guizos', async () => {
    await bank.give(ana, 1800);
    await visit(ana);
    await bank.set('level_items', { 3: { chapeu: 2 }, 5: { ovo: 1 } }, '-infinity');
    await visit(ana);
    expect(await prizes(ana)).toEqual({ ...UNTIL_7, 'nivel:3:chapeu': { chapeu: 2 } });
  });
});
