import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';
import { at, call, crowd, player, plays, show, turnOn, WEEKS } from './ranking.ts';

interface Row {
  place: number;
  nickname: string;
  level: number;
  race: string | null;
  score: number;
  podium: number | null;
  me: boolean;
}
interface Board {
  open: boolean;
  total?: number;
  rows?: Row[];
  me: { place?: number | null; wins: number | null; losses: number | null };
}
interface Ranking {
  phase: 'BEFORE' | 'CLOSED' | 'OPEN';
  start: string;
  week: { from: string; to: string };
  since: string;
  played: number;
  goal: number;
  closing: boolean;
  named: boolean;
  asked: boolean;
  shown: boolean;
  out: boolean;
  level: number;
  prizes: unknown;
  boards: Record<'week' | 'all' | 'level', Board>;
  podium: { from: string; to: string; places: ({ nickname: string; race: string | null; wins: number; me: boolean } | null)[] } | null;
}

const [W0, W1, W2] = WEEKS;

let bank: Bank;
let ana: string;
let bia: string;
let caio: string;
let duda: string;

beforeAll(async () => {
  bank = await Bank.open();
}, 60_000);
afterAll(() => bank.close());

beforeEach(async () => {
  await bank.reset();
  await bank.set('coins_on', 1, '-infinity');
  await turnOn(bank);
  [ana, bia, caio, duda] = [await player(bank, 'Ana'), await player(bank, 'Bia'), await player(bank, 'Caio'), await player(bank, 'Duda')];
});

const ranking = (account: string): Promise<Ranking> => call(bank, account, 'my_ranking()');
const choose = (account: string, shown: boolean | null): Promise<Ranking> => call(bank, account, 'set_ranking($1)', [shown]);
const names = (board: Board): string[] | undefined => board.rows?.map(({ nickname }) => nickname);

/** Uma semana com a Ana em 1º, a Bia em 2º, o Caio em 3º e a Duda em 4º, e `size` contas no total. */
async function play(week: string = W0, size = 10): Promise<void> {
  for (const [n, id] of [ana, bia, caio, duda].entries()) await plays(bank, id, week, 4 - n, n);
  await crowd(bank, size - 4, week);
}

describe('as fases', () => {
  it('antes da primeira segunda: diz quando começa, com tudo fechado', async () => {
    await plays(bank, ana, '2026-12-28', 2, 1);
    await bank.clock(at('2027-01-02'));
    expect(await ranking(ana)).toEqual({
      phase: 'BEFORE',
      start: W0,
      week: { from: W0, to: '2027-01-10' },
      since: '2026-12-25',
      played: 0,
      goal: 10,
      closing: false,
      named: true,
      asked: false,
      shown: true,
      out: false,
      level: (await bank.profile(ana))!.level,
      prizes: [
        { coins: 100, items: { 'coleira-guizo': 1 } },
        { coins: 60, items: { 'coleira-guizo': 1 } },
        { coins: 30, items: { 'coleira-guizo': 1 } },
      ],
      boards: {
        week: { open: false, me: { wins: 0, losses: 0 } },
        all: { open: false, me: { wins: 2, losses: 1 } },
        level: { open: false, me: { wins: null, losses: null } },
      },
      podium: null,
    });
  });

  it('com nove contas na semana, fechado, sem o nome de ninguém; com dez, aberto', async () => {
    await play(W0, 9);
    await bank.clock(at('2027-01-09'));
    const closed = await ranking(ana);
    expect(closed).toMatchObject({ phase: 'CLOSED', played: 9 });
    expect(Object.values(closed.boards).map(({ open }) => open)).toEqual([false, false, false]);
    expect(closed.boards.week).toEqual({ open: false, me: { wins: 4, losses: 0 } });
    for (const name of ['Bia', 'Caio', 'Duda']) expect(JSON.stringify(closed)).not.toContain(name);
    await crowd(bank, 1, W0);
    const open = await ranking(ana);
    expect(open).toMatchObject({ phase: 'OPEN', played: 10 });
    expect(Object.values(open.boards).map(names)).toEqual(Array(3).fill(['Ana', 'Bia', 'Caio', 'Duda']));
  });

  it('na semana nova, a lista dela começa fechada, e o geral e o nível seguem abertos, também de 0h a 0h10', async () => {
    await play();
    for (const time of ['00:05:00', '00:10:00', '12:00:00']) {
      await bank.clock(at(W1, time));
      const now = await ranking(ana);
      expect(now).toMatchObject({ phase: 'CLOSED', week: { from: W1, to: '2027-01-17' }, played: 0 });
      expect([now.boards.week.open, now.boards.all.open, now.boards.level.open]).toEqual([false, true, true]);
    }
  });

  it('a semana que não fecha não derruba a tela: ela abre, com aviso, e o pódio vem quando fechar', async () => {
    await play();
    await bank.query("delete from private.game_values where key = 'rank_goal'");
    await bank.set('rank_goal', 10, at(W1, '08:00:00'));
    await bank.clock(at(W1));
    expect(await ranking(ana)).toMatchObject({ phase: 'CLOSED', closing: false, podium: null });
    expect(bank.warnings).toEqual(['semana por fechar: P0002']);
    await bank.set('rank_goal', 10, '-infinity');
    expect((await ranking(ana)).podium).not.toBeNull();
  });

  it('diz que o pódio está a caminho só de 0h a 0h10, e só se ele vem', async () => {
    const closing = async (when: string, time: string): Promise<boolean> => {
      await bank.clock(at(when, time));
      return (await ranking(ana)).closing;
    };
    expect(await closing(W0, '00:05:00')).toBe(false);
    await play(W0, 9);
    expect(await closing(W1, '00:05:00')).toBe(false);
    await crowd(bank, 1, W0);
    expect(await closing('2027-01-10', '23:59:59')).toBe(false);
    expect(await closing(W1, '00:05:00')).toBe(true);
    expect(await closing(W1, '00:10:00')).toBe(false);
    expect((await ranking(ana)).podium).not.toBeNull();
  });

  it('desligado no domingo e religado à 0h01, não promete pódio', async () => {
    await play();
    await bank.set('rank_on', 0, at('2027-01-10', '22:00:00'));
    await turnOn(bank, at(W1, '00:01:00'));
    await bank.clock(at(W1, '00:05:00'));
    expect((await ranking(ana)).closing).toBe(false);
  });
});

