import { describe, expect, it } from 'vitest';
import { actingPlayers } from '../src/acting.ts';
import { attackPower, defensePower } from '../src/combat.ts';
import { legalActions } from '../src/legal-actions.ts';
import { livePrizes, luckBonus, quinaValues, settleLuckSlots } from '../src/luck-slot.ts';
import { resurrectionAceActions } from '../src/mausoleum.ts';
import { reevaluateQuads } from '../src/quads.ts';
import type { Action, GameEvent, GameState, NumCard, Rank } from '../src/types.ts';
import { viewFor } from '../src/view.ts';
import { act, actErr, allCards, handId, P1, P2, player, setup, steps, type Setup } from './helpers.ts';
import { checkInvariants } from './invariants.ts';

/** Cartas soltas só para testar as funções puras (nenhum estado as guarda). */
const cards = (...values: Rank[]): NumCard[] => values.map((value, i) => ({ id: `solta-${i}`, kind: 'NUM', value, suit: 'copas' }));

/** Tira uma numérica do monte para servir de prêmio, sem inventar carta. */
function prizeCard(s: GameState, value: Rank): NumCard {
  const index = s.deck.findIndex((c) => c.kind === 'NUM' && c.value === value);
  return s.deck.splice(index, 1)[0] as NumCard;
}

const on = (spec: Setup = {}): GameState => setup({ ...spec, config: { luckSlot: true, ...spec.config } });

describe('Slot da Sorte: a quina e o prêmio', () => {
  it('quinaValues pede 5 iguais, em qualquer posição', () => {
    expect(quinaValues(cards(7, 7, 7, 7, 7, 3))).toEqual([7]);
    expect(quinaValues(cards(7, 7, 7, 7))).toEqual([]);
  });

  it('a quina nova entra na fila e a sexta igual não', () => {
    const s = on({ p1: { attack: [7, 7, 7, 7, 7] } });
    const p1 = player(s, P1);
    p1.quinas = [];
    const ev: GameEvent[] = [];
    reevaluateQuads(s, p1, ev);
    expect(s.luckQueue).toEqual([{ player: P1, row: 'ATK', value: 7 }]);
    reevaluateQuads(s, p1, ev);
    expect(s.luckQueue).toHaveLength(1);
    p1.attackRow.push(prizeCard(s, 7));
    reevaluateQuads(s, p1, ev);
    expect(s.luckQueue).toHaveLength(1);
  });

  it('o prêmio soma antes dos J', () => {
    const s = on({ p1: { attack: [7, 7, 7, 7, 7], attackBuffs: ['J', 'J'] } });
    const p1 = player(s, P1);
    p1.luckPrizes = [{ row: 'ATK', value: 7, card: prizeCard(s, 9) }];
    expect(attackPower(p1)).toBe((35 + 7 + 9) * 3);
  });

  it('o prêmio da Defesa soma antes do Defender e dos Q', () => {
    const s = on({ p1: { defense: [5, 5, 5, 5, 5], defenseBuffs: ['Q'] } });
    const p1 = player(s, P1);
    p1.defending = true;
    p1.luckPrizes = [{ row: 'DEF', value: 5, card: prizeCard(s, 6) }];
    expect(defensePower(p1)).toBe((25 + 5 + 6) * 2 * 2);
  });

  it('a quina desfeita devolve o prêmio ao cemitério, sem cura', () => {
    const s = on({ p1: { defense: [5, 5, 5, 5, 5], guard: 2 } });
    const p1 = player(s, P1);
    const card = prizeCard(s, 6);
    p1.luckPrizes = [{ row: 'DEF', value: 5, card }];
    p1.defenseRow.pop();
    const ev: GameEvent[] = [];
    reevaluateQuads(s, p1, ev);
    expect(s.graveyard).toContainEqual(card);
    expect(p1.luckPrizes).toEqual([]);
    expect(ev).toContainEqual({ type: 'LuckPrizeLost', player: P1, row: 'DEF', value: 5, card });
    expect(ev.some((e) => e.type === 'Healed')).toBe(false);
  });

  it('sem a chave, nada muda', () => {
    const s = setup({ config: { luckSlot: false }, p1: { attack: [7, 7, 7, 7, 7] } });
    const p1 = player(s, P1);
    p1.quinas = undefined;
    reevaluateQuads(s, p1, []);
    expect(s.luckQueue).toBeUndefined();
    expect(p1.quinas).toBeUndefined();
    expect(viewFor(s, P1).self).not.toHaveProperty('luckPrizes');
    expect(viewFor(on(), P1).self.luckPrizes).toEqual([]);
  });

  it('o prêmio de uma quina que já não existe não soma', () => {
    const s = on();
    const prizes = [{ row: 'ATK' as const, value: 7 as Rank, card: prizeCard(s, 9) }];
    expect(luckBonus(prizes, 'ATK', cards(7, 7, 7, 7))).toBe(0);
    expect(luckBonus(prizes, 'ATK', cards(7, 7, 7, 7, 7))).toBe(9);
    expect(luckBonus(undefined, 'ATK', [])).toBe(0);
  });

  it('livePrizes devolve só os prêmios da fileira cuja quina existe (os que o luckBonus soma)', () => {
    const s = on();
    const atk = { row: 'ATK' as const, value: 7 as Rank, card: prizeCard(s, 9) };
    const def = { row: 'DEF' as const, value: 7 as Rank, card: prizeCard(s, 4) };
    expect(livePrizes([atk, def], 'ATK', cards(7, 7, 7, 7, 7))).toEqual([atk]);
    expect(livePrizes([atk, def], 'ATK', cards(7, 7, 7, 7))).toEqual([]);
    expect(livePrizes(undefined, 'ATK', [])).toEqual([]);
  });

  it('a Devastação desfaz a quina e devolve o prêmio', () => {
    const s = on({ p1: { hand: ['K', 'A', 'J'] }, p2: { attack: [7, 7, 7, 7, 7] } });
    const card = prizeCard(s, 9);
    player(s, P2).luckPrizes = [{ row: 'ATK', value: 7, card }];
    const cast = act(s, P1, { type: 'DEVASTATE', kId: handId(s, P1, 'K'), aId: handId(s, P1, 'A'), xId: handId(s, P1, 'J'), row: 'ATK' });
    const r = act(cast.state, P2, { type: 'PASS' });
    expect(r.state.graveyard).toContainEqual(card);
    expect(player(r.state, P2).luckPrizes).toEqual([]);
    expect(r.events.some((e) => e.type === 'LuckPrizeLost')).toBe(true);
    expect(allCards(r.state)).toHaveLength(allCards(s).length);
  });
});

