import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, makeConfig, validateConfig } from '../src/config.ts';
import { createGame } from '../src/index.ts';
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
      specialLimit: { max: 4, penalty: 'RETURN' },
      resurrectOnQuad: true,
      resurrectSameTurn: true,
      stealBuffed: true,
      // A regra 8 vale em toda partida nova (servidor, treino, tutorial e simulador partem daqui).
      keepAttackOnEmptyDefense: true,
      // A regra 10: quem tem a iniciativa põe 1 J e 1 Q por turno nos Bônus (o corte da regra 9 saiu do padrão).
      initiativeBuffCap: true,
      // O Roubo S+ (spec 2026-12-03-roubo-s-mais-design.md).
      superSteal: true,
      // Regras 16 (spec 2026-12-08-reflect-quebra-q-e-defender-design.md).
      reflectBreaksDefenseBuffs: true,
      defendChoice: true,
      // Regras 17: a Armadilha mira J, Q ou K na janela da jogada de K.
      kingReactionAnyTarget: true,
      // Regras 18: a quina numérica abre o Slot da Sorte.
      luckSlot: true,
      extraDraw: true,
      extraDrawFromEquip: true,
      extraDrawWindow: true,
      // Regras 29: com as duas fileiras cheias, a numérica comprada também pode ser descartada.
      extraDrawDiscard: true,
      // Regras 19: J, Q e K também se equipam nas duas rodadas de Equipar do começo.
      openingSpecials: true,
      // Regras 25: até uma de cada tipo em cada uma dessas rodadas.
      openingOnePerKind: true,
      // Regras 26: o Selvagem entra nelas como J ou como Q.
      openingWild: true,
      // Regras 27: o Roubo de vida, e o J ou a Q a mais que reativa o Absoluto.
      lifeSteal: { base: 20, perKing: 10 },
      // Regras 28: os cinco efeitos dos pares da mão.
      effects: { poison: { damage: 50, rounds: 3 }, death: { rounds: 5 }, silence: { turns: 2 }, freeze: { rounds: 3 } },
    });
  });

  it('o anti-travamento saiu (E1 do sub-projeto 5): a config não o tem, e uma config antiga com ele ainda vale', () => {
    expect(DEFAULT_CONFIG).not.toHaveProperty('antiStallRounds');
    // Replays guardados antes da regra nova trazem a chave: ela é ignorada, nunca recusada.
    expect(validateConfig({ ...DEFAULT_CONFIG, antiStallRounds: 3 } as RulesConfig)).toBeNull();
  });

  it('lifeSteal: sem a chave valem as regras de antes; com ela, inteiros de 0 a 100', () => {
    expect(validateConfig(makeConfig({ lifeSteal: undefined }))).toBeNull();
    expect(validateConfig(makeConfig({ lifeSteal: { base: 0, perKing: 100 } }))).toBeNull();
    for (const lifeSteal of [{ base: -1, perKing: 10 }, { base: 20, perKing: 101 }, { base: 1.5, perKing: 0 }, null, true]) {
      expect(validateConfig(makeConfig({ lifeSteal } as never))?.code).toBe('INVALID_CONFIG');
    }
  });

  it('mescla o baralho parcialmente', () => {
    expect(makeConfig({ deck: { faceCopies: 4 } }).deck).toEqual({ numericCopies: 8, faceCopies: 4, aceCopies: 8 });
  });

  it('aceita o padrão e limites válidos', () => {
    expect(validateConfig(DEFAULT_CONFIG)).toBeNull();
    expect(validateConfig(makeConfig({ rowLimit: 16 }))).toBeNull();
    expect(validateConfig(makeConfig({ resurrectMinRounds: 0 }))).toBeNull();
  });

  it('Ressurreição no mesmo turno exige a janela do Equipar para conceder a oportunidade', () => {
    expect(validateConfig(makeConfig({ resurrectSameTurn: true, resurrectOnQuad: true }))).toBeNull();
    expect(validateConfig(makeConfig({ resurrectSameTurn: true, resurrectOnQuad: false }))?.code).toBe('INVALID_CONFIG');
    expect(validateConfig(makeConfig({ resurrectSameTurn: true, resurrectOnQuad: undefined }))?.code).toBe('INVALID_CONFIG');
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

  it('openingSpecials (regras 19): sem o campo vale (a regra de antes); com ele, verdadeiro ou falso', () => {
    expect(validateConfig({ ...makeConfig(), openingSpecials: undefined })).toBeNull();
    expect(validateConfig({ ...makeConfig(), openingSpecials: 'true' } as unknown as RulesConfig)?.code).toBe('INVALID_CONFIG');
  });

  it('openingSingleSpecial (regras 21): sem o campo vale (a regra de antes); com ele, verdadeiro ou falso', () => {
    expect(validateConfig({ ...makeConfig(), openingSingleSpecial: undefined })).toBeNull();
    expect(validateConfig({ ...makeConfig(), openingSingleSpecial: 1 } as unknown as RulesConfig)?.code).toBe('INVALID_CONFIG');
  });

  it('openingOnePerKind (regras 25): sem o campo vale (a regra de antes); com ele, verdadeiro ou falso', () => {
    expect(validateConfig({ ...makeConfig(), openingOnePerKind: undefined, openingSingleSpecial: true })).toBeNull();
    expect(validateConfig({ ...makeConfig(), openingOnePerKind: 1 } as unknown as RulesConfig)?.code).toBe('INVALID_CONFIG');
  });

  it('extraDrawDiscard (regras 29): sem o campo vale (a regra de antes); com ele, verdadeiro ou falso', () => {
    expect(validateConfig(makeConfig({ extraDrawDiscard: undefined }))).toBeNull();
    expect(validateConfig(makeConfig({ extraDrawDiscard: 1 as unknown as boolean }))).toMatchObject({ code: 'INVALID_CONFIG' });
  });

  it('openingWild (regras 26): sem o campo vale (a regra de antes); com ele, verdadeiro ou falso', () => {
    expect(validateConfig({ ...makeConfig(), openingWild: undefined })).toBeNull();
    expect(validateConfig({ ...makeConfig(), openingWild: 'J' } as unknown as RulesConfig)?.code).toBe('INVALID_CONFIG');
  });

  it('resurrectOnQuad: sem o campo vale (a regra de antes); com ele, verdadeiro ou falso', () => {
    expect(validateConfig(makeConfig({ resurrectOnQuad: undefined, resurrectSameTurn: undefined }))).toBeNull();
    expect(validateConfig(makeConfig({ resurrectOnQuad: false, resurrectSameTurn: undefined }))).toBeNull();
    expect(validateConfig({ ...makeConfig(), resurrectOnQuad: 1 } as unknown as RulesConfig)?.code).toBe('INVALID_CONFIG');
  });

  it.each([false, undefined])('cria a partida com a janela desligada via override existente (%s)', (resurrectOnQuad) => {
    const result = createGame(makeConfig({ resurrectOnQuad }), 'sem-janela', ['p1', 'p2']);
    expect(result).toMatchObject({ ok: true, state: { config: { resurrectSameTurn: false } } });
  });

  it('mantém o padrão quando a janela foi omitida nos overrides', () => {
    expect(makeConfig({ hp: 300 }).resurrectSameTurn).toBe(true);
  });

  it('preserva a regra de um replay completo anterior ao mesmo turno', () => {
    const historical = { ...DEFAULT_CONFIG };
    delete historical.resurrectSameTurn;
    const result = createGame(historical, 'replay-anterior', ['p1', 'p2']);
    expect(result.ok && result.state.config.resurrectSameTurn).toBeUndefined();
  });
});
