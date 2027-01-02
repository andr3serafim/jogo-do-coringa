import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';
import type { Role } from './bank.ts';

let bank: Bank;
let boss: string;
let ana: string;
let bia: string;

beforeAll(async () => {
  bank = await Bank.open();
}, 60_000);
afterAll(() => bank.close());

beforeEach(async () => {
  await bank.reset();
  await bank.set('coins_on', 1, '-infinity');
  boss = await bank.admin();
  ana = await bank.account();
  bia = await bank.account();
});

afterEach(async () => {
  expect(await bank.mismatches()).toEqual([]);
});

/** O que uma função pública responde a `who`, ou o código da recusa. */
async function call<T>(who: string, sql: string, params: unknown[] = [], role: Role = 'authenticated'): Promise<T | string> {
  const { rows, code } = await bank.as<{ out: T }>(role, `select public.${sql} as out`, params, who);
  return code ?? rows[0]!.out;
}

/** Quem não administra: a conta comum, a sessão vencida, o visitante e a chave do servidor do jogo. */
async function refusals(sql: string, params: unknown[] = []): Promise<unknown[]> {
  return [
    await call(ana, sql, params),
    await call('', sql, params),
    await call('', sql, params, 'anon'),
    await call('', sql, params, 'service_role'),
  ];
}
const REFUSED = ['42501', '42501', '42501', '42501'];

const isRefusal = (out: unknown): boolean => typeof out === 'string' && /^[A-Z0-9]{5}$/.test(out);

/** O bloqueio posto à mão, sem passar pela função do painel. */
const block = (account: string): Promise<unknown> => bank.query(`insert into private.blocks (account, reason) values ($1, 'teste')`, [account]);

describe('as tabelas', () => {
  it.each(['admins', 'blocks', 'letters', 'visits'])('ninguém lê private.%s pela API', async (table) => {
    const read = async (role: Role, who = ''): Promise<string | undefined> => (await bank.as(role, `select * from private.${table}`, [], who)).code;
    expect([await read('anon'), await read('authenticated', ana), await read('authenticated', boss), await read('service_role')]).toEqual(REFUSED);
  });

  it('de cada função nova, só chama quem deve: as internas, ninguém', async () => {
    const rows = await bank.query<{ name: string; roles: string }>(`
      select distinct p.pronamespace::regnamespace || '.' || p.proname as name, array_to_string(array(
        select r from unnest(array['anon', 'authenticated', 'service_role']) as r where has_function_privilege(r, p.oid, 'execute')), ' ') as roles
      from pg_proc as p where p.pronamespace in ('private'::regnamespace, 'public'::regnamespace)
        and p.proname ~ '^(is_blocked|count_visit|admin|letter_json|player_json|history_of|gift_waits|mail_of|my_mail|my_letters|take_gift)'`);
    const open = (role: string): string[] => rows.filter(({ roles }) => roles === role).map(({ name }) => name).sort();
    const both = (names: string[]): string[] => names.flatMap((name) => [`private.${name}`, `public.${name}`]).sort();
    expect(open('service_role')).toEqual(both(['is_blocked', 'count_visit']));
    expect(open('authenticated')).toEqual(
      both([
        'admin_players', 'admin_history', 'admin_send_letter', 'admin_undo_letter', 'admin_block', 'admin_unblock', 'admin_rename', 'admin_rank', 'my_mail',
        'my_letters', 'take_gift',
      ]),
    );
    expect(open('')).toEqual(['admin', 'gift_waits', 'history_of', 'letter_json', 'mail_of', 'player_json'].map((name) => `private.${name}`));
    expect(rows).toHaveLength(32);
  });

  it('a migração não diz quem administra', async () => {
    const migrated = await Bank.open();
    const rows = await migrated.query('select * from private.admins');
    await migrated.close();
    expect(rows).toEqual([]);
  }, 60_000);

  it('excluir a conta leva a permissão, o bloqueio e as cartas dela', async () => {
    const other = await bank.admin();
    await block(other);
    await bank.query(`insert into private.letters (id, account, body) values (gen_random_uuid(), $1, 'Oi')`, [other]);
    await bank.query('delete from auth.users where id = $1', [other]);
    expect(await bank.query('select account from private.admins')).toEqual([{ account: boss }]);
    expect(await bank.query('select account from private.blocks')).toEqual([]);
    expect(await bank.query('select account from private.letters')).toEqual([]);
  });
});