/** P1 com Ataque [7,7,7,7] e a Ressurreição válida, como em `withQuad` do Mausoléu; o resto vem do cemitério. */
function quinaByResurrection(graveyard: Setup['graveyard'], extra: Setup = {}): GameState {
  const s = on({ p1: { attack: [7, 7, 7, 7] }, graveyard, ...extra, config: { resurrectSameTurn: true } });
  player(s, P1).resurrections = [{ row: 'DEF', value: 7, formedAtRound: s.round }];
  return s;
}

const graveOf = (s: GameState, kind: 'NUM' | 'Q' | 'J', value?: Rank): string =>
  s.graveyard.find((c) => c.kind === kind && (value === undefined || (c.kind === 'NUM' && c.value === value)))!.id;

const lastOf = (events: GameEvent[]): GameEvent => events[events.length - 1] as GameEvent;

describe('Slot da Sorte: o sorteio', () => {
  it('a numérica sorteada sai do cemitério e fica presa', () => {
    const s = quinaByResurrection([7, 9]);
    const nine = graveOf(s, 'NUM', 9);
    const r = act(s, P1, { type: 'RESURRECT', cardId: graveOf(s, 'NUM', 7), row: 'ATK' });
    const p1 = player(r.state, P1);
    expect(p1.luckPrizes).toEqual([{ row: 'ATK', value: 7, card: expect.objectContaining({ id: nine }) }]);
    expect(r.state.graveyard).toEqual([]);
    expect(lastOf(r.events)).toMatchObject({ type: 'LuckSlotDrawn', player: P1, row: 'ATK', value: 7, pool: [nine] });
    expect(r.state.luckQueue).toEqual([]);
    expect(allCards(r.state)).toHaveLength(allCards(s).length);
  });

  it('sem Mausoléu, especial não entra', () => {
    const s = quinaByResurrection([7, 'Q']);
    const r = act(s, P1, { type: 'RESURRECT', cardId: graveOf(s, 'NUM', 7), row: 'ATK' });
    expect(lastOf(r.events)).toEqual({ type: 'LuckSlotEmpty', player: P1, row: 'ATK', value: 7 });
    expect(r.state.luckQueue).toEqual([]);
    expect(r.state.graveyard.map((c) => c.kind)).toEqual(['Q']);
  });

  it('com o Mausoléu do dono, especial entra; o do oponente não', () => {
    const own = quinaByResurrection([7, 'Q']);
    player(own, P1).temporaryMausoleumThroughRound = own.round;
    const q = graveOf(own, 'Q');
    const drawn = act(own, P1, { type: 'RESURRECT', cardId: graveOf(own, 'NUM', 7), row: 'ATK' });
    expect(drawn.events.find((e) => e.type === 'LuckSlotDrawn')).toMatchObject({ pool: [q] });
    expect(allCards(drawn.state)).toHaveLength(allCards(own).length);

    const theirs = quinaByResurrection([7, 'Q']);
    player(theirs, P2).temporaryMausoleumThroughRound = theirs.round;
    const empty = act(theirs, P1, { type: 'RESURRECT', cardId: graveOf(theirs, 'NUM', 7), row: 'ATK' });
    expect(lastOf(empty.events)).toMatchObject({ type: 'LuckSlotEmpty' });
  });

  it('funciona durante a trava', () => {
    const s = on({ p1: { hand: ['A'], attack: [7, 7, 7, 7] }, p2: { attack: [7] }, graveyard: [3] });
    player(s, P1).collectionBlockedThroughRound = s.round + 2;
    const r = act(s, P1, { type: 'STEAL', cardId: handId(s, P1, 'A'), targetId: player(s, P2).attackRow[0].id, row: 'ATK' });
    expect(r.events.some((e) => e.type === 'LuckSlotDrawn')).toBe(true);
    expect(player(r.state, P1).luckPrizes).toHaveLength(1);
    expect(player(r.state, P1).collectionBlockedThroughRound).toBe(s.round + 2);
  });

  it('não conta coleta', () => {
    const s = quinaByResurrection([7, 9]);
    const r = act(s, P1, { type: 'RESURRECT', cardId: graveOf(s, 'NUM', 7), row: 'ATK' });
    // A coleta do 7 conta uma; o sorteio do 9 não conta outra.
    expect(player(r.state, P1).numericResurrectionProgress ?? 0).toBe((player(s, P1).numericResurrectionProgress ?? 0) + 1);
  });

  it('S+ que forma quina sorteia depois da especial escolhida', () => {
    const s = quinaByResurrection([7, 'J']);
    s.mausoleum = { permanentOwner: P1 };
    const r = act(s, P1, {
      type: 'RESURRECT_PLUS',
      numeric: { cardId: graveOf(s, 'NUM', 7), row: 'ATK' },
      special: { cardId: graveOf(s, 'J') },
    });
    expect(player(r.state, P1).attackBuffs.map((c) => c.kind)).toEqual(['J']);
    expect(lastOf(r.events)).toEqual({ type: 'LuckSlotEmpty', player: P1, row: 'ATK', value: 7 });
  });

  it('Slot na fila com a quina desfeita é cancelado', () => {
    const s = on({ graveyard: [9] });
    s.luckQueue = [{ player: P1, row: 'ATK', value: 7 }];
    const ev: GameEvent[] = [];
    settleLuckSlots(s, ev);
    expect(ev).toEqual([]);
    expect(s.luckQueue).toEqual([]);
    expect(s.graveyard).toHaveLength(1);
  });
});

