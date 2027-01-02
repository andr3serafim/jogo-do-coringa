import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/apply-action.ts';
import { blockedActions } from '../src/blocked-actions.ts';
import { legalActions } from '../src/legal-actions.ts';
import { viewFor } from '../src/view.ts';
import type { GameState, PlayerId } from '../src/types.ts';
import { act, actErr, handId, P1, P2, player, setup, type Setup } from './helpers.ts';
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

  it('sob a Defesa Absoluta na fase principal: Armadilha, Sacrifício, Roubo, Devastação e os efeitos lançados no oponente', () => {
    const s = setup({
      p1: { hand: ['K', 'J', 'Q', 'A'] },
      p2: { absoluteDefense: true, attack: [5], defense: [6], attackBuffs: ['J'], defenseBuffs: ['Q'], guard: 1 },
    });
    const list = blocked(s);
    expect(new Set(list.map((b) => b.action.type))).toEqual(new Set(['TRAP', 'SACRIFICE', 'STEAL', 'DEVASTATE', 'CAST_EFFECT']));
    expect(new Set(list.map((b) => b.reason))).toEqual(new Set(['TARGET_PROTECTED']));
  });

  it('sob a Defesa Absoluta sem nada para mirar, só os efeitos são barrados: falta de alvo não é regra que barra, e eles não miram carta', () => {
    const list = blocked(setup({ p1: { hand: ['K', 'J', 'Q', 'A'] }, p2: { absoluteDefense: true } }));
    expect(list.map(({ action }) => (action.type === 'CAST_EFFECT' ? action.effect : action.type)).sort()).toEqual(['DEATH', 'POISON', 'SILENCE']);
  });

  it.each([
    ['com lugar nos Bônus', []],
    ['com os Bônus cheios', ['J', 'J', 'J', 'J']],
  ] as const)('em silêncio e sob a Defesa Absoluta, %s: cada combo sai uma vez, como calado, e o motor recusa igual', (_name, buffs) => {
    const s = setup({
      p1: { hand: ['K', 'J', 'Q', 'A', 'A'], attackBuffs: [...buffs] },
      p2: { absoluteDefense: true, attack: [5], defense: [6], attackBuffs: ['J'], defenseBuffs: ['Q'], guard: 1 },
    });
    player(s, P1).effects = { silence: 1 };
    const list = blocked(s);
    const silenced = list.filter((b) => b.reason === 'SILENCED').map((b) => b.action);
    expect(new Set(silenced.map((action) => action.type))).toEqual(new Set(['DEVASTATE', 'SUPER_STEAL', 'CAST_EFFECT']));
    for (const { action, reason } of list) expect([action.type, actErr(s, P1, action)]).toEqual([action.type, reason]);
    expect(new Set(list.map((b) => JSON.stringify(b.action))).size).toBe(list.length);
  });

  it('na janela de reação sob a Defesa Absoluta do atacante, a Armadilha fica barrada', () => {
    const s = setup({
      phase: { kind: 'REACTION', responder: P2, trigger: 'ATTACK' },
      p1: { absoluteDefense: true, guard: 1 },
      p2: { hand: ['A'] },
    });
    expect(blocked(s, P2).map((b) => [b.action.type, b.reason])).toEqual([['TRAP', 'TARGET_PROTECTED']]);
  });

  it('no Equipar, na escolha da ordem, na Ressurreição e no fim, lista vazia (ali vale o balão da carta)', () => {
    const hand: Setup['p1'] = { hand: ['J', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] };
    const p2: Setup['p2'] = { absoluteDefense: true, guard: 1 };
    const over = { kind: 'GAME_OVER' as const, result: { kind: 'WIN' as const, winner: P2, reason: 'HP' as const } };
    const specs: Setup[] = [
      { round: 1, roundKind: 'EQUIP', phase: { kind: 'EQUIP' } },
      { phase: { kind: 'ORDER_CHOICE', player: P1 } },
      { phase: { kind: 'RESURRECTION', player: P1, next: 'MAIN' } },
      { phase: over },
    ];
    for (const spec of specs) expect(blocked(setup({ ...spec, p1: hand, p2 }))).toEqual([]);
  });

  it('na sua janela de reação: J+ e Sacrifício barrados pelo momento (WRONG_PHASE), e a Armadilha fica de fora', () => {
    const s = setup({
      phase: { kind: 'REACTION', responder: P1, trigger: 'ATTACK' },
      p1: { hand: ['J', 'A'] },
      p2: { attackBuffs: ['J'] },
    });
    const list = blocked(s);
    expect(list.map((b) => [b.action.type, b.reason])).toEqual([
      ['PLAY_J', 'WRONG_PHASE'],
      ['SACRIFICE', 'WRONG_PHASE'],
    ]);
    for (const { action, reason } of list) expect(actErr(s, P1, action)).toBe(reason);
  });

  it('sem alvo, o Sacrifício não aparece: falta de alvo não é barrada', () => {
    const s = setup({ phase: { kind: 'REACTION', responder: P1, trigger: 'ATTACK' }, p1: { hand: ['J'] } });
    expect(blocked(s).map((b) => b.action.type)).toEqual(['PLAY_J']);
  });

  it('no turno dele (e na janela dele), as suas jogadas de carta ficam barradas com o código do motor', () => {
    const hand: Setup['p1'] = { hand: ['J', 'K', 'A'] };
    const p2: Setup['p2'] = { attackBuffs: ['J'], guard: 1 };
    const turn = setup({ phase: { kind: 'ATTACK_MAIN', player: P2 }, p1: hand, p2 });
    const inTurn = blocked(turn);
    expect(new Set(inTurn.map((b) => b.reason))).toEqual(new Set(['NOT_YOUR_TURN']));
    expect(new Set(inTurn.map((b) => b.action.type))).toEqual(new Set(['PLAY_J', 'PLAY_K', 'TRAP', 'SACRIFICE']));
    for (const { action, reason } of inTurn) expect(actErr(turn, P1, action)).toBe(reason);

    const window = setup({ phase: { kind: 'REACTION', responder: P2, trigger: 'ATTACK' }, p1: hand, p2 });
    const inWindow = blocked(window);
    expect(new Set(inWindow.map((b) => b.reason))).toEqual(new Set(['WRONG_PHASE']));
    expect(new Set(inWindow.map((b) => b.action.type))).toEqual(new Set(['PLAY_J', 'PLAY_K', 'SACRIFICE']));
    for (const { action, reason } of inWindow) expect(actErr(window, P1, action)).toBe(reason);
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
