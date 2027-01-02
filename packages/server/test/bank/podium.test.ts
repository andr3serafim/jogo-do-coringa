import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';
import { Friends } from './friends.ts';
import { at, call, crowd, player, plays, show, turnOn, WEEKS } from './ranking.ts';

interface Podium {
  place: number;
  wins: number;
  from: string;
  to: string;
  until: string;
  coins: number;
  items: Record<string, number>;
  seen: boolean;
}
interface Progress {
  ranking: boolean;
  podium: Podium | null;
  coins: number;
}

const [W0, W1, W2] = WEEKS;
const COLLAR = { 'coleira-guizo': 1 };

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
  for (const key of ['coins_on', 'friends_on']) await bank.set(key, 1, '-infinity');
  await turnOn(bank);
  [ana, bia, caio, duda] = [await player(bank, 'Ana'), await player(bank, 'Bia'), await player(bank, 'Caio'), await player(bank, 'Duda')];
});

const progress = (account: string): Promise<Progress> => call(bank, account, 'my_progress()');
const weeks = (): Promise<unknown[]> => bank.query('select week::text as week, played, opened from private.rank_weeks order by week');
const podium = async (week: string = W0): Promise<unknown[]> =>
  (await bank.query<{ place: number; account: string; wins: number }>('select place, account, wins from private.podiums where week = $1 order by place', [week])).map(
    ({ place, account, wins }) => [place, account, wins],
  );
/** O que o pódio pagou à conta. */
const paid = async (account: string): Promise<unknown[]> =>
  (await bank.wallet(account)).filter(({ reason }) => reason === 'PODIUM').map(({ source, coins, items }) => [source, coins, items]);

/** Uma semana com a Ana em 1º, a Bia em 2º, o Caio em 3º e a Duda em 4º, e `size` contas no total. */
async function play(week: string = W0, size = 10): Promise<void> {
  for (const [n, id] of [ana, bia, caio, duda].entries()) await plays(bank, id, week, 4 - n);
  await crowd(bank, size - 4, week);
}

