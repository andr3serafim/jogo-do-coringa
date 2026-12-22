import { describe, expect, it } from 'vitest';
import type { GameEvent, NumCard, SpecialCard } from '@coringa/engine';
import { HEAL_MS, INITIATIVE_BANNER_MS, PACE_MS, ROW_EXIT_MS, SCENE_MS, SLOT_INTRO_MS, SLOT_SPIN_MS, SLOT_WAIT_MS, SPECIAL_EQUIP_MS, SPECIAL_MOMENT_MS, slotAllowanceMs, slotSpinMs } from '@coringa/protocol';
import { act, P1, player, setup } from '@coringa/engine/testing';
import { HEAL_MOTION } from '../../src/model/heal-motion.ts';
import {
  BEAT_MS,
  CATCH_UP_CAP_MS,
  DECISION_CAP_MS,
  FIELD_SCENES,
  INVERT_COOLDOWN_MS,
  INVERT_MIN_HOLD_MS,
  MOMENT_MS,
  NO_INVERT,
  RARE_SCENE_MS,
  SCENE_INVERT_LEAD_MS,
  buildTimeline,
  luminanceSwitches,
  quietOnly,
  timelineMs,
  type Beat,
  type SceneKind,
  type TimelineOptions,
} from '../../src/model/timeline.ts';
import { FINAL_BLOW_MS, SCENE_MOMENTS } from '../../src/model/scene-moments.ts';
import { bannerText, damageBeatIndex, delaysOf } from '../../src/model/effects.ts';
import { leavingOf, ROW_EXIT } from '../../src/model/table-motion.ts';
import { BOTS, type BotName } from '@coringa/sim/bots';
import { createRng } from '@coringa/sim/rng';
import type { Names } from '@coringa/sim/text';
import { seededSteps } from '../fixtures.ts';

const num = (id: string): NumCard => ({ id, kind: 'NUM', value: 5, suit: 'copas' });
const face = (id: string, kind: 'J' | 'Q' | 'K' | 'A' = 'K'): SpecialCard => ({ id, kind, suit: 'ouros' });

const LIVE: TimelineOptions = { mode: 'live', reducedMotion: false, decisionPending: false };
const MODES: TimelineOptions['mode'][] = ['live', 'catchUp', 'resync'];

describe('Mausoléu', () => {
  const activated = { type: 'MausoleumActivated', player: 'p1', source: 'FUSION', previousPermanentOwner: null, aces: [face('a1', 'A'), face('a2', 'A'), face('a3', 'A')] } as const satisfies GameEvent;
  const q = face('q', 'Q');

  it('encadeia a fusão e o escudo sem mover a Q também na coleta', () => {
    const beats = buildTimeline([
      activated,
      { type: 'SpecialResurrected', player: 'p1', card: q, role: 'Q', outcome: 'EQUIPPED' },
      { type: 'BuffPlayed', player: 'p1', card: q, as: 'Q' },
      { type: 'AbsoluteDefenseStarted', player: 'p1' },
    ], { ...LIVE, viewer: 'p2', decisionPending: true });
    expect(beats[0]).toMatchObject({ durationMs: 4060, invert: null });
    expect(beats[1]).toMatchObject({ durationMs: 0, cards: [] });
    expect(beats[2]).toMatchObject({ startMs: 4060, cards: ['q'] });
    expect(beats[3]!.startMs).toBeGreaterThan(4060);
    expect(beats[3]!.scene).toBe('ABSOLUTE_DEFENSE');
  });

  it('só revela a fachada na terceira coleta e salta a transformação em movimento reduzido', () => {
    const third = { ...activated, source: 'COLLECTIONS', aces: undefined, temporaryThroughRound: 5 } as const satisfies GameEvent;
    expect(buildTimeline([third], LIVE)[0]).toMatchObject({ durationMs: 760, cards: [], invert: null });
    expect(buildTimeline([activated], { ...LIVE, reducedMotion: true })[0]).toMatchObject({ durationMs: 0, cards: [], invert: null });
  });

  it('inicia a quebra da Armadilha quando a especial recolhida alcança o alvo', () => {
    const ace = face('as-da-pilha', 'A');
    const target = face('guarda');
    const beats = buildTimeline([
      { type: 'SpecialResurrected', player: 'p1', card: ace, role: 'A', outcome: 'USED' },
      { type: 'TrapUsed', player: 'p1', card: ace, target, targetOwner: 'p2' },
    ], { ...LIVE, viewer: 'p1' });
    const leaving = leavingOf(beats);
    expect(leaving.has(ace.id)).toBe(false);
    expect(leaving.get(target.id)).toEqual({ startMs: 216, shatter: true });
  });

  it('segura a numérica do Roubo até o Selvagem coletado alcançá-la', () => {
    const ace = { id: 'selvagem-da-pilha', kind: 'WILD' } as const;
    const card = num('numérica-roubada');
    const events = [
      { type: 'SpecialResurrected', player: 'p1', card: ace, role: 'A', outcome: 'USED' },
      { type: 'CardStolen', player: 'p1', from: 'p2', card, fromRow: 'DEF', toRow: 'ATK', ace, as: 'A' },
    ] satisfies GameEvent[];
    expect(delaysOf(buildTimeline(events, { ...LIVE, viewer: 'p1' })).get(card.id)).toBe(288);
    expect(delaysOf(buildTimeline(events, { ...LIVE, viewer: 'p1', reducedMotion: true })).get(card.id)).toBe(0);
  });
});

