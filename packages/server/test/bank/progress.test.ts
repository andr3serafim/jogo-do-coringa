import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';
import type { Role } from './bank.ts';

interface Game {
  code: string | null;
  gameNo: number;
  endedAt: string;
  appliedAt: string;
  reason: string;
  pool: string;
  fullXp: number;
  xp: number;
  levelBefore: number;
  levelAfter: number;
  coins: number;
  prize: { coins: number; items: Record<string, number> } | null;
  achievements: unknown[];
}
interface Progress {
  on: boolean;
  xp: number;
  level: number;
  topLevel: number;
  have: number;
  need: number;
  nextLoss: number | null;
  nickname: string | null;
  nicknameFreeAt: string | null;
  coins: number | null;
  card: { open: boolean; turned: number } | null;
  achievements: boolean;
  worn: { frame: string | null; title: string | null };
  shop: boolean;
  friends: boolean;
  ranking: boolean;
  podium: object | null;
  games: Game[];
  losses: Game[];
}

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

/** Chama uma função pública e devolve o que ela devolveu; a recusa vira o código do erro. */
async function call<T>(role: Role, sql: string, params: unknown[] = [], account = ''): Promise<T> {
  const { rows, code } = await bank.as<{ out: T }>(role, `select public.${sql} as out`, params, account);
  if (code !== undefined) throw new Error(code);
  return rows[0]!.out;
}
const progress = (account = ana): Promise<Progress> => call('authenticated', 'my_progress()', [], account);
const train = (id: string, level: string, account = ana): Promise<{ xp: number }> =>
  call('authenticated', 'record_training($1, $2)', [id, level], account);
const dismiss = (until: string | null, account = ana): Promise<void> => call('authenticated', 'dismiss_losses($1)', [until], account);
const leave = (endedAt: string): Promise<void> =>
  bank.receipt(ana, { opponent: bia, result: 'LOSS', cause: 'CONCEDE', finalBlow: null, leftBy: 'SELF', endedAt });
/** A hora de agora menos alguns segundos, para a saída cair no dia de hoje. */
const ago = (seconds: number): string => new Date(Date.now() - seconds * 1000).toISOString();

describe('quem pode chamar', () => {
  it.each([
    ['my_progress()', ['authenticated']],
    ['dismiss_losses(now())', ['authenticated']],
    [`record_training('a1', 'facil')`, ['authenticated']],
    ['my_wallet()', ['authenticated']],
    ['turn_card(1)', ['authenticated']],
    ['my_achievements()', ['authenticated']],
    [`buy('nada', 1)`, ['authenticated']],
    [`wear('frame', null)`, ['authenticated']],
    [`seat_card('00000000-0000-4000-8000-000000000000')`, ['service_role']],
    ['xp_table()', ['service_role']],
  ] as [string, Role[]][])('%s: só %s', async (fn, allowed) => {
    for (const role of ['anon', 'authenticated', 'service_role'] as const) {
      for (const schema of ['public', 'private']) {
        const { code } = await bank.as(role, `select ${schema}.${fn}`, [], ana);
        expect([schema, role, code]).toEqual([schema, role, allowed.includes(role) ? undefined : '42501']);
      }
    }
  });

  it('sem sessão, nada', async () => {
    for (const fn of ['my_progress()', 'dismiss_losses(now())', `record_training('a1', 'facil')`, 'my_wallet()', 'turn_card(1)', 'my_achievements()', `buy('nada', 1)`, `wear('frame', null)`]) {
      expect((await bank.as('authenticated', `select public.${fn}`)).code).toBe('42501');
    }
  });

  it.each(['game_values', 'profiles', 'xp_log'])('ninguém lê a tabela %s direto', async (table) => {
    for (const role of ['anon', 'authenticated', 'service_role'] as const) {
      expect((await bank.as(role, `select * from private.${table}`)).code).toBe('42501');
    }
    expect(await bank.query(`select relrowsecurity as rls from pg_class where oid = $1::regclass`, [`private.${table}`])).toEqual([{ rls: true }]);
  });
});

