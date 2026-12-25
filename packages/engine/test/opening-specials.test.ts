// Regras 19 (autor em 2026-12-21), 25 (2026-12-24, até uma de cada tipo por rodada) e 26 (2026-12-24, o Selvagem como J ou Q): as especiais também
// se equipam nas duas rodadas de Equipar do começo, em segredo, com as numéricas, e sem nenhum efeito até a 3ª rodada (sem janela de reação,
// escudo, Juízo Final nem cura passiva).
import { describe, expect, it } from 'vitest';
import { healFromDefense } from '../src/combat.ts';
import { legalActions } from '../src/legal-actions.ts';
import type { EquipSpecial, GameState, NumCard } from '../src/types.ts';
import { viewFor } from '../src/view.ts';
import { P1, P2, act, actErr, handId, player, setup, steps, type PlayerSetup } from './helpers.ts';

/** As regras 19 e 20, antes do limite por rodada inicial: quantas couberem (os replays delas). */
const MANY = { openingOnePerKind: undefined };
/** As regras 21 a 24: uma especial só ao todo (os replays delas). */
const SINGLE = { openingOnePerKind: undefined, openingSingleSpecial: true };

/** Rodada `round` de Equipar, P1 com a iniciativa. Cada um tem uma numérica por montar. */
function opening(p1: PlayerSetup, options: { round?: number; p2?: PlayerSetup; config?: Record<string, unknown> } = {}): GameState {
  return setup({
    config: options.config,
    round: options.round ?? 1,
    roundKind: 'EQUIP',
    phase: { kind: 'EQUIP' },
    p1: { pending: [5], ...p1 },
    p2: { pending: [3], ...options.p2 },
  });
}

const ids = (s: GameState, kinds: Array<'J' | 'Q' | 'K' | 'A' | 'W'>): string[] => {
  const seen: Record<string, number> = {};
  return kinds.map((k) => handId(s, P1, k === 'W' ? 'WILD' : k, (seen[k] = (seen[k] ?? -1) + 1)));
};

describe('regras 25: até uma de cada tipo por rodada inicial', () => {
  it('nas duas rodadas, com ou sem a iniciativa, entram um J, uma Q e um K; dois iguais, não', () => {
    for (const round of [1, 2]) {
      for (const initiative of [P1, P2]) {
        const s = opening({ hand: ['Q', 'K', 'J', 'A', 'J', 'Q', 'K'] }, { round });
        s.initiative = initiative;
        for (const kind of ['J', 'Q', 'K'] as const) {
          expect(actErr(s, P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, [kind, kind]) })).toBe('BUFF_LIMIT');
        }
        expect(actErr(s, P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, ['J', 'Q', 'K', 'A']) })).toBe('INVALID_CARD');
        const { state } = steps(s, [
          [P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, ['Q', 'K', 'J']) }],
          [P2, { type: 'EQUIP', destinations: ['DEF'] }],
        ]);
        const p1 = player(state, P1);
        expect([p1.attackBuffs, p1.defenseBuffs, p1.guard].map((zone) => zone.map((c) => c.kind))).toEqual([['J'], ['Q'], ['K']]);
        // O Ás e as repetidas seguem na mão.
        expect(p1.hand.filter((c) => s.players[0]!.hand.some((h) => h.id === c.id)).map((c) => c.kind).toSorted()).toEqual(['A', 'J', 'K', 'Q']);
      }
    }
  });

  it('a repetida que esperou entra na 2ª rodada', () => {
    const s = opening({ hand: ['J', 'J'] });
    const { state } = steps(s, [
      [P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, ['J']) }],
      [P2, { type: 'EQUIP', destinations: ['DEF'] }],
    ]);
    const [, second] = ids(s, ['J', 'J']);
    const sent = act(state, P1, { type: 'EQUIP', destinations: player(state, P1).pending.map(() => 'ATK' as const), specials: [second!] }).state;
    const revealed = act(sent, P2, { type: 'EQUIP', destinations: player(sent, P2).pending.map(() => 'DEF' as const) }).state;
    expect(revealed.round).toBe(3);
    expect(player(revealed, P1).attackBuffs).toHaveLength(2);
  });

  it('a lista legal traz cada combinação de até uma de cada', () => {
    const s = opening({ hand: ['J', 'J', 'Q', 'K', 'K', 'A'] });
    const equips = legalActions(viewFor(s, P1)).filter((a) => a.type === 'EQUIP');
    // 2 montagens (Ataque ou Defesa) × 8 (com e sem o J, a Q e o K).
    expect(equips).toHaveLength(16);
    expect(Math.max(...equips.map((a) => (a.specials ?? []).length))).toBe(3);
  });
});

