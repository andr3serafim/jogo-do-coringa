import { describe, expect, it } from 'vitest';
import { attackPower, defensePower } from '../src/combat.ts';
import { luckBonus, quinaValues, settleLuckSlots } from '../src/luck-slot.ts';
import { reevaluateQuads } from '../src/quads.ts';
import type { GameEvent, GameState, NumCard, Rank } from '../src/types.ts';
import { viewFor } from '../src/view.ts';
import { act, allCards, handId, P1, P2, player, setup, type Setup } from './helpers.ts';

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
    expect(lastOf(drawn.events)).toMatchObject({ type: 'LuckSlotDrawn', pool: [q] });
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

  it('as quinas do mesmo jogador sorteiam ATK antes de DEF', () => {
    const s = on({ round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { attack: [7, 7, 7, 7], defense: [5, 5, 5, 5], pending: [5, 7] }, p2: { pending: [] }, graveyard: [3, 4] });
    const first = act(s, P1, { type: 'EQUIP', destinations: ['DEF', 'ATK'] });
    const r = act(first.state, P2, { type: 'EQUIP', destinations: [] });
    const rows = r.events.flatMap((e) => (e.type === 'LuckSlotDrawn' ? [e.row] : []));
    expect(rows).toEqual(['ATK', 'DEF']);
  });
});
