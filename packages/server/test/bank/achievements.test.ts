import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Feats } from '../../src/core/feats.ts';
import type { Receipt } from '../../src/core/receipts.ts';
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
  ana = await bank.account();
  bia = await bank.account();
});

afterEach(async () => {
  expect(await bank.mismatches()).toEqual([]);
});

type Game = Partial<Omit<Receipt, 'account' | 'endedAt' | 'feats'>> & { feats?: Partial<Feats> };

/** Uma hora do dia 26/12/2026, em Brasília. */
const at = (time: string): string => `2026-12-26T${time}-03:00`;

/** Uma partida da Ana contra a Bia, se `game` não diz outra coisa. */
const play = (game: Game = {}, time = '12:00:00'): Promise<void> =>
  bank.receipt(ana, { opponent: bia, ...game, feats: (game.feats ?? {}) as Feats, endedAt: at(time) });

const train = (id: string, level: string): Promise<unknown> => bank.as('authenticated', 'select public.record_training($1, $2)', [id, level], ana);

interface Count {
  id: string;
  best: number;
  current: number;
}

const counts = (): Promise<Count[]> => bank.query<Count>('select id, best, current from private.achievement_counts($1)', [ana]);
const countOf = async (id: string): Promise<Omit<Count, 'id'> | undefined> => {
  const found = (await counts()).find((count) => count.id === id);
  return found && { best: found.best, current: found.current };
};
/** Só o que passou de zero. */
const done = async (): Promise<Record<string, number>> =>
  Object.fromEntries((await counts()).filter(({ best }) => best > 0).map(({ id, best }) => [id, best]));

const LOSS: Game = { result: 'LOSS', hpLeft: 0 };
const EXODIA: Game = { finalBlow: 'EXODIA' };

interface Step {
  goal: number;
  medal: string;
  coins: number;
  items?: Record<string, number>;
}
interface Achievement {
  id: string;
  secret?: boolean;
  steps: Step[];
}

/** Uma medalha que uma partida ou uma carta deu. */
interface Won {
  id: string;
  step: number;
  medal: string;
  coins: number;
  items: Record<string, number>;
}
interface Turn {
  card: { number: number } | null;
  achievements: Won[];
  wallet: { log: Move[] };
}
interface Move {
  reason: string;
  coins: number;
  items: Record<string, number>;
  achievement: { id: string; step: number } | null;
}
/** Uma conquista como a tela a recebe. Da secreta por ganhar, só `secret`. */
interface Shown {
  id?: string;
  secret: boolean;
  have?: number;
  steps?: (Step & { at: string | null })[];
}

const catalog = async (): Promise<Achievement[]> =>
  (await bank.query<{ value: Achievement[] }>(`select value from private.game_values where key = 'achievements'`))[0]!.value;

describe('o catálogo', () => {
  it('nasce desligado', async () => {
    expect(await bank.query(`select value from private.game_values where key = 'achievements_on'`)).toEqual([{ value: 0 }]);
  });

  it('o Colecionador entra numa versão nova da lista, no fim, e a de antes fica como estava', async () => {
    const migrated = await Bank.open();
    const versions = await migrated.query<{ value: Achievement[]; first: boolean }>(
      `select value, since = '-infinity' as first from private.game_values where key = 'achievements' order by since`,
    );
    await migrated.close();
    expect(versions.map(({ value, first }) => [value.length, first])).toEqual([
      [31, true],
      [32, false],
    ]);
    expect(versions[1]!.value).toEqual([
      ...versions[0]!.value,
      {
        id: 'colecionador',
        steps: [
          { goal: 3, medal: 'bronze', coins: 15 },
          { goal: 8, medal: 'prata', coins: 40 },
          { goal: 15, medal: 'ouro', coins: 75 },
        ],
      },
    ]);
  }, 60_000);

  it('32 conquistas, 54 medalhas e 1.855 guizos', async () => {
    const steps = (await catalog()).flatMap((one) => one.steps);
    expect([(await catalog()).length, steps.length, steps.reduce((sum, { coins }) => sum + coins, 0)]).toEqual([32, 54, 1855]);
  });

  it('toda conquista tem contagem, e toda contagem está no catálogo', async () => {
    const ids = (await catalog()).map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect((await counts()).map(({ id }) => id).sort()).toEqual([...ids].sort());
  });

  it('as metas sobem, e a cor é a do grau ou, na que se ganha uma vez só, a do prêmio', async () => {
    for (const { id, steps } of await catalog()) {
      const goals = steps.map(({ goal }) => goal);
      expect(goals, id).toEqual([...new Set(goals)].sort((a, b) => a - b));
      const byPrize = steps[0]!.coins <= 20 ? 'bronze' : steps[0]!.coins <= 40 ? 'prata' : 'ouro';
      expect(steps.map(({ medal }) => medal), id).toEqual(steps.length === 1 ? [byPrize] : ['bronze', 'prata', 'ouro']);
    }
  });

  it('duas são secretas, e quatro dão título, sempre no ouro', async () => {
    const all = await catalog();
    expect(all.filter(({ secret }) => secret).map(({ id }) => id)).toEqual(['ultima-gargalhada', 'dois-raios']);
    expect(all.flatMap(({ id, steps }) => steps.filter(({ items }) => items).map(({ medal, items }) => [id, medal, items]))).toEqual([
      ['riso-solto', 'ouro', { 'titulo-cem-risos': 1 }],
      ['roda-grande', 'ouro', { 'titulo-dono-da-roda': 1 }],
      ['juizo-final', 'ouro', { 'titulo-arauto-do-juizo': 1 }],
      ['ultima-gargalhada', 'ouro', { 'titulo-quem-ri-por-ultimo': 1 }],
    ]);
  });
});

