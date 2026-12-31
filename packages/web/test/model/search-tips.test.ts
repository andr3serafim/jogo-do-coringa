import { attackPower, canExtraDraw, DEFAULT_CONFIG, defenseHealActive, defensePower, fortressKeepsFront, legalActions, previewAttack, viewFor } from '@coringa/engine';
import { act, P1, P2, player, setup } from '@coringa/engine/testing';
import { describe, expect, it } from 'vitest';
import { SEARCH_TIPS, shuffleTips } from '../../src/model/search-tips.ts';
import { SPECIALS_GUIDE_SECTIONS } from '../../src/model/specials-guide-copy.ts';

// As dicas da espera (spec 2026-12-22-busca-casual §2.2). Dica errada ensina errado: os números saem de uma situação jogada no motor.

const tip = (name: string) => {
  const found = SEARCH_TIPS.find((one) => one.name === name);
  if (!found) throw new Error(`sem a dica "${name}"`);
  return found;
};

describe('as dicas da espera', () => {
  it('são 31 (as 25 aprovadas, a do Roubo de vida, das regras 27, e as dos cinco efeitos, das regras 28), sem repetir, e curtas o bastante para o painel', () => {
    expect(SEARCH_TIPS).toHaveLength(31);
    expect(new Set(SEARCH_TIPS.map((one) => one.id)).size).toBe(31);
    for (const one of SEARCH_TIPS) {
      expect(one.text.length, one.name).toBeLessThanOrEqual(160);
      expect(one.cards.length, one.name).toBeGreaterThan(0);
    }
  });

  it('as treze combinações são as da consulta de ataques especiais, com o mesmo texto', () => {
    const combos = SPECIALS_GUIDE_SECTIONS.flatMap((section) => section.items);
    expect(combos).toHaveLength(13);
    for (const combo of combos) {
      const one = tip(combo.name);
      expect(one.when).toBe(combo.when);
      expect(one.cards).toEqual(combo.cards);
      if (combo.id === 'ABSOLUTE_DEFENSE') {
        expect(one.text.endsWith('só o Ataque Absoluto fura.')).toBe(true);
        expect(combo.effect.startsWith(one.text)).toBe(true);
      } else {
        expect(one.text).toBe(combo.effect);
      }
    }
  });

  it('o sorteio devolve todas, uma vez cada, sem mexer na lista', () => {
    const before = [...SEARCH_TIPS];
    let n = 0;
    const shuffled = shuffleTips(SEARCH_TIPS, () => (n = (n + 0.37) % 1));
    expect(shuffled).not.toEqual(before);
    expect(new Set(shuffled)).toEqual(new Set(before));
    expect(shuffled).toHaveLength(31);
    expect(SEARCH_TIPS).toEqual(before);
  });
});

