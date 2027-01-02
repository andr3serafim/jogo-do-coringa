import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';
import type { Role } from './bank.ts';
import { Friends } from './friends.ts';
import { at, call, crowd, player, plays, show, turnOn, WEEKS } from './ranking.ts';

interface Sheet {
  nickname: string | null;
  blocked: object | null;
  letters: { body: string; coins: number; items: object }[];
  ranking: { shown: boolean; out: boolean; week: number | null; all: number | null } | null;
}
interface Claim {
  ok: boolean;
  error?: string;
}

const [W0, W1] = WEEKS;
const BODY = 'Trocamos o seu apelido.';
const LETTER = 'aaaaaaaa-0000-4000-8000-000000000001';
const NOBODY = '00000000-0000-4000-8000-000000000000';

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
  for (const key of ['coins_on', 'friends_on']) await bank.set(key, 1, '-infinity');
  await turnOn(bank);
  boss = await bank.admin();
  await bank.as('service_role', "select public.claim_nickname($1, 'Chefe')", [boss]);
  [ana, bia] = [await player(bank, 'Feio'), await player(bank, 'Bia')];
});

interface Rename {
  who?: string;
  to?: string | null;
  old?: string | null;
  nickname?: string | null;
  letter?: string | null;
  body?: string | null;
}
const rename = ({ who = boss, to = ana, old = 'Feio', nickname = 'Jogador 4821', letter = LETTER, body = BODY }: Rename = {}): Promise<Sheet> =>
  call(bank, who, 'admin_rename($1, $2, $3, $4, $5)', [to, old, nickname, letter, body]);
const move = (account: string | null, removed: boolean | null, who = boss): Promise<Sheet> => call(bank, who, 'admin_rank($1, $2)', [account, removed]);
const claim = async (account: string, nickname: string): Promise<Claim> =>
  (await bank.as<{ out: Claim }>('service_role', 'select public.claim_nickname($1, $2) as out', [account, nickname])).rows[0]!.out;
const sheet = async (account: string): Promise<Sheet> =>
  (await call<{ players: (Sheet & { id: string })[] }>(bank, boss, 'admin_players(1)')).players.find(({ id }) => id === account)!;

/** Tudo o que a troca poderia mexer. */
const state = async (): Promise<unknown[]> =>
  Promise.all(
    [
      'select * from private.nicknames order by key',
      'select * from private.banned_nicknames order by key',
      'select * from private.letters order by id',
      'select * from private.profiles order by account',
    ].map((sql) => bank.query(sql)),
  );

describe('as portas', () => {
  it.each(['rank_weeks', 'podiums', 'banned_nicknames'])('ninguém lê private.%s pela API', async (table) => {
    const read = async (role: Role, who = ''): Promise<string | undefined> => (await bank.as(role, `select * from private.${table}`, [], who)).code;
    expect([await read('anon'), await read('authenticated', ana), await read('authenticated', boss), await read('service_role')]).toEqual(Array(4).fill('42501'));
  });

  it('das funções do ranking, quem está na conta chama três, e ninguém chama as internas', async () => {
    const rows = await bank.query<{ name: string; roles: string }>(`
      select p.pronamespace::regnamespace || '.' || p.proname as name, array_to_string(array(
        select r from unnest(array['anon', 'authenticated', 'service_role']) as r where has_function_privilege(r, p.oid, 'execute')), ' ') as roles
      from pg_proc as p where p.pronamespace in ('private'::regnamespace, 'public'::regnamespace)
        and p.proname ~ '(rank|podium|week|board_json|look_of|pair_spent)' and p.proname !~ '^admin'`);
    const open = (role: string): string[] => rows.filter(({ roles }) => roles === role).map(({ name }) => name).sort();
    expect(open('authenticated')).toEqual(['dismiss_podium', 'my_ranking', 'set_ranking'].flatMap((name) => [`private.${name}`, `public.${name}`]).sort());
    expect(rows).toHaveLength(open('').length + 6);
    expect(open('').every((name) => name.startsWith('private.'))).toBe(true);
  });
});