describe('fechar a semana', () => {
  it('às 0h09 de segunda, ainda não; às 0h10, sim, com os três primeiros', async () => {
    await play();
    await bank.clock(at(W1, '00:09:59'));
    await progress(duda);
    expect(await weeks()).toEqual([]);
    await bank.clock(at(W1, '00:10:00'));
    await progress(duda);
    expect(await weeks()).toEqual([{ week: W0, played: 10, opened: true }]);
    expect(await podium()).toEqual([[1, ana, 4], [2, bia, 3], [3, caio, 2]]);
  });

  it('com nove contas, fecha sem abrir e sem pódio', async () => {
    await play(W0, 9);
    await bank.clock(at(W1));
    await progress(ana);
    expect(await weeks()).toEqual([{ week: W0, played: 9, opened: false }]);
    expect(await podium()).toEqual([]);
  });

  it('vale a meta da hora em que a semana acabou: baixá-la na segunda não abre a que passou', async () => {
    await play(W0, 9);
    await bank.set('rank_goal', 3, at(W1, '09:00:00'));
    await bank.clock(at(W1));
    await progress(ana);
    expect(await weeks()).toEqual([{ week: W0, played: 9, opened: false }]);
  });

  it('com dez contas e só duas que aparecem com vitória, dois lugares', async () => {
    await play();
    await show(bank, ana, false);
    await show(bank, caio, false);
    await bank.clock(at(W1));
    await progress(ana);
    expect(await podium()).toEqual([[1, bia, 3], [2, duda, 1]]);
  });

  it('antes da primeira semana, não há o que fechar', async () => {
    await play('2026-12-28');
    await bank.clock(at(W0));
    await progress(ana);
    expect(await weeks()).toEqual([]);
  });

  it('duas semanas sem visita: as duas fecham, cada uma com os números dela, e a mais velha paga sem mostrar a peça', async () => {
    await play(W0);
    await plays(bank, duda, W1, 5);
    await crowd(bank, 9, W1);
    await bank.clock(at(W2));
    expect((await progress(ana)).podium).toBeNull();
    expect(await weeks()).toEqual([{ week: W0, played: 10, opened: true }, { week: W1, played: 10, opened: true }]);
    expect(await podium(W0)).toEqual([[1, ana, 4], [2, bia, 3], [3, caio, 2]]);
    expect(await podium(W1)).toEqual([[1, duda, 5]]);
    expect(await paid(ana)).toEqual([[`podio:${W0}:1`, 100, COLLAR]]);
    expect((await progress(duda)).podium).toMatchObject({ place: 1, wins: 5, from: W1 });
  });

  it('fechar de novo não muda nada', async () => {
    await play();
    await bank.clock(at(W1));
    await bank.query('select private.close_weeks()');
    const before = [await weeks(), await podium()];
    await bank.query('select private.close_weeks()');
    expect([await weeks(), await podium()]).toEqual(before);
  });

  it('a partida de domingo que chega na terça vale no geral, e o pódio fica', async () => {
    await play();
    await bank.clock(at('2027-01-12'));
    await progress(ana);
    await plays(bank, duda, '2027-01-10', 5, 0, '22');
    await progress(duda);
    expect(await podium()).toEqual([[1, ana, 4], [2, bia, 3], [3, caio, 2]]);
    expect(await bank.query("select account, score from private.rank_list('ALL', $1) limit 1", [W0])).toEqual([{ account: duda, score: 6 }]);
  });

  it('desligado no domingo à noite e religado na quarta: a semana fecha, sem pódio', async () => {
    await play();
    await bank.set('rank_on', 0, at('2027-01-10', '22:00:00'));
    await bank.clock(at(W1));
    await progress(ana);
    expect(await weeks()).toEqual([]);
    await turnOn(bank, at('2027-01-13'));
    await bank.clock(at('2027-01-14'));
    expect((await progress(ana)).podium).toBeNull();
    expect(await weeks()).toEqual([{ week: W0, played: 10, opened: true }]);
    expect(await podium()).toEqual([]);
  });

  it('desligado só depois de a semana acabar: ao religar, o pódio sai', async () => {
    await play();
    await bank.set('rank_on', 0, at(W1, '08:00:00'));
    await turnOn(bank, at('2027-01-13'));
    await bank.clock(at('2027-01-14'));
    expect((await progress(ana)).podium).toMatchObject({ place: 1 });
  });

  it('sem rank_goal, o Início abre, com aviso, e a semana fecha quando ele volta', async () => {
    await play();
    await bank.query("delete from private.game_values where key = 'rank_goal'");
    await bank.clock(at(W1));
    expect(await progress(ana)).toMatchObject({ ranking: true, podium: null });
    expect(bank.warnings).toEqual(['semana por fechar: P0002']);
    await bank.set('rank_goal', 10, '-infinity');
    expect((await progress(ana)).podium).toMatchObject({ place: 1 });
  });
});