describe('cada conquista', () => {
  /** A partida que a dá, quanto ela soma, e as que passam perto. */
  const CASES: [id: string, game: Game, best: number, near: Game[]][] = [
    ['estreia', LOSS, 1, [{ result: 'NONE', cause: 'ABANDONED', finalBlow: null }, { cause: 'AFK', finalBlow: null, leftBy: 'OPPONENT' }]],
    ['primeiro-riso', {}, 1, [LOSS]],
    ['roupa-nova', { look: { deck: 'bestiario', race: 'bufao' } }, 1, [{ look: { deck: 'cordel', race: 'bufao' } }, { look: null }]],
    ['me-da-outra', { gameNo: 2 }, 1, [{ gameNo: 1 }]],
    ['achei-alguem', { origin: 'QUEUE' }, 1, [{ origin: 'INVITE' }]],
    ['fregues-da-feira', LOSS, 1, [{ result: 'NONE', cause: 'ABANDONED', finalBlow: null }]],
    ['riso-solto', {}, 1, [LOSS]],
    ['embalo', {}, 1, [LOSS]],
    ['roda-grande', LOSS, 1, [{ opponent: null }, { cause: 'AFK', finalBlow: null, leftBy: 'OPPONENT' }]],
    ['tres-tamanhos', {}, 1, [LOSS, { hp: 1000 }]],
    ['quatro-na-mesa', { feats: { quads: 3 } }, 3, [{ feats: { quads: 0 } }]],
    ['mao-leve', { feats: { steals: 4 } }, 4, [{ feats: { buffSteals: 1 } }]],
    ['armadilheiro', { feats: { traps: 2 } }, 2, [{ feats: { sacrifices: 1 } }]],
    ['de-volta-a-mesa', { feats: { resurrections: 2, specialResurrections: 1 } }, 3, [{ feats: { mausoleums: 1 } }]],
    // A ganha conta, mesmo que se perca; a usada, não.
    ['troco-a-mais', { feats: { extraDrawsEarned: 2, extraDraws: 0 } }, 2, [{ feats: { extraDraws: 2 } }]],
    // As de uma vez só contam partidas, e não o feito somado.
    ['terra-arrasada', { feats: { devastations: 2, reflectedDevastations: 1 } }, 1, [{ feats: { devastations: 0 } }]],
    ['terra-arrasada', { feats: { reflectedDevastations: 1 } }, 1, []],
    ['muralha', { feats: { absoluteDefenses: 2 } }, 1, [{ feats: { absoluteAttacks: 1 } }]],
    ['com-tudo', { feats: { absoluteAttacks: 2 } }, 1, [{ feats: { absoluteDefenses: 1 } }]],
    ['espelho-espelho-meu', { feats: { reflects: 1, reflectedDamage: 1 } }, 1, [{ feats: { reflects: 1, reflectedDamage: 0 } }]],
    ['roubo-do-seculo', { feats: { buffSteals: 1 } }, 1, [{ feats: { steals: 1 } }]],
    ['quinta-igual', { feats: { luckSlots: 1 } }, 1, [{ feats: { luckSlots: 0 } }]],
    ['guardiao-do-mausoleu', { feats: { mausoleums: 1 } }, 1, [{ feats: { quads: 1 } }]],
    ['por-um-fio', { hpLeft: 50 }, 1, [{ hpLeft: 51 }, LOSS]],
    ['virada-de-mesa', { feats: { largestDeficit: 250 } }, 1, [{ feats: { largestDeficit: 249 } }, { ...LOSS, feats: { largestDeficit: 250 } }]],
    ['juizo-final', EXODIA, 1, [{ finalBlow: 'ABSOLUTE_ATTACK' }, { ...LOSS, ...EXODIA }]],
    ['ultima-gargalhada', { ...EXODIA, hpLeft: 125 }, 1, [{ ...EXODIA, hpLeft: 126 }, { hpLeft: 10 }, { ...LOSS, ...EXODIA }]],
    ['dois-raios', { feats: { luckSlots: 2 } }, 1, [{ feats: { luckSlots: 1 } }]],
  ];

  it.each(CASES)('%s: a partida que a dá', async (id, game, best) => {
    await play(game);
    expect(await countOf(id)).toEqual({ best, current: best });
  });

  it.each(CASES.flatMap(([id, , , near]) => near.map((game) => [id, game] as const)))('%s: passou perto com %j', async (id, game) => {
    await play(game);
    expect(await countOf(id)).toEqual({ best: 0, current: 0 });
  });

  it.each(CASES)('%s: a mesma partida sem XP não conta, contra conta nem contra convidado', async (id, game) => {
    await bank.set('pair_wins', 0, '-infinity');
    await bank.set('guest_cap', 0, '-infinity');
    await play(game, '12:00:00');
    await play({ ...game, opponent: null }, '13:00:00');
    expect((await bank.log(ana)).map(({ xp }) => xp)).toEqual([0, 0]);
    expect(await countOf(id)).toEqual({ best: 0, current: 0 });
  });

  it('soma de uma partida para outra, na vitória e na derrota', async () => {
    await play({ feats: { steals: 4, luckSlots: 1 } }, '12:00:00');
    await play({ ...LOSS, feats: { steals: 3, luckSlots: 1 } }, '13:00:00');
    expect(await done()).toMatchObject({ 'mao-leve': 7, 'quinta-igual': 2, 'fregues-da-feira': 2, 'riso-solto': 1 });
    // Um giro em cada partida não são dois na mesma.
    expect(await countOf('dois-raios')).toEqual({ best: 0, current: 0 });
  });

  it('as porcentagens são da vida inicial da partida, e vêm do banco', async () => {
    await play({ hp: 300, hpLeft: 30 }, '12:00:00');
    await play({ hp: 300, hpLeft: 31 }, '13:00:00');
    expect(await countOf('por-um-fio')).toEqual({ best: 1, current: 1 });
    await bank.set('achievement_rules', { 'por-um-fio': 11, 'virada-de-mesa': 50, 'ultima-gargalhada': 25 }, '-infinity');
    expect(await countOf('por-um-fio')).toEqual({ best: 2, current: 2 });
  });

  it('faltar uma porcentagem é erro, e não uma conquista que ninguém ganha', async () => {
    await bank.set('achievement_rules', { 'por-um-fio': 10, 'virada-de-mesa': 50 }, '-infinity');
    await expect(counts()).rejects.toMatchObject({ code: '22000' });
  });
});