describe('trocar o apelido de alguém', () => {
  it('troca, proíbe o antigo, deixa a carta e devolve a ficha', async () => {
    const out = await rename();
    expect(out).toMatchObject({ nickname: 'Jogador 4821', letters: [{ body: BODY, coins: 0, items: {} }] });
    expect(await bank.query('select key from private.banned_nicknames')).toEqual([{ key: 'feio' }]);
  });

  it.each<[string, Rename | (() => Rename), string]>([
    ['quem não administra', () => ({ who: bia }), '42501'],
    ['a conta que não existe', { to: NOBODY }, 'P0002'],
    ['a própria conta', () => ({ to: boss, old: 'Chefe' }), '22023'],
    ['conta nula', { to: null }, '22023'],
    ['apelido novo vazio', { nickname: ' ' }, '22023'],
    ['apelido novo nulo', { nickname: null }, '22023'],
    ['apelido novo de 21 letras', { nickname: 'a'.repeat(21) }, '22023'],
    ['o mesmo apelido, com outra caixa e acento', { nickname: 'FÊIO' }, '22023'],
    ['sem o antigo', { old: null }, '22023'],
    ['carta vazia', { body: ' \n ' }, '22023'],
    ['carta de 301 letras', { body: 'a'.repeat(301) }, '22023'],
    ['carta sem id', { letter: null }, '22023'],
    ['a pessoa trocou nesse meio-tempo', { old: 'Outro' }, 'NMOVE'],
    ['o novo é de outra conta', { nickname: 'bía' }, 'NTAKE'],
  ])('recusa: %s, e nada muda', async (_name, over, code) => {
    const before = await state();
    await expect(rename(typeof over === 'function' ? over() : over)).rejects.toThrow(code);
    expect(await state()).toEqual(before);
  });

  it('recusa o que alguém largou há menos de 30 dias e o que já foi proibido', async () => {
    await claim(bia, 'Beatriz');
    await rename({ to: bia, old: 'Beatriz', nickname: 'Jogador 1' });
    const before = await state();
    for (const nickname of ['Bia', 'beatriz']) await expect(rename({ nickname, letter: NOBODY })).rejects.toThrow('NTAKE');
    expect(await state()).toEqual(before);
  });

  it('recusa a conta bloqueada, que não abre o correio, e o id que já é de outra carta', async () => {
    await call(bank, boss, 'admin_send_letter($1, $2, $3, 0, $4)', [bia, LETTER, 'Oi', {}]);
    await expect(rename()).rejects.toThrow('23505');
    await bank.query("insert into private.blocks (account, reason) values ($1, 'teste')", [ana]);
    await expect(rename({ letter: NOBODY })).rejects.toThrow('NMAIL');
    expect(await bank.query('select key from private.banned_nicknames')).toEqual([]);
  });

  it('a mesma carta duas vezes: uma carta, um apelido', async () => {
    const first = await rename();
    const before = await state();
    expect(await rename()).toEqual(first);
    expect(await state()).toEqual(before);
  });

  it('o novo aparece no Início, na lista do amigo, na mesa e no ranking', async () => {
    const friends = new Friends(bank);
    await friends.ask(bia, await friends.code(ana));
    await friends.answer(ana, (await friends.list(ana)).received[0]!.id, true);
    await plays(bank, ana, W0, 1);
    await crowd(bank, 9, W0);
    await bank.clock(at('2027-01-05'));
    await rename();
    expect(await call(bank, ana, 'my_progress()')).toMatchObject({ nickname: 'Jogador 4821' });
    expect((await friends.list(bia)).friends[0]).toMatchObject({ nickname: 'Jogador 4821' });
    expect((await bank.as<{ out: object }>('service_role', 'select public.seat_card($1) as out', [ana])).rows[0]!.out).toMatchObject({ nickname: 'Jogador 4821' });
    const { boards } = await call<{ boards: { week: { rows: { nickname: string }[] } } }>(bank, bia, 'my_ranking()');
    expect(boards.week.rows.map(({ nickname }) => nickname)).toEqual(['Jogador 4821']);
  });

  it('o antigo nunca mais: nem para ela, nem para outra, com outra caixa e acento, nem depois de a conta sair', async () => {
    await rename();
    for (const nickname of ['Feio', 'FEIO', 'fêio', 'F e i o']) {
      for (const id of [ana, await bank.account()]) expect(await claim(id, nickname)).toMatchObject({ ok: false, error: 'TAKEN' });
    }
    await bank.query('delete from auth.users where id = $1', [ana]);
    expect(await claim(await bank.account(), 'Feio')).toMatchObject({ ok: false, error: 'TAKEN' });
  });

  it('ela escolhe outro na hora, e dali em diante valem os 30 dias', async () => {
    await rename();
    expect(await call(bank, ana, 'my_progress()')).toMatchObject({ nicknameFreeAt: null });
    expect(await claim(ana, 'Bia')).toMatchObject({ ok: false, error: 'TAKEN' });
    expect(await claim(ana, 'Flor')).toMatchObject({ ok: true });
    expect(await claim(ana, 'Rosa')).toMatchObject({ ok: false, error: 'TOO_SOON' });
  });

  it('quem tinha trocado há pouco também escolhe na hora', async () => {
    expect(await claim(ana, 'Horrível')).toMatchObject({ ok: true });
    expect(await claim(ana, 'Flor')).toMatchObject({ ok: false, error: 'TOO_SOON' });
    await rename({ old: 'Horrível' });
    expect(await claim(ana, 'Flor')).toMatchObject({ ok: true });
  });

  it('XP, guizos e medalhas ficam como estavam', async () => {
    await bank.set('achievements_on', 1, '-infinity');
    await plays(bank, ana, W0, 3, 1);
    const mine = async (): Promise<unknown[]> => [await bank.profile(ana), await bank.wallet(ana), await bank.achievements(ana)];
    const before = await mine();
    await rename();
    await move(ana, true);
    expect(await mine()).toEqual(before);
  });
});

