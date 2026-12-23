import { describe, expect, it } from 'vitest';
import { applyInPlace, liveView, viewFor, type Action, type PlayerId } from '../src/index.ts';
import { act, P1, P2, setup } from './helpers.ts';
import { playout } from './playout.ts';

describe('sem cópia: applyInPlace e liveView (os rollouts do Difícil)', () => {
  it('applyInPlace leva o próprio estado ao mesmo ponto do applyAction, com os mesmos eventos, em partidas inteiras', () => {
    for (const seed of ['no-lugar-1', 'no-lugar-2', 'no-lugar-3']) {
      let played: { who: PlayerId; action: Action } | null = null;
      let steps = 0;
      playout({
        seed,
        choices: [],
        maxSteps: 400,
        chooser: (legal, view, step) => {
          const action = legal[(step * 7) % legal.length];
          played = { who: view.me, action };
          return action;
        },
        onStep: (before, after, events) => {
          const s = structuredClone(before);
          expect(applyInPlace(s, played!.who, played!.action)).toEqual(events);
          expect(s).toEqual(after);
          steps += 1;
        },
      });
      expect(steps).toBeGreaterThan(100);
    }
  });

  it('applyInPlace lança a recusa da regra, em vez de devolvê-la', () => {
    const s = setup({ p1: { attack: [5] } });
    expect(() => applyInPlace(s, P2, { type: 'DECLARE_ATTACK' })).toThrow('não é o seu turno');
  });

  it('liveView mostra o mesmo que viewFor, mas aponta para o próprio estado', () => {
    const s = act(setup({ p1: { hand: ['A', 'K'], attack: [5, 6] }, p2: { hand: ['Q'], defense: [7] } }), P1, { type: 'DECLARE_ATTACK' }).state;
    for (const who of [P1, P2]) expect(liveView(s, who)).toEqual(viewFor(s, who));
    expect(liveView(s, P1).self.attackRow).toBe(s.players[0].attackRow);
    expect(viewFor(s, P1).self.attackRow).not.toBe(s.players[0].attackRow);
  });
});