describe('Slot da Sorte: a revelação do Equipar', () => {
  const reveal = (spec: Setup): { state: GameState; events: GameEvent[] } => {
    const s = on({ round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, ...spec });
    const first = act(s, P1, { type: 'EQUIP', destinations: s.players[0].pending.map(() => 'ATK' as const) });
    return act(first.state, P2, { type: 'EQUIP', destinations: s.players[1].pending.map(() => 'ATK' as const) });
  };

  it('todos os Slots antes da Ressurreição, iniciativa primeiro', () => {
    for (const initiative of [P1, P2] as const) {
      const r = reveal({ initiative, p1: { attack: [7, 7, 7, 7], pending: [7] }, p2: { attack: [5, 5, 5, 5], pending: [5] }, graveyard: [3, 4, 6] });
      const drawn = r.events.flatMap((e) => (e.type === 'LuckSlotDrawn' ? [e.player] : []));
      expect(drawn).toEqual(initiative === P1 ? [P1, P2] : [P2, P1]);
      expect(r.state.luckQueue).toEqual([]);
      expect(r.state.graveyard).toHaveLength(1);
    }
  });

  it('o Slot sai na revelação, antes da rodada seguinte', () => {
    const s = on({ round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { attack: [7, 7, 7, 7], pending: [7] }, p2: { pending: [] }, graveyard: [9] });
    const nine = graveOf(s, 'NUM', 9);
    const r = reveal({ round: 2, p1: { attack: [7, 7, 7, 7], pending: [7] }, p2: { pending: [] }, graveyard: [9] });
    const types = r.events.map((e) => e.type);
    expect(types).not.toContain('QuadFormed');
    expect(types.indexOf('LuckSlotDrawn')).toBeGreaterThanOrEqual(0);
    expect(types.indexOf('LuckSlotDrawn')).toBeLessThan(types.indexOf('RoundStarted'));
    expect(r.events.find((e) => e.type === 'LuckSlotDrawn')).toMatchObject({ pool: [nine] });
    expect(player(r.state, P1).luckPrizes).toHaveLength(1);
  });

  it('a janela da Ressurreição fecha se o Slot levou a última numérica', () => {
    const r = reveal({ p1: { attack: [7, 7, 7], pending: [7, 7] }, p2: { pending: [] }, graveyard: [3] });
    expect(r.events.map((e) => e.type)).toContain('QuadFormed');
    expect(r.events.some((e) => e.type === 'LuckSlotDrawn')).toBe(true);
    expect(r.state.graveyard).toEqual([]);
    expect(r.state.phase.kind).not.toBe('RESURRECTION');
  });
});