describe('as listas', () => {
  beforeEach(async () => {
    await play();
    await bank.clock(at('2027-01-09'));
  });

  it('cada linha leva o lugar, o apelido, o Coringa, o nível e o valor', async () => {
    await bank.query('update auth.users set raw_user_meta_data = $2 where id = $1', [ana, { coringa_look: { deck: 'celestial', race: 'corvo' } }]);
    const { boards } = await ranking(bia);
    const level = (await bank.profile(ana))!.level;
    expect(boards.week).toMatchObject({ open: true, total: 4, me: { place: 2, wins: 3, losses: 1 } });
    expect(boards.week.rows![0]).toEqual({ place: 1, nickname: 'Ana', level, race: 'corvo', score: 4, podium: null, me: false });
    expect(boards.week.rows![1]).toMatchObject({ place: 2, nickname: 'Bia', race: null, score: 3, me: true });
    expect(boards.level.rows![0]).toEqual({ place: 1, nickname: 'Ana', level, race: 'corvo', score: level, podium: null, me: false });
    expect(boards.level.me).toEqual({ place: 2, wins: null, losses: null });
  });

  it.each<[string, unknown]>([
    ['longo demais', { deck: 'celestial', race: 'x'.repeat(41) }],
    ['que não é texto', { deck: 'celestial', race: { a: 1 } }],
    ['sem o baralho', { race: 'corvo' }],
    ['solto', 'corvo'],
  ])('o Coringa que a pessoa escreveu à mão, %s, não chega aos outros', async (_name, look) => {
    await bank.query('update auth.users set raw_user_meta_data = $2 where id = $1', [ana, { coringa_look: look }]);
    expect((await ranking(bia)).boards.week.rows![0]).toMatchObject({ nickname: 'Ana', race: null });
  });

  it('quem não aparece vê o lugar que teria, e quem só perdeu, as derrotas dele', async () => {
    await show(bank, bia, false);
    expect((await ranking(bia)).boards.week).toMatchObject({ total: 3, me: { place: 2, wins: 3, losses: 1 } });
    const loser = await player(bank, 'Edu');
    await plays(bank, loser, W0, 0, 2);
    expect((await ranking(loser)).boards.week.me).toEqual({ place: null, wins: 0, losses: 2 });
  });

  it('nenhuma resposta leva identificador, derrota de outro, XP ou sinal de quem se escondeu', async () => {
    for (const id of [ana, caio]) await show(bank, id, false);
    const answer = await ranking(duda);
    const text = JSON.stringify(answer);
    expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/);
    for (const name of ['Ana', 'Caio']) expect(text).not.toContain(name);
    expect(answer.boards.week.rows!.map(({ place, nickname }) => [place, nickname])).toEqual([[1, 'Bia'], [2, 'Duda']]);
    // As derrotas só aparecem em `me`, e o XP, em lugar nenhum.
    expect(text.match(/"losses"/g)).toHaveLength(3);
    expect(text).not.toContain('"xp"');
    for (const id of [ana, bia, caio]) expect(text).not.toContain(String((await bank.profile(id))!.xp));
  });

  it('com 51 pessoas, 50 linhas, o total certo e o próprio lugar', async () => {
    for (let n = 0; n < 47; n += 1) await plays(bank, await player(bank, `Pessoa ${n}`), W0, 1, 1, '18');
    const last = await player(bank, 'Zeca');
    await show(bank, duda, false);
    await plays(bank, last, W0, 1, 2, '20');
    const { week } = (await ranking(last)).boards;
    expect(week.rows).toHaveLength(50);
    expect(week).toMatchObject({ total: 51, me: { place: 51, wins: 1, losses: 2 } });
    expect(week.rows!.some(({ me }) => me)).toBe(false);
  }, 30_000);
});