describe('o treino', () => {
  it.each([
    ['facil', 'aquecimento'],
    ['medio', 'treino-puxado'],
    ['dificil', 'domador-de-robos'],
  ])('vencer o %s dá só %s', async (level, id) => {
    await train('a1', level);
    expect(await done()).toEqual({ [id]: 1 });
  });

  it('com o limite do dia já gasto não conta; se entrou só uma parte do XP, conta', async () => {
    await bank.set('training_cap', 50, '-infinity');
    await train('a1', 'dificil');
    await train('a2', 'dificil');
    await train('a3', 'dificil');
    expect((await bank.log(ana)).map(({ xp }) => xp).sort()).toEqual([10, 40]);
    expect(await countOf('domador-de-robos')).toEqual({ best: 2, current: 2 });
  });

  it('uma vitória que não valeu XP não conta', async () => {
    await bank.query('select private.lock_profile($1)', [ana]);
    await bank.query(`select private.write_xp($1, 'treino:a1', 1, now(), 'TRAINING', 'TRAINING', 10, 0)`, [ana]);
    expect(await bank.log(ana)).toHaveLength(1);
    expect(await done()).toEqual({});
  });

  it('mudar o XP do treino não muda o nível das vitórias antigas', async () => {
    await train('a1', 'facil');
    const [{ now }] = (await bank.query<{ now: string }>('select now()::text as now')) as [{ now: string }];
    // O fácil passa a valer o que o médio valia.
    await bank.set('xp_training', { facil: 20, medio: 30, dificil: 40 }, now);
    await train('a2', 'facil');
    expect(await done()).toEqual({ aquecimento: 2 });
  });
});

describe('o Embalo', () => {
  /**
   * Uma partida por hora, da mais velha para a mais nova. V: vitória; D: derrota; v e d: as mesmas, sem XP; O: o oponente saiu; S: eu saí;
   * N: sem resultado; T: treino.
   */
  const series = async (games: string): Promise<void> => {
    await bank.set('pair_wins', 1000, '-infinity');
    await bank.set('guest_cap', 0, '-infinity');
    for (const [i, kind] of [...games].entries()) {
      const time = `${String(i + 8).padStart(2, '0')}:00:00`;
      if (kind === 'T') {
        await bank.query(`select private.write_xp($1, 'treino:t' || $2, 1, $3, 'TRAINING', 'TRAINING', 10, 10)`, [ana, i, at(time)]);
      } else {
        await play(GAMES[kind]!, time);
      }
    }
  };
  const GAMES: Record<string, Game> = {
    V: {},
    D: LOSS,
    v: { opponent: null },
    d: { ...LOSS, opponent: null },
    O: { cause: 'AFK', finalBlow: null, leftBy: 'OPPONENT' },
    S: { result: 'LOSS', cause: 'CONCEDE', finalBlow: null, leftBy: 'SELF' },
    N: { result: 'NONE', cause: 'ABANDONED', finalBlow: null },
  };

  it.each([
    ['', 0, 0],
    ['D', 0, 0],
    ['VVV', 3, 3],
    ['VDVV', 2, 2],
    ['VVDV', 2, 1],
    ['VvV', 2, 2],
    ['VdV', 2, 2],
    ['VOV', 2, 2],
    ['VNV', 2, 2],
    ['VTV', 2, 2],
    ['VVVVD', 4, 0],
    ['VVVVDT', 4, 0],
  ])('%s: a maior é %i, e a de agora, %i', async (games, best, current) => {
    await series(games);
    expect(await countOf('embalo')).toEqual({ best, current });
  });

  it.each([1, 0])('sair quebra, com a punição em %i', async (leaveOn) => {
    await bank.set('leave_on', leaveOn, '-infinity');
    await series('VSV');
    expect((await bank.log(ana)).map(({ reason }) => reason)).toEqual(['WIN', leaveOn === 1 ? 'LEFT' : 'LEFT_FREE', 'WIN']);
    expect(await countOf('embalo')).toEqual({ best: 1, current: 1 });
  });

  it('vale a hora em que a partida acabou, e não a em que o recibo chegou', async () => {
    await bank.set('pair_wins', 1000, '-infinity');
    // As salas em ordem contrária à das horas: o nome delas não pode decidir.
    for (const [room, time] of [['D', '08:00:00'], ['C', '09:00:00'], ['A', '11:00:00']] as const) await play({ room }, time);
    await play({ ...LOSS, room: 'B' }, '10:00:00');
    expect(await countOf('embalo')).toEqual({ best: 2, current: 1 });
  });
});

describe('as que contam diferentes', () => {
  it('a Roda grande conta pessoas, uma vez cada, na vitória e na derrota', async () => {
    const caio = await bank.account();
    await play({}, '12:00:00');
    await play(LOSS, '13:00:00');
    await play({ ...LOSS, opponent: caio }, '14:00:00');
    expect(await countOf('roda-grande')).toEqual({ best: 2, current: 2 });
  });

  it('o convidado não entra na Roda grande, e entra nas outras', async () => {
    await play({ opponent: null, feats: { quads: 1 } });
    expect(await done()).toMatchObject({ estreia: 1, 'primeiro-riso': 1, 'quatro-na-mesa': 1 });
    expect(await countOf('roda-grande')).toEqual({ best: 0, current: 0 });
  });

  it('os Três tamanhos: só vitória, e só com 300, 500 e 800', async () => {
    await bank.set('pair_wins', 1000, '-infinity');
    await play({ hp: 500 }, '12:00:00');
    await play({ hp: 500 }, '13:00:00');
    await play({ hp: 300, ...LOSS }, '14:00:00');
    await play({ hp: 1000 }, '15:00:00');
    expect(await countOf('tres-tamanhos')).toEqual({ best: 1, current: 1 });
    await play({ hp: 300 }, '16:00:00');
    await play({ hp: 800 }, '17:00:00');
    expect(await countOf('tres-tamanhos')).toEqual({ best: 3, current: 3 });
  });

  it('a Da casa conta as Cartas do dia, e não os outros movimentos', async () => {
    await bank.query(
      `insert into private.wallet_log (account, source, reason, coins, day, at) values
        ($1, 'carta:1', 'CARD', 5, '2026-12-24', now()), ($1, 'carta:2', 'CARD', 3, '2026-12-26', now()), ($1, 'nivel:2', 'LEVEL', 20, '2026-12-26', now())`,
      [ana],
    );
    expect(await done()).toEqual({ 'da-casa': 2 });
  });
});

/** Tudo ligado, e sem o limite por adversário. */
const turnOn = async (): Promise<void> => {
  for (const key of ['coins_on', 'daily_on', 'achievements_on']) await bank.set(key, 1, '-infinity');
  await bank.set('pair_wins', 1000, '-infinity');
};

