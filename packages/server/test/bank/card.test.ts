import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';

interface Prize {
  coins: number;
  items: Record<string, number>;
}
interface Move extends Prize {
  reason: string;
  level: number | null;
  card: number | null;
  won: boolean | null;
  achievement: { id: string; step: number } | null;
  place: number | null;
  at: string;
}
interface Wallet extends Prize {
  coins: number;
  log: Move[];
  card: { open: boolean; turned: number; next: string; row: Prize[]; bonus: { every: number; in: number; prize: Prize } } | null;
  worth: { win: number; hp: number; loss: number };
  nextLevel: Prize & { level: number };
}
interface Turn {
  card: (Prize & { number: number }) | null;
  wallet: Wallet;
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
  await bank.set('coins_on', 1, '-infinity');
  await bank.set('daily_on', 1, '-infinity');
  ana = await bank.account();
  bia = await bank.account();
});

afterEach(async () => {
  expect(await bank.mismatches()).toEqual([]);
});

async function call<T>(sql: string, params: unknown[] = [], account = ana): Promise<T> {
  const { rows, code } = await bank.as<{ out: T }>('authenticated', `select public.${sql} as out`, params, account);
  if (code !== undefined) throw new Error(code);
  return rows[0]!.out;
}
const wallet = (account = ana): Promise<Wallet> => call('my_wallet()', [], account);
const turn = (card: number | null, account = ana): Promise<Turn> => call('turn_card($1)', [card], account);
const cards = async (account = ana): Promise<string[]> =>
  (await bank.wallet(account)).filter(({ reason }) => reason === 'CARD').map(({ source }) => source);

/** Passam-se `days` dias: tudo o que já está no extrato fica mais velho. Em dois passos, porque o banco confere uma Carta por dia linha a linha. */
async function sleep(days: number): Promise<void> {
  await bank.query('update private.wallet_log set day = day - 5000');
  await bank.query(`update private.wallet_log set day = day + 5000 - $1::integer, at = at - make_interval(days => $1::integer)`, [days]);
}
/** Quem já virou `turned` cartas, a última ontem. */
const veteran = (turned: number, account = ana): Promise<unknown> =>
  bank.query(
    `insert into private.wallet_log (account, source, reason, coins, day, at)
     select $1, 'carta:' || n, 'CARD', 1, private.game_day(now()) - ($2::integer - n + 1), now() - make_interval(days => $2::integer - n + 1)
     from generate_series(1, $2::integer) as n`,
    [account, turned],
  );
const only = (coins: number, items: Record<string, number> = {}): Prize => ({ coins, items });
const FRAME = { 'moldura-almanaque': 1 };

describe('a fila', () => {
  it('sete dias seguidos: 5, 3, 5, 3, 10, 3 e 30, e a oitava recomeça', async () => {
    const got: number[] = [];
    for (let card = 1; card <= 8; card += 1) {
      const answer = await turn(card);
      expect(answer.card).toEqual({ number: card, coins: expect.any(Number) as number, items: {} });
      got.push(answer.card!.coins);
      await sleep(1);
    }
    expect(got).toEqual([5, 3, 5, 3, 10, 3, 30, 5]);
    expect((await wallet()).coins).toBe(64);
  });

  it('faltar dez dias não perde nada: vem a carta seguinte', async () => {
    await turn(1);
    await sleep(10);
    expect((await wallet()).card).toMatchObject({ open: true, turned: 1 });
    expect((await turn(2)).card).toEqual({ number: 2, coins: 3, items: {} });
  });

  it.each([
    [28, 30, FRAME],
    [56, 90, {}],
    [84, 70, {}],
    [112, 90, {}],
    [140, 70, {}],
  ])('a %iª dá %i guizos, com o prêmio extra dela', async (number, coins, items) => {
    await veteran(number - 1);
    const answer = await turn(number);
    expect(answer.card).toEqual({ number, coins, items });
    expect(answer.wallet.items).toEqual(items);
  });
});

