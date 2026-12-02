// O limite da iniciativa ao pôr nos Bônus (regra 10, decisoes.md 2026-12-01 (25)): no turno de Ataque, quem tem a iniciativa põe no máximo
// 1 J e 1 Q nos Bônus (o Selvagem conta pelo papel); o segundo do mesmo papel não é jogada e fica na mão. Quem não tem a iniciativa não tem
// limite; os combos não contam. A chave `initiativeBuffCap` está no `DEFAULT_CONFIG`; uma config gravada sem ela roda sem o limite.
import { describe, expect, it } from 'vitest';
import { legalActions } from '../src/legal-actions.ts';
import { noPlayReason } from '../src/no-play.ts';
import type { Action, GameState, PlayerId, SpecialCard } from '../src/types.ts';
import { viewFor } from '../src/view.ts';
import { P1, P2, act, actErr, handId, player, setup, steps, type Setup } from './helpers.ts';

const plays = (s: GameState, who: PlayerId, type: Action['type']): Action[] =>
  legalActions(viewFor(s, who)).filter((a) => a.type === type);
const card = (s: GameState, who: PlayerId, id: string): SpecialCard => player(s, who).hand.find((c) => c.id === id)!;

/** P1 tem a iniciativa e o turno (o padrão do `setup`). */
const mine = (spec: Setup = {}): GameState => setup(spec);

