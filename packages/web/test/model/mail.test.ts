// O correio como o banco o manda: o que não dá para mostrar sai, e o resto fica.
import { describe, expect, it } from 'vitest';
import { takenText } from '../../src/model/mail-copy.ts';
import { giftWaits, hasGift, parseMail } from '../../src/model/mail.ts';
import { GIFT, letter, mailOfThree, NOTE, OLD } from '../mail-fixtures.ts';
import { prize } from '../wallet-fixtures.ts';

describe('parseMail', () => {
  it('a resposta como veio, com o presente, sem ele e com ele já pego', () => {
    expect(parseMail(JSON.parse(JSON.stringify(mailOfThree())))).toEqual(mailOfThree());
  });

  it('com os guizos desligados, o saldo é null; depois de desfazer um presente já gasto, ele é negativo', () => {
    expect(parseMail(mailOfThree({ coins: null }))?.coins).toBeNull();
    expect(parseMail(mailOfThree({ coins: -40 }))?.coins).toBe(-40);
  });

  it.each<[string, unknown]>([
    ['sem id', { ...NOTE, id: undefined }],
    ['com id vazio', { ...NOTE, id: '' }],
    ['sem texto', { ...NOTE, body: null }],
    ['com data ilegível', { ...NOTE, sentAt: 'ontem' }],
    ['com guizos negativos', { ...NOTE, coins: -1 }],
    ['sem dizer se foi lida', { ...NOTE, read: undefined }],
    ['sem dizer se foi paga', { ...NOTE, taken: 'não' }],
    ['que nem carta é', 7],
  ])('uma carta %s sai, e as boas ficam', (_name, broken) => {
    expect(parseMail({ letters: [GIFT, broken, OLD], coins: 467 })?.letters).toEqual([GIFT, OLD]);
  });

  it.each([null, 'x', [], {}, { letters: null, coins: 1 }])('%j não é um correio', (value) => {
    expect(parseMail(value)).toBeNull();
  });
});

describe('o presente', () => {
  it.each([
    ['guizos', letter({ coins: 1 }), true],
    ['um ovo', letter({ items: { ovo: 1 } }), true],
    ['um item que a web não conhece', letter({ items: { chapeu: 1 } }), true],
    ['nada', letter(), false],
  ])('com %s', (_name, each, gift) => {
    expect([hasGift(each), giftWaits(each), giftWaits({ ...each, taken: true })]).toEqual([gift, gift, false]);
  });

  it('o que se diz depois de pegar', () => {
    expect(takenText(prize(100, { ovo: 1 }))).toBe('Você recebeu 100 guizos e um ovo.');
    expect(takenText(prize(1))).toBe('Você recebeu 1 guizo.');
    expect(takenText(prize(0, { chapeu: 1 }))).toBe('Você recebeu um presente.');
  });
});
