// A variante medida de decisoes.md 2026-11-30 (7): quem tem a iniciativa fica com no máximo 1 J e 1 Q das cartas de cada Equipar; o
// segundo J (ou a segunda Q) da mesma rodada vai ao cemitério. O Selvagem não conta. Só a medição a liga (`initiativeFaceCap`): sem a
// chave, a regra de hoje.
import { describe, expect, it } from 'vitest';
import type { Card, GameEvent, GameState, PlayerId } from '../src/types.ts';
import { P1, P2, act, player, setup, type CardSpec } from './helpers.ts';

const kind = (spec: CardSpec) => (c: Card): boolean =>
  typeof spec === 'number' ? c.kind === 'NUM' && c.value === spec : spec === 'W' ? c.kind === 'WILD' : c.kind === spec;

/** Fim da rodada de Ataque: o Equipar seguinte dá `deal` (uma carta por vez, a partir de P1, a iniciativa). */
function dealing(cap: boolean | undefined, deal: { p1: CardSpec[]; p2: CardSpec[] }): { state: GameState; events: GameEvent[] } {
  const s = setup({ config: { initiativeFaceCap: cap }, turnOrder: [P1, P2], phase: { kind: 'ATTACK_MAIN', player: P2 } });
  const top: Card[] = [];
  for (let i = 0; i < 4; i += 1) {
    for (const spec of [deal.p1[i], deal.p2[i]]) {
      const index = s.deck.findIndex(kind(spec!));
      top.push(s.deck.splice(index, 1)[0]!);
    }
  }
  s.deck.unshift(...top);
  return act(s, P2, { type: 'END_TURN' });
}

const kinds = (s: GameState, who: PlayerId): string[] => player(s, who).hand.map((c) => c.kind);

describe('initiativeFaceCap (medição)', () => {
  it('quem tem a iniciativa fica com 1 J e 1 Q; o segundo de cada vai ao cemitério', () => {
    const r = dealing(true, { p1: ['J', 'Q', 'J', 'Q'], p2: [2, 3, 4, 5] });
    expect(r.state.initiative).toBe(P1);
    expect(kinds(r.state, P1)).toEqual(['J', 'Q']);
    expect(r.state.graveyard.map((c) => c.kind)).toEqual(['J', 'Q']);
  });

  it('o Selvagem não conta, e o outro jogador não tem limite', () => {
    const r = dealing(true, { p1: ['J', 'W', 'W', 6], p2: ['J', 'J', 'Q', 'Q'] });
    expect(kinds(r.state, P1)).toEqual(['J', 'WILD', 'WILD']);
    expect(kinds(r.state, P2)).toEqual(['J', 'J', 'Q', 'Q']);
    expect(r.state.graveyard).toEqual([]);
  });

  it('sem a chave, a regra de hoje: tudo vai à mão', () => {
    const r = dealing(undefined, { p1: ['J', 'Q', 'J', 'Q'], p2: [2, 3, 4, 5] });
    expect(kinds(r.state, P1)).toEqual(['J', 'Q', 'J', 'Q']);
    expect(r.state.graveyard).toEqual([]);
  });
});
