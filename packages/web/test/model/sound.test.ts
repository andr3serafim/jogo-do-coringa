import type { GameEvent, GameResult, NumCard, PlayerId, SpecialCard } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { DAMAGE_BANDS } from '../../src/model/impact.ts';
import { cueOf, type Cue } from '../../src/model/sound.ts';
import { buildTimeline, type Beat, type TimelineOptions } from '../../src/model/timeline.ts';
import { SoundController } from '../../src/sound/controller.ts';

const num = (id: string): NumCard => ({ id, kind: 'NUM', value: 5, suit: 'copas' });
const face = (id: string, kind: 'J' | 'Q' | 'K' | 'A' = 'K'): SpecialCard => ({ id, kind, suit: 'ouros' });

const LIVE: TimelineOptions = { mode: 'live', reducedMotion: false, decisionPending: false };
const beatOf = (event: GameEvent): Beat => buildTimeline([event], LIVE)[0]!;
/** A pista do evento para o jogador `p1` (o "eu" dos testes), passando pela linha do tempo como a interface faz. */
const cueFor = (event: GameEvent, me: PlayerId = 'p1'): Cue | null => cueOf(beatOf(event), me);

const damage = (amount: number): GameEvent => ({
  type: 'DamageDealt',
  attacker: 'p1',
  defender: 'p2',
  attack: 9,
  defense: 4,
  damage: amount,
});