describe('o que a conta bloqueada pede', () => {
  const ASKS = ['my_progress()', 'my_wallet()', 'turn_card(1)', `record_training('a', 'facil')`, 'dismiss_losses(now())'];

  it.each(ASKS)('%s: recusado com um código próprio, e só enquanto dura o bloqueio', async (sql) => {
    await block(bia);
    expect(await call(bia, sql)).toBe('BLOCK');
    expect(await call(ana, sql)).not.toBe('BLOCK');
    await bank.query('delete from private.blocks');
    expect(isRefusal(await call(bia, sql))).toBe(false);
  });

  it('sem sessão, a recusa segue a de antes', async () => {
    expect(await call('', 'my_progress()')).toBe('42501');
  });

  it('excluir a conta continua valendo, e o bloqueio sai junto', async () => {
    await block(bia);
    expect(await call(bia, 'delete_my_account()')).not.toBe('BLOCK');
    expect(await bank.query('select id from auth.users where id = $1', [bia])).toEqual([]);
    expect(await bank.query('select account from private.blocks')).toEqual([]);
  });
});

describe('o que só o servidor do jogo pede', () => {
  it('se a conta está bloqueada', async () => {
    await block(bia);
    const asked = (account: string, role: Role = 'service_role', who = ''): Promise<unknown> => call(who, 'is_blocked($1)', [account], role);
    expect([await asked(bia), await asked(ana), await asked(crypto.randomUUID())]).toEqual([true, false, false]);
    expect([await asked(bia, 'anon'), await asked(bia, 'authenticated', bia), await asked(bia, 'authenticated', boss)]).toEqual(['42501', '42501', '42501']);
  });

  it('contar um acesso: um total por dia, com e sem conta', async () => {
    for (const signed of [true, false, false, null]) await call('', 'count_visit($1)', [signed], 'service_role');
    expect(await bank.query('select day = private.game_day(now()) as today, signed, total from private.visits order by signed')).toEqual([
      { today: true, signed: false, total: 3 },
      { today: true, signed: true, total: 1 },
    ]);
    expect([await call('', 'count_visit(true)', [], 'anon'), await call(ana, 'count_visit(true)'), await call(boss, 'count_visit(true)')]).toEqual([
      '42501',
      '42501',
      '42501',
    ]);
  });
});

interface Letter {
  id: string;
  body: string;
  coins: number;
  items: Record<string, number>;
  sentAt: string;
  read: boolean;
  taken: boolean;
}
interface Player {
  id: string;
  me: boolean;
  nickname: string | null;
  createdAt: string;
  level: number;
  coins: number | null;
  games: number;
  wins: number;
  minutes: number;
  trainings: number;
  lastPlayed: string | null;
  blocked: { reason: string; at: string } | null;
  letters: Letter[];
}
interface Page {
  page: number;
  pages: number;
  total: number;
  letterItems: string[];
  players: Player[];
}

const page = async (number: number | null = 1, who = boss): Promise<Page> => (await call<Page>(who, 'admin_players($1)', [number])) as Page;
const sheet = async (account: string): Promise<Player> => (await page()).players.find(({ id }) => id === account)!;

/** Uma hora de Brasília, `days` dias antes do hoje do banco. */
async function at(days: number, time = '12:00:00'): Promise<string> {
  const [row] = await bank.query<{ day: string }>('select (private.game_day(now()) - $1::integer)::text as day', [days]);
  return `${row!.day}T${time}-03:00`;
}

/** Uma vitória no treino que valeu XP, na hora dada. */
async function train(account: string, endedAt: string): Promise<void> {
  await bank.query('select private.lock_profile($1)', [account]);
  await bank.query(`select private.write_xp($1, 'treino:' || gen_random_uuid(), 1, $2, 'TRAINING', 'TRAINING', 10, 10)`, [account, endedAt]);
}

describe('os jogadores: quem pode ver', () => {
  it('só quem administra', async () => {
    expect(await refusals('admin_players(1)')).toEqual(REFUSED);
  });

  it('quem administra e foi bloqueado por outra pessoa, não', async () => {
    await block(boss);
    expect(await call(boss, 'admin_players(1)')).toBe('BLOCK');
  });
});