describe('uma por dia', () => {
  it('a mesma carta pedida duas vezes: a mesma resposta, e uma linha', async () => {
    const first = await turn(1);
    const second = await turn(1);
    expect(second.card).toEqual(first.card);
    expect(second.wallet.coins).toBe(5);
    expect(await cards()).toEqual(['carta:1']);
  });

  it('a seguinte, no mesmo dia: nada, sem erro', async () => {
    await turn(1);
    const answer = await turn(2);
    expect(answer.card).toBeNull();
    expect(answer.wallet.card).toMatchObject({ open: false, turned: 1 });
    expect(await cards()).toEqual(['carta:1']);
  });

  it.each([2, 0, -1, null])('um número que não é o da vez (%j): nada', async (card) => {
    expect((await turn(card)).card).toBeNull();
    expect(await cards()).toEqual([]);
  });

  it('virada às 23h59 e pedida de novo à 0h: a mesma carta, sem gastar o dia novo', async () => {
    await turn(1);
    // Ontem, um segundo antes da meia-noite de Brasília.
    await bank.query(`update private.wallet_log set day = private.game_day(now()) - 1,
      at = (private.game_day(now())::timestamp at time zone 'America/Sao_Paulo') - interval '1 second'`);
    expect((await turn(1)).card).toEqual({ number: 1, coins: 5, items: {} });
    expect(await cards()).toEqual(['carta:1']);
    expect((await wallet()).card).toMatchObject({ open: true, turned: 1 });
    expect((await turn(2)).card).toEqual({ number: 2, coins: 3, items: {} });
  });

  it('mesmo por dentro, o banco não aceita duas no mesmo dia', async () => {
    await turn(1);
    await expect(bank.query(`select private.deliver($1, 'carta:2', 'CARD', 3)`, [ana])).rejects.toMatchObject({ code: '23505' });
  });

  it('a de uma pessoa não gasta a da outra', async () => {
    await turn(1);
    expect((await turn(1, bia)).card).toMatchObject({ number: 1 });
  });
});

describe('o que a Jornada mostra da Carta', () => {
  const ROW = [5, 3, 5, 3, 10, 3, 30].map((coins) => only(coins));
  const card = async (): Promise<NonNullable<Wallet['card']>> => (await wallet()).card!;

  it('na primeira vez: a fila inteira, a moldura a 28 cartas, e o dia que vira à meia-noite de Brasília', async () => {
    const seen = await card();
    expect(seen).toEqual({
      open: true,
      turned: 0,
      next: expect.any(String) as string,
      row: ROW,
      bonus: { every: 28, in: 28, prize: only(0, FRAME) },
    });
    const next = Date.parse(seen.next);
    expect(next % 86_400_000).toBe(3 * 3_600_000);
    expect(next).toBeGreaterThan(Date.now());
    expect(next).toBeLessThanOrEqual(Date.now() + 86_400_000);
  });

  it('a volta só recomeça na tela no dia seguinte à sétima', async () => {
    await veteran(6);
    await turn(7);
    expect(await card()).toMatchObject({ open: false, turned: 7, row: ROW, bonus: { in: 21 } });
    await sleep(1);
    expect(await card()).toMatchObject({ open: true, turned: 7, row: ROW, bonus: { in: 21 } });
  });

  it('a volta da moldura a traz na sétima carta, e no dia seguinte o prêmio extra é outro', async () => {
    await veteran(21);
    const withFrame = [...ROW.slice(0, 6), only(30, FRAME)];
    expect(await card()).toMatchObject({ open: true, turned: 21, row: withFrame, bonus: { in: 7, prize: only(0, FRAME) } });
    await sleep(1);
    await bank.query(`delete from private.wallet_log`);
    await veteran(27);
    await turn(28);
    expect(await card()).toMatchObject({ open: false, turned: 28, row: withFrame, bonus: { in: 0, prize: only(0, FRAME) } });
    await sleep(1);
    expect(await card()).toMatchObject({ open: true, turned: 28, row: ROW, bonus: { in: 28, prize: only(60) } });
  });

  it('a E8 troca os guizos por comida só mudando o valor', async () => {
    await bank.set('daily_cards', [{ items: { broa: 1 } }, { coins: 3 }], '-infinity');
    expect((await turn(1)).card).toEqual({ number: 1, coins: 0, items: { broa: 1 } });
    expect((await wallet()).items).toEqual({ broa: 1 });
  });

  it('uma carta sem prêmio nenhum é erro de quem configurou, e não gasta o dia', async () => {
    await bank.set('daily_cards', [{ coins: 0 }], '-infinity');
    await expect(turn(1)).rejects.toThrow('22000');
    await bank.set('daily_cards', [{ coins: 5 }], '-infinity');
    expect((await turn(1)).card).toMatchObject({ coins: 5 });
  });

  it.each([
    { first: { items: FRAME }, then: [{ coins: 60 }] },
    { every: 0, first: { items: FRAME }, then: [{ coins: 60 }] },
    { every: 28, then: [{ coins: 60 }] },
    { every: 28, first: { item: FRAME }, then: [{ coins: 60 }] },
  ])('o prêmio extra escrito errado (%j) é erro: a 28ª espera o conserto, e a moldura não se perde', async (broken) => {
    const [value] = await bank.query<{ value: unknown }>(`select value from private.game_values where key = 'daily_bonus'`);
    await veteran(27);
    await bank.set('daily_bonus', broken, '-infinity');
    await expect(turn(28)).rejects.toThrow('22000');
    expect(await cards()).toHaveLength(27);
    await bank.set('daily_bonus', value!.value, '-infinity');
    expect((await turn(28)).card).toEqual({ number: 28, coins: 30, items: FRAME });
  });
});