describe('Slot da Sorte: a janela da Ressurreição e a ordem ATK/DEF', () => {
  it('o Slot de quem coletou leva a última numérica e a janela do outro fecha', () => {
    const s = on({ round: 2, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7] }, graveyard: [7, 9], config: { resurrectSameTurn: true } });
    s.phase = { kind: 'RESURRECTION', player: P1, next: P2 };
    player(s, P1).resurrections = [{ row: 'DEF', value: 7, formedAtRound: s.round }];
    player(s, P2).resurrections = [{ row: 'DEF', value: 4, formedAtRound: s.round }];
    const r = act(s, P1, { type: 'RESURRECT', cardId: graveOf(s, 'NUM', 7), row: 'ATK' });
    expect(r.events.some((e) => e.type === 'LuckSlotDrawn')).toBe(true);
    expect(r.state.graveyard).toEqual([]);
    expect(r.state.phase.kind).not.toBe('RESURRECTION');
  });

  /** P1 na janela da Ressurreição do Equipar, com a config de produção (`resurrectSameTurn`): a coleta do 7 forma a quina. */
  const windowQuina = (graveyard: Setup['graveyard'], extra: Setup = {}): GameState => {
    const s = on({ round: 2, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7] }, graveyard, ...extra, config: { resurrectSameTurn: true } });
    s.phase = { kind: 'RESURRECTION', player: P1, next: null };
    player(s, P1).resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
    return s;
  };

  it('na produção, a coleta na janela sorteia o Slot antes da rodada seguinte', () => {
    const s = windowQuina([7, 9]);
    const r = act(s, P1, { type: 'RESURRECT', cardId: graveOf(s, 'NUM', 7), row: 'ATK' });
    const types = r.events.map((e) => e.type);
    expect(types.indexOf('LuckSlotDrawn')).toBeGreaterThanOrEqual(0);
    expect(types.indexOf('LuckSlotDrawn')).toBeLessThan(types.indexOf('RoundStarted'));
    expect(r.state.round).toBe(3);
    checkInvariants(s, r.state, r.events);
  });

  it('na rodada 1 com o monte vazio, o Slot sorteia do cemitério antes da compra embaralhá-lo', () => {
    const s = windowQuina([7, 9], { round: 1 });
    s.graveyard.push(...s.deck.splice(0));
    const r = act(s, P1, { type: 'RESURRECT', cardId: graveOf(s, 'NUM', 7), row: 'ATK' });
    const types = r.events.map((e) => e.type);
    expect(types).not.toContain('LuckSlotEmpty');
    expect(types.indexOf('LuckSlotDrawn')).toBeGreaterThanOrEqual(0);
    expect(types.indexOf('LuckSlotDrawn')).toBeLessThan(types.indexOf('DeckReshuffled'));
    expect(player(r.state, P1).luckPrizes).toHaveLength(1);
    checkInvariants(s, r.state, r.events);
  });

  it('na produção, a S+ com K que forma a quina sorteia depois da reação e antes da rodada seguinte', () => {
    const s = windowQuina([7, 'K', 9]);
    s.mausoleum = { permanentOwner: P1 };
    const first = act(s, P1, { type: 'RESURRECT_PLUS', numeric: { cardId: graveOf(s, 'NUM', 7), row: 'ATK' }, special: { cardId: s.graveyard.find((c) => c.kind === 'K')!.id } });
    expect(first.state.phase).toMatchObject({ kind: 'REACTION', responder: P2, trigger: 'K_PLAYED' });
    const passed = act(first.state, P2, { type: 'PASS' });
    const types = passed.events.map((e) => e.type);
    expect(types.indexOf('LuckSlotDrawn')).toBeGreaterThanOrEqual(0);
    expect(types.indexOf('LuckSlotDrawn')).toBeLessThan(types.indexOf('RoundStarted'));
    expect(passed.state.round).toBe(3);
    checkInvariants(first.state, passed.state, passed.events);
  });

  it('as quinas do mesmo jogador sorteiam ATK antes de DEF', () => {
    const s = on({ round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { attack: [7, 7, 7, 7], defense: [5, 5, 5, 5], pending: [5, 7] }, p2: { pending: [] }, graveyard: [3, 4] });
    const first = act(s, P1, { type: 'EQUIP', destinations: ['DEF', 'ATK'] });
    const r = act(first.state, P2, { type: 'EQUIP', destinations: [] });
    const rows = r.events.flatMap((e) => (e.type === 'LuckSlotDrawn' ? [e.row] : []));
    expect(rows).toEqual(['ATK', 'DEF']);
  });
});

/** P1 com o Mausoléu forma a quina pela Ressurreição no próprio turno; o cemitério fica só com a especial, que o Slot sorteia. */
function specialDraw(special: 'J' | 'Q' | 'K' | 'A' | 'W', extra: Setup = {}): { before: GameState; state: GameState; events: GameEvent[] } {
  const before = quinaByResurrection([7, special], { ...extra, p1: { attack: [7, 7, 7, 7], ...extra.p1 } });
  before.mausoleum = { permanentOwner: P1 };
  const r = act(before, P1, { type: 'RESURRECT', cardId: graveOf(before, 'NUM', 7), row: 'ATK' });
  return { before, ...r };
}

const usedOf = (events: GameEvent[]): GameEvent | undefined => events.find((e) => e.type === 'LuckSpecialUsed');