/** Um evento de cada tipo do motor (a lista de `timeline.test.ts`). O tipo do mapa barra um tipo novo sem amostra. */
const SAMPLES: { [T in GameEvent['type']]: Extract<GameEvent, { type: T }> } = {
  RoundStarted: { type: 'RoundStarted', round: 1, kind: 'EQUIP' },
  DeckReshuffled: { type: 'DeckReshuffled', count: 9 },
  CardsDealt: { type: 'CardsDealt', player: 'p1', count: 2, cards: [num('n1'), num('n2')] },
  EquipSubmitted: { type: 'EquipSubmitted', player: 'p1' },
  CardsPlaced: { type: 'CardsPlaced', player: 'p1', placements: [{ card: num('n1'), destination: 'ATK' }] },
  OrderChosen: { type: 'OrderChosen', player: 'p1', first: true, turnOrder: ['p1', 'p2'] },
  TurnStarted: { type: 'TurnStarted', player: 'p1' },
  BuffPlayed: { type: 'BuffPlayed', player: 'p1', card: face('j1', 'J'), as: 'J' },
  GuardPlayed: { type: 'GuardPlayed', player: 'p1', cards: [face('k1'), face('k2')] },
  TrapUsed: { type: 'TrapUsed', player: 'p1', card: face('a1', 'A'), target: face('k1'), targetOwner: 'p2' },
  Sacrificed: { type: 'Sacrificed', player: 'p1', card: face('q1', 'Q'), target: face('k1'), targetOwner: 'p2' },
  ReflectPlayed: {
    type: 'ReflectPlayed',
    player: 'p1',
    reflect: { k: face('k1'), j: face('j1', 'J'), q: face('q1', 'Q') },
    against: 'ATTACK',
  },
  ReflectCanceled: { type: 'ReflectCanceled', player: 'p2', owner: 'p1' },
  ReflectTriggered: { type: 'ReflectTriggered', owner: 'p1', attacker: 'p2', damage: 4 },
  HandLimitPenalty: { type: 'HandLimitPenalty', player: 'p1', penalty: 'BURN', cards: [face('k1')], fewer: 0 },
  InitiativeCapPenalty: { type: 'InitiativeCapPenalty', player: 'p1', cards: [face('j1', 'J')] },
  CardStolen: { type: 'CardStolen', player: 'p1', from: 'p2', card: num('n1'), fromRow: 'ATK', toRow: 'DEF', ace: face('a1', 'A') },
  BuffStolen: { type: 'BuffStolen', player: 'p1', from: 'p2', card: face('j1', 'J'), as: 'J', aces: [face('a1', 'A'), face('a2', 'A')] },
  StealDamage: { type: 'StealDamage', player: 'p1', victim: 'p2', value: 7, damage: 7, blocked: false },
  LifeStealReady: { type: 'LifeStealReady', player: 'p1' },
  LifeStolen: { type: 'LifeStolen', player: 'p1', damage: 50, percent: 40, gross: 20, amount: 20 },
  Healed: { type: 'Healed', player: 'p1', amount: 5, source: 'STEAL', card: num('n1') },
  DevastationCast: { type: 'DevastationCast', player: 'p1', target: 'p2', row: 'ATK', k: face('k1'), a: face('a1', 'A'), x: face('j1', 'J') },
  RowDevastated: { type: 'RowDevastated', player: 'p2', row: 'ATK', cards: [num('n1')], reflected: false },
  DevastationCanceled: { type: 'DevastationCanceled', player: 'p1', reason: 'REFLECT_CLASH' },
  ReactionWindowOpened: { type: 'ReactionWindowOpened', responder: 'p1', trigger: 'ATTACK' },
  ReactionWindowClosed: { type: 'ReactionWindowClosed', responder: 'p1', trigger: 'ATTACK' },
  AttackDeclared: { type: 'AttackDeclared', player: 'p1' },
  AbsoluteAttack: { type: 'AbsoluteAttack', player: 'p1' },
  DamageDealt: { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 9, defense: 4, damage: 5 },
  GuardBroken: { type: 'GuardBroken', player: 'p2', cards: [face('k1')] },
  DefenseBuffsBroken: { type: 'DefenseBuffsBroken', player: 'p1', cards: [face('q1', 'Q')] },
  BuffRemoved: { type: 'BuffRemoved', player: 'p2', cards: [face('j1', 'J')] },
  CardsRemovedFromRow: { type: 'CardsRemovedFromRow', player: 'p2', row: 'DEF', cards: [num('n9')] },
  RowCardKept: { type: 'RowCardKept', player: 'p1', row: 'ATK', card: num('n1'), reason: 'EMPTY_DEFENSE' },
  QuadFormed: { type: 'QuadFormed', player: 'p1', quad: { row: 'ATK', value: 7 } },
  QuadBroken: { type: 'QuadBroken', player: 'p1', quad: { row: 'ATK', value: 7 } },
  LuckPrizeLost: { type: 'LuckPrizeLost', player: 'p1', row: 'ATK', value: 7, card: num('n9') },
  LuckSlotDrawn: { type: 'LuckSlotDrawn', player: 'p1', row: 'ATK', value: 7, card: num('n9'), pool: ['n9'] },
  LuckSlotEmpty: { type: 'LuckSlotEmpty', player: 'p1', row: 'ATK', value: 7 },
  LuckSpecialUsed: { type: 'LuckSpecialUsed', player: 'p1', card: face('j3', 'J'), role: 'J', outcome: 'EQUIPPED' },
  ExtraDrawEarned: { type: 'ExtraDrawEarned', player: 'p1', row: 'ATK', value: 7, cards: [num('n5'), num('n6'), num('n7')] },
  ExtraDrawn: { type: 'ExtraDrawn', player: 'p1', row: 'ATK', value: 7, card: num('n5') },
  ExtraPlaced: { type: 'ExtraPlaced', player: 'p1', card: num('n5'), row: 'ATK' },
  Resurrected: { type: 'Resurrected', player: 'p1', card: num('n4'), row: 'ATK' },
  SpecialResurrected: { type: 'SpecialResurrected', player: 'p1', card: face('j3', 'J'), role: 'J', outcome: 'EQUIPPED' },
  MausoleumActivated: { type: 'MausoleumActivated', player: 'p1', source: 'COLLECTIONS', previousPermanentOwner: null, temporaryThroughRound: 11 },
  MausoleumExpired: { type: 'MausoleumExpired', player: 'p1' },
  AbsoluteDefenseStarted: { type: 'AbsoluteDefenseStarted', player: 'p2' },
  AbsoluteDefenseEnded: { type: 'AbsoluteDefenseEnded', player: 'p2' },
  InitiativeDecided: { type: 'InitiativeDecided', player: 'p2', changed: true, damage: { p1: 3, p2: 9 }, streak: 1 },
  EffectCast: { type: 'EffectCast', player: 'p1', target: 'p2', effect: 'POISON', cards: [face('a7', 'A'), face('j7', 'J')] },
  PoisonTicked: { type: 'PoisonTicked', player: 'p2', damage: 50, left: 2 },
  DeathTicked: { type: 'DeathTicked', player: 'p2', cards: ['n1'], dead: [], left: 4 },
  EffectEnded: { type: 'EffectEnded', player: 'p2', effect: 'POISON', reason: 'TIME' },
  Exodia: { type: 'Exodia', player: 'p1' },
  GameOver: { type: 'GameOver', result: { kind: 'WIN', winner: 'p1', reason: 'EXODIA' } },
};

