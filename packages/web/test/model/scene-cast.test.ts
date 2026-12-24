// As cartas de verdade das cenas raras (spec 2026-12-23-cinco-melhorias §4): de onde saem, e quando a cena fica com a letra.
import type { GameEvent, SpecialCard } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { sceneCast } from '../../src/model/scene-cast.ts';
import { viewAt } from '../fixtures.ts';

const K: SpecialCard = { id: 'k', kind: 'K', suit: 'copas' };
const WILD: SpecialCard = { id: 'w', kind: 'WILD' };
const Q: SpecialCard = { id: 'q', kind: 'Q', suit: 'paus' };
const ids = (cast: ReturnType<typeof sceneCast>) => cast && [cast.owner, ...cast.cards.map((card) => card.id)];

describe('sceneCast', () => {
  it('no Reflect jogado, as três do evento, com o Selvagem que entrou no lugar do J', () => {
    const event: GameEvent = { type: 'ReflectPlayed', player: 'p2', reflect: { k: K, j: WILD, q: Q }, against: 'ATTACK' };
    expect(ids(sceneCast(event, null, viewAt()))).toEqual(['p2', 'k', 'w', 'q']);
  });

  it('no Reflect que devolve, as que estavam na zona do dono antes do passo; sem a mesa de antes, a letra', () => {
    const before = viewAt({ opponent: { reflect: true } });
    const { k, j, q } = before.opponent.reflect!;
    const event: GameEvent = { type: 'ReflectTriggered', owner: 'p2', attacker: 'p1', damage: 20 };
    expect(ids(sceneCast(event, before, viewAt()))).toEqual(['p2', k.id, j.id, q.id]);
    expect(sceneCast(event, null, viewAt())).toBeNull();
    expect(sceneCast(event, viewAt(), viewAt())).toBeNull();
  });

  it('nos Absolutos, quatro dos bônus de quem os armou, de antes ou de depois do passo', () => {
    const four = viewAt({ self: { attackBuffs: ['J', 'J', 'WILD', 'J'] }, opponent: { defenseBuffs: ['Q', 'Q', 'Q', 'Q'] } });
    // O Ataque Absoluto gasta um J no próprio passo: valem os de antes.
    const spent = viewAt({ self: { attackBuffs: ['J', 'WILD', 'J'] } });
    expect(ids(sceneCast({ type: 'AbsoluteAttack', player: 'p1' }, four, spent))).toEqual(['p1', ...four.self.attackBuffs.map((card) => card.id)]);
    // A quarta Q arma a Defesa Absoluta no próprio passo: valem as de depois.
    const three = viewAt({ opponent: { defenseBuffs: ['Q', 'Q', 'Q'] } });
    expect(ids(sceneCast({ type: 'AbsoluteDefenseStarted', player: 'p2' }, three, four))).toEqual(['p2', ...four.opponent.defenseBuffs.map((card) => card.id)]);
    expect(sceneCast({ type: 'AbsoluteAttack', player: 'p1' }, spent, spent)).toBeNull();
  });

  it('nas outras cenas, nada', () => {
    expect(sceneCast({ type: 'Exodia', player: 'p1' }, viewAt(), viewAt())).toBeNull();
  });
});