describe('Slot da Sorte: a cena da roleta', () => {
  const drawn = (card: NumCard | SpecialCard, player: 'p1' | 'p2' = 'p1'): GameEvent => ({ type: 'LuckSlotDrawn', player, row: 'ATK', value: 7, card, pool: [card.id] });
  const j = face('j-do-slot', 'J');

  it('o LuckSlotDrawn ao vivo é a cena LUCK_SLOT, fora do teto', () => {
    for (const viewer of ['p1', 'p2'] as const) {
      const [beat] = buildTimeline([drawn(num('n9'))], { ...LIVE, viewer, decisionPending: true });
      expect(beat).toMatchObject({ kind: 'scene', scene: 'LUCK_SLOT', durationMs: slotAllowanceMs(drawn(num('n9'))), held: true, invert: null });
      expect(beat!.durationMs).toBe(12_600);
      expect(beat!.slot).toEqual({ index: 0, owner: 'p1', introMs: SLOT_INTRO_MS, waitMs: SLOT_WAIT_MS, spinMs: SLOT_SPIN_MS, special: false });
    }
    const [ace] = buildTimeline([drawn(face('a-do-slot', 'A'), 'p2')], { ...LIVE, viewer: 'p1', decisionPending: true });
    expect(ace).toMatchObject({ kind: 'scene', scene: 'LUCK_SLOT', durationMs: 13_200, held: true, invert: null });
    expect(ace!.slot).toMatchObject({ index: 0, owner: 'p2', spinMs: slotSpinMs(drawn(face('a-do-slot', 'A'))), special: true });
    expect(ace!.durationMs).toBe(ace!.slot!.introMs + ace!.slot!.waitMs + ace!.slot!.spinMs);
    expect(SCENE_MS).not.toHaveProperty('LuckSlotDrawn');
  });

  it('dois Slots no passo: um índice para cada, na ordem, com o dono de cada um', () => {
    const beats = buildTimeline([drawn(num('n9')), { type: 'QuadFormed', player: 'p1', quad: { row: 'ATK', value: 7 } }, drawn(face('k-do-slot'), 'p2')], { ...LIVE, viewer: 'p1' });
    const slots = beats.filter((beat) => beat.scene === 'LUCK_SLOT');
    expect(slots.map((beat) => beat.slot?.index)).toEqual([0, 1]);
    expect(slots.map((beat) => beat.slot?.owner)).toEqual(['p1', 'p2']);
    expect(beats[1]!.slot).toBeUndefined();
  });

  it('no catchUp o Slot é faixa, e o cemitério vazio é uma faixa comum', () => {
    const [caught] = buildTimeline([drawn(num('n9'))], { ...LIVE, mode: 'catchUp' });
    expect(caught).toMatchObject({ kind: 'banner', scene: null, held: false });
    expect(caught!.slot).toBeUndefined();
    expect(buildTimeline([{ type: 'LuckSlotEmpty', player: 'p1', row: 'ATK', value: 7 }], LIVE)[0]).toMatchObject({ kind: 'banner', durationMs: BEAT_MS.banner });
  });

  it('o Slot não troca claro e escuro sozinho', () => {
    expect(NO_INVERT.has('LUCK_SLOT')).toBe(true);
    expect(SCENE_INVERT_LEAD_MS.LUCK_SLOT).toBe(0);
    const beats = buildTimeline([drawn(num('n9')), drawn(face('a-do-slot', 'A'), 'p2'), drawn(num('n8'))], { ...LIVE, viewer: 'p1' });
    expect(luminanceSwitches(beats)).toEqual([]);
  });

  it('o Slot da Ressurreição toca antes de "Rodada N · Ataque"', () => {
    // O cenário do motor 'na produção, a coleta na janela sorteia o Slot antes da rodada seguinte' (cfe1dafd).
    const s = setup({ round: 2, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7] }, graveyard: [7, 9], config: { luckSlot: true, resurrectSameTurn: true } });
    s.phase = { kind: 'RESURRECTION', player: P1, next: null };
    player(s, P1).resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
    const seven = s.graveyard.find((card) => card.kind === 'NUM' && card.value === 7)!.id;
    const { events } = act(s, P1, { type: 'RESURRECT', cardId: seven, row: 'ATK' });
    for (const viewer of ['p1', 'p2'] as const) {
      const beats = buildTimeline(events, { ...LIVE, viewer });
      const slot = beats.findIndex((beat) => beat.scene === 'LUCK_SLOT');
      const round = beats.findIndex((beat) => beat.event.type === 'RoundStarted');
      expect(slot).toBeGreaterThanOrEqual(0);
      expect(round).toBeGreaterThan(slot);
      expect(beats[round]!.startMs).toBeGreaterThanOrEqual(beats[slot]!.startMs + beats[slot]!.durationMs);
    }
  });

  it('a especial sorteada que equipa vem do cemitério: a J não sai da mão, e o voo da mão não vale', () => {
    const events: GameEvent[] = [
      drawn(j),
      { type: 'LuckSpecialUsed', player: 'p1', card: j, role: 'J', outcome: 'EQUIPPED' },
      { type: 'BuffPlayed', player: 'p1', card: j, as: 'J' },
    ];
    for (const viewer of ['p1', 'p2'] as const) {
      const beats = buildTimeline(events, { ...LIVE, viewer });
      const played = beats.find((beat) => beat.event.type === 'BuffPlayed')!;
      expect(played.fromGrave).toEqual(j);
      // Quem jogou não vê o voo da mão (`SPECIAL_EQUIP_MS`); o oponente vê o momento da especial, como na Ressurreição S+.
      if (viewer === 'p1') expect(played.durationMs).toBeLessThan(SPECIAL_EQUIP_MS);
    }
  });

  it('o K sorteado vai à Guarda vindo do cemitério', () => {
    const k = face('k-do-slot', 'K');
    const beats = buildTimeline([drawn(k), { type: 'LuckSpecialUsed', player: 'p1', card: k, role: 'K', outcome: 'EQUIPPED' }, { type: 'GuardPlayed', player: 'p1', cards: [k] }], { ...LIVE, viewer: 'p1' });
    expect(beats.find((beat) => beat.event.type === 'GuardPlayed')!.fromGrave).toEqual(k);
  });

  it('o Ás sorteado e usado leva a Armadilha vinda do cemitério', () => {
    const ace = face('as-do-slot', 'A');
    const target = face('guarda');
    const beats = buildTimeline([
      drawn(ace),
      { type: 'LuckSpecialUsed', player: 'p1', card: ace, role: 'A', outcome: 'USED' },
      { type: 'TrapUsed', player: 'p1', card: ace, target, targetOwner: 'p2' },
    ], { ...LIVE, viewer: 'p1' });
    expect(beats.find((beat) => beat.event.type === 'TrapUsed')!.fromGrave).toEqual(ace);
  });

  // O Ás com alvo e o Selvagem pedem a escolha do dono: o sorteio chega num `state` e a jogada, depois, noutro, sem o `LuckSlotDrawn`.
  it('o Ás escolhido depois do sorteio leva a Armadilha vinda do cemitério (o state da escolha não traz o sorteio)', () => {
    const ace = face('as-do-slot', 'A');
    const target = face('guarda');
    const beats = buildTimeline([
      { type: 'LuckSpecialUsed', player: 'p1', card: ace, role: 'A', outcome: 'USED' },
      { type: 'TrapUsed', player: 'p1', card: ace, target, targetOwner: 'p2' },
    ], { ...LIVE, viewer: 'p1' });
    expect(beats.find((beat) => beat.event.type === 'TrapUsed')!.fromGrave).toEqual(ace);
  });

  it('o Selvagem escolhido como J vem do cemitério: sem o voo da mão, para quem o jogou', () => {
    const wild: SpecialCard = { id: 'selvagem-do-slot', kind: 'WILD' };
    const events: GameEvent[] = [
      { type: 'LuckSpecialUsed', player: 'p1', card: wild, role: 'J', outcome: 'EQUIPPED' },
      { type: 'BuffPlayed', player: 'p1', card: wild, as: 'J' },
    ];
    const played = buildTimeline(events, { ...LIVE, viewer: 'p1' }).find((beat) => beat.event.type === 'BuffPlayed')!;
    expect(played.fromGrave).toEqual(wild);
    expect(played.durationMs).toBeLessThan(SPECIAL_EQUIP_MS);
  });

  it('a especial que volta ao cemitério não é "coletada" por uma jogada seguinte da mesma carta', () => {
    const beats = buildTimeline([
      drawn(j),
      { type: 'LuckSpecialUsed', player: 'p1', card: j, role: 'J', outcome: 'RETURNED' },
      { type: 'BuffPlayed', player: 'p1', card: j, as: 'J' },
    ], { ...LIVE, viewer: 'p1' });
    expect(beats.find((beat) => beat.event.type === 'BuffPlayed')!.fromGrave).toBeUndefined();
  });

  it('a especial da Compra extra parte do monte, e não do cemitério (`fromDeck`)', () => {
    for (const source of ['EXTRA_DRAW', undefined] as const) {
      const played = buildTimeline([
        { type: 'LuckSpecialUsed', player: 'p1', card: j, role: 'J', outcome: 'EQUIPPED', ...(source ? { source } : {}) },
        { type: 'BuffPlayed', player: 'p1', card: j, as: 'J' },
      ], { ...LIVE, viewer: 'p1' }).find((beat) => beat.event.type === 'BuffPlayed')!;
      expect(played.fromGrave).toEqual(j);
      expect(played.fromDeck).toBe(source ? true : undefined);
    }
  });

  it('a carta da Compra extra: ao vivo, o momento no centro dos dois lados, com a faixa; na reconexão, só a faixa; depois, a entrada na fileira', () => {
    const card = num('n9');
    const drawn: GameEvent = { type: 'ExtraDrawn', player: 'p1', row: 'ATK', value: 7, card };
    for (const viewer of ['p1', 'p2'] as const) {
      expect(buildTimeline([drawn], { ...LIVE, viewer })[0]).toMatchObject({ kind: 'moment', cards: [], durationMs: PACE_MS.ExtraDrawn, moment: { own: true, impactAtMs: PACE_MS.ExtraDrawn } });
    }
    expect(buildTimeline([drawn], { ...LIVE, mode: 'catchUp', viewer: 'p2' })[0]).toMatchObject({ kind: 'banner', moment: null });
    const placed = buildTimeline([{ type: 'ExtraPlaced', player: 'p1', card, row: 'DEF' }], { ...LIVE, viewer: 'p2' });
    expect(placed[0]).toMatchObject({ kind: 'move', cards: ['n9'] });
  });

  it('a comprada que não entrou no jogo diz na faixa que foi ao cemitério; a do Slot segue quieta (a cena já mostrou)', () => {
    const names: Names = { me: 'p1', of: (id) => (id === 'p1' ? 'Você' : 'Duda'), de: (id) => (id === 'p1' ? 'sua' : 'de Duda') };
    const ribbon = (event: GameEvent) => buildTimeline([event], { ...LIVE, viewer: 'p1' }).map((beat) => [beat.kind, bannerText(beat.event, names)])[0];
    expect(ribbon({ type: 'ExtraPlaced', player: 'p2', card: num('n9') })).toEqual(['banner', expect.stringMatching(/^5♥ .*Duda foi ao cemitério/)]);
    expect(ribbon({ type: 'LuckSpecialUsed', player: 'p2', card: j, role: 'J', outcome: 'RETURNED', source: 'EXTRA_DRAW' })).toEqual(['banner', expect.stringMatching(/Compra extra .*Duda, .*foi ao cemitério/)]);
    expect(ribbon({ type: 'LuckSpecialUsed', player: 'p2', card: j, role: 'J', outcome: 'RETURNED' })![0]).toBe('quiet');
  });

  it('a numérica sorteada fica presa à quina: nenhuma carta voa até a mesa', () => {
    const beats = buildTimeline([drawn(num('n9'))], { ...LIVE, viewer: 'p1' });
    expect(beats[0]!.cards).toEqual([]);
    expect(beats[0]!.fromGrave).toBeUndefined();
  });
});

/** Um evento de cada tipo do motor, com o tipo de batida esperado (spec §4.2). */
const SAMPLES: { event: GameEvent; kind: Beat['kind']; scene?: SceneKind; cards?: string[] }[] = [
  { event: { type: 'RoundStarted', round: 1, kind: 'EQUIP' }, kind: 'banner' },
  { event: { type: 'DeckReshuffled', count: 9 }, kind: 'move' },
  { event: { type: 'CardsDealt', player: 'p1', count: 2, cards: [num('n1'), num('n2')] }, kind: 'move', cards: ['n1', 'n2'] },
  { event: { type: 'CardsDealt', player: 'p2', count: 2 }, kind: 'move', cards: [] },
  { event: { type: 'EquipSubmitted', player: 'p1' }, kind: 'quiet' },
  {
    event: {
      type: 'CardsPlaced',
      player: 'p1',
      placements: [
        { card: num('n1'), destination: 'ATK' },
        { card: num('n2'), destination: 'REPLACE_LAST_DEF', replaced: num('n3') },
      ],
    },
    kind: 'move',
    cards: ['n1', 'n2', 'n3'],
  },
  { event: { type: 'OrderChosen', player: 'p1', first: true, turnOrder: ['p1', 'p2'] }, kind: 'banner' },
  { event: { type: 'TurnStarted', player: 'p1' }, kind: 'banner' },
  { event: { type: 'BuffPlayed', player: 'p1', card: face('j1', 'J'), as: 'J' }, kind: 'move', cards: ['j1'] },
  { event: { type: 'GuardPlayed', player: 'p1', cards: [face('k1'), face('k2')] }, kind: 'move', cards: ['k1', 'k2'] },
  {
    event: { type: 'TrapUsed', player: 'p1', card: face('a1', 'A'), target: face('k1'), targetOwner: 'p2' },
    kind: 'move',
    cards: ['a1', 'k1'],
  },
  {
    event: { type: 'Sacrificed', player: 'p1', card: face('q1', 'Q'), target: face('k1'), targetOwner: 'p2' },
    kind: 'move',
    cards: ['q1', 'k1'],
  },
  {
    event: { type: 'ReflectPlayed', player: 'p1', reflect: { k: face('k1'), j: face('j1', 'J'), q: face('q1', 'Q') }, against: 'ATTACK' },
    kind: 'scene',
    scene: 'REFLECT_PLAYED',
    cards: ['k1', 'j1', 'q1'],
  },
  { event: { type: 'ReflectCanceled', player: 'p2', owner: 'p1' }, kind: 'scene', scene: 'REFLECT_CANCELED' },
  {
    event: { type: 'DevastationCast', player: 'p1', target: 'p2', row: 'ATK', k: face('k1'), a: face('a1', 'A'), x: face('j1', 'J') },
    kind: 'banner',
    cards: ['k1', 'a1', 'j1'],
  },
  {
    event: { type: 'RowDevastated', player: 'p2', row: 'ATK', cards: [num('n1')], reflected: false },
    kind: 'scene',
    scene: 'DEVASTATION',
    cards: [],
  },
  {
    event: { type: 'DevastationCanceled', player: 'p1', reason: 'REFLECT_CLASH' },
    kind: 'scene',
    scene: 'DEVASTATION_CANCELED',
    cards: [],
  },
  { event: { type: 'HandLimitPenalty', player: 'p1', penalty: 'BURN', cards: [face('k1')], fewer: 0 }, kind: 'banner', cards: ['k1'] },
  { event: { type: 'HandLimitPenalty', player: 'p1', penalty: 'RETURN', cards: [face('k1')], fewer: 0 }, kind: 'banner', cards: ['k1'] },
  // A compra reduzida (regra 15) não move carta: passa quieta.
  { event: { type: 'HandLimitPenalty', player: 'p1', penalty: 'FEWER', cards: [], fewer: 2 }, kind: 'quiet' },
  { event: { type: 'InitiativeCapPenalty', player: 'p1', cards: [face('j1', 'J'), face('q1', 'Q')] }, kind: 'banner', cards: ['j1', 'q1'] },
  {
    event: { type: 'CardStolen', player: 'p1', from: 'p2', card: num('n1'), fromRow: 'ATK', toRow: 'DEF', ace: face('a1', 'A') },
    kind: 'banner',
    cards: ['n1', 'a1'],
  },
  { event: { type: 'StealDamage', player: 'p1', victim: 'p2', value: 7, damage: 7, blocked: false }, kind: 'damage' },
  { event: { type: 'Healed', player: 'p1', amount: 5, source: 'STEAL', card: num('n1') }, kind: 'heal' },
  {
    event: { type: 'ReflectTriggered', owner: 'p1', attacker: 'p2', damage: 4 },
    kind: 'scene',
    scene: 'REFLECT_TRIGGERED',
  },
  { event: { type: 'ReactionWindowOpened', responder: 'p2', trigger: 'ATTACK' }, kind: 'banner' },
  { event: { type: 'ReactionWindowClosed', responder: 'p2', trigger: 'ATTACK' }, kind: 'quiet' },
  { event: { type: 'AttackDeclared', player: 'p1' }, kind: 'move' },
  { event: { type: 'AbsoluteAttack', player: 'p1' }, kind: 'scene', scene: 'ABSOLUTE_ATTACK' },
  {
    event: { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 9, defense: 4, damage: 5 },
    kind: 'damage',
  },
  { event: { type: 'GuardBroken', player: 'p2', cards: [face('k1')] }, kind: 'move', cards: ['k1'] },
  { event: { type: 'DefenseBuffsBroken', player: 'p1', cards: [face('q1', 'Q')] }, kind: 'move', cards: ['q1'] },
  { event: { type: 'BuffRemoved', player: 'p2', cards: [face('j1', 'J')] }, kind: 'move', cards: ['j1'] },
  { event: { type: 'CardsRemovedFromRow', player: 'p2', row: 'DEF', cards: [num('n9')] }, kind: 'move', cards: ['n9'] },
  { event: { type: 'QuadFormed', player: 'p1', quad: { row: 'ATK', value: 7 } }, kind: 'banner' },
  { event: { type: 'QuadBroken', player: 'p1', quad: { row: 'ATK', value: 7 } }, kind: 'banner' },
  { event: { type: 'LuckPrizeLost', player: 'p1', row: 'ATK', value: 7, card: num('n9') }, kind: 'move', cards: [] },
  { event: { type: 'LuckSlotDrawn', player: 'p1', row: 'ATK', value: 7, card: num('n9'), pool: ['n9'] }, kind: 'scene', scene: 'LUCK_SLOT' },
  { event: { type: 'LuckSlotEmpty', player: 'p1', row: 'ATK', value: 7 }, kind: 'banner' },
  { event: { type: 'LuckSpecialUsed', player: 'p1', card: face('j3', 'J'), role: 'J', outcome: 'EQUIPPED' }, kind: 'quiet' },
  { event: { type: 'Resurrected', player: 'p1', card: num('n4'), row: 'ATK' }, kind: 'scene', scene: 'RESURRECTED', cards: ['n4'] },
  { event: { type: 'AbsoluteDefenseStarted', player: 'p2' }, kind: 'scene', scene: 'ABSOLUTE_DEFENSE' },
  { event: { type: 'AbsoluteDefenseEnded', player: 'p2' }, kind: 'move' },
  { event: { type: 'InitiativeDecided', player: 'p2', changed: true, damage: { p1: 3, p2: 9 }, streak: 1 }, kind: 'banner' },
  { event: { type: 'Exodia', player: 'p1' }, kind: 'scene', scene: 'EXODIA' },
  { event: { type: 'GameOver', result: { kind: 'WIN', winner: 'p1', reason: 'EXODIA' } }, kind: 'banner' },
];