describe('tirar do ranking', () => {
  beforeEach(async () => {
    await plays(bank, ana, W0, 2);
    await plays(bank, bia, W0, 1);
    await crowd(bank, 8, W0);
    await bank.clock(at('2027-01-09'));
  });

  it('a ficha diz se aparece, e os lugares da semana e do geral', async () => {
    expect((await sheet(ana)).ranking).toEqual({ shown: true, out: false, week: 1, all: 1 });
    expect((await sheet(bia)).ranking).toEqual({ shown: true, out: false, week: 2, all: 2 });
    await show(bank, ana, false);
    expect((await sheet(ana)).ranking).toEqual({ shown: false, out: false, week: null, all: null });
    await bank.set('rank_on', 0, at('2027-01-08'));
    expect((await sheet(bia)).ranking).toBeNull();
  });

  it('tira e põe de volta, e a chave fica como a pessoa deixou', async () => {
    expect((await move(ana, true)).ranking).toEqual({ shown: true, out: true, week: null, all: null });
    expect((await sheet(bia)).ranking).toMatchObject({ week: 1 });
    expect((await move(ana, false)).ranking).toEqual({ shown: true, out: false, week: 1, all: 1 });
    await show(bank, ana, false);
    await move(ana, true);
    expect((await move(ana, false)).ranking).toEqual({ shown: false, out: false, week: null, all: null });
  });

  it('recusa quem não administra, a própria conta, a que não existe e a falta de resposta', async () => {
    await expect(move(ana, true, bia)).rejects.toThrow('42501');
    await expect(move(boss, true)).rejects.toThrow('22023');
    await expect(move(null, true)).rejects.toThrow('22023');
    await expect(move(ana, null)).rejects.toThrow('22023');
    await expect(move(NOBODY, true)).rejects.toThrow('P0002');
  });

  it.each<[string, () => Promise<unknown>]>([
    ['tirar', () => move(ana, true)],
    ['bloquear', () => call(bank, boss, "admin_block($1, 'teste')", [ana])],
  ])('%s na segunda, antes de alguém fechar a semana: o lugar era dela, e fica vago', async (_name, punish) => {
    await bank.clock(at(W1, '09:00:00'));
    await punish();
    expect(await bank.query('select place, account from private.podiums order by place')).toEqual([{ place: 1, account: ana }, { place: 2, account: bia }]);
    const { podium } = await call<{ podium: { places: ({ nickname: string } | null)[] } }>(bank, bia, 'my_ranking()');
    expect(podium.places.map((place) => place?.nickname)).toEqual([undefined, 'Bia', undefined]);
  });

  it('desbloquear na segunda não põe no pódio quem estava bloqueada no domingo', async () => {
    await call(bank, boss, "admin_block($1, 'teste')", [ana]);
    await bank.clock(at(W1, '09:00:00'));
    await call(bank, boss, 'admin_unblock($1)', [ana]);
    expect(await bank.query('select place, account from private.podiums')).toEqual([{ place: 1, account: bia }]);
  });
});