describe('Slot da Sorte: a especial sorteada', () => {
  it('J com Bônus livres vai aos Bônus de Ataque sem gastar o limite da iniciativa', () => {
    const { before, state, events } = specialDraw('J');
    const p1 = player(state, P1);
    expect(p1.attackBuffs.map((c) => c.kind)).toEqual(['J']);
    expect(usedOf(events)).toEqual({ type: 'LuckSpecialUsed', player: P1, card: p1.attackBuffs[0], role: 'J', outcome: 'EQUIPPED' });
    expect(state.turnBuffs.J).toBe(false);
    expect(state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(events.some((e) => e.type === 'SpecialResurrected')).toBe(false);
    expect(allCards(state)).toHaveLength(allCards(before).length);
  });

  it('K com a Guarda cheia (4 K) volta ao cemitério: nunca 5 K', () => {
    const { state, events } = specialDraw('K', { p1: { guard: 4 } });
    expect(usedOf(events)).toMatchObject({ role: 'K', outcome: 'RETURNED' });
    expect(state.graveyard.map((c) => c.kind)).toEqual(['K']);
    expect(player(state, P1).guard).toHaveLength(4);
  });

  it('Q com 4 Q e o escudo ligado, sem alvo de Sacrifício, volta ao cemitério', () => {
    const { state, events } = specialDraw('Q', { p1: { defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true } });
    expect(usedOf(events)).toMatchObject({ role: 'Q', outcome: 'RETURNED' });
    expect(state.graveyard.map((c) => c.kind)).toEqual(['Q']);
    expect(player(state, P1).defenseBuffs).toHaveLength(4);
  });

  it('Q com 4 Q e o escudo já acabado abre a escolha, e reativar liga o escudo (regras 27)', () => {
    const { state } = specialDraw('Q', { p1: { defenseBuffs: ['Q', 'Q', 'Q', 'Q'] } });
    if (state.phase.kind !== 'LUCK_SLOT') throw new Error(state.phase.kind);
    const { card } = state.phase;
    const r = act(state, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId: card.id } });
    expect(usedOf(r.events)).toMatchObject({ role: 'Q', outcome: 'EQUIPPED' });
    expect(player(r.state, P1).absoluteDefense).toBe(true);
    expect(player(r.state, P1).defenseBuffs.at(-1)?.id).toBe(card.id);
    expect(player(r.state, P1).defenseBuffs).toHaveLength(4);
  });

  it('a quarta Q liga a Defesa Absoluta', () => {
    const { state, events } = specialDraw('Q', { p1: { defenseBuffs: ['Q', 'Q', 'Q'] } });
    expect(usedOf(events)).toMatchObject({ role: 'Q', outcome: 'EQUIPPED' });
    expect(player(state, P1).absoluteDefense).toBe(true);
    expect(events.some((e) => e.type === 'AbsoluteDefenseStarted')).toBe(true);
  });

  it('K no turno de Ataque vai à Guarda, abre a reação e o passe volta ao turno de P1', () => {
    const { before, state, events } = specialDraw('K');
    expect(player(state, P1).guard.map((c) => c.kind)).toEqual(['K']);
    expect(usedOf(events)).toMatchObject({ role: 'K', outcome: 'EQUIPPED' });
    expect(state.phase).toEqual({
      kind: 'REACTION', responder: P2, trigger: 'K_PLAYED', luckResume: { kind: 'ATTACK_MAIN', player: P1 },
    });
    expect(allCards(state)).toHaveLength(allCards(before).length);
    const passed = act(state, P2, { type: 'PASS' });
    expect(passed.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
  });

  it('K que completa a Exódia termina a partida no passe', () => {
    const { state } = specialDraw('K', { p1: { guard: 3 } });
    const passed = act(state, P2, { type: 'PASS' });
    expect(passed.state.phase).toMatchObject({ kind: 'GAME_OVER', result: { winner: P1, reason: 'EXODIA' } });
  });

  it('Ás sem alvo volta ao cemitério, sem fase nova', () => {
    const { state, events } = specialDraw('A');
    expect(usedOf(events)).toMatchObject({ role: 'A', outcome: 'RETURNED' });
    expect(state.graveyard.map((c) => c.kind)).toEqual(['A']);
    expect(state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
  });

  describe('Ás com alvo', () => {
    const drawn = () => specialDraw('A', { p2: { attack: [3], attackBuffs: ['J'] } });

    it('abre a escolha do dono, que guarda a fase a retomar', () => {
      const { before, state } = drawn();
      const ace = state.phase.kind === 'LUCK_SLOT' ? state.phase.card : undefined;
      expect(state.phase).toEqual({ kind: 'LUCK_SLOT', player: P1, card: ace, resume: { kind: 'ATTACK_MAIN', player: P1 } });
      expect(ace?.kind).toBe('A');
      expect(actingPlayers(state)).toEqual([P1]);
      expect(allCards(state)).toHaveLength(allCards(before).length);
      const choices = resurrectionAceActions(player(state, P2)).map((aceAction) => ({ type: 'USE_LUCK_SPECIAL', special: { cardId: ace!.id, aceAction } }));
      expect(legalActions(viewFor(state, P1))).toEqual(choices);
      expect(legalActions(viewFor(state, P2))).toEqual([]);
    });

    it('a Armadilha restaura a fase e destrói o alvo', () => {
      const { state } = drawn();
      const ace = (state.phase as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card;
      const target = player(state, P2).attackBuffs[0];
      const r = act(state, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId: ace.id, aceAction: { type: 'TRAP', targetId: target.id } } });
      expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
      expect(usedOf(r.events)).toEqual({ type: 'LuckSpecialUsed', player: P1, card: ace, role: 'A', outcome: 'USED' });
      expect(r.state.graveyard.map((c) => c.id)).toEqual([ace.id, target.id]);
      expect(player(r.state, P2).attackBuffs).toEqual([]);
    });

    it('recusa outra carta e o oponente', () => {
      const { state } = drawn();
      const ace = (state.phase as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card;
      const targetId = player(state, P2).attackBuffs[0].id;
      expect(actErr(state, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId: targetId, aceAction: { type: 'TRAP', targetId } } })).toBe('INVALID_CARD');
      expect(actErr(state, P2, { type: 'USE_LUCK_SPECIAL', special: { cardId: ace.id, aceAction: { type: 'TRAP', targetId } } })).toBe('NOT_YOUR_TURN');
      expect(actErr(state, P1, { type: 'END_TURN' })).toBe('WRONG_PHASE');
    });

    it('no tempo esgotado, a carta volta ao cemitério e a fase volta', () => {
      const { state } = drawn();
      const ace = (state.phase as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card;
      const r = act(state, 'system', { type: 'TIMEOUT' });
      expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
      expect(r.state.graveyard.map((c) => c.id)).toEqual([ace.id]);
      expect(r.events).toEqual([{ type: 'LuckSpecialUsed', player: P1, card: ace, role: 'A', outcome: 'RETURNED' }]);
    });
  });

  it('Selvagem abre a escolha entre J, Q e A, e não vale como K', () => {
    const { state } = specialDraw('W', { p2: { attack: [3] } });
    expect(state.phase.kind).toBe('LUCK_SLOT');
    const wild = (state.phase as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card;
    expect(wild.kind).toBe('WILD');
    const roles = legalActions(viewFor(state, P1)).map((a) => (a.type === 'USE_LUCK_SPECIAL' ? a.special.wildAs : undefined));
    expect(new Set(roles)).toEqual(new Set(['J', 'Q', 'A']));
    const asK = { type: 'USE_LUCK_SPECIAL', special: { cardId: wild.id, wildAs: 'K' } } as unknown as Action;
    expect(actErr(state, P1, asK)).toBe('INVALID_CARD');
    const asQ = act(state, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId: wild.id, wildAs: 'Q' } });
    expect(player(asQ.state, P1).defenseBuffs.map((c) => c.id)).toEqual([wild.id]);
    expect(usedOf(asQ.events)).toMatchObject({ role: 'Q', outcome: 'EQUIPPED' });
  });

  it('a janela da Ressurreição retomada sem jogada fecha sozinha', () => {
    const s = on({ round: 2, roundKind: 'EQUIP', p2: { guard: 1 }, config: { resurrectSameTurn: true } });
    s.phase = {
      kind: 'REACTION', responder: P1, trigger: 'K_PLAYED', luckResume: { kind: 'RESURRECTION', player: P1, next: null },
    };
    const r = act(s, P1, { type: 'PASS' });
    expect(r.state.phase.kind).not.toBe('RESURRECTION');
    expect(r.state.round).toBe(3);
  });
});

