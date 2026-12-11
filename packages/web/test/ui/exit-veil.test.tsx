// O véu escuro que destaca a saída da fileira (spec 2026-12-11 §Saída): a mesa escurece enquanto a carta vai ao cemitério, com um furo
// claro na lápide. O véu é troca claro ↔ escuro: passa pela trava de flash do palco e, com movimento reduzido, não sobe.
import type { GameEvent, NumCard } from '@coringa/engine';
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROW_EXIT } from '../../src/model/table-motion.ts';
import { advance, banner, cleanup, curtainState, emit, expectFlashSafe, mount, stage, THEIRS, TURN, watchMany } from './anim-harness.tsx';
import type { ViewSpec } from '../fixtures.ts';

const realRect = Element.prototype.getBoundingClientRect;

beforeEach(() => {
  HTMLElement.prototype.animate = function () {
    return { cancel() {}, finished: Promise.resolve() } as unknown as Animation;
  } as HTMLElement['animate'];
  // A lápide medida num lugar conhecido: o furo do véu fica no centro dela.
  Element.prototype.getBoundingClientRect = function (this: Element) {
    if (this.hasAttribute('data-cemiterio')) return DOMRect.fromRect({ x: 100, y: 300, width: 60, height: 80 });
    return realRect.call(this);
  };
});
afterEach(() => {
  delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  Element.prototype.getBoundingClientRect = realRect;
  cleanup();
});

const veil = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-veu-saida]');
const veilUp = (container: HTMLElement) => veil(container)?.hasAttribute('data-ativa') === true;

const spent: NumCard = { id: 'x-p2-ATK-0', kind: 'NUM', value: 6, suit: 'copas' };
const guarded: NumCard = { id: 'x-p1-DEF-0', kind: 'NUM', value: 4, suit: 'copas' };
const ONE: ViewSpec = { ...THEIRS, opponent: { ...THEIRS.opponent, attackRow: [6] }, graveyard: [5] };
const AFTER_ONE: ViewSpec = { ...ONE, opponent: { ...ONE.opponent, attackRow: [] }, graveyard: [5, spent] };
const removed: GameEvent = { type: 'CardsRemovedFromRow', player: 'p2', row: 'ATK', cards: [spent] };
const BOTH: ViewSpec = { ...ONE, self: { ...ONE.self, defenseRow: [4] } };
const AFTER_BOTH: ViewSpec = { ...AFTER_ONE, self: { ...ONE.self, defenseRow: [] }, graveyard: [5, spent, guarded] };
const removedMine: GameEvent = { type: 'CardsRemovedFromRow', player: 'p1', row: 'DEF', cards: [guarded] };
/** A saída começa depois da batida do turno (400 ms) e o véu desce no fim da batida longa dela. */
const FROM = 400;
const TO = FROM + ROW_EXIT.beatMs;

describe('o véu escuro da saída da fileira', () => {
  it('a saída do golpe escurece a mesa uma vez, com um furo no cemitério', () => {
    const m = mount(BOTH);
    emit(m, AFTER_BOTH, [TURN, removed, removedMine]);
    advance(FROM - 1);
    expect(veilUp(m.container)).toBe(false);
    advance(1);
    expect(m.container.querySelectorAll('[data-veu-saida]')).toHaveLength(1);
    expect(veilUp(m.container)).toBe(true);
    const hole = veil(m.container)!;
    expect(hole.style.getPropertyValue('--veu-x')).toBe('130px');
    expect(Number.parseFloat(hole.style.getPropertyValue('--veu-y'))).toBeCloseTo(340 - Number.parseFloat(hole.style.top || '0'));
    expect(hole.style.getPropertyValue('--veu-r')).toBe(`${Math.round(Math.hypot(60, 80) / 2 + 8)}px`);
  });

  it('o véu desce depois do fim da corrida de saídas e sai da página', () => {
    const m = mount(ONE);
    emit(m, AFTER_ONE, [TURN, removed]);
    advance(TO - 1);
    expect(veilUp(m.container)).toBe(true);
    advance(1);
    expect(veilUp(m.container)).toBe(false);
    expect(veil(m.container)).not.toBeNull();
    advance(ROW_EXIT.veilOutMs);
    expect(veil(m.container)).toBeNull();
  });

  it('a troca no Equipar não escurece a mesa', () => {
    // A carta trocada vai ao cemitério; a nova entra no lugar dela (aqui fora da fileira: as fileiras do fixture são posicionais).
    const old: NumCard = { id: 'x-p1-ATK-0', kind: 'NUM', value: 5, suit: 'copas' };
    const fresh: NumCard = { id: 'novo', kind: 'NUM', value: 9, suit: 'paus' };
    const BEFORE: ViewSpec = { ...THEIRS, self: { ...THEIRS.self, attackRow: [5] } };
    const m = mount(BEFORE);
    const placed: GameEvent = { type: 'CardsPlaced', player: 'p1', placements: [{ card: fresh, destination: 'REPLACE_LAST_ATK', replaced: old }] };
    emit(m, { ...BEFORE, self: { ...BEFORE.self, attackRow: [] }, graveyard: [old] }, [TURN, placed]);
    const trace = watchMany([() => veil(m.container) !== null]);
    trace.run(2_000);
    expect(trace.all).toEqual([]);
  });

  it('na reconexão (não ao vivo) não há véu', () => {
    const m = mount(ONE);
    emit(m, AFTER_ONE, [TURN, removed], { catchUp: true });
    const trace = watchMany([() => veil(m.container) !== null]);
    trace.run(2_500);
    expect(trace.all).toEqual([]);
  });

  it('com movimento reduzido, não há véu (troca claro ↔ escuro)', () => {
    const m = mount(ONE, { prefs: { reduceMotion: true } });
    emit(m, AFTER_ONE, [TURN, removed]);
    const trace = watchMany([() => veil(m.container) !== null]);
    trace.run(2_500);
    expect(trace.all).toEqual([]);
  });

  it('o pulo tira o véu assim que a regra de flash deixa', () => {
    const m = mount(ONE);
    emit(m, AFTER_ONE, [TURN, removed]);
    const trace = watchMany([() => veilUp(m.container), () => banner(m.container) !== null, () => curtainState(m.container)]);
    trace.run(FROM + 100);
    expect(veilUp(m.container)).toBe(true);
    act(() => stage(m.container).click());
    trace.sample();
    trace.run(1_000);
    expect(veilUp(m.container)).toBe(false);
    expectFlashSafe(trace.all);
  });

  it('o véu, a faixa e a cortina somam na regra de flash, numa saída atrás da outra', () => {
    const m = mount(BOTH);
    const trace = watchMany([() => veilUp(m.container), () => banner(m.container) !== null, () => curtainState(m.container)]);
    emit(m, { ...BOTH, opponent: { ...BOTH.opponent, attackRow: [] }, graveyard: [5, spent] }, [TURN, removed]);
    trace.run(900);
    // O Bot responde no meio do véu: a linha do tempo nova também tira uma carta da fileira.
    emit(m, AFTER_BOTH, [TURN, removedMine]);
    trace.run(4_000);
    expect(veilUp(m.container)).toBe(false);
    expectFlashSafe(trace.all);
  });
});
