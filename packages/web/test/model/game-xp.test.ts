// O que o fim da partida diz sobre o XP: de quem é o assento e a nota de cada linha (progressão, §3.1 a §3.3 e §3.6).
import type { Outcome } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { cappedNote, levelStart, ownershipOf, xpNote } from '../../src/model/game-xp.ts';
import { xpGame } from '../progress-fixtures.ts';

const outcome = (extra: Partial<Outcome> = {}): Outcome => ({ gameNo: 1, result: { kind: 'WIN', winner: 'p1', reason: 'HP' }, cause: 'NORMAL', finalBlow: 'ATTACK', ...extra });

describe('ownershipOf', () => {
  it.each([
    ['a mesma conta, e o servidor disse o nível', 'u1', 'u1', 9, 'mine'],
    ['a mesma conta, sem o nível', 'u1', 'u1', undefined, 'unproven'],
    ['um assento de antes de guardar de quem era', 'u1', undefined, undefined, 'unproven'],
    ['um assento de antes, com o nível', 'u1', undefined, 9, 'unproven'],
    ['sentou como convidado e entrou na conta depois', 'u1', null, undefined, 'other'],
    ['sentou com outra conta', 'u1', 'u2', 9, 'other'],
  ] as const)('%s', (_, account, owner, level, expected) => {
    expect(ownershipOf(account, owner, level)).toBe(expected);
  });
});