const ATTACK: GameEvent[] = [
  { type: 'AttackDeclared', player: 'p1' },
  { type: 'ReactionWindowOpened', responder: 'p2', trigger: 'ATTACK' },
  { type: 'ReactionWindowClosed', responder: 'p2', trigger: 'ATTACK' },
  { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 9, defense: 4, damage: 5 },
  { type: 'CardsRemovedFromRow', player: 'p1', row: 'ATK', cards: [num('n1')] },
  { type: 'CardsRemovedFromRow', player: 'p2', row: 'DEF', cards: [num('n2')] },
];

const ABS_ATTACK: GameEvent = { type: 'AbsoluteAttack', player: 'p1' };
const DAMAGE: GameEvent = { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 9, defense: 4, damage: 5 };
const EXODIA: GameEvent = { type: 'Exodia', player: 'p1' };
const REFLECT_PLAYED: GameEvent = {
  type: 'ReflectPlayed',
  player: 'p1',
  reflect: { k: face('k1'), j: face('j1', 'J'), q: face('q1', 'Q') },
  against: 'ATTACK',
};
const REFLECT_TRIGGERED: GameEvent = { type: 'ReflectTriggered', owner: 'p1', attacker: 'p2', damage: 30 };
const REFLECT_CANCELED: GameEvent = { type: 'ReflectCanceled', player: 'p2', owner: 'p1' };
const ROW_DEVASTATED: GameEvent = { type: 'RowDevastated', player: 'p2', row: 'DEF', cards: [num('n1')], reflected: false };

/** A soma das cenas raras, que não contam no teto de decisão. */
/** O que fica fora do teto de decisão: as cenas raras e a faixa da iniciativa (fora do `catchUp`). */
/** O que fica fora do teto de decisão: as cenas raras, a faixa da iniciativa e, desde decisoes.md 2026-11-23 (10), a cura ao vivo. */
/** A saída de fileira com batida própria (2026-12-11): a de antes da última dura `staggerMs`, a última ao menos o voo inteiro. */
const longExit = (b: Beat): boolean =>
  b.event.type === 'CardsRemovedFromRow' &&
  (b.durationMs === ROW_EXIT.staggerMs || b.durationMs >= ROW_EXIT.liftAtMs + ROW_EXIT.flightMs + ROW_EXIT.settleMs);

/** O que fica fora do teto de decisão: as cenas raras, a faixa da iniciativa, a cura e a saída de fileira. */
const rareMs = (beats: Beat[]): number =>
  beats
    .filter(
      (b) =>
        (b.scene !== null && b.scene in RARE_SCENE_MS) ||
        (b.event.type === 'InitiativeDecided' && b.durationMs === INITIATIVE_BANNER_MS) ||
        b.kind === 'heal' ||
        longExit(b),
    )
    .reduce((sum, b) => sum + b.durationMs, 0);

/** Maior número de trocas dentro de uma janela fechada de 1000 ms. */
function maxSwitchesPerSecond(switches: number[]): number {
  let max = 0;
  for (let i = 0; i < switches.length; i++) {
    let n = 0;
    for (let j = i; j < switches.length && switches[j]! - switches[i]! <= 1_000; j++) n++;
    max = Math.max(max, n);
  }
  return max;
}

function expectPhotosafe(beats: Beat[], reducedMotion: boolean): void {
  const switches = luminanceSwitches(beats);
  expect(maxSwitchesPerSecond(switches)).toBeLessThanOrEqual(3);
  for (const beat of beats) {
    if (beat.kind !== 'scene') expect(beat.invert).toBeNull();
    if (beat.invert) {
      expect(beat.invert.holdMs).toBeGreaterThanOrEqual(INVERT_MIN_HOLD_MS);
      expect(beat.invert.atMs).toBeGreaterThanOrEqual(beat.startMs);
      expect(beat.invert.atMs + beat.invert.holdMs).toBeLessThanOrEqual(beat.startMs + beat.durationMs);
    }
  }
  if (reducedMotion) expect(switches).toEqual([]);
  expect(switches).toEqual([...switches].sort((a, b) => a - b));
}

describe('mapeamento evento → batida (spec §4.2)', () => {
  it('cobre todos os tipos de evento do motor', () => {
    expect(new Set(SAMPLES.map((s) => s.event.type)).size).toBe(43);
  });

  for (const { event, kind, scene, cards } of SAMPLES) {
    it(`${event.type} → ${kind}${scene ? ` (cena ${scene})` : ''}`, () => {
      const [beat, ...rest] = buildTimeline([event], LIVE);
      expect(rest).toEqual([]);
      expect(beat!.event).toBe(event);
      expect(beat!.kind).toBe(kind);
      expect(beat!.scene).toBe(scene ?? null);
      if (cards) expect(beat!.cards).toEqual(cards);
      const rare = scene !== undefined && scene in RARE_SCENE_MS ? RARE_SCENE_MS[scene as keyof typeof RARE_SCENE_MS] : null;
      const held = event.type === 'InitiativeDecided' ? INITIATIVE_BANNER_MS : null;
      // A saída de fileira tem batida própria (2026-12-11, saída ao cemitério).
      const exit = event.type === 'CardsRemovedFromRow' ? ROW_EXIT.beatMs : null;
      expect(beat!.durationMs).toBe(kind === 'quiet' ? 0 : kind === 'heal' ? HEAL_MS : (rare ?? held ?? exit ?? BEAT_MS[kind as 'move']));
      expect(beat!.invert !== null).toBe(kind === 'scene' && !NO_INVERT.has(scene!));
    });
  }

  it('quietOnly: só eventos de batida quieta, e ao menos um (decisoes.md 2026-11-03 (1), ponto 17)', () => {
    const quiet = SAMPLES.filter((s) => s.kind === 'quiet').map((s) => s.event);
    expect(quiet.length).toBeGreaterThan(0);
    for (const event of quiet) expect(quietOnly([event])).toBe(true);
    for (const { event } of SAMPLES.filter((s) => s.kind !== 'quiet')) expect(quietOnly([event])).toBe(false);
    expect(quietOnly(quiet)).toBe(true);
    // A cura toca também com a vida já cheia (decisoes.md 2026-11-23 (10)): nunca é quieta.
    expect(quietOnly([{ type: 'Healed', player: 'p1', amount: 0, source: 'DEFENSE', card: num('n9') }])).toBe(false);
    expect(quietOnly([{ type: 'EquipSubmitted', player: 'p1' }, { type: 'DamageDealt', attacker: 'p2', defender: 'p1', attack: 9, defense: 3, damage: 6 }])).toBe(false);
    // Sem evento nenhum não é quieto: é o começo de uma partida (a revanche), que troca a mesa inteira.
    expect(quietOnly([])).toBe(false);
  });
});

