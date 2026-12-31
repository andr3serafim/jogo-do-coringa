// Partidas inteiras ao acaso com os cinco efeitos ligados (spec `2026-12-31-efeitos-rpg-design.md`): nenhuma ação oferecida é recusada, as
// cartas se conservam e toda partida acaba. As regras uma a uma estão em `effects.test.ts`.
import { describe, expect, it } from 'vitest';
import { isFrozen } from '../src/effects.ts';
import type { GameEvent, GameState } from '../src/types.ts';
import { checkInvariants } from './invariants.ts';
import { playout } from './playout.ts';

const EFFECTS = { poison: { damage: 50, rounds: 3 }, death: { rounds: 5 }, silence: { turns: 2 }, freeze: { rounds: 3 } };

describe('a varredura: partidas inteiras com os efeitos ligados', () => {
  const GAMES = 200;
  const LANES = 4;
  const seen = new Map<string, number>();
  const count = (key: string): void => void seen.set(key, (seen.get(key) ?? 0) + 1);

  // O sorteio é o da semente: a mesma partida sempre.
  const dice = (seed: number) => {
    let x = seed * 2654435761 + 1;
    return (n: number): number => {
      x = (Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
      return x % n;
    };
  };

  function checkStep(before: GameState, after: GameState, events: GameEvent[]): void {
    checkInvariants(before, after, events);
    for (const e of events) {
      if (e.type === 'EffectCast' || e.type === 'EffectEnded') count(`${e.type} ${e.effect}`);
      if (e.type === 'DeathTicked') e.dead.forEach(() => count('morta'));
    }
    after.players.forEach((p, i) => {
      if (events.some((e) => e.type === 'PoisonTicked' && e.player === p.id) && p.hp < 1) throw new Error('o Veneno matou');
      for (const row of ['ATK', 'DEF'] as const) {
        const now = row === 'ATK' ? p.attackRow : p.defenseRow;
        const was = row === 'ATK' ? before.players[i].attackRow : before.players[i].defenseRow;
        const thawed = events.some((e) => e.type === 'EffectEnded' && e.effect === 'FREEZE' && e.player === p.id && e.row === row);
        if (isFrozen(before.players[i], row) && !thawed && was.some((c) => !now.some((n) => n.id === c.id))) throw new Error(`carta saiu do gelo: ${row}`);
      }
    });
  }

  for (let lane = 0; lane < LANES; lane++) {
    it(`${GAMES / LANES} partidas ao acaso, parte ${lane + 1}`, { timeout: 60_000 }, () => {
      for (let g = lane; g < GAMES; g += LANES) {
        const roll = dice(g + 1);
        const end = playout({
          seed: `efeitos-${g}`,
          choices: [],
          config: { hp: 300, effects: EFFECTS },
          // Metade das vezes lança, se pode; o resto é ao acaso.
          chooser: (legal) => {
            const casts = legal.filter((a) => a.type === 'CAST_EFFECT');
            const from = casts.length > 0 && roll(2) === 0 ? casts : legal;
            return from[roll(from.length)];
          },
          onStep: checkStep,
        });
        expect(end.state.phase.kind).toBe('GAME_OVER');
      }
    });
  }

  it('passou por todos os efeitos, do lançamento ao fim', () => {
    const effects = ['POISON', 'DEATH', 'SILENCE', 'FREEZE'];
    for (const key of [...effects, 'PURIFY'].map((e) => `EffectCast ${e}`).concat(effects.map((e) => `EffectEnded ${e}`), 'morta')) {
      expect(seen.get(key) ?? 0, key).toBeGreaterThan(20);
    }
  });
});