describe('o progresso', () => {
  it('conta nova', async () => {
    expect(await progress()).toEqual({
      on: true,
      xp: 0,
      level: 1,
      topLevel: 1,
      have: 0,
      need: 100,
      nextLoss: null,
      nickname: null,
      nicknameFreeAt: null,
      coins: null,
      card: null,
      achievements: false,
      worn: { frame: null, title: null },
      shop: false,
      friends: false,
      ranking: false,
      podium: null,
      games: [],
      losses: [],
    });
  });

  it.each([
    [1320, 5, 320, 400],
    [50_500, 50, 500, 2000],
    [53_000, 51, 1000, 2000],
  ])('com %i de XP: nível %i, %i de %i', async (xp, level, have, need) => {
    await bank.give(ana, xp);
    expect(await progress()).toMatchObject({ xp, level, topLevel: level, have, need });
  });

  it('paga o recibo que esperava, e não conta quem era o adversário', async () => {
    await bank.set('xp_on', 0, '-infinity');
    await bank.receipt(ana, { opponent: bia, finalBlow: 'REFLECT', endedAt: '2026-12-26T12:00:00Z' });
    expect(await progress()).toMatchObject({ on: false, xp: 0, level: 1, games: [] });

    await bank.set('xp_on', 1, '-infinity');
    const seen = await progress();
    expect(seen).toMatchObject({ on: true, xp: 150, level: 2, have: 50, need: 200 });
    expect(seen.games).toEqual([
      {
        code: 'K7M2QX',
        gameNo: 1,
        endedAt: expect.stringContaining('2026-12-26T12:00:00') as string,
        appliedAt: expect.any(String) as string,
        reason: 'WIN',
        pool: 'PEOPLE',
        fullXp: 150,
        xp: 150,
        levelBefore: 1,
        levelAfter: 2,
        coins: 0,
        prize: null,
        achievements: [],
      },
    ]);
    expect(JSON.stringify(seen)).not.toContain(bia);
    expect(JSON.stringify(seen)).not.toContain(ana);
  });

  it('só as 10 últimas, da mais nova para a mais velha, e só as da pessoa', async () => {
    for (let gameNo = 1; gameNo <= 12; gameNo += 1) {
      await bank.receipt(ana, { opponent: bia, gameNo, endedAt: `2026-12-${gameNo + 10}T12:00:00Z` });
    }
    await bank.receipt(bia, { opponent: ana, gameNo: 99, endedAt: '2026-12-30T12:00:00Z' });
    expect((await progress()).games.map((game) => game.gameNo)).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
  });

  it('a conta que acabou de ser excluída, com o login ainda valendo, não dá erro nem cria perfil', async () => {
    await bank.query('delete from auth.users where id = $1', [ana]);
    expect(await progress()).toMatchObject({ xp: 0, level: 1, games: [] });
    expect(await bank.query('select account from private.profiles')).toEqual([]);
  });
});

