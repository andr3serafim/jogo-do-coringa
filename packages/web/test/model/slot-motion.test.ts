import { DEFAULT_CONFIG, type Card, type NumCard } from '@coringa/engine';
import { SLOT_INTRO_MS, SLOT_SPECIAL_EXTRA_MS, SLOT_SPIN_MS } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import {
  REEL,
  SLOT_AT,
  SLOT_INTRO_AT,
  SLOT_LIGHTS,
  SLOT_REDUCED,
  SLOT_SPECIAL_AT,
  domStage,
  lightOnAt,
  poolCards,
  reelOffset,
  reelOrder,
  reelTicks,
  slotSkipTo,
  slotStage,
  slotTimes,
  type LuckSlotDrawnEvent,
} from '../../src/model/slot-motion.ts';

const num = (id: string, value: NumCard['value'] = 9): NumCard => ({ id, kind: 'NUM', value, suit: 'copas' });
const drawn = (card: Card, pool: string[]): LuckSlotDrawnEvent => ({ type: 'LuckSlotDrawn', player: 'p1', row: 'ATK', value: 7, card, pool });

describe('os instantes do Slot da Sorte', () => {
  it('os tempos acabam nas constantes do protocolo', () => {
    expect(SLOT_AT.end).toBe(SLOT_SPIN_MS);
    expect(SLOT_SPECIAL_AT.end).toBe(SLOT_SPIN_MS + SLOT_SPECIAL_EXTRA_MS);
    expect(SLOT_INTRO_AT.buttonAt).toBe(SLOT_INTRO_MS);
    // O pulso da quinta carta da quina acaba antes de a cortina subir.
    expect(4 * SLOT_INTRO_AT.pulseStepMs + SLOT_INTRO_AT.pulseMs).toBeLessThanOrEqual(SLOT_INTRO_AT.curtainAt);
    expect(slotTimes(false)).toBe(SLOT_AT);
    expect(slotTimes(true)).toBe(SLOT_SPECIAL_AT);
  });

  it.each([
    ['numérica', SLOT_AT, 600],
    ['especial', SLOT_SPECIAL_AT, 900],
  ] as const)('o fim do giro tem suspense (prévia do autor, 2026-12-21): desaceleração longa e quase-acerto demorado (%s)', (_, times, pauseMs) => {
    // A roda girava e a carta saía rápido demais: o segundo a mais do giro vai quase todo para o fim.
    expect(times.fastEnd).toBeLessThanOrEqual(1_200);
    expect(times.decelEnd - times.fastEnd).toBeGreaterThanOrEqual(2_300);
    expect(times.pauseEnd - times.decelEnd).toBeGreaterThanOrEqual(pauseMs);
    expect(times.lockAt - times.pauseEnd).toBeGreaterThanOrEqual(400);
  });
});