describe('Slot da Sorte: a especial na revelação do Equipar', () => {
  /** P1 forma a quina de 7 na revelação; com o Mausoléu dele, o cemitério só tem a especial. */
  const revealWith = (special: 'K' | 'A', extra: Setup = {}): GameState => {
    const s = on({
      round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, graveyard: [special],
      ...extra, p1: { attack: [7, 7, 7, 7], pending: [7], ...extra.p1 }, p2: { pending: [], ...extra.p2 },
    });
    s.mausoleum = { permanentOwner: P1 };
    return steps(s, [[P1, { type: 'EQUIP', destinations: ['ATK'] }], [P2, { type: 'EQUIP', destinations: [] }]]).state;
  };

  it('K: a reação volta à revelação, que termina em ORDER_CHOICE', () => {
    const paused = revealWith('K');
    expect(paused.phase).toEqual({ kind: 'REACTION', responder: P2, trigger: 'K_PLAYED', luckResume: { kind: 'EQUIP' } });
    expect(paused.pendingReveal).toEqual([]);
    const r = act(paused, P2, { type: 'PASS' });
    expect(r.state.phase).toEqual({ kind: 'ORDER_CHOICE', player: P1 });
    expect(r.state.round).toBe(3);
    expect(r.state.pendingReveal).toBeUndefined();
  });

  it('K da Exódia na revelação termina a partida e limpa a revelação suspensa (antes das regras 19)', () => {
    const r = act(revealWith('K', { p1: { guard: 3 }, config: { openingSpecials: false } }), P2, { type: 'PASS' });
    expect(r.state.phase).toMatchObject({ kind: 'GAME_OVER', result: { reason: 'EXODIA' } });
    expect(r.state.pendingReveal).toBeUndefined();
  });

  it('Ás com alvo: a escolha retoma a revelação, que termina depois', () => {
    const paused = revealWith('A', { p2: { attack: [3] } });
    expect(paused.phase).toMatchObject({ kind: 'LUCK_SLOT', player: P1, resume: { kind: 'EQUIP' } });
    const ace = (paused.phase as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card;
    const targetId = player(paused, P2).attackRow[0].id;
    const r = act(paused, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId: ace.id, aceAction: { type: 'STEAL', targetId, row: 'DEF' } } });
    expect(r.state.phase).toEqual({ kind: 'ORDER_CHOICE', player: P1 });
    expect(r.state.pendingReveal).toBeUndefined();
    expect(player(r.state, P1).defenseRow.map((c) => c.id)).toEqual([targetId]);
  });

  it('a quadra formada pelo Roubo do Ás do Slot abre a janela da Ressurreição', () => {
    // A quina de 7 nasce de uma quadra que já existia: a revelação não forma quadra e `pendingReveal` fica vazio.
    const paused = revealWith('A', { p1: { defense: [3, 3, 3] }, p2: { defense: [3] }, config: { resurrectSameTurn: true } });
    expect(paused.pendingReveal).toEqual([]);
    const ace = (paused.phase as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card;
    // Uma numérica no cemitério dá jogada à janela; entra depois do sorteio, para o pool ser só o Ás.
    paused.graveyard.push(prizeCard(paused, 9));
    const targetId = player(paused, P2).defenseRow[0].id;
    const r = act(paused, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId: ace.id, aceAction: { type: 'STEAL', targetId, row: 'DEF' } } });
    expect(r.events).toContainEqual({ type: 'QuadFormed', player: P1, quad: { row: 'DEF', value: 3 } });
    expect(r.state.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
    expect(r.state.pendingReveal).toBeUndefined();
    checkInvariants(paused, r.state, r.events);
  });

  it('a quadra do Roubo vale mesmo quando outro Slot suspende a revelação de novo', () => {
    // P1 (com a iniciativa) e P2 formam quinas de quadras que já existiam. Os dois têm o Mausoléu: o Slot de P1 sorteia o Ás, que rouba e
    // forma a quadra de 3; o de P2 sorteia esse mesmo Ás, que volta ao cemitério, e suspende de novo. A revelação termina no tempo esgotado.
    const s = on({
      round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, graveyard: ['A'],
      p1: { attack: [7, 7, 7, 7], defense: [3, 3, 3], pending: [7] }, p2: { attack: [5, 5, 5, 5], defense: [3], pending: [5] },
    });
    s.mausoleum = { permanentOwner: P1 };
    player(s, P2).temporaryMausoleumThroughRound = s.round;
    const paused = steps(s, [[P1, { type: 'EQUIP', destinations: ['ATK'] }], [P2, { type: 'EQUIP', destinations: ['ATK'] }]]).state;
    expect(paused.phase).toMatchObject({ kind: 'LUCK_SLOT', player: P1 });
    const ace = (paused.phase as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card;
    const targetId = player(paused, P2).defenseRow[0].id;
    const stolen = act(paused, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId: ace.id, aceAction: { type: 'STEAL', targetId, row: 'DEF' } } });
    expect(stolen.events.some((e) => e.type === 'QuadFormed' && e.player === P1)).toBe(true);
    expect(stolen.state.phase).toMatchObject({ kind: 'LUCK_SLOT', player: P2 });
    expect(stolen.state.pendingReveal).toEqual([P1]);
    stolen.state.graveyard.push(prizeCard(stolen.state, 9));
    const r = act(stolen.state, 'system', { type: 'TIMEOUT' });
    expect(r.state.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
    checkInvariants(stolen.state, r.state, r.events);
  });

  it('o segundo Slot sorteia no mesmo passo da escolha', () => {
    const s = on({
      round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, graveyard: ['A'],
      p1: { attack: [7, 7, 7, 7], defense: [5, 5, 5, 5], pending: [5, 7] }, p2: { pending: [], attackBuffs: ['J'] },
    });
    s.mausoleum = { permanentOwner: P1 };
    const paused = steps(s, [[P1, { type: 'EQUIP', destinations: ['DEF', 'ATK'] }], [P2, { type: 'EQUIP', destinations: [] }]]);
    expect(paused.events.filter((e) => e.type === 'LuckSlotDrawn')).toHaveLength(1);
    expect(paused.state.phase.kind).toBe('LUCK_SLOT');
    expect(paused.state.luckQueue).toEqual([{ player: P1, row: 'DEF', value: 5 }]);
    const ace = (paused.state.phase as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card;
    const targetId = player(paused.state, P2).attackBuffs[0].id;
    const r = act(paused.state, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId: ace.id, aceAction: { type: 'TRAP', targetId } } });
    expect(r.events.filter((e) => e.type === 'LuckSlotDrawn')).toMatchObject([{ row: 'DEF', value: 5 }]);
    expect(allCards(r.state)).toHaveLength(allCards(s).length);
  });
});

