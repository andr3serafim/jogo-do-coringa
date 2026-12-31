// Os robôs e os cinco efeitos (spec 2026-12-31-efeitos-rpg): quando o Médio lança, quando guarda, e o que o Difícil simula.
import { describe, expect, it } from 'vitest';
import { legalActions, makeConfig, viewFor, type Action, type EffectName, type GameState, type PlayerEffects, type RulesConfig } from '@coringa/engine';
import { P1, setup, type PlayerSetup } from '@coringa/engine/testing';
import { pendingLoss } from '../src/bots/eval.ts';
import { greedyBot } from '../src/bots/greedy.ts';
import { hardSearchTotals } from '../src/bots/hard.ts';
import { runGame } from '../src/match.ts';
import { createRng } from '../src/rng.ts';

const effects: NonNullable<RulesConfig['effects']> = { poison: { damage: 50, rounds: 3 }, death: { rounds: 5 }, silence: { turns: 2 }, freeze: { rounds: 3 } };

function scene(p1: PlayerSetup, p2: PlayerSetup, active: { p1?: PlayerEffects; p2?: PlayerEffects } = {}, config = {}): GameState {
  const s = setup({ config: { hp: 500, resurrectSameTurn: true, effects, ...config }, p1, p2 });
  s.players.forEach((p, i) => {
    const now = i === 0 ? active.p1 : active.p2;
    if (now) p.effects = now;
  });
  return s;
}

const decide = (s: GameState): Action => {
  const view = viewFor(s, P1);
  return greedyBot(view, legalActions(view), createRng('teste'));
};
const castOf = (a: Action): EffectName | null => (a.type === 'CAST_EFFECT' ? a.effect : null);

/** A mesa travada: nenhum dos dois golpes passa. */
const LOCKED: [PlayerSetup, PlayerSetup] = [{ attack: [3], defense: [9, 8] }, { attack: [4], defense: [9, 8] }];
const locked = (hand: PlayerSetup['hand'], p2: PlayerSetup = {}, active = {}) => scene({ ...LOCKED[0], hand }, { ...LOCKED[1], ...p2 }, active);

describe('o Médio e os efeitos', () => {
  it('envenena com a mesa travada; com um golpe passando, o J e o Ás rendem mais sozinhos', () => {
    expect(castOf(decide(locked(['A', 'J'])))).toBe('POISON');
    expect(castOf(decide(scene({ hand: ['A', 'J'], attack: [9] }, { attack: [3] })))).toBeNull();
    expect(castOf(decide(scene({ hand: ['A', 'J'], attack: [2] }, { attack: [9], defense: [8] })))).toBeNull();
  });

  it('não envenena quem tem pouca vida, nem quem perde neste ataque', () => {
    expect(castOf(decide(locked(['A', 'J'], { hp: 60 })))).toBeNull();
    expect(castOf(decide(scene({ hand: ['A', 'J'], attack: [10, 10, 9, 8], attackBuffs: ['J', 'J', 'J'] }, { hp: 145 })))).toBeNull();
  });

  it('não renova o Veneno que mal começou', () => {
    expect(castOf(decide(locked(['A', 'J'], {}, { p2: { poison: 2 } })))).toBeNull();
  });

  it('lança a Morte em quem já está ferido e tem mesa, e não em quem está inteiro nem quando o próprio golpe passa bem', () => {
    const table: PlayerSetup = { attack: [9, 8, 7, 6], defense: [9, 8, 7, 6] };
    expect(castOf(decide(scene({ hand: ['K', 'J'], attack: [5] }, { ...table, hp: 200 })))).toBe('DEATH');
    expect(castOf(decide(scene({ hand: ['K', 'J'], attack: [5] }, table)))).toBeNull();
    expect(castOf(decide(scene({ hand: ['K', 'J'], attack: [10, 10, 10, 10], attackBuffs: ['J'] }, { ...table, hp: 200 })))).toBeNull();
  });

  it('silencia quem tem o Ataque Absoluto armado', () => {
    expect(castOf(decide(scene({ hand: ['K', 'Q'], guard: 1 }, { attack: [9, 8], attackBuffs: ['J', 'J', 'J', 'J'] })))).toBe('SILENCE');
    expect(castOf(decide(scene({ hand: ['K', 'Q'], guard: 1 }, { attack: [9, 8], attackBuffs: ['J'] })))).toBeNull();
  });

  it('congela com a mesa travada, e guarda a Q com um J na mão', () => {
    expect(decide(locked(['A', 'Q']))).toMatchObject({ type: 'CAST_EFFECT', effect: 'FREEZE', row: 'DEF' });
    expect(castOf(decide(scene({ hand: ['A', 'Q'], attack: [9] }, { attack: [4] })))).toBeNull();
    expect(castOf(decide(locked(['A', 'Q', 'J'])))).toBe('POISON');
  });

  it('purifica com Veneno 3 e Morte 5, e não por uma rodada de Veneno', () => {
    const mine: PlayerSetup = { hand: ['A', 'K'], attack: [9, 8], defense: [7] };
    expect(castOf(decide(scene(mine, {}, { p1: { poison: 3, death: 5 } })))).toBe('PURIFY');
    expect(castOf(decide(scene(mine, {}, { p1: { poison: 1 } })))).toBeNull();
  });

  it('purifica para soltar o próprio Ataque Absoluto', () => {
    expect(castOf(decide(scene({ hand: ['A', 'K'], attack: [9], attackBuffs: ['J', 'J', 'J', 'J'] }, {}, { p1: { silence: 2 } })))).toBe('PURIFY');
  });

  it('joga partidas inteiras com os efeitos ligados, sem travar', () => {
    const seen = new Set<EffectName>();
    for (let i = 0; i < 60; i++) {
      const s = runGame({ config: makeConfig({ effects }), seed: `robos-${i}`, bots: [greedyBot, greedyBot], onStep: (_before, _after, events) => {
        for (const e of events) if (e.type === 'EffectCast') seen.add(e.effect);
      } });
      expect(s.result).not.toBeNull();
    }
    // A Purificação é a mais rara no robô: fica de fora da conta.
    expect([...seen]).toEqual(expect.arrayContaining(['DEATH', 'FREEZE', 'POISON', 'SILENCE']));
  });
});

describe('o Difícil e os efeitos', () => {
  it('simula só o efeito que mais vale na hora: os outros não tomam a vaga nem os rollouts das jogadas de sempre', () => {
    const s = locked(['A', 'J', 'Q', 'K', 'W']);
    const search = hardSearchTotals(s, P1, legalActions(viewFor(s, P1)), createRng('x'), { rollouts: 1, maxCandidates: 40, horizon: { ATTACK_MAIN: 1 } });
    let step = search.next();
    while (!step.done) step = search.next();
    const casts = step.value.candidates.flatMap((a) => (a.type === 'CAST_EFFECT' ? [`${a.effect}${a.row ?? ''}`] : []));
    expect(casts).toEqual(['POISON']);
  });

  it('conta o que o Veneno e a Morte ainda vão tirar', () => {
    const s = scene({}, { hp: 90, attack: [9, 8], attackBuffs: ['J'] }, { p2: { poison: 2, death: 4 } });
    // O Veneno para em 1 de vida: 89. A Morte: 2 cartas × 2, por 4 rodadas, a metade.
    expect(pendingLoss(viewFor(s, P1).opponent, s.config)).toBe(89 + 8);
    expect(pendingLoss(viewFor(s, P1).self, s.config)).toBe(0);
  });
});