/** O que acontece sempre que a web pergunta pelo progresso. */
const visit = (account = ana): Promise<unknown> => bank.query('select private.apply_pending($1)', [account]);
/** Chama uma função pública como a web o faz; a recusa vira o código do erro. */
const call = async <T>(sql: string, params: unknown[] = [], account = ana): Promise<T> => {
  const { rows, code } = await bank.as<{ out: T }>('authenticated', `select public.${sql} as out`, params, account);
  if (code !== undefined) throw new Error(code);
  return rows[0]!.out;
};
const turn = (card: number | null): Promise<Turn> => call('turn_card($1)', [card]);
/** Quem já virou `turned` cartas, a última ontem. */
const veteran = (turned: number): Promise<unknown> =>
  bank.query(
    `insert into private.wallet_log (account, source, reason, coins, day, at)
     select $1, 'carta:' || n, 'CARD', 1, private.game_day(now()) - ($2::integer - n + 1), now() - make_interval(days => $2::integer - n + 1)
     from generate_series(1, $2::integer) as n`,
    [ana, turned],
  );
/** O que cada medalha pagou: `{ 'estreia:1': 10 }`, e o título na linha dele. */
const paid = async (account = ana): Promise<Record<string, unknown>> =>
  Object.fromEntries((await bank.achievements(account)).map(({ medal, coins, items }) => [medal, coins === 0 ? items : coins]));
const causes = async (): Promise<Record<string, string | null>> =>
  Object.fromEntries((await bank.achievements(ana)).map(({ medal, cause }) => [medal, cause]));
/** Muda os graus de uma conquista no catálogo. */
const change = async (id: string, steps: (old: Step[]) => Step[]): Promise<void> =>
  bank.set('achievements', (await catalog()).map((one) => (one.id === id ? { ...one, steps: steps(one.steps) } : one)), '-infinity');
const goals = (id: string, ...wanted: number[]): Promise<void> => change(id, (old) => old.map((step, i) => ({ ...step, goal: wanted[i]! })));

const FIRST_WIN = { 'estreia:1': 10, 'primeiro-riso:1': 15 };