describe('o rolo', () => {
  const pool = ['a', 'b', 'c'];

  it('reelOrder é determinístico e para na sorteada', () => {
    const event = drawn(num('b'), pool);
    const ids = reelOrder(event);
    expect(reelOrder(drawn(num('b'), pool))).toEqual(ids);
    expect(ids).toHaveLength(REEL.cards + 1);
    expect(ids[29]).toBe('b');
    expect(ids[28]).not.toBe('b');
    expect(ids[30]).not.toBe('b');
    for (const id of ids) expect(pool).toContain(id);
    expect(new Set(reelOrder(drawn(num('a'), ['a'])))).toEqual(new Set(['a']));
    expect(reelOrder(drawn(num('a'), ['a']))).toHaveLength(31);
    expect(reelOrder(drawn(num('c'), pool))).not.toEqual(ids);
  });

  it('as vizinhas da sorteada são outras também com pool de 2, e o tamanho segue o pedido', () => {
    for (const card of ['x', 'y']) {
      const ids = reelOrder(drawn(num(card), ['x', 'y']), 10);
      expect(ids).toHaveLength(11);
      expect(ids[9]).toBe(card);
      expect(ids[8]).not.toBe(card);
      expect(ids[10]).not.toBe(card);
    }
  });

  it('as faces vêm do baralho da config', () => {
    const cards = poolCards(['b1-ouros-9', 'selvagem-1'], DEFAULT_CONFIG);
    expect(cards).toEqual([
      { id: 'b1-ouros-9', kind: 'NUM', value: 9, suit: 'ouros' },
      { id: 'selvagem-1', kind: 'WILD' },
    ]);
  });

  for (const special of [false, true]) {
    it(`o rolo acelera, desacelera carta a carta, quase alinha, passa e volta (${special ? 'especial' : 'numérica'})`, () => {
      const stop = REEL.cards - 1;
      const T = slotTimes(special);
      expect(reelOffset(0, stop, special)).toBe(0);
      expect(reelOffset(T.fastEnd, stop, special)).toBeCloseTo(stop - REEL.decelCards, 9);
      let before = 0;
      for (let t = 0; t <= T.pauseEnd; t += 5) {
        const offset = reelOffset(t, stop, special);
        expect(offset).toBeGreaterThanOrEqual(before);
        before = offset;
      }
      for (let t = T.decelEnd; t < T.pauseEnd; t += 10) expect(reelOffset(t, stop, special)).toBeCloseTo(stop - REEL.nearMiss, 9);
      let max = -Infinity;
      for (let t = T.pauseEnd; t <= T.lockAt; t += 1) max = Math.max(max, reelOffset(t, stop, special));
      expect(max).toBeCloseTo(stop + REEL.overshoot, 9);
      for (const t of [T.lockAt, T.revealEnd, T.end, T.end + 1_000]) expect(reelOffset(t, stop, special)).toBe(stop);
    });

    it(`a velocidade é contínua em fastEnd: a desaceleração não dá tranco (${special ? 'especial' : 'numérica'})`, () => {
      const stop = REEL.cards - 1;
      const T = slotTimes(special);
      const fast = (reelOffset(T.fastEnd - 100, stop, special) - reelOffset(T.fastEnd - 300, stop, special)) / 200;
      const eps = 1;
      const across = (reelOffset(T.fastEnd + eps, stop, special) - reelOffset(T.fastEnd - eps, stop, special)) / (2 * eps);
      expect(Math.abs(across - fast) / fast).toBeLessThan(0.1);
    });

    it(`na desaceleração, cada intervalo entre tiques é ao menos o anterior (${special ? 'especial' : 'numérica'})`, () => {
      const stop = REEL.cards - 1;
      const T = slotTimes(special);
      const ticks = reelTicks(stop, special);
      const decel = ticks.filter((t) => t > T.fastEnd);
      expect(decel).toHaveLength(REEL.decelCards - 1);
      const gaps = decel.slice(1).map((t, i) => t - decel[i]!);
      for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeGreaterThanOrEqual(gaps[i - 1]!);
      // A passagem do giro rápido à desaceleração também não encurta o intervalo: nada de acelerar ao frear.
      const fast = ticks.filter((t) => t <= T.fastEnd);
      const cadence = fast.at(-1)! - fast.at(-2)!;
      expect(decel[0]! - fast.at(-1)!).toBeGreaterThanOrEqual(cadence - 1e-9);
      expect(gaps[0]!).toBeGreaterThanOrEqual(decel[0]! - fast.at(-1)! - 1e-9);
    });

    it(`os tiques se espaçam na desaceleração (${special ? 'especial' : 'numérica'})`, () => {
      const stop = REEL.cards - 1;
      const T = slotTimes(special);
      const ticks = reelTicks(stop, special);
      expect(ticks).toHaveLength(stop - 1);
      expect(ticks).toEqual([...ticks].sort((a, b) => a - b));
      const late = ticks.filter((t) => t >= T.fastEnd);
      expect(late.length).toBeGreaterThanOrEqual(REEL.decelCards - 1);
      const gaps = late.slice(1).map((t, i) => t - late[i]!);
      for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeGreaterThan(gaps[i - 1]!);
      expect(ticks.at(-1)!).toBeLessThanOrEqual(T.pauseEnd);
      // Cada tique é quando a carta k cruza o centro.
      ticks.forEach((t, i) => expect(reelOffset(t, stop, special)).toBeCloseTo(i + 1, 6));
    });
  }
});