describe('xpNote', () => {
  it.each([
    ['vitória comum', {}, {}, null],
    ['derrota', { reason: 'LOSS', xp: 20, fullXp: 20 }, {}, null],
    ['Ataque Absoluto', { xp: 150, fullXp: 150 }, { finalBlow: 'ABSOLUTE_ATTACK' }, 'Vitória com golpe especial'],
    ['Reflect', { xp: 150, fullXp: 150 }, { finalBlow: 'REFLECT' }, 'Vitória com golpe especial'],
    ['Juízo Final', { xp: 300, fullXp: 300 }, { finalBlow: 'EXODIA' }, 'Vitória com o Juízo Final'],
    ['derrota para um golpe especial', { reason: 'LOSS', xp: 20, fullXp: 20 }, { finalBlow: 'REFLECT' }, null],
    ['limite dos convidados', { pool: 'GUEST', xp: 40 }, {}, 'Você chegou ao limite de hoje contra convidados'],
    ['limite dos convidados, já no fim', { pool: 'GUEST', xp: 0 }, {}, 'Você chegou ao limite de hoje contra convidados'],
    ['treino', { reason: 'TRAINING', pool: 'TRAINING', xp: 40, fullXp: 40 }, {}, null],
    ['treino que alcança o limite', { reason: 'TRAINING', pool: 'TRAINING', xp: 30, fullXp: 40 }, {}, 'Você chegou ao limite de hoje no treino'],
    ['limite da mesma pessoa', { xp: 0 }, { finalBlow: 'EXODIA' }, 'Limite de hoje com Caio: esta não vale XP'],
    ['o adversário saiu', { reason: 'OPPONENT_LEFT', xp: 0, fullXp: 0 }, { cause: 'CONCEDE' }, 'Partida incompleta não vale XP'],
    ['sem resultado', { reason: 'NO_RESULT', xp: 0, fullXp: 0 }, { result: null }, 'Partida incompleta não vale XP'],
    ['saiu enquanto sair não custava', { reason: 'LEFT_FREE', xp: 0, fullXp: 0 }, { cause: 'CONCEDE' }, 'Partida incompleta não vale XP'],
    ['saiu', { reason: 'LEFT', xp: -50, fullXp: -50 }, { cause: 'CONCEDE' }, 'Sair antes do fim custa XP'],
  ] as const)('%s', (_, line, end, note) => {
    expect(xpNote(xpGame(line), outcome(end), 'Caio', { coins: false, achievements: false })).toBe(note);
  });

  it.each([
    ['limite da mesma pessoa', { xp: 0 }, {}, 'Limite de hoje com Caio: esta não vale XP nem guizos'],
    ['o adversário saiu', { reason: 'OPPONENT_LEFT', xp: 0, fullXp: 0 }, { cause: 'CONCEDE' }, 'Partida incompleta não vale XP nem guizos'],
    ['limite dos convidados: os guizos vêm inteiros', { pool: 'GUEST', xp: 0, coins: 13 }, {}, 'Você chegou ao limite de hoje contra convidados'],
    ['treino que alcança o limite', { reason: 'TRAINING', pool: 'TRAINING', xp: 30, fullXp: 40 }, {}, 'Você chegou ao limite de hoje no treino'],
    ['saiu', { reason: 'LEFT', xp: -50, fullXp: -50 }, { cause: 'CONCEDE' }, 'Sair antes do fim custa XP'],
    ['vitória comum', { coins: 13 }, {}, null],
  ] as const)('com os guizos ligados, %s', (_, line, end, note) => {
    expect(xpNote(xpGame(line), outcome(end), 'Caio', { coins: true, achievements: false })).toBe(note);
  });

  it.each([
    ['limite da mesma pessoa', { xp: 0 }, {}, 'Limite de hoje com Caio: esta não vale XP, guizos nem conquista'],
    ['limite dos convidados, sem XP', { pool: 'GUEST', xp: 0 }, {}, 'Você chegou ao limite de hoje contra convidados: esta não vale XP, guizos nem conquista'],
    ['limite dos convidados, com algum XP: a partida conta', { pool: 'GUEST', xp: 40, coins: 13 }, {}, 'Você chegou ao limite de hoje contra convidados'],
    ['o adversário saiu', { reason: 'OPPONENT_LEFT', xp: 0, fullXp: 0 }, { cause: 'CONCEDE' }, 'Partida incompleta não vale XP, guizos nem conquista'],
    ['sem resultado', { reason: 'NO_RESULT', xp: 0, fullXp: 0 }, { result: null }, 'Partida incompleta não vale XP, guizos nem conquista'],
    ['treino que alcança o limite e ainda paga: conta', { reason: 'TRAINING', pool: 'TRAINING', xp: 30, fullXp: 40 }, {}, 'Você chegou ao limite de hoje no treino'],
    ['saiu', { reason: 'LEFT', xp: -50, fullXp: -50 }, { cause: 'CONCEDE' }, 'Sair antes do fim custa XP'],
    ['Juízo Final', { xp: 300, fullXp: 300, coins: 13 }, { finalBlow: 'EXODIA' }, 'Vitória com o Juízo Final'],
    ['vitória comum', { coins: 13 }, {}, null],
  ] as const)('com as conquistas ligadas, %s', (_, line, end, note) => {
    expect(xpNote(xpGame(line), outcome(end), 'Caio', { coins: true, achievements: true })).toBe(note);
  });

  it('nunca nega os guizos que a partida deu', () => {
    expect(xpNote(xpGame({ pool: 'GUEST', xp: 0, coins: 13 }), outcome(), 'Caio', { coins: true, achievements: true })).toBe(
      'Você chegou ao limite de hoje contra convidados: esta não vale XP nem conquista',
    );
  });
});

describe('cappedNote: o treino com o limite do dia já gasto', () => {
  it('só fala em conquista com elas ligadas', () => {
    expect(cappedNote(true)).toBe('Você chegou ao limite de hoje no treino: esta vitória não vale XP nem conquista');
    expect(cappedNote(false)).toBe('Você chegou ao limite de hoje no treino');
  });
});

describe('levelStart: de onde a barra saiu', () => {
  it('no mesmo nível, do que havia antes; mudando de nível, da ponta', () => {
    expect(levelStart(xpGame({ xp: 100 }), 320, 400)).toBe(220);
    expect(levelStart(xpGame({ xp: -50 }), 180, 400)).toBe(230);
    expect(levelStart(xpGame({ xp: 100, levelBefore: 8, levelAfter: 9 }), 30, 400)).toBe(0);
    expect(levelStart(xpGame({ xp: -50, levelBefore: 9, levelAfter: 8 }), 380, 400)).toBe(400);
    expect(levelStart(xpGame({ xp: 0 }), 320, 400)).toBeUndefined();
  });
});
