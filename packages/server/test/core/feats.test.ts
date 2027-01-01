import { applyAction, createGame, DEFAULT_CONFIG } from '@coringa/engine';
import type { GameEvent, GameState } from '@coringa/engine';
import { act, handId, setup } from '@coringa/engine/testing';
import { describe, expect, it } from 'vitest';
import { countFeats, emptyFeats, finalBlowOf } from '../../src/core/feats.ts';
import type { Feats, SeatFeats } from '../../src/core/feats.ts';
import type { SeatId } from '../../src/core/types.ts';
import { Harness } from './harness.ts';

/** Um evento com o que a contagem lê; o resto do evento não importa aqui. */
const event = (type: GameEvent['type'], rest: object = {}): GameEvent => ({ type, ...rest }) as unknown as GameEvent;

/** Um estado em que só a vida importa. */
const lives = (p1: number, p2: number): GameState => ({ players: [{ id: 'p1', hp: p1 }, { id: 'p2', hp: p2 }] }) as unknown as GameState;

const fresh = (): SeatFeats => ({ p1: emptyFeats(500), p2: emptyFeats(500) });

function counted(...events: GameEvent[]): SeatFeats {
  const feats = fresh();
  countFeats(feats, events, lives(500, 500));
  return feats;
}

describe('os feitos', () => {
  it.each<[string, GameEvent, Partial<Feats>]>([
    ['quadra', event('QuadFormed', { player: 'p1' }), { quads: 1 }],
    ['numérica roubada', event('CardStolen', { player: 'p1', from: 'p2' }), { steals: 1 }],
    ['Roubo S+', event('BuffStolen', { player: 'p1', from: 'p2' }), { buffSteals: 1 }],
    ['Armadilha', event('TrapUsed', { player: 'p1' }), { traps: 1 }],
    ['Sacrifício', event('Sacrificed', { player: 'p1' }), { sacrifices: 1 }],
    ['Reflect', event('ReflectTriggered', { owner: 'p1', attacker: 'p2', damage: 140 }), { reflects: 1, reflectedDamage: 140 }],
    ['fileira do outro devastada', event('RowDevastated', { player: 'p2', reflected: false }), { devastations: 1 }],
    ['Devastação devolvida', event('RowDevastated', { player: 'p2', reflected: true }), { reflectedDevastations: 1 }],
    ['Ataque Absoluto', event('AbsoluteAttack', { player: 'p1' }), { absoluteAttacks: 1 }],
    ['Defesa Absoluta', event('AbsoluteDefenseStarted', { player: 'p1' }), { absoluteDefenses: 1 }],
    ['numérica ressuscitada', event('Resurrected', { player: 'p1' }), { resurrections: 1 }],
    ['especial ressuscitada, equipada', event('SpecialResurrected', { player: 'p1', outcome: 'EQUIPPED' }), { specialResurrections: 1 }],
    ['especial ressuscitada, usada', event('SpecialResurrected', { player: 'p1', outcome: 'USED' }), { specialResurrections: 1 }],
    ['especial que voltou ao cemitério', event('SpecialResurrected', { player: 'p1', outcome: 'RETURNED' }), {}],
    ['Mausoléu', event('MausoleumActivated', { player: 'p1' }), { mausoleums: 1 }],
    ['Slot da Sorte', event('LuckSlotDrawn', { player: 'p1' }), { luckSlots: 1 }],
    ['Slot sem carta', event('LuckSlotEmpty', { player: 'p1' }), {}],
    ['Compra extra ganha', event('ExtraDrawEarned', { player: 'p1' }), { extraDrawsEarned: 1 }],
    ['Compra extra usada', event('ExtraDrawn', { player: 'p1' }), { extraDraws: 1 }],
    ['Veneno', event('EffectCast', { player: 'p1', target: 'p2', effect: 'POISON' }), { poisons: 1 }],
    ['Morte', event('EffectCast', { player: 'p1', target: 'p2', effect: 'DEATH' }), { deaths: 1 }],
    ['Silêncio', event('EffectCast', { player: 'p1', target: 'p2', effect: 'SILENCE' }), { silences: 1 }],
    ['Congelamento', event('EffectCast', { player: 'p1', target: 'p1', effect: 'FREEZE', row: 'ATK' }), { freezes: 1 }],
    ['Purificação', event('EffectCast', { player: 'p1', target: 'p1', effect: 'PURIFY' }), { purifications: 1 }],
  ])('%s', (_name, one, change) => {
    expect(counted(one)).toEqual({ p1: { ...emptyFeats(500), ...change }, p2: emptyFeats(500) });
  });

  it('somam no passo e entre os passos, cada um no seu dono', () => {
    const feats = fresh();
    const quad = (player: string) => event('QuadFormed', { player });
    countFeats(feats, [quad('p1'), quad('p1'), quad('p2')], lives(500, 500));
    countFeats(feats, [quad('p1')], lives(500, 500));
    expect([feats.p1.quads, feats.p2.quads]).toEqual([3, 1]);
  });

  it('a menor vida é a de qualquer passo, e a morte vale zero', () => {
    const feats = fresh();
    for (const state of [lives(200, 500), lives(320, 40), lives(320, -30)]) countFeats(feats, [], state);
    expect([feats.p1.lowestHp, feats.p2.lowestHp]).toEqual([200, 0]);
  });

  it('a maior desvantagem não diminui com a virada', () => {
    const feats = fresh();
    for (const state of [lives(200, 450), lives(200, 100), lives(200, -30)]) countFeats(feats, [], state);
    expect([feats.p1.largestDeficit, feats.p2.largestDeficit]).toEqual([250, 200]);
  });
});

