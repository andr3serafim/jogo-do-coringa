// O placar no tempo do golpe (spec 2026-12-23-cinco-melhorias §3): os totais param nos números da conta, e a rodada nova espera a faixa dela.
import type { GameEvent } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { damageBeatIndex } from '../../src/model/effects.ts';
import { accountOf, plateAt, totalsAt } from '../../src/model/scoreboard.ts';
import { buildTimeline, type Beat } from '../../src/model/timeline.ts';
import { viewAt, type ViewSpec } from '../fixtures.ts';

const ATTACK: GameEvent = { type: 'AttackDeclared', player: 'p1' };
const HIT = { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 90, defense: 36, damage: 54 } as const satisfies GameEvent;
const STEAL: GameEvent = { type: 'StealDamage', player: 'p1', victim: 'p2', value: 9, damage: 9, blocked: false };
const out = (player: 'p1' | 'p2', row: 'ATK' | 'DEF', id: string): GameEvent => ({ type: 'CardsRemovedFromRow', player, row, cards: [{ id, kind: 'NUM', value: 9, suit: 'paus' }] });
const EXITS = [out('p1', 'ATK', 'a'), out('p2', 'DEF', 'b')];
const TURN: GameEvent = { type: 'TurnStarted', player: 'p2' };
const WIN: GameEvent = { type: 'GameOver', result: { kind: 'WIN', winner: 'p1', reason: 'HP' } };
const beatsOf = (events: GameEvent[], reducedMotion = false) => buildTimeline(events, { mode: 'live', reducedMotion, decisionPending: false, viewer: 'p1' });
const totals = (beats: Beat[]) => beats.map((_, index) => totalsAt(beats, index, damageBeatIndex(beats)));

describe('os totais das fileiras', () => {
  it('param na conta até o golpe acabar, contam enquanto as cartas gastas saem, e assentam', () => {
    const beats = beatsOf([ATTACK, HIT, ...EXITS, TURN]);
    const seen = totals(beats);
    expect(seen.map(({ phase }) => phase)).toEqual(['hold', 'hold', 'count', 'count', 'idle']);
    expect(seen.map(({ blow }) => blow)).toEqual([HIT, HIT, null, null, null]);
    // Uma contagem só, do tamanho das duas saídas.
    expect(seen[2]!.ms).toBe(beats[2]!.durationMs + beats[3]!.durationMs);
    expect(seen[3]!.ms).toBe(seen[2]!.ms);
  });

  it('sem carta saindo (a Defesa vazia, o golpe final), o valor novo vale assim que o golpe acaba', () => {
    const kept: GameEvent = { type: 'RowCardKept', player: 'p1', row: 'ATK', card: { id: 'a', kind: 'NUM', value: 9, suit: 'paus' }, reason: 'EMPTY_DEFENSE' };
    expect(totals(beatsOf([ATTACK, HIT, kept, TURN])).map(({ phase }) => phase)).toEqual(['hold', 'hold', 'idle', 'idle']);
    expect(totals(beatsOf([ATTACK, HIT, WIN])).map(({ phase }) => phase)).toEqual(['hold', 'hold', 'idle']);
  });

  it('no Ataque Absoluto, param na conta durante a cena inteira', () => {
    const beats = beatsOf([{ type: 'AbsoluteAttack', player: 'p1' }, HIT, ...EXITS, TURN]);
    expect(beats[1]!.absorbed).toBeTruthy();
    expect(totals(beats).map(({ phase, blow }) => [phase, blow !== null])).toEqual([['hold', true], ['hold', true], ['count', false], ['count', false], ['idle', false]]);
  });

  it('o Roubo conta na batida dele, como antes; sem dano, nada espera', () => {
    const beats = beatsOf([STEAL, TURN]);
    expect(totals(beats)).toEqual([{ phase: 'count', ms: beats[0]!.durationMs, blow: null }, { phase: 'idle', ms: 0, blow: null }]);
    expect(totals(beatsOf([TURN]))[0]!.phase).toBe('idle');
  });

  it('só o Ataque de quem bate e a Defesa de quem apanha entram na conta', () => {
    expect([accountOf(HIT, 'p1', 'ATK'), accountOf(HIT, 'p2', 'DEF'), accountOf(HIT, 'p1', 'DEF'), accountOf(HIT, 'p2', 'ATK'), accountOf(null, 'p1', 'ATK')]).toEqual([90, 36, null, null, null]);
  });
});