describe('a entrega', () => {
  beforeEach(turnOn);

  describe('paga uma vez', () => {
    it('alcançar paga o grau, e a partida seguinte não paga de novo', async () => {
      await play({ room: 'A' }, '12:00:00');
      expect(await paid()).toEqual(FIRST_WIN);
      await play({ room: 'B' }, '13:00:00');
      await visit();
      expect(await paid()).toEqual(FIRST_WIN);
      // Duas vitórias a 11, o nível 2 e as duas conquistas.
      expect(await bank.query('select private.coins_of($1) as total', [ana])).toEqual([{ total: 2 * 11 + 20 + 25 }]);
    });

    it('o mesmo recibo duas vezes: as mesmas linhas', async () => {
      await play({ room: 'A' });
      const once = await bank.achievements(ana);
      await play({ room: 'A' });
      expect(await bank.achievements(ana)).toEqual(once);
    });

    it('quem salta graus recebe todos', async () => {
      await bank.set('achievements_on', 0, '-infinity');
      for (const hour of ['08', '09', '10', '11', '12']) await play({}, `${hour}:00:00`);
      await bank.set('achievements_on', 1, '-infinity');
      await visit();
      expect(await paid()).toEqual({ ...FIRST_WIN, 'embalo:1': 20, 'embalo:2': 40, 'riso-solto:1': 15 });
    });

    it('o ouro do Riso solto: 100 guizos e o título, em duas linhas', async () => {
      await goals('riso-solto', 1, 2, 3);
      for (const hour of ['08', '09', '10']) await play({}, `${hour}:00:00`);
      expect(await paid()).toMatchObject({
        'riso-solto:1': 15,
        'riso-solto:2': 40,
        'riso-solto:3': 100,
        'riso-solto:3:titulo-cem-risos': { 'titulo-cem-risos': 1 },
      });
      const all = await causes();
      expect(all['riso-solto:3']).toMatch(/^partida:/);
      expect(all['riso-solto:3:titulo-cem-risos']).toBe(all['riso-solto:3']);
    });

    it('um título posto depois chega sozinho a quem já tem a medalha', async () => {
      await play();
      await change('estreia', ([step]) => [{ ...step!, items: { 'titulo-novo': 1 } }]);
      await visit();
      await visit();
      expect(await paid()).toEqual({ ...FIRST_WIN, 'estreia:1:titulo-novo': { 'titulo-novo': 1 } });
    });
  });

  describe('não volta atrás', () => {
    it('o adversário exclui a conta: a medalha da Roda grande fica, e alcançar de novo não paga', async () => {
      const [caio, davi, eva] = [await bank.account(), await bank.account(), await bank.account()];
      await play({ ...LOSS }, '08:00:00');
      await play({ ...LOSS, opponent: caio }, '09:00:00');
      await play({ ...LOSS, opponent: davi }, '10:00:00');
      const before = await bank.achievements(ana);
      expect(await paid()).toEqual({ 'estreia:1': 10, 'roda-grande:1': 15 });

      await bank.query('delete from auth.users where id = $1', [davi]);
      await visit();
      expect(await countOf('roda-grande')).toEqual({ best: 2, current: 2 });
      expect(await bank.achievements(ana)).toEqual(before);

      await play({ ...LOSS, opponent: eva }, '11:00:00');
      expect(await countOf('roda-grande')).toEqual({ best: 3, current: 3 });
      expect(await bank.achievements(ana)).toEqual(before);
    });

    it('a derrota que chega atrasada parte o Embalo ao meio, e a medalha fica', async () => {
      for (const hour of ['08', '09', '11']) await play({}, `${hour}:00:00`);
      expect(await paid()).toEqual({ ...FIRST_WIN, 'embalo:1': 20 });
      const before = await bank.achievements(ana);

      await play(LOSS, '10:00:00');
      expect(await countOf('embalo')).toEqual({ best: 2, current: 1 });
      expect(await bank.achievements(ana)).toEqual(before);

      for (const hour of ['12', '13']) await play({}, `${hour}:00:00`);
      expect(await countOf('embalo')).toEqual({ best: 3, current: 3 });
      expect((await paid())['embalo:1']).toBe(20);
      expect((await causes())['embalo:1']).toBe(before.find(({ medal }) => medal === 'embalo:1')!.cause);
    });

    it('subir a meta não tira nem paga outra vez; baixar paga na próxima pergunta', async () => {
      await goals('riso-solto', 2, 4, 100);
      for (const hour of ['08', '09']) await play({}, `${hour}:00:00`);
      expect(await paid()).toEqual({ ...FIRST_WIN, 'riso-solto:1': 15 });

      await goals('riso-solto', 3, 4, 100);
      await visit();
      await play({}, '10:00:00');
      expect(await paid()).toEqual({ ...FIRST_WIN, 'riso-solto:1': 15, 'embalo:1': 20 });

      await goals('riso-solto', 2, 3, 100);
      await visit();
      expect(await bank.achievements(ana)).toContainEqual({ medal: 'riso-solto:2', coins: 40, items: {}, cause: null });
    });
  });

  describe('a causa', () => {
    it('três recibos de uma vez: cada medalha é da partida que a deu', async () => {
      await bank.set('xp_on', 0, '-infinity');
      await play({ ...LOSS, room: 'A' }, '08:00:00');
      await play({ room: 'B', gameNo: 2 }, '09:00:00');
      await play({ ...LOSS, room: 'C' }, '10:00:00');
      expect(await paid()).toEqual({});
      await bank.set('xp_on', 1, '-infinity');
      await visit();
      expect(await causes()).toEqual({ 'estreia:1': 'partida:A:1', 'me-da-outra:1': 'partida:B:2', 'primeiro-riso:1': 'partida:B:2' });
    });

    it('as de antes de ligar não têm causa, e a partida seguinte só leva as dela', async () => {
      await bank.set('achievements_on', 0, '-infinity');
      await play({ room: 'A' }, '08:00:00');
      await bank.set('achievements_on', 1, '-infinity');
      await play({ room: 'B', feats: { quads: 1 } }, '09:00:00');
      expect(await causes()).toEqual({ 'estreia:1': null, 'primeiro-riso:1': null, 'quatro-na-mesa:1': 'partida:B:1' });
    });

    it('ligar depois paga o mesmo que ligar desde o começo', async () => {
      const caio = await bank.account();
      const games: Game[] = [{ feats: { quads: 1, steals: 6 } }, { gameNo: 2, hp: 300 }, { hp: 800, hpLeft: 60, ...EXODIA }, LOSS, { origin: 'QUEUE', feats: { steals: 6 } }];
      const playAll = async (account: string): Promise<void> => {
        for (const [i, game] of games.entries()) {
          await bank.receipt(account, { opponent: bia, ...game, feats: (game.feats ?? {}) as Feats, endedAt: at(`${10 + i}:00:00`) });
        }
      };
      await playAll(ana);
      await bank.set('achievements_on', 0, '-infinity');
      await playAll(caio);
      expect(await paid(caio)).toEqual({});
      await bank.set('achievements_on', 1, '-infinity');
      await visit(caio);
      expect(Object.keys(await paid(caio)).length).toBeGreaterThan(8);
      expect(await paid(caio)).toEqual(await paid(ana));
    });

    it('a 7ª carta dá a Da casa, e pedi-la de novo não paga outra vez', async () => {
      await veteran(6);
      await turn(7);
      await turn(7);
      expect(await bank.achievements(ana)).toEqual([{ medal: 'da-casa:1', coins: 10, items: {}, cause: 'carta:7' }]);
    });

    it('ligar e virar a carta sem outra pergunta antes: as antigas não são dela', async () => {
      await bank.set('achievements_on', 0, '-infinity');
      await play();
      await veteran(6);
      await bank.set('achievements_on', 1, '-infinity');
      await turn(7);
      expect(await causes()).toEqual({ 'da-casa:1': 'carta:7', 'estreia:1': null, 'primeiro-riso:1': null });
    });

    it('o treino que dá a dele, e não as de antes', async () => {
      await bank.set('achievements_on', 0, '-infinity');
      await train('a1', 'facil');
      await bank.set('achievements_on', 1, '-infinity');
      await train('a2', 'dificil');
      await train('a2', 'dificil');
      expect(await causes()).toEqual({ 'aquecimento:1': null, 'domador-de-robos:1': 'partida:treino:a2:1' });
    });
  });

  describe('desligar e errar', () => {
    /** Uma partida, um treino e uma carta, cada um com a sua conquista. */
    const everything = async (): Promise<void> => {
      await play();
      await train('a1', 'facil');
      await turn(7);
    };
    const ALL = { ...FIRST_WIN, 'aquecimento:1': 5, 'da-casa:1': 10 };

    it.each(['achievements_on', 'coins_on', 'xp_on'])('com %s em 0, nada; ligar paga o que esperava', async (key) => {
      await veteran(6);
      await bank.set(key, 0, '-infinity');
      await everything();
      expect(await paid()).toEqual({});
      await bank.set(key, 1, '-infinity');
      await visit();
      expect(await paid()).toMatchObject(FIRST_WIN);
    });

    const step = { goal: 1, medal: 'bronze', coins: 10 };
    it.each<[string, unknown]>([
      ['achievements', undefined],
      ['achievements', 'lixo'],
      ['achievements', []],
      ['achievements', [{ id: 'estreia' }]],
      ['achievements', [{ id: 'estreia', steps: [] }]],
      ['achievements', [{ steps: [step] }]],
      ['achievements', [{ id: 'sem-contagem', steps: [step] }]],
      ['achievements', [{ id: 'estreia', steps: [{ ...step, goal: undefined }] }]],
      ['achievements', [{ id: 'estreia', steps: [{ ...step, coins: undefined }] }]],
      ['achievements', [{ id: 'estreia', steps: [{ ...step, coins: 0 }] }]],
      ['achievements', [{ id: 'estreia', steps: [{ ...step, coins: -5 }] }]],
      ['achievements', [{ id: 'estreia', steps: [{ ...step, coins: 'muitos' }] }]],
      ['achievements', [{ id: 'estreia', steps: [{ ...step, items: 'lixo' }] }]],
      // O erro no fim da lista também desfaz o que veio antes dele.
      ['achievements', [{ id: 'estreia', steps: [step] }, { id: 'muralha', steps: [{ ...step, coins: 0 }] }]],
      ['achievement_rules', undefined],
    ])('%s estragado (%j): o resto entra, nada é pago errado, e o conserto paga tudo', async (key, broken) => {
      await veteran(6);
      const [value] = await bank.query<{ value: unknown }>('delete from private.game_values where key = $1 returning value', [key]);
      if (broken !== undefined) await bank.set(key, broken, '-infinity');
      await everything();
      expect((await bank.log(ana)).map(({ xp }) => xp)).toEqual([100, 10]);
      const moves = (await bank.wallet(ana)).map(({ source }) => source);
      expect(moves).toEqual(expect.arrayContaining([expect.stringMatching(/^partida:/), 'nivel:2', 'carta:7']));
      expect(await paid()).toEqual({});
      expect(bank.warnings.length).toBeGreaterThan(0);
      for (const warning of bank.warnings) expect(warning).toMatch(/^conquistas pendentes: [0-9A-Z]{5}$/);

      await bank.set(key, value!.value, '-infinity');
      await visit();
      expect(await paid()).toEqual(ALL);
      expect(new Set(Object.values(await causes()))).toEqual(new Set([null]));
    });
  });

  it('há uma função só que paga, e ninguém a chama pela API', async () => {
    expect(await bank.query(`select count(*)::integer as n from pg_proc where proname = 'deliver'`)).toEqual([{ n: 1 }]);
    for (const role of ['anon', 'authenticated', 'service_role'] as const) {
      for (const call of [`private.deliver('${ana}', 'autor:x', 'GIFT', 5)`, `private.apply_achievements('${ana}')`]) {
        expect((await bank.as(role, `select ${call}`, [], ana)).code, `${role}: ${call}`).toBe('42501');
      }
    }
  });
});

