// Os textos da Carta do dia e da mochila: os do protótipo aprovado em 27/12/2026, com os números do banco.
import { describe, expect, it } from 'vitest';
import { bonusTitle, moveTitle, slotText, turnedText, worthNote } from '../../src/model/wallet-copy.ts';
import { FRAME, move, prize } from '../wallet-fixtures.ts';

describe('os textos da carteira', () => {
  it('cada carta da fila diz o número, o prêmio e o estado', () => {
    expect(slotText(0, prize(5), 'virada')).toBe('Carta 1: 5 guizos, virada');
    expect(slotText(2, prize(5), 'agora')).toBe('Carta 3: 5 guizos, virada hoje');
    expect(slotText(6, prize(30, FRAME), 'hoje')).toBe('Carta 7: 30 guizos e a Moldura do Almanaque, pronta para virar');
    expect(slotText(1, prize(0, { broa: 1 }), 'fechada')).toBe('Carta 2: um prêmio, fechada');
  });

  it.each([
    [prize(3), false, '+3 guizos. Volte amanhã para virar a próxima.'],
    [prize(30), true, '+30 guizos. Amanhã a fila recomeça.'],
    [prize(30, FRAME), true, '+30 guizos e a Moldura do Almanaque, que já está na sua mochila. Amanhã a fila recomeça.'],
    [prize(0, FRAME), false, 'A Moldura do Almanaque já está na sua mochila. Volte amanhã para virar a próxima.'],
    [prize(0, { broa: 1 }), false, 'Volte amanhã para virar a próxima.'],
  ])('depois de virar %j (última: %s)', (won, last, text) => {
    expect(turnedText(won, last)).toBe(text);
  });

  it('o prêmio extra: o item pelo nome, ou quantos guizos a mais', () => {
    expect([prize(0, FRAME), prize(60), prize(0, { broa: 1 })].map(bonusTitle)).toEqual(['Moldura do Almanaque', 'Mais 60 guizos', '']);
  });

  it.each([
    [move(), 'Vitória'],
    [move({ won: false }), 'Derrota'],
    [move({ won: null }), 'Partida'],
    [move({ reason: 'CARD', card: 9, won: null }), 'Carta do dia'],
    [move({ reason: 'LEVEL', level: 9, won: null }), 'Nível 9'],
    [move({ reason: 'ACHIEVEMENT', won: null, coins: 60 }), 'Conquista'],
    [move({ reason: 'ACHIEVEMENT', won: null, coins: 60, achievement: { id: 'quatro-na-mesa', step: 3 } }), 'Conquista: Quatro na mesa'],
    [move({ reason: 'ACHIEVEMENT', won: null, coins: 5, achievement: { id: 'inventada', step: 1 } }), 'Conquista'],
    [move({ reason: 'GIFT', won: null, coins: 100 }), 'Presente'],
    [move({ reason: 'GIFT', won: null, coins: -50 }), 'Acerto'],
    [move({ reason: 'GIFT', won: null, coins: 0, items: { ovo: 1 } }), 'Presente: Ovo surpresa'],
    [move({ reason: 'GIFT', won: null, coins: 30, items: { ovo: 1 } }), 'Presente: Ovo surpresa'],
    [move({ reason: 'GIFT', won: null, coins: 0, items: { ovo: -1 } }), 'Acerto: Ovo surpresa'],
    [move({ reason: 'GIFT', won: null, coins: 30, items: { broa: 1 } }), 'Presente'],
    [move({ reason: 'BUY', won: null, coins: -400, items: { 'moldura-casa': 1 } }), 'Compra: Moldura da Casa'],
    [move({ reason: 'BUY', won: null, coins: -150, items: { 'titulo-carta-na-manga': 1 } }), 'Compra: Título “Carta na Manga”'],
    [move({ reason: 'BUY', won: null, coins: -90, items: { broa: 1 } }), 'Compra'],
  ])('o movimento %#', (line, title) => {
    expect(moveTitle(line)).toBe(title);
  });

  it('quanto a vida que sobra vale vem do banco, e com zero a frase some', () => {
    expect(worthNote({ win: 10, hp: 100, loss: 2 })).toBe(
      'Na vitória, mais 1 guizo a cada 100 de vida que sobrar. O treino não dá guizos, mas o nível que ele dá, sim.',
    );
    expect(worthNote({ win: 10, hp: 0, loss: 2 })).toBe('O treino não dá guizos, mas o nível que ele dá, sim.');
  });
});
