// Roubo S+ (spec 2026-12-03-roubo-s-mais-design.md): 2 Ases da mão (o Selvagem vale como A) levam um J dos Bônus de Ataque do oponente para
// o fim dos seus Bônus de Ataque, ou uma Q dos Bônus de Defesa dele para o fim dos seus. Os Ases vão ao cemitério. Não conta no limite da
// iniciativa, não abre janela de reação, não mexe na vida. O escudo da Defesa Absoluta dele bloqueia; a sua zona cheia também.
import { describe, expect, it } from 'vitest';
import type { Action, GameState, PlayerId, SpecialKind } from '../src/types.ts';
import { blockedActions } from '../src/blocked-actions.ts';
import { legalActions } from '../src/legal-actions.ts';
import { noPlayReason } from '../src/no-play.ts';
import { viewFor } from '../src/view.ts';
import { P1, P2, act, actErr, handId, player, setup } from './helpers.ts';

/** O Roubo S+ de `who` com os Ases `aces` (por tipo, na ordem da mão) sobre a carta `targetId` do oponente. */
function superStealOf(s: GameState, targetId: string, aces: [SpecialKind, SpecialKind] = ['A', 'A'], who: PlayerId = P1): Action {
  const first = handId(s, who, aces[0]);
  const second = handId(s, who, aces[1], aces[0] === aces[1] ? 1 : 0);
  return { type: 'SUPER_STEAL', aceIds: [first, second], targetId };
}

