// O momento do golpe (spec 2026-12-14-impacto-no-combate §0): dano em você, dano nele, a sua defesa ou o seu ataque defendido.
import type { GameEvent } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { blowOf } from '../../src/model/blow.ts';

const dealt = (attacker: 'p1' | 'p2', defender: 'p1' | 'p2', damage: number): GameEvent => ({ type: 'DamageDealt', attacker, defender, attack: 100, defense: 50, damage });

describe('blowOf: o momento do golpe para quem olha', () => {
  it('o dano das fileiras em você é "hurt", com espada e o peso do dano', () => {
    expect(blowOf(dealt('p2', 'p1', 50), 'p1')).toEqual({ kind: 'hurt', attacker: 'p2', defender: 'p1', force: 'medio', sword: true });
  });

  it('o seu dano nele é "hit"', () => {
    expect(blowOf(dealt('p1', 'p2', 120), 'p1')).toEqual({ kind: 'hit', attacker: 'p1', defender: 'p2', force: 'forte', sword: true });
  });

  it('o golpe dele zerado pela sua Defesa é "guarded", sem peso', () => {
    expect(blowOf(dealt('p2', 'p1', 0), 'p1')).toEqual({ kind: 'guarded', attacker: 'p2', defender: 'p1', force: null, sword: true });
  });

  it('o seu golpe zerado pela Defesa dele é "blocked"', () => {
    expect(blowOf(dealt('p1', 'p2', 0), 'p1')).toMatchObject({ kind: 'blocked', attacker: 'p1', defender: 'p2', force: null });
  });

  it('o Roubo com dano em você é "hurt", sem espada', () => {
    const steal: GameEvent = { type: 'StealDamage', player: 'p2', victim: 'p1', value: 30, damage: 30, blocked: false };
    expect(blowOf(steal, 'p1')).toEqual({ kind: 'hurt', attacker: 'p2', defender: 'p1', force: 'leve', sword: false });
  });

  it('o Roubo zerado não é defesa: nenhum momento (só o ataque das fileiras zerado conta)', () => {
    const steal: GameEvent = { type: 'StealDamage', player: 'p2', victim: 'p1', value: 30, damage: 0, blocked: true };
    expect(blowOf(steal, 'p1')).toBeNull();
    expect(blowOf({ ...steal, player: 'p1', victim: 'p2' }, 'p1')).toBeNull();
  });

  it('o Reflect, a cura e a declaração do ataque não são golpe', () => {
    expect(blowOf({ type: 'ReflectTriggered', owner: 'p1', attacker: 'p2', damage: 30 }, 'p1')).toBeNull();
    expect(blowOf({ type: 'AttackDeclared', player: 'p2' }, 'p1')).toBeNull();
    expect(blowOf({ type: 'Healed', player: 'p1', amount: 10, source: 'DEFENSE', card: { id: 'c1', kind: 'NUM', value: 5, suit: 'copas' } }, 'p1')).toBeNull();
  });

  it('do outro lado da mesa (o replay na perspectiva dele), os momentos se invertem', () => {
    expect(blowOf(dealt('p2', 'p1', 50), 'p2')?.kind).toBe('hit');
    expect(blowOf(dealt('p1', 'p2', 50), 'p2')?.kind).toBe('hurt');
    expect(blowOf(dealt('p2', 'p1', 0), 'p2')?.kind).toBe('blocked');
    expect(blowOf(dealt('p1', 'p2', 0), 'p2')?.kind).toBe('guarded');
  });
});