describe('o que se perde por sair', () => {
  beforeEach(() => bank.set('leave_on', 1, '-infinity'));

  it('quanto custa sair agora: 50, e 150 depois de três saídas', async () => {
    expect((await progress()).nextLoss).toBe(50);
    for (const seconds of [3, 2, 1]) await leave(ago(seconds));
    expect((await progress()).nextLoss).toBe(150);
  });

  it('com a punição desligada não há custo', async () => {
    await bank.set('leave_on', 0, '-infinity');
    expect((await progress()).nextLoss).toBeNull();
  });

  it('a perda do primeiro recibo de uma conta também é avisada', async () => {
    await leave(ago(1));
    expect((await progress()).losses).toMatchObject([{ reason: 'LEFT', fullXp: -50, xp: 0 }]);
  });

  it('a perda aparece até ser vista, e uma nova volta a aparecer', async () => {
    await bank.give(ana, 1000);
    await leave(ago(3));
    await leave(ago(2));
    const { losses } = await progress();
    expect(losses.map((loss) => loss.xp)).toEqual([-50, -100]);
    expect((await progress()).losses).toHaveLength(2);

    // O navegador passa a hora por `Date`, que corta os microssegundos: ainda assim a perda some.
    await dismiss(new Date(losses[1]!.appliedAt).toISOString());
    expect((await progress()).losses).toEqual([]);

    await leave(ago(1));
    expect((await progress()).losses.map((loss) => loss.xp)).toEqual([-150]);
    expect((await progress()).games).toHaveLength(4);
  });

  it('não dá para calar o futuro, nem voltar atrás, nem calar tudo com uma hora vazia', async () => {
    await bank.give(ana, 1000);
    await dismiss('2099-01-01T00:00:00Z');
    await dismiss('2020-01-01T00:00:00Z');
    await dismiss(null);
    await leave(ago(1));
    expect((await progress()).losses).toHaveLength(1);
    await dismiss(null);
    expect((await progress()).losses).toHaveLength(1);
    const [row] = await bank.query<{ ok: boolean }>(`select losses_seen_at > now() - interval '1 minute' as ok from private.profiles`);
    expect(row!.ok).toBe(true);
  });

  it('quem ainda não tem perfil também pode dar a perda por vista', async () => {
    await dismiss(ago(0));
    expect(await bank.query('select account from private.profiles')).toEqual([{ account: ana }]);
  });
});

describe('o treino', () => {
  it('10, 20 e 40, um limite só, e a que não paga não deixa linha', async () => {
    expect([await train('a1', 'facil'), await train('a2', 'medio'), await train('a3', 'dificil')]).toEqual([{ xp: 10 }, { xp: 20 }, { xp: 40 }]);
    expect([await train('a4', 'dificil'), await train('a5', 'dificil')]).toEqual([{ xp: 30 }, { xp: 0 }]);
    const { xp, games } = await progress();
    expect(xp).toBe(100);
    expect(games).toHaveLength(4);
    expect(games.map((game) => [game.code, game.reason, game.pool])).toEqual(Array(4).fill([null, 'TRAINING', 'TRAINING']));
  });

  it('a mesma partida duas vezes paga uma, e diz o mesmo número', async () => {
    expect(await train('mb2x-9f', 'dificil')).toEqual({ xp: 40 });
    expect(await train('mb2x-9f', 'dificil')).toEqual({ xp: 40 });
    expect((await progress()).xp).toBe(40);
  });

  it('nível ou número de partida que não existe: recusado', async () => {
    for (const [id, level] of [
      ['a1', 'impossivel'],
      ['a1', null],
      ['A1', 'facil'],
      ['', 'facil'],
      [null, 'facil'],
      ['a'.repeat(41), 'facil'],
    ]) {
      expect((await bank.as('authenticated', 'select public.record_training($1, $2)', [id, level], ana)).code).toBe('22023');
    }
    expect(await bank.log(ana)).toEqual([]);
  });

  it('com o XP desligado, zero e sem linha', async () => {
    await bank.set('xp_on', 0, '-infinity');
    expect(await train('a1', 'dificil')).toEqual({ xp: 0 });
    expect(await bank.log(ana)).toEqual([]);
  });
});

describe('o que o servidor do jogo pergunta', () => {
  const card = (account: string): Promise<unknown> => call('service_role', 'seat_card($1)', [account]);
  const NOTHING = { frame: null, title: null };

  it('o nível da cadeira: o da conta, 1 para quem ainda não tem perfil', async () => {
    await bank.give(ana, 1320);
    expect(await card(ana)).toEqual({ level: 5, nickname: null, ...NOTHING });
    expect(await card(bia)).toEqual({ level: 1, nickname: null, ...NOTHING });
  });

  it('com o XP desligado não há nível', async () => {
    await bank.set('xp_on', 0, '-infinity');
    expect(await card(ana)).toEqual({ level: null, nickname: null, ...NOTHING });
  });

  it('quanto a partida vale', async () => {
    expect(await call('service_role', 'xp_table()')).toEqual({ win: 100, special: 150, final: 300, loss: 20 });
    await bank.set('xp_on', 0, '-infinity');
    expect(await call('service_role', 'xp_table()')).toBeNull();
  });
});