describe('as cenas raras (U3 do sub-projeto 5)', () => {
  it('as cenas raras com os tempos do protótipo (sub-projeto 6: os Absolutos na fatia 2, a Exódia e a Devastação na 3)', () => {
    expect(RARE_SCENE_MS).toEqual({
      EXODIA: 5_800,
      ABSOLUTE_ATTACK: 4_500,
      ABSOLUTE_DEFENSE: 4_800,
      DEVASTATION: 3_100,
      DEVASTATION_CANCELED: 1_400,
      REFLECT_PLAYED: 1_500,
      REFLECT_TRIGGERED: 3_800,
      REFLECT_CANCELED: 1_400,
      RESURRECTED: 4_600,
      FINAL_BLOW: 1_400,
      LUCK_SLOT: 12_600,
    });
  });

  it('os tempos das cenas são os da tabela do protocolo, a mesma que o servidor usa na folga (sub-projeto 6 §9); o golpe final não dá folga', () => {
    // Depois do GameOver ninguém decide: a cena do golpe final mora só na web (decisoes.md 2026-11-07 (3), B1).
    // O Slot tem a folga dele (`slotAllowanceMs`, fora do teto das cenas): o registro guarda a da numérica.
    const { FINAL_BLOW, LUCK_SLOT, ...withAllowance } = RARE_SCENE_MS;
    expect(FINAL_BLOW).toBe(FINAL_BLOW_MS);
    expect(LUCK_SLOT).toBe(slotAllowanceMs({ type: 'LuckSlotDrawn', card: { kind: 'NUM' } }));
    expect(SCENE_MS).not.toHaveProperty('DamageDealt');
    expect(withAllowance).toEqual({
      EXODIA: SCENE_MS.Exodia,
      ABSOLUTE_ATTACK: SCENE_MS.AbsoluteAttack,
      ABSOLUTE_DEFENSE: SCENE_MS.AbsoluteDefenseStarted,
      DEVASTATION: SCENE_MS.RowDevastated,
      DEVASTATION_CANCELED: SCENE_MS.DevastationCanceled,
      REFLECT_PLAYED: SCENE_MS.ReflectPlayed,
      REFLECT_TRIGGERED: SCENE_MS.ReflectTriggered,
      REFLECT_CANCELED: SCENE_MS.ReflectCanceled,
      RESURRECTED: SCENE_MS.Resurrected,
    });
  });

  it('a cura com a vida já cheia toca ao vivo (decisoes.md 2026-11-23 (10)); na reconexão passa quieta, como antes', () => {
    const zero: GameEvent = { type: 'Healed', player: 'p1', amount: 0, source: 'STEAL', card: num('n1') };
    const [live] = buildTimeline([zero], LIVE);
    expect(live!.kind).toBe('heal');
    expect(live!.durationMs).toBe(HEAL_MS);
    const [caught] = buildTimeline([zero], { ...LIVE, mode: 'catchUp' });
    expect(caught!.kind).toBe('quiet');
  });

  it('nos Absolutos, a inversão é no impacto do feixe (3,2 s) e na trava do escudo (2,7 s), e acaba antes do fim da cena', () => {
    expect(SCENE_INVERT_LEAD_MS.ABSOLUTE_ATTACK).toBe(SCENE_MOMENTS.ABSOLUTE_ATTACK.hitAt);
    expect(SCENE_INVERT_LEAD_MS.ABSOLUTE_ATTACK).toBe(3_200);
    expect(SCENE_INVERT_LEAD_MS.ABSOLUTE_DEFENSE).toBe(SCENE_MOMENTS.ABSOLUTE_DEFENSE.lockAt);
    expect(SCENE_INVERT_LEAD_MS.ABSOLUTE_DEFENSE).toBe(2_700);
    expect(SCENE_INVERT_LEAD_MS.ABSOLUTE_ATTACK + 600).toBeLessThan(RARE_SCENE_MS.ABSOLUTE_ATTACK);
    expect(SCENE_INVERT_LEAD_MS.ABSOLUTE_DEFENSE + 600).toBeLessThan(RARE_SCENE_MS.ABSOLUTE_DEFENSE);
  });

  it('a Defesa Absoluta inverte na trava', () => {
    const [beat] = buildTimeline([{ type: 'AbsoluteDefenseStarted', player: 'p1' }], LIVE);
    expect(beat!.invert).toEqual({ atMs: beat!.startMs + 2_700, holdMs: 600 });
  });
});

describe('a Exódia e a Devastação (sub-projeto 6 §7.3, §7.4)', () => {
  const cast: GameEvent = { type: 'DevastationCast', player: 'p1', target: 'p2', row: 'DEF', k: face('k1'), a: face('a1', 'A'), x: face('q1', 'Q') };
  const fell: GameEvent = { type: 'RowDevastated', player: 'p2', row: 'DEF', cards: [num('n1'), num('n2')], reflected: false };

  it('o Juízo Final dura 5,8 s e inverte quando a chama do Lusacan chega à câmera', () => {
    expect(SCENE_INVERT_LEAD_MS.EXODIA).toBe(SCENE_MOMENTS.EXODIA.hitAt);
    const [beat] = buildTimeline([EXODIA], LIVE);
    expect(beat!.durationMs).toBe(5_800);
    expect(beat!.invert).toEqual({ atMs: SCENE_MOMENTS.EXODIA.hitAt, holdMs: 600 });
  });

  it('a fileira que cai é a cena da Devastação: 3,1 s, sem cartas de movimento, e inverte quando o chão se abre', () => {
    expect(SCENE_INVERT_LEAD_MS.DEVASTATION).toBe(SCENE_MOMENTS.DEVASTATION.openAt);
    const [beat] = buildTimeline([fell], { ...LIVE, decisionPending: true });
    expect(beat!).toMatchObject({ kind: 'scene', scene: 'DEVASTATION', durationMs: 3_100, cards: [] });
    expect(beat!.invert).toEqual({ atMs: SCENE_MOMENTS.DEVASTATION.openAt, holdMs: 600 });
    const [reduced] = buildTimeline([fell], { ...LIVE, reducedMotion: true });
    expect(reduced!.invert).toBeNull();
  });

  it('o lançamento é uma faixa que leva as três cartas: o alvo fica sabendo, e a reação segue na barra', () => {
    const [beat] = buildTimeline([cast], LIVE);
    expect(beat!).toMatchObject({ kind: 'banner', scene: null, cards: ['k1', 'a1', 'q1'], invert: null });
  });

  it('a cancelada é uma cena curta de 1,4 s, sem inversão', () => {
    for (const reason of ['REFLECT_CLASH', 'ABSOLUTE_DEFENSE'] as const) {
      const [beat] = buildTimeline([{ type: 'DevastationCanceled', player: 'p1', reason }], LIVE);
      expect(beat!).toMatchObject({ kind: 'scene', scene: 'DEVASTATION_CANCELED', durationMs: 1_400, invert: null });
    }
    expect(NO_INVERT.has('DEVASTATION_CANCELED')).toBe(true);
  });

  it('as duas, a anulação dos Reflects e o golpe final são cenas de campo (sem cortina); as outras, não', () => {
    expect([...FIELD_SCENES].sort()).toEqual(['DEVASTATION', 'DEVASTATION_CANCELED', 'FINAL_BLOW', 'REFLECT_CANCELED']);
  });

  it('a refletida: a cena do Reflect e depois a fileira de quem lançou, as duas inversões dentro da regra', () => {
    const reflected: GameEvent[] = [
      { type: 'ReflectPlayed', player: 'p2', reflect: { k: face('k2'), j: face('j2', 'J'), q: face('q2', 'Q') }, against: 'DEVASTATION' },
      { type: 'ReactionWindowClosed', responder: 'p2', trigger: 'DEVASTATION' },
      { type: 'RowDevastated', player: 'p1', row: 'DEF', cards: [num('n3')], reflected: true },
    ];
    for (const reducedMotion of [false, true]) {
      const beats = buildTimeline(reflected, { ...LIVE, reducedMotion });
      expectPhotosafe(beats, reducedMotion);
      expect(beats.at(-1)!.scene).toBe('DEVASTATION');
    }
  });
});

describe('o golpe dentro do Ataque Absoluto (sub-projeto 6 §7.1)', () => {
  const HIT: GameEvent = { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 200, defense: 46, damage: 154 };
  const REMOVED: GameEvent = { type: 'CardsRemovedFromRow', player: 'p1', row: 'ATK', cards: [num('n1')] };

  it('o DamageDealt logo depois vira o golpe da cena: quieto, sem duração, e a cena o guarda no instante do impacto', () => {
    const beats = buildTimeline([ABS_ATTACK, HIT, REMOVED], LIVE);
    const [scene, absorbed, removed] = beats;
    expect(scene!.hit).toEqual({ event: HIT, atMs: scene!.startMs + SCENE_MOMENTS.ABSOLUTE_ATTACK.hitAt });
    expect(absorbed).toMatchObject({ kind: 'quiet', durationMs: 0, absorbed: true, hit: null });
    expect(removed!.absorbed).toBe(false);
    expect(timelineMs(beats)).toBe(RARE_SCENE_MS.ABSOLUTE_ATTACK + ROW_EXIT.beatMs);
  });

  it('a inversão é no impacto', () => {
    const [scene] = buildTimeline([ABS_ATTACK, HIT], LIVE);
    expect(scene!.invert!.atMs).toBe(scene!.hit!.atMs);
  });

  it('a Guarda quebrada no meio não impede: o golpe é absorvido e a quebra fica como batida depois da cena', () => {
    const broken: GameEvent = { type: 'GuardBroken', player: 'p2', cards: [face('k1'), face('k2')] };
    const beats = buildTimeline([ABS_ATTACK, broken, HIT], LIVE);
    expect(beats[0]!.hit?.event).toEqual(HIT);
    expect(beats[1]).toMatchObject({ kind: 'move', absorbed: false });
    expect(beats[2]).toMatchObject({ kind: 'quiet', absorbed: true });
  });

  it('Ataque Absoluto refletido: não há golpe para absorver', () => {
    const triggered: GameEvent = { type: 'ReflectTriggered', owner: 'p2', attacker: 'p1', damage: 40 };
    const beats = buildTimeline([ABS_ATTACK, { type: 'GuardBroken', player: 'p1', cards: [] }, triggered], LIVE);
    expect(beats[0]!.hit).toBeNull();
    expect(beats.some((b) => b.absorbed)).toBe(false);
    expectPhotosafe(beats, false);
  });

  it('Ataque Absoluto refletido com as Q quebrando (regras 16): também não há golpe para absorver', () => {
    const triggered: GameEvent = { type: 'ReflectTriggered', owner: 'p2', attacker: 'p1', damage: 40 };
    const q: GameEvent = { type: 'DefenseBuffsBroken', player: 'p1', cards: [face('q1', 'Q')] };
    const beats = buildTimeline([ABS_ATTACK, q, { type: 'GuardBroken', player: 'p1', cards: [] }, triggered], LIVE);
    expect(beats[0]!.hit).toBeNull();
    expect(beats[1]).toMatchObject({ kind: 'move', cards: ['q1'] });
    expect(beats.some((b) => b.absorbed)).toBe(false);
  });

  it('no catchUp nada é absorvido: a cena vira faixa e o golpe volta a ser batida de dano', () => {
    const beats = buildTimeline([ABS_ATTACK, HIT], { ...LIVE, mode: 'catchUp' });
    expect(beats.map((b) => [b.kind, b.absorbed, b.hit])).toEqual([
      ['banner', false, null],
      ['damage', false, null],
    ]);
  });

  it('outro atacante não é absorvido', () => {
    const theirs: GameEvent = { type: 'DamageDealt', attacker: 'p2', defender: 'p1', attack: 50, defense: 10, damage: 40 };
    const beats = buildTimeline([ABS_ATTACK, theirs], LIVE);
    expect(beats[0]!.hit).toBeNull();
    expect(beats[1]).toMatchObject({ kind: 'damage', absorbed: false });
  });

  it('com movimento reduzido o golpe também é absorvido (a informação é a mesma), sem inversão', () => {
    const [scene, absorbed] = buildTimeline([ABS_ATTACK, HIT], { ...LIVE, reducedMotion: true });
    expect(scene!.hit?.event).toEqual(HIT);
    expect(scene!.invert).toBeNull();
    expect(absorbed!.absorbed).toBe(true);
  });

  it('a batida que conta os totais não é a do golpe absorvido', () => {
    const beats = buildTimeline([ABS_ATTACK, HIT, REMOVED], LIVE);
    expect(damageBeatIndex(beats)).toBe(-1);
  });
});