describe('o Colecionador', () => {
  const BRONZE: Won = { id: 'colecionador', step: 1, medal: 'bronze', coins: 15, items: {} };
  const CASA = 'moldura-casa';
  const gift = (reason: string, items: Record<string, number>, coins = 0): Promise<unknown> =>
    bank.query(`select private.deliver($1, 'autor:' || $2, 'GIFT', $3, $4::jsonb)`, [ana, reason, coins, JSON.stringify(items)]);
  const buy = (item: string, price: number): Promise<{ result: string; achievements: Won[]; wallet: { coins: number } }> => call('buy($1, $2)', [item, price]);
  const medal = async (): Promise<unknown> => (await bank.achievements(ana)).find(({ medal: name }) => name === 'colecionador:1');

  beforeEach(async () => {
    await turnOn();
    await bank.set('shop_on', 1, '-infinity');
  });

  it('conta os itens diferentes que a pessoa tem agora, e só os que são para sempre', async () => {
    await gift('um', { 'moldura-a': 1, 'titulo-a': 2, 'deck-a': 1, 'coringa-a': 1, ovo: 1, broa: 3, 'meia-moldura-a': 1 });
    expect(await countOf('colecionador')).toEqual({ best: 4, current: 4 });
    await gift('dois', { 'titulo-a': 1, 'titulo-b': 1 });
    expect(await countOf('colecionador')).toEqual({ best: 5, current: 5 });
    await gift('volta', { 'moldura-a': -1, 'titulo-a': -1 });
    expect(await countOf('colecionador')).toEqual({ best: 4, current: 4 });
  });

  it('o terceiro item, comprado: o bronze vem na resposta, já no saldo, e a repetida o traz de novo', async () => {
    await gift('titulos', { 'titulo-a': 1, 'titulo-b': 1 }, 500);
    const first = await buy(CASA, 400);
    expect(first).toMatchObject({ result: 'YOURS', achievements: [BRONZE], wallet: { coins: 115 } });
    expect(await medal()).toMatchObject({ coins: 15, cause: 'compra:moldura-casa:1' });
    expect(await buy(CASA, 400)).toEqual(first);
  });

  it('a compra que não chega à meta não dá nada', async () => {
    await gift('titulo', { 'titulo-a': 1, ovo: 1 }, 500);
    expect((await buy(CASA, 400)).achievements).toEqual([]);
    expect(await medal()).toBeUndefined();
  });

  it('o item devolvido depois não leva a medalha, e comprá-lo de novo não a paga outra vez', async () => {
    await gift('titulos', { 'titulo-a': 1, 'titulo-b': 1 }, 800);
    await buy(CASA, 400);
    const before = await medal();
    await gift('devolucao', { [CASA]: -1 }, 400);
    await visit();
    expect(await countOf('colecionador')).toEqual({ best: 2, current: 2 });
    expect(await medal()).toEqual(before);
    expect(await buy(CASA, 400)).toMatchObject({ result: 'YOURS', achievements: [], wallet: { coins: 415 } });
    expect(await medal()).toEqual(before);
  });

  it('o terceiro item vindo de uma conquista: o bronze sai na pergunta seguinte, sem causa', async () => {
    await change('estreia', ([step]) => [{ ...step!, items: { 'titulo-novo': 1 } }]);
    await gift('titulos', { 'titulo-a': 1, 'titulo-b': 1 });
    await play();
    expect(await paid()).toMatchObject({ 'estreia:1:titulo-novo': { 'titulo-novo': 1 } });
    expect(await medal()).toBeUndefined();
    await visit();
    expect(await medal()).toMatchObject({ coins: 15, cause: null });
  });

  it('o título que o recibo por aplicar dá na hora da compra não faz o bronze parecer dela', async () => {
    await change('estreia', ([step]) => [{ ...step!, items: { 'titulo-novo': 1 } }]);
    await gift('titulos', { 'titulo-a': 1, 'titulo-b': 1 }, 500);
    await bank.set('xp_on', 0, '-infinity');
    await play();
    await bank.set('xp_on', 1, '-infinity');
    expect(await buy(CASA, 400)).toMatchObject({ result: 'YOURS', achievements: [] });
    expect(await medal()).toMatchObject({ coins: 15, cause: null });
  });
});