describe('os guizos no progresso', () => {
  beforeEach(async () => {
    await bank.set('coins_on', 1, '-infinity');
    await bank.set('daily_on', 1, '-infinity');
  });

  it('o saldo, a Carta do dia, os guizos da partida e o que ela deu ao subir de nível', async () => {
    await bank.receipt(ana, { opponent: bia, hpLeft: 320, endedAt: '2026-12-26T12:00:00Z' });
    await bank.receipt(ana, { opponent: bia, result: 'LOSS', hpLeft: 0, endedAt: '2026-12-26T13:00:00Z' });
    const seen = await progress();
    expect(seen).toMatchObject({ coins: 35, card: { open: true, turned: 0 } });
    expect(seen.games.map(({ coins, prize }) => [coins, prize])).toEqual([
      [2, null],
      [13, { coins: 20, items: {} }],
    ]);

    await call('authenticated', 'turn_card(1)', [], ana);
    expect(await progress()).toMatchObject({ coins: 40, card: { open: false, turned: 1 } });
  });

  it('com só a Carta desligada, o saldo continua', async () => {
    await bank.set('daily_on', 0, '-infinity');
    expect(await progress()).toMatchObject({ coins: 0, card: null });
  });

  it('dois níveis de uma vez, com o ovo: os prêmios somados', async () => {
    await bank.give(ana, 900);
    await bank.receipt(ana, { opponent: bia, finalBlow: 'EXODIA', endedAt: '2026-12-26T12:00:00Z' });
    await bank.receipt(ana, { opponent: bia, finalBlow: 'EXODIA', endedAt: '2026-12-26T13:00:00Z' });
    expect((await progress()).games.slice(0, 2).map(({ levelBefore, levelAfter, prize }) => [levelBefore, levelAfter, prize])).toEqual([
      [5, 6, { coins: 60, items: {} }],
      [4, 5, { coins: 50, items: { ovo: 1 } }],
    ]);
  });

  it('o treino que sobe de nível mostra o prêmio do nível, e nenhum guizo dele', async () => {
    await bank.give(ana, 590);
    await train('a1', 'dificil');
    expect((await progress()).games[0]).toMatchObject({ pool: 'TRAINING', coins: 0, prize: { coins: 20, items: {} } });
  });

  it('quem sobe, cai e sobe de novo lê o prêmio uma vez só, mesmo com tudo pago junto e na mesma hora', async () => {
    await bank.give(ana, 205);
    await bank.set('leave_on', 1, '-infinity');
    await bank.set('xp_on', 0, '-infinity');
    await bank.receipt(ana, { opponent: bia, endedAt: '2026-12-26T12:00:00Z' });
    await leave('2026-12-26T13:00:00Z');
    await bank.receipt(ana, { opponent: bia, endedAt: '2026-12-26T14:00:00Z' });
    await bank.set('xp_on', 1, '-infinity');
    const read = async (): Promise<unknown[]> =>
      (await progress()).games.slice(0, 3).map(({ levelBefore, levelAfter, prize }) => [levelBefore, levelAfter, prize?.coins ?? null]);
    const expected = [
      [2, 3, null],
      [3, 2, null],
      [2, 3, 30],
    ];
    expect(await read()).toEqual(expected);
    await bank.query(`update private.xp_log set applied_at = '2026-12-26T15:00:00Z' where source <> 'antes'`);
    expect(await read()).toEqual(expected);
  });

  it('o prêmio que falhou na hora aparece na partida quando enfim é pago', async () => {
    await bank.set('level_prizes', 'lixo', '-infinity');
    await bank.receipt(ana, { opponent: bia, endedAt: '2026-12-26T12:00:00Z' });
    expect((await progress()).games[0]).toMatchObject({ coins: 11, prize: null });
    await bank.set('level_prizes', { 3: 30 }, '-infinity');
    expect((await progress()).games[0]).toMatchObject({ coins: 11, prize: { coins: 20, items: {} } });
  });
});