const gameOver = (result: GameResult): GameEvent => ({ type: 'GameOver', result });

describe('as pistas das cenas absolutas (sub-projeto 6 §10)', () => {
  const beatOf = (event: GameEvent) => buildTimeline([event], { mode: 'live', reducedMotion: false, decisionPending: false })[0]!;

  it('o Ataque Absoluto e a Defesa Absoluta têm a pista da cena deles', () => {
    expect(cueOf(beatOf({ type: 'AbsoluteAttack', player: 'p1' }), 'p1')).toBe('ataque-absoluto');
    expect(cueOf(beatOf({ type: 'AbsoluteDefenseStarted', player: 'p2' }), 'p1')).toBe('defesa-absoluta');
  });

  it('a Exódia e a Devastação têm a pista da cena delas (fatia 3); o lançamento é a quebra das cartas que saem da mão', () => {
    expect(cueOf(beatOf({ type: 'Exodia', player: 'p1' }), 'p1')).toBe('exodia');
    expect(cueOf(beatOf({ type: 'RowDevastated', player: 'p2', row: 'ATK', cards: [num('n1')], reflected: false }), 'p1')).toBe('devastacao');
    expect(cueOf(beatOf({ type: 'DevastationCanceled', player: 'p1', reason: 'REFLECT_CLASH' }), 'p1')).toBe('devastacao-cancelada');
    expect(cueOf(beatOf({ type: 'DevastationCast', player: 'p1', target: 'p2', row: 'ATK', k: face('k1'), a: face('a1', 'A'), x: face('j1', 'J') }), 'p1')).toBe(
      'quebra',
    );
  });
});

describe('o golpe que a cena do Ataque Absoluto absorve (sub-projeto 6 fatia 2)', () => {
  it('não soa: o som do impacto é o da cena', () => {
    const beats = buildTimeline(
      [
        { type: 'AbsoluteAttack', player: 'p1' },
        { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 200, defense: 46, damage: 154 },
      ],
      { mode: 'live', reducedMotion: false, decisionPending: false },
    );
    expect(beats[1]!.absorbed).toBe(true);
    expect(cueOf(beats[1]!, 'p1')).toBeNull();
  });
});