describe('regras 26: o Selvagem entra como J ou como Q', () => {
  const wild = (s: GameState, wildAs: 'J' | 'Q', nth = 0) => ({ cardId: handId(s, P1, 'WILD', nth), wildAs });
  const kinds = (s: GameState) => {
    const p1 = player(s, P1);
    return [p1.attackBuffs, p1.defenseBuffs, p1.guard].map((zone) => zone.map((c) => c.kind));
  };

  it('nas duas rodadas, com ou sem a iniciativa, ele vai para os Bônus do papel escolhido, em segredo até a revelação e sem reação', () => {
    for (const round of [1, 2]) {
      for (const initiative of [P1, P2]) {
        for (const role of ['J', 'Q'] as const) {
          const s = opening({ hand: ['W'] }, { round });
          s.initiative = initiative;
          const sent = act(s, P1, { type: 'EQUIP', destinations: ['ATK'], specials: [wild(s, role)] });
          expect(sent.events.map((e) => e.type)).toEqual(['EquipSubmitted']);
          expect(viewFor(sent.state, P2).opponent).toMatchObject({ handCount: 1, attackBuffs: [], defenseBuffs: [] });
          expect(JSON.stringify(viewFor(sent.state, P2))).not.toContain('wildAs');
          const { state, events } = act(sent.state, P2, { type: 'EQUIP', destinations: ['DEF'] });
          expect(kinds(state)).toEqual(role === 'J' ? [['WILD'], [], []] : [[], ['WILD'], []]);
          expect(events.filter((e) => e.type === 'BuffPlayed')).toMatchObject([{ player: P1, card: { kind: 'WILD' }, as: role }]);
          expect(events.some((e) => e.type === 'ReactionWindowOpened')).toBe(false);
          expect(player(state, P1).submittedSpecials).toBeUndefined();
        }
      }
    }
  });

  it('ocupa a vaga do papel: com um J na rodada, ele não entra como J, mas entra como Q; dois Selvagens entram um em cada papel', () => {
    const s = opening({ hand: ['J', 'Q', 'K', 'W', 'W'] });
    const equip = (specials: EquipSpecial[]) => ({ type: 'EQUIP' as const, destinations: ['ATK' as const], specials });
    const [j, q, k] = ids(s, ['J', 'Q', 'K']);
    expect(actErr(s, P1, equip([j!, wild(s, 'J')]))).toBe('BUFF_LIMIT');
    expect(actErr(s, P1, equip([q!, wild(s, 'Q')]))).toBe('BUFF_LIMIT');
    expect(actErr(s, P1, equip([wild(s, 'J'), wild(s, 'J', 1)]))).toBe('BUFF_LIMIT');
    const reveal = (specials: EquipSpecial[]) => kinds(steps(s, [[P1, equip(specials)], [P2, { type: 'EQUIP', destinations: ['DEF'] }]]).state);
    expect(reveal([j!, wild(s, 'Q'), k!])).toEqual([['J'], ['WILD'], ['K']]);
    expect(reveal([wild(s, 'J'), wild(s, 'Q', 1)])).toEqual([['WILD'], ['WILD'], []]);
  });

  it('o papel é só J ou Q, e só do Selvagem; a mesma carta não vale nos dois; na 3ª rodada, nenhum', () => {
    const s = opening({ hand: ['W', 'J', 'A'] });
    const err = (specials: EquipSpecial[], state = s) => actErr(state, P1, { type: 'EQUIP', destinations: ['ATK'], specials });
    const w = handId(s, P1, 'WILD');
    expect(err([w])).toBe('INVALID_CARD');
    expect(err([{ cardId: w, wildAs: 'K' as 'J' }])).toBe('INVALID_CARD');
    expect(err([{ cardId: handId(s, P1, 'J'), wildAs: 'Q' }])).toBe('INVALID_CARD');
    expect(err([{ cardId: handId(s, P1, 'A'), wildAs: 'J' }])).toBe('INVALID_CARD');
    // Itens malformados (o protocolo já os barra): recusa, e não erro solto nem carta no bônus errado.
    expect(err([{ cardId: handId(s, P1, 'J') } as EquipSpecial])).toBe('INVALID_CARD');
    expect(err([null as unknown as EquipSpecial])).toBe('INVALID_CARD');
    expect(err([wild(s, 'J'), wild(s, 'Q')])).toBe('INVALID_CARD');
    expect(err([{ cardId: 'de-ninguem', wildAs: 'J' }])).toBe('CARD_NOT_IN_HAND');
    const third = opening({ hand: ['W'] }, { round: 3 });
    expect(err([wild(third, 'J')], third)).toBe('WRONG_PHASE');
  });

  it('a lista legal traz o Selvagem em cada papel vago, e toda montagem dela é aceita', () => {
    const count = (hand: PlayerSetup['hand']) => {
      const s = opening({ hand });
      const equips = legalActions(viewFor(s, P1)).filter((a) => a.type === 'EQUIP');
      for (const equip of equips) expect(() => act(s, P1, equip)).not.toThrow();
      expect(new Set(equips.map((a) => JSON.stringify(a))).size).toBe(equips.length);
      // 2 montagens da numérica (Ataque ou Defesa) para cada escolha de especiais.
      return equips.length / 2;
    };
    // Fora, como J ou como Q.
    expect(count(['W'])).toBe(3);
    // Por papel: nada, a carta ou o Selvagem, sem o mesmo Selvagem nos dois.
    expect(count(['J', 'Q', 'W'])).toBe(8);
    // Com dois, cabe um em cada papel.
    expect(count(['W', 'W'])).toBe(4);
    expect(count(['J', 'Q', 'K', 'W', 'W'])).toBe(18);
  });

  it('com 3 Q nos Bônus, o Selvagem como a 4ª liga o escudo só no começo da 3ª rodada', () => {
    const s = opening({ hand: ['W'], defenseBuffs: ['Q', 'Q', 'Q'] }, { round: 2 });
    const { state, events } = steps(s, [
      [P1, { type: 'EQUIP', destinations: ['ATK'], specials: [wild(s, 'Q')] }],
      [P2, { type: 'EQUIP', destinations: ['DEF'] }],
    ]);
    const at = (type: string) => events.findIndex((e) => e.type === type && (e.type !== 'RoundStarted' || e.kind === 'ATTACK'));
    expect(at('AbsoluteDefenseStarted')).toBeGreaterThan(at('RoundStarted'));
    expect(player(state, P1).absoluteDefense).toBe(true);
  });

  it('sem a chave (as regras 25 e as salas de antes), ele fica na mão e fora da lista legal', () => {
    const s = opening({ hand: ['W', 'J'] }, { config: { openingWild: undefined } });
    expect(actErr(s, P1, { type: 'EQUIP', destinations: ['ATK'], specials: [wild(s, 'J')] })).toBe('INVALID_CARD');
    expect(legalActions(viewFor(s, P1)).every((a) => a.type !== 'EQUIP' || (a.specials ?? []).every((x) => typeof x === 'string'))).toBe(true);
  });
});

