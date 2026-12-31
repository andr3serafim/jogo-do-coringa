// As conquistas como o banco as manda (`my_achievements`), e as contas da tela: o placar, as três últimas e o estado de cada uma.
import { describe, expect, it } from 'vitest';
import { knownWon, latestOf, parseAchievements, scoreOf, stateOf, type Achievement, type Achievements } from '../../src/model/achievements.ts';
import { allPaid, bankAnswer, bankCatalog, won } from '../achievements-fixtures.ts';

const DAY = (day: number, time = '12:00:00.5'): string => `2026-12-${day}T${time}+00:00`;
const read = (...args: Parameters<typeof bankAnswer>): Achievements => parseAchievements(JSON.parse(JSON.stringify(bankAnswer(...args))))!;
const find = (all: Achievements, id: string): Achievement => all.list.find((each) => each.id === id)!;

describe('parseAchievements', () => {
  it('lê a resposta inteira: as 30 que se mostram, na ordem da web, e duas secretas por ganhar', () => {
    const all = read({ estreia: [DAY(26)] }, { 'fregues-da-feira': 4 });
    expect(all.list.map(({ id }) => id)).toEqual(bankCatalog().filter((entry) => !entry.secret).map(({ id }) => id));
    expect(all.hidden).toBe(2);
    expect(find(all, 'estreia')).toEqual({ id: 'estreia', have: 1, steps: [{ goal: 1, medal: 'bronze', coins: 10, items: {}, at: DAY(26) }] });
    expect(find(all, 'fregues-da-feira').have).toBe(4);
    expect(find(all, 'riso-solto').steps[2]).toEqual({ goal: 100, medal: 'ouro', coins: 100, items: { 'titulo-cem-risos': 1 }, at: null });
  });

  it('a secreta ganha vem inteira, no lugar dela', () => {
    const all = read({ 'dois-raios': [DAY(27)] });
    expect([all.list.length, all.hidden]).toEqual([31, 1]);
    expect(all.list.slice(-3).map(({ id }) => id)).toEqual(['dois-raios', 'da-casa', 'colecionador']);
  });

  it('a ordem é a da web, venha como vier', () => {
    expect(parseAchievements(bankAnswer().reverse())).toEqual(read());
  });

  it('a que a web não conhece sai do placar também', () => {
    const news = { id: 'nasceu', secret: false, have: 1, steps: [{ goal: 1, medal: 'ouro', coins: 90, items: {}, at: DAY(28) }] };
    const all = parseAchievements([news, ...bankAnswer()])!;
    expect(all).toEqual(read());
    expect(scoreOf(all).total).toBe(54);
  });

  const good = bankAnswer()[0] as { steps: object[] };
  const step = good.steps[0]!;
  it.each<[string, unknown]>([
    ['nula', null],
    ['sem id', { secret: false, have: 0, steps: [step] }],
    ['com o id em número', { ...good, id: 7 }],
    ['sem a conta', { ...good, have: undefined }],
    ['com a conta negativa', { ...good, have: -1 }],
    ['sem graus', { ...good, steps: [] }],
    ['com os graus em texto', { ...good, steps: 'três' }],
    ['com a meta zero', { ...good, steps: [{ ...step, goal: 0 }] }],
    ['com a cor desconhecida', { ...good, steps: [{ ...step, medal: 'diamante' }] }],
    ['sem os guizos', { ...good, steps: [{ ...step, coins: null }] }],
    ['com a hora estragada', { ...good, steps: [{ ...step, at: 'ontem' }] }],
    ['com um grau torto entre os bons', { ...good, steps: [step, null] }],
  ])('uma linha %s sai, e as outras ficam', (_, bad) => {
    const [, ...rest] = bankAnswer();
    const all = parseAchievements([bad, ...rest])!;
    expect([all.list.length, all.hidden, all.list[0]!.id]).toEqual([29, 2, 'primeiro-riso']);
  });

  it('repetida, vale a primeira', () => {
    const [first, ...rest] = bankAnswer({ estreia: [DAY(26)] });
    expect(parseAchievements([first, ...rest, bankAnswer()[0]])).toEqual(read({ estreia: [DAY(26)] }));
  });

  it.each([[null], [undefined], ['oi'], [{}], [7]])('%j não é lista: null', (value) => {
    expect(parseAchievements(value)).toBeNull();
  });
});

describe('scoreOf: o placar', () => {
  it('conta nova: 0 de 54, com as secretas no total', () => {
    expect(scoreOf(read())).toEqual({ won: 0, total: 54, colors: { bronze: 0, prata: 0, ouro: 0 } });
  });

  it('tudo ganho: 54 de 54, e as cores somam', () => {
    const { won, total, colors } = scoreOf(read(allPaid()));
    expect([won, total, colors.bronze + colors.prata + colors.ouro]).toEqual([54, 54, 54]);
  });

  it('cada grau é uma medalha, e a que tem `have` de sobra sem estar paga não conta', () => {
    const all = read({ 'riso-solto': [DAY(26), DAY(27)], estreia: [DAY(26)] }, { 'primeiro-riso': 1 });
    expect(scoreOf(all)).toEqual({ won: 3, total: 54, colors: { bronze: 2, prata: 1, ouro: 0 } });
  });
});