describe('pagar o pódio', () => {
  beforeEach(async () => {
    await play();
    await bank.clock(at(W1));
  });

  it('100, 60 e 30 guizos, cada um com a Coleira, e uma vez só', async () => {
    for (const id of [ana, bia, caio, duda, ana]) await progress(id);
    expect(await paid(ana)).toEqual([[`podio:${W0}:1`, 100, COLLAR]]);
    expect(await paid(bia)).toEqual([[`podio:${W0}:2`, 60, COLLAR]]);
    expect(await paid(caio)).toEqual([[`podio:${W0}:3`, 30, COLLAR]]);
    expect(await paid(duda)).toEqual([]);
  });

  it('no segundo pódio, só os guizos: a Coleira não acumula', async () => {
    await progress(ana);
    await play(W1);
    await bank.clock(at(W2));
    expect((await progress(ana)).podium).toMatchObject({ coins: 100, items: {} });
    expect(await paid(ana)).toEqual([[`podio:${W0}:1`, 100, COLLAR], [`podio:${W1}:1`, 100, {}]]);
  });

  it('dois pódios que entram juntos: a Coleira vem só no primeiro', async () => {
    await play(W1);
    await bank.clock(at(W2));
    await progress(ana);
    expect(await paid(ana)).toEqual([[`podio:${W0}:1`, 100, COLLAR], [`podio:${W1}:1`, 100, {}]]);
  });

  it('com os guizos desligados, espera, e a peça aparece do mesmo jeito', async () => {
    await bank.set('coins_on', 0, '-infinity');
    expect((await progress(ana)).podium).toMatchObject({ place: 1, coins: 0, items: {} });
    expect(await paid(ana)).toEqual([]);
    await bank.set('coins_on', 1, '-infinity');
    expect((await progress(ana)).podium).toMatchObject({ place: 1, coins: 100, items: COLLAR });
  });

  it('quem se escondeu depois recebe do mesmo jeito', async () => {
    await progress(duda);
    await show(bank, ana, false);
    expect((await progress(ana)).podium).toBeNull();
    expect(await paid(ana)).toHaveLength(1);
  });

  it.each([['apagado', undefined], ['lixo', 'lixo'], ['só um lugar', []], ['sem guizos', [{ items: {} }]], ['itens de outro tipo', [{ coins: 1, items: 'x' }]]])(
    'podium_prizes %s: a tela abre, com aviso, e o conserto paga',
    async (_name, value) => {
      for (const key of ['daily_on', 'shop_on']) await bank.set(key, 1, '-infinity');
      if (value === undefined) await bank.query("delete from private.game_values where key = 'podium_prizes'");
      else await bank.set('podium_prizes', value, '-infinity');
      await progress(ana);
      for (const sql of ['my_wallet()', 'turn_card(1)', "buy('moldura-nao-existe', 1)"]) await call(bank, ana, sql);
      expect(new Set(bank.warnings.map((text) => text.split(':')[0]))).toEqual(new Set(['pódio pendente']));
      expect(bank.warnings.length).toBeGreaterThanOrEqual(4);
      expect(await paid(ana)).toEqual([]);
      await bank.set('podium_prizes', [{ coins: 7, items: {} }], '-infinity');
      await progress(ana);
      expect(await paid(ana)).toEqual([[`podio:${W0}:1`, 7, {}]]);
    },
  );

  it('o extrato diz o lugar, e só nas linhas do pódio', async () => {
    await progress(ana);
    const { log } = await call<{ log: { reason: string; place: number | null }[] }>(bank, ana, 'my_wallet()');
    expect(log.find(({ reason }) => reason === 'PODIUM')).toMatchObject({ place: 1, coins: 100, items: COLLAR });
    expect(log.filter(({ reason }) => reason !== 'PODIUM').every(({ place }) => place === null)).toBe(true);
  });

  it('a Coleira não conta para o Colecionador', async () => {
    await bank.set('achievements_on', 1, '-infinity');
    const count = async (): Promise<number> => {
      await progress(ana);
      return (await call<{ id?: string; have: number }[]>(bank, ana, 'my_achievements()')).find(({ id }) => id === 'colecionador')!.have;
    };
    await bank.set('podium_prizes', [{ coins: 1, items: {} }], '-infinity');
    const without = await count();
    await bank.query("delete from private.wallet_log where reason = 'PODIUM'");
    await bank.set('podium_prizes', [{ coins: 1, items: COLLAR }], '-infinity');
    expect(await count()).toBe(without);
    expect(without).toBeTypeOf('number');
    expect(await paid(ana)).toEqual([[`podio:${W0}:1`, 1, COLLAR]]);
  });
});