describe('cueOf: o mapa batida → pista dos sons', () => {
  it('a amostra cobre todos os 57 tipos de evento do motor', () => {
    expect(Object.keys(SAMPLES)).toHaveLength(57);
  });

  it('a Compra extra: o sopro da compra no centro e o assentar de quem entra ou volta ao cemitério', () => {
    const back: GameEvent = { type: 'LuckSpecialUsed', player: 'p2', card: face('q9', 'Q'), role: 'Q', outcome: 'RETURNED' };
    expect(cueFor({ type: 'ExtraDrawn', player: 'p2', row: 'ATK', value: 7, card: num('n9') })).toBe('compra');
    expect(cueFor({ type: 'ExtraPlaced', player: 'p1', card: num('n9'), row: 'DEF' })).toBe('pouso');
    expect(cueFor({ ...back, source: 'EXTRA_DRAW' })).toBe('pouso');
    expect(cueFor(back)).toBeNull();
  });

  it('o corte da iniciativa (regra 9) soa como a queimada do limite da mão, dos dois lados', () => {
    for (const player of ['p1', 'p2'] as const) {
      const burn = { ...SAMPLES.HandLimitPenalty, player, cards: [face('j1', 'J')] };
      expect(cueFor({ ...SAMPLES.InitiativeCapPenalty, player })).toBe(cueFor(burn));
    }
  });

  describe('carta, pouso e compra (sub-projeto 6 §8, fatia 5)', () => {
    it.each(['BuffPlayed', 'GuardPlayed'] as const)('o seu %s voa da mão: carta', (type) => {
      expect(cueFor(SAMPLES[type])).toBe('carta');
    });

    it.each(['BuffPlayed', 'GuardPlayed'] as const)('o %s do Bot cai no destino: pouso', (type) => {
      expect(cueFor({ ...SAMPLES[type], player: 'p2' } as GameEvent)).toBe('pouso');
    });

    it.each(['BuffPlayed', 'GuardPlayed', 'TrapUsed', 'Sacrificed', 'CardStolen'] as const)(
      'o %s do Bot, visto como momento (bloco A do playtest, ponto 1): a virada da carta; o impacto soa na camada do momento',
      (type) => {
        const event = { ...SAMPLES[type], player: 'p2' } as GameEvent;
        expect(cueOf(buildTimeline([event], { ...LIVE, viewer: 'p1' })[0]!, 'p1')).toBe('momento');
      },
    );

    it('as cartas do Equipar, as suas e as do Bot, assentam: pouso', () => {
      expect(cueFor(SAMPLES.CardsPlaced)).toBe('pouso');
      expect(cueFor({ ...SAMPLES.CardsPlaced, player: 'p2' } as GameEvent)).toBe('pouso');
    });

    it('a sua compra chega em leque: compra; a do Bot é muda', () => {
      expect(cueFor(SAMPLES.CardsDealt)).toBe('compra');
      expect(cueFor({ type: 'CardsDealt', player: 'p2', count: 4 })).toBeNull();
    });
  });

  it('o golpe final tem a pista da cena dele, dos dois lados; o golpe comum segue com o peso dele (bloco B do playtest, ponto 15)', () => {
    const kill = (attacker: PlayerId): Beat =>
      buildTimeline(
        [
          { type: 'DamageDealt', attacker, defender: attacker === 'p1' ? 'p2' : 'p1', attack: 290, defense: 95, damage: 195 },
          { type: 'GameOver', result: { kind: 'WIN', winner: attacker, reason: 'HP' } },
        ],
        LIVE,
      )[0]!;
    expect(kill('p1').scene).toBe('FINAL_BLOW');
    expect(cueOf(kill('p1'), 'p1')).toBe('golpe-final');
    expect(cueOf(kill('p2'), 'p1')).toBe('golpe-final');
    expect(cueFor(damage(195))).toMatch(/^golpe-(leve|medio|forte)$/);
  });

  it('a Ressurreição tem a pista da cena dela (sub-projeto 6 §10)', () => {
    expect(cueFor(SAMPLES.Resurrected)).toBe('ressurreicao');
  });

  describe('quebra', () => {
    it.each(['GuardBroken', 'DefenseBuffsBroken', 'TrapUsed', 'Sacrificed', 'DevastationCast'] as const)('%s', (type) => {
      expect(cueFor(SAMPLES[type])).toBe('quebra');
    });

    it('CardsRemovedFromRow da fileira de defesa quebra', () => {
      expect(cueFor({ type: 'CardsRemovedFromRow', player: 'p2', row: 'DEF', cards: [num('n9')] })).toBe('quebra');
    });

    it('CardsRemovedFromRow da fileira de ataque é mudo (é a limpeza do ataque, não uma quebra)', () => {
      expect(cueFor({ type: 'CardsRemovedFromRow', player: 'p1', row: 'ATK', cards: [num('n1')] })).toBeNull();
    });
  });

  describe('golpe, por faixa de dano', () => {
    it('as faixas são 40 e 100', () => {
      expect(DAMAGE_BANDS).toEqual({ medio: 40, forte: 100 });
    });

    it.each([
      [1, 'golpe-leve'],
      [39, 'golpe-leve'],
      [40, 'golpe-medio'],
      [99, 'golpe-medio'],
      [100, 'golpe-forte'],
      [250, 'golpe-forte'],
    ] as const)('dano %i → %s', (amount, cue) => {
      expect(cueFor(damage(amount))).toBe(cue);
    });

    it('o dano do Roubo soa como golpe; anulado pelo K, mudo', () => {
      expect(cueFor({ type: 'StealDamage', player: 'p1', victim: 'p2', value: 9, damage: 9, blocked: false })).toBe('golpe-leve');
      expect(cueFor({ type: 'StealDamage', player: 'p1', victim: 'p2', value: 9, damage: 0, blocked: true })).toBeNull();
    });

    it('dano 0 é mudo', () => {
      expect(cueFor(damage(0))).toBeNull();
    });

    it('não depende de quem sou eu: o golpe soa igual para os dois lados', () => {
      expect(cueFor(damage(50), 'p1')).toBe('golpe-medio');
      expect(cueFor(damage(50), 'p2')).toBe('golpe-medio');
    });
  });

  describe('o Reflect (sub-projeto 6 §10): cada cena tem a pista dela', () => {
    it('o espelho que se forma', () => {
      expect(cueFor(SAMPLES.ReflectPlayed)).toBe('reflect-armado');
    });

    it('o cometa: com dano ele volta; sem dano, a pista não tem a volta', () => {
      expect(cueFor({ type: 'ReflectTriggered', owner: 'p1', attacker: 'p2', damage: 10 })).toBe('reflect-cometa');
      expect(cueFor({ type: 'ReflectTriggered', owner: 'p1', attacker: 'p2', damage: 0 })).toBe('reflect-segurado');
    });

    it('os dois espelhos que trincam', () => {
      expect(cueFor(SAMPLES.ReflectCanceled)).toBe('reflect-cancelado');
    });
  });

  describe('a espada, a fita e a quadra (sub-projeto 6 §10)', () => {
    it('a iniciativa que muda de mão é a espada (voa e crava); a que fica é a fita', () => {
      expect(cueFor({ type: 'InitiativeDecided', player: 'p2', changed: true, damage: { p1: 3, p2: 9 }, streak: 1 })).toBe('espada');
      expect(cueFor({ type: 'InitiativeDecided', player: 'p1', changed: false, damage: { p1: 14, p2: 9 }, streak: 1 })).toBe('fita');
      expect(cueFor({ type: 'InitiativeDecided', player: 'p1', changed: false, damage: { p1: 5, p2: 5 }, streak: 1 }, 'p2')).toBe('fita');
    });

    it('a quadra formada soa o acorde; a quebrada, não', () => {
      expect(cueFor(SAMPLES.QuadFormed)).toBe('quadra');
      expect(cueFor(SAMPLES.QuadFormed, 'p2')).toBe('quadra');
      expect(cueFor(SAMPLES.QuadBroken)).toBeNull();
    });
  });

  describe('vez', () => {
    it('TurnStarted é a pista só quando a vez é minha', () => {
      expect(cueFor({ type: 'TurnStarted', player: 'p1' }, 'p1')).toBe('vez');
      expect(cueFor({ type: 'TurnStarted', player: 'p2' }, 'p1')).toBeNull();
      expect(cueFor({ type: 'TurnStarted', player: 'p2' }, 'p2')).toBe('vez');
    });

    it('ReactionWindowOpened é a pista só quando quem reage sou eu', () => {
      expect(cueFor({ type: 'ReactionWindowOpened', responder: 'p1', trigger: 'ATTACK' }, 'p1')).toBe('vez');
      expect(cueFor({ type: 'ReactionWindowOpened', responder: 'p2', trigger: 'ATTACK' }, 'p1')).toBeNull();
    });
  });

  describe('fim de partida', () => {
    it('vitória minha é vitoria; a do outro é derrota', () => {
      const win = gameOver({ kind: 'WIN', winner: 'p1', reason: 'EXODIA' });
      expect(cueFor(win, 'p1')).toBe('vitoria');
      expect(cueFor(win, 'p2')).toBe('derrota');
    });

  });

  describe('os sons novos (spec dos sons premium §5.4)', () => {
    it('o baralho reembaralhado soa embaralhar, dos dois lados', () => {
      expect(cueFor(SAMPLES.DeckReshuffled, 'p1')).toBe('embaralhar');
      expect(cueFor(SAMPLES.DeckReshuffled, 'p2')).toBe('embaralhar');
    });

    it('as cartas que vão ao cemitério por penalidade ou remoção soam descarte, dos dois lados', () => {
      for (const me of ['p1', 'p2'] as const) {
        expect(cueFor(SAMPLES.HandLimitPenalty, me)).toBe('descarte');
        expect(cueFor(SAMPLES.InitiativeCapPenalty, me)).toBe('descarte');
        expect(cueFor(SAMPLES.BuffRemoved, me)).toBe('descarte');
      }
    });

    it('a compra reduzida (penalidade sem cartas) segue muda', () => {
      expect(cueFor({ ...SAMPLES.HandLimitPenalty, penalty: 'FEWER', cards: [], fewer: 1 })).toBeNull();
    });

    it('o Mausoléu que se ativa soa mausoleu', () => {
      expect(cueFor(SAMPLES.MausoleumActivated)).toBe('mausoleu');
    });

    it('a fileira de ataque gasta segue muda: o golpe já soa nela', () => {
      expect(cueFor({ type: 'CardsRemovedFromRow', player: 'p1', row: 'ATK', cards: [num('n1')] })).toBeNull();
    });
  });

  describe('os outros eventos não têm pista', () => {
    // Os tipos que podem soar (alguns só em certa condição, testada acima). Todo o resto é mudo.
    const SOUNDING = new Set<GameEvent['type']>([
      'EffectCast',
      'PoisonTicked',
      'DeathTicked',
      // Só o gelo, que quebra: `effects-shown.test.ts`.
      'EffectEnded',
      'CardsDealt',
      'CardsPlaced',
      'BuffPlayed',
      'GuardPlayed',
      'Resurrected',
      'GuardBroken',
      'DefenseBuffsBroken',
      'TrapUsed',
      'Sacrificed',
      'CardsRemovedFromRow',
      'DamageDealt',
      'ReflectPlayed',
      'ReflectCanceled',
      'ReflectTriggered',
      'AbsoluteDefenseStarted',
      'AbsoluteAttack',
      'Exodia',
      'TurnStarted',
      'ReactionWindowOpened',
      'GameOver',
      'RowDevastated',
      'StealDamage',
      'DevastationCast',
      'DevastationCanceled',
      'InitiativeDecided',
      'QuadFormed',
      'Healed',
      'LifeStolen',
      'DeckReshuffled',
      'HandLimitPenalty',
      'InitiativeCapPenalty',
      'BuffRemoved',
      'MausoleumActivated',
      'ExtraDrawn',
      'ExtraPlaced',
    ]);
    const silent = (Object.keys(SAMPLES) as GameEvent['type'][]).filter((type) => !SOUNDING.has(type));

    it('a lista dos mudos tem os tipos restantes', () => {
      expect(silent).toHaveLength(57 - SOUNDING.size);
    });

    it.each(silent)('%s', (type) => {
      expect(cueFor(SAMPLES[type], 'p1')).toBeNull();
      expect(cueFor(SAMPLES[type], 'p2')).toBeNull();
    });
  });
});

