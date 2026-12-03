import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/apply-action.ts';
import { blockedActions } from '../src/blocked-actions.ts';
import { legalActions } from '../src/legal-actions.ts';
import { viewFor } from '../src/view.ts';
import type { GameState, PlayerId } from '../src/types.ts';
import { act, actErr, handId, P1, P2, setup, type Setup } from './helpers.ts';
import { playout } from './playout.ts';

const blocked = (s: GameState, who: PlayerId = P1) => blockedActions(viewFor(s, who));

describe('blockedActions: jogadas que só uma regra barra', () => {
  it('com a iniciativa e a Q do turno posta, a 2ª Q é barrada por INITIATIVE_LIMIT e o motor recusa igual', () => {
    const first = setup({ p1: { hand: ['Q', 'Q'] } });
    const s = act(first, P1, { type: 'PLAY_Q', cardId: handId(first, P1, 'Q') }).state;
    const action = { type: 'PLAY_Q', cardId: handId(s, P1, 'Q') } as const;
    expect(blocked(s)).toEqual([{ action, reason: 'INITIATIVE_LIMIT' }]);
    expect(actErr(s, P1, action)).toBe('INITIATIVE_LIMIT');
  });

  it('Bônus cheios vêm antes da iniciativa; o J e o Selvagem aparecem os dois', () => {
    const s = setup({ p1: { hand: ['J', 'W'], attackBuffs: ['J', 'J', 'J', 'J'] } });
    s.turnBuffs.J = true; // a iniciativa também barraria: o motivo tem de ser o dos Bônus cheios
    expect(blocked(s).filter((b) => b.action.type === 'PLAY_J').map((b) => b.reason)).toEqual(['BUFF_LIMIT', 'BUFF_LIMIT']);
  });

  it('sob a Defesa Absoluta na fase principal: Armadilha, Sacrifício, Roubo e Devastação', () => {
    const s = setup({
      p1: { hand: ['K', 'J', 'Q', 'A'] },
      p2: { absoluteDefense: true, attack: [5], defense: [6], attackBuffs: ['J'], defenseBuffs: ['Q'], guard: 1 },
    });
    const list = blocked(s);
    expect(new Set(list.map((b) => b.action.type))).toEqual(new Set(['TRAP', 'SACRIFICE', 'STEAL', 'DEVASTATE']));
    expect(new Set(list.map((b) => b.reason))).toEqual(new Set(['TARGET_PROTECTED']));
  });

  it('sob a Defesa Absoluta sem nada para mirar, nada é barrado: falta de alvo não é regra que barra', () => {
    expect(blocked(setup({ p1: { hand: ['K', 'J', 'Q', 'A'] }, p2: { absoluteDefense: true } }))).toEqual([]);
  });

  it('na janela de reação sob a Defesa Absoluta do atacante, a Armadilha fica barrada', () => {
    const s = setup({
      phase: { kind: 'REACTION', responder: P2, trigger: 'ATTACK' },
      p1: { absoluteDefense: true, guard: 1 },
      p2: { hand: ['A'] },
    });
    expect(blocked(s, P2).map((b) => [b.action.type, b.reason])).toEqual([['TRAP', 'TARGET_PROTECTED']]);
  });

  it('fora da vez, no Equipar, na escolha da ordem e no fim, lista vazia', () => {
    const hand: Setup['p1'] = { hand: ['J', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] };
    const p2: Setup['p2'] = { absoluteDefense: true, guard: 1 };
    const over = { kind: 'GAME_OVER' as const, result: { kind: 'WIN' as const, winner: P2, reason: 'HP' as const } };
    const specs: Setup[] = [
      { phase: { kind: 'ATTACK_MAIN', player: P2 } },
      { phase: { kind: 'REACTION', responder: P2, trigger: 'ATTACK' } },
      { round: 1, roundKind: 'EQUIP', phase: { kind: 'EQUIP' } },
      { phase: { kind: 'ORDER_CHOICE', player: P1 } },
      { phase: over },
    ];
    for (const spec of specs) expect(blocked(setup({ ...spec, p1: hand, p2 }))).toEqual([]);
  });

  it('propriedade: nada barrado está em `legalActions`, e o motor recusa com o mesmo código', () => {
    let checked = 0;
    fc.assert(
      fc.property(fc.string(), fc.array(fc.nat(), { minLength: 1, maxLength: 64 }), (seed, choices) => {
        playout({
          seed,
          choices,
          maxSteps: 800,
          onStep: (before) => {
            for (const who of [P1, P2]) {
              const view = viewFor(before, who);
              const legal = new Set(legalActions(view).map((action) => JSON.stringify(action)));
              for (const { action, reason } of blockedActions(view)) {
                expect(legal.has(JSON.stringify(action))).toBe(false);
                const result = applyAction(before, who, action);
                expect(result.ok ? 'aceita' : result.error.code).toBe(reason);
                checked += 1;
              }
            }
          },
        });
      }),
      { numRuns: 12 },
    );
    expect(checked).toBeGreaterThan(0);
  });
});
