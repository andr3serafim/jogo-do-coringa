// O sorteio da iniciativa: a ponta para sempre do lado que o motor sorteou, os dois lados da mesa veem o mesmo giro, e a cena cabe na folga.
import { INITIATIVE_DRAW_MS } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { angleAt, DRAW, drawCues, drawSpin, pinHits, restDeg, speedAt, spinTicks, type DrawSide } from '../../src/model/initiative-draw.ts';

const SEEDS = Array.from({ length: 400 }, (_, i) => `SALA${i}/${(i % 5) + 1}`);
/** A altura da ponta: positiva na metade de cima, a do oponente. */
const height = (deg: number) => Math.cos((deg * Math.PI) / 180);

describe('o sorteio da iniciativa', () => {
  it('a ponta para na metade de quem o motor sorteou, longe da linha e do rosto', () => {
    for (const seed of SEEDS) {
      for (const winner of ['voce', 'oponente'] as DrawSide[]) {
        const spin = drawSpin(winner, seed);
        const up = height(angleAt(spin, DRAW.total));
        expect(up > 0).toBe(winner === 'oponente');
        expect(Math.abs(up)).toBeGreaterThan(Math.sin((19 * Math.PI) / 180));
        expect(Math.abs(up)).toBeLessThan(Math.sin((43 * Math.PI) / 180));
      }
    }
  });

  it('os dois lados da mesa veem o mesmo giro, cada um do seu lugar', () => {
    for (const seed of SEEDS) {
      const mine = drawSpin('voce', seed);
      const theirs = drawSpin('oponente', seed);
      expect(mine.turn).toBe(theirs.turn);
      expect(Math.abs(mine.end - theirs.end)).toBeCloseTo(180);
    }
  });

  it('os dois sentidos aparecem, e o giro não para nem volta no meio', () => {
    expect(new Set(SEEDS.map((seed) => drawSpin('voce', seed).turn)).size).toBe(2);
    const spin = drawSpin('voce', 'A');
    expect(angleAt(spin, 0)).toBe(restDeg(spin));
    let before = angleAt(spin, DRAW.spinAt + DRAW.windMs);
    for (let ms = DRAW.spinAt + DRAW.windMs + 5; ms <= DRAW.stopAt; ms += 5) {
      const now = angleAt(spin, ms);
      expect((now - before) * spin.turn).toBeGreaterThanOrEqual(0);
      before = now;
    }
    expect(speedAt(DRAW.stopAt)).toBe(0);
  });

  it('cada tique é uma tacha cruzada, e nenhum cola no outro', () => {
    const spin = drawSpin('oponente', 'B');
    const hits = new Set(pinHits(spin).map(({ at }) => at));
    const ticks = spinTicks(spin);
    expect(ticks.length).toBeGreaterThan(15);
    ticks.forEach(({ at }, i) => {
      expect(hits.has(at)).toBe(true);
      if (i > 0) expect(at - ticks[i - 1]!.at).toBeGreaterThanOrEqual(46);
    });
  });

  it('a espada crava no fim da folga que o servidor dá, e nenhum som passa dela', () => {
    expect(DRAW.leaveAt + DRAW.flightMs).toBeLessThanOrEqual(INITIATIVE_DRAW_MS);
    for (const { at } of drawCues('voce', drawSpin('voce', 'C'))) expect(at).toBeLessThan(INITIATIVE_DRAW_MS);
  });
});
