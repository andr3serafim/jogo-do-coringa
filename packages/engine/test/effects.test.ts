// Os cinco efeitos (spec `2026-12-31-efeitos-rpg-design.md`): A + J Veneno, K + J Morte, K + Q Silêncio, A + Q Congelamento e A + K Purificação.
import { describe, expect, it } from 'vitest';
import { actingPlayers } from '../src/acting.ts';
import { blockedActions } from '../src/blocked-actions.ts';
import { attackPower } from '../src/combat.ts';
import { validateConfig, makeConfig } from '../src/config.ts';
import { EFFECT_PAIR, hasBadEffect, isFrozen, isSilenced } from '../src/effects.ts';
import { legalActions } from '../src/legal-actions.ts';
import { noPlayReason } from '../src/no-play.ts';
import { absoluteAttackArmed } from '../src/preview.ts';
import { resurrectionRows } from '../src/quads.ts';
import type { Action, EffectName, GameEvent, GameState, NumCard, PlayerEffects, PlayerId, Rank, RowName, SpecialKind } from '../src/types.ts';
import { viewFor } from '../src/view.ts';
import { P1, P2, act, actErr, handId, player, setup, steps, values, type PlayerSetup, type Setup } from './helpers.ts';
import { checkInvariants } from './invariants.ts';

/** Os números da regra aprovada. */
const EFFECTS = { poison: { damage: 50, rounds: 3 }, death: { rounds: 5 }, silence: { turns: 2 }, freeze: { rounds: 3 } };

const on = (spec: Setup = {}): GameState => setup({ ...spec, config: { hp: 500, resurrectSameTurn: true, effects: EFFECTS, ...spec.config } });

/** O cenário já com efeitos ativos, sem lançar o par. */
function under(spec: Setup, active: { p1?: PlayerEffects; p2?: PlayerEffects }): GameState {
  const s = on(spec);
  if (active.p1) player(s, P1).effects = structuredClone(active.p1);
  if (active.p2) player(s, P2).effects = structuredClone(active.p2);
  return s;
}

/** O par da mão de `who`; `as` troca o tipo de uma das cartas (o Selvagem). */
function cast(s: GameState, who: PlayerId, effect: EffectName, row?: RowName, as: [SpecialKind, SpecialKind] = [...EFFECT_PAIR[effect]]): Action {
  const cardIds: [string, string] = [handId(s, who, as[0]), handId(s, who, as[1], as[0] === as[1] ? 1 : 0)];
  return { type: 'CAST_EFFECT', effect, cardIds, ...(row ? { row } : {}) };
}

const of = <T extends GameEvent['type']>(events: GameEvent[], type: T): Extract<GameEvent, { type: T }>[] =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const types = (events: GameEvent[]): string[] => events.map((e) => e.type);
const has = (s: GameState, who: PlayerId, match: (a: Action) => boolean): boolean => legalActions(viewFor(s, who)).some(match);
const effectsOf = (s: GameState, who: PlayerId): PlayerEffects => player(s, who).effects ?? {};

/** O Equipar sem cartas novas: a compra volta ao monte, para o campo do cenário não mudar. */
function emptyEquip(s: GameState): GameState {
  const next = structuredClone(s);
  for (const p of next.players) next.deck.push(...p.pending.splice(0), ...p.hand.splice(0));
  return next;
}

