import { describe, expect, it } from 'vitest';
import { attackPower, defensePower } from '../src/combat.ts';
import { luckBonus, quinaValues } from '../src/luck-slot.ts';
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