describe('latestOf: as três últimas', () => {
  it('da mais nova para a mais velha, no máximo três', () => {
    const all = read({ estreia: [DAY(24)], muralha: [DAY(27)], 'com-tudo': [DAY(25)], aquecimento: [DAY(26)] });
    expect(latestOf(all)).toEqual([
      { id: 'muralha', medal: 'bronze', at: DAY(27) },
      { id: 'aquecimento', medal: 'bronze', at: DAY(26) },
      { id: 'com-tudo', medal: 'bronze', at: DAY(25) },
    ]);
  });

  it('bronze e prata na mesma hora aparecem uma vez, com a prata', () => {
    expect(latestOf(read({ 'riso-solto': [DAY(26), DAY(26)] }))).toEqual([{ id: 'riso-solto', medal: 'prata', at: DAY(26) }]);
  });

  it('na mesma hora, a de maior prêmio primeiro; no empate, a ordem da tabela', () => {
    const all = read({ aquecimento: [DAY(26)], 'com-tudo': [DAY(26)], muralha: [DAY(26)], 'juizo-final': [DAY(26)] });
    expect(latestOf(all).map(({ id }) => id)).toEqual(['juizo-final', 'muralha', 'com-tudo']);
  });

  it('as de uma partida saem do banco com milésimos entre elas, na ordem da tabela: contam como a mesma hora', () => {
    const paid = { 'primeiro-riso': '18.990', 'quatro-na-mesa': '18.996', muralha: '19.002', 'juizo-final': '19.004' };
    const all = read({ ...Object.fromEntries(Object.entries(paid).map(([id, second]) => [id, [DAY(26, `12:00:${second}`)]])), 'com-tudo': [DAY(26, '12:09:00')] });
    expect(latestOf(all).map(({ id }) => id)).toEqual(['com-tudo', 'juizo-final', 'muralha']);
    expect(latestOf({ ...all, list: all.list.filter(({ id }) => id !== 'com-tudo' && id !== 'juizo-final') }).map(({ id }) => id)).toEqual([
      'muralha',
      'primeiro-riso',
      'quatro-na-mesa',
    ]);
  });

  it('compara a hora, e não o texto dela', () => {
    const all = read({ estreia: ['2026-12-26T23:30:00-03:00'], muralha: ['2026-12-27T01:00:00+00:00'] });
    expect(latestOf(all).map(({ id }) => id)).toEqual(['estreia', 'muralha']);
  });

  it('sem nenhuma, vazia', () => {
    expect(latestOf(read())).toEqual([]);
  });
});

describe('stateOf: como cada uma aparece', () => {
  const state = (id: string, ...args: Parameters<typeof bankAnswer>) => {
    const { state, medal, next, at } = stateOf(find(read(...args), id));
    return { state, medal, goal: next?.goal ?? null, at };
  };

  it('por ganhar: a cor do primeiro grau e a meta dele, também com a conta andando', () => {
    expect(state('riso-solto', {}, { 'riso-solto': 3 })).toEqual({ state: 'falta', medal: 'bronze', goal: 5, at: null });
    expect(state('juizo-final')).toEqual({ state: 'falta', medal: 'ouro', goal: 1, at: null });
  });

  it('andando: a medalha ganha, e a próxima meta', () => {
    expect(state('riso-solto', { 'riso-solto': [DAY(26)] })).toEqual({ state: 'andando', medal: 'bronze', goal: 25, at: DAY(26) });
  });

  it('a conta que caiu não tira a medalha: Roda grande com a prata e 9 pessoas segue com ela, rumo a 30', () => {
    const paid = { 'roda-grande': [DAY(26), DAY(27)] };
    expect(state('roda-grande', paid, { 'roda-grande': 9 })).toEqual({ state: 'andando', medal: 'prata', goal: 30, at: DAY(27) });
  });

  it('Embalo com a prata e a sequência em zero: a meta é 8', () => {
    expect(state('embalo', { embalo: [DAY(26), DAY(27)] }, { embalo: 0 })).toEqual({ state: 'andando', medal: 'prata', goal: 8, at: DAY(27) });
  });

  it('a conta que já passou da meta, sem a medalha paga, ainda falta', () => {
    expect(state('estreia', {}, { estreia: 1 })).toEqual({ state: 'falta', medal: 'bronze', goal: 1, at: null });
  });

  it('feita: a última medalha, e nada por ganhar', () => {
    expect(state('riso-solto', { 'riso-solto': [DAY(25), DAY(26), DAY(27)] })).toEqual({ state: 'feita', medal: 'ouro', goal: null, at: DAY(27) });
    expect(state('estreia', { estreia: [DAY(26)] })).toEqual({ state: 'feita', medal: 'bronze', goal: null, at: DAY(26) });
  });
});

describe('knownWon: as medalhas de uma partida', () => {
  it('a de maior prêmio primeiro; no empate, a ordem da tabela', () => {
    const list = [won('com-tudo', 20), won('estreia', 10), won('muralha', 20), won('juizo-final', 75, { medal: 'ouro' })];
    expect(knownWon(list).map(({ id }) => id)).toEqual(['juizo-final', 'muralha', 'com-tudo', 'estreia']);
    expect(list[0]!.id).toBe('com-tudo');
  });

  it('dois graus da mesma são duas', () => {
    const list = [won('riso-solto', 15), won('riso-solto', 40, { step: 2, medal: 'prata' })];
    expect(knownWon(list).map(({ medal }) => medal)).toEqual(['prata', 'bronze']);
  });

  it('a desconhecida fica calada', () => {
    expect(knownWon([won('nasceu', 90), won('estreia', 10)]).map(({ id }) => id)).toEqual(['estreia']);
  });
});
