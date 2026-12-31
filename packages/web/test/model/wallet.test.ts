// A carteira como o banco a manda, e a fila da Carta do dia: o que veio estragado não derruba a tela, e nenhum número é da web.
import { describe, expect, it } from 'vitest';
import { dealOf, parseTurn, parseWallet, type DailyCard } from '../../src/model/wallet.ts';
import { won } from '../achievements-fixtures.ts';
import { dailyCard, FRAME, move, prize, SHOP, walletOf } from '../wallet-fixtures.ts';

const wallet = walletOf();
const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe('parseWallet', () => {
  it('lê a resposta inteira', () => {
    expect(parseWallet(json(wallet))).toEqual(wallet);
  });

  it.each([
    ['nada', null],
    ['texto', 'oi'],
    ['os guizos desligados', { ...wallet, coins: null }],
    ['saldo quebrado', { ...wallet, coins: 1.5 }],
    ['sem quanto vale', { ...wallet, worth: null }],
    ['sem o próximo nível', { ...wallet, nextLevel: {} }],
  ])('recusa %s', (_, value) => {
    expect(parseWallet(value)).toBeNull();
  });

  it('o saldo pode ficar negativo por um acerto do autor', () => {
    expect(parseWallet({ ...wallet, coins: -5 })?.coins).toBe(-5);
  });

  it('um movimento estragado sai, e os bons ficam', () => {
    const gift = move({ reason: 'GIFT', won: null, coins: -50 });
    const bad = [null, move({ reason: 'OUTRO' as never }), move({ coins: 1.5 }), move({ at: 'ontem' }), move({ items: 'nada' as never })];
    expect(parseWallet({ ...wallet, log: [...bad, gift, move()] })?.log).toEqual([gift, move()]);
    expect(parseWallet({ ...wallet, log: 'nada' })?.log).toEqual([]);
  });

  it('o movimento de uma conquista diz qual é, e o banco que não diz não o derruba', () => {
    const medal = move({ reason: 'ACHIEVEMENT', won: null, coins: 60, achievement: { id: 'quatro-na-mesa', step: 3 } });
    expect(parseWallet(json({ ...wallet, log: [medal, move()] }))?.log).toEqual([medal, move()]);
    const { achievement, ...old } = move();
    expect(achievement).toBeNull();
    expect(parseWallet({ ...wallet, log: [old] })?.log).toEqual([move()]);
    const odd = ['nada', { id: 7, step: 1 }, { id: 'estreia', step: 0 }].map((value) => ({ ...medal, achievement: value }));
    expect(parseWallet({ ...wallet, log: odd })?.log).toEqual(odd.map(() => ({ ...medal, achievement: null })));
  });

  it('o movimento guarda o item que saiu; o prêmio, nunca', () => {
    const undone = move({ reason: 'GIFT', won: null, coins: 0, items: { ovo: -1 } });
    const odd = { ...undone, items: { ovo: -1, broa: 0, luva: 1.5, maca: 'x' } };
    expect(parseWallet({ ...wallet, log: [undone, odd] })?.log).toEqual([undone, undone]);
    expect(parseWallet({ ...wallet, nextLevel: { level: 5, coins: 50, items: { ovo: -1 } } })?.nextLevel.items).toEqual({});
  });

  it('só conta item que se tem', () => {
    expect(parseWallet({ ...wallet, items: { ovo: 2, broa: 0, maca: -1, luva: 'x' } })?.items).toEqual({ ovo: 2 });
    expect(parseWallet({ ...wallet, items: null })?.items).toEqual({});
  });

  it('traz o que está à venda, na ordem do banco; sem isso, a loja está fechada', () => {
    expect(parseWallet(json({ ...wallet, shop: SHOP }))).toEqual({ ...wallet, shop: SHOP });
    expect(parseWallet({ ...wallet, shop: undefined })?.shop).toBeNull();
  });

  it.each<[string, unknown]>([
    ['que não é lista', { 'moldura-casa': 400 }],
    ['vazia', []],
    ['com uma linha que não se lê', [...SHOP, null]],
    ['com um item sem nome', [{ price: 400 }]],
    ['com um nome vazio', [{ id: '', price: 400 }]],
    ['com um item de graça', [{ id: 'moldura-casa', price: 0 }]],
    ['com o preço quebrado', [{ id: 'moldura-casa', price: 1.5 }]],
    ['com o preço em texto', [{ id: 'moldura-casa', price: '400' }]],
  ])('a loja %s fecha, e o resto da carteira fica', (_, value) => {
    expect(parseWallet({ ...wallet, shop: value })).toEqual(wallet);
  });

  it('a compra entra no extrato com os guizos que saíram e o item', () => {
    const bought = move({ reason: 'BUY', won: null, coins: -400, items: { 'moldura-casa': 1 } });
    expect(parseWallet(json({ ...wallet, log: [bought, move()] }))?.log).toEqual([bought, move()]);
  });

  const card = dailyCard(9, true);
  it.each<[string, unknown]>([
    ['desligada', null],
    ['sem fila', { ...card, row: [] }],
    ['com um prêmio estragado', { ...card, row: [prize(5), { coins: -3, items: {} }] }],
    ['fechada sem nenhuma virada', { ...card, open: false, turned: 0 }],
    ['com viradas quebradas', { ...card, turned: 1.5 }],
    ['sem a hora do próximo dia', { ...card, next: 'amanhã' }],
    ['sem o prêmio extra', { ...card, bonus: null }],
    ['com o prêmio extra a cada 0', { ...card, bonus: { ...card.bonus, every: 0 } }],
  ])('a Carta %s some, e o resto fica', (_, value) => {
    expect(parseWallet({ ...wallet, card: value })).toEqual({ ...wallet, card: null });
  });
});