describe('Slot da Sorte: as invariantes nas pausas', () => {
  it('valem na escolha do Ás, na reação ao K da revelação e depois dela', () => {
    const ace = specialDraw('A', { p2: { attack: [3] } });
    expect(ace.state.phase.kind).toBe('LUCK_SLOT');
    checkInvariants(ace.before, ace.state, ace.events);

    const s = on({ round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, graveyard: ['K'], p1: { attack: [7, 7, 7, 7], pending: [7] }, p2: { pending: [] } });
    s.mausoleum = { permanentOwner: P1 };
    const paused = steps(s, [[P1, { type: 'EQUIP', destinations: ['ATK'] }], [P2, { type: 'EQUIP', destinations: [] }]]);
    expect(paused.state.pendingReveal).toEqual([]);
    checkInvariants(s, paused.state, paused.events);
    const passed = act(paused.state, P2, { type: 'PASS' });
    checkInvariants(paused.state, passed.state, passed.events);
  });

  it('a revelação suspensa abre a janela da Ressurreição de quem formou quadra', () => {
    const s = on({ round: 2, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7] }, p2: { guard: 1 }, graveyard: [3], config: { resurrectSameTurn: true } });
    player(s, P1).resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
    s.phase = { kind: 'REACTION', responder: P1, trigger: 'K_PLAYED', luckResume: { kind: 'EQUIP' } };
    s.pendingReveal = [P1];
    const r = act(s, P1, { type: 'PASS' });
    expect(r.state.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
    expect(r.state.pendingReveal).toBeUndefined();
  });
});

describe('Slot da Sorte: o Selvagem no tempo esgotado', () => {
  it('volta ao cemitério sem papel no evento, porque ninguém escolheu', () => {
    const { state } = specialDraw('W');
    const wild = (state.phase as Extract<GameState['phase'], { kind: 'LUCK_SLOT' }>).card;
    const r = act(state, 'system', { type: 'TIMEOUT' });
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(r.state.graveyard.map((c) => c.id)).toEqual([wild.id]);
    expect(r.events).toEqual([{ type: 'LuckSpecialUsed', player: P1, card: wild, outcome: 'RETURNED' }]);
    expect(r.events[0]).not.toHaveProperty('role');
  });
});