describe('os jogadores: a ficha', () => {
  it('partidas, vitórias, tempo e treinos; a abandonada conta só no tempo', async () => {
    await bank.receipt(ana, { opponent: bia, endedAt: await at(4) });
    await bank.receipt(ana, { opponent: bia, result: 'LOSS', hpLeft: 0, endedAt: await at(3) });
    await bank.receipt(ana, { opponent: bia, result: 'NONE', cause: 'ABANDONED', finalBlow: null, endedAt: await at(2) });
    await train(ana, await at(5));
    expect(await sheet(ana)).toMatchObject({ games: 2, wins: 1, minutes: 30, trainings: 1, blocked: null, letters: [], level: 2 });
  });

  it('jogou por último: a partida ou o treino, o que veio depois', async () => {
    await bank.receipt(ana, { endedAt: await at(3) });
    await train(ana, await at(1));
    await train(bia, await at(3));
    await bank.receipt(bia, { endedAt: await at(2) });
    expect(Date.parse((await sheet(ana)).lastPlayed!)).toBe(Date.parse(await at(1)));
    expect(Date.parse((await sheet(bia)).lastPlayed!)).toBe(Date.parse(await at(2)));
  });

  it('quem nunca jogou: tudo zero, e nenhuma data', async () => {
    expect(await sheet(ana)).toMatchObject({ games: 0, wins: 0, minutes: 0, trainings: 0, lastPlayed: null, level: 1, coins: 0 });
  });

  it('o apelido é o reservado; sem ele, nada do que veio do Google aparece', async () => {
    await bank.query(`update auth.users set raw_user_meta_data = '{"full_name": "Nome Verdadeiro", "apelido": "Antigo"}' where id = $1`, [ana]);
    const text = JSON.stringify(await page());
    expect((await sheet(ana)).nickname).toBeNull();
    expect(text).not.toMatch(/Verdadeiro|Antigo/);
    await call('', 'claim_nickname($1, $2)', [ana, 'Zé Trinca'], 'service_role');
    expect((await sheet(ana)).nickname).toBe('Zé Trinca');
  });

  it('o saldo some com os guizos desligados', async () => {
    await bank.query(`select private.deliver($1, 'autor:teste', 'GIFT', 30)`, [ana]);
    expect((await sheet(ana)).coins).toBe(30);
    await bank.set('coins_on', 0, '-infinity');
    expect((await sheet(ana)).coins).toBeNull();
  });

  it('só a conta de quem pede é a própria', async () => {
    expect((await page()).players.filter(({ me }) => me).map(({ id }) => id)).toEqual([boss]);
  });

  it('o bloqueio, com o motivo, e as 5 últimas cartas não desfeitas', async () => {
    await block(ana);
    for (let day = 1; day <= 7; day += 1) {
      await bank.query(`insert into private.letters (id, account, body, sent_at, undone_at) values (gen_random_uuid(), $1, $2, $3, $4)`, [
        ana,
        `carta ${day}`,
        await at(day),
        day === 2 ? await at(1) : null,
      ]);
    }
    const { blocked, letters } = await sheet(ana);
    expect(blocked).toMatchObject({ reason: 'teste' });
    expect(letters.map(({ body }) => body)).toEqual(['carta 1', 'carta 3', 'carta 4', 'carta 5', 'carta 6']);
    expect(letters[0]).toMatchObject({ coins: 0, items: {}, read: false, taken: false });
  });
});

describe('os jogadores: as páginas', () => {
  it('uma conta só: uma página', async () => {
    await bank.query('delete from auth.users where id <> $1', [boss]);
    expect(await page()).toMatchObject({ page: 1, pages: 1, total: 1, letterItems: ['ovo'] });
  });

  it('vinte contas cabem numa; vinte e uma, não', async () => {
    for (let i = 3; i < 20; i += 1) await bank.account();
    expect((await page()).pages).toBe(1);
    await bank.account();
    expect((await page()).pages).toBe(2);
  });

  it('45 contas criadas na mesma hora: ninguém se repete nem some', async () => {
    for (let i = 3; i < 45; i += 1) await bank.account();
    const all = [await page(1), await page(2), await page(3)];
    expect(all.map(({ players }) => players.length)).toEqual([20, 20, 5]);
    expect(all.map(({ page: number, pages, total }) => [number, pages, total])).toEqual([
      [1, 3, 45],
      [2, 3, 45],
      [3, 3, 45],
    ]);
    const ids = all.flatMap(({ players }) => players.map(({ id }) => id));
    expect(new Set(ids).size).toBe(45);
    // Sem partida e na mesma hora, o que decide é o id: é o que mantém as páginas firmes de um pedido ao outro.
    expect(ids).toEqual([...ids].sort());
  });

  it('página que não existe: a mais perto', async () => {
    for (let i = 3; i < 45; i += 1) await bank.account();
    expect([(await page(0)).page, (await page(-3)).page, (await page(null)).page, (await page(99)).page]).toEqual([1, 1, 1, 3]);
  });

  it('quem jogou por último vem antes; quem nunca jogou, no fim, a conta mais nova primeiro', async () => {
    const fresh = await bank.account(undefined, '2026-12-20T12:00:00Z');
    await bank.query(`update auth.users set created_at = '2026-11-01T12:00:00Z' where id = $1`, [boss]);
    await bank.receipt(ana, { endedAt: await at(1) });
    await train(bia, await at(0, '00:00:00'));
    expect((await page()).players.map(({ id }) => id)).toEqual([bia, ana, fresh, boss]);
  });
});