describe('os interruptores e as contas', () => {
  it.each(['daily_on', 'coins_on'])('com %s desligado não há Carta', async (key) => {
    await bank.set(key, 0, '-infinity');
    const answer = await turn(1);
    expect(answer.card).toBeNull();
    expect(answer.wallet.card).toBeNull();
    expect((await wallet()).card).toBeNull();
    expect(await cards()).toEqual([]);
  });

  it('a resposta que se perdeu ainda vem, mesmo que a Carta tenha sido desligada no meio', async () => {
    await turn(1);
    await bank.set('daily_on', 0, '-infinity');
    expect((await turn(1)).card).toEqual({ number: 1, coins: 5, items: {} });
  });

  it('com os guizos desligados não há saldo a mostrar', async () => {
    await turn(1);
    await bank.set('coins_on', 0, '-infinity');
    expect((await wallet()).coins).toBeNull();
  });

  it('a conta excluída com a sessão ainda aberta: nada, sem erro', async () => {
    await bank.query('delete from auth.users where id = $1', [ana]);
    expect(await turn(1)).toMatchObject({ card: null, wallet: { coins: 0, items: {}, log: [] } });
    expect(await bank.query('select account from private.wallet_log')).toEqual([]);
  });
});

describe('a carteira', () => {
  it('conta nova', async () => {
    expect(await wallet()).toMatchObject({
      coins: 0,
      items: {},
      log: [],
      worth: { win: 10, hp: 100, loss: 2 },
      nextLevel: { level: 2, coins: 20, items: {} },
    });
  });

  it('paga o recibo que esperava, mesmo que seja a primeira a perguntar, e conta de onde veio sem dizer a sala nem quem jogou', async () => {
    await bank.give(ana, 950);
    await bank.set('xp_on', 0, '-infinity');
    await bank.receipt(ana, { opponent: bia, hpLeft: 320, endedAt: new Date(Date.now() - 120_000).toISOString() });
    await bank.receipt(ana, { opponent: bia, result: 'LOSS', hpLeft: 0, endedAt: new Date(Date.now() - 60_000).toISOString() });
    await bank.set('xp_on', 1, '-infinity');
    const seen = await wallet();
    expect(seen).toMatchObject({ coins: 13 + 2 + 20 + 30 + 20 + 50, items: { ovo: 1 }, nextLevel: { level: 6, coins: 60, items: {} } });
    const at = expect.any(String) as string;
    const level = (n: number, coins: number, items = {}): Move => ({ reason: 'LEVEL', level: n, card: null, won: null, achievement: null, place: null, coins, items, at });
    const game = (won: boolean, coins: number): Move => ({ reason: 'GAME', level: null, card: null, won, achievement: null, place: null, coins, items: {}, at });
    // Como foi pago, o mais novo primeiro. Na mesma hora, o nível fica acima da partida que o deu.
    await bank.query(`update private.wallet_log set at = '2026-12-26T12:00:00Z'`);
    const { log } = await wallet();
    expect(log.slice(0, 5)).toEqual([level(5, 50), level(5, 0, { ovo: 1 }), level(4, 20), level(3, 30), level(2, 20)]);
    expect(log.slice(5)).toHaveLength(2);
    expect(log.slice(5)).toEqual(expect.arrayContaining([game(true, 13), game(false, 2)]));
    for (const secret of [ana, bia, 'K7M2QX']) expect(JSON.stringify(seen)).not.toContain(secret);
  });

  it('só os 20 últimos movimentos, com a Carta entre eles', async () => {
    await veteran(25);
    await turn(26);
    const { log } = await wallet();
    expect(log.map(({ card }) => card)).toEqual(Array.from({ length: 20 }, (_, i) => 26 - i));
    expect(log[0]).toMatchObject({ reason: 'CARD', level: null, won: null, coins: 10 });
  });

  it('quem caiu de nível não lê a promessa de um prêmio que já recebeu', async () => {
    await bank.give(ana, 1000);
    await wallet();
    await bank.query('update private.profiles set xp = 700 where account = $1', [ana]);
    await bank.query('update private.xp_log set xp = 700 where account = $1', [ana]);
    expect((await wallet()).nextLevel).toEqual({ level: 6, coins: 60, items: {} });
  });

  it('o ovo do próximo nível aparece antes de chegar', async () => {
    await bank.give(ana, 700);
    expect((await wallet()).nextLevel).toEqual({ level: 5, coins: 50, items: { ovo: 1 } });
  });

  it('o saldo é a soma do extrato, sempre', async () => {
    await bank.give(ana, 1800);
    await turn(1);
    const [row] = await bank.query<{ total: number }>('select sum(coins)::integer as total from private.wallet_log where account = $1', [ana]);
    expect((await wallet()).coins).toBe(row!.total);
  });
});
