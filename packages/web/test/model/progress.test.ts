// A resposta de `my_progress`, como o banco a manda: o que vale passa inteiro, e o que veio estragado não derruba a tela.
import { describe, expect, it } from 'vitest';
import { parseProgress, parseTrainingXp } from '../../src/model/progress.ts';
import { progressOfLevel9, xpGame } from '../progress-fixtures.ts';
import { prize } from '../wallet-fixtures.ts';

const answer = progressOfLevel9();

describe('parseProgress', () => {
  it('lê a resposta inteira', () => {
    expect(parseProgress(JSON.parse(JSON.stringify(answer)))).toEqual(answer);
  });

  it('o que o banco manda a mais não passa, e o que pode faltar vira null', () => {
    const { nextLoss, nickname, nicknameFreeAt, ...rest } = answer;
    expect([nextLoss, nickname, nicknameFreeAt]).toEqual([50, 'Bia', null]);
    expect(parseProgress({ ...rest, topLevel: 12, novo: true })).toEqual({ ...answer, nextLoss: null, nickname: null });
  });

  it.each([
    ['nada', null],
    ['texto', 'oi'],
    ['uma lista', []],
    ['sem ligado', { ...answer, on: undefined }],
    ['nível 0', { ...answer, level: 0 }],
    ['nível quebrado', { ...answer, level: 9.5 }],
    ['XP negativo', { ...answer, xp: -1 }],
    ['nível que não custa nada', { ...answer, need: 0 }],
    ['mais XP do que o nível pede', { ...answer, have: 401 }],
    ['XP em texto', { ...answer, have: '320' }],
  ])('recusa %s', (_, value) => {
    expect(parseProgress(value)).toBeNull();
  });

  it('uma linha estragada sai, e as boas ficam', () => {
    const good = xpGame({ gameNo: 2 });
    const bad = [null, xpGame({ reason: 'OUTRO' as never }), xpGame({ pool: 'X' as never }), xpGame({ xp: 1.5 }), xpGame({ endedAt: 'ontem' }), xpGame({ gameNo: 0 })];
    expect(parseProgress({ ...answer, games: [...bad, good], losses: 'nada' })).toEqual({ ...answer, games: [good], losses: [] });
  });

  it('a hora volta com os microssegundos do banco: é com ela que o aviso de saída se cala', () => {
    const loss = xpGame({ reason: 'LEFT', xp: -50, appliedAt: '2026-12-26T01:02:03.123456+00:00' });
    expect(parseProgress({ ...answer, losses: [loss] })?.losses[0]?.appliedAt).toBe('2026-12-26T01:02:03.123456+00:00');
  });

  it('um banco que ainda não manda os guizos é como se estivessem desligados', () => {
    const { coins, card, games, ...rest } = answer;
    const { coins: paid, prize: won, ...old } = games[0]!;
    expect([coins, card, paid, won]).toEqual([null, null, 0, null]);
    expect(parseProgress({ ...rest, games: [old] })).toEqual(answer);
  });

  it('os guizos, a Carta e o que cada partida deu', () => {
    const rich = progressOfLevel9({ coins: 467, card: { open: true, turned: 9 }, games: [xpGame({ coins: 13, prize: prize(50, { ovo: 1 }) })] });
    expect(parseProgress(JSON.parse(JSON.stringify(rich)))).toEqual(rich);
  });

  it.each([[{ open: 'sim', turned: 9 }], [{ open: true, turned: -1 }], [{ open: true }], ['nada']])('a Carta %j some, e o resto fica', (card) => {
    expect(parseProgress({ ...answer, coins: 467, card })).toEqual({ ...answer, coins: 467, card: null });
  });

  it('guizos ou prêmio estragados não derrubam a partida', () => {
    const bad = { ...xpGame(), coins: 1.5, prize: { coins: 'x', items: {} } };
    expect(parseProgress({ ...answer, games: [bad] })?.games).toEqual([xpGame()]);
  });

  it('a linha do treino vem sem sala', () => {
    const training = xpGame({ code: null, reason: 'TRAINING', pool: 'TRAINING' });
    expect(parseProgress({ ...answer, games: [training] })?.games).toEqual([training]);
  });
});

describe('o XP que o banco deu ao treino', () => {
  it('é o número da resposta, também o zero do limite gasto', () => {
    expect([parseTrainingXp({ xp: 40 }), parseTrainingXp({ xp: 0 })]).toEqual([40, 0]);
  });

  it.each([[null], ['40'], [{}], [{ xp: '40' }], [{ xp: -1 }], [{ xp: 1.5 }]])('não lê %j', (value) => {
    expect(parseTrainingXp(value)).toBeNull();
  });
});