describe('o que a web lê', () => {
  beforeEach(turnOn);

  interface Progress {
    achievements: boolean;
    games: { gameNo: number; coins: number; achievements: Won[] }[];
  }
  const all = (account = ana): Promise<Shown[] | null> => call('my_achievements()', [], account);
  const shown = async (id: string): Promise<Shown | undefined> => (await all())!.find((one) => one.id === id);
  const progress = (): Promise<Progress> => call('my_progress()');
  const log = async (): Promise<Move[]> => (await call<Turn['wallet']>('my_wallet()')).log;
  const time = expect.any(String) as string;
  const ESTREIA: Won = { id: 'estreia', step: 1, medal: 'bronze', coins: 10, items: {} };
  const RISO: Won = { id: 'primeiro-riso', step: 1, medal: 'bronze', coins: 15, items: {} };
  const DA_CASA: Won = { id: 'da-casa', step: 1, medal: 'bronze', coins: 10, items: {} };

  describe('a tela das conquistas', () => {
    it('conta nova: as 32 na ordem do catálogo, tudo por ganhar, e das secretas só que existem', async () => {
      const expected = (await catalog()).map(({ id, secret, steps }) =>
        secret ? { secret } : { id, secret: false, have: 0, steps: steps.map((step) => ({ ...step, items: step.items ?? {}, at: null })) },
      );
      const seen = await all();
      expect(seen).toEqual(expected);
      expect(seen!.filter(({ secret }) => secret)).toEqual([{ secret: true }, { secret: true }]);
    });

    it('a secreta ganha vem inteira, e a outra segue escondida', async () => {
      await play({ feats: { luckSlots: 2 } });
      expect((await all())!.filter(({ secret }) => secret)).toEqual([
        { secret: true },
        { id: 'dois-raios', secret: true, have: 1, steps: [{ goal: 1, medal: 'prata', coins: 40, items: {}, at: time }] },
      ]);
    });

    it('quanto já fez, sem passar da maior meta', async () => {
      for (const hour of ['08', '09', '10']) await play({ feats: { traps: 100 } }, `${hour}:00:00`);
      expect((await shown('estreia'))!.have).toBe(1);
      expect((await shown('fregues-da-feira'))!.have).toBe(3);
      expect((await shown('armadilheiro'))!.have).toBe(200);
    });

    it('a medalha fica com a hora dela quando a conta cai', async () => {
      const [caio, davi] = [await bank.account(), await bank.account()];
      for (const [i, opponent] of [bia, caio, davi].entries()) await play({ opponent }, `${10 + i}:00:00`);
      const before = [await shown('roda-grande'), await shown('embalo')];
      expect(before.map((one) => [one!.have, one!.steps!.map(({ at }) => at !== null)])).toEqual([
        [3, [true, false, false]],
        [3, [true, false, false]],
      ]);
      await bank.query('delete from auth.users where id = $1', [davi]);
      await play(LOSS, '15:00:00');
      expect([await shown('roda-grande'), await shown('embalo')]).toEqual([
        { ...before[0], have: 2 },
        { ...before[1], have: 0 },
      ]);
    });

    it('o grau ganho mostra o que pagou, e o por ganhar, o catálogo de hoje', async () => {
      await goals('riso-solto', 1, 25, 100);
      await play();
      await change('riso-solto', (old) => old.map((step) => ({ ...step, coins: step.coins + 1 })));
      expect((await shown('riso-solto'))!.steps!.map(({ coins, at }) => [coins, at !== null])).toEqual([
        [15, true],
        [41, false],
        [101, false],
      ]);
    });

    it('o ouro do Riso solto é um grau só, com os guizos e o título', async () => {
      await goals('riso-solto', 1, 2, 3);
      for (const hour of ['08', '09', '10']) await play({}, `${hour}:00:00`);
      const GOLD = { medal: 'ouro', coins: 100, items: { 'titulo-cem-risos': 1 } };
      expect((await shown('riso-solto'))!.steps).toHaveLength(3);
      expect((await shown('riso-solto'))!.steps![2]).toEqual({ goal: 3, ...GOLD, at: time });
      expect((await progress()).games[0]!.achievements).toEqual([
        { id: 'riso-solto', step: 3, ...GOLD },
        { id: 'embalo', step: 1, medal: 'bronze', coins: 20, items: {} },
      ]);
    });

    it('o título posto depois entra na medalha, sem mudar a hora dela, e não na partida antiga', async () => {
      await play(LOSS);
      await bank.query(`update private.wallet_log set at = at - interval '1 day'`);
      const { at } = (await shown('estreia'))!.steps![0]!;
      await change('estreia', ([step]) => [{ ...step!, items: { 'titulo-novo': 1 } }]);
      expect((await shown('estreia'))!.steps).toEqual([{ goal: 1, medal: 'bronze', coins: 10, items: { 'titulo-novo': 1 }, at }]);
      expect((await progress()).games[0]!.achievements).toEqual([ESTREIA]);
      // Sair do catálogo não o tira de quem já o tem.
      await change('estreia', ([step]) => [{ ...step!, items: {} }]);
      expect((await shown('estreia'))!.steps![0]!.items).toEqual({ 'titulo-novo': 1 });
    });

    it('é a primeira a perguntar: paga o recibo que esperava', async () => {
      await bank.set('xp_on', 0, '-infinity');
      await play();
      await bank.set('xp_on', 1, '-infinity');
      expect((await shown('estreia'))!.steps![0]!.at).toEqual(time);
    });
  });

  describe('o que cada partida, treino e carta deu', () => {
    it('a primeira partida leva as dela, a de maior prêmio antes, e a seguinte, nada', async () => {
      await play({ gameNo: 1 }, '12:00:00');
      await play({ gameNo: 3, ...LOSS }, '13:00:00');
      const seen = await progress();
      expect(seen.achievements).toBe(true);
      expect(seen.games.map(({ gameNo, achievements }) => [gameNo, achievements])).toEqual([
        [3, [{ id: 'me-da-outra', step: 1, medal: 'bronze', coins: 5, items: {} }]],
        [1, [RISO, ESTREIA]],
      ]);
    });

    it('as de antes de ligar não são de partida nenhuma', async () => {
      await bank.set('achievements_on', 0, '-infinity');
      await play();
      await bank.set('achievements_on', 1, '-infinity');
      const seen = await progress();
      expect(seen.games.map(({ achievements }) => achievements)).toEqual([[]]);
      expect(await paid()).toEqual(FIRST_WIN);
    });

    it('o treino', async () => {
      await train('a1', 'dificil');
      expect((await progress()).games.map(({ achievements }) => achievements)).toEqual([
        [{ id: 'domador-de-robos', step: 1, medal: 'bronze', coins: 20, items: {} }],
      ]);
    });

    it('a 7ª carta, sem outra pergunta antes: só a Da casa, e a resposta repetida a traz de novo', async () => {
      await bank.set('achievements_on', 0, '-infinity');
      await play();
      await veteran(6);
      await bank.set('achievements_on', 1, '-infinity');
      const first = await turn(7);
      expect(first.achievements).toEqual([DA_CASA]);
      expect(await turn(7)).toEqual(first);
      expect(await paid()).toEqual({ ...FIRST_WIN, 'da-casa:1': 10 });
    });

    it.each([1, 6, 8, null])('a carta %j, que não deu nenhuma ou não é a da vez: nada', async (card) => {
      await play();
      await veteran(6);
      await turn(7);
      expect((await turn(card)).achievements).toEqual([]);
    });
  });

  describe('o extrato', () => {
    it('diz a conquista e o grau, sem a sala nem as contas', async () => {
      await goals('riso-solto', 1, 2, 3);
      for (const [room, hour] of [['SALAUM', '08'], ['SALADOIS', '09'], ['SALATRES', '10']] as const) await play({ room }, `${hour}:00:00`);
      const moves = await log();
      const riso = moves.filter(({ achievement }) => achievement?.id === 'riso-solto').sort((a, b) => a.coins - b.coins);
      expect(riso.map(({ reason, coins, items, achievement }) => [reason, coins, items, achievement!.step])).toEqual([
        ['ACHIEVEMENT', 0, { 'titulo-cem-risos': 1 }, 3],
        ['ACHIEVEMENT', 15, {}, 1],
        ['ACHIEVEMENT', 40, {}, 2],
        ['ACHIEVEMENT', 100, {}, 3],
      ]);
      expect(moves.every(({ reason, achievement }) => (reason === 'ACHIEVEMENT') === (achievement !== null))).toBe(true);
      for (const answer of [moves, await all(), (await progress()).games.map(({ achievements }) => achievements)]) {
        for (const secret of [ana, bia, 'SALA', 'partida', 'cause']) expect(JSON.stringify(answer)).not.toContain(secret);
      }
    });

    it('na mesma hora, a conquista fica acima da partida e da carta que a deram', async () => {
      await veteran(6);
      await play(LOSS);
      await turn(7);
      await bank.query(`update private.wallet_log set at = now() where source = 'carta:7' or reason <> 'CARD'`);
      const reasons = (await log()).map(({ reason }) => reason).slice(0, 4);
      expect(reasons.slice(0, 2)).toEqual(['ACHIEVEMENT', 'ACHIEVEMENT']);
      expect(reasons.slice(2).sort()).toEqual(['CARD', 'GAME']);
    });
  });

  describe('desligadas ou estragadas', () => {
    it.each(['achievements_on', 'coins_on', 'xp_on'])('com %s em 0, a tela é nula e ninguém diz que há conquistas, mesmo já pagas', async (key) => {
      await veteran(6);
      await play();
      await turn(7);
      await bank.set(key, 0, '-infinity');
      expect(await all()).toBeNull();
      const seen = await progress();
      expect([seen.achievements, seen.games.map(({ achievements }) => achievements)]).toEqual([false, [[]]]);
      expect((await turn(7)).achievements).toEqual([]);
    });

    it.each<[string, unknown]>([
      ['achievements', undefined],
      ['achievements', 'lixo'],
      ['achievements', []],
      ['achievement_rules', undefined],
    ])('%s estragado (%j): a tela dá erro, que não é o mesmo que desligada, e o resto responde', async (key, broken) => {
      await veteran(6);
      await play();
      await bank.query('delete from private.game_values where key = $1', [key]);
      if (broken !== undefined) await bank.set(key, broken, '-infinity');
      await expect(all()).rejects.toThrow('22000');
      expect((await progress()).games.map(({ coins }) => coins)).toEqual([11]);
      expect((await turn(7)).card).toMatchObject({ number: 7 });
      expect((await log()).length).toBeGreaterThan(0);
    });
  });

  describe('de quem é', () => {
    it('cada um vê as suas', async () => {
      await play();
      expect((await all(bia))!.flatMap(({ steps }) => steps ?? []).filter(({ at }) => at !== null)).toEqual([]);
    });

    it('sem sessão e com a conta bloqueada, recusa', async () => {
      await expect(all('')).rejects.toThrow('42501');
      await bank.query(`insert into private.blocks (account, reason) values ($1, 'teste')`, [ana]);
      await expect(all()).rejects.toThrow('BLOCK');
    });

    it('a conta excluída com a sessão ainda aberta: nula, sem erro, e nada dela fica', async () => {
      await play();
      await bank.query('delete from auth.users where id = $1', [ana]);
      expect(await all()).toBeNull();
      expect(await progress()).toMatchObject({ achievements: true, games: [] });
      expect(await bank.query('select account from private.wallet_log union all select account from private.profiles where account = $1', [ana])).toEqual([]);
    });

    it('das funções de dentro, só a da tela se chama pela API', async () => {
      const open = await bank.query<{ name: string; role: string }>(
        `select p.proname as name, r.role from pg_proc as p, unnest(array['anon', 'authenticated', 'service_role']) as r (role)
         where p.pronamespace in ('private'::regnamespace, 'public'::regnamespace) and has_function_privilege(r.role, p.oid, 'execute')
           and (p.proname like '%achievement%' or p.proname in ('deliver', 'medals_of', 'won_by')) order by p.pronamespace::regnamespace::text`,
      );
      expect(open).toEqual([
        { name: 'my_achievements', role: 'authenticated' },
        { name: 'my_achievements', role: 'authenticated' },
      ]);
    });
  });
});

