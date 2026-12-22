import { describe, expect, it } from 'vitest';
import { legalActions } from '../src/legal-actions.ts';
import { ownsMausoleum } from '../src/mausoleum.ts';
import { graveyardIsBlocked } from '../src/quads.ts';
import type { Action, GameState, PlayerId } from '../src/types.ts';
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

function fuse(state: GameState, who: PlayerId): Extract<Action, { type: 'FUSE_ACES' }> {
  const [a, b, c] = player(state, who).hand;
  return { type: 'FUSE_ACES', aceIds: [a.id, b.id, c.id] };
}

const blocked = (state: GameState, who: PlayerId): boolean => graveyardIsBlocked(state, player(state, who));

describe('Mausoléu', () => {
  it('ativa o temporário na terceira numérica, equipa a especial e trava só quem coletou', () => {
    const s = withQuad({ p1: { defense: [7, 7, 7, 7] }, graveyard: [5, 'Q'] });
    player(s, P1).numericResurrectionProgress = 2;
    player(s, P2).numericResurrectionProgress = 1;
    const numeric = { cardId: graveId(s, 'NUM'), row: 'ATK' } as const;
    const action = { type: 'RESURRECT_PLUS', numeric, special: { cardId: graveId(s, 'Q') } } as const;
    expect(legalActions(viewFor(s, P1))).toContainEqual(action);
    expect(legalActions(viewFor(s, P1))).toContainEqual({ type: 'RESURRECT', ...numeric });
    expect(actErr(s, P1, { type: 'RESURRECT_PLUS', special: action.special })).toBe('NO_RESURRECTION');
    const { state, events } = act(s, P1, action);
    expect(player(state, P1).temporaryMausoleumThroughRound).toBe(3);
    expect(viewFor(state, P2).opponent.temporaryMausoleumThroughRound).toBe(3);
    expect(viewFor(state, P2).mausoleum).toEqual({ permanentOwner: null });
    expect(viewFor(state, P2).opponent.numericResurrectionProgress).toBe(0);
    expect(viewFor(state, P2).self.numericResurrectionProgress).toBe(1);
    expect(values(player(state, P1).attackRow)).toEqual([5]);
    expect(player(state, P1).defenseBuffs.map((card) => card.id)).toEqual([action.special.cardId]);
    expect(events.map((event) => event.type)).toEqual(['Resurrected', 'MausoleumActivated', 'SpecialResurrected', 'BuffPlayed']);
    expect(events).toContainEqual({ type: 'MausoleumActivated', player: P1, source: 'COLLECTIONS', previousPermanentOwner: null, temporaryThroughRound: 3 });
    expect(player(state, P1).collectionBlockedThroughRound).toBe(6);
    expect(viewFor(state, P2).opponent.collectionBlockedThroughRound).toBe(6);
    expect(blocked(state, P1)).toBe(true);
    expect(blocked(state, P2)).toBe(false);
    expect(player(state, P2).collectionBlockedThroughRound).toBeUndefined();
    expect(actErr(state, P1, action)).toBe('NO_RESURRECTION');
  });

  it('o Mausoléu do adversário não para a contagem; a do dono fica parada', () => {
    const s = withQuad({ graveyard: [5], p1: { defense: [7, 7, 7, 7] } });
    const action = { type: 'RESURRECT', cardId: graveId(s, 'NUM'), row: 'DEF' } as const;
    s.mausoleum = { permanentOwner: P2 };
    player(s, P2).temporaryMausoleumThroughRound = 3;
    expect(viewFor(act(s, P1, action).state, P1).self.numericResurrectionProgress).toBe(1);
    player(s, P1).numericResurrectionProgress = 2;
    const third = act(s, P1, action).state;
    expect(player(third, P1).temporaryMausoleumThroughRound).toBe(3);
    expect(player(third, P2).temporaryMausoleumThroughRound).toBe(3);
    expect(third.mausoleum).toEqual({ permanentOwner: P2 });
    expect(player(third, P1).numericResurrectionProgress).toBe(0);

    const owner = withQuad({ graveyard: [5], p1: { defense: [7, 7, 7, 7] } });
    owner.mausoleum = { permanentOwner: P1 };
    player(owner, P1).numericResurrectionProgress = 1;
    const frozen = act(owner, P1, { type: 'RESURRECT', cardId: graveId(owner, 'NUM'), row: 'DEF' }).state;
    expect(player(frozen, P1).numericResurrectionProgress).toBe(1);
  });

  it('quem perde o permanente volta a contar de onde parou', () => {
    const s = withQuad({ p2: { hand: ['A', 'A', 'A'] }, phase: { kind: 'ATTACK_MAIN', player: P2 }, turnOrder: [P2, P1] }, P1);
    s.mausoleum = { permanentOwner: P1 };
    player(s, P1).numericResurrectionProgress = 1;
    const fused = steps(s, [[P2, fuse(s, P2)], [P2, { type: 'PASS' }]]).state;
    expect(fused.mausoleum).toEqual({ permanentOwner: P2 });
    expect(ownsMausoleum(fused, player(fused, P1))).toBe(false);
    expect(player(fused, P1).numericResurrectionProgress).toBe(1);
    expect(player(fused, P2).numericResurrectionProgress).toBe(0);
  });

  it('no Equipar, cada um coleta na sua vez: a trava do primeiro não barra o segundo', () => {
    const s = setup({
      config: { resurrectSameTurn: true }, round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' },
      p1: { defense: [7, 7, 7], pending: [7] }, p2: { defense: [8, 8, 8], pending: [8] }, graveyard: [5, 6],
    });
    const revealed = steps(s, [[P1, { type: 'EQUIP', destinations: ['DEF'] }], [P2, { type: 'EQUIP', destinations: ['DEF'] }]]).state;
    expect(revealed.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: P2 });
    const first = act(revealed, P1, { type: 'RESURRECT', cardId: revealed.graveyard[0].id, row: 'ATK' }).state;
    expect(first.phase).toEqual({ kind: 'RESURRECTION', player: P2, next: null });
    expect(blocked(first, P1)).toBe(true);
    expect(blocked(first, P2)).toBe(false);
    const second = act(first, P2, { type: 'RESURRECT', cardId: first.graveyard[0].id, row: 'ATK' }).state;
    expect(second.phase.kind).toBe('ORDER_CHOICE');
    expect(player(second, P2).collectionBlockedThroughRound).toBe(5);
  });

  it('a fusão abre a especial mesmo travado, sem iniciar trava nem apagar a quadra, e a quadra depois dá coleta dupla', () => {
    const s = withQuad({ p1: { hand: ['A', 'A', 'W'], defense: [7, 7, 7, 7] }, p2: { guard: 1 }, graveyard: [5], round: 10 });
    player(s, P1).collectionBlockedThroughRound = 11;
    player(s, P1).numericResurrectionProgress = 2;
    player(s, P2).numericResurrectionProgress = 1;
    const [a, b, wild] = player(s, P1).hand;
    const k = player(s, P2).guard[0];
    expect(legalActions(viewFor(s, P1))).toContainEqual(fuse(s, P1));
    const fused = act(s, P1, fuse(s, P1));
    expect(fused.state.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null, source: 'FUSION' });
    expect(fused.state.mausoleum).toEqual({ permanentOwner: P1 });
    expect(fused.events).toEqual([{ type: 'MausoleumActivated', player: P1, source: 'FUSION', previousPermanentOwner: null, aces: [a, b, wild] }]);
    const special = { cardId: a.id, aceAction: { type: 'TRAP', targetId: k.id } } as const;
    expect(legalActions(viewFor(fused.state, P1))).toContainEqual({ type: 'RESURRECT_PLUS', special });
    const { state } = act(fused.state, P1, { type: 'RESURRECT_PLUS', special });
    expect(state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(player(state, P1).collectionBlockedThroughRound).toBe(11);
    expect(state.graveyard.map((card) => card.id)).toEqual([s.graveyard[0].id, b.id, wild.id, a.id, k.id]);
    expect(player(state, P1).numericResurrectionProgress).toBe(0);
    expect(player(state, P2).numericResurrectionProgress).toBe(1);
    expect(player(state, P1).resurrections).toHaveLength(1);
    expect(new Set(allCards(state).map((card) => card.id)).size).toBe(allCards(s).length);

    const free = structuredClone(state);
    delete player(free, P1).collectionBlockedThroughRound;
    const double = { type: 'RESURRECT_PLUS', numeric: { cardId: graveId(free, 'NUM'), row: 'ATK' }, special: { cardId: wild.id, wildAs: 'J' } } as const;
    expect(legalActions(viewFor(free, P1))).toContainEqual(double);
    const collected = act(free, P1, double).state;
    expect(player(collected, P1).collectionBlockedThroughRound).toBe(13);
  });

  it('uma fusão inválida não muda as zonas, a posse nem a trava', () => {
    const s = withQuad({ p1: { hand: ['A', 'A', 'W', 'Q'] }, graveyard: [5, 'J'] });
    const [a, b, , q] = player(s, P1).hand;
    const action = fuse(s, P1);
    const before = structuredClone(s);
    expect(actErr(s, P1, { ...action, aceIds: [a.id, a.id, b.id] })).toBe('DUPLICATE_CARDS');
    expect(actErr(s, P1, { ...action, aceIds: [a.id, b.id, q.id] })).toBe('INVALID_CARD');
    expect(actErr(s, P1, { ...action, special: { cardId: a.id } } as unknown as Action)).toBe('INVALID_ACTION');
    expect(s).toEqual(before);
  });

  it('a lista oferece uma fusão por composição, sem especial embutida', () => {
    const s = withQuad({ p1: { hand: ['A', 'A', 'A', 'W'] } });
    const [a, b, c, wild] = player(s, P1).hand;
    const fusions = legalActions(viewFor(s, P1)).filter((action) => action.type === 'FUSE_ACES');
    expect(fusions).toEqual([
      { type: 'FUSE_ACES', aceIds: [a.id, b.id, c.id] },
      { type: 'FUSE_ACES', aceIds: [a.id, b.id, wild.id] },
    ]);
  });

  it('a fusão substitui só o permanente; os temporários de cada um expiram sozinhos', () => {
    const s = withQuad({ p2: { hand: ['A', 'A', 'A'] }, phase: { kind: 'ATTACK_MAIN', player: P2 }, turnOrder: [P1, P2] }, P2);
    s.turnIndex = 1;
    s.mausoleum = { permanentOwner: P1 };
    player(s, P1).temporaryMausoleumThroughRound = 3;
    player(s, P2).temporaryMausoleumThroughRound = 4;
    const fused = act(s, P2, fuse(s, P2));
    expect(fused.state.mausoleum).toEqual({ permanentOwner: P2 });
    expect(fused.events).toContainEqual(expect.objectContaining({ type: 'MausoleumActivated', player: P2, previousPermanentOwner: P1 }));
    const ended = steps(fused.state, [[P2, { type: 'PASS' }], [P2, { type: 'END_TURN' }]]);
    expect(player(ended.state, P1).temporaryMausoleumThroughRound).toBeUndefined();
    expect(player(ended.state, P2).temporaryMausoleumThroughRound).toBe(4);
    expect(ended.events).toContainEqual({ type: 'MausoleumExpired', player: P1 });
    expect(ended.events.filter((event) => event.type === 'MausoleumExpired')).toHaveLength(1);
  });

  it('uma especial sem vaga consome a chance e trava mesmo sem numérica', () => {
    const s = withQuad({
      p1: { defense: [7, 7, 7, 7], attackBuffs: ['J', 'J', 'J', 'J'] },
      graveyard: ['J'], round: 10,
    });
    s.mausoleum = { permanentOwner: P1 };
    const action = { type: 'RESURRECT_PLUS', special: { cardId: graveId(s, 'J') } } as const;
    expect(legalActions(viewFor(s, P1))).toContainEqual(action);
    const { state, events } = act(s, P1, action);
    expect(player(state, P1).attackBuffs).toHaveLength(4);
    expect(state.graveyard).toEqual(s.graveyard);
    expect(player(state, P1).collectionBlockedThroughRound).toBe(13);
    expect(viewFor(state, P1).self.resurrections).toHaveLength(0);
    expect(events).toContainEqual(expect.objectContaining({ type: 'SpecialResurrected', outcome: 'RETURNED' }));
  });

  it('um K recolhido com a Guarda cheia (4 K) volta ao cemitério: nunca 5 K', () => {
    const s = withQuad({ p1: { defense: [7, 7, 7, 7], guard: 4 }, graveyard: ['K'], round: 10 });
    s.mausoleum = { permanentOwner: P1 };
    const { state, events } = act(s, P1, { type: 'RESURRECT_PLUS', special: { cardId: graveId(s, 'K') } });
    expect(player(state, P1).guard).toHaveLength(4);
    expect(state.graveyard).toEqual(s.graveyard);
    expect(events).toContainEqual(expect.objectContaining({ type: 'SpecialResurrected', outcome: 'RETURNED' }));
  });

  it('o dono pode dispensar a numérica e recolher somente uma especial', () => {
    const s = withQuad({ graveyard: [5, 'J'], p1: { defense: [7, 7, 7, 7] } });
    player(s, P1).temporaryMausoleumThroughRound = 3;
    const action = { type: 'RESURRECT_PLUS', special: { cardId: graveId(s, 'J') } } as const;
    expect(legalActions(viewFor(s, P1))).toContainEqual(action);
    const collected = act(s, P1, action).state;
    expect(collected.graveyard).toEqual([s.graveyard[0]]);
    expect(player(collected, P1).attackBuffs.map((card) => card.id)).toEqual([action.special.cardId]);
    expect(player(collected, P1).collectionBlockedThroughRound).toBe(6);
  });

  it('quem não é dono coleta só a numérica, mesmo com o Mausoléu do adversário na mesa', () => {
    const s = withQuad({ graveyard: [5, 'J'], p1: { defense: [7, 7, 7, 7] } });
    s.mausoleum = { permanentOwner: P2 };
    expect(legalActions(viewFor(s, P1)).some((action) => action.type === 'RESURRECT_PLUS')).toBe(false);
    expect(actErr(s, P1, { type: 'RESURRECT_PLUS', special: { cardId: graveId(s, 'J') } })).toBe('NO_RESURRECTION');
  });

  it('a revelação do Equipar abre a janela do dono com apenas uma especial na pilha', () => {
    const s = setup({
      config: { resurrectSameTurn: true }, round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' },
      p1: { defense: [7, 7, 7], pending: [7] }, graveyard: ['J'],
    });
    s.mausoleum = { permanentOwner: P1 };
    const revealed = steps(s, [[P1, { type: 'EQUIP', destinations: ['DEF'] }], [P2, { type: 'EQUIP', destinations: [] }]]).state;
    expect(revealed.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
    const special = { cardId: graveId(revealed, 'J') };
    expect(legalActions(viewFor(revealed, P1))).toEqual([{ type: 'PASS' }, { type: 'RESURRECT_PLUS', special }]);
    expect(act(revealed, P1, { type: 'RESURRECT_PLUS', special }).state.phase.kind).toBe('ORDER_CHOICE');
  });

  it.each([P1, P2])('posses coexistentes dão coleta dupla a %s na sua própria quadra', (owner) => {
    const s = withQuad({ phase: { kind: 'ATTACK_MAIN', player: owner }, graveyard: [5, 'J'] }, owner);
    s.mausoleum = { permanentOwner: P1 };
    player(s, P2).temporaryMausoleumThroughRound = 3;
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
    s.mausoleum = { permanentOwner: P1 };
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
    s.mausoleum = { permanentOwner: P1 };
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
    s.mausoleum = { permanentOwner: P1 };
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
    expect(player(collected, P1).temporaryMausoleumThroughRound).toBe(3);
    const firstTurn = steps(collected, [[P2, { type: 'PASS' }], [P1, { type: 'CHOOSE_ORDER', first: true }]]);
    expect(firstTurn.state.round).toBe(3);
    const secondTurn = act(firstTurn.state, P1, { type: 'END_TURN' });
    expect(player(secondTurn.state, P1).temporaryMausoleumThroughRound).toBe(3);
    const afterRound = act(secondTurn.state, P2, { type: 'END_TURN' });
    expect(player(afterRound.state, P1).temporaryMausoleumThroughRound).toBeUndefined();
    expect(afterRound.state.round).toBe(4);
  });

  it('a Armadilha contra K coletado no Equipar pode impedir Exódia e retomar a rodada', () => {
    const s = withQuad({
      round: 2, roundKind: 'EQUIP', phase: { kind: 'RESURRECTION', player: P1, next: null },
      p1: { guard: 3 }, p2: { hand: ['A'] }, graveyard: ['K'],
    });
    s.mausoleum = { permanentOwner: P1 };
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
    expect(view.self).not.toHaveProperty('collectionBlockedThroughRound');
  });
});