interface Period {
  visits: number;
  signedVisits: number;
  newAccounts: number;
  active: number;
  earlier: number;
  back: number;
  games: number;
  left: number;
}
interface History {
  day: Period;
  week: Period;
  month: Period;
  all: Period;
  visitsSince: string | null;
}

const history = async (): Promise<History> => (await call<History>(boss, 'admin_history()')) as History;
const born = async (account: string, time: string): Promise<unknown> => bank.query('update auth.users set created_at = $2 where id = $1', [account, time]);

describe('o histórico', () => {
  beforeEach(async () => {
    for (const account of [boss, ana, bia]) await born(account, await at(400));
  });

  it('só quem administra', async () => {
    expect(await refusals('admin_history()')).toEqual(REFUSED);
  });

  it('sem nada: tudo zero, e nenhum dia de começo', async () => {
    const zero = { visits: 0, signedVisits: 0, newAccounts: 0, active: 0, earlier: 0, back: 0, games: 0, left: 0 };
    expect(await history()).toEqual({ day: zero, week: zero, month: zero, all: { ...zero, newAccounts: 3 }, visitsSince: null });
  });

  it('partidas uma vez só, saídas, quem jogou e quem voltou', async () => {
    // A mesma partida, com um recibo de cada lado.
    await bank.receipt(ana, { opponent: bia, endedAt: await at(1) });
    await bank.receipt(bia, { opponent: ana, result: 'LOSS', hpLeft: 0, endedAt: await at(1) });
    await bank.receipt(ana, { opponent: bia, leftBy: 'OPPONENT', cause: 'CONCEDE', finalBlow: null, endedAt: await at(2) });
    await bank.receipt(ana, { endedAt: await at(10) });
    await train(bia, await at(0, '00:00:00'));
    const { day, week, month, all } = await history();
    expect(day).toMatchObject({ games: 0, left: 0, active: 1, earlier: 2, back: 1 });
    expect(week).toMatchObject({ games: 2, left: 1, active: 2, earlier: 1, back: 1 });
    expect(month).toMatchObject({ games: 3, left: 1, active: 2, earlier: 0, back: 0 });
    expect(all).toMatchObject({ games: 3, left: 1, active: 2, earlier: 2, back: 2 });
  });

  it('em Tudo, quem jogou num dia só não voltou', async () => {
    await bank.receipt(ana, { endedAt: await at(100, '10:00:00') });
    await bank.receipt(ana, { endedAt: await at(100, '20:00:00') });
    expect((await history()).all).toMatchObject({ games: 2, active: 1, earlier: 1, back: 0 });
  });

  it('duas salas com o mesmo número de partida são duas partidas; a revanche também conta', async () => {
    await bank.receipt(ana, { room: 'K7M2QX-1', gameNo: 1, endedAt: await at(1) });
    await bank.receipt(ana, { room: 'K7M2QX-1', gameNo: 2, endedAt: await at(1) });
    await bank.receipt(ana, { room: 'K7M2QX-2', gameNo: 1, endedAt: await at(1) });
    expect((await history()).week.games).toBe(3);
  });

  it('os acessos de cada período, com e sem conta, e desde quando', async () => {
    for (const [days, signed, total] of [
      [0, true, 1],
      [0, false, 2],
      [6, false, 5],
      [7, false, 7],
      [29, true, 11],
      [30, false, 13],
    ]) {
      await bank.query('insert into private.visits (day, signed, total) values (private.game_day(now()) - $1::integer, $2, $3)', [days, signed, total]);
    }
    const { day, week, month, all, visitsSince } = await history();
    expect([day, week, month, all].map(({ visits, signedVisits }) => [visits, signedVisits])).toEqual([
      [3, 1],
      [8, 1],
      [26, 12],
      [39, 12],
    ]);
    expect(visitsSince).toBe((await at(30)).slice(0, 10));
  });

  it.each([
    ['23:59:59 de ontem', 1, '23:59:59', 0],
    ['00:00:00 de hoje', 0, '00:00:00', 1],
  ])('a virada é a de Brasília: %s', async (_, days, time, inside) => {
    await bank.receipt(ana, { endedAt: await at(days, time) });
    await train(bia, await at(days, time));
    await born(boss, await at(days, time));
    const { day, week } = await history();
    expect(day).toMatchObject({ games: inside, active: 2 * inside, newAccounts: inside });
    expect(week).toMatchObject({ games: 1, active: 2, newAccounts: 1 });
  });

  it.each([
    ['week', 7],
    ['month', 30],
  ] as const)('%s começa há %i dias, contando hoje, e o de antes tem o mesmo tamanho', async (period, size) => {
    await bank.receipt(ana, { endedAt: await at(size - 1, '00:00:00') });
    await bank.receipt(ana, { endedAt: await at(size, '23:59:59') });
    await bank.receipt(bia, { endedAt: await at(2 * size - 1, '00:00:00') });
    expect((await history())[period]).toMatchObject({ games: 1, active: 1, earlier: 2, back: 1 });
    await bank.query('delete from private.receipts where account = $1', [bia]);
    await bank.receipt(bia, { endedAt: await at(2 * size, '23:59:59') });
    expect((await history())[period]).toMatchObject({ games: 1, earlier: 1, back: 1 });
  });
});

