import { describe, expect, it } from 'vitest';
import type { FinalBlow, Outcome, XpTable } from '../src/index.ts';
import { worthOf } from '../src/index.ts';

const table: XpTable = { win: 100, special: 150, final: 300, loss: 20 };

const won = (finalBlow?: FinalBlow): Outcome => ({
  gameNo: 1,
  result: { kind: 'WIN', winner: 'p1', reason: finalBlow === 'EXODIA' ? 'EXODIA' : 'HP' },
  cause: 'NORMAL',
  ...(finalBlow === undefined ? {} : { finalBlow }),
});

describe('quanto a partida vale, para dizer ao convidado', () => {
  it.each<[FinalBlow, number]>([
    ['ATTACK', 100],
    ['ABSOLUTE_ATTACK', 150],
    ['REFLECT', 150],
    ['EXODIA', 300],
  ])('a vitória por %s vale %i, e a derrota, sempre 20', (blow, worth) => {
    expect(worthOf(table, won(blow), 'p1')).toBe(worth);
    expect(worthOf(table, won(blow), 'p2')).toBe(20);
  });

  it('vitória de um servidor antigo, que não diz o golpe: o valor comum', () => {
    expect(worthOf(table, won(), 'p1')).toBe(100);
  });

  it.each<Outcome['cause']>(['CONCEDE', 'RECONNECT_TIMEOUT', 'AFK'])('com %s não diz valor: a conta depende de quanto já se tinha jogado', (cause) => {
    const outcome: Outcome = { gameNo: 1, result: { kind: 'WIN', winner: 'p1', reason: 'FORFEIT' }, cause };
    expect(worthOf(table, outcome, 'p1')).toBeNull();
    expect(worthOf(table, outcome, 'p2')).toBeNull();
  });

  it('partida abandonada não vale nada', () => {
    expect(worthOf(table, { gameNo: 1, result: null, cause: 'ABANDONED' }, 'p1')).toBeNull();
  });
});