describe('o golpe final (bloco B do playtest, ponto 15)', () => {
  const T = SCENE_MOMENTS.FINAL_BLOW;
  const mine: GameEvent = { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 290, defense: 95, damage: 195 };
  const theirs: GameEvent = { type: 'DamageDealt', attacker: 'p2', defender: 'p1', attack: 230, defense: 46, damage: 184 };
  const over = (winner: 'p1' | 'p2', reason: 'HP' | 'EXODIA' | 'FORFEIT' = 'HP'): GameEvent => ({ type: 'GameOver', result: { kind: 'WIN', winner, reason } });
  const closed: GameEvent = { type: 'ReactionWindowClosed', responder: 'p2', trigger: 'ATTACK' };

  it('a duração vai até o número do golpe sumir, sem carimbo (canvas de 2026-12-08, direção A): 1,4 s', () => {
    expect(FINAL_BLOW_MS).toBe(T.endAt);
    expect(FINAL_BLOW_MS).toBe(1_400);
    expect(T.contactAt).toBeLessThan(T.hitAt);
    expect(T.hitAt).toBeLessThan(T.endAt);
  });

  it('o seu golpe comum que leva a vida dele a zero vira a cena, com o golpe nela mesma quando o congelamento solta, e sem inversão', () => {
    const beats = buildTimeline([mine, over('p1')], LIVE);
    const [scene, end] = beats;
    expect(scene).toMatchObject({ kind: 'scene', scene: 'FINAL_BLOW', durationMs: 1_400, absorbed: false });
    expect(scene!.hit).toEqual({ event: mine, atMs: scene!.startMs + T.hitAt });
    expect(scene!.invert).toBeNull();
    expect(end).toMatchObject({ kind: 'banner', event: over('p1') });
    expect(SCENE_INVERT_LEAD_MS.FINAL_BLOW).toBe(0);
    expectPhotosafe(beats, false);
  });

  it('o do Bot em você também (a mesma cena, espelhada na mesa)', () => {
    const [scene] = buildTimeline([theirs, over('p2')], LIVE);
    expect(scene).toMatchObject({ kind: 'scene', scene: 'FINAL_BLOW' });
  });

  it('as batidas quietas no meio não atrapalham: vale a batida não quieta mais perto antes do GameOver', () => {
    const beats = buildTimeline([closed, mine, closed, over('p1')], LIVE);
    expect(beats.map((b) => b.scene ?? b.kind)).toEqual(['quiet', 'FINAL_BLOW', 'quiet', 'banner']);
  });

  it('acontece na mesa, sem cortina', () => {
    expect(FIELD_SCENES.has('FINAL_BLOW')).toBe(true);
    expect(NO_INVERT.has('FINAL_BLOW')).toBe(true);
  });

  it('o golpe que mata dentro do Ataque Absoluto fica com a cena dele', () => {
    const hit: GameEvent = { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 900, defense: 40, damage: 860 };
    const beats = buildTimeline([ABS_ATTACK, { type: 'GuardBroken', player: 'p2', cards: [] }, hit, over('p1')], LIVE);
    expect(beats.map((b) => b.scene)).not.toContain('FINAL_BLOW');
    expect(beats[0]!.hit?.event).toEqual(hit);
    expect(beats[2]).toMatchObject({ kind: 'quiet', absorbed: true });
  });

  it('o dano devolvido pelo Reflect que mata fica com a cena do Reflect', () => {
    const back: GameEvent = { type: 'ReflectTriggered', owner: 'p2', attacker: 'p1', damage: 136 };
    expect(buildTimeline([back, over('p2')], LIVE).map((b) => b.scene)).toEqual(['REFLECT_TRIGGERED', null]);
  });

  it('sem o fim pela vida, ou com o golpe de quem perdeu, nada vira golpe final', () => {
    const scenes = (events: GameEvent[]) => buildTimeline(events, LIVE).map((b) => b.scene);
    expect(scenes([mine])).toEqual([null]);
    expect(scenes([mine, over('p1', 'EXODIA')])).not.toContain('FINAL_BLOW');
    expect(scenes([mine, over('p1', 'FORFEIT')])).not.toContain('FINAL_BLOW');
    expect(scenes([mine, over('p2')])).not.toContain('FINAL_BLOW');
    expect(scenes([mine, { type: 'TurnStarted', player: 'p2' }, over('p1')])).not.toContain('FINAL_BLOW');
  });

  it('na reconexão (catchUp) não há cena: o golpe e a faixa em velocidade dobrada', () => {
    const beats = buildTimeline([mine, over('p1')], { ...LIVE, mode: 'catchUp' });
    expect(beats.map((b) => [b.kind, b.scene, b.hit])).toEqual([
      ['damage', null, null],
      ['banner', null, null],
    ]);
  });

  it('com decisão pendente a cena não encolhe; com movimento reduzido tem a mesma duração e nenhuma inversão', () => {
    const [pending] = buildTimeline([mine, over('p1')], { ...LIVE, decisionPending: true });
    expect(pending!.durationMs).toBe(FINAL_BLOW_MS);
    const reduced = buildTimeline([mine, over('p1')], { ...LIVE, reducedMotion: true });
    expect(reduced[0]).toMatchObject({ scene: 'FINAL_BLOW', durationMs: FINAL_BLOW_MS, invert: null });
    expectPhotosafe(reduced, true);
  });

  it('nenhuma troca de luz: nem sozinho, nem logo depois de uma cena que inverte', () => {
    expect(luminanceSwitches(buildTimeline([mine, over('p1')], LIVE))).toEqual([]);
    const reflect: GameEvent = { type: 'ReflectTriggered', owner: 'p1', attacker: 'p2', damage: 0 };
    const beats = buildTimeline([reflect, mine, over('p1')], LIVE);
    expect(luminanceSwitches(beats)).toHaveLength(2);
    expect(beats[1]).toMatchObject({ scene: 'FINAL_BLOW', invert: null });
  });

  it('a batida que conta os totais é a do golpe final (o ataque que mata não mexe nas fileiras)', () => {
    expect(damageBeatIndex(buildTimeline([closed, mine, over('p1')], LIVE))).toBe(1);
  });
});

