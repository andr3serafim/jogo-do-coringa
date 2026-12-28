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

const catalog = async (): Promise<Achievement[]> =>
  (await bank.query<{ value: Achievement[] }>(`select value from private.game_values where key = 'achievements'`))[0]!.value;

describe('o catálogo', () => {
  it('nasce desligado', async () => {
    expect(await bank.query(`select value from private.game_values where key = 'achievements_on'`)).toEqual([{ value: 0 }]);
  });

  it('31 conquistas, 51 medalhas e 1.725 guizos', async () => {
    const steps = (await catalog()).flatMap((one) => one.steps);
    expect([(await catalog()).length, steps.length, steps.reduce((sum, { coins }) => sum + coins, 0)]).toEqual([31, 51, 1725]);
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

describe('a entrega', () => {
  beforeEach(async () => {
    for (const key of ['coins_on', 'daily_on', 'achievements_on']) await bank.set(key, 1, '-infinity');
    await bank.set('pair_wins', 1000, '-infinity');
  });

  /** O que acontece sempre que a web pergunta pelo progresso. */
  const visit = (account = ana): Promise<unknown> => bank.query('select private.apply_pending($1)', [account]);
  const turn = async (card: number): Promise<void> => {
    expect((await bank.as('authenticated', 'select public.turn_card($1)', [card], ana)).code).toBeUndefined();
  };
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

describe('o que falta e o que é dos outros', () => {
  it('conta sem partida nenhuma: tudo zero', async () => {
    expect(await done()).toEqual({});
    expect(await counts()).toHaveLength(31);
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