describe('regras 21 (replays delas): uma especial ao todo por rodada inicial', () => {
  it('nas duas rodadas, com ou sem a iniciativa, só uma entra, do mesmo tipo ou não; as outras ficam na mão', () => {
    for (const round of [1, 2]) {
      for (const initiative of [P1, P2]) {
        const s = opening({ hand: ['J', 'J', 'J', 'K'] }, { round, config: SINGLE });
        s.initiative = initiative;
        for (const pair of [['J', 'J'], ['J', 'K']] as const) {
          expect(actErr(s, P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, [...pair]) })).toBe('BUFF_LIMIT');
        }
        const { state } = steps(s, [
          [P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, ['J']) }],
          [P2, { type: 'EQUIP', destinations: ['DEF'] }],
        ]);
        expect(player(state, P1).attackBuffs).toHaveLength(1);
        // A 2ª rodada pode ter dado cartas novas: as três que esperaram seguem na mão.
        expect(player(state, P1).hand.filter((c) => s.players[0]!.hand.some((h) => h.id === c.id))).toHaveLength(3);
      }
    }
  });

  it('uma por rodada: na 2ª entra mais uma', () => {
    const s = opening({ hand: ['J', 'J', 'J'] }, { config: SINGLE });
    const { state } = steps(s, [
      [P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, ['J']) }],
      [P2, { type: 'EQUIP', destinations: ['DEF'] }],
    ]);
    expect(state.round).toBe(2);
    const equip = legalActions(viewFor(state, P1)).find((a) => a.type === 'EQUIP' && a.specials?.length === 1);
    expect(player(act(state, P1, equip!).state, P1).submittedSpecials).toHaveLength(1);
  });

  it('a lista legal traz a montagem sem especiais e uma por tipo', () => {
    const s = opening({ hand: ['J', 'Q', 'K', 'K', 'A'] }, { config: SINGLE });
    const equips = legalActions(viewFor(s, P1)).filter((a) => a.type === 'EQUIP');
    // 2 montagens (Ataque ou Defesa) × 4 (nenhuma, J, Q ou K).
    expect(equips).toHaveLength(8);
    expect(equips.every((a) => (a.specials ?? []).length <= 1)).toBe(true);
  });
});