describe('o golpe final', () => {
  const hp = { kind: 'WIN', winner: 'p1', reason: 'HP' } as const;
  const damage = event('DamageDealt', { attacker: 'p1', defender: 'p2' });
  const absolute = event('AbsoluteAttack', { player: 'p1' });
  const over = event('GameOver', { result: hp });

  it.each([
    ['ataque comum', [damage, over], 'ATTACK'],
    ['Ataque Absoluto', [absolute, damage, over], 'ABSOLUTE_ATTACK'],
    ['Reflect', [event('ReflectTriggered', { owner: 'p1', damage: 90 }), over], 'REFLECT'],
    ['Ataque Absoluto devolvido', [absolute, event('ReflectTriggered', { owner: 'p2', damage: 90 }), over], 'REFLECT'],
  ])('%s', (_name, events, blow) => expect(finalBlowOf(hp, events)).toBe(blow));

  it('Juízo Final', () => expect(finalBlowOf({ ...hp, reason: 'EXODIA' }, [event('Exodia', { player: 'p1' }), over])).toBe('EXODIA'));

  it('quem saiu não levou golpe', () => expect(finalBlowOf({ ...hp, reason: 'FORFEIT' }, [over])).toBeNull());
});

describe('a Devastação, com o motor de verdade', () => {
  /** p1 lança a Devastação no Ataque de p2, que está na janela de resposta. */
  function cast(): GameState {
    const state = setup({ p1: { hand: ['K', 'A', 'J'], attack: [9, 9] }, p2: { hand: ['K', 'J', 'Q'], attack: [5, 6] } });
    return act(state, 'p1', { type: 'DEVASTATE', kId: handId(state, 'p1', 'K'), aId: handId(state, 'p1', 'A'), xId: handId(state, 'p1', 'J'), row: 'ATK' }).state;
  }

  /** O que `player` conta e o que o outro conta, depois de ele passar. */
  function afterPass(state: GameState, player: SeatId): [Partial<Feats>, Partial<Feats>] {
    const { events, state: after } = act(state, player, { type: 'PASS' });
    const feats = fresh();
    countFeats(feats, events, after);
    return [feats.p1, feats.p2];
  }

  it('sem resposta, o feito é de quem lançou', () => {
    expect(afterPass(cast(), 'p2')).toMatchObject([{ devastations: 1 }, { devastations: 0, reflectedDevastations: 0 }]);
  });

  it('devolvida, o feito é de quem devolveu', () => {
    const state = cast();
    const reflect = { type: 'REFLECT', kId: handId(state, 'p2', 'K'), jId: handId(state, 'p2', 'J'), qId: handId(state, 'p2', 'Q') } as const;
    expect(afterPass(act(state, 'p2', reflect).state, 'p1')).toMatchObject([{ devastations: 0, reflectedDevastations: 0 }, { devastations: 0, reflectedDevastations: 1 }]);
  });
});

describe('na partida', () => {
  it('os contadores do servidor batem com a partida refeita do começo ao fim', async () => {
    const { h } = await Harness.playing('feitos', 'feitos-1');
    await h.playToEnd();
    const game = h.core.record!.game!;

    const created = createGame({ ...DEFAULT_CONFIG }, game.seed, ['p1', 'p2']);
    if (!created.ok) throw new Error(created.error.code);
    let state = created.state;
    const expected = fresh();
    for (const { player, action } of game.steps) {
      const result = applyAction(state, player, action);
      if (!result.ok) throw new Error(result.error.code);
      state = result.state;
      countFeats(expected, result.events, state);
    }
    expect(game.feats).toEqual(expected);
    expect(Math.min(game.feats!.p1.lowestHp, game.feats!.p2.lowestHp)).toBe(0);
    expect(['ATTACK', 'ABSOLUTE_ATTACK', 'REFLECT', 'EXODIA']).toContain(game.finalBlow);
  });

  it('a partida que já corria no deploy, sem contadores, segue até o fim', async () => {
    const { h } = await Harness.playing('antiga');
    delete h.core.record!.game!.feats;
    await h.playToEnd();
    expect(h.core.record!.status).toBe('FINISHED');
    expect(h.core.record!.game!.feats).toBeUndefined();
  });
});