describe('o som da cura (decisoes.md 2026-11-23 (10); spec da cura §4.5)', () => {
  const card = num('n7');
  const healed = (player: PlayerId, amount = 7): GameEvent => ({ type: 'Healed', player, amount, source: 'DEFENSE', card });

  it('a batida de cura soa a pista da cura, a sua e a do oponente, também com a vida cheia', () => {
    expect(cueFor(healed('p1'))).toBe('cura');
    expect(cueFor(healed('p2'))).toBe('cura');
    expect(cueFor(healed('p1', 0))).toBe('cura');
  });

  it('na reconexão a cura é muda, como antes', () => {
    expect(cueOf(buildTimeline([healed('p1')], { ...LIVE, mode: 'catchUp' })[0]!, 'p1')).toBeNull();
  });
});

describe('a especial que a roleta do Slot entrega', () => {
  it('para quem assiste, a Guarda do dono só assenta: sem a virada do momento, que não é desenhado', () => {
    const king = face('k1');
    const beats = buildTimeline(
      [
        { type: 'LuckSlotDrawn', player: 'p1', row: 'ATK', value: 7, card: king, pool: ['k1', 'n2'] },
        { type: 'LuckSpecialUsed', player: 'p1', card: king, role: 'K', outcome: 'EQUIPPED' },
        { type: 'GuardPlayed', player: 'p1', cards: [king] },
      ],
      { ...LIVE, viewer: 'p2' },
    );
    expect(cueOf(beats.at(-1)!, 'p2')).toBe('pouso');
  });
});

