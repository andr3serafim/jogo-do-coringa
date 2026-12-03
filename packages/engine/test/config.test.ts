import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, makeConfig, validateConfig } from '../src/config.ts';
import type { RulesConfig } from '../src/types.ts';

describe('config', () => {
  it('makeConfig sem argumentos devolve o padrão da spec', () => {
    expect(makeConfig()).toEqual(DEFAULT_CONFIG);
    expect(DEFAULT_CONFIG).toEqual({
      hp: 500,
      rowLimit: 8,
      buffLimit: 4,
      cardsPerEquip: 4,
      exodiaGuard: 4,
      resurrectMinRounds: 3,
      deck: { numericCopies: 8, faceCopies: 6, aceCopies: 8 },
      initiativeChoice: true,
      wildJokers: true,
      defenseHealGuard: 2,
      specialLimit: { max: 4, penalty: 'BURN' },
      resurrectOnQuad: true,
      stealBuffed: true,
      // A regra 8 vale em toda partida nova (servidor, treino, tutorial e simulador partem daqui).
      keepAttackOnEmptyDefense: true,
      // A regra 10: quem tem a iniciativa põe 1 J e 1 Q por turno nos Bônus (o corte da regra 9 saiu do padrão).
      initiativeBuffCap: true,
      // O Roubo S+ (spec 2026-12-03-roubo-s-mais-design.md).
      superSteal: true,
    });
  });

  it('o anti-travamento saiu (E1 do sub-projeto 5): a config não o tem, e uma config antiga com ele ainda vale', () => {
    expect(DEFAULT_CONFIG).not.toHaveProperty('antiStallRounds');
    // Replays guardados antes da regra nova trazem a chave: ela é ignorada, nunca recusada.
    expect(validateConfig({ ...DEFAULT_CONFIG, antiStallRounds: 3 } as RulesConfig)).toBeNull();
  });

  it('mescla o baralho parcialmente', () => {
    expect(makeConfig({ deck: { faceCopies: 4 } }).deck).toEqual({ numericCopies: 8, faceCopies: 4, aceCopies: 8 });
  });

  it('aceita o padrão e limites válidos', () => {
    expect(validateConfig(DEFAULT_CONFIG)).toBeNull();
    expect(validateConfig(makeConfig({ rowLimit: 16 }))).toBeNull();
    expect(validateConfig(makeConfig({ resurrectMinRounds: 0 }))).toBeNull();
  });

  it('rejeita limite de fileira que quebra a garantia de compra', () => {
    expect(validateConfig(makeConfig({ rowLimit: 17 }))?.code).toBe('INVALID_CONFIG');
  });

  it('rejeita valores fora do domínio', () => {
    expect(validateConfig(makeConfig({ hp: 0 }))?.code).toBe('INVALID_CONFIG');
    expect(validateConfig(makeConfig({ buffLimit: 1.5 }))?.code).toBe('INVALID_CONFIG');
    expect(validateConfig(makeConfig({ deck: { numericCopies: 9 } }))?.code).toBe('INVALID_CONFIG');
    expect(validateConfig(makeConfig({ deck: { faceCopies: -1 } }))?.code).toBe('INVALID_CONFIG');
    expect(validateConfig(makeConfig({ deck: { aceCopies: 9 } }))?.code).toBe('INVALID_CONFIG');
  });

  it('uma config sem baralho (de JSON ou de outro pacote) volta como INVALID_CONFIG, sem lançar', () => {
    const withoutDeck: Partial<typeof DEFAULT_CONFIG> = { ...DEFAULT_CONFIG };
    delete withoutDeck.deck;
    for (const config of [withoutDeck, { ...DEFAULT_CONFIG, deck: null }, { ...DEFAULT_CONFIG, deck: 'oito' }, null, 'config']) {
      expect(validateConfig(config as unknown as RulesConfig)?.code).toBe('INVALID_CONFIG');
    }
    expect(validateConfig(withoutDeck as unknown as RulesConfig)?.message).toContain('deck');
  });
});

describe('cura passiva na config (E3)', () => {
  it('defenseHealGuard: sem o campo vale (nada cura); com ele, inteiro ≥ 1', () => {
    expect(validateConfig(makeConfig({ defenseHealGuard: undefined }))).toBeNull();
    expect(validateConfig(makeConfig({ defenseHealGuard: 1 }))).toBeNull();
    expect(validateConfig(makeConfig({ defenseHealGuard: 0 }))?.code).toBe('INVALID_CONFIG');
    expect(validateConfig(makeConfig({ defenseHealGuard: 1.5 }))?.code).toBe('INVALID_CONFIG');
  });
});

describe('a Ressurreição da quadra na config (ponto 16)', () => {
  it('superSteal: sem o campo vale (sem o Roubo S+); com ele, verdadeiro ou falso', () => {
    expect(validateConfig({ ...makeConfig(), superSteal: undefined })).toBeNull();
    expect(validateConfig({ ...makeConfig(), superSteal: 1 } as unknown as RulesConfig)?.code).toBe('INVALID_CONFIG');
  });

  it('resurrectOnQuad: sem o campo vale (a regra de antes); com ele, verdadeiro ou falso', () => {
    expect(validateConfig(makeConfig({ resurrectOnQuad: undefined }))).toBeNull();
    expect(validateConfig(makeConfig({ resurrectOnQuad: false }))).toBeNull();
    expect(validateConfig({ ...makeConfig(), resurrectOnQuad: 1 } as unknown as RulesConfig)?.code).toBe('INVALID_CONFIG');
  });
});