describe('Slot da Sorte: a ordem dos ramos em continueAfterReaction', () => {
  // Exódia, depois `luckResume`, depois `resurrection`. Com os dois campos na janela, a ordem decide se a retomada vai ao Slot ou à janela.
  it('com `luckResume` e `resurrection` juntos, o passe retoma a janela de P1 com a jogada que sobrou', () => {
    const s = on({
      round: 2, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7] }, graveyard: [7, 4, 'K'],
    });
    s.mausoleum = { permanentOwner: P1 };
    s.phase = { kind: 'RESURRECTION', player: P1, next: null };
    // Sem a trava de `resurrectSameTurn`, a janela segue aberta depois da coleta. Dois direitos: o 7 forma a quina e o 4, que fica no
    // cemitério (o Slot sorteia o K), dá a segunda jogada. O pool é [4, K]: que saia o K depende da semente fixa de `setup`.
    player(s, P1).resurrections = [
      { row: 'ATK', value: 7, formedAtRound: s.round },
      { row: 'DEF', value: 4, formedAtRound: s.round },
    ];
    const first = act(s, P1, { type: 'RESURRECT', cardId: graveOf(s, 'NUM', 7), row: 'ATK' });
    expect(first.events.find((e) => e.type === 'LuckSlotDrawn')).toMatchObject({ card: { kind: 'K' } });
    expect(first.state.phase).toMatchObject({ kind: 'REACTION', responder: P2, trigger: 'K_PLAYED' });
    const reaction = first.state.phase as Extract<GameState['phase'], { kind: 'REACTION' }>;
    expect(reaction.luckResume).toBeDefined();
    expect(reaction.resurrection).toBeDefined();
    const passed = act(first.state, P2, { type: 'PASS' });
    expect(passed.state.phase).toMatchObject({ kind: 'RESURRECTION', player: P1 });
    checkInvariants(first.state, passed.state, passed.events);
  });

  it('regras 19: o K do Slot que leva a Guarda a 4 na 2ª rodada trava o Juízo Final (nenhum efeito antes da 3ª)', () => {
    const s = on({ round: 2, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7], guard: 3 }, graveyard: [7, 'K'], config: { resurrectSameTurn: true } });
    s.mausoleum = { permanentOwner: P1 };
    s.phase = { kind: 'RESURRECTION', player: P1, next: null };
    player(s, P1).resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
    const first = act(s, P1, { type: 'RESURRECT', cardId: graveOf(s, 'NUM', 7), row: 'ATK' });
    expect(first.events.find((e) => e.type === 'LuckSlotDrawn')).toMatchObject({ card: { kind: 'K' } });
    expect(player(first.state, P1).guard).toHaveLength(4);
    expect(player(first.state, P1).exodiaLocked).toBe(true);
    const passed = act(first.state, P2, { type: 'PASS' });
    expect(passed.events.some((e) => e.type === 'Exodia')).toBe(false);
    expect(passed.state.phase.kind).not.toBe('GAME_OVER');
    checkInvariants(first.state, passed.state, passed.events);
  });

  it('regras 19: a Q do Slot que fecha 4 Q na 2ª rodada não liga o escudo antes da 3ª', () => {
    const s = on({ round: 2, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7], defenseBuffs: ['Q', 'Q', 'Q'] }, graveyard: [7, 'Q'], config: { resurrectSameTurn: true } });
    s.mausoleum = { permanentOwner: P1 };
    s.phase = { kind: 'RESURRECTION', player: P1, next: null };
    player(s, P1).resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
    const { state, events } = act(s, P1, { type: 'RESURRECT', cardId: graveOf(s, 'NUM', 7), row: 'ATK' });
    expect(player(state, P1).defenseBuffs).toHaveLength(4);
    // O escudo só liga depois que a 3ª rodada começa.
    const types = events.map((e) => e.type);
    const started = types.indexOf('AbsoluteDefenseStarted');
    expect(started).toBeGreaterThan(events.findIndex((e) => e.type === 'RoundStarted' && e.round === 3));
    expect(events.findIndex((e) => e.type === 'RoundStarted' && e.round === 3)).toBeGreaterThan(types.indexOf('LuckSpecialUsed'));
  });

  it('na produção (`resurrectSameTurn`), a coleta trava a janela, que espera o Slot e fecha depois do passe', () => {
    const s = on({ round: 2, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7] }, graveyard: [7, 'K'], config: { resurrectSameTurn: true } });
    s.mausoleum = { permanentOwner: P1 };
    s.phase = { kind: 'RESURRECTION', player: P1, next: null };
    player(s, P1).resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
    // O K é a única carta do pool: o sorteio não depende da semente.
    const first = act(s, P1, { type: 'RESURRECT', cardId: graveOf(s, 'NUM', 7), row: 'ATK' });
    expect(first.events.find((e) => e.type === 'LuckSlotDrawn')).toMatchObject({ card: { kind: 'K' } });
    expect(first.events.map((e) => e.type)).not.toContain('RoundStarted');
    const reaction = first.state.phase as Extract<GameState['phase'], { kind: 'REACTION' }>;
    expect(reaction.luckResume).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
    expect(reaction.resurrection).toEqual({ player: P1, next: null });
    const passed = act(first.state, P2, { type: 'PASS' });
    expect(passed.state.phase.kind).not.toBe('RESURRECTION');
    expect(passed.state.round).toBe(3);
    checkInvariants(first.state, passed.state, passed.events);
  });
});