describe('os números das dicas, jogados no motor', () => {
  it('J e Q: com 2, × 3; cabem 4', () => {
    const side = (buffs: number) => player(setup({ p1: { attack: [10], defense: [10], attackBuffs: Array(buffs).fill('J'), defenseBuffs: Array(buffs).fill('Q') } }), P1);
    expect(attackPower(side(2)) / attackPower(side(0))).toBe(3);
    expect(defensePower(side(2)) / defensePower(side(0))).toBe(3);
    expect(tip('J, bônus de ataque').text).toContain('com 2 J, ele vale × 3');
    expect(tip('Q, bônus de defesa').text).toContain('com 2 Q, ela vale × 3');

    const canPlayJ = (buffs: number) => {
      const s = setup({ initiative: P2, p1: { hand: ['J'], attack: [5], attackBuffs: Array(buffs).fill('J') } });
      const card = player(s, P1).hand[0]!.id;
      return legalActions(viewFor(s, P1)).some((action) => JSON.stringify(action).includes(card));
    };
    expect(canPlayJ(3)).toBe(true);
    expect(canPlayJ(4)).toBe(false);
    for (const name of ['J, bônus de ataque', 'Q, bônus de defesa']) expect(tip(name).text).toContain('Cabem 4.');
  });

  it('a quadra soma o valor mais uma vez; a quina abre o Slot da Sorte', () => {
    expect(attackPower(player(setup({ p1: { attack: [7, 7, 7, 7] } }), P1))).toBe(5 * 7);
    expect(tip('Quadra').cards).toEqual([7, 7, 7, 7]);
    expect(tip('Quadra').text).toContain('somam esse valor mais uma vez');

    const s = setup({ round: 4, config: { luckSlot: true }, p1: { hand: ['A'], attack: [7, 7, 7, 7] }, p2: { attack: [7] }, graveyard: [3] });
    const steal = legalActions(viewFor(s, P1)).filter((action) => action.type === 'STEAL');
    const kinds = steal.map((action) => act(s, P1, action).events.map((event) => event.type));
    expect(kinds.some((types) => types.some((type) => type.startsWith('LuckSlot')))).toBe(true);
    expect(tip('Slot da Sorte').cards).toHaveLength(5);
  });

  it('a terceira numérica recolhida ergue o Mausoléu temporário; a segunda, não', () => {
    const collect = (before: number) => {
      const s = setup({ config: { resurrectSameTurn: true }, p1: { defense: [7, 7, 7, 7] }, graveyard: [5] });
      player(s, P1).resurrections = [{ row: 'DEF', value: 7, formedAtRound: s.round }];
      player(s, P1).numericResurrectionProgress = before;
      return act(s, P1, { type: 'RESURRECT', cardId: s.graveyard[0]!.id, row: 'ATK' }).events.map((event) => event.type);
    };
    expect(collect(1)).not.toContain('MausoleumActivated');
    expect(collect(2)).toContain('MausoleumActivated');
    expect(tip('Mausoléu temporário').text).toContain('A terceira numérica');
  });

  it('um K segura o dano inteiro; com 2 K na Guarda, a cura liga', () => {
    const s = setup({ p1: { attack: [10, 10] }, p2: { defense: [2], guard: 1 } });
    const preview = previewAttack(viewFor(s, P1), 'self');
    expect(preview.damage).toBe(0);
    expect(preview.breaks).toMatchObject({ defenderGuard: 1 });
    expect(tip('K, a Guarda').text).toContain('segura sozinho o dano inteiro');

    const heals = (guard: number) => defenseHealActive(player(setup({ p1: { guard } }), P1), DEFAULT_CONFIG);
    expect(heals(1)).toBe(false);
    expect(heals(2)).toBe(true);
    expect(tip('Cura').text).toContain('Com 2 K ou mais');
  });

  it('a Fortaleza pede as 4 Q e solta a carta da frente com a fileira cheia', () => {
    const keeps = (buffs: number, cards: number) => fortressKeepsFront({ defenseBuffs: Array(buffs).fill(0), defenseRow: Array(cards).fill(0) }, DEFAULT_CONFIG);
    expect(keeps(3, 2)).toBe(false);
    expect(keeps(4, 2)).toBe(true);
    expect(keeps(4, DEFAULT_CONFIG.rowLimit)).toBe(false);
    expect(tip('Fortaleza').cards).toEqual(['Q', 'Q', 'Q', 'Q']);
  });

  it('Defender dobra a Defesa base', () => {
    const side = player(setup({ p1: { defense: [5, 6] } }), P1);
    expect(defensePower({ ...side, defending: true })).toBe(2 * defensePower(side));
    expect(tip('Defender').text).toContain('dobra até o fim da rodada');
  });

  it('a mão guarda 4 especiais', () => {
    expect(DEFAULT_CONFIG.specialLimit?.max).toBe(4);
    expect(tip('Mão cheia').text).toContain('no máximo 4 especiais');
  });

  it('a trinca formada no turno de quem está sem a iniciativa dá a Compra extra; com ela, não', () => {
    const after = (initiative: string) => {
      const s = setup({ round: 4, initiative, config: { extraDraw: true }, p1: { hand: ['A'], attack: [7, 7] }, p2: { attack: [7] } });
      const steals = legalActions(viewFor(s, P1)).filter((action) => action.type === 'STEAL');
      return steals.some((action) => canExtraDraw(viewFor(act(s, P1, action).state, P1)));
    };
    expect(after(P2)).toBe(true);
    expect(after(P1)).toBe(false);
    expect(tip('Compra extra').cards).toEqual([7, 7, 7]);
  });
});