describe('a placa do meio', () => {
  const sides = (mine: number, theirs: number): Pick<ViewSpec, 'self' | 'opponent'> => ({ self: { damageThisRound: mine }, opponent: { damageThisRound: theirs } });
  const before = viewAt({ round: 7, phase: 'ATTACK', ...sides(12, 30) });
  const plates = (beats: Beat[], view = before, was = before) =>
    beats.map((_, index) => {
      const plate = plateAt(beats, index, was, view);
      return plate && [plate.round, plate.roundKind, plate.phase.kind, plate.self.damageThisRound, plate.opponent.damageThisRound];
    });

  it('no golpe que segue na mesma rodada, o dano da rodada só entra quando ele acaba', () => {
    const after = viewAt({ round: 7, phase: 'WAITING', ...sides(66, 30) });
    expect(plates(beatsOf([ATTACK, HIT, ...EXITS, TURN]), after)).toEqual([[7, 'ATTACK', 'ATTACK_MAIN', 12, 30], [7, 'ATTACK', 'ATTACK_MAIN', 12, 30], null, null, null]);
  });

  it('no último golpe da rodada, a rodada nova só entra com a faixa dela, e entre os dois o dano final aparece', () => {
    const next = viewAt({ round: 8, phase: { kind: 'EQUIP' }, lastInitiative: { holder: 'self', changed: true, self: 66, opponent: 30 } });
    const decided: GameEvent = { type: 'InitiativeDecided', player: 'p1', changed: true, damage: { p1: 66, p2: 30 }, streak: 1 };
    const round: GameEvent = { type: 'RoundStarted', round: 8, kind: 'EQUIP' };
    const beats = beatsOf([HIT, ...EXITS, decided, round]);
    const start = beats.findIndex(({ event }) => event.type === 'RoundStarted');
    const seen = plates(beats, next);
    expect(seen[0]).toEqual([7, 'ATTACK', 'ATTACK_MAIN', 12, 30]);
    expect(seen.slice(1, start).every((plate) => JSON.stringify(plate) === JSON.stringify([7, 'ATTACK', 'ATTACK_MAIN', 66, 30]))).toBe(true);
    expect(start).toBeGreaterThan(1);
    expect(seen[start]).toBeNull();
  });

  it.each<[string, GameEvent]>([
    ['no golpe final', HIT],
    ['no Reflect que mata', { type: 'ReflectTriggered', owner: 'p1', attacker: 'p2', damage: 54 }],
    ['no Roubo que mata', STEAL],
    ['no Juízo Final', { type: 'Exodia', player: 'p1' }],
  ])('%s, a fase "Fim" e o dano da rodada esperam ele acabar', (_, last) => {
    const over = viewAt({ round: 7, phase: { kind: 'GAME_OVER', result: { kind: 'WIN', winner: 'p1', reason: 'HP' } }, ...sides(66, 30) });
    expect(plates(beatsOf([last, WIN]), over)).toEqual([[7, 'ATTACK', 'ATTACK_MAIN', 12, 30], null]);
  });

  it('a rodada que acaba sem golpe também espera a faixa; no Equipar, a fase é a de antes', () => {
    const equip = viewAt({ round: 6, phase: { kind: 'EQUIP' } });
    const attack = viewAt({ round: 7 });
    const beats = beatsOf([{ type: 'RoundStarted', round: 7, kind: 'ATTACK' }, TURN]);
    expect(plates([{ ...beats[1]! }, ...beats], attack, equip)).toEqual([[6, 'EQUIP', 'EQUIP', 0, 0], null, null]);
  });

  it('a mesa de outra partida (a rodada volta) não segura nada', () => {
    expect(plates(beatsOf([HIT]), viewAt({ round: 1 }))).toEqual([null]);
  });
});
