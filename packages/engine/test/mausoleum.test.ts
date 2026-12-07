import { describe, expect, it } from 'vitest';
import { legalActions } from '../src/legal-actions.ts';
import type { Action, GameState, PlayerId, SpecialResurrectionChoice } from '../src/types.ts';
import { viewFor } from '../src/view.ts';
import { act, actErr, allCards, P1, P2, player, setup, steps, values, type Setup } from './helpers.ts';

function withQuad(spec: Setup, owner = P1): GameState {
  const state = setup({ ...spec, config: { resurrectSameTurn: true, ...spec.config } });
  player(state, owner).resurrections = [{ row: 'DEF', value: 7, formedAtRound: state.round }];
  return state;
}

function graveId(state: GameState, kind: 'NUM' | 'Q' | 'J' | 'K' | 'WILD' | 'A'): string {
  return state.graveyard.find((card) => card.kind === kind)!.id;
}

function fuse(state: GameState, who: PlayerId, special?: SpecialResurrectionChoice): Extract<Action, { type: 'FUSE_ACES' }> {
  const [a, b, c] = player(state, who).hand;
  return { type: 'FUSE_ACES', aceIds: [a.id, b.id, c.id], special: special ?? { cardId: a.id } };
}

describe('Mausoléu', () => {
  it('ativa o temporário na terceira numérica e equipa a especial na mesma coleta', () => {
    const s = withQuad({ p1: { defense: [7, 7, 7, 7] }, graveyard: [5, 'Q'] });
    player(s, P1).numericResurrectionProgress = 2;
    player(s, P2).numericResurrectionProgress = 1;
    const numeric = { cardId: graveId(s, 'NUM'), row: 'ATK' } as const;
    const action = { type: 'RESURRECT_PLUS', numeric, special: { cardId: graveId(s, 'Q') } } as const;
    expect(legalActions(viewFor(s, P1))).toContainEqual(action);
    expect(legalActions(viewFor(s, P1))).toContainEqual({ type: 'RESURRECT', ...numeric });
    expect(actErr(s, P1, { type: 'RESURRECT_PLUS', special: action.special })).toBe('NO_RESURRECTION');
    const { state, events } = act(s, P1, action);
    const mausoleum = { permanentOwner: null, temporary: { owner: P1, expiresAfterAttackRound: 3 } };
    expect(viewFor(state, P2).mausoleum).toEqual(mausoleum);
    expect(viewFor(state, P2).opponent.numericResurrectionProgress).toBe(0);
    expect(viewFor(state, P2).self.numericResurrectionProgress).toBe(1);
    expect(values(player(state, P1).attackRow)).toEqual([5]);
    expect(player(state, P1).defenseBuffs.map((card) => card.id)).toEqual([action.special.cardId]);
    expect(events.map((event) => event.type)).toEqual(['Resurrected', 'MausoleumActivated', 'SpecialResurrected', 'BuffPlayed']);
    expect(state.graveyardBlockedThroughRound).toBe(6);
    expect(actErr(state, P1, action)).toBe('NO_RESURRECTION');
  });

  it('conta somente as numéricas com a pilha como cemitério e ativa sem especial disponível', () => {
    const s = withQuad({ graveyard: [5], p1: { defense: [7, 7, 7, 7] } });
    const action = { type: 'RESURRECT', cardId: graveId(s, 'NUM'), row: 'DEF' } as const;
    const first = act(s, P1, action).state;
    expect(viewFor(first, P1).self.numericResurrectionProgress).toBe(1);
    player(s, P1).numericResurrectionProgress = 2;
    const third = act(s, P1, action).state;
    expect(third.mausoleum?.temporary?.owner).toBe(P1);
    expect(viewFor(third, P1).self.numericResurrectionProgress).toBe(0);
    s.mausoleum = { permanentOwner: P2, temporary: null };
    const during = act(s, P1, action).state;
    expect(viewFor(during, P1).self.numericResurrectionProgress).toBe(2);
    expect(during.mausoleum?.temporary).toBeNull();
  });

  it('a fusão supera a trava e pode usar imediatamente um dos Ases gastos', () => {
    const s = withQuad({ p1: { hand: ['A', 'A', 'W'], defense: [7, 7, 7, 7] }, p2: { guard: 1 }, round: 10 });
    s.graveyardBlockedThroughRound = 11;
    player(s, P1).numericResurrectionProgress = 2;
    player(s, P2).numericResurrectionProgress = 1;
    const [a, b, wild] = player(s, P1).hand;
    const k = player(s, P2).guard[0];
    const action = fuse(s, P1, { cardId: a.id, aceAction: { type: 'TRAP', targetId: k.id } });
    expect(legalActions(viewFor(s, P1))).toContainEqual(action);
    const { state, events } = act(s, P1, action);
    expect(state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(state.graveyardBlockedThroughRound).toBe(13);
    expect(state.graveyard.map((card) => card.id)).toEqual([b.id, wild.id, a.id, k.id]);
    expect(player(state, P1).hand).toEqual([]);
    expect(state.mausoleum).toEqual({ permanentOwner: P1, temporary: null });
    expect(player(state, P1).numericResurrectionProgress).toBe(0);
    expect(player(state, P2).numericResurrectionProgress).toBe(1);
    expect(events).toContainEqual({
      type: 'MausoleumActivated', player: P1, source: 'FUSION', mausoleum: state.mausoleum,
      previousPermanentOwner: null, aces: [a, b, wild],
    });
    expect(actErr(state, P1, action)).toBe('CARD_NOT_IN_HAND');
    expect(new Set(allCards(state).map((card) => card.id)).size).toBe(allCards(s).length);
  });

  it('uma fusão inválida não muda as zonas, a posse nem a trava', () => {
    const s = withQuad({ p1: { hand: ['A', 'A', 'W', 'Q'] }, p2: { guard: 1 }, graveyard: [5, 'J'] });
    const [a, b, , q] = player(s, P1).hand;
    const k = player(s, P2).guard[0];
    const action = fuse(s, P1, { cardId: a.id, aceAction: { type: 'TRAP', targetId: k.id } });
    const before = structuredClone(s);
    expect(actErr(s, P1, { ...action, aceIds: [a.id, a.id, b.id] })).toBe('DUPLICATE_CARDS');
    expect(actErr(s, P1, { ...action, aceIds: [a.id, b.id, q.id] })).toBe('INVALID_CARD');
    expect(actErr(s, P1, { ...action, special: { cardId: a.id } })).toBe('INVALID_TARGET');
    expect(actErr(s, P1, { ...action, special: { cardId: graveId(s, 'NUM') } })).toBe('INVALID_CARD');
    expect(s).toEqual(before);
  });

  it('cada composição canônica da fusão expõe as especiais que ela própria põe na pilha', () => {
    const s = withQuad({ p1: { hand: ['A', 'A', 'A', 'W'] } });
    const [a, b, c, wild] = player(s, P1).hand;
    const fusions = legalActions(viewFor(s, P1)).filter((action) => action.type === 'FUSE_ACES');
    expect(fusions.filter((action) => action.special === undefined).map((action) => action.aceIds)).toEqual([
      [a.id, b.id, c.id],
      [a.id, b.id, wild.id],
    ]);
    const action = { type: 'FUSE_ACES', aceIds: [a.id, b.id, wild.id], special: { cardId: wild.id, wildAs: 'Q' } } satisfies Action;
    expect(fusions).toContainEqual(action);
    const { state } = act(s, P1, action);
    expect(player(state, P1).hand).toEqual([c]);
    expect(player(state, P1).defenseBuffs).toEqual([wild]);
    expect(state.graveyard).toEqual([a, b]);
  });

  it('dispensar a coleta na fusão instala a posse e conserva a trava que já existia', () => {
    const s = withQuad({ p1: { hand: ['A', 'A', 'A'] } });
    s.graveyardBlockedThroughRound = 4;
    const { aceIds } = fuse(s, P1);
    const action = { type: 'FUSE_ACES', aceIds } as const;
    expect(legalActions(viewFor(s, P1))).toContainEqual(action);
    const { state, events } = act(s, P1, action);
    expect(state.mausoleum?.permanentOwner).toBe(P1);
    expect(state.graveyard.map((card) => card.id)).toEqual(aceIds);
    expect(state.graveyardBlockedThroughRound).toBe(4);
    expect(events.map((event) => event.type)).toEqual(['MausoleumActivated']);
  });

  it('a fusão mais recente substitui somente o dono permanente, preservando o temporário até o fim do Ataque', () => {
    const s = withQuad({ p2: { hand: ['A', 'A', 'A'] }, phase: { kind: 'ATTACK_MAIN', player: P2 } }, P2);
    s.mausoleum = { permanentOwner: P1, temporary: { owner: P1, expiresAfterAttackRound: 3 } };
    const fused = act(s, P2, fuse(s, P2));
    expect(fused.state.mausoleum).toEqual({ permanentOwner: P2, temporary: { owner: P1, expiresAfterAttackRound: 3 } });
    expect(fused.events).toContainEqual(expect.objectContaining({
      type: 'MausoleumActivated', player: P2, previousPermanentOwner: P1,
    }));
    const ended = act(fused.state, P2, { type: 'END_TURN' });
    expect(ended.state.mausoleum).toEqual({ permanentOwner: P2, temporary: null });
    expect(ended.events).toContainEqual({ type: 'MausoleumExpired', player: P1, mausoleum: ended.state.mausoleum });
  });

  it('uma especial sem vaga consome a chance e aplica a trava mesmo sem numérica', () => {
    const s = withQuad({
      p1: { defense: [7, 7, 7, 7], attackBuffs: ['J', 'J', 'J', 'J'] },
      graveyard: ['J'], round: 10,
    });
    s.mausoleum = { permanentOwner: P1, temporary: null };
    const action = { type: 'RESURRECT_PLUS', special: { cardId: graveId(s, 'J') } } as const;
    expect(legalActions(viewFor(s, P1))).toContainEqual(action);
    const { state, events } = act(s, P1, action);
    expect(player(state, P1).attackBuffs).toHaveLength(4);
    expect(state.graveyard).toEqual(s.graveyard);
    expect(state.graveyardBlockedThroughRound).toBe(13);
    expect(viewFor(state, P1).self.resurrections).toHaveLength(0);
    expect(events).toContainEqual(expect.objectContaining({ type: 'SpecialResurrected', outcome: 'RETURNED' }));
  });

  it('o dono pode dispensar a numérica e recolher somente uma especial', () => {
    const s = withQuad({ graveyard: [5, 'J'], p1: { defense: [7, 7, 7, 7] } });
    s.mausoleum = { permanentOwner: P1, temporary: null };
    const action = { type: 'RESURRECT_PLUS', special: { cardId: graveId(s, 'J') } } as const;
    expect(legalActions(viewFor(s, P1))).toContainEqual(action);
    const collected = act(s, P1, action).state;
    expect(collected.graveyard).toEqual([s.graveyard[0]]);
    expect(player(collected, P1).attackBuffs.map((card) => card.id)).toEqual([action.special.cardId]);
    expect(collected.graveyardBlockedThroughRound).toBe(6);
  });

  it('a revelação do Equipar abre a janela do dono com apenas uma especial na pilha', () => {
    const s = setup({
      config: { resurrectSameTurn: true }, round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' },
      p1: { defense: [7, 7, 7], pending: [7] }, graveyard: ['J'],
    });
    s.mausoleum = { permanentOwner: P1, temporary: null };
    const revealed = steps(s, [[P1, { type: 'EQUIP', destinations: ['DEF'] }], [P2, { type: 'EQUIP', destinations: [] }]]).state;
    expect(revealed.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
    const special = { cardId: graveId(revealed, 'J') };
    expect(legalActions(viewFor(revealed, P1))).toEqual([{ type: 'PASS' }, { type: 'RESURRECT_PLUS', special }]);
    expect(act(revealed, P1, { type: 'RESURRECT_PLUS', special }).state.phase.kind).toBe('ORDER_CHOICE');
  });

  it.each([P1, P2])('posses coexistentes dão coleta dupla a %s na sua própria quadra', (owner) => {
    const s = withQuad({ phase: { kind: 'ATTACK_MAIN', player: owner }, graveyard: [5, 'J'] }, owner);
    s.mausoleum = { permanentOwner: P1, temporary: { owner: P2, expiresAfterAttackRound: 3 } };
    const action = {
      type: 'RESURRECT_PLUS', numeric: { cardId: graveId(s, 'NUM'), row: 'DEF' }, special: { cardId: graveId(s, 'J') },
    } as const;
    expect(legalActions(viewFor(s, owner))).toContainEqual(action);
    const { state } = act(s, owner, action);
    expect(player(state, owner).attackBuffs).toHaveLength(1);
    expect(player(state, owner).defenseRow).toHaveLength(1);
  });

  it('o Selvagem coletado pode ser Q, inicia o escudo e não altera o limite da iniciativa', () => {
    const s = withQuad({
      p1: { hand: ['Q', 'J', 'A', 'K'], defenseBuffs: ['Q', 'Q', 'Q'], defense: [7, 7, 7, 7] },
      graveyard: ['W'],
    });
    s.mausoleum = { permanentOwner: P1, temporary: null };
    s.turnBuffs.Q = true;
    const special = { cardId: graveId(s, 'WILD'), wildAs: 'Q' } as const;
    expect(legalActions(viewFor(s, P1))).toContainEqual({ type: 'RESURRECT_PLUS', special });
    const { state, events } = act(s, P1, { type: 'RESURRECT_PLUS', special });
    expect(state.turnBuffs).toEqual(s.turnBuffs);
    expect(player(state, P1).hand).toEqual(player(s, P1).hand);
    expect(player(state, P1).absoluteDefense).toBe(true);
    expect(events).toContainEqual({ type: 'AbsoluteDefenseStarted', player: P1 });
  });

  it('o Ás coletado oferece o Roubo durante Equipar e segue direto à rodada seguinte', () => {
    const s = withQuad({
      round: 2, roundKind: 'EQUIP', phase: { kind: 'RESURRECTION', player: P1, next: P2 },
      p1: { defense: [7, 7, 7, 7] }, p2: { attack: [6] }, graveyard: ['A'],
    });
    s.mausoleum = { permanentOwner: P1, temporary: null };
    const special = { cardId: graveId(s, 'A'), aceAction: { type: 'STEAL', targetId: player(s, P2).attackRow[0].id, row: 'DEF' } } as const;
    expect(legalActions(viewFor(s, P1))).toContainEqual({ type: 'RESURRECT_PLUS', special });
    const { state, events } = act(s, P1, { type: 'RESURRECT_PLUS', special });
    expect(state.phase).toEqual({ kind: 'ORDER_CHOICE', player: P1 });
    expect(state.round).toBe(3);
    expect(state.graveyard).toEqual(s.graveyard);
    expect(values(player(state, P1).defenseRow)).toEqual([7, 7, 7, 7, 6]);
    expect(player(state, P2).hp).toBe(94);
    expect(events.some((e) => e.type === 'ReactionWindowOpened')).toBe(false);
  });

  it('o Selvagem como Ás volta à pilha quando a Defesa Absoluta protege todos os alvos', () => {
    const s = withQuad({ graveyard: ['W'], p2: { attack: [6], guard: 1, absoluteDefense: true } });
    s.mausoleum = { permanentOwner: P1, temporary: null };
    const special = { cardId: graveId(s, 'WILD'), wildAs: 'A' } as const;
    const action = { type: 'RESURRECT_PLUS', special } as const;
    expect(legalActions(viewFor(s, P1))).toContainEqual(action);
    const { state, events } = act(s, P1, action);
    expect(state.graveyard).toEqual(s.graveyard);
    expect(player(state, P1).hand).toEqual([]);
    expect(events).toEqual([{
      type: 'SpecialResurrected', player: P1, card: s.graveyard[0], role: 'A', outcome: 'RETURNED',
    }]);
  });

  it('K na janela de Equipar reage antes do Ataque e o temporário sobrevive aos dois turnos seguintes', () => {
    const s = withQuad({
      round: 2, roundKind: 'EQUIP', phase: { kind: 'RESURRECTION', player: P1, next: P2 },
      p1: { defense: [7, 7, 7, 7] }, graveyard: [5, 'K'],
    });
    player(s, P1).numericResurrectionProgress = 2;
    const collected = act(s, P1, {
      type: 'RESURRECT_PLUS', numeric: { cardId: graveId(s, 'NUM'), row: 'DEF' }, special: { cardId: graveId(s, 'K') },
    }).state;
    expect(collected.phase).toEqual({
      kind: 'REACTION', responder: P2, trigger: 'K_PLAYED', resurrection: { player: P1, next: P2 },
    });
    expect(collected.mausoleum?.temporary?.expiresAfterAttackRound).toBe(3);
    const firstTurn = steps(collected, [[P2, { type: 'PASS' }], [P1, { type: 'CHOOSE_ORDER', first: true }]]);
    expect(firstTurn.state.round).toBe(3);
    const secondTurn = act(firstTurn.state, P1, { type: 'END_TURN' });
    expect(secondTurn.state.mausoleum?.temporary?.owner).toBe(P1);
    const afterRound = act(secondTurn.state, P2, { type: 'END_TURN' });
    expect(afterRound.state.mausoleum?.temporary).toBeNull();
    expect(afterRound.state.round).toBe(4);
  });

  it('K da fusão volta ao mesmo turno após timeout e pode completar Exódia após reação', () => {
    const s = withQuad({ p1: { hand: ['A', 'A', 'A'], guard: 2 }, graveyard: ['K'] });
    s.turnBuffs.J = true;
    const action = fuse(s, P1, { cardId: graveId(s, 'K') });
    const collected = act(s, P1, action).state;
    const resumed = act(collected, 'system', { type: 'TIMEOUT' }).state;
    expect(resumed.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(resumed.turnBuffs).toEqual(s.turnBuffs);
    s.config.exodiaGuard = 3;
    const win = steps(s, [[P1, action], [P2, { type: 'PASS' }]]).state;
    expect(win.phase).toEqual({ kind: 'GAME_OVER', result: { kind: 'WIN', winner: P1, reason: 'EXODIA' } });
  });

  it('a Armadilha contra K coletado no Equipar pode impedir Exódia e retomar a rodada', () => {
    const s = withQuad({
      round: 2, roundKind: 'EQUIP', phase: { kind: 'RESURRECTION', player: P1, next: null },
      p1: { guard: 3 }, p2: { hand: ['A'] }, graveyard: ['K'],
    });
    s.mausoleum = { permanentOwner: P1, temporary: null };
    const k = graveId(s, 'K');
    const { state } = steps(s, [
      [P1, { type: 'RESURRECT_PLUS', special: { cardId: k } }],
      [P2, { type: 'TRAP', cardId: player(s, P2).hand[0].id, targetId: k }],
      ['system', { type: 'TIMEOUT' }],
    ]);
    expect(state.phase).toEqual({ kind: 'ORDER_CHOICE', player: P1 });
    expect(player(state, P1).guard).toHaveLength(3);
  });

  it('o replay com configuração anterior continua sem fusão, posse ou progresso numérico', () => {
    const s = withQuad({ config: { resurrectSameTurn: undefined }, p1: { hand: ['A', 'A', 'A'] }, graveyard: [5] });
    expect(actErr(s, P1, fuse(s, P1))).toBe('INVALID_ACTION');
    expect(legalActions(viewFor(s, P1)).some((action) => action.type === 'FUSE_ACES')).toBe(false);
    const { state } = act(s, P1, { type: 'RESURRECT', cardId: graveId(s, 'NUM'), row: 'DEF' });
    const view = viewFor(state, P1);
    expect(view).not.toHaveProperty('mausoleum');
    expect(view.self).not.toHaveProperty('numericResurrectionProgress');
  });
});
