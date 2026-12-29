// O painel como o banco o manda: o que não dá para mostrar sai, e o resto fica.
import { describe, expect, it } from 'vitest';
import { parseHistory, parsePlayer, parsePlayers } from '../../src/model/admin.ts';
import { giftItems } from '../../src/model/items.ts';
import { BLOCKED, BOSS, fourPeriods, NAMELESS, pageOf, player, ZE } from '../admin-fixtures.ts';
import { letter } from '../mail-fixtures.ts';

const sent = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe('uma página de contas', () => {
  it('a resposta como veio: a própria, com carta, bloqueada, e sem apelido nem partida', () => {
    expect(parsePlayers(sent(pageOf()))).toEqual(pageOf());
  });

  it('com os guizos desligados, o saldo é null; depois de desfazer um presente já gasto, ele pode ser negativo', () => {
    expect(parsePlayer(player({ coins: null }))?.coins).toBeNull();
    expect(parsePlayer(player({ coins: -40 }))?.coins).toBe(-40);
  });

  it.each<[string, unknown]>([
    ['sem id', { ...ZE, id: '' }],
    ['sem dizer se é a própria', { ...ZE, me: undefined }],
    ['com data ilegível', { ...ZE, createdAt: 'ontem' }],
    ['com nível 0', { ...ZE, level: 0 }],
    ['com partidas pela metade', { ...ZE, games: 1.5 }],
    ['com a última partida ilegível', { ...ZE, lastPlayed: 'ontem' }],
    ['com bloqueio sem motivo', { ...ZE, blocked: { at: '2026-12-27T15:00:00+00:00' } }],
    ['sem a lista de cartas', { ...ZE, letters: null }],
    ['que nem conta é', 7],
  ])('uma conta %s sai, e as boas ficam', (_name, broken) => {
    expect(parsePlayers({ ...pageOf(), players: [BOSS, broken, NAMELESS] })?.players).toEqual([BOSS, NAMELESS]);
  });

  it('a carta estragada sai só ela', () => {
    const good = letter();
    expect(parsePlayer({ ...ZE, letters: [{ ...good, sentAt: 'ontem' }, good] })?.letters).toEqual([good]);
  });

  it('o que vier a mais, como o nome do Google ou o e-mail, não passa', () => {
    expect(parsePlayer({ ...BLOCKED, full_name: 'Nome Verdadeiro', email: 'gente@exemplo.test' })).toEqual(BLOCKED);
  });

  it.each<[string, unknown]>([
    ['sem as contas', { ...pageOf(), players: undefined }],
    ['com a página 0', pageOf(undefined, { page: 0 })],
    ['sem o total', { ...pageOf(), total: null }],
    ['sem o número de páginas', { ...pageOf(), pages: null }],
    ['nula', null],
  ])('uma resposta %s não se mostra', (_name, value) => {
    expect(parsePlayers(value)).toBeNull();
  });

  it('sem a lista de itens, a carta não leva nenhum', () => {
    expect(parsePlayers({ ...pageOf(), letterItems: null })?.letterItems).toEqual([]);
  });
});

describe('o histórico', () => {
  it('os quatro períodos como vieram, e o primeiro dia contado', () => {
    expect(parseHistory(sent(fourPeriods()))).toEqual(fourPeriods());
    expect(parseHistory(fourPeriods({ visitsSince: null }))?.visitsSince).toBeNull();
  });

  it('um dia que não é um dia vira nenhum', () => {
    expect(parseHistory({ ...fourPeriods(), visitsSince: 'ontem' })?.visitsSince).toBeNull();
  });

  it.each(['visits', 'signedVisits', 'newAccounts', 'active', 'earlier', 'back', 'games', 'left'])('sem %s num período, não se mostra', (key) => {
    const { month, ...rest } = fourPeriods();
    expect(parseHistory({ ...rest, month: { ...month, [key]: undefined } })).toBeNull();
  });

  it('sem um período, ou nulo, não se mostra', () => {
    expect([parseHistory({ ...fourPeriods(), all: undefined }), parseHistory(null)]).toEqual([null, null]);
  });
});

describe('os itens que uma carta pode levar', () => {
  it('só os que o banco deixa, a web conhece, e que não são só da Carta do dia', () => {
    const names = (allowed: string[]) => giftItems(allowed).map(({ id }) => id);
    expect(names(['ovo'])).toEqual(['ovo']);
    expect(names(['novidade', 'moldura-almanaque', 'ovo'])).toEqual(['ovo']);
    expect(names([])).toEqual([]);
  });
});