describe('buildTimeline', () => {
  it('sem eventos: linha do tempo vazia, 0 ms', () => {
    expect(buildTimeline([], LIVE)).toEqual([]);
    expect(timelineMs([])).toBe(0);
    expect(luminanceSwitches([])).toEqual([]);
  });

  it('as batidas são contíguas: início da seguinte = início + duração da anterior', () => {
    const beats = buildTimeline(SAMPLES.map((s) => s.event), LIVE);
    expect(beats[0]!.startMs).toBe(0);
    for (let i = 1; i < beats.length; i++) {
      expect(beats[i]!.startMs).toBe(beats[i - 1]!.startMs + beats[i - 1]!.durationMs);
    }
    const last = beats.at(-1)!;
    expect(timelineMs(beats)).toBe(last.startMs + last.durationMs);
  });

  // Era ~2 s (spec da web §1, item 7); a saída das cartas gastas ao cemitério, à vista (pedido do autor, 2026-12-11, 1,33 s aprovados no
  // quadro), leva o ataque comum a ~2,6 s. Segue pulável com um toque.
  it('um ataque comum fica em até 2700 ms', () => {
    const beats = buildTimeline(ATTACK, LIVE);
    expect(beats).toHaveLength(ATTACK.length);
    expect(timelineMs(beats)).toBeLessThanOrEqual(2_700);
    expect(luminanceSwitches(beats)).toEqual([]);
  });

  it('Exodia gera uma cena longa (a rara, U3) com uma inversão de pelo menos 300 ms, quando a chama chega à câmera (Juízo Final)', () => {
    const beats = buildTimeline([EXODIA], LIVE);
    expect(beats).toHaveLength(1);
    const [beat] = beats;
    expect(beat!.kind).toBe('scene');
    expect(beat!.scene).toBe('EXODIA');
    expect(beat!.durationMs).toBe(RARE_SCENE_MS.EXODIA);
    expect(beat!.invert!.atMs).toBe(SCENE_MOMENTS.EXODIA.hitAt);
    expect(beat!.invert!.holdMs).toBeGreaterThanOrEqual(INVERT_MIN_HOLD_MS);
    expect(luminanceSwitches(beats)).toEqual([beat!.invert!.atMs, beat!.invert!.atMs + beat!.invert!.holdMs]);
  });

  it('catchUp: 60 eventos cabem em 3000 ms, sem cena e sem inversão', () => {
    const events = Array.from({ length: 60 }, (_, i) => SAMPLES[i % SAMPLES.length]!.event);
    expect(events.some((e) => e.type === 'Exodia')).toBe(true);
    const beats = buildTimeline(events, { ...LIVE, mode: 'catchUp' });
    expect(beats).toHaveLength(60);
    expect(timelineMs(beats)).toBeLessThanOrEqual(CATCH_UP_CAP_MS);
    expect(beats.every((b) => b.kind !== 'scene' && b.scene === null && b.invert === null)).toBe(true);
    expect(luminanceSwitches(beats)).toEqual([]);
  });

  it('catchUp: velocidade dobrada quando cabe no teto; cenas viram faixa', () => {
    const beats = buildTimeline([{ type: 'TurnStarted', player: 'p1' }, EXODIA], { ...LIVE, mode: 'catchUp' });
    expect(beats.map((b) => [b.kind, b.durationMs])).toEqual([
      ['banner', BEAT_MS.banner / 2],
      ['banner', BEAT_MS.banner / 2],
    ]);
  });

  it('a faixa da iniciativa segura 1,2 s fora do teto de decisão (o Equipar que vem logo depois a espremia); no catchUp, anda como as outras', () => {
    const decided: GameEvent = { type: 'InitiativeDecided', player: 'p2', changed: true, damage: { p1: 3, p2: 9 }, streak: 1 };
    const events: GameEvent[] = [...ATTACK, DAMAGE, decided, { type: 'RoundStarted', round: 4, kind: 'EQUIP' }];
    const beats = buildTimeline(events, { ...LIVE, decisionPending: true });
    const banner = beats.find((b) => b.event.type === 'InitiativeDecided')!;
    expect(banner.kind).toBe('banner');
    expect(banner.durationMs).toBe(INITIATIVE_BANNER_MS);
    expect(INITIATIVE_BANNER_MS).toBe(1_200);
    expect(timelineMs(beats) - rareMs(beats)).toBeLessThanOrEqual(DECISION_CAP_MS);
    const caught = buildTimeline(events, { ...LIVE, mode: 'catchUp' }).find((b) => b.event.type === 'InitiativeDecided')!;
    expect(caught.durationMs).toBeLessThan(INITIATIVE_BANNER_MS);
  });

  it('resync: nenhuma batida', () => {
    expect(buildTimeline(SAMPLES.map((s) => s.event), { ...LIVE, mode: 'resync' })).toEqual([]);
  });

  it('decisionPending: as cenas do Reflect não encolhem, porque o servidor dá a folga delas', () => {
    for (const [event, ms] of [
      [REFLECT_PLAYED, 1_500],
      [REFLECT_TRIGGERED, 3_800],
      [REFLECT_CANCELED, 1_400],
    ] as const) {
      const beats = buildTimeline([event], { ...LIVE, decisionPending: true });
      expect(beats[0]!.durationMs).toBe(ms);
      expectPhotosafe(beats, false);
    }
  });

  it('decisionPending, o Reflect e a janela de reação que ele abre: só a faixa conta no teto', () => {
    const beats = buildTimeline(
      [REFLECT_PLAYED, { type: 'ReactionWindowOpened', responder: 'p2', trigger: 'REFLECT_PLAYED' }],
      { ...LIVE, decisionPending: true },
    );
    expect(timelineMs(beats)).toBe(1_500 + BEAT_MS.banner);
    expect(beats[0]!.invert).toBeNull();
  });

  it('decisionPending: entre duas cenas, só o dano encolhe, e a inversão do gatilho fica inteira', () => {
    const beats = buildTimeline([REFLECT_PLAYED, DAMAGE, REFLECT_TRIGGERED], { ...LIVE, decisionPending: true });
    expect(beats.filter((b) => b.kind === 'scene').map((b) => b.durationMs)).toEqual([1_500, 3_800]);
    expect(beats[2]!.invert!.holdMs).toBeGreaterThanOrEqual(INVERT_MIN_HOLD_MS);
    expectPhotosafe(beats, false);
  });

  it('decisionPending: as cenas raras não encolhem nem contam no teto; o resto encolhe para caber nele', () => {
    const events: GameEvent[] = [...ATTACK, ABS_ATTACK, DAMAGE, { type: 'TurnStarted', player: 'p2' }];
    const beats = buildTimeline(events, { ...LIVE, decisionPending: true });
    const rare = beats.find((b) => b.scene === 'ABSOLUTE_ATTACK')!;
    expect(rare.durationMs).toBe(RARE_SCENE_MS.ABSOLUTE_ATTACK);
    expect(rare.invert).toEqual({ atMs: rare.startMs + SCENE_INVERT_LEAD_MS.ABSOLUTE_ATTACK, holdMs: 600 });
    // A saída de fileira também fica fora do teto (2026-12-11): ela não encolhe.
    const exits = beats.filter((b) => b.event.type === 'CardsRemovedFromRow');
    expect(timelineMs(beats) - rare.durationMs - exits.reduce((sum, b) => sum + b.durationMs, 0)).toBeLessThanOrEqual(DECISION_CAP_MS);
    expect(beats.filter((b) => b !== rare && !exits.includes(b) && b.durationMs > 0).every((b) => b.durationMs < BEAT_MS[b.kind as 'move'])).toBe(true);
    expectPhotosafe(beats, false);
  });

  it('decisionPending sem nada a comprimir não mexe nos tempos', () => {
    const events: GameEvent[] = [
      { type: 'EquipSubmitted', player: 'p2' },
      { type: 'TurnStarted', player: 'p1' },
    ];
    const beats = buildTimeline(events, { ...LIVE, decisionPending: true });
    expect(beats.map((b) => b.durationMs)).toEqual([0, BEAT_MS.banner]);
  });

  it('decisionPending com só batidas quietas: 0 ms', () => {
    const beats = buildTimeline([{ type: 'EquipSubmitted', player: 'p2' }], { ...LIVE, decisionPending: true });
    expect(timelineMs(beats)).toBe(0);
  });

  it('movimento reduzido: as cenas continuam, sem nenhuma inversão', () => {
    const beats = buildTimeline([ABS_ATTACK, EXODIA], { ...LIVE, reducedMotion: true });
    expect(beats.map((b) => b.scene)).toEqual(['ABSOLUTE_ATTACK', 'EXODIA']);
    expect(beats.every((b) => b.invert === null)).toBe(true);
    expect(luminanceSwitches(beats)).toEqual([]);
  });
});

describe('as cenas do Reflect (sub-projeto 6 §7.5)', () => {
  it('o lançamento e a anulação não invertem; a inversão é a do gatilho, na batida do cometa no espelho', () => {
    expect(buildTimeline([REFLECT_PLAYED], LIVE)[0]!.invert).toBeNull();
    expect(buildTimeline([REFLECT_CANCELED], LIVE)[0]!.invert).toBeNull();
    const beats = buildTimeline([DAMAGE, REFLECT_TRIGGERED], LIVE);
    expect(beats[1]!.invert!.atMs).toBe(beats[1]!.startMs + SCENE_MOMENTS.REFLECT_TRIGGERED.mirrorHitAt);
  });

  it('o gatilho com dano acende o golpe na volta dourada, na própria batida; sem dano, não há golpe', () => {
    const beats = buildTimeline([DAMAGE, REFLECT_TRIGGERED], LIVE);
    expect(beats[1]!.hit).toEqual({ event: REFLECT_TRIGGERED, atMs: beats[1]!.startMs + SCENE_MOMENTS.REFLECT_TRIGGERED.returnHitAt });
    expect(beats[1]!.absorbed).toBe(false);
    const held: GameEvent = { type: 'ReflectTriggered', owner: 'p1', attacker: 'p2', damage: 0 };
    expect(buildTimeline([held], LIVE)[0]!.hit).toBeNull();
  });

  it('a anulação é cena de campo, sem cortina', () => {
    expect(FIELD_SCENES.has('REFLECT_CANCELED')).toBe(true);
    expect(NO_INVERT.has('REFLECT_CANCELED')).toBe(true);
    expect(NO_INVERT.has('REFLECT_PLAYED')).toBe(true);
    expect(NO_INVERT.has('REFLECT_TRIGGERED')).toBe(false);
  });

  it('o Ataque Absoluto que bate num Reflect é interceptado (o feixe não dispara); o comum, não', () => {
    const beats = buildTimeline([ABS_ATTACK, { type: 'GuardBroken', player: 'p2', cards: [] }, REFLECT_TRIGGERED], LIVE);
    expect(beats.map((b) => b.intercepted)).toEqual([true, false, false]);
    expect(buildTimeline([ABS_ATTACK, DAMAGE], LIVE)[0]!.intercepted).toBe(false);
  });

  it('no catchUp as três viram faixa, sem golpe nem interceptação', () => {
    const beats = buildTimeline([ABS_ATTACK, REFLECT_PLAYED, REFLECT_TRIGGERED, REFLECT_CANCELED], { ...LIVE, mode: 'catchUp' });
    expect(beats.every((b) => b.kind === 'banner' && b.scene === null && b.hit === null && !b.intercepted)).toBe(true);
  });

  it('muitos gatilhos seguidos ficam dentro dos limites de fotossensibilidade', () => {
    expectPhotosafe(buildTimeline(Array.from({ length: 12 }, () => REFLECT_TRIGGERED), LIVE), false);
  });
});

describe('a Ressurreição (sub-projeto 6 §7.6)', () => {
  const REVIVED: GameEvent = { type: 'Resurrected', player: 'p1', card: num('n4'), row: 'ATK' };

  it('é uma cena de 4,6 s, com a carta que volta, sem inversão nem cortina negada pelo teto', () => {
    const [beat] = buildTimeline([REVIVED], LIVE);
    expect(beat).toMatchObject({ kind: 'scene', scene: 'RESURRECTED', durationMs: 4_600, cards: ['n4'], invert: null, hit: null });
    expect(NO_INVERT.has('RESURRECTED')).toBe(true);
    expect(FIELD_SCENES.has('RESURRECTED')).toBe(false);
  });

  it('com uma decisão esperando, ela não encolhe', () => {
    expect(buildTimeline([REVIVED], { ...LIVE, decisionPending: true })[0]!.durationMs).toBe(4_600);
  });

  it('no catchUp vira faixa', () => {
    expect(buildTimeline([REVIVED], { ...LIVE, mode: 'catchUp' })[0]).toMatchObject({ kind: 'banner', scene: null });
  });

  it('muitas seguidas não trocam claro e escuro, com ou sem movimento reduzido', () => {
    for (const reducedMotion of [false, true]) {
      const beats = buildTimeline(Array.from({ length: 12 }, () => REVIVED), { ...LIVE, reducedMotion });
      expect(luminanceSwitches(beats)).toEqual([]);
      expectPhotosafe(beats, reducedMotion);
    }
  });
});