describe('os estágios do giro', () => {
  it('pular vai à trava e depois à entrega', () => {
    expect(slotSkipTo(500, false)).toBe(SLOT_AT.lockAt);
    expect(slotSkipTo(SLOT_AT.lockAt + 100, false)).toBe(SLOT_AT.revealEnd);
    expect(slotSkipTo(SLOT_AT.revealEnd + 200, false)).toBeNull();
    expect(slotSkipTo(SLOT_SPECIAL_AT.pauseEnd + 100, true)).toBe(SLOT_SPECIAL_AT.lockAt);
    expect(slotSkipTo(SLOT_SPECIAL_AT.lockAt + 500, true)).toBe(SLOT_SPECIAL_AT.revealEnd);
  });

  it('o estágio segue os instantes do giro', () => {
    for (const special of [false, true]) {
      const T = slotTimes(special);
      expect(slotStage(0, special, false)).toBe('spinning');
      expect(slotStage(T.fastEnd, special, false)).toBe('decel');
      expect(slotStage(T.decelEnd, special, false)).toBe('pause');
      expect(slotStage(T.pauseEnd, special, false)).toBe('lock');
      expect(slotStage(T.lockAt, special, false)).toBe('reveal');
      expect(slotStage(T.revealEnd, special, false)).toBe('deliver');
      expect(slotStage(T.end, special, false)).toBe('done');
    }
  });

  it('com movimento reduzido não há giro', () => {
    for (const special of [false, true]) {
      for (let t = 0; t < SLOT_REDUCED.fadeMs; t += 100) expect(slotStage(t, special, true)).toBe('reveal');
      for (let t = SLOT_REDUCED.fadeMs; t < SLOT_REDUCED.end; t += 100) expect(slotStage(t, special, true)).toBe('deliver');
      expect(slotStage(SLOT_REDUCED.end, special, true)).toBe('done');
      expect(slotStage(9_000, special, true)).toBe('done');
    }
  });

  it('o estágio do DOM', () => {
    expect(domStage('intro', 0, false, false)).toBe('abrindo');
    expect(domStage('wait', 2_000, true, false)).toBe('esperando');
    const expected = { spinning: 'girando', decel: 'girando', pause: 'girando', lock: 'revelada', reveal: 'revelada', deliver: 'entrega', done: 'entrega' } as const;
    for (const special of [false, true]) {
      const T = slotTimes(special);
      for (const t of [0, T.fastEnd, T.decelEnd, T.pauseEnd, T.lockAt, T.revealEnd, T.end]) {
        expect(domStage('spin', t, special, false)).toBe(expected[slotStage(t, special, false)]);
      }
    }
    expect(new Set([0, SLOT_AT.fastEnd, SLOT_AT.decelEnd, SLOT_AT.pauseEnd, SLOT_AT.lockAt, SLOT_AT.revealEnd, SLOT_AT.end].map((t) => domStage('spin', t, false, false)))).toEqual(new Set(['girando', 'revelada', 'entrega']));
    expect(domStage('spin', 0, false, true)).toBe('revelada');
    expect(domStage('spin', 1_500, false, true)).toBe('entrega');
  });
});

describe('as velas e as luzes da moldura', () => {
  it('as velas e as luzes, somadas, não passam de 3 trocas por segundo', () => {
    expect(SLOT_LIGHTS.stepMs).toBeGreaterThanOrEqual(334);
    const all = Array.from({ length: SLOT_LIGHTS.candles + SLOT_LIGHTS.lights }, (_, i) => lightOnAt(i));
    expect(new Set(all).size).toBe(all.length);
    for (const at of all) expect(at).toBeGreaterThanOrEqual(SLOT_INTRO_AT.frameOpenAt);
    const sorted = [...all].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i]! - sorted[i - 1]!).toBe(SLOT_LIGHTS.stepMs);
    // Numa janela de 1 s cabem no máximo 3 acendimentos.
    for (const at of sorted) expect(sorted.filter((other) => other >= at && other <= at + 1_000).length).toBeLessThanOrEqual(3);
  });
});