describe('o pódio da semana passada', () => {
  beforeEach(async () => {
    await play();
    await bank.clock(at(W1));
  });

  it('traz os três, com as vitórias, e a peça ao lado do nome nas listas', async () => {
    const { podium, boards } = await ranking(bia);
    expect(podium).toEqual({
      from: W0,
      to: '2027-01-10',
      places: [
        { nickname: 'Ana', race: null, wins: 4, me: false },
        { nickname: 'Bia', race: null, wins: 3, me: true },
        { nickname: 'Caio', race: null, wins: 2, me: false },
      ],
    });
    expect(boards.all.rows!.map((row) => row.podium)).toEqual([1, 2, 3, null]);
    expect(await bank.wallet(bia)).toContainEqual(expect.objectContaining({ reason: 'PODIUM', coins: 60 }));
  });

  it('o lugar de quem se escondeu é igual ao que ninguém ganhou', async () => {
    await ranking(duda);
    await show(bank, caio, false);
    const hidden = await ranking(duda);
    expect(hidden.podium!.places[2]).toBeNull();
    await bank.query('delete from private.podiums where account = $1', [caio]);
    expect(await ranking(duda)).toEqual(hidden);
  });

  it('sem ninguém para mostrar, não há pódio', async () => {
    await ranking(duda);
    for (const id of [ana, bia, caio]) await show(bank, id, false);
    expect((await ranking(duda)).podium).toBeNull();
    await bank.clock(at(W2));
    expect((await ranking(duda)).podium).toBeNull();
  });
});

describe('a chave de aparecer', () => {
  it('a primeira resposta, sim ou não, encerra a pergunta', async () => {
    await show(bank, ana, false);
    await bank.clock(at('2027-01-05'));
    expect(await ranking(ana)).toMatchObject({ asked: false, shown: false });
    expect(await choose(ana, false)).toMatchObject({ asked: true, shown: false });
    expect(await choose(ana, true)).toMatchObject({ asked: true, shown: true });
    expect(await ranking(ana)).toMatchObject({ asked: true, shown: true });
  });

  it('a conta que nunca jogou também escolhe', async () => {
    const fresh = await bank.account();
    await bank.clock(at('2027-01-05'));
    expect(await choose(fresh, true)).toMatchObject({ named: false, shown: true, level: 1 });
  });

  it('ligada na segunda às 9h, antes de qualquer visita: o pódio é de quem aparecia no domingo', async () => {
    await play();
    await show(bank, ana, false);
    await bank.clock(at(W1, '09:00:00'));
    const { podium } = await choose(ana, true);
    expect(podium!.places.map((place) => place?.nickname)).toEqual(['Bia', 'Caio', 'Duda']);
  });

  it('desligada na segunda às 9h: o lugar era dela, e fica vago', async () => {
    await play();
    await bank.clock(at(W1, '09:00:00'));
    const { podium } = await choose(ana, false);
    expect(podium!.places.map((place) => place?.nickname)).toEqual([undefined, 'Bia', 'Caio']);
  });

  it('tirada pelo painel: a chave não a põe de volta', async () => {
    await bank.query('update private.profiles set rank_out_at = now(), rank_shown = false where account = $1', [ana]);
    await bank.clock(at('2027-01-05'));
    expect(await choose(ana, true)).toMatchObject({ out: true, shown: false, asked: false });
  });

  it('com a semana por fechar e rank_goal apagado, falha, e a chave fica como estava', async () => {
    await play();
    await bank.clock(at(W1));
    await bank.query("delete from private.game_values where key = 'rank_goal'");
    await expect(choose(ana, false)).rejects.toThrow('P0002');
    expect(await bank.query('select rank_shown from private.profiles where account = $1', [ana])).toEqual([{ rank_shown: true }]);
  });

  it('sem resposta não é resposta', async () => {
    await bank.clock(at('2027-01-05'));
    await expect(choose(ana, null)).rejects.toThrow('22023');
  });
});

describe('quem pergunta', () => {
  it('sem apelido, a tela sabe', async () => {
    await bank.clock(at('2027-01-05'));
    expect(await ranking(await bank.account())).toMatchObject({ named: false, level: 1 });
  });

  it.each(['my_ranking()', 'set_ranking(true)'])('%s: visitante e conta bloqueada não entram, e desligado é nulo', async (sql) => {
    await bank.clock(at('2027-01-05'));
    expect((await bank.as('anon', `select public.${sql}`)).code).toBe('42501');
    expect((await bank.as('authenticated', `select public.${sql}`)).code).toBe('42501');
    await bank.set('rank_on', 0, at('2027-01-04'));
    expect(await call(bank, ana, sql)).toBeNull();
    await bank.query("insert into private.blocks (account, reason) values ($1, 'teste')", [ana]);
    await expect(call(bank, ana, sql)).rejects.toThrow('BLOCK');
  });
});
