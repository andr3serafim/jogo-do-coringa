// Os textos do nível e do XP, os do protótipo aprovado (`docs/superpowers/specs/2026-12-26-progressao-telas-direcoes/`).
import { describe, expect, it } from 'vitest';
import { accountLevelLabel, concedeExtra, gameNote, gameTitle, leaveText, leaveTitle, numberText, whenText, xpText } from '../../src/model/progress-copy.ts';
import { xpGame } from '../progress-fixtures.ts';

const table = { win: 100, special: 150, final: 300, loss: 20 };
/** 26/12/2026, 22h, na hora deste aparelho. */
const now = new Date(2026, 11, 26, 22, 0).getTime();
const at = (day: number, hour: number, minute: number) => new Date(2026, 11, day, hour, minute).toISOString();

describe('os textos do nível e do XP', () => {
  it('o XP com sinal, e o número com o ponto dos milhares', () => {
    expect([100, -50, 0].map(xpText)).toEqual(['+100 XP', '−50 XP', '0 XP']);
    expect(numberText(12_200)).toBe('12.200');
    expect(accountLevelLabel(9)).toBe('Sua conta: nível 9, Escudeiro');
  });

  it('quando foi', () => {
    expect(whenText(at(26, 21, 40), now)).toBe('Hoje, 21h40');
    expect(whenText(at(25, 9, 5), now)).toBe('Ontem, 9h05');
    expect(whenText(at(24, 23, 15), now)).toBe('24/12, 23h15');
  });

  it.each([
    [{ reason: 'WIN', fullXp: 100 }, 'Vitória'],
    [{ reason: 'WIN', fullXp: 150 }, 'Vitória com golpe especial'],
    [{ reason: 'WIN', fullXp: 300 }, 'Vitória com o Juízo Final'],
    [{ reason: 'WIN', fullXp: 70 }, 'Vitória'],
    [{ reason: 'LOSS', fullXp: 20 }, 'Derrota'],
    [{ reason: 'LEFT', fullXp: -50 }, 'Você saiu'],
    [{ reason: 'LEFT_FREE', fullXp: 0 }, 'Você saiu'],
    [{ reason: 'OPPONENT_LEFT', fullXp: 0 }, 'O adversário saiu'],
    [{ reason: 'NO_RESULT', fullXp: 0 }, 'Sem resultado'],
    [{ reason: 'TRAINING', fullXp: 20, pool: 'TRAINING' }, 'Treino'],
  ] as const)('a linha %o é "%s"', (extra, title) => {
    expect(gameTitle(xpGame(extra), table)).toBe(title);
  });

  it('sem a tabela, ou com ela mudada para valores iguais, a vitória é só "Vitória"', () => {
    expect(gameTitle(xpGame({ fullXp: 150 }), null)).toBe('Vitória');
    expect(gameTitle(xpGame({ fullXp: 100 }), { ...table, special: 100 })).toBe('Vitória');
  });

  it.each([
    [{ xp: 100, fullXp: 100 }, null],
    [{ xp: 40, fullXp: 100, pool: 'GUEST' }, 'Limite do dia contra convidados'],
    [{ xp: 0, fullXp: 100 }, 'Limite do dia com esta pessoa'],
    [{ reason: 'TRAINING', pool: 'TRAINING', xp: 0, fullXp: 40 }, 'Limite do dia no treino'],
    [{ reason: 'OPPONENT_LEFT', xp: 0, fullXp: 0 }, 'Partida incompleta não vale XP'],
    [{ reason: 'NO_RESULT', xp: 0, fullXp: 0 }, 'Partida incompleta não vale XP'],
    [{ reason: 'LEFT_FREE', xp: 0, fullXp: 0 }, 'Partida incompleta não vale XP'],
    // Sem XP para perder, a saída custa menos do que custaria.
    [{ reason: 'LEFT', xp: -20, fullXp: -50 }, null],
  ] as const)('a nota de %o', (extra, note) => {
    expect(gameNote(xpGame(extra))).toBe(note);
  });

  it('quanto custa desistir: o que vem depois do preço', () => {
    expect(concedeExtra(50)).toBe('');
    expect(concedeExtra(100)).toBe(' É a segunda saída de hoje: a primeira custa 50.');
    expect(concedeExtra(150)).toBe(' Da terceira saída do dia em diante, custa 150.');
    expect(concedeExtra(70)).toBe('');
  });
});

describe('o aviso a quem saiu', () => {
  const left = (day: number, hour: number, xp: number, extra = {}) => xpGame({ reason: 'LEFT', xp, fullXp: xp, endedAt: at(day, hour, 2), ...extra });

  it('uma saída: quando foi e quanto sair custa', () => {
    expect(leaveTitle(1)).toBe('Você saiu de uma partida');
    expect(leaveText([left(25, 20, -50)], now)).toBe(
      'Foi ontem, às 20h02. Sair antes do fim custa XP: 50 na primeira vez do dia, 100 na segunda e 150 da terceira em diante.',
    );
    expect(leaveText([left(20, 20, -50)], now)).toMatch(/^Foi em 20\/12, às 20h02\. /);
  });

  it('duas no mesmo dia, com a queda de nível', () => {
    expect(leaveTitle(2)).toBe('Você saiu de 2 partidas');
    expect(leaveText([left(25, 20, -50), left(25, 21, -100, { levelBefore: 9, levelAfter: 8 })], now)).toBe(
      'Foi ontem: a primeira custou 50 e a segunda, 100. Com isso, você voltou ao nível 8. Sair antes do fim custa XP.',
    );
  });

  it('em dias diferentes, ou mais de duas', () => {
    expect(leaveText([left(24, 20, -50), left(25, 20, -50)], now)).toBe('A primeira custou 50 e a segunda, 50. Sair antes do fim custa XP.');
    expect(leaveText([left(26, 1, -50), left(26, 2, -100), left(26, 3, -150)], now)).toBe('Custaram, na ordem, 50, 100 e 150 de XP. Sair antes do fim custa XP.');
  });
});
