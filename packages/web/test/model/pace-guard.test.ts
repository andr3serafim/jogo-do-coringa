// A guarda da folga (spec do ritmo de leitura, 2026-12-14): o que a mesa toca fora do teto de decisão (cenas, momentos, curas, saídas,
// voos e o ritmo de leitura) tem de caber no que o protocolo dá ao servidor e ao Bot para esperar (`stepAllowanceMs`). Se não couber, o
// Bot corta a animação no treino e, online, ela come o relógio de quem joga. Sem margem: uma batida de ritmo que a folga não contou (o
// lado errado, o índice errado) reprova aqui.
import { readFileSync } from 'node:fs';
import { applyAction, createGame, viewEvents, type GameEvent, type PlayerId, type Replay } from '@coringa/engine';
import { momentsMs, stepAllowanceMs } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { buildTimeline } from '../../src/model/timeline.ts';

const replays: Replay[] = JSON.parse(readFileSync(new URL('../../../engine/test/fixtures/golden-replays.json', import.meta.url), 'utf8'));

/** Os passos de uma partida, com os eventos de cada um. */
function stepsOf(replay: Replay): GameEvent[][] {
  const created = createGame(replay.config, replay.seed, replay.players);
  if (!created.ok) throw new Error(`${replay.name}: ${created.error.message}`);
  let state = created.state;
  return replay.steps.map(({ player, action }, i) => {
    const result = applyAction(state, player, action);
    if (!result.ok) throw new Error(`${replay.name}, passo ${i}: ${result.error.code}`);
    state = result.state;
    return result.events;
  });
}

describe('a guarda da folga (o ritmo de leitura, 2026-12-14)', () => {
  it('há partidas de referência para conferir', () => {
    expect(replays.length).toBeGreaterThan(0);
  });

  for (const replay of replays) {
    it(`${replay.name}: em cada passo, o que toca fora do teto cabe na folga de quem vê`, () => {
      const steps = stepsOf(replay);
      for (const viewer of replay.players as PlayerId[]) {
        let momentsBefore = 0;
        steps.forEach((raw, i) => {
          const events = viewEvents(raw, viewer);
          const allowance = stepAllowanceMs(events, viewer, momentsBefore);
          const counted = momentsBefore;
          momentsBefore = momentsMs(events, viewer, momentsBefore).count;
          // O fim da partida não tem prazo a seguir: nada espera por ele.
          if (events.some((event) => event.type === 'GameOver')) return;
          // As opções do treino no `Stage`.
          const beats = buildTimeline(events, {
            mode: 'live',
            reducedMotion: false,
            decisionPending: true,
            skipForcedReaction: false,
            holdOwnMoments: false,
            viewer,
            momentsBefore: counted,
          });
          const held = beats.filter((beat) => beat.held).reduce((sum, beat) => sum + beat.durationMs, 0);
          expect(held, `${replay.name}, passo ${i}, ${viewer}: ${events.map((event) => event.type).join(' ')}`).toBeLessThanOrEqual(allowance);
        });
      }
    });
  }
});