describe('Roubo S+', () => {
  it('leva o J dos Bônus de Ataque dele para o fim dos seus; os 2 Ases vão ao cemitério', () => {
    const s = setup({ p1: { hand: ['A', 'A'], attackBuffs: ['J'] }, p2: { attackBuffs: ['J', 'J'] } });
    const target = player(s, P2).attackBuffs[1]!;
    const r = act(s, P1, superStealOf(s, target.id));
    expect(player(r.state, P2).attackBuffs).toHaveLength(1);
    expect(player(r.state, P1).attackBuffs).toHaveLength(2);
    expect(player(r.state, P1).attackBuffs[1]!.id).toBe(target.id);
    expect(player(r.state, P1).hand).toHaveLength(0);
    expect(r.state.graveyard.map((c) => c.kind)).toEqual(['A', 'A']);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'BuffStolen', player: P1, from: P2, as: 'J', card: target }));
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
  });

  it('a Q vai para os seus Bônus de Defesa; a 4ª liga o seu escudo', () => {
    const s = setup({ p1: { hand: ['A', 'A'], defenseBuffs: ['Q', 'Q', 'Q'] }, p2: { defenseBuffs: ['Q'] } });
    const target = player(s, P2).defenseBuffs[0]!;
    const r = act(s, P1, superStealOf(s, target.id));
    expect(player(r.state, P1).defenseBuffs.map((c) => c.id).at(-1)).toBe(target.id);
    expect(player(r.state, P1).absoluteDefense).toBe(true);
    expect(r.events).toContainEqual({ type: 'AbsoluteDefenseStarted', player: P1 });
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'BuffStolen', as: 'Q' }));
  });

  it('não conta no limite da iniciativa (regra 10): o J do turno continua valendo, antes ou depois', () => {
    const before = setup({ p1: { hand: ['A', 'A', 'J'] }, p2: { attackBuffs: ['J'] }, initiative: P1 });
    const played = act(before, P1, { type: 'PLAY_J', cardId: handId(before, P1, 'J') }).state;
    const stolen = act(played, P1, superStealOf(played, player(played, P2).attackBuffs[0]!.id)).state;
    expect(stolen.turnBuffs).toEqual({ J: true, Q: false });
    expect(player(stolen, P1).attackBuffs).toHaveLength(2);

    const first = act(before, P1, superStealOf(before, player(before, P2).attackBuffs[0]!.id)).state;
    expect(first.turnBuffs).toEqual({ J: false, Q: false });
    const then = act(first, P1, { type: 'PLAY_J', cardId: handId(first, P1, 'J') }).state;
    expect(player(then, P1).attackBuffs).toHaveLength(2);
  });

  it('não abre janela de reação nem mexe na vida ou no dano da rodada', () => {
    const s = setup({ p1: { hand: ['A', 'A'], hp: 50 }, p2: { attackBuffs: ['J'], hp: 60 } });
    const r = act(s, P1, superStealOf(s, player(s, P2).attackBuffs[0]!.id));
    expect(r.events.some((e) => e.type === 'ReactionWindowOpened')).toBe(false);
    expect(player(r.state, P1).hp).toBe(50);
    expect(player(r.state, P2).hp).toBe(60);
    expect(player(r.state, P1).damageThisRound).toBe(0);
  });

  it('A + Selvagem e Selvagem + Selvagem também roubam', () => {
    for (const aces of [['A', 'WILD'], ['WILD', 'WILD']] as const) {
      const hand = aces.map((k) => (k === 'WILD' ? 'W' : 'A')) as Array<'A' | 'W'>;
      const s = setup({ p1: { hand }, p2: { attackBuffs: ['J'] } });
      const r = act(s, P1, superStealOf(s, player(s, P2).attackBuffs[0]!.id, [...aces]));
      expect(player(r.state, P1).attackBuffs).toHaveLength(1);
      expect(r.state.graveyard.map((c) => c.kind).sort()).toEqual([...aces].sort());
    }
  });

  it('com uma carta a mais na mão, o par escolhido é o que sai: A + Selvagem de [A, A, W] e Selvagem + Selvagem de [A, W, W]', () => {
    for (const { hand, aces, left } of [
      { hand: ['A', 'A', 'W'], aces: ['A', 'WILD'], left: 'A' },
      { hand: ['A', 'W', 'W'], aces: ['WILD', 'WILD'], left: 'A' },
    ] as const) {
      const s = setup({ p1: { hand: [...hand] }, p2: { attackBuffs: ['J'] } });
      const action = superStealOf(s, player(s, P2).attackBuffs[0]!.id, [...aces]) as Extract<Action, { type: 'SUPER_STEAL' }>;
      const r = act(s, P1, action);
      expect(player(r.state, P1).attackBuffs).toHaveLength(1);
      expect(player(r.state, P1).hand.map((c) => c.kind)).toEqual([left]);
      expect(r.state.graveyard.map((c) => c.id).sort()).toEqual([...action.aceIds].sort());
    }
  });

  it('um Selvagem dos Bônus de Defesa dele entra nos seus Bônus de Defesa, no papel de Q', () => {
    const s = setup({ p1: { hand: ['A', 'A'] }, p2: { defenseBuffs: ['W'] } });
    const wild = player(s, P2).defenseBuffs[0]!;
    const r = act(s, P1, superStealOf(s, wild.id));
    expect(player(r.state, P1).defenseBuffs.map((c) => c.id)).toEqual([wild.id]);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'BuffStolen', as: 'Q' }));
  });

  it('na Fortaleza (4 Q, sem escudo) vale: ele fica com 3 Q', () => {
    const s = setup({ p1: { hand: ['A', 'A'] }, p2: { defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: false } });
    const r = act(s, P1, superStealOf(s, player(s, P2).defenseBuffs[0]!.id));
    expect(player(r.state, P2).defenseBuffs).toHaveLength(3);
  });

  describe('recusas', () => {
    it('a sua zona do papel cheia: BUFF_LIMIT (também com o escudo dele ligado)', () => {
      const s = setup({ p1: { hand: ['A', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] }, p2: { attackBuffs: ['J'] } });
      expect(actErr(s, P1, superStealOf(s, player(s, P2).attackBuffs[0]!.id))).toBe('BUFF_LIMIT');
      const shielded = setup({
        p1: { hand: ['A', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] },
        p2: { attackBuffs: ['J'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true },
      });
      expect(actErr(shielded, P1, superStealOf(shielded, player(shielded, P2).attackBuffs[0]!.id))).toBe('BUFF_LIMIT');
    });

    it('o escudo dele: TARGET_PROTECTED', () => {
      const s = setup({ p1: { hand: ['A', 'A'] }, p2: { attackBuffs: ['J'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true } });
      expect(actErr(s, P1, superStealOf(s, player(s, P2).attackBuffs[0]!.id))).toBe('TARGET_PROTECTED');
    });

    it('alvo na Guarda ou numérica: INVALID_TARGET', () => {
      const s = setup({ p1: { hand: ['A', 'A'] }, p2: { guard: 1, attack: [5] } });
      expect(actErr(s, P1, superStealOf(s, player(s, P2).guard[0]!.id))).toBe('INVALID_TARGET');
      expect(actErr(s, P1, superStealOf(s, player(s, P2).attackRow[0]!.id))).toBe('INVALID_TARGET');
    });

    it('o mesmo Ás duas vezes: DUPLICATE_CARDS; carta que não é A nem Selvagem: INVALID_CARD', () => {
      const s = setup({ p1: { hand: ['A', 'K'] }, p2: { attackBuffs: ['J'] } });
      const target = player(s, P2).attackBuffs[0]!.id;
      const ace = handId(s, P1, 'A');
      expect(actErr(s, P1, { type: 'SUPER_STEAL', aceIds: [ace, ace], targetId: target })).toBe('DUPLICATE_CARDS');
      expect(actErr(s, P1, { type: 'SUPER_STEAL', aceIds: [ace, handId(s, P1, 'K')], targetId: target })).toBe('INVALID_CARD');
    });

    it('fora da fase principal: WRONG_PHASE', () => {
      const s = setup({ p1: { hand: ['A', 'A'] }, p2: { attackBuffs: ['J'] }, phase: { kind: 'REACTION', responder: P1, trigger: 'ATTACK' } });
      expect(actErr(s, P1, superStealOf(s, player(s, P2).attackBuffs[0]!.id))).toBe('WRONG_PHASE');
    });

    it('config sem a chave (replays e estados de antes): INVALID_ACTION', () => {
      const s = setup({ p1: { hand: ['A', 'A'] }, p2: { attackBuffs: ['J'] } });
      delete s.config.superSteal;
      expect(actErr(s, P1, superStealOf(s, player(s, P2).attackBuffs[0]!.id))).toBe('INVALID_ACTION');
    });

    it('clique duplo: o segundo envio recusa com INVALID_TARGET', () => {
      const s = setup({ p1: { hand: ['A', 'A', 'A', 'A'] }, p2: { attackBuffs: ['J'] } });
      const action = superStealOf(s, player(s, P2).attackBuffs[0]!.id);
      const after = act(s, P1, action).state;
      expect(actErr(after, P1, action)).toBe('INVALID_TARGET');
    });
  });
});