/** Joga sem usar especiais até o começo da próxima rodada de Ataque (a escolha da ordem). */
function nextAttack(from: GameState): { state: GameState; events: GameEvent[] } {
  let s = from;
  const events: GameEvent[] = [];
  const round = from.roundKind === 'ATTACK' ? from.round : -1;
  while (!(s.phase.kind === 'ORDER_CHOICE' && s.round !== round)) {
    if (s.phase.kind === 'GAME_OVER') throw new Error('a partida acabou');
    if (s.phase.kind === 'EQUIP' && s.players.some((p) => p.pending.length > 0)) s = emptyEquip(s);
    const who = actingPlayers(s)[0];
    const legal = legalActions(viewFor(s, who));
    const quiet = (['EQUIP', 'CHOOSE_ORDER', 'PASS', 'END_TURN', 'DECLARE_ATTACK', 'DISCARD'] as const).flatMap((type) => legal.filter((a) => a.type === type))[0];
    const r = act(s, who, quiet);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}

/** O mesmo, `n` rodadas de Ataque adiante. `each` vê o começo de cada uma. */
function ahead(from: GameState, n: number, each: (s: GameState, i: number) => void = () => {}): { state: GameState; events: GameEvent[] } {
  let state = from;
  const events: GameEvent[] = [];
  for (let i = 1; i <= n; i++) {
    const r = nextAttack(state);
    state = r.state;
    events.push(...r.events);
    each(state, i);
  }
  return { state, events };
}

/** Do turno de P1 ao turno de P2, sem ataque. */
const toP2 = (s: GameState): GameState => act(s, P1, { type: 'END_TURN' }).state;

describe('Veneno (A + J)', () => {
  const s = on({ p1: { hand: ['A', 'J'] } });

  it('gasta o par e tira 50 de vida no começo das 3 rodadas de Ataque seguintes', () => {
    const r = act(s, P1, cast(s, P1, 'POISON'));
    expect(r.events).toEqual([expect.objectContaining({ type: 'EffectCast', player: P1, target: P2, effect: 'POISON' })]);
    expect(player(r.state, P1).hand).toEqual([]);
    expect(r.state.graveyard.map((c) => c.kind).sort()).toEqual(['A', 'J']);
    // Na rodada do lançamento, nada sai.
    expect(player(r.state, P2)).toMatchObject({ hp: 500, effects: { poison: 3 } });
    const hp: number[] = [];
    const end = ahead(r.state, 4, (now) => hp.push(player(now, P2).hp));
    expect(hp).toEqual([450, 400, 350, 350]);
    expect(of(end.events, 'PoisonTicked')).toEqual([2, 1, 0].map((left) => ({ type: 'PoisonTicked', player: P2, damage: 50, left })));
    expect(of(end.events, 'EffectEnded')).toEqual([{ type: 'EffectEnded', player: P2, effect: 'POISON', reason: 'TIME' }]);
    expect(player(end.state, P2)).not.toHaveProperty('effects');
    expect(player(end.state, P1).hp).toBe(500);
  });

  it('para em 1 de vida', () => {
    const low = under({ p2: { hp: 30 } }, { p2: { poison: 2 } });
    const r = ahead(low, 2);
    expect(player(r.state, P2).hp).toBe(1);
    expect(of(r.events, 'PoisonTicked').map((e) => e.damage)).toEqual([29, 0]);
    expect(types(r.events)).not.toContain('GameOver');
  });

  it('o K não segura', () => {
    const r = nextAttack(under({ p2: { guard: 3 } }, { p2: { poison: 1 } }));
    expect(player(r.state, P2)).toMatchObject({ hp: 450 });
    expect(player(r.state, P2).guard).toHaveLength(3);
  });

  it('não conta para a iniciativa', () => {
    const first = nextAttack(under({ initiative: P1 }, { p1: { poison: 2 } }));
    expect(first.state.players.map((p) => p.damageThisRound)).toEqual([0, 0]);
    expect(nextAttack(first.state).state.initiative).toBe(P1);
  });

  it('lançar de novo volta para 3 rodadas, não soma', () => {
    const again = under({ p1: { hand: ['A', 'J'] } }, { p2: { poison: 1 } });
    expect(effectsOf(act(again, P1, cast(again, P1, 'POISON')).state, P2)).toEqual({ poison: 3 });
  });
});

describe('Morte (K + J)', () => {
  it('cada numérica das duas fileiras perde 1 por 5 rodadas; quando acaba, o valor fica', () => {
    const s = on({ p1: { hand: ['K', 'J'] }, p2: { attack: [9, 10, 8], defense: [7, 10] } });
    // O gelo segura as cartas da frente para a conta olhar sempre as mesmas.
    player(s, P2).effects = { freeze: { ATK: 9, DEF: 9 } };
    const r = act(s, P1, cast(s, P1, 'DEATH'));
    expect(effectsOf(r.state, P2)).toMatchObject({ death: 5 });
    const rows: number[][] = [];
    const end = ahead(r.state, 6, (now) => rows.push([...values(player(now, P2).attackRow), ...values(player(now, P2).defenseRow)]));
    expect(rows).toEqual([5, 4, 3, 2, 1].map((_, i) => [9, 10, 8, 7, 10].map((v) => v - 1 - i)).concat([[4, 5, 3, 2, 5]]));
    expect(of(end.events, 'DeathTicked').map((e) => [e.cards.length, e.left])).toEqual([[5, 4], [5, 3], [5, 2], [5, 1], [5, 0]]);
    expect(of(end.events, 'EffectEnded')).toEqual([{ type: 'EffectEnded', player: P2, effect: 'DEATH', reason: 'TIME' }]);
    expect(player(end.state, P2).attackRow.map((c) => c.printed)).toEqual([9, 10, 8]);
  });

  it('a carta que entra depois também cai', () => {
    const s = under({ p2: { defense: [10] } }, { p2: { death: 3 } });
    const one = nextAttack(s).state;
    const late = one.deck.find((c): c is NumCard => c.kind === 'NUM' && c.value === 8)!;
    one.deck.splice(one.deck.indexOf(late), 1);
    player(one, P2).defenseRow.push(late);
    expect(values(player(nextAttack(one).state, P2).defenseRow)).toEqual([8, 7]);
  });

  it('a que chega a 0 vai ao cemitério com o valor original e sem cura', () => {
    // 4 Q e fileira de Defesa: a cura passiva valeria para uma carta que saísse no ataque.
    const s = under({ p2: { hp: 300, defense: [2, 6], defenseBuffs: ['Q', 'Q', 'Q', 'Q'] } }, { p2: { death: 2 } });
    const id = player(s, P2).defenseRow[0].id;
    const r = ahead(s, 2);
    expect(values(player(r.state, P2).defenseRow)).toEqual([4]);
    const back = [...r.state.graveyard, ...r.state.deck].find((c) => c.id === id);
    expect(back).toMatchObject({ kind: 'NUM', value: 2 });
    expect(back).not.toHaveProperty('printed');
    expect(of(r.events, 'DeathTicked')[1]).toMatchObject({ dead: [{ id, value: 0 }], left: 0 });
    expect(player(r.state, P2).hp).toBe(300);
    expect(types(r.events)).not.toContain('Healed');
  });

  it('o grupo nascido da queda não dá prêmio', () => {
    // No gelo, os 2 e os 3 param todos no 0: viram quatro iguais.
    const s = under({ p2: { defense: [2, 2, 3, 3] } }, { p2: { death: 5, freeze: { DEF: 9 } } });
    const r = ahead(s, 3);
    expect(values(player(r.state, P2).defenseRow)).toEqual([0, 0, 0, 0]);
    expect(types(r.events)).not.toContain('QuadFormed');
    expect(player(r.state, P2).resurrections).toEqual([]);
  });

  it('a quadra que cai inteira é a mesma, com o valor menor: não se desfaz nem premia de novo', () => {
    const r = nextAttack(under({ p2: { defense: [7, 7, 7, 7] } }, { p2: { death: 1 } }));
    expect(types(r.events)).not.toContain('QuadBroken');
    expect(types(r.events)).not.toContain('QuadFormed');
    expect(player(r.state, P2).quads).toEqual([{ row: 'DEF', value: 6 }]);
  });

  it('a quina que cai guarda o prêmio do Slot da Sorte', () => {
    const s = under({ config: { luckSlot: true }, p2: { defense: [7, 7, 7, 7, 7] } }, { p2: { death: 2 } });
    const i = s.deck.findIndex((c) => c.kind === 'NUM' && c.value === 9);
    const card = s.deck.splice(i, 1)[0] as NumCard;
    player(s, P2).luckPrizes = [{ row: 'DEF', value: 7, card }];
    const r = nextAttack(s);
    expect(player(r.state, P2).luckPrizes).toEqual([{ row: 'DEF', value: 6, card }]);
    expect(types(r.events)).not.toContain('LuckPrizeLost');
    checkInvariants(s, r.state, []);
  });

  it('roubada, a carta vai com o valor de agora e não cai mais', () => {
    const s = under({ p2: { defense: [9] }, turnOrder: [P1, P2] }, { p2: { death: 3 } });
    const one = nextAttack(s).state;
    const ace = one.deck.findIndex((c) => c.kind === 'A');
    player(one, P1).hand = one.deck.splice(ace, 1) as never;
    const main = act(one, one.initiative, { type: 'CHOOSE_ORDER', first: true }).state;
    const [target] = player(main, P2).defenseRow;
    const r = act(main, P1, { type: 'STEAL', cardId: handId(main, P1, 'A'), targetId: target.id, row: 'DEF' });
    expect(player(r.state, P1).defenseRow).toEqual([{ ...target, value: 8, printed: 9 }]);
    expect(values(player(nextAttack(r.state).state, P1).defenseRow)).toEqual([8]);
  });

  it('o Veneno dos dois age antes da Morte', () => {
    const r = nextAttack(under({ p1: { defense: [5] }, p2: { defense: [5] } }, { p1: { poison: 1, death: 1 }, p2: { poison: 1, death: 1 } }));
    expect(types(r.events).filter((t) => t.endsWith('Ticked'))).toEqual(['PoisonTicked', 'PoisonTicked', 'DeathTicked', 'DeathTicked']);
    expect(r.state.phase.kind).toBe('ORDER_CHOICE');
  });
});

describe('Silêncio (K + Q)', () => {
  const silenced = (p1: PlayerSetup, p2: PlayerSetup = {}, silence = 2): GameState => under({ p1, p2 }, { p1: { silence } });
  const field: PlayerSetup = { attack: [5, 6], defense: [7], attackBuffs: ['J', 'J'] };

  it.each([
    ['Veneno', ['A', 'J'], (s: GameState) => cast(s, P1, 'POISON')],
    ['Morte', ['K', 'J'], (s: GameState) => cast(s, P1, 'DEATH')],
    ['Silêncio', ['K', 'Q'], (s: GameState) => cast(s, P1, 'SILENCE')],
    ['Congelamento', ['A', 'Q'], (s: GameState) => cast(s, P1, 'FREEZE', 'ATK')],
    ['Devastação', ['K', 'A', 'J'], (s: GameState) => ({ type: 'DEVASTATE', kId: handId(s, P1, 'K'), aId: handId(s, P1, 'A'), xId: handId(s, P1, 'J'), row: 'ATK' })],
    ['Roubo S+', ['A', 'A'], (s: GameState) => ({ type: 'SUPER_STEAL', aceIds: [handId(s, P1, 'A'), handId(s, P1, 'A', 1)], targetId: player(s, P2).attackBuffs[0].id })],
    ['fusão dos três Ases', ['A', 'A', 'A'], (s: GameState) => ({ type: 'FUSE_ACES', aceIds: [handId(s, P1, 'A'), handId(s, P1, 'A', 1), handId(s, P1, 'A', 2)] })],
  ] as Array<[string, PlayerSetup['hand'], (s: GameState) => Action]>)('no turno, barra o combo: %s', (_name, hand, action) => {
    const s = silenced({ hand }, field);
    const { type } = action(s);
    expect(actErr(s, P1, action(s))).toBe('SILENCED');
    const same = (a: Action): boolean => a.type === type && (a.type !== 'CAST_EFFECT' || a.effect === (action(s) as typeof a).effect);
    expect(has(s, P1, same)).toBe(false);
    expect(blockedActions(viewFor(s, P1)).some((b) => b.reason === 'SILENCED' && same(b.action))).toBe(true);
  });

  it('na reação, barra o Reflect e o Reflect contra Reflect', () => {
    const reflect = (s: GameState, who: PlayerId, type: 'REFLECT' | 'CANCEL_REFLECT'): Action => ({ type, kId: handId(s, who, 'K'), jId: handId(s, who, 'J'), qId: handId(s, who, 'Q') });
    const combo: PlayerSetup = { hand: ['K', 'J', 'Q'], attack: [9] };
    const hit = act(under({ p1: combo, p2: combo }, { p2: { silence: 2 } }), P1, { type: 'DECLARE_ATTACK' }).state;
    expect(actErr(hit, P2, reflect(hit, P2, 'REFLECT'))).toBe('SILENCED');
    expect(has(hit, P2, (a) => a.type === 'REFLECT')).toBe(false);
    const back = steps(under({ p1: combo, p2: combo }, { p1: { silence: 2 } }), [[P1, { type: 'DECLARE_ATTACK' }]]).state;
    const answered = act(back, P2, reflect(back, P2, 'REFLECT')).state;
    // O ataque de quem está em silêncio volta: sem a resposta, a janela nem tem o que oferecer.
    if (answered.phase.kind === 'REACTION') {
      expect(actErr(answered, P1, reflect(answered, P1, 'CANCEL_REFLECT'))).toBe('SILENCED');
      expect(has(answered, P1, (a) => a.type === 'CANCEL_REFLECT')).toBe(false);
    }
  });

  it('Ás, J, Q, K, Sacrifício e Purificação seguem legais', () => {
    const s = silenced({ hand: ['A', 'J', 'Q', 'K'] }, { ...field, defenseBuffs: ['Q'] });
    const legal = legalActions(viewFor(s, P1));
    for (const type of ['TRAP', 'STEAL', 'PLAY_J', 'PLAY_Q', 'PLAY_K', 'SACRIFICE'] as const) {
      const action = legal.find((a) => a.type === type);
      expect(action, type).toBeDefined();
      act(s, P1, action!);
    }
    expect(effectsOf(act(s, P1, cast(s, P1, 'PURIFY')).state, P1)).toEqual({});
  });

  it('o Juízo Final vence em silêncio', () => {
    const s = silenced({ hand: ['K'], guard: 3 });
    const r = act(s, P1, { type: 'PLAY_K', cardIds: [handId(s, P1, 'K')] });
    const end = r.state.phase.kind === 'REACTION' ? act(r.state, P2, { type: 'PASS' }) : r;
    expect(end.state.phase).toMatchObject({ kind: 'GAME_OVER', result: { reason: 'EXODIA' } });
  });

  it('com 4 J o ataque é o comum: ×5, 1 K segura, e o Absoluto continua armado para depois', () => {
    const setup4 = (guard: number): GameState => silenced({ attack: [10, 10], attackBuffs: ['J', 'J', 'J', 'J'] }, { guard }, 1);
    const free = setup4(0);
    expect(absoluteAttackArmed(player(free, P1), free.config)).toBe(false);
    const hit = steps(free, [[P1, { type: 'DECLARE_ATTACK' }], [P2, { type: 'PASS' }]]);
    expect(attackPower(player(free, P1))).toBe(100);
    expect(player(hit.state, P2).hp).toBe(400);
    expect(types(hit.events)).not.toContain('AbsoluteAttack');
    // O turno acabou e o Silêncio com ele: o Absoluto não foi gasto.
    expect(player(hit.state, P1).absoluteSpent).toBeUndefined();
    expect(absoluteAttackArmed(player(hit.state, P1), hit.state.config)).toBe(true);
    const held = steps(setup4(1), [[P1, { type: 'DECLARE_ATTACK' }], [P2, { type: 'PASS' }]]);
    expect(player(held.state, P2)).toMatchObject({ hp: 500, guard: [] });
  });

  it('o escudo da 4ª Q liga quando o Silêncio acaba', () => {
    const s = silenced({ hand: ['Q'], defenseBuffs: ['Q', 'Q', 'Q'] }, {}, 1);
    const put = act(s, P1, { type: 'PLAY_Q', cardId: handId(s, P1, 'Q') });
    expect(player(put.state, P1)).toMatchObject({ absoluteDefense: false, effects: { silence: 1, shieldOwed: true } });
    expect(types(put.events)).not.toContain('AbsoluteDefenseStarted');
    const end = act(put.state, P1, { type: 'END_TURN' });
    expect(player(end.state, P1).absoluteDefense).toBe(true);
    expect(player(end.state, P1)).not.toHaveProperty('effects');
    expect(types(end.events).slice(0, 2)).toEqual(['EffectEnded', 'AbsoluteDefenseStarted']);
  });

  it('se uma das 4 Q sai antes, o escudo não liga', () => {
    const s = silenced({ hand: ['Q'], defenseBuffs: ['Q', 'Q', 'Q'] }, {}, 1);
    const put = act(s, P1, { type: 'PLAY_Q', cardId: handId(s, P1, 'Q') }).state;
    put.graveyard.push(player(put, P1).defenseBuffs.pop()!);
    expect(player(act(put, P1, { type: 'END_TURN' }).state, P1).absoluteDefense).toBe(false);
  });

  it('dura os 2 turnos seguintes de quem o sofre', () => {
    const s = on({ p1: { hand: ['K', 'Q'] } });
    const r = act(s, P1, cast(s, P1, 'SILENCE'));
    expect(effectsOf(r.state, P2)).toEqual({ silence: 2 });
    // P1 encerra: o turno dele não conta.
    const p2 = toP2(r.state);
    expect(effectsOf(p2, P2)).toEqual({ silence: 2 });
    const one = act(p2, P2, { type: 'END_TURN' }).state;
    expect(effectsOf(one, P2)).toEqual({ silence: 1 });
    expect(isSilenced(player(ahead(one, 2).state, P2))).toBe(false);
  });

  it('defender conta como um turno, se o Silêncio já valia na escolha', () => {
    const s = under({ initiative: P2, turnOrder: [P2, P1], phase: { kind: 'ORDER_CHOICE', player: P2 } }, { p2: { silence: 2 } });
    const defended = act(s, P2, { type: 'DEFEND' }).state;
    expect(effectsOf(act(defended, P1, { type: 'END_TURN' }).state, P2)).toEqual({ silence: 1 });
  });

  it('lançado em quem já defendeu, a rodada não conta', () => {
    for (const before of [undefined, { silence: 1 }]) {
      const s = under({ p1: { hand: ['K', 'Q'] }, initiative: P2, turnOrder: [P2, P1], phase: { kind: 'ORDER_CHOICE', player: P2 } }, { p2: before });
      const defended = act(s, P2, { type: 'DEFEND' }).state;
      const r = steps(defended, [[P1, cast(defended, P1, 'SILENCE')], [P1, { type: 'END_TURN' }]]);
      expect(effectsOf(r.state, P2)).toEqual({ silence: 2 });
    }
  });
});

describe('Congelamento (A + Q)', () => {
  const FULL: Rank[] = [2, 3, 4, 5, 6, 7, 8];

  it('a carta da frente fica depois do ataque e não cura', () => {
    const s = under({ p1: { attack: [9, 4] }, p2: { hp: 300, defense: [3, 6], defenseBuffs: ['Q', 'Q'] } }, { p1: { freeze: { ATK: 2 } }, p2: { freeze: { DEF: 2 } } });
    const r = steps(s, [[P1, { type: 'DECLARE_ATTACK' }], [P2, { type: 'PASS' }]]);
    expect(values(player(r.state, P1).attackRow)).toEqual([9, 4]);
    expect(values(player(r.state, P2).defenseRow)).toEqual([3, 6]);
    expect(of(r.events, 'RowCardKept').map((e) => [e.player, e.row, e.reason])).toEqual([[P1, 'ATK', 'FROZEN'], [P2, 'DEF', 'FROZEN']]);
    expect(types(r.events)).not.toContain('Healed');
  });

  it('a Devastação e o Roubo não alcançam a fileira; a outra segue exposta', () => {
    const s = under({ p1: { hand: ['K', 'A', 'J', 'Q'] }, p2: { attack: [9], defense: [8] } }, { p2: { freeze: { ATK: 3 } } });
    const [atk] = player(s, P2).attackRow;
    const id = (k: SpecialKind): string => handId(s, P1, k);
    expect(actErr(s, P1, { type: 'DEVASTATE', kId: id('K'), aId: id('A'), xId: id('J'), row: 'ATK' })).toBe('ROW_FROZEN');
    expect(actErr(s, P1, { type: 'STEAL', cardId: id('A'), targetId: atk.id, row: 'ATK' })).toBe('ROW_FROZEN');
    const legal = legalActions(viewFor(s, P1));
    expect(legal.flatMap((a) => (a.type === 'DEVASTATE' ? [a.row] : []))).toEqual(['DEF']);
    expect(new Set(legal.flatMap((a) => (a.type === 'STEAL' ? [a.targetId] : [])))).toEqual(new Set([player(s, P2).defenseRow[0].id]));
  });

  it('as especiais do dono seguem expostas à Armadilha e ao Sacrifício', () => {
    const s = under({ p1: { hand: ['A', 'J'] }, p2: { attack: [9], attackBuffs: ['J'], guard: 1 } }, { p2: { freeze: { ATK: 3, DEF: 3 } } });
    expect(has(s, P1, (a) => a.type === 'TRAP')).toBe(true);
    expect(has(s, P1, (a) => a.type === 'SACRIFICE')).toBe(true);
  });

  it('a Devastação devolvida não derruba a fileira congelada de quem lançou', () => {
    const s = under({ p1: { hand: ['K', 'A', 'J'], attack: [9, 5] }, p2: { hand: ['K', 'J', 'Q'], attack: [4] } }, { p1: { freeze: { ATK: 2 } } });
    const sent = act(s, P1, { type: 'DEVASTATE', kId: handId(s, P1, 'K'), aId: handId(s, P1, 'A'), xId: handId(s, P1, 'J'), row: 'ATK' }).state;
    let r = act(sent, P2, { type: 'REFLECT', kId: handId(sent, P2, 'K'), jId: handId(sent, P2, 'J'), qId: handId(sent, P2, 'Q') });
    if (r.state.phase.kind === 'REACTION') r = act(r.state, P1, { type: 'PASS' });
    expect(values(player(r.state, P1).attackRow)).toEqual([9, 5]);
    expect(of(r.events, 'DevastationCanceled')).toEqual([{ type: 'DevastationCanceled', player: P1, reason: 'FROZEN' }]);
  });

  describe('com a fileira congelada cheia', () => {
    const steal = (defense: Rank[], freeze: PlayerEffects['freeze']) => {
      const s = under({ p1: { hand: ['A'], attack: FULL, defense }, p2: { attack: [10] } }, { p1: { freeze } });
      const r = act(s, P1, { type: 'STEAL', cardId: handId(s, P1, 'A'), targetId: player(s, P2).attackRow[0].id, row: 'ATK' });
      checkInvariants(s, r.state, r.events);
      return { s, r, me: player(r.state, P1) };
    };

    it('a carta nova vai para a outra', () => {
      const { s, me } = steal([9], { ATK: 2 });
      expect(values(me.attackRow)).toEqual(FULL);
      expect(values(me.defenseRow)).toEqual([9, 10]);
      expect(legalActions(viewFor(s, P1)).flatMap((a) => (a.type === 'STEAL' ? [a.row] : []))).toEqual(['DEF']);
    });

    it('com a outra cheia e solta, entra no lugar da última', () => {
      expect(values(steal([9, 9, 9, 2, 3, 4, 5], { ATK: 2 }).me.defenseRow)).toEqual([9, 9, 9, 2, 3, 4, 10]);
    });

    it('com as duas congeladas e cheias, a roubada vai ao cemitério', () => {
      const { r, me } = steal([9, 9, 9, 2, 3, 4, 5], { ATK: 2, DEF: 2 });
      expect([values(me.attackRow), values(me.defenseRow)]).toEqual([FULL, [9, 9, 9, 2, 3, 4, 5]]);
      expect(r.state.graveyard.map((c) => (c.kind === 'NUM' ? c.value : c.kind)).sort()).toEqual([10, 'A']);
    });

    const equipping = (freeze: PlayerEffects['freeze']): GameState =>
      under({ p1: { attack: FULL, defense: [9, 9, 9, 2, 3, 4, 5], pending: [10] }, phase: { kind: 'EQUIP' }, roundKind: 'EQUIP', round: 4 }, { p1: { freeze } });
    const equips = (s: GameState): string[] => legalActions(viewFor(s, P1)).flatMap((a) => (a.type === 'EQUIP' ? [a.destinations.join()] : [])).sort();

    it('no Equipar com a outra cheia: troca a última dela ou descarta', () => {
      const s = equipping({ ATK: 2 });
      expect([...new Set(equips(s))]).toEqual(['DISCARD', 'REPLACE_LAST_DEF']);
      expect(actErr(s, P1, { type: 'EQUIP', destinations: ['REPLACE_LAST_ATK'] })).toBe('ROW_FROZEN');
    });

    it('no Equipar com as duas congeladas e cheias: só descarta', () => {
      expect([...new Set(equips(equipping({ ATK: 2, DEF: 1 })))]).toEqual(['DISCARD']);
    });

    it('a Ressurreição não entra nela', () => {
      const s = equipping({ ATK: 2 });
      expect(resurrectionRows(s.config, player(s, P1))).toMatchObject({ ATK: { kind: 'BLOCKED', reason: 'FROZEN' }, DEF: { kind: 'REPLACE' } });
    });
  });

  it('com a Morte, o 0 fica até o gelo acabar e aí vai ao cemitério sem cura', () => {
    const s = under({ p2: { hp: 300, defense: [2, 9], defenseBuffs: ['Q', 'Q'] } }, { p2: { death: 5, freeze: { DEF: 3 } } });
    const two = ahead(s, 2);
    expect(values(player(two.state, P2).defenseRow)).toEqual([0, 7]);
    expect(of(two.events, 'DeathTicked').every((e) => e.dead.length === 0)).toBe(true);
    const three = nextAttack(two.state);
    // O gelo acaba no fim da rodada, antes da queda seguinte. O 0 nunca passa abaixo dele.
    expect(of(three.events, 'EffectEnded')).toEqual([{ type: 'EffectEnded', player: P2, effect: 'FREEZE', reason: 'TIME', row: 'DEF', dead: [expect.objectContaining({ value: 0, printed: 2 })] }]);
    expect(values(player(three.state, P2).defenseRow)).toEqual([6]);
    expect(player(three.state, P2).hp).toBe(300);
  });

  it('dura 3 rodadas de Ataque, contando a atual, e cada fileira tem a sua contagem', () => {
    const s = under({ p1: { hand: ['A', 'Q'] } }, { p1: { freeze: { DEF: 1 } } });
    const r = act(s, P1, cast(s, P1, 'FREEZE', 'ATK'));
    expect(r.events).toEqual([expect.objectContaining({ type: 'EffectCast', player: P1, target: P1, effect: 'FREEZE', row: 'ATK' })]);
    expect(effectsOf(r.state, P1)).toEqual({ freeze: { ATK: 3, DEF: 1 } });
    const seen: Array<PlayerEffects['freeze']> = [];
    ahead(r.state, 3, (now) => seen.push(effectsOf(now, P1).freeze));
    expect(seen).toEqual([{ ATK: 2 }, { ATK: 1 }, undefined]);
  });

  it('pode congelar uma fileira vazia, e só uma das suas', () => {
    const s = on({ p1: { hand: ['A', 'Q'] } });
    expect(isFrozen(player(act(s, P1, cast(s, P1, 'FREEZE', 'DEF')).state, P1), 'DEF')).toBe(true);
    expect(actErr(s, P1, cast(s, P1, 'FREEZE'))).toBe('INVALID_TARGET');
  });
});

describe('Purificação (A + K) e o que vale para os cinco', () => {
  it('tira os três de uma vez, também em silêncio; a vida e os valores perdidos não voltam', () => {
    const s = under({ p1: { hp: 400, hand: ['A', 'K'], defense: [5] } }, { p1: { poison: 2, death: 3, silence: 1, freeze: { DEF: 2 } } });
    player(s, P1).defenseRow[0] = { ...player(s, P1).defenseRow[0], value: 4 as Rank, printed: 5 as Rank };
    const r = act(s, P1, cast(s, P1, 'PURIFY'));
    expect(player(r.state, P1)).toMatchObject({ hp: 400, defenseRow: [{ value: 4, printed: 5 }] });
    // O gelo é bom para ele: fica.
    expect(effectsOf(r.state, P1)).toEqual({ freeze: { DEF: 2 } });
    expect(of(r.events, 'EffectEnded').map((e) => [e.effect, e.reason])).toEqual([['POISON', 'PURIFIED'], ['DEATH', 'PURIFIED'], ['SILENCE', 'PURIFIED']]);
  });

  it('liga na hora o escudo que o Silêncio segurava', () => {
    const s = under({ p1: { hand: ['A', 'K'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'] } }, { p1: { silence: 2, shieldOwed: true } });
    expect(player(act(s, P1, cast(s, P1, 'PURIFY')).state, P1).absoluteDefense).toBe(true);
  });

  it('sem efeito ruim, é recusada: o gelo não conta', () => {
    const s = under({ p1: { hand: ['A', 'K'] } }, { p1: { freeze: { ATK: 2 } } });
    expect(hasBadEffect(player(s, P1))).toBe(false);
    expect(actErr(s, P1, cast(s, P1, 'PURIFY'))).toBe('INVALID_TARGET');
    expect(has(s, P1, (a) => a.type === 'CAST_EFFECT' && a.effect === 'PURIFY')).toBe(false);
  });

  it('o escudo barra Veneno, Morte e Silêncio, e o que já estava ativo continua', () => {
    const s = under({ p1: { hand: ['A', 'J', 'K', 'Q'] }, p2: { absoluteDefense: true, defenseBuffs: ['Q', 'Q', 'Q'] } }, { p2: { poison: 2 } });
    for (const effect of ['POISON', 'DEATH', 'SILENCE'] as const) expect(actErr(s, P1, cast(s, P1, effect))).toBe('TARGET_PROTECTED');
    const effects = (actions: Action[]): EffectName[] => [...new Set(actions.flatMap((a) => (a.type === 'CAST_EFFECT' ? [a.effect] : [])))];
    expect(effects(legalActions(viewFor(s, P1)))).toEqual(['FREEZE']);
    expect(effects(blockedActions(viewFor(s, P1)).flatMap((b) => (b.reason === 'TARGET_PROTECTED' ? [b.action] : [])))).toEqual(['POISON', 'DEATH', 'SILENCE']);
    expect(player(nextAttack(s).state, P2).hp).toBe(450);
  });

  it('o J e a Q do par não contam no limite da iniciativa', () => {
    const s = on({ initiative: P1, p1: { hand: ['J', 'J', 'A', 'Q', 'Q', 'A'] } });
    const r = steps(s, [[P1, cast(s, P1, 'POISON')], [P1, { ...cast(s, P1, 'FREEZE', 'ATK'), cardIds: [handId(s, P1, 'A', 1), handId(s, P1, 'Q')] } as Action]]).state;
    expect(has(r, P1, (a) => a.type === 'PLAY_J')).toBe(true);
    expect(has(r, P1, (a) => a.type === 'PLAY_Q')).toBe(true);
  });

  it('o Selvagem faz A, J ou Q, nunca K', () => {
    const wild = (hand: PlayerSetup['hand']): GameState => under({ p1: { hand } }, { p1: { poison: 1 } });
    for (const [effect, hand, as] of [
      ['POISON', ['W', 'J'], ['WILD', 'J']],
      ['POISON', ['A', 'W'], ['A', 'WILD']],
      ['POISON', ['W', 'W'], ['WILD', 'WILD']],
      ['DEATH', ['K', 'W'], ['K', 'WILD']],
      ['SILENCE', ['K', 'W'], ['K', 'WILD']],
      ['PURIFY', ['W', 'K'], ['WILD', 'K']],
    ] as Array<[EffectName, PlayerSetup['hand'], [SpecialKind, SpecialKind]]>) {
      const s = wild(hand);
      expect(has(s, P1, (a) => a.type === 'CAST_EFFECT' && a.effect === effect)).toBe(true);
      act(s, P1, cast(s, P1, effect, undefined, as));
    }
    const s = wild(['W', 'J']);
    expect(actErr(s, P1, cast(s, P1, 'DEATH', undefined, ['WILD', 'J']))).toBe('INVALID_CARD');
    expect(has(s, P1, (a) => a.type === 'CAST_EFFECT' && a.effect === 'DEATH')).toBe(false);
  });

  it('o par repetido, fora do turno ou de um efeito desconhecido é recusado', () => {
    const s = on({ p1: { hand: ['W', 'W'] }, p2: { hand: ['A', 'J'] } });
    const id = handId(s, P1, 'WILD');
    expect(actErr(s, P1, { type: 'CAST_EFFECT', effect: 'POISON', cardIds: [id, id] })).toBe('DUPLICATE_CARDS');
    expect(actErr(s, P2, cast(s, P2, 'POISON'))).toBe('NOT_YOUR_TURN');
    expect(actErr(s, P1, { type: 'CAST_EFFECT', effect: 'toString' as EffectName, cardIds: [id, handId(s, P1, 'WILD', 1)] })).toBe('INVALID_ACTION');
  });

  it('a carta que só serve num par tem jogada', () => {
    const s = on({ p1: { hand: ['A', 'J'], attackBuffs: ['J', 'J', 'J', 'J'] } });
    expect(noPlayReason(viewFor(s, P1), player(s, P1).hand.find((c) => c.kind === 'A')!)).toBeNull();
  });

  it('os efeitos ativos são públicos', () => {
    const s = under({}, { p2: { poison: 2 } });
    expect(viewFor(s, P1).opponent.effects).toEqual({ poison: 2 });
    expect(viewFor(s, P1).self).not.toHaveProperty('effects');
  });
});

describe('a chave `effects` da configuração', () => {
  it('vem ligada, com os números da regra aprovada; sem ela, a ação é recusada, nada é oferecido e nenhum campo novo aparece', () => {
    expect(makeConfig().effects).toEqual({ poison: { damage: 50, rounds: 3 }, death: { rounds: 5 }, silence: { turns: 2 }, freeze: { rounds: 3 } });
    const s = setup({ config: { effects: undefined }, p1: { hand: ['A', 'J', 'K', 'Q'] } });
    expect(actErr(s, P1, cast(s, P1, 'POISON'))).toBe('INVALID_ACTION');
    expect(has(s, P1, (a) => a.type === 'CAST_EFFECT')).toBe(false);
    expect(JSON.stringify(nextAttack(s).state)).not.toMatch(/"effects"|"printed"|"defendedSilenced"/);
  });

  it('só aceita inteiros a partir de 1', () => {
    expect(validateConfig(makeConfig({ effects: EFFECTS }))).toBeNull();
    for (const bad of [
      { ...EFFECTS, poison: { damage: 0, rounds: 3 } },
      { ...EFFECTS, death: { rounds: 1.5 } },
      { ...EFFECTS, silence: { turns: -1 } },
      { poison: EFFECTS.poison } as typeof EFFECTS,
    ]) {
      expect(validateConfig(makeConfig({ effects: bad }))?.message).toMatch(/effects/);
    }
  });
});
