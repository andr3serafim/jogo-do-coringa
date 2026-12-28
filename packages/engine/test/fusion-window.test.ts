import { describe, expect, it } from 'vitest';
import { legalActions } from '../src/legal-actions.ts';
import type { Action, GameState } from '../src/types.ts';
import { viewFor } from '../src/view.ts';
import { act, actErr, allCards, P1, P2, player, setup, type Setup } from './helpers.ts';

function scenario(spec: Setup = {}): GameState {
  const config = { resurrectSameTurn: true, ...spec.config };
  return setup({ ...spec, config, p1: { hand: ['A', 'A', 'A'], ...spec.p1 } });
}

function fusion(s: GameState): Extract<Action, { type: 'FUSE_ACES' }> {
  return { type: 'FUSE_ACES', aceIds: player(s, P1).hand.slice(0, 3).map((c) => c.id) as [string, string, string] };
}

function collect(s: GameState, kind: 'J' | 'Q' | 'K' | 'A' = 'Q'): Extract<Action, { type: 'RESURRECT_PLUS' }> {
  return { type: 'RESURRECT_PLUS', special: { cardId: s.graveyard.find((card) => card.kind === kind)!.id } };
}

describe('janela especial depois da fusão direta', () => {
  it('paga os três Ases e ativa o Mausoléu antes de oferecer a especial', () => {
    const before = scenario({ graveyard: [5, 'Q'] });
    const original = structuredClone(before);
    const action = fusion(before);
    const { state, events } = act(before, P1, action);
    expect(before).toEqual(original);
    expect(state.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null, source: 'FUSION' });
    expect(state.mausoleum?.permanentOwner).toBe(P1);
    expect(player(state, P1).hand).toHaveLength(0);
    expect(state.graveyard.slice(-3).map((card) => card.id)).toEqual(action.aceIds);
    expect(player(state, P1).defenseBuffs).toHaveLength(0);
    expect(events.map((event) => event.type)).toEqual(['MausoleumActivated']);
    expect(allCards(state).map((card) => card.id).sort()).toEqual(allCards(before).map((card) => card.id).sort());
  });

  it('a lista de fusões novas não oferece coleta embutida, mas mantém as composições com Selvagem', () => {
    const before = scenario({ p1: { hand: ['A', 'A', 'W', 'W'] }, graveyard: ['Q'] });
    const actions = legalActions(viewFor(before, P1)).filter((action) => action.type === 'FUSE_ACES');
    expect(actions).toHaveLength(2);
    expect(actions.every((action) => !('special' in action))).toBe(true);
    expect(actions.map((action) => action.aceIds.filter((id) => player(before, P1).hand.find((c) => c.id === id)?.kind === 'WILD').length)).toEqual([1, 2]);
    const snapshot = structuredClone(before);
    expect(actErr(before, P1, { ...fusion(before), special: { cardId: before.graveyard[0]!.id } } as unknown as Action)).toBe('INVALID_ACTION');
    expect(before).toEqual(snapshot);
  });

  it('só oferece especiais depois de ativar, inclusive um dos Ases gastos', () => {
    const before = scenario({ graveyard: [5, 'Q'] });
    const { state } = act(before, P1, fusion(before));
    const legal = legalActions(viewFor(state, P1));
    expect(legal).toContainEqual({ type: 'PASS' });
    expect(legal).toContainEqual(collect(state));
    expect(legal).toContainEqual({ type: 'RESURRECT_PLUS', special: { cardId: fusion(before).aceIds[0] } });
    expect(legal.every((action) => action.type === 'PASS' || (action.type === 'RESURRECT_PLUS' && action.numeric === undefined))).toBe(true);
    expect(legalActions(viewFor(state, P2))).toEqual([]);
  });

  it('recusa numérica sozinha e dupla mesmo com direito de quadra anterior, sem mutar a entrada', () => {
    const before = scenario({ p1: { defense: [7, 7, 7, 7] }, graveyard: [5, 'Q'] });
    player(before, P1).resurrections = [{ row: 'DEF', value: 7, formedAtRound: before.round }];
    const { state } = act(before, P1, fusion(before));
    const snapshot = structuredClone(state);
    const numeric = { cardId: state.graveyard.find((card) => card.kind === 'NUM')!.id, row: 'ATK' } as const;
    expect(actErr(state, P1, { type: 'RESURRECT', ...numeric })).toBe('INVALID_ACTION');
    expect(actErr(state, P1, { ...collect(state), numeric })).toBe('INVALID_ACTION');
    expect(actErr(state, P2, collect(state))).toBe('NOT_YOUR_TURN');
    expect(actErr(state, P1, { type: 'DECLARE_ATTACK' })).toBe('WRONG_PHASE');
    expect(state).toEqual(snapshot);
  });

  it('a oportunidade excepcional ignora a trava existente e não a renova', () => {
    const before = scenario({ round: 10, graveyard: ['Q'] });
    player(before, P1).collectionBlockedThroughRound = 12;
    const { state } = act(before, P1, fusion(before));
    expect(player(state, P1).collectionBlockedThroughRound).toBe(12);
    const action = collect(state);
    expect(legalActions(viewFor(state, P1))).toContainEqual(action);
    const result = act(state, P1, action);
    expect(result.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(player(result.state, P1).defenseBuffs[0]?.id).toBe(action.special.cardId);
    expect(player(result.state, P1).collectionBlockedThroughRound).toBe(12);
    expect(result.events.map((event) => event.type)).toEqual(['SpecialResurrected', 'BuffPlayed']);
    expect(actErr(result.state, P1, action)).toBe('NO_RESURRECTION');
  });

  it.each(['PASS', 'TIMEOUT'] as const)('%s perde só a especial e retoma o turno sem reiniciar bônus ou prazo da trava', (type) => {
    const before = scenario({ p1: { defense: [7, 7, 7, 7] }, round: 9 });
    const rights = [{ row: 'DEF', value: 7, formedAtRound: before.round }] as const;
    player(before, P1).resurrections = [...rights];
    before.turnBuffs = { J: true, Q: true };
    player(before, P1).collectionBlockedThroughRound = 12;
    const { state } = act(before, P1, fusion(before));
    const { state: after, events } = act(state, type === 'PASS' ? P1 : 'system', { type });
    expect(after.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(after.round).toBe(9);
    expect(after.turnIndex).toBe(before.turnIndex);
    expect(after.turnBuffs).toEqual({ J: true, Q: true });
    expect(player(after, P1).resurrections).toEqual(rights);
    expect(player(after, P1).collectionBlockedThroughRound).toBe(12);
    expect(events).toEqual([]);
  });

  it('a especial sem espaço volta à pilha e consome a oportunidade sem iniciar trava', () => {
    const before = scenario({ p1: { defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true }, graveyard: ['Q'] });
    const { state } = act(before, P1, fusion(before));
    const action = collect(state);
    const after = act(state, P1, action);
    expect(after.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(after.state.graveyard.at(-1)?.id).toBe(action.special.cardId);
    expect(after.events).toContainEqual(expect.objectContaining({ type: 'SpecialResurrected', outcome: 'RETURNED' }));
    expect(player(after.state, P1).collectionBlockedThroughRound).toBeUndefined();
  });

  it('o Selvagem gasto pode voltar como Q sem gastar ou reiniciar o limite da iniciativa', () => {
    const before = scenario({ p1: { hand: ['A', 'A', 'W'], defenseBuffs: ['Q'] } });
    before.turnBuffs = { J: true, Q: true };
    const spent = fusion(before).aceIds[2];
    const { state } = act(before, P1, fusion(before));
    const action = { type: 'RESURRECT_PLUS', special: { cardId: spent, wildAs: 'Q' } } as const;
    expect(legalActions(viewFor(state, P1))).toContainEqual(action);
    const { state: after } = act(state, P1, action);
    expect(after.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(player(after, P1).defenseBuffs.map((card) => card.id)).toContain(spent);
    expect(after.turnBuffs).toEqual({ J: true, Q: true });
  });

  it('um Ás gasto pode ser usado imediatamente, sem entrar na mão ou guardar reação', () => {
    const before = scenario({ p2: { guard: 1 } });
    const spent = fusion(before).aceIds[0];
    const { state } = act(before, P1, fusion(before));
    const action = { type: 'RESURRECT_PLUS', special: { cardId: spent, aceAction: { type: 'TRAP', targetId: player(state, P2).guard[0]!.id } } } as const;
    expect(legalActions(viewFor(state, P1))).toContainEqual(action);
    const { state: after, events } = act(state, P1, action);
    expect(after.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(player(after, P1).hand).toHaveLength(0);
    expect(player(after, P2).guard).toHaveLength(0);
    expect(events).toContainEqual(expect.objectContaining({ type: 'SpecialResurrected', role: 'A', outcome: 'USED' }));
  });

  it('K conserva a continuação da fusão enquanto abre reação e retorna ao mesmo turno', () => {
    const before = scenario({ graveyard: ['K'] });
    before.turnBuffs = { J: true, Q: true };
    const { state } = act(before, P1, fusion(before));
    const reacted = act(state, P1, collect(state, 'K'));
    expect(reacted.state.phase).toEqual({ kind: 'REACTION', responder: P2, trigger: 'K_PLAYED', resurrection: { player: P1, next: null, source: 'FUSION' } });
    const { state: after, events } = act(reacted.state, P2, { type: 'PASS' });
    expect(after.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(after.turnBuffs).toEqual({ J: true, Q: true });
    expect(events.some((event) => event.type === 'TurnStarted')).toBe(false);
  });

  it('o quarto K coletado ainda pode concluir Exódia após a reação', () => {
    const before = scenario({ p1: { guard: 3 }, graveyard: ['K'] });
    const { state } = act(before, P1, fusion(before));
    const reacted = act(state, P1, collect(state, 'K'));
    const { state: after } = act(reacted.state, P2, { type: 'PASS' });
    expect(after.phase).toEqual({ kind: 'GAME_OVER', result: { kind: 'WIN', winner: P1, reason: 'EXODIA' } });
  });

  it('Armadilha contra o K coletado também retoma a continuação da fusão', () => {
    const before = scenario({ p2: { hand: ['A'] }, graveyard: ['K'] });
    const { state } = act(before, P1, fusion(before));
    const action = collect(state, 'K');
    const reacted = act(state, P1, action);
    const trapped = act(reacted.state, P2, { type: 'TRAP', cardId: player(before, P2).hand[0]!.id, targetId: action.special.cardId });
    const { state: after } = act(trapped.state, P2, { type: 'PASS' });
    expect(after.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(player(after, P1).guard).toHaveLength(0);
  });
});