describe('as pistas do Slot da Sorte', () => {
  it('a batida LUCK_SLOT não tem pista: quem toca é a cena', () => {
    const beat = beatOf(SAMPLES.LuckSlotDrawn);
    expect(beat.scene).toBe('LUCK_SLOT');
    expect(cueOf(beat, 'p1')).toBeNull();
    expect(cueOf(beat, 'p2')).toBeNull();
  });

  it('as fanfarras abaixam a música', async () => {
    // O controlador de verdade, com um contexto, um tocador e um documento de mentira: só conta os `duck`.
    const ducks: Cue[] = [];
    let current: Cue | null = null;
    const target = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState });
    const controller = new SoundController(
      {
        createContext: () => ({ state: 'running', resume: () => Promise.resolve(), suspend: () => Promise.resolve() }),
        loadSynth: () => Promise.resolve({ play() {} }),
        loadMusic: () => Promise.resolve({ setTrack() {}, setVolume() {}, duck: () => void ducks.push(current!) }),
      },
      true,
      true,
    );
    controller.attach(target);
    target.dispatchEvent(new Event('click'));
    controller.music('calma');
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    for (const cue of ['slot-alavanca', 'slot-trava', 'slot-giro', 'slot-fanfarra', 'slot-fanfarra-especial'] as const) {
      current = cue;
      controller.play(cue);
    }
    expect(ducks).toEqual(['slot-giro', 'slot-fanfarra', 'slot-fanfarra-especial']);
  });
});