describe('regras 19: as especiais no Equipar do começo', () => {
  it('J, Q e K ficam na mão em segredo e entram na revelação, sem janela de reação', () => {
    const s = opening({ hand: ['J', 'Q', 'K', 'A'] }, { config: MANY });
    const specials = ids(s, ['J', 'Q', 'K']);
    const sent = act(s, P1, { type: 'EQUIP', destinations: ['ATK'], specials });
    // Antes da revelação, nada sai da mão: o outro vê a mesma contagem.
    expect(player(sent.state, P1).hand).toHaveLength(4);
    expect(viewFor(sent.state, P2).opponent.handCount).toBe(4);
    const { state, events } = act(sent.state, P2, { type: 'EQUIP', destinations: ['DEF'] });
    const p1 = player(state, P1);
    expect(p1.attackBuffs.map((c) => c.kind)).toEqual(['J']);
    expect(p1.defenseBuffs.map((c) => c.kind)).toEqual(['Q']);
    expect(p1.guard.map((c) => c.kind)).toEqual(['K']);
    expect(p1.hand.map((c) => c.kind)).toEqual(expect.arrayContaining(['A']));
    expect(events.filter((e) => e.type === 'BuffPlayed' || e.type === 'GuardPlayed').map((e) => e.type)).toEqual(['BuffPlayed', 'BuffPlayed', 'GuardPlayed']);
    expect(events.some((e) => e.type === 'ReactionWindowOpened')).toBe(false);
    // A revelação segue para o 2º Equipar.
    expect(state.round).toBe(2);
    expect(state.phase.kind).toBe('EQUIP');
  });

  it('só no começo, nunca o Ás, e só com a chave ligada', () => {
    const third = opening({ hand: ['J'] }, { round: 3 });
    expect(actErr(third, P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(third, ['J']) })).toBe('WRONG_PHASE');
    const ace = opening({ hand: ['A'] });
    expect(actErr(ace, P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(ace, ['A']) })).toBe('INVALID_CARD');
    const off = opening({ hand: ['J'] }, { config: { openingSpecials: undefined } });
    expect(actErr(off, P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(off, ['J']) })).toBe('WRONG_PHASE');
    const twice = opening({ hand: ['K'] });
    const [k] = ids(twice, ['K']);
    expect(actErr(twice, P1, { type: 'EQUIP', destinations: ['ATK'], specials: [k!, k!] })).toBe('INVALID_CARD');
  });

  it('sem as chaves do limite, o da iniciativa vale: 1 J e 1 Q por rodada para quem a tem; o outro põe quantos couberem', () => {
    const s = opening({ hand: ['J', 'J'] }, { p2: { hand: ['J', 'J'] }, config: MANY });
    expect(actErr(s, P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, ['J', 'J']) })).toBe('INITIATIVE_LIMIT');
    const theirs = [handId(s, P2, 'J', 0), handId(s, P2, 'J', 1)];
    expect(() => act(s, P2, { type: 'EQUIP', destinations: ['ATK'], specials: theirs })).not.toThrow();
  });

  it('a Guarda cabe até 4 K: o que passa fica na mão', () => {
    const s = opening({ hand: ['K', 'K'], guard: 3 });
    expect(actErr(s, P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, ['K', 'K']) })).toBe('BUFF_LIMIT');
    const equips = legalActions(viewFor(s, P1)).filter((a) => a.type === 'EQUIP');
    expect(Math.max(...equips.map((a) => (a.type === 'EQUIP' ? (a.specials ?? []).length : 0)))).toBe(1);
  });

  it('o limite dos Bônus vale', () => {
    const s = opening({ hand: ['J'], attackBuffs: ['J', 'J', 'J', 'J'] }, { p2: {} });
    s.initiative = P2;
    expect(actErr(s, P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, ['J']) })).toBe('BUFF_LIMIT');
  });

  it('sem as chaves do limite, a lista legal traz uma variante por quantidade de J, Q e K, além da montagem sem especiais', () => {
    const s = opening({ hand: ['J', 'K', 'K', 'A'] }, { config: MANY });
    const equips = legalActions(viewFor(s, P1)).filter((a) => a.type === 'EQUIP');
    const shapes = new Set(equips.map((a) => (a.type === 'EQUIP' ? (a.specials ?? []).length : -1)));
    expect(shapes).toEqual(new Set([0, 1, 2, 3]));
    // 2 montagens (Ataque ou Defesa) × 2 (J ou não) × 3 (0, 1 ou 2 K).
    expect(equips).toHaveLength(12);
    const later = legalActions(viewFor(opening({ hand: ['J'] }, { round: 3 }), P1));
    expect(later.every((a) => a.type !== 'EQUIP' || a.specials === undefined)).toBe(true);
  });

  it('4 K no começo: ficam na Guarda, sem Juízo Final; ele volta a valer quando a Guarda cai e chega a 4 de novo no jogo', () => {
    const s = opening({ hand: ['K'], guard: 3 });
    const { state } = steps(s, [
      [P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, ['K']) }],
      [P2, { type: 'EQUIP', destinations: ['DEF'] }],
    ]);
    const p1 = player(state, P1);
    expect(p1.guard).toHaveLength(4);
    expect(p1.exodiaLocked).toBe(true);
    expect(viewFor(state, P2).opponent.exodiaLocked).toBe(true);
    expect(state.phase.kind).not.toBe('GAME_OVER');

    // No Ataque, um 5º K não entra: a Guarda cabe 4 K (o autor, 2026-12-21), e o K fica na mão.
    const later = setup({ p1: { hand: ['K', 'K'], guard: 4 } });
    player(later, P1).exodiaLocked = true;
    expect(actErr(later, P1, { type: 'PLAY_K', cardIds: [handId(later, P1, 'K')] })).toBe('BUFF_LIMIT');
    expect(legalActions(viewFor(later, P1)).some((a) => a.type === 'PLAY_K')).toBe(false);
    // Com a Guarda abaixo de 4, o K que a leva a 4 no jogo invoca.
    const dropped = setup({ p1: { hand: ['K'], guard: 3 } });
    player(dropped, P1).exodiaLocked = true;
    const played = act(dropped, P1, { type: 'PLAY_K', cardIds: [handId(dropped, P1, 'K')] });
    const done = act(played.state, P2, { type: 'PASS' });
    expect(done.state.phase).toMatchObject({ kind: 'GAME_OVER', result: { reason: 'EXODIA', winner: P1 } });
  });

  it('nunca 5 K na Guarda: no Ataque, só entram os que cabem; os outros ficam na mão', () => {
    const s = setup({ p1: { hand: ['K', 'K'], guard: 3 } });
    expect(actErr(s, P1, { type: 'PLAY_K', cardIds: [handId(s, P1, 'K', 0), handId(s, P1, 'K', 1)] })).toBe('BUFF_LIMIT');
    const kings = legalActions(viewFor(s, P1)).filter((a) => a.type === 'PLAY_K');
    expect(kings.map((a) => (a.type === 'PLAY_K' ? a.cardIds.length : 0))).toEqual([1]);
    // Sem as regras 19 (replays de antes), a Guarda segue sem limite.
    const old = setup({ config: { openingSpecials: undefined }, p1: { hand: ['K', 'K'], guard: 3 } });
    expect(() => act(old, P1, { type: 'PLAY_K', cardIds: [handId(old, P1, 'K', 0), handId(old, P1, 'K', 1)] })).not.toThrow();
  });

  it('4 Q no começo: o escudo da Defesa Absoluta só liga no começo da 3ª rodada', () => {
    const s = opening({ hand: ['Q'], defenseBuffs: ['Q', 'Q', 'Q'] }, { round: 2 });
    s.initiative = P2;
    const { state, events } = steps(s, [
      [P1, { type: 'EQUIP', destinations: ['ATK'], specials: ids(s, ['Q']) }],
      [P2, { type: 'EQUIP', destinations: ['DEF'] }],
    ]);
    expect(player(state, P1).defenseBuffs).toHaveLength(4);
    expect(state.round).toBe(3);
    // A revelação não liga o escudo; o começo do Ataque, sim.
    const started = events.findIndex((e) => e.type === 'AbsoluteDefenseStarted');
    const attack = events.findIndex((e) => e.type === 'RoundStarted' && e.kind === 'ATTACK');
    expect(started).toBeGreaterThan(attack);
    expect(player(state, P1).absoluteDefense).toBe(true);
  });

  it('a cura passiva, ativa com 2 K, só vale a partir da 3ª rodada', () => {
    const s = opening({ guard: 2, defense: [4] }, { round: 2 });
    const card = player(s, P1).defenseRow[0] as NumCard;
    const events: Parameters<typeof healFromDefense>[3] = [];
    player(s, P1).hp = 50;
    healFromDefense(s, player(s, P1), [card], events);
    expect(events).toEqual([]);
    s.round = 3;
    healFromDefense(s, player(s, P1), [card], events);
    expect(events.some((e) => e.type === 'Healed')).toBe(true);
  });
});