describe('a peça do pódio', () => {
  beforeEach(async () => {
    await play();
    await bank.clock(at(W1));
  });

  it('diz o lugar, as vitórias, a semana vencida, até quando e o que entrou', async () => {
    expect(await progress(ana)).toMatchObject({
      ranking: true,
      podium: { place: 1, wins: 4, from: W0, to: '2027-01-10', until: '2027-01-17', coins: 100, items: COLLAR, seen: false },
    });
    expect((await progress(duda)).podium).toBeNull();
  });

  it('aparece no perfil aberto por um amigo, e no próprio', async () => {
    const friends = new Friends(bank);
    await friends.ask(ana, await friends.code(duda));
    const { received } = await friends.list(duda);
    await friends.answer(duda, received[0]!.id, true);
    await progress(duda);
    const friendship = (await friends.list(duda)).friends[0]!.id;
    const seen = (account: string, id: string | null): Promise<{ podium: number | null }> => call(bank, account, 'friend_profile($1)', [id]);
    expect((await seen(duda, friendship)).podium).toBe(1);
    expect((await seen(ana, null)).podium).toBe(1);
    expect((await seen(duda, null)).podium).toBeNull();
    await show(bank, ana, false);
    expect((await seen(duda, friendship)).podium).toBeNull();
    await show(bank, ana, true);
    await bank.clock(at('2027-01-17', '23:59:59'));
    expect((await seen(duda, friendship)).podium).toBe(1);
    await bank.clock(at(W2, '00:00:00'));
    expect((await seen(duda, friendship)).podium).toBeNull();
  });

  it('some com a chave desligada, e volta com ela', async () => {
    await progress(ana);
    await show(bank, ana, false);
    expect((await progress(ana)).podium).toBeNull();
    await show(bank, ana, true);
    expect((await progress(ana)).podium).toMatchObject({ place: 1 });
  });

  it('some da conta tirada pelo painel e da bloqueada', async () => {
    await progress(ana);
    const place = async (id: string): Promise<unknown> => (await bank.query<{ out: number | null }>('select private.podium_place($1) as out', [id]))[0]!.out;
    await bank.query('update private.profiles set rank_out_at = now() where account = $1', [ana]);
    await bank.query("insert into private.blocks (account, reason) values ($1, 'teste')", [bia]);
    expect([await place(ana), await place(bia), await place(caio)]).toEqual([null, null, 3]);
  });

  it('vale até domingo, e some na segunda seguinte à 0h', async () => {
    await bank.clock(at('2027-01-17', '23:59:59'));
    expect((await progress(ana)).podium).toMatchObject({ place: 1 });
    await bank.clock(at(W2, '00:00:00'));
    expect((await progress(ana)).podium).toBeNull();
  });

  it('a janela vista fica vista', async () => {
    await progress(ana);
    await call(bank, ana, 'dismiss_podium($1)', [W0]);
    expect((await progress(ana)).podium).toMatchObject({ seen: true });
    await call(bank, ana, 'dismiss_podium($1)', [null]);
    await call(bank, bia, 'dismiss_podium($1)', [W2]);
    expect((await progress(bia)).podium).toMatchObject({ seen: false });
  });

  it('dispensar a semana velha, de uma aba esquecida, não cala a nova', async () => {
    await progress(ana);
    await play(W1);
    await bank.clock(at(W2));
    await progress(ana);
    await call(bank, ana, 'dismiss_podium($1)', [W0]);
    expect((await progress(ana)).podium).toMatchObject({ from: W1, seen: false });
  });

  it('quem não entrou não dispensa nada', async () => {
    expect((await bank.as('anon', 'select public.dismiss_podium($1)', [W0])).code).toBe('42501');
    expect((await bank.as('authenticated', 'select public.dismiss_podium($1)', [W0])).code).toBe('42501');
  });

  it('a conta excluída deixa o lugar vago, e ninguém sobe', async () => {
    await progress(ana);
    await bank.query('delete from auth.users where id = $1', [ana]);
    await bank.query('select private.close_weeks()');
    expect(await podium()).toEqual([[2, bia, 3], [3, caio, 2]]);
  });

  it('com o ranking desligado, nada aparece', async () => {
    await progress(ana);
    await bank.set('rank_on', 0, at(W1, '09:00:00'));
    expect(await progress(ana)).toMatchObject({ ranking: false, podium: null });
  });
});