describe('parseTurn', () => {
  it('a carta que saiu, e a carteira de depois', () => {
    const turn = { card: { number: 10, ...prize(3) }, wallet: walletOf({ coins: 470, card: dailyCard(10, false) }), achievements: [won('da-casa', 10)] };
    expect(parseTurn(json(turn))).toEqual(turn);
  });

  it('o banco que não manda as medalhas da carta: nenhuma', () => {
    const card = { number: 10, ...prize(3) };
    expect(parseTurn({ card, wallet })).toEqual({ card, wallet, achievements: [] });
  });

  it('não era a da vez: só a carteira', () => {
    expect(parseTurn({ card: null, wallet })).toEqual({ card: null, wallet, achievements: [] });
  });

  it.each([[null], [{ card: null }], [{ card: null, wallet: null }], [{ card: { number: 0, coins: 3, items: {} }, wallet }], [{ card: { number: 10 }, wallet }]])(
    'não lê %#',
    (value) => {
      expect(parseTurn(value)).toBeNull();
    },
  );
});

describe('dealOf: a fila que se vê', () => {
  const states = (card: DailyCard) => dealOf(card).slots.map(({ state }) => state);
  const filled = (card: DailyCard) => dealOf(card).groups.flat().filter((bead) => bead).length;

  it('com a de hoje por virar', () => {
    const card = dailyCard(9, true);
    expect(states(card)).toEqual(['virada', 'virada', 'hoje', 'fechada', 'fechada', 'fechada', 'fechada']);
    expect([filled(card), dealOf(card).count]).toEqual([9, 9]);
    expect(dealOf(card).groups.map((group) => group.length)).toEqual([7, 7, 7, 7]);
  });

  it('a de hoje já virada', () => {
    const card = dailyCard(10, false);
    expect(states(card)).toEqual(['virada', 'virada', 'agora', 'fechada', 'fechada', 'fechada', 'fechada']);
    expect(filled(card)).toBe(10);
  });

  it('a 28ª fica à vista até o dia seguinte, com as 28 contas', () => {
    const card = dailyCard(28, false);
    expect(states(card)).toEqual([...Array<string>(6).fill('virada'), 'agora']);
    expect(dealOf(card).slots.at(-1)?.prize).toEqual(prize(30, FRAME));
    expect([filled(card), dealOf(card).count]).toEqual([28, 28]);
  });

  it('no dia seguinte, a fila recomeça vazia, também para quem nunca virou', () => {
    for (const card of [dailyCard(28, true), dailyCard(0, true)]) {
      expect(states(card)).toEqual(['hoje', ...Array<string>(6).fill('fechada')]);
      expect(filled(card)).toBe(0);
    }
  });

  it('a última só se alarga para fechar a grade de quatro', () => {
    expect(dealOf(dailyCard(0, true)).wide).toBe(true);
    const five = dailyCard(6, true, { row: [1, 2, 3, 4, 5].map((coins) => prize(coins)), bonus: { every: 12, in: 6, prize: prize(60) } });
    expect(dealOf(five).wide).toBe(false);
    expect(states(five)).toEqual(['virada', 'hoje', 'fechada', 'fechada', 'fechada']);
    expect(dealOf(five).groups.map((group) => group.length)).toEqual([5, 5, 2]);
  });
});
