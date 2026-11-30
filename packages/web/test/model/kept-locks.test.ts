// O cadeado da carta que fica (regra 8, decisoes.md 2026-11-30 (1) e (3)): liga no `RowCardKept` e some quando o turno seguinte acaba.
// Puro: sai dos eventos e da `view`.
import type { GameEvent, NumCard, PlayerView } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { keptLocksAfter, NO_KEPT, type KeptLocks } from '../../src/model/kept-locks.ts';
import { scenarioAt } from '../fixtures.ts';

const num = (id: string): NumCard => ({ id, kind: 'NUM', value: 5, suit: 'copas' });
/** A frente do Ataque do oponente (p2) e a da sua Defesa (p1), como o `scenarioAt` as chama. */
const ATK2 = 'x-p2-ATK-0';
const DEF1 = 'x-p1-DEF-0';
const keptAtk: GameEvent = { type: 'RowCardKept', player: 'p2', row: 'ATK', card: num(ATK2), reason: 'EMPTY_DEFENSE' };
const keptDef: GameEvent = { type: 'RowCardKept', player: 'p1', row: 'DEF', card: num(DEF1), reason: 'NO_ATTACK' };
const turn = (player: 'p1' | 'p2'): GameEvent => ({ type: 'TurnStarted', player });
const initiative: GameEvent = { type: 'InitiativeDecided', player: 'p1', changed: false, damage: { p1: 0, p2: 0 }, streak: 1 };

/** A mesa com o 5 na frente do Ataque do oponente e da sua Defesa (as cartas dos cadeados), menos o que o teste mudar. */
const view = (spec: { self?: object; opponent?: object } = {}): PlayerView =>
  scenarioAt({
    self: { attackRow: [], defenseRow: [5], ...spec.self },
    opponent: { attackRow: [5], defenseRow: [], ...spec.opponent },
  } as Parameters<typeof scenarioAt>[0]).view;

const step = (before: KeptLocks, events: GameEvent[], v = view(), resync = false): KeptLocks => keptLocksAfter(before, { events, view: v, resync });
const ids = (locks: KeptLocks): string[] => [...locks.keys()];

describe('keptLocksAfter', () => {
  it('o RowCardKept liga o cadeado da carta, com o motivo, a fileira e o dono', () => {
    const locks = step(NO_KEPT, [keptAtk]);
    expect(locks.get(ATK2)).toEqual({ cardId: ATK2, player: 'p2', row: 'ATK', reason: 'EMPTY_DEFENSE', started: false });
  });

  it('turno do meio da rodada: liga, o turno seguinte começa no mesmo lote, e o fim da rodada o tira', () => {
    const after = step(NO_KEPT, [keptAtk, turn('p1')]);
    expect(after.get(ATK2)?.started).toBe(true);
    expect(ids(step(after, [initiative]))).toEqual([]);
  });

  it('último turno da rodada: o fim da rodada não o tira; passa o Equipar e sai no fim do turno seguinte', () => {
    let locks = step(NO_KEPT, [keptDef, initiative, { type: 'RoundStarted', round: 5, kind: 'EQUIP' }]);
    expect(ids(locks)).toEqual([DEF1]);
    locks = step(locks, [{ type: 'RoundStarted', round: 6, kind: 'ATTACK' }, turn('p2')]);
    expect(locks.get(DEF1)?.started).toBe(true);
    expect(ids(step(locks, [turn('p1')]))).toEqual([]);
  });

  it('a carta que fica de novo religa o cadeado e recomeça a contagem', () => {
    const started = step(NO_KEPT, [keptDef, turn('p2')]);
    const again = step(started, [keptDef, turn('p1')]);
    expect(again.get(DEF1)?.started).toBe(true);
    expect(ids(step(started, [keptDef]))).toEqual([DEF1]);
    expect(step(started, [keptDef]).get(DEF1)?.started).toBe(false);
  });

  it('a carta que sai da fileira dele leva o cadeado (Roubo, Devastação, a frente que saiu)', () => {
    const locks = step(NO_KEPT, [keptAtk]);
    expect(ids(step(locks, [], view({ opponent: { attackRow: [] } })))).toEqual([]);
    // O Roubo: a carta vai para a fileira de outro; o id não está mais no Ataque do oponente.
    expect(ids(step(locks, [], view({ opponent: { attackRow: [], defenseRow: [5] } })))).toEqual([]);
  });

  it('o GameOver tira todos', () => {
    const locks = step(NO_KEPT, [keptAtk, keptDef]);
    expect(ids(step(locks, [{ type: 'GameOver', result: { kind: 'WIN', winner: 'p1', reason: 'HP' } }]))).toEqual([]);
  });

  it('o resync zera: os TurnStarted perdidos não chegam, e um cadeado velho mentiria', () => {
    const locks = step(NO_KEPT, [keptAtk]);
    expect(step(locks, [], view(), true)).toBe(NO_KEPT);
  });

  it('nada mudou: devolve o mesmo mapa', () => {
    const locks = step(NO_KEPT, [keptAtk]);
    expect(step(locks, [{ type: 'AttackDeclared', player: 'p1' }])).toBe(locks);
    expect(step(NO_KEPT, [])).toBe(NO_KEPT);
  });
});
