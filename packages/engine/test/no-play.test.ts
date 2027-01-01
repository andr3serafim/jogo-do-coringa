import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/apply-action.ts';
import { noPlayReason } from '../src/no-play.ts';
import { viewFor } from '../src/view.ts';
import type { Action, GameState, PlayerId, SpecialCard, SpecialKind } from '../src/types.ts';
import { act, handId, P1, P2, player, setup, type Setup } from './helpers.ts';
import { playout } from './playout.ts';

const reasonOf = (s: GameState, who: PlayerId, kind: SpecialKind) => {
  const view = viewFor(s, who);
  const card = view.self.hand.find((c) => c.kind === kind);
  if (!card) throw new Error(`sem ${kind} na mão de ${who}`);
  return noPlayReason(view, card);
};

const reason = (spec: Setup, kind: SpecialKind, who: PlayerId = P1) => reasonOf(setup(spec), who, kind);

// Os alvos são as cartas dos dois campos (e do Reflect). O motor recusa as do próprio campo.
function candidates(s: GameState, who: PlayerId, card: SpecialCard): Action[] {
  const targets = s.players
    .flatMap((p) => [...p.attackBuffs, ...p.defenseBuffs, ...p.guard, ...(p.reflect ? [p.reflect.k, p.reflect.j, p.reflect.q] : [])])
    .map((c) => c.id);
  const actions: Action[] = [
    { type: 'PLAY_J', cardId: card.id },
    { type: 'PLAY_Q', cardId: card.id },
    { type: 'PLAY_K', cardIds: [card.id] },
    ...targets.map((targetId): Action => ({ type: 'TRAP', cardId: card.id, targetId })),
    ...targets.map((targetId): Action => ({ type: 'SACRIFICE', cardId: card.id, targetId })),
    // No Roubo, a fileira de destino não muda se o motor aceita. Cada candidato custa uma cópia do estado.
    ...s.players
      .filter((p) => p.id !== who)
      .flatMap((p) => [...p.attackRow, ...p.defenseRow])
      .map((c): Action => ({ type: 'STEAL', cardId: card.id, targetId: c.id, row: 'ATK' })),
  ];
  if (card.kind === 'A' || card.kind === 'WILD') {
    const [first, second] = player(s, who).hand.filter((other) => other.id !== card.id && (other.kind === 'A' || other.kind === 'WILD'));
    if (first && second) actions.push({ type: 'FUSE_ACES', aceIds: [card.id, first.id, second.id] });
  }
  // Regras 28: os pares dos efeitos, escritos aqui e não lidos do motor. Só os que têm as letras certas: cada candidato custa uma cópia do estado.
  const makes = (c: SpecialCard, role: string) => c.kind === role || (c.kind === 'WILD' && role !== 'K');
  for (const other of player(s, who).hand.filter((c) => c.id !== card.id)) {
    for (const [effect, one, two] of [['POISON', 'A', 'J'], ['DEATH', 'K', 'J'], ['SILENCE', 'K', 'Q'], ['FREEZE', 'A', 'Q'], ['PURIFY', 'A', 'K']] as const) {
      const pair = makes(card, one) && makes(other, two) ? [card, other] : makes(other, one) && makes(card, two) ? [other, card] : null;
      if (pair === null) continue;
      const cardIds = pair.map((c) => c.id) as [string, string];
      if (effect === 'FREEZE') for (const row of ['ATK', 'DEF'] as const) actions.push({ type: 'CAST_EFFECT', effect, cardIds, row });
      else actions.push({ type: 'CAST_EFFECT', effect, cardIds });
    }
  }
  return actions;
}

