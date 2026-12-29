// Regras 16 (autor, 2026-12-08; spec 2026-12-08-reflect-quebra-q-e-defender-design.md): no ataque refletido, todas as Q de quem atacou
// quebram, sempre; a Guarda dele funciona como no ataque normal (1 K segura o dano e quebra; o Ataque Absoluto quebra todos os K e o
// dano passa). A conta continua ATK − DEF base. Sob o escudo da Defesa Absoluta, nada muda.
import { describe, expect, it } from 'vitest';
import { previewBetween } from '../src/preview.ts';
import type { Action, GameEvent, GameState } from '../src/types.ts';
import { P1, P2, act, handId, player, setup, type PlayerSetup } from './helpers.ts';

const ON = { reflectBreaksDefenseBuffs: true };

const reflectOf = (s: GameState, id: string): Action => ({
  type: 'REFLECT',
  kId: handId(s, id, 'K'),
  jId: handId(s, id, 'J'),
  qId: handId(s, id, 'Q'),
});

/** P2 ataca, P1 reflete e P2 passa: o golpe refletido resolve. */
function reflected(p2: PlayerSetup, config: object = ON): { state: GameState; events: GameEvent[] } {
  const s = setup({
    config,
    p1: { hand: ['K', 'J', 'Q'] },
    p2,
    turnOrder: [P2, P1],
    phase: { kind: 'ATTACK_MAIN', player: P2 },
  });
  const attacked = act(s, P2, { type: 'DECLARE_ATTACK' }).state;
  const cast = act(attacked, P1, reflectOf(attacked, P1)).state;
  return act(cast, P2, { type: 'PASS' });
}

/** O exemplo da spec: ATK 28 contra a DEF base 12, 2 Q e `guard` K. */
const example = (guard: number): PlayerSetup => ({
  attack: [8, 6],
  attackBuffs: ['J'],
  defense: [5, 4, 3],
  defenseBuffs: ['Q', 'Q'],
  guard,
});

const of = (events: GameEvent[], type: GameEvent['type']) => events.filter((e) => e.type === type);

describe('o Reflect quebra os Q (regras 16)', () => {
  it('as Q quebram e 1 K segura o dano devolvido', () => {
    const r = reflected(example(1));
    expect(r.events).toContainEqual({ type: 'DefenseBuffsBroken', player: P2, cards: expect.any(Array) });
    expect(of(r.events, 'DefenseBuffsBroken')[0]).toMatchObject({ cards: { length: 2 } });
    expect(of(r.events, 'GuardBroken')).toEqual([expect.objectContaining({ player: P2, cards: expect.objectContaining({ length: 1 }) })]);
    expect(r.events).toContainEqual({ type: 'ReflectTriggered', owner: P1, attacker: P2, damage: 0 });
    expect(player(r.state, P2).hp).toBe(100);
    expect(player(r.state, P2).defenseBuffs).toHaveLength(0);
    expect(player(r.state, P2).guard).toHaveLength(0);
  });

  it('sem K, leva o dano e perde as Q', () => {
    const r = reflected(example(0));
    expect(r.events).toContainEqual({ type: 'ReflectTriggered', owner: P1, attacker: P2, damage: 16 });
    expect(player(r.state, P2).hp).toBe(84);
    expect(player(r.state, P2).defenseBuffs).toHaveLength(0);
    expect(of(r.events, 'GuardBroken')).toHaveLength(0);
  });

  it('com 2 K, só 1 quebra', () => {
    const r = reflected(example(2));
    expect(player(r.state, P2).guard).toHaveLength(1);
    expect(player(r.state, P2).hp).toBe(100);
  });

  it('dano devolvido 0: as Q quebram, nenhum K', () => {
    const r = reflected({ attack: [2], defense: [9], defenseBuffs: ['Q'], guard: 1 });
    expect(r.events).toContainEqual({ type: 'ReflectTriggered', owner: P1, attacker: P2, damage: 0 });
    expect(player(r.state, P2).defenseBuffs).toHaveLength(0);
    expect(player(r.state, P2).guard).toHaveLength(1);
    expect(of(r.events, 'GuardBroken')).toHaveLength(0);
  });

  it('o Ataque Absoluto fura todos os K', () => {
    // ATK (10 + 10) × 5 = 100 contra a DEF base 5: volta 95.
    const r = reflected({ attack: [10, 10], attackBuffs: ['J', 'J', 'J', 'J'], defense: [5], defenseBuffs: ['Q'], guard: 2, hp: 200 });
    expect(r.events).toContainEqual({ type: 'ReflectTriggered', owner: P1, attacker: P2, damage: 95 });
    expect(player(r.state, P2).hp).toBe(105);
    expect(player(r.state, P2).guard).toHaveLength(0);
    expect(player(r.state, P2).defenseBuffs).toHaveLength(0);
    // Regras 27: nenhum J sai, e o Absoluto fica usado.
    expect(of(r.events, 'BuffRemoved')).toEqual([]);
    expect(player(r.state, P2).absoluteSpent).toBe(true);
  });

  it('absoluto com dano 0: os K quebram todos, as Q também, e o Absoluto é gasto', () => {
    // ATK 2 × 5 = 10 contra a DEF base 10: volta 0.
    const r = reflected({ attack: [2], attackBuffs: ['J', 'J', 'J', 'J'], defense: [10], defenseBuffs: ['Q'], guard: 2 });
    expect(r.events).toContainEqual({ type: 'ReflectTriggered', owner: P1, attacker: P2, damage: 0 });
    expect(player(r.state, P2).guard).toHaveLength(0);
    expect(player(r.state, P2).defenseBuffs).toHaveLength(0);
    expect(of(r.events, 'LifeStealReady')).toEqual([{ type: 'LifeStealReady', player: P2 }]);
  });

  it('sob o escudo da Defesa Absoluta, nada quebra e nada volta', () => {
    const r = reflected({ attack: [10, 10], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true, guard: 2 });
    expect(r.events).toContainEqual({ type: 'ReflectTriggered', owner: P1, attacker: P2, damage: 0 });
    expect(player(r.state, P2).guard).toHaveLength(2);
    expect(player(r.state, P2).defenseBuffs).toHaveLength(4);
    expect(of(r.events, 'DefenseBuffsBroken')).toHaveLength(0);
  });

  it('a prévia faz a mesma conta do motor', () => {
    const s = setup({ config: ON, p1: { reflect: true }, p2: example(1) });
    const p = previewBetween(player(s, P2), player(s, P1), s.config);
    expect(p.outcome).toBe('REFLECTED');
    expect(p.reflected).toBe(0);
    expect(p.breaks).toEqual({ defenderGuard: 0, attackerGuard: 1, attackerDefenseBuffs: 2 });
  });

  it('sem a chave, a regra 7: todos os K quebram e as Q ficam', () => {
    const r = reflected(example(2), { reflectBreaksDefenseBuffs: false });
    expect(r.events).toContainEqual({ type: 'ReflectTriggered', owner: P1, attacker: P2, damage: 16 });
    expect(player(r.state, P2).guard).toHaveLength(0);
    expect(player(r.state, P2).defenseBuffs).toHaveLength(2);
    expect(of(r.events, 'DefenseBuffsBroken')).toHaveLength(0);
  });
});