describe('Roubo S+ na lista de jogadas', () => {
  const superSteals = (s: GameState) => legalActions(viewFor(s, P1)).filter((a) => a.type === 'SUPER_STEAL');
  const kindsOf = (s: GameState, ids: string[]) => ids.map((id) => player(s, P1).hand.find((c) => c.id === id)!.kind);

  it('lista um Roubo S+ por J e Q dele com vaga, com o par de menos Selvagens', () => {
    const full = setup({ p1: { hand: ['A', 'A', 'W'] }, p2: { attackBuffs: ['J', 'J'], defenseBuffs: ['Q'] } });
    const list = superSteals(full);
    expect(list).toHaveLength(3);
    const targets = [...player(full, P2).attackBuffs, ...player(full, P2).defenseBuffs].map((c) => c.id);
    expect(list.map((a) => (a.type === 'SUPER_STEAL' ? a.targetId : ''))).toEqual(targets);
    for (const a of list) if (a.type === 'SUPER_STEAL') expect(kindsOf(full, a.aceIds)).toEqual(['A', 'A']);

    for (const [hand, kinds] of [
      [['A', 'W'], ['A', 'WILD']],
      [['W', 'W'], ['WILD', 'WILD']],
    ] as const) {
      const s = setup({ p1: { hand: [...hand] }, p2: { attackBuffs: ['J'] } });
      const [only] = superSteals(s);
      expect(only?.type === 'SUPER_STEAL' && kindsOf(s, only.aceIds)).toEqual(kinds);
    }
    expect(superSteals(setup({ p1: { hand: ['A'] }, p2: { attackBuffs: ['J'] } }))).toEqual([]);
  });

  it('sem a chave, nada', () => {
    const s = setup({ p1: { hand: ['A', 'A'] }, p2: { attackBuffs: ['J'] } });
    delete s.config.superSteal;
    expect(superSteals(s)).toEqual([]);
  });

  it('a sua zona J cheia: só as Q dele', () => {
    const s = setup({ p1: { hand: ['A', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] }, p2: { attackBuffs: ['J'], defenseBuffs: ['Q'] } });
    expect(superSteals(s).map((a) => (a.type === 'SUPER_STEAL' ? a.targetId : ''))).toEqual([player(s, P2).defenseBuffs[0]!.id]);
  });

  it('o escudo dele: nada na lista', () => {
    const s = setup({ p1: { hand: ['A', 'A'] }, p2: { attackBuffs: ['J'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true } });
    expect(superSteals(s)).toEqual([]);
  });

  it('o motor aceita cada jogada que a lista traz', () => {
    const s = setup({ p1: { hand: ['A', 'W'] }, p2: { attackBuffs: ['J', 'W'], defenseBuffs: ['Q', 'Q'] } });
    const list = superSteals(s);
    expect(list).toHaveLength(4);
    for (const a of list) expect(() => act(s, P1, a)).not.toThrow();
  });
});

describe('Roubo S+ nas barradas', () => {
  const barred = (s: GameState) => blockedActions(viewFor(s, P1)).filter((b) => b.action.type === 'SUPER_STEAL');

  it('a sua zona J cheia e alvo J: BUFF_LIMIT, também com o escudo dele; o motor recusa igual', () => {
    for (const shield of [false, true]) {
      const s = setup({
        p1: { hand: ['A', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] },
        p2: { attackBuffs: ['J'], ...(shield ? { defenseBuffs: ['Q', 'Q', 'Q', 'Q'] as const, absoluteDefense: true } : {}) },
      });
      const list = barred(s).filter((b) => b.reason === 'BUFF_LIMIT');
      expect(list).toHaveLength(1);
      expect(list[0]!.action).toMatchObject({ type: 'SUPER_STEAL', targetId: player(s, P2).attackBuffs[0]!.id });
      expect(actErr(s, P1, list[0]!.action)).toBe('BUFF_LIMIT');
    }
  });

  it('com o escudo dele e vaga: TARGET_PROTECTED, sem repetir o papel cheio', () => {
    const s = setup({
      p1: { hand: ['A', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] },
      p2: { attackBuffs: ['J'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true },
    });
    const reasons = barred(s).map((b) => b.reason);
    expect(reasons.filter((r) => r === 'BUFF_LIMIT')).toHaveLength(1);
    expect(reasons.filter((r) => r === 'TARGET_PROTECTED')).toHaveLength(4);
    for (const b of barred(s)) expect(actErr(s, P1, b.action)).toBe(b.reason);
  });

  it('sem alvo do papel, ou sem 2 Ases, nada', () => {
    expect(barred(setup({ p1: { hand: ['A', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] }, p2: { defenseBuffs: ['Q'] } })).filter((b) => b.reason === 'BUFF_LIMIT')).toEqual([]);
    expect(barred(setup({ p1: { hand: ['A'], attackBuffs: ['J', 'J', 'J', 'J'] }, p2: { attackBuffs: ['J'] } }))).toEqual([]);
  });

  it('fora da sua fase principal, só o momento barra (WRONG_PHASE), nunca a zona cheia', () => {
    const s = setup({ p1: { hand: ['A', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] }, p2: { attackBuffs: ['J'] }, phase: { kind: 'REACTION', responder: P1, trigger: 'ATTACK' } });
    expect(barred(s).length).toBeGreaterThan(0);
    expect(new Set(barred(s).map((b) => b.reason))).toEqual(new Set(['WRONG_PHASE']));
  });
});

describe('Roubo S+ e o motivo da carta sem jogada', () => {
  it('com o Roubo S+ legal, o A e o Selvagem têm jogada', () => {
    const s = setup({ p1: { hand: ['A', 'W'] }, p2: { attackBuffs: ['J'] } });
    const view = viewFor(s, P1);
    for (const card of view.self.hand) expect(noPlayReason(view, card)).toBeNull();
  });
});
