import type { GameEvent } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { defendingShown, DEFEND_PIN } from '../../src/model/defend-mark.ts';
import { buildTimeline, type Beat } from '../../src/model/timeline.ts';

const LIVE = { mode: 'live', reducedMotion: false, decisionPending: false, viewer: 'p1', momentsBefore: 0, ownMomentsBefore: 0 } as const;
const beatsOf = (events: GameEvent[]): Beat[] => buildTimeline(events, LIVE);
const at = (beats: Beat[], type: GameEvent['type']) => beats.findIndex((beat) => beat.event.type === type);

const DEFENDS: GameEvent = { type: 'OrderChosen', player: 'p2', first: false, defend: true, turnOrder: ['p1', 'p2'] };
const ATTACKS_FIRST: GameEvent = { type: 'OrderChosen', player: 'p2', first: true, turnOrder: ['p2', 'p1'] };
const TURN: GameEvent = { type: 'TurnStarted', player: 'p1' };
const HIT: GameEvent = { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 120, defense: 84, damage: 36 };
const DECIDED: GameEvent = { type: 'InitiativeDecided', player: 'p1', changed: true, damage: { p1: 36, p2: 0 }, streak: 1 };
const ROUND: GameEvent = { type: 'RoundStarted', round: 8, kind: 'EQUIP' };

describe('a marca de Defender que a mesa mostra num instante da linha do tempo (Defender ×2)', () => {
  it('liga na batida da escolha de quem defende, e não antes', () => {
    const beats = beatsOf([TURN, DEFENDS, TURN]);
    const chosen = at(beats, 'OrderChosen');
    expect(chosen).toBeGreaterThan(0);
    expect(defendingShown(beats, chosen - 1, 'p2', false)).toBe(false);
    expect(defendingShown(beats, chosen, 'p2', false)).toBe(true);
    expect(defendingShown(beats, beats.length - 1, 'p2', false)).toBe(true);
  });

  it('a escolha de um jogador não marca o outro, e atacar primeiro não marca ninguém', () => {
    const beats = beatsOf([DEFENDS, TURN]);
    expect(defendingShown(beats, beats.length - 1, 'p1', false)).toBe(false);
    const order = beatsOf([ATTACKS_FIRST, TURN]);
    expect(defendingShown(order, order.length - 1, 'p2', false)).toBe(false);
  });

  it('o fim da rodada desliga na batida do InitiativeDecided: até ela, quem defendia segue marcado', () => {
    const beats = beatsOf([HIT, DECIDED, ROUND]);
    const decided = at(beats, 'InitiativeDecided');
    expect(decided).toBeGreaterThan(at(beats, 'DamageDealt'));
    expect(defendingShown(beats, at(beats, 'DamageDealt'), 'p2', true)).toBe(true);
    expect(defendingShown(beats, decided - 1, 'p2', true)).toBe(true);
    expect(defendingShown(beats, decided, 'p2', true)).toBe(false);
  });

  it('sem nada que mude a marca, vale a de antes', () => {
    const beats = beatsOf([TURN, HIT]);
    expect(defendingShown(beats, beats.length - 1, 'p2', true)).toBe(true);
    expect(defendingShown(beats, beats.length - 1, 'p2', false)).toBe(false);
  });

  it('o pino entra e sai em tempos curtos, a entrada antes do número dobrar', () => {
    expect(DEFEND_PIN).toEqual({ inMs: 280, outMs: 260 });
  });
});