describe('fotossensibilidade (spec §10.4)', () => {
  it('sintético: [AbsoluteAttack, RowDevastated] — as inversões ficariam a menos de 2 s, e a segunda cena perde a dela', () => {
    const beats = buildTimeline([ABS_ATTACK, ROW_DEVASTATED], LIVE);
    const scenes = beats.filter((b) => b.kind === 'scene');
    expect(scenes).toHaveLength(2);
    expect(scenes[0]!.invert).not.toBeNull();
    expect(scenes[1]!.invert).toBeNull();
    expect(scenes[1]!.scene).toBe('DEVASTATION');
    expect(luminanceSwitches(beats)).toHaveLength(2);
    expectPhotosafe(beats, false);
  });

  it('sintético: [AbsoluteAttack, DamageDealt, Exodia] — as cenas raras, longas, ficam a mais de 2 s e invertem as duas', () => {
    const beats = buildTimeline([ABS_ATTACK, DAMAGE, EXODIA], LIVE);
    const [first, second] = beats.filter((b) => b.kind === 'scene').map((b) => b.invert!);
    expect(second!.atMs - (first!.atMs + first!.holdMs)).toBeGreaterThanOrEqual(INVERT_COOLDOWN_MS);
    expect(luminanceSwitches(beats)).toHaveLength(4);
    expectPhotosafe(beats, false);
  });

  it('Ataque Absoluto contra um Reflect: a inversão fica com o Reflect que devolve o golpe (o desfecho), e não com o anúncio', () => {
    const triggered: GameEvent = { type: 'ReflectTriggered', owner: 'p1', attacker: 'p2', damage: 90 };
    const beats = buildTimeline([ABS_ATTACK, { type: 'GuardBroken', player: 'p2', cards: [] }, triggered], LIVE);
    const scenes = beats.filter((b) => b.kind === 'scene');
    expect(scenes.map((b) => b.scene)).toEqual(['ABSOLUTE_ATTACK', 'REFLECT_TRIGGERED']);
    expect(scenes[0]!.invert).toBeNull();
    expect(scenes[1]!.invert).not.toBeNull();
    expect(luminanceSwitches(beats)).toHaveLength(2);
    expectPhotosafe(beats, false);
    // Sem Reflect depois, o Ataque Absoluto segue invertendo.
    expect(buildTimeline([ABS_ATTACK, DAMAGE], LIVE).find((b) => b.kind === 'scene')!.invert).not.toBeNull();
  });

  it('cenas coladas: a segunda perde, a terceira volta a inverter depois do intervalo', () => {
    const beats = buildTimeline([ABS_ATTACK, ROW_DEVASTATED, ROW_DEVASTATED], LIVE);
    expect(beats.map((b) => b.invert !== null)).toEqual([true, false, true]);
    const [first, , third] = beats.map((b) => b.invert!);
    expect(third!.atMs - (first!.atMs + first!.holdMs)).toBeGreaterThanOrEqual(INVERT_COOLDOWN_MS);
    expectPhotosafe(beats, false);
  });

  it('cenas coladas em sequência longa: nunca duas inversões a menos de 2 s uma da outra', () => {
    const beats = buildTimeline(Array.from({ length: 12 }, (_, i) => (i % 2 ? ROW_DEVASTATED : ABS_ATTACK)), LIVE);
    const inverted = beats.filter((b) => b.invert).map((b) => b.invert!);
    expect(inverted.length).toBeGreaterThan(1);
    expect(inverted.length).toBeLessThan(12);
    for (let i = 1; i < inverted.length; i++) {
      expect(inverted[i]!.atMs - (inverted[i - 1]!.atMs + inverted[i - 1]!.holdMs)).toBeGreaterThanOrEqual(
        INVERT_COOLDOWN_MS,
      );
    }
    expectPhotosafe(beats, false);
  });

  it('cenas bem separadas invertem as duas, uma de cada vez', () => {
    const gap: GameEvent[] = Array.from({ length: 8 }, () => ({ type: 'TurnStarted', player: 'p1' }));
    const beats = buildTimeline([ABS_ATTACK, ...gap, EXODIA], LIVE);
    const scenes = beats.filter((b) => b.kind === 'scene');
    expect(scenes.every((b) => b.invert !== null)).toBe(true);
    expect(luminanceSwitches(beats)).toHaveLength(4);
    expectPhotosafe(beats, false);
  });

  it('uma inversão por cena: a lista de trocas tem no máximo 2 instantes por cena', () => {
    const beats = buildTimeline(SAMPLES.map((s) => s.event), LIVE);
    const scenes = beats.filter((b) => b.kind === 'scene').length;
    expect(luminanceSwitches(beats).length).toBeLessThanOrEqual(2 * scenes);
    expectPhotosafe(beats, false);
  });

  /** Aplica a propriedade a uma sequência de eventos, em todo modo e soma no placar. */
  function checkAllModes(events: GameEvent[], tally: { sequences: number; withScene: number; inversions: number }): void {
    for (const mode of MODES) {
      for (const reducedMotion of [false, true]) {
        for (const decisionPending of [false, true]) {
          const beats = buildTimeline(events, { mode, reducedMotion, decisionPending });
          tally.sequences++;
          expectPhotosafe(beats, reducedMotion);
          if (mode === 'resync') expect(beats).toEqual([]);
          else expect(beats).toHaveLength(events.length);
          // As cenas raras ficam fora do teto (U3): o resto cabe nele.
          if (decisionPending) expect(timelineMs(beats) - rareMs(beats)).toBeLessThanOrEqual(DECISION_CAP_MS);
          if (mode === 'catchUp') expect(timelineMs(beats)).toBeLessThanOrEqual(CATCH_UP_CAP_MS);
          if (mode === 'live' && !reducedMotion && !decisionPending) {
            if (beats.some((b) => b.kind === 'scene')) tally.withScene++;
            tally.inversions += luminanceSwitches(beats).length / 2;
          }
        }
      }
    }
  }

  it('propriedade: partidas com semente, em todo modo, nunca passam de 3 trocas por segundo', () => {
    const tally = { sequences: 0, withScene: 0, inversions: 0 };
    const names = Object.keys(BOTS) as BotName[];
    for (const seed of ['luz-0', 'luz-1', 'luz-2', 'luz-3', 'luz-4']) {
      // greedy × greedy é o caso da spec; as outras duplas existem porque os bots gananciosos quase
      // nunca chegam a cenas (Exodia, Ataque Absoluto, Reflect).
      for (const a of names) {
        for (const b of names) {
          const steps = seededSteps(seed, 400, [a, b]);
          expect(steps.length).toBeGreaterThan(20);
          // Cada jogada sozinha e a partida inteira numa sequência só (o pior caso: cenas coladas).
          for (const events of [...steps.map((s) => s.events), steps.flatMap((s) => s.events)]) {
            checkAllModes(events, tally);
          }
        }
      }
    }
    // Garante que a propriedade exerceu cenas e inversões de verdade.
    expect(tally.sequences).toBeGreaterThan(10_000);
    expect(tally.withScene).toBeGreaterThan(0);
    expect(tally.inversions).toBeGreaterThan(0);
  });

  it('propriedade: sequências sintéticas cheias de cenas, com semente', () => {
    const tally = { sequences: 0, withScene: 0, inversions: 0 };
    const rng = createRng('luz-cenas');
    const scenes = SAMPLES.filter((s) => s.kind === 'scene').map((s) => s.event);
    const others = SAMPLES.filter((s) => s.kind !== 'scene').map((s) => s.event);
    for (let n = 0; n < 200; n++) {
      const length = 1 + rng.int(40);
      const sceneRatio = rng.next();
      const events = Array.from({ length }, () => rng.pick(rng.next() < sceneRatio ? scenes : others));
      checkAllModes(events, tally);
    }
    expect(tally.sequences).toBe(200 * 12);
    expect(tally.inversions).toBeGreaterThan(100);
  });
});

describe('o momento da especial do oponente (bloco A do playtest, ponto 1)', () => {
  const SEEN: TimelineOptions = { ...LIVE, viewer: 'p1' };
  const buffOf = (player: 'p1' | 'p2', id = 'j1'): GameEvent => ({ type: 'BuffPlayed', player, card: face(id, 'J'), as: 'J' });
  const GUARD_P2: GameEvent = { type: 'GuardPlayed', player: 'p2', cards: [face('k1'), face('k2')] };

  it('os tempos de dentro somam os do protocolo', () => {
    for (const key of ['first', 'next'] as const) {
      const { flipMs, plateMs, flyMs } = MOMENT_MS[key];
      expect(flipMs + plateMs + flyMs).toBe(SPECIAL_MOMENT_MS[key]);
    }
  });

  it('a Guarda que o oponente joga vira o momento, com o voo e o impacto dentro dele', () => {
    const [beat] = buildTimeline([GUARD_P2], SEEN);
    expect(beat).toMatchObject({ kind: 'moment', startMs: 0, durationMs: 1_600, cards: ['k1', 'k2'], scene: null, invert: null });
    expect(beat!.moment).toEqual({ flyAtMs: 1_300, impactAtMs: 1_600 });
  });

  it('a segunda do mesmo turno encolhe; a conta vem do state anterior; o TurnStarted zera', () => {
    expect(buildTimeline([buffOf('p2'), buffOf('p2', 'j2')], SEEN).map((b) => b.durationMs)).toEqual([1_600, 1_100]);
    const second = buildTimeline([buffOf('p2')], { ...SEEN, momentsBefore: 1 });
    expect(second[0]!.durationMs).toBe(1_100);
    expect(second[0]!.moment).toEqual({ flyAtMs: 850, impactAtMs: 1_100 });
    const turned = buildTimeline([buffOf('p2'), { type: 'TurnStarted', player: 'p2' }, buffOf('p2', 'j2')], SEEN);
    expect(turned.map((b) => [b.kind, b.durationMs])).toEqual([
      ['moment', 1_600],
      ['banner', PACE_MS.TurnStarted],
      ['moment', 1_600],
    ]);
  });

  it('a sua especial segue movimento; sem lado ou no catchUp, nada vira momento', () => {
    const [mine] = buildTimeline([buffOf('p1')], SEEN);
    // Desde 2026-12-12 ela voa em curva até a vaga: a batida dura o voo (`SPECIAL_EQUIP_MS`).
    expect(mine).toMatchObject({ kind: 'move', durationMs: SPECIAL_EQUIP_MS, moment: null });
    expect(buildTimeline([GUARD_P2], LIVE)[0]).toMatchObject({ kind: 'move', moment: null });
    expect(buildTimeline([GUARD_P2], { ...SEEN, mode: 'catchUp' })[0]).toMatchObject({ kind: 'move', moment: null });
  });

  it('o momento fica fora do teto de decisão; o que não é ritmo encolhe sozinho', () => {
    const beats = buildTimeline([GUARD_P2, ...ATTACK], { ...SEEN, decisionPending: true });
    expect(beats[0]).toMatchObject({ kind: 'moment', durationMs: 1_600, held: true });
    // Desde 2026-12-14 o golpe e as faixas tocam no ritmo de leitura, fora do teto (`held`); o resto cabe nele.
    const capped = beats.filter((b) => !b.held).reduce((sum, b) => sum + b.durationMs, 0);
    expect(capped).toBeLessThanOrEqual(DECISION_CAP_MS);
  });

  it('com movimento reduzido o momento dura o mesmo: é informação', () => {
    expect(buildTimeline([GUARD_P2], { ...SEEN, reducedMotion: true })[0]).toMatchObject({ kind: 'moment', durationMs: 1_600 });
  });

  it('a Armadilha dele no seu J antes do golpe: o momento, e o golpe começa no impacto', () => {
    const trap: GameEvent = { type: 'TrapUsed', player: 'p2', card: face('a1', 'A'), target: face('j9', 'J'), targetOwner: 'p1' };
    const beats = buildTimeline([trap, DAMAGE], SEEN);
    expect(beats.map((b) => b.kind)).toEqual(['moment', 'damage']);
    expect(beats[1]!.startMs).toBe(beats[0]!.moment!.impactAtMs);
  });

  it('fora do momento, `moment` é nulo', () => {
    for (const beat of buildTimeline(ATTACK, SEEN)) expect(beat.moment).toBeNull();
  });

  it('online (A9a): a sua especial segura o tempo do momento que o oponente vê, sem a carta grande e fora do teto', () => {
    const held = { ...SEEN, holdOwnMoments: true };
    expect(buildTimeline([buffOf('p1'), buffOf('p1', 'j2')], held).map((b) => [b.kind, b.durationMs, b.moment])).toEqual([
      ['move', 1_600, null],
      ['move', 1_100, null],
    ]);
    expect(buildTimeline([buffOf('p1')], { ...held, ownMomentsBefore: 1 })[0]!.durationMs).toBe(1_100);
    const capped = buildTimeline([buffOf('p1'), ...ATTACK], { ...held, decisionPending: true });
    expect(capped[0]!.durationMs).toBe(1_600);
    // No treino (sem segurar), a batida dura o voo em curva (2026-12-12).
    expect(buildTimeline([buffOf('p1')], SEEN)[0]!.durationMs).toBe(SPECIAL_EQUIP_MS);
  });
});

