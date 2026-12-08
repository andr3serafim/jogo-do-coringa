// O limite da iniciativa (regra 9, decisoes.md 2026-12-01 (3) a (5)): quem tem a iniciativa fica com no máximo 1 J e 1 Q das cartas de
// cada Equipar; o segundo J (ou a segunda Q) da mesma rodada vai ao cemitério, com o evento `InitiativeCapPenalty`. O Selvagem não conta.
// A chave `initiativeFaceCap` saiu do `DEFAULT_CONFIG` com a regra 10 (decisoes.md 2026-12-01 (25)) e só roda nos replays gravados na regra 9.
import { describe, expect, it } from 'vitest';
import type { Card, GameEvent, GameState, PlayerId } from '../src/types.ts';
import { viewEvents } from '../src/view.ts';
import { P1, P2, act, player, setup, type CardSpec, type PlayerSetup } from './helpers.ts';

const kind = (spec: CardSpec) => (c: Card): boolean =>
  typeof spec === 'number' ? c.kind === 'NUM' && c.value === spec : spec === 'W' ? c.kind === 'WILD' : c.kind === spec;

interface Dealing {
  /** `undefined`: a chave fica de fora do `setup` (vale o padrão); `'replay'`: a chave some da config, como num replay antigo. */
  cap?: boolean | 'replay';
  p1?: PlayerSetup;
  deal: { p1: CardSpec[]; p2: CardSpec[] };
}

/** Fim da rodada de Ataque: o Equipar seguinte dá `deal` (uma carta por vez, a partir de P1, a iniciativa). */
function dealing({ cap, p1, deal }: Dealing): { state: GameState; events: GameEvent[] } {
  const s = setup({
    // A regra 9 foi medida com a BURN (o limite da mão de então): a ordem dos dois cortes é dela, não da compra reduzida da regra 15.
    config: { specialLimit: { max: 4, penalty: 'BURN' }, ...(typeof cap === 'boolean' ? { initiativeFaceCap: cap } : {}) },
    p1,
    turnOrder: [P1, P2],
    phase: { kind: 'ATTACK_MAIN', player: P2 },
  });
  if (cap === 'replay') delete s.config.initiativeFaceCap;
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
const ofType = <T extends GameEvent['type']>(events: GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

describe('o limite da iniciativa (regra 9)', () => {
  it('com a chave (replays da regra 9): quem tem a iniciativa fica com 1 J e 1 Q; o segundo de cada vai ao cemitério', () => {
    const r = dealing({ cap: true, deal: { p1: ['J', 'Q', 'J', 'Q'], p2: [2, 3, 4, 5] } });
    expect(r.state.initiative).toBe(P1);
    expect(kinds(r.state, P1)).toEqual(['J', 'Q']);
    expect(r.state.graveyard.map((c) => c.kind)).toEqual(['J', 'Q']);
  });

  it('o corte emite o evento, depois do CardsDealt de quem tem a iniciativa', () => {
    const r = dealing({ cap: true, deal: { p1: ['J', 'Q', 'J', 'Q'], p2: [2, 3, 4, 5] } });
    const dealt = r.events.findIndex((e) => e.type === 'CardsDealt' && e.player === P1);
    const cut = r.events.findIndex((e) => e.type === 'InitiativeCapPenalty');
    expect(dealt).toBeGreaterThanOrEqual(0);
    expect(cut).toBeGreaterThan(dealt);
    const [event] = ofType(r.events, 'InitiativeCapPenalty');
    expect(event?.player).toBe(P1);
    expect(event?.cards.map((c) => c.kind)).toEqual(['J', 'Q']);
    expect(event?.cards.map((c) => c.id)).toEqual(r.state.graveyard.map((c) => c.id));
  });

  it('o Selvagem não conta, e o outro jogador não tem limite', () => {
    const r = dealing({ cap: true, deal: { p1: ['J', 'W', 'W', 6], p2: ['J', 'J', 'Q', 'Q'] } });
    expect(kinds(r.state, P1)).toEqual(['J', 'WILD', 'WILD']);
    expect(kinds(r.state, P2)).toEqual(['J', 'J', 'Q', 'Q']);
    expect(r.state.graveyard).toEqual([]);
    expect(ofType(r.events, 'InitiativeCapPenalty')).toEqual([]);
  });

  it('a mão cheia recebendo J, J: o 1º é queimado pelo limite da mão, o 2º é cortado pelo da iniciativa', () => {
    const r = dealing({ cap: true, p1: { hand: ['K', 'K', 'A', 'A'] }, deal: { p1: ['J', 'J', 6, 7], p2: [2, 3, 4, 5] } });
    expect(kinds(r.state, P1)).toEqual(['K', 'K', 'A', 'A']);
    expect(r.state.graveyard.map((c) => c.kind)).toEqual(['J', 'J']);
    const cut = r.events.findIndex((e) => e.type === 'InitiativeCapPenalty');
    const burn = r.events.findIndex((e) => e.type === 'HandLimitPenalty');
    expect(cut).toBeGreaterThanOrEqual(0);
    expect(burn).toBeGreaterThan(cut);
    const [cutEvent] = ofType(r.events, 'InitiativeCapPenalty');
    const [burnEvent] = ofType(r.events, 'HandLimitPenalty');
    const dealtJ = ofType(r.events, 'CardsDealt')
      .find((e) => e.player === P1)!
      .cards!.filter((c) => c.kind === 'J');
    expect(burnEvent?.cards.map((c) => c.id)).toEqual([dealtJ[0]!.id]);
    expect(cutEvent?.cards.map((c) => c.id)).toEqual([dealtJ[1]!.id]);
  });

  it('o oponente vê o corte (o cemitério é público)', () => {
    const r = dealing({ cap: true, deal: { p1: ['J', 'Q', 'J', 5], p2: [2, 3, 4, 6] } });
    const seen = ofType(viewEvents(r.events, P2), 'InitiativeCapPenalty');
    expect(seen).toHaveLength(1);
    expect(seen[0]?.player).toBe(P1);
    expect(seen[0]?.cards.map((c) => c.kind)).toEqual(['J']);
  });

  it('com initiativeFaceCap: false, tudo vai à mão', () => {
    const r = dealing({ cap: false, deal: { p1: ['J', 'Q', 'J', 'Q'], p2: [2, 3, 4, 5] } });
    expect(kinds(r.state, P1)).toEqual(['J', 'Q', 'J', 'Q']);
    expect(r.state.graveyard).toEqual([]);
  });

  it('um replay gravado sem a chave (antes da regra 9) roda sem o corte', () => {
    const r = dealing({ cap: 'replay', deal: { p1: ['J', 'Q', 'J', 'Q'], p2: [2, 3, 4, 5] } });
    expect(kinds(r.state, P1)).toEqual(['J', 'Q', 'J', 'Q']);
    expect(r.state.graveyard).toEqual([]);
  });
});