describe('bloquear e desbloquear', () => {
  const lock = (player: string, reason: string | null, who = boss): Promise<Player | string> => call<Player>(who, 'admin_block($1, $2)', [player, reason]);
  const unlock = (player: string): Promise<Player | string> => call<Player>(boss, 'admin_unblock($1)', [player]);
  const blocked = (account: string): Promise<unknown> => call('', 'is_blocked($1)', [account], 'service_role');

  it('só quem administra', async () => {
    expect(await refusals('admin_block($1, $2)', [bia, 'x'])).toEqual(REFUSED);
    expect(await refusals('admin_unblock($1)', [bia])).toEqual(REFUSED);
    expect(await blocked(bia)).toBe(false);
  });

  it('bloqueada: a ficha diz o motivo, o servidor sabe, e ela é recusada; desbloqueada, volta com tudo o que tinha', async () => {
    await bank.receipt(bia, { hpLeft: 200, endedAt: await at(1) });
    await bank.query(`insert into private.letters (id, account, body) values (gen_random_uuid(), $1, 'Oi')`, [bia]);
    const before = await sheet(bia);
    expect(await lock(bia, '  Ofendeu gente na busca ')).toMatchObject({ id: bia, blocked: { reason: 'Ofendeu gente na busca' } });
    expect([await blocked(bia), await blocked(ana), await call(bia, 'my_progress()')]).toEqual([true, false, 'BLOCK']);
    expect(before.blocked).toBeNull();
    expect(await unlock(bia)).toEqual(before);
    expect([await blocked(bia), await call(bia, 'my_mail()')]).toEqual([false, 1]);
  });

  it('de novo, com outro motivo: troca o motivo, e a data é a da primeira vez', async () => {
    await lock(bia, 'um');
    await bank.query(`update private.blocks set at = now() - interval '3 days'`);
    const { blocked: old } = await sheet(bia);
    expect(await lock(bia, 'dois')).toMatchObject({ blocked: { reason: 'dois', at: old!.at } });
  });

  it.each([
    ['sem motivo', null],
    ['só espaços', '  '],
    ['só quebras de linha', '\n\n'],
    ['101 letras', 'x'.repeat(101)],
  ])('recusado: %s', async (_, reason) => {
    expect(await lock(bia, reason)).toBe('22023');
    expect(await blocked(bia)).toBe(false);
  });

  it('cabem 100 letras', async () => {
    expect(await lock(bia, 'x'.repeat(100))).toMatchObject({ id: bia });
  });

  it('ninguém bloqueia a si mesmo, mas quem administra pode bloquear outro que administra', async () => {
    const other = await bank.admin();
    expect(await lock(boss, 'eu')).toBe('22023');
    expect(await lock(other, 'outro')).toMatchObject({ id: other });
  });

  it('conta que não existe', async () => {
    expect([await lock(crypto.randomUUID(), 'x'), await unlock(crypto.randomUUID())]).toEqual(['P0002', 'P0002']);
  });

  it('desbloquear quem não está bloqueado não é erro', async () => {
    expect(await unlock(bia)).toMatchObject({ id: bia, blocked: null });
  });

  it('a partida da sala em que ela já estava vale: o XP e os guizos entram, e aparecem ao desbloquear', async () => {
    expect(await lock(bia, 'x')).toMatchObject({ id: bia });
    await bank.receipt(bia, { opponent: ana, hpLeft: 200, endedAt: await at(0, '00:00:00') });
    expect(await sheet(bia)).toMatchObject({ games: 1, wins: 1, level: 2 });
    await unlock(bia);
    // 12 da partida e 20 do nível 2.
    expect(await call(bia, 'my_progress()')).toMatchObject({ xp: 100, coins: 32 });
  });
});
