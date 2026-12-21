// O balão "está pensando" (2026-12-21): só quando a decisão pendente é do oponente.
import { describe, expect, it } from 'vitest';
import { opponentDeciding } from '../../src/model/thinking.ts';
import { scenarioAt, type ViewSpec } from '../fixtures.ts';

const BASE: ViewSpec = { self: { attackRow: [5], defenseRow: [3] }, opponent: { attackRow: [4], defenseRow: [6] } };
const deciding = (spec: ViewSpec): boolean => opponentDeciding(scenarioAt({ ...BASE, ...spec }).view);

describe('opponentDeciding', () => {
  it('no Equipar: enquanto ele tem numéricas por montar e não confirmou', () => {
    expect(deciding({ phase: { kind: 'EQUIP' }, opponent: { ...BASE.opponent, pending: [5, 2] } })).toBe(true);
    expect(deciding({ phase: { kind: 'EQUIP' }, opponent: { ...BASE.opponent, pending: [5, 2], equipSubmitted: true } })).toBe(false);
    expect(deciding({ phase: { kind: 'EQUIP' }, opponent: { ...BASE.opponent, pending: [] } })).toBe(false);
  });

  it('na vez, na reação, na ordem e na Ressurreição dele, sim; nas suas, não', () => {
    expect(deciding({ phase: { kind: 'ATTACK_MAIN', player: 'p2' } })).toBe(true);
    expect(deciding({ phase: { kind: 'ATTACK_MAIN', player: 'p1' } })).toBe(false);
    expect(deciding({ phase: { kind: 'ORDER_CHOICE', player: 'p2' } })).toBe(true);
    expect(deciding({ phase: { kind: 'ORDER_CHOICE', player: 'p1' } })).toBe(false);
    expect(deciding({ phase: { kind: 'RESURRECTION', player: 'p2', next: null } })).toBe(true);
    expect(deciding({ phase: { kind: 'RESURRECTION', player: 'p1', next: null } })).toBe(false);
  });

  it('na janela de reação, quem responde; no Slot da Sorte, o dono', () => {
    expect(deciding({ phase: { kind: 'REACTION', responder: 'p2', trigger: 'ATTACK' } })).toBe(true);
    expect(deciding({ phase: { kind: 'REACTION', responder: 'p1', trigger: 'ATTACK' } })).toBe(false);
    const card = { id: 'luck-a', kind: 'A', suit: 'copas' } as const;
    const resume = { kind: 'EQUIP' } as const;
    expect(deciding({ phase: { kind: 'LUCK_SLOT', player: 'p2', card, resume } })).toBe(true);
    expect(deciding({ phase: { kind: 'LUCK_SLOT', player: 'p1', card, resume } })).toBe(false);
  });
});
