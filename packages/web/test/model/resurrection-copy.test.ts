import { describe, expect, it } from 'vitest';
import { resurrectProtectedText, resurrectReplaceDetail, resurrectTotalText, resurrectionWaitingText, specialReturnText } from '../../src/model/resurrection-copy.ts';
import { phaseShortText, turnText } from '../../src/ui/table/labels.ts';
import { scenarioAt } from '../fixtures.ts';

const names = { self: 'Você', opponent: 'Bot' };

describe('os textos da janela da Ressurreição (ponto 16)', () => {
  it('a faixa central diz de quem é a janela; a placa diz "Quadra"', () => {
    const mine = scenarioAt({ phase: { kind: 'RESURRECTION', player: 'p1', next: null } }).view;
    const theirs = scenarioAt({ phase: { kind: 'RESURRECTION', player: 'p2', next: null } }).view;
    expect(turnText({ ...mine, roundKind: 'EQUIP' }, names)).toBe('Equipar · sua Ressurreição');
    expect(turnText({ ...theirs, roundKind: 'EQUIP' }, names)).toBe('Equipar · Bot decide a Ressurreição');
    expect(phaseShortText(mine)).toBe('Quadra');
  });

  it('a janela da Compra extra (regras 24): de quem ela é, na faixa e na placa', () => {
    const window = (player: 'p1' | 'p2') => ({ ...scenarioAt({ phase: { kind: 'EXTRA_DRAW', player } }).view, roundKind: 'EQUIP' as const });
    expect(turnText(window('p1'), names)).toBe('Equipar · sua Compra extra');
    expect(turnText(window('p2'), names)).toBe('Equipar · Compra extra de Bot');
    expect(phaseShortText(window('p1'))).toBe('Compra');
  });

  it('a troca, o total e a fileira protegida', () => {
    const card = { id: 'x', kind: 'NUM', value: 7, suit: 'copas' } as const;
    expect(resurrectionWaitingText('Bot')).toBe('Bot formou quadra e decide se ressuscita agora');
    expect(resurrectReplaceDetail(card)).toBe('no lugar de 7♥, que vai ao cemitério');
    expect(resurrectTotalText(37, 38)).toBe('total 37 → 38');
    expect(resurrectProtectedText('ATK', card)).toBe('Ataque: a última, 7♥, é da quadra e não sai');
  });
});

describe('a especial que volta à pilha (spec 2026-12-06-ressurreicao-s-mais §3)', () => {
  const ace = { id: 'a-da-pilha', kind: 'A', suit: 'copas' } as const;
  it('na quadra, avisa que a coleta inicia a trava', () => {
    const view = scenarioAt({ config: { resurrectSameTurn: true }, phase: { kind: 'RESURRECTION', player: 'p1', next: null } }).view;
    expect(specialReturnText(view, ace, { cardId: ace.id })).toBe('O Ás está sem alvo para Armadilha ou Roubo. A especial volta ao cemitério, consome a oportunidade e inicia a trava.');
  });
  it('o K com a Guarda cheia (4 K) volta: nunca 5 K (regras 19)', () => {
    const king = { id: 'k-da-pilha', kind: 'K', suit: 'copas' } as const;
    const view = scenarioAt({
      config: { resurrectSameTurn: true, openingSpecials: true },
      self: { guard: ['K', 'K', 'K', 'K'] },
      phase: { kind: 'RESURRECTION', player: 'p1', next: null },
    }).view;
    expect(specialReturnText(view, king, { cardId: king.id })).toBe('A Guarda já está no limite de K. A especial volta ao cemitério, consome a oportunidade e inicia a trava.');
  });
  it('na fusão, não fala em trava', () => {
    const view = scenarioAt({ config: { resurrectSameTurn: true }, phase: { kind: 'RESURRECTION', source: 'FUSION', player: 'p1', next: null } }).view;
    expect(specialReturnText(view, ace, { cardId: ace.id })).toBe('O Ás está sem alvo para Armadilha ou Roubo. A especial volta ao cemitério e consome a oportunidade.');
  });
});