describe('noPlayReason: por que a carta da mão não tem jogada (B2)', () => {
  it('com jogada, nenhum motivo: J, Q e K na fase principal; A com alvo', () => {
    const spec: Setup = { p1: { hand: ['J', 'Q', 'K', 'A', 'W'] }, p2: { guard: 1 } };
    for (const kind of ['J', 'Q', 'K', 'A', 'WILD'] as const) expect(reason(spec, kind)).toBeNull();
  });

  it('Equipar, escolha da ordem e fim da partida', () => {
    const hand: Setup['p1'] = { hand: ['J', 'K'] };
    expect(reason({ round: 4, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: hand }, 'K')).toBe('EQUIP_ROUND');
    expect(reason({ phase: { kind: 'ORDER_CHOICE', player: P1 }, p1: hand }, 'J')).toBe('ORDER_CHOICE');
    expect(reason({ phase: { kind: 'ORDER_CHOICE', player: P2 }, p1: hand }, 'J')).toBe('ORDER_CHOICE');
    const over = { kind: 'GAME_OVER' as const, result: { kind: 'WIN' as const, winner: P2, reason: 'HP' as const } };
    expect(reason({ phase: over, p1: hand }, 'K')).toBe('GAME_OVER');
  });

  it('a coleta posterior à fusão explica a janela especial, sem dizer que é rodada de Equipar', () => {
    const before = setup({ config: { resurrectSameTurn: true }, p1: { hand: ['A', 'A', 'A', 'J'] } });
    const aceIds = player(before, P1).hand.filter((card) => card.kind === 'A').map((card) => card.id) as [string, string, string];
    const after = act(before, P1, { type: 'FUSE_ACES', aceIds }).state;
    expect(after.roundKind).toBe('ATTACK');
    expect(reasonOf(after, P1, 'J')).toBe('FUSION_COLLECTION');
    expect(reason({ round: 2, roundKind: 'EQUIP', phase: { kind: 'RESURRECTION', player: P1, next: null }, p1: { hand: ['J'] } }, 'J')).toBe('OPENING_DONE');
    expect(reason({ round: 4, roundKind: 'EQUIP', phase: { kind: 'RESURRECTION', player: P1, next: null }, p1: { hand: ['J'] } }, 'J')).toBe('EQUIP_ROUND');
  });

  it('no Equipar do começo (regras 25), o motivo é o limite por tipo, também para o Selvagem (regras 26); o Ás não se equipa', () => {
    const opening = (round: number, config?: Setup['config']): Setup => ({ config, round, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { hand: ['J', 'Q', 'K', 'A', 'W'] } });
    for (const round of [1, 2]) {
      for (const kind of ['J', 'Q', 'K', 'WILD'] as const) expect(reason(opening(round), kind)).toBe('OPENING_LIMIT');
      expect(reason(opening(round), 'A')).toBe('OPENING_KIND');
      expect(reason(opening(round, { openingWild: undefined }), 'WILD')).toBe('OPENING_KIND');
    }
    const sent = act(setup({ ...opening(1), p1: { hand: ['J', 'A'], pending: [5] }, p2: { pending: [3] } }), P1, { type: 'EQUIP', destinations: ['ATK'] }).state;
    expect(reasonOf(sent, P1, 'J')).toBe('OPENING_DONE');
    expect(reasonOf(sent, P1, 'A')).toBe('OPENING_KIND');
    expect(reason(opening(1, { openingOnePerKind: undefined }), 'J')).toBe('EQUIP_ROUND');
    expect(reason(opening(1, { openingOnePerKind: undefined, openingSingleSpecial: true }), 'J')).toBe('OPENING_LIMIT');
  });

  it('a escolha da especial do Slot da Sorte: o dono aguarda a escolha; o oponente, a vez do outro', () => {
    const s = setup({ config: { luckSlot: true }, p1: { hand: ['K'] }, p2: { hand: ['J'], attack: [3] }, graveyard: ['A'] });
    s.phase = { kind: 'LUCK_SLOT', player: P1, card: s.graveyard.pop() as SpecialCard, resume: { kind: 'ATTACK_MAIN', player: P1 } };
    expect(reasonOf(s, P1, 'K')).toBe('LUCK_SLOT_CHOICE');
    expect(reasonOf(s, P2, 'J')).toBe('OPPONENT_TURN');
  });

  it('a vez do oponente: o turno dele e a janela de reação dele', () => {
    expect(reason({ phase: { kind: 'ATTACK_MAIN', player: P2 }, p1: { hand: ['K'] } }, 'K')).toBe('OPPONENT_TURN');
    const s = setup({ p1: { attack: [5], guard: 1 }, p2: { hand: ['A'] } });
    const declared = act(s, P1, { type: 'DECLARE_ATTACK' }).state;
    expect(reasonOf(declared, P2, 'A')).toBeNull();
    expect(reasonOf(setup({ p1: { attack: [5] }, p2: { hand: ['A'] } }), P2, 'A')).toBe('OPPONENT_TURN');
    const back = setup({ phase: { kind: 'REACTION', responder: P2, trigger: 'ATTACK' }, p1: { hand: ['A'] }, p2: { guard: 1 } });
    expect(reasonOf(back, P1, 'A')).toBe('OPPONENT_TURN');
  });

  it('limite de buffs: J e Q no limite, sem alvo de Sacrifício', () => {
    expect(reason({ p1: { hand: ['J'], attackBuffs: ['J', 'J', 'J', 'J'] } }, 'J')).toBe('BUFF_LIMIT');
    expect(reason({ p1: { hand: ['Q'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true } }, 'Q')).toBe('BUFF_LIMIT');
    // Regras 27: com o escudo já acabado, a Q a mais entra no lugar da última e o liga de novo.
    expect(reason({ p1: { hand: ['Q'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'] } }, 'Q')).toBeNull();
    // No limite, mas com um J do oponente para abater, o J ainda tem o Sacrifício.
    expect(reason({ p1: { hand: ['J'], attackBuffs: ['J', 'J', 'J', 'J'] }, p2: { attackBuffs: ['J'] } }, 'J')).toBeNull();
  });

  it('A sem alvo: o oponente sem J, Q e K, ou só com as cartas do Reflect; sob Defesa Absoluta, protegido', () => {
    expect(reason({ p1: { hand: ['A'] } }, 'A')).toBe('NO_TARGET');
    expect(reason({ p1: { hand: ['A'] }, p2: { reflect: true } }, 'A')).toBe('NO_TARGET');
    expect(reason({ p1: { hand: ['A'] }, p2: { guard: 1, absoluteDefense: true, defenseBuffs: ['Q', 'Q', 'Q', 'Q'] } }, 'A')).toBe(
      'TARGET_PROTECTED',
    );
  });

  it('Selvagem sem papel: J e Q no limite e o A sem alvo', () => {
    const full: Setup['p1'] = { hand: ['W'], attackBuffs: ['J', 'J', 'J', 'J'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true };
    expect(reason({ p1: full }, 'WILD')).toBe('NO_ROLE');
    expect(reason({ p1: full, p2: { guard: 1 } }, 'WILD')).toBeNull();
  });

  it.each(['A', 'W'] as const)('a fusão sem alvos inclui a carta tocada na trinca A + A + %s', (third) => {
    const field: Setup['p1'] = {
      hand: ['A', 'A', third],
      attackBuffs: ['J', 'J', 'J', 'J'],
      defenseBuffs: ['Q', 'Q', 'Q', 'Q'],
      absoluteDefense: true,
    };
    const s = setup({ config: { resurrectSameTurn: true }, p1: field });
    const view = viewFor(s, P1);
    for (const card of view.self.hand.toReversed()) {
      const accepted = candidates(s, P1, card).find((action) => applyAction(s, P1, action).ok);
      expect(noPlayReason(view, card)).toBeNull();
      expect(accepted).toMatchObject({ type: 'FUSE_ACES', aceIds: expect.arrayContaining([card.id]) });
    }
  });

  it('na regra anterior, a mesma trinca deixa os Ases sem alvo e o Selvagem sem papel', () => {
    const s = setup({ config: { resurrectSameTurn: false, effects: undefined }, p1: {
      hand: ['A', 'A', 'W'],
      attackBuffs: ['J', 'J', 'J', 'J'],
      defenseBuffs: ['Q', 'Q', 'Q', 'Q'],
      absoluteDefense: true,
    } });
    const view = viewFor(s, P1);
    for (const card of view.self.hand) {
      expect(noPlayReason(view, card)).toBe(card.kind === 'WILD' ? 'NO_ROLE' : 'NO_TARGET');
      expect(candidates(s, P1, card).some((action) => applyAction(s, P1, action).ok)).toBe(false);
    }
  });

  it('na janela de reação: só o A responde; contra K jogado ele só mira a Guarda; contra o Reflect, nenhuma carta sozinha', () => {
    const attack = setup({ phase: { kind: 'REACTION', responder: P1, trigger: 'ATTACK' }, p1: { hand: ['J', 'Q', 'K', 'A'] }, p2: { attackBuffs: ['J'] } });
    for (const kind of ['J', 'Q', 'K'] as const) expect(reasonOf(attack, P1, kind)).toBe('REACTION_TRAP_ONLY');
    expect(reasonOf(attack, P1, 'A')).toBeNull();

    // Sem as regras 17 (replays de antes), o A só mira a Guarda; com elas, o J dele é alvo.
    const kWindow: Setup = { phase: { kind: 'REACTION', responder: P1, trigger: 'K_PLAYED' }, p1: { hand: ['A', 'W'] }, p2: { attackBuffs: ['J'] } };
    const kPlayed = setup({ ...kWindow, config: { kingReactionAnyTarget: false } });
    expect(reasonOf(kPlayed, P1, 'A')).toBe('NO_GUARD_TARGET');
    expect(reasonOf(kPlayed, P1, 'WILD')).toBe('NO_GUARD_TARGET');
    const kPlayedNow = setup(kWindow);
    expect(reasonOf(kPlayedNow, P1, 'A')).toBeNull();
    expect(reasonOf(kPlayedNow, P1, 'WILD')).toBeNull();

    const protectedOpponent = setup({
      phase: { kind: 'REACTION', responder: P1, trigger: 'ATTACK' },
      p1: { hand: ['A'] },
      p2: { guard: 1, absoluteDefense: true, defenseBuffs: ['Q', 'Q', 'Q', 'Q'] },
    });
    expect(reasonOf(protectedOpponent, P1, 'A')).toBe('TARGET_PROTECTED');

    // P1 ataca e P2 responde com Reflect: na resposta de P1, nenhuma carta sozinha joga (só outro Reflect, de três).
    const s = setup({ p1: { hand: ['K', 'J', 'Q', 'A'], attack: [5], guard: 1 }, p2: { hand: ['K', 'J', 'Q'] } });
    const declared = act(s, P1, { type: 'DECLARE_ATTACK' }).state;
    const cast = act(declared, P2, { type: 'REFLECT', kId: handId(s, P2, 'K'), jId: handId(s, P2, 'J'), qId: handId(s, P2, 'Q') }).state;
    for (const kind of ['K', 'J', 'Q', 'A'] as const) expect(reasonOf(cast, P1, kind)).toBe('REACTION_REFLECT');
  });

  it('propriedade: sem motivo ⇔ o motor aceita alguma jogada aberta pela carta (independente de legalActions)', () => {
    let checked = 0;
    fc.assert(
      fc.property(fc.string(), fc.array(fc.nat(), { minLength: 1, maxLength: 64 }), (seed, choices) => {
        playout({
          seed,
          choices,
          maxSteps: 800,
          onStep: (before) => {
            for (const who of before.players.map((p) => p.id)) {
              const view = viewFor(before, who);
              for (const card of view.self.hand) {
                const accepted = candidates(before, who, card).some((action) => applyAction(before, who, action).ok);
                expect(noPlayReason(view, card) === null).toBe(accepted);
                checked += 1;
              }
            }
          },
        });
      }),
      // 6 partidas (eram 12): com Defender (regras 16) a partida aleatória ficou ~50% mais longa e a mão maior, e 12 passavam de 60 s com
      // cobertura. Cada partida segue inteira (o teto de passos é o mesmo).
      { numRuns: 6 },
    );
    expect(checked).toBeGreaterThan(500);
  });
});