describe('a cura passiva que ensina (bloco A do playtest, ponto 9)', () => {
  const six: NumCard = { id: 'n6', kind: 'NUM', value: 6, suit: 'copas' };
  const healed = (amount: number, source: 'DEFENSE' | 'STEAL' = 'DEFENSE'): GameEvent => ({ type: 'Healed', player: 'p1', amount, source, card: six });

  it('com teachHeal, só a primeira cura passiva que curou algo ensina', () => {
    const beats = buildTimeline([healed(0), healed(5, 'STEAL'), healed(18), healed(6)], { ...LIVE, teachHeal: true });
    expect(beats.map((beat) => beat.teach)).toEqual([false, false, true, false]);
  });

  it('sem teachHeal, ou no catchUp, nenhuma', () => {
    expect(buildTimeline([healed(18)], LIVE)[0]!.teach).toBe(false);
    expect(buildTimeline([healed(18)], { ...LIVE, mode: 'catchUp', teachHeal: true })[0]!.teach).toBe(false);
  });
});

describe('a batida da cura (spec 2026-11-23-cura-placas-historico-design.md §4)', () => {
  const seven: NumCard = { id: 'n7', kind: 'NUM', value: 7, suit: 'copas' };
  const healed = (amount: number, source: 'DEFENSE' | 'STEAL' = 'DEFENSE'): GameEvent => ({ type: 'Healed', player: 'p1', amount, source, card: seven });
  const removed: GameEvent = { type: 'CardsRemovedFromRow', player: 'p1', row: 'DEF', cards: [seven] };
  const turn: GameEvent = { type: 'TurnStarted', player: 'p1' };

  it('ao vivo, sem teto: com uma decisão esperando, a cura não encolhe, e marca a chegada da gota', () => {
    const beats = buildTimeline([removed, healed(28), turn], { ...LIVE, decisionPending: true });
    const heal = beats.find((beat) => beat.event.type === 'Healed')!;
    expect(heal.kind).toBe('heal');
    expect(heal.durationMs).toBe(HEAL_MS);
    expect(heal.heal).toEqual({ arriveAtMs: heal.startMs + HEAL_MOTION.arriveAt, stealValue: null });
  });

  it('no Roubo, a batida guarda o value do StealDamage do passo (o bruto, com o bônus do oponente)', () => {
    const steal: GameEvent = { type: 'StealDamage', player: 'p1', victim: 'p2', value: 14, damage: 14, blocked: false };
    const heal = buildTimeline([steal, healed(10, 'STEAL')], LIVE).find((beat) => beat.event.type === 'Healed')!;
    expect(heal.heal).toEqual({ arriveAtMs: heal.startMs + HEAL_MOTION.arriveAt, stealValue: 14 });
  });

  it('na reconexão a cura fica como antes: batida de dano, com teto e sem a marca da chegada', () => {
    const [beat] = buildTimeline([healed(28)], { ...LIVE, mode: 'catchUp' });
    expect(beat!.kind).toBe('damage');
    expect(beat!.heal).toBeNull();
  });

  it('as outras batidas não têm cura', () => {
    expect(buildTimeline([removed, turn], LIVE).every((beat) => beat.heal === null)).toBe(true);
  });

  it('duas curas no mesmo passo: duas batidas seguidas, a segunda começa no fim da primeira', () => {
    const beats = buildTimeline([healed(14), healed(6)], LIVE);
    expect(beats.map((beat) => beat.kind)).toEqual(['heal', 'heal']);
    expect(beats[1]!.startMs).toBe(beats[0]!.startMs + HEAL_MS);
  });

  it('a cura com a vida cheia não é a batida que conta os totais', () => {
    expect(damageBeatIndex(buildTimeline([healed(0), healed(6)], LIVE))).toBe(1);
  });

  it('a faixa da primeira cura segue na batida de cura ao vivo', () => {
    const [beat] = buildTimeline([healed(18)], { ...LIVE, teachHeal: true });
    expect(beat!.kind).toBe('heal');
    expect(beat!.teach).toBe(true);
  });
});

describe('a saída de fileira ganha batida própria (2026-12-11, saída ao cemitério)', () => {
  const front = (player: 'p1' | 'p2', row: 'ATK' | 'DEF', id: string): GameEvent => ({ type: 'CardsRemovedFromRow', player, row, cards: [num(id)] });
  const TURN: GameEvent = { type: 'TurnStarted', player: 'p2' };

  it('as duas saídas do golpe dividem uma batida de 1330 ms: a 1ª dura 96, a 2ª 1234', () => {
    const beats = buildTimeline([front('p1', 'ATK', 'n1'), front('p2', 'DEF', 'n2'), TURN], LIVE);
    expect(beats.map((beat) => beat.durationMs).slice(0, 2)).toEqual([ROW_EXIT.staggerMs, ROW_EXIT.beatMs - ROW_EXIT.staggerMs]);
    expect(beats[1]!.startMs).toBe(96);
    expect(beats[2]!.startMs).toBe(1_330);
  });

  it('uma saída sozinha dura 1330', () => {
    expect(buildTimeline([front('p1', 'ATK', 'n1')], LIVE)[0]!.durationMs).toBe(ROW_EXIT.beatMs);
  });

  it('com movimento reduzido, a saída de fileira dura o de sempre (300)', () => {
    const beats = buildTimeline([front('p1', 'ATK', 'n1'), front('p2', 'DEF', 'n2')], { ...LIVE, reducedMotion: true });
    expect(beats.map((beat) => beat.durationMs)).toEqual([BEAT_MS.move, BEAT_MS.move]);
  });

  it('na reconexão, a saída de fileira dura o de sempre (a metade de 300)', () => {
    const beats = buildTimeline([front('p1', 'ATK', 'n1')], { ...LIVE, mode: 'catchUp' });
    expect(beats[0]!.durationMs).toBe(BEAT_MS.move / 2);
  });

  it('com decisão pendente, a saída fica fora do teto (como a cura, pedido do autor): dura 1330 inteira, e o resto cabe no teto', () => {
    const beats = buildTimeline([DAMAGE, front('p1', 'ATK', 'n1'), front('p2', 'DEF', 'n2'), TURN], { ...LIVE, decisionPending: true });
    expect(beats.slice(1, 3).map((beat) => beat.durationMs)).toEqual([ROW_EXIT.staggerMs, ROW_EXIT.beatMs - ROW_EXIT.staggerMs]);
    expect(timelineMs(beats) - ROW_EXIT.beatMs).toBeLessThanOrEqual(DECISION_CAP_MS);
  });

  it('a batida da saída é a folga do protocolo (ROW_EXIT_MS): o servidor e o bot do treino esperam o pouso', () => {
    expect(ROW_EXIT.beatMs).toBe(ROW_EXIT_MS);
  });
});

describe('o ritmo de leitura (2026-12-14)', () => {
  const LIVE_P1: TimelineOptions = { mode: 'live', reducedMotion: false, decisionPending: true, viewer: 'p1' };
  const declared: GameEvent = { type: 'AttackDeclared', player: 'p2' };
  const hit: GameEvent = { type: 'DamageDealt', attacker: 'p2', defender: 'p1', attack: 30, defense: 10, damage: 20 };
  const turn: GameEvent = { type: 'TurnStarted', player: 'p1' };

  it('ao vivo, com decisão esperando, o golpe e as faixas tocam o ritmo inteiro, fora do teto', () => {
    const beats = buildTimeline([declared, hit, turn], LIVE_P1);
    expect(beats.map((b) => b.durationMs)).toEqual([PACE_MS.AttackDeclared, PACE_MS.DamageDealt, PACE_MS.TurnStarted]);
    expect(beats.every((b) => b.held)).toBe(true);
  });

  it('o catchUp segue como hoje: metade do tempo base, dentro do teto da volta', () => {
    const beats = buildTimeline([declared, hit, turn], { ...LIVE_P1, mode: 'catchUp' });
    expect(beats.map((b) => b.durationMs)).toEqual([BEAT_MS.move / 2, BEAT_MS.damage / 2, BEAT_MS.banner / 2]);
    expect(beats.some((b) => b.held)).toBe(false);
  });

  it('sem quem vê (o teste antigo e o resumo), nada de ritmo', () => {
    const beats = buildTimeline([declared, hit, turn], { ...LIVE_P1, viewer: undefined });
    expect(timelineMs(beats)).toBeLessThanOrEqual(DECISION_CAP_MS);
  });

  it('o golpe do Ataque Absoluto segue absorvido pela cena', () => {
    const beats = buildTimeline([{ type: 'AbsoluteAttack', player: 'p2' }, hit], LIVE_P1);
    expect(beats[1]).toMatchObject({ kind: 'quiet', durationMs: 0, absorbed: true });
  });

  it('a faixa da iniciativa vem do protocolo', () => {
    const decided: GameEvent = { type: 'InitiativeDecided', player: 'p1', changed: false, damage: { p1: 0, p2: 0 }, streak: 1 };
    expect(buildTimeline([decided], LIVE_P1)[0]!.durationMs).toBe(INITIATIVE_BANNER_MS);
  });

  it('o passe da reação segue quieto e não corta a linha em curso', () => {
    expect(quietOnly([{ type: 'ReactionWindowClosed', responder: 'p2', trigger: 'K_PLAYED' }])).toBe(true);
  });
});