describe('o limite da iniciativa ao pôr nos Bônus (regra 10)', () => {
  it('com a iniciativa, o 2º J do turno não é jogada: some da lista e o motor recusa', () => {
    const s = mine({ p1: { hand: ['J', 'J'] } });
    const a = act(s, P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J') });
    expect(plays(a.state, P1, 'PLAY_J')).toEqual([]);
    expect(actErr(a.state, P1, { type: 'PLAY_J', cardId: handId(a.state, P1, 'J') })).toBe('INITIATIVE_LIMIT');
    expect(player(a.state, P1).hand.map((c) => c.kind)).toEqual(['J']);
    expect(player(a.state, P1).attackBuffs).toHaveLength(1);
  });

  it('a 2ª Q também; o J e a Q são limites separados', () => {
    const s = mine({ p1: { hand: ['J', 'Q', 'Q'] } });
    const r = steps(s, [
      [P1, { type: 'PLAY_Q', cardId: handId(s, P1, 'Q') }],
      [P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J') }],
    ]);
    expect(plays(r.state, P1, 'PLAY_Q')).toEqual([]);
    expect(actErr(r.state, P1, { type: 'PLAY_Q', cardId: handId(r.state, P1, 'Q') })).toBe('INITIATIVE_LIMIT');
    expect(player(r.state, P1).attackBuffs).toHaveLength(1);
    expect(player(r.state, P1).defenseBuffs).toHaveLength(1);
  });

  it('o Selvagem conta pelo papel: depois do J, ele não entra como J, mas entra como Q', () => {
    const s = mine({ p1: { hand: ['J', 'W'] } });
    const a = act(s, P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J') });
    const wild = handId(a.state, P1, 'WILD');
    expect(actErr(a.state, P1, { type: 'PLAY_J', cardId: wild })).toBe('INITIATIVE_LIMIT');
    expect(plays(a.state, P1, 'PLAY_Q')).toEqual([{ type: 'PLAY_Q', cardId: wild }]);
    const b = act(a.state, P1, { type: 'PLAY_Q', cardId: wild });
    expect(player(b.state, P1).defenseBuffs.map((c) => c.kind)).toEqual(['WILD']);
  });

  it('o Selvagem posto como J gasta o J do turno', () => {
    const s = mine({ p1: { hand: ['W', 'J'] } });
    const a = act(s, P1, { type: 'PLAY_J', cardId: handId(s, P1, 'WILD') });
    expect(actErr(a.state, P1, { type: 'PLAY_J', cardId: handId(a.state, P1, 'J') })).toBe('INITIATIVE_LIMIT');
  });

  it('sem a iniciativa, não há limite', () => {
    const s = mine({ initiative: P2, p1: { hand: ['J', 'J', 'Q', 'Q'] } });
    const r = steps(s, [
      [P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J', 0) }],
      [P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J', 1) }],
      [P1, { type: 'PLAY_Q', cardId: handId(s, P1, 'Q', 0) }],
      [P1, { type: 'PLAY_Q', cardId: handId(s, P1, 'Q', 1) }],
    ]);
    expect(player(r.state, P1).attackBuffs).toHaveLength(2);
    expect(player(r.state, P1).defenseBuffs).toHaveLength(2);
  });

  it('o turno seguinte libera de novo (o contador zera no começo de cada turno)', () => {
    const s = mine({ p1: { hand: ['J', 'J'] } });
    const a = steps(s, [
      [P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J') }],
      [P1, { type: 'END_TURN' }],
    ]);
    expect(a.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P2 });
    // O turno de P2 (sem a iniciativa) não herda o J de P1.
    expect(a.state.turnBuffs).toEqual({ J: false, Q: false });
  });

  it('a janela de reação no meio do turno não zera o contador: J, K, o oponente passa, e o 2º J segue barrado', () => {
    const s = mine({ p1: { hand: ['J', 'J', 'K'] } });
    const r = steps(s, [
      [P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J') }],
      [P1, { type: 'PLAY_K', cardIds: [handId(s, P1, 'K')] }],
      [P2, { type: 'PASS' }],
    ]);
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(actErr(r.state, P1, { type: 'PLAY_J', cardId: handId(r.state, P1, 'J') })).toBe('INITIATIVE_LIMIT');
  });

  it('a Armadilha do oponente na janela do K também não zera o contador', () => {
    const s = mine({ p1: { hand: ['J', 'J', 'K'] }, p2: { hand: ['A'] } });
    const a = steps(s, [
      [P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J') }],
      [P1, { type: 'PLAY_K', cardIds: [handId(s, P1, 'K')] }],
    ]);
    // Contra K jogado, a Armadilha só mira a Guarda: o K sai, e o J segue na mesa.
    const b = steps(a.state, [
      [P2, { type: 'TRAP', cardId: handId(a.state, P2, 'A'), targetId: player(a.state, P1).guard[0]!.id }],
      [P2, { type: 'PASS' }],
    ]);
    expect(b.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(actErr(b.state, P1, { type: 'PLAY_J', cardId: handId(b.state, P1, 'J') })).toBe('INITIATIVE_LIMIT');
  });

  it('o combo não conta: depois de pôr um J, o Sacrifício com outro J segue permitido', () => {
    const s = mine({ p1: { hand: ['J', 'J'] }, p2: { attackBuffs: ['J'] } });
    const a = act(s, P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J') });
    const target = player(a.state, P2).attackBuffs[0]!.id;
    const b = act(a.state, P1, { type: 'SACRIFICE', cardId: handId(a.state, P1, 'J'), targetId: target });
    expect(player(b.state, P2).attackBuffs).toHaveLength(0);
  });

  it('o combo antes não gasta o limite: o Sacrifício com J e depois o J nos Bônus', () => {
    const s = mine({ p1: { hand: ['J', 'J'] }, p2: { attackBuffs: ['J'] } });
    const a = act(s, P1, {
      type: 'SACRIFICE',
      cardId: handId(s, P1, 'J'),
      targetId: player(s, P2).attackBuffs[0]!.id,
    });
    const b = act(a.state, P1, { type: 'PLAY_J', cardId: handId(a.state, P1, 'J') });
    expect(player(b.state, P1).attackBuffs).toHaveLength(1);
  });

  it('o motivo do cadeado: INITIATIVE_LIMIT; com os Bônus cheios, BUFF_LIMIT vem antes', () => {
    const s = mine({ p1: { hand: ['J', 'J'] } });
    const a = act(s, P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J') });
    const j = card(a.state, P1, handId(a.state, P1, 'J'));
    expect(noPlayReason(viewFor(a.state, P1), j)).toBe('INITIATIVE_LIMIT');

    const full = mine({ p1: { hand: ['J', 'J'], attackBuffs: ['J', 'J', 'J'] } });
    const b = act(full, P1, { type: 'PLAY_J', cardId: handId(full, P1, 'J') });
    expect(noPlayReason(viewFor(b.state, P1), card(b.state, P1, handId(b.state, P1, 'J')))).toBe('BUFF_LIMIT');
  });

  it('a visão traz o contador do turno', () => {
    const s = mine({ p1: { hand: ['J'] } });
    const a = act(s, P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J') });
    expect(viewFor(a.state, P1).turnBuffs).toEqual({ J: true, Q: false });
    expect(viewFor(a.state, P2).turnBuffs).toEqual({ J: true, Q: false });
  });

  it('config sem a chave (replay de antes da regra 10): sem limite', () => {
    const s = mine({ p1: { hand: ['J', 'J'] } });
    delete s.config.initiativeBuffCap;
    const r = steps(s, [
      [P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J', 0) }],
      [P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J', 1) }],
    ]);
    expect(player(r.state, P1).attackBuffs).toHaveLength(2);
  });

  it('a regra vale no padrão e o corte ao receber da regra 9 saiu dele', async () => {
    const { DEFAULT_CONFIG } = await import('../src/config.ts');
    expect(DEFAULT_CONFIG.initiativeBuffCap).toBe(true);
    expect(DEFAULT_CONFIG.initiativeFaceCap).toBeUndefined();
  });
});
