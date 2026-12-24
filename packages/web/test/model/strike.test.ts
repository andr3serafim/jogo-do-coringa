// A carta que cruza a mesa no golpe das fileiras (spec 2026-12-23-cinco-melhorias §2): em que batida, qual carta e quando.
import type { GameEvent, NumCard, SpecialCard } from '@coringa/engine';
import { PACE_MS } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { STRIKE_MS } from '../../src/model/blow-motion.ts';
import { SCENE_MOMENTS } from '../../src/model/scene-moments.ts';
import { strikeFrames, strikeOf, strikesOf } from '../../src/model/strike.ts';
import { buildTimeline } from '../../src/model/timeline.ts';
import { viewAt } from '../fixtures.ts';

const K: SpecialCard = { id: 'k1', kind: 'K', suit: 'copas' };
const before = viewAt({ self: { attackRow: [10, 4] }, opponent: { attackRow: [9, 6], defenseRow: [3], guard: [K] } });
const front = (who: 'self' | 'opponent'): NumCard => before[who].attackRow[0]!;
const beatsOf = (...events: GameEvent[]) => buildTimeline(events, { mode: 'live', reducedMotion: false, decisionPending: false, viewer: 'p1' });
const ATTACK: GameEvent = { type: 'AttackDeclared', player: 'p1' };
const hit = (attacker: 'p1' | 'p2', damage = 20): GameEvent => ({ type: 'DamageDealt', attacker, defender: attacker === 'p1' ? 'p2' : 'p1', attack: 30, defense: 30 - damage, damage });
const broken = (player: 'p1' | 'p2'): GameEvent => ({ type: 'GuardBroken', player, cards: [K] });

describe('quem cruza a mesa, e em que batida', () => {
  it('no golpe, a primeira carta do Ataque de quem bate, dos dois lados, também no defendido', () => {
    const mine = beatsOf(ATTACK, hit('p1'));
    expect([...strikesOf(mine, before).keys()]).toEqual([mine[1]]);
    expect(strikeOf(mine, 1, before)).toMatchObject({ attacker: 'p1', defender: 'p2', card: front('self'), guard: null });
    expect(strikeOf(beatsOf(hit('p2')), 0, before)).toMatchObject({ attacker: 'p2', defender: 'p1', card: front('opponent') });
    expect(strikeOf(beatsOf(hit('p1', 0)), 0, before)).toMatchObject({ guard: null });
  });

  it('o golpe que um K segura cruza na batida em que ele quebra, e não de novo na do golpe', () => {
    const beats = beatsOf(ATTACK, broken('p2'), hit('p1', 0));
    expect(strikeOf(beats, 1, before)).toMatchObject({ attacker: 'p1', guard: 'k1', card: front('self') });
    expect(strikeOf(beats, 2, before)).toBeNull();
  });

  it('o K que quebra sem golpe das fileiras atrás (o Ataque Absoluto, o Reflect, a Armadilha) não chama a carta', () => {
    const absolute = beatsOf({ type: 'AbsoluteAttack', player: 'p1' }, broken('p2'), hit('p1'));
    expect(strikesOf(absolute, before).size).toBe(0);
    expect(strikesOf(beatsOf(broken('p1'), { type: 'ReflectTriggered', owner: 'p2', attacker: 'p1', damage: 20 }), before).size).toBe(0);
    expect(strikesOf(beatsOf(broken('p2')), before).size).toBe(0);
  });

  it('o Roubo não é golpe das fileiras; sem a mesa de antes ou sem carta na frente, nada cruza', () => {
    expect(strikesOf(beatsOf({ type: 'StealDamage', player: 'p1', victim: 'p2', value: 8, damage: 8, blocked: false }), before).size).toBe(0);
    expect(strikesOf(beatsOf(hit('p1')), null).size).toBe(0);
    expect(strikesOf(beatsOf(hit('p1')), viewAt({ self: { attackRow: [] } })).size).toBe(0);
  });
});

describe('os instantes', () => {
  it('no golpe, tudo cabe na batida dele: contato, parada, volta e assentar', () => {
    const beats = beatsOf(hit('p1'));
    expect(beats[0]!.durationMs).toBe(PACE_MS.DamageDealt);
    const { hitMs, releaseMs, backMs, endMs } = strikeOf(beats, 0, before)!;
    expect([hitMs, releaseMs, backMs, endMs]).toEqual([290, 470, 800, 1000]);
    expect(endMs).toBeLessThanOrEqual(PACE_MS.DamageDealt!);
  });

  it('na batida do K, mais curta, o contato é o mesmo e a volta encolhe para caber', () => {
    const beats = beatsOf(broken('p2'), hit('p1', 0));
    const { hitMs, releaseMs, backMs, endMs } = strikeOf(beats, 0, before)!;
    expect(hitMs).toBe(STRIKE_MS.contact);
    expect(releaseMs).toBeGreaterThan(hitMs);
    expect(backMs).toBeGreaterThan(releaseMs);
    expect(endMs).toBeCloseTo(PACE_MS.GuardBroken!, 5);
  });

  it('no golpe final, a carta bate no contato da cena, fica parada enquanto ela congela e volta dentro dela', () => {
    const beats = beatsOf(hit('p1'), { type: 'GameOver', result: { kind: 'WIN', winner: 'p1', reason: 'HP' } });
    const { contactAt, hitAt, endAt } = SCENE_MOMENTS.FINAL_BLOW;
    const strike = strikeOf(beats, 0, before)!;
    expect(beats[0]!.scene).toBe('FINAL_BLOW');
    expect([strike.hitMs, strike.releaseMs]).toEqual([contactAt, hitAt]);
    expect(strike.endMs).toBeLessThanOrEqual(endAt);
  });
});

describe('os quadros do voo', () => {
  it('sai e volta ao lugar, chega ao alvo no contato com o tamanho pedido, e só mexe no transform', () => {
    const strike = strikeOf(beatsOf(hit('p1')), 0, before)!;
    const frames = strikeFrames(strike, 300, -200, 1.5);
    expect(frames[0]).toMatchObject({ offset: 0, transform: 'translate(0.0px, 0.0px) rotate(0deg) scale(1)' });
    expect(frames.at(-1)).toMatchObject({ offset: 1, transform: 'translate(0.0px, 0.0px) rotate(0deg) scale(1)' });
    expect(frames.find((frame) => frame.offset === strike.hitMs / strike.endMs)?.transform).toBe('translate(300.0px, -200.0px) rotate(13deg) scale(1.500)');
    const offsets = frames.map((frame) => frame.offset!);
    expect([...offsets].sort((a, b) => a - b)).toEqual(offsets);
    for (const frame of frames) expect(Object.keys(frame).every((key) => ['offset', 'transform', 'easing'].includes(key))).toBe(true);
  });
});