describe('o que falta e o que é dos outros', () => {
  it('conta sem partida nenhuma: tudo zero', async () => {
    expect(await done()).toEqual({});
    expect(await counts()).toHaveLength(32);
  });

  it('recibo sem nenhum feito: as jogadas ficam em zero, e a partida conta', async () => {
    await play(LOSS);
    expect(await done()).toEqual({ estreia: 1, 'fregues-da-feira': 1, 'roda-grande': 1 });
  });

  it('um feito que falta vale zero, e não anula a soma', async () => {
    await play({ ...LOSS, feats: { resurrections: 2 } }, '12:00:00');
    await play({ ...LOSS, feats: { quads: 1, reflectedDevastations: 1 } }, '13:00:00');
    expect(await done()).toMatchObject({ 'de-volta-a-mesa': 2, 'quatro-na-mesa': 1, 'terra-arrasada': 1 });
  });

  it('as partidas de um não contam para o outro', async () => {
    await bank.receipt(bia, { opponent: ana, endedAt: at('12:00:00') });
    expect(await done()).toEqual({});
  });

  it('ninguém pede a contagem pela API', async () => {
    for (const role of ['anon', 'authenticated', 'service_role'] as const) {
      for (const call of [`private.achievement_counts('${ana}')`, `private.achievement_rule('por-um-fio')`]) {
        expect((await bank.as(role, `select * from ${call}`, [], ana)).code, `${role}: ${call}`).toBe('42501');
      }
    }
  });
});
