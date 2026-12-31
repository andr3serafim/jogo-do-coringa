import type { Card, GameEvent, SpecialCard } from '@coringa/engine';
import { applyAction, legalActions, viewFor } from '@coringa/engine';
import { P1, setup } from '@coringa/engine/testing';
import { describe, expect, it } from 'vitest';
import {
  HEAL_MS,
  INITIATIVE_BANNER_MS,
  PACE_CAP_MS,
  PACE_MS,
  RESHUFFLE_MS,
  REVEAL_FLIGHT_MS,
  REVEAL_STAGGER_MS,
  paceBeatsMs,
  paceMs,
  EFFECT_MOMENT_MS,
  ICE_BREAK_MS,
  MOMENT_PLAYS,
  MOMENT_TAIL_PLAYS,
  ROW_EXIT_MS,
  SUPER_STEAL_MS,
  SCENE_ALLOWANCE_CAP_MS,
  SCENE_MS,
  SLOT_BOT_WAIT_MS,
  SLOT_INTRO_MS,
  SLOT_SPECIAL_EXTRA_MS,
  SLOT_SPIN_MS,
  SLOT_WAIT_MS,
  SPECIAL_EQUIP_MS,
  SPECIAL_MOMENT_MS,
  healsMs,
  isMomentFor,
  momentsMs,
  rowExitsMs,
  sceneAllowanceMs,
  slotAllowanceMs,
  slotLeadMs,
  slotRemainingMs,
  slotsMs,
  stepAllowanceMs,
  type SlotWait,
} from '../src/index.ts';

const face = (id: string, kind: 'J' | 'Q' | 'K' = 'J'): SpecialCard => ({ id, kind, suit: 'ouros' });
const buff = (player: 'p1' | 'p2', id = 'j1'): GameEvent => ({ type: 'BuffPlayed', player, card: face(id), as: 'J' });

describe('folga da ativação do Mausoléu', () => {
  it('a fusão e a Q recolhida depois têm folgas próprias, com os eventos reais', () => {
    const state = setup({
      config: { resurrectSameTurn: true },
      p1: { hand: ['A', 'A', 'A'], defenseBuffs: ['Q', 'Q', 'Q'] },
      graveyard: ['Q'],
    });
    const fused = applyAction(state, P1, legalActions(viewFor(state, P1)).find((candidate) => candidate.type === 'FUSE_ACES')!);
    if (!fused.ok) throw new Error(fused.error.message);
    expect([null, 'p2', P1].map((viewer) => stepAllowanceMs(fused.events, viewer))).toEqual([4_060, 4_060, 4_060]);
    const collected = applyAction(fused.state, P1, { type: 'RESURRECT_PLUS', special: { cardId: state.graveyard[0].id } });
    if (!collected.ok) throw new Error(collected.error.message);
    expect(collected.events.map((event) => event.type)).toEqual(['SpecialResurrected', 'BuffPlayed', 'AbsoluteDefenseStarted']);
    expect([null, 'p2', P1].map((viewer) => stepAllowanceMs(collected.events, viewer))).toEqual([6_400, 6_400, 4_800]);
  });
  it('protege a fusão completa e a Defesa Absoluta da quarta Q recolhida', () => {
    const activation = { type: 'MausoleumActivated', source: 'FUSION' } as GameEvent;
    expect(stepAllowanceMs([activation, { type: 'AbsoluteDefenseStarted', player: 'p1' }], null)).toBe(8_860);
  });

  it('a terceira normal usa a revelação curta e conserva o tempo da cura e do escudo', () => {
    const events = [
      { type: 'Resurrected' },
      { type: 'Healed' },
      { type: 'MausoleumActivated', source: 'COLLECTIONS' },
      { type: 'AbsoluteDefenseStarted' },
    ] as GameEvent[];
    expect(stepAllowanceMs(events, null)).toBe(11_560);
  });
});

describe('o momento da especial do oponente (bloco A do playtest, ponto 1)', () => {
  it('as seis jogadas especiais, e os tempos do primeiro e dos seguintes', () => {
    expect([...MOMENT_PLAYS].sort()).toEqual(['BuffPlayed', 'BuffStolen', 'CardStolen', 'EffectCast', 'GuardPlayed', 'Sacrificed', 'TrapUsed']);
    expect(SPECIAL_MOMENT_MS).toEqual({ first: 1_600, next: 1_100 });
  });

  it('o primeiro do turno dura o momento inteiro; o seguinte, no mesmo turno, o curto', () => {
    expect(momentsMs([buff('p2')], 'p1')).toEqual({ ms: 1_600, count: 1 });
    expect(momentsMs([buff('p2')], 'p1', 1)).toEqual({ ms: 1_100, count: 2 });
    expect(momentsMs([buff('p2'), buff('p2', 'j2')], 'p1')).toEqual({ ms: 2_700, count: 2 });
  });

  it('quem jogou não vê o próprio momento', () => {
    expect(momentsMs([buff('p1')], 'p1')).toEqual({ ms: 0, count: 0 });
    expect(isMomentFor(buff('p1'), 'p1')).toBe(false);
    expect(isMomentFor(buff('p2'), 'p1')).toBe(true);
    expect(isMomentFor({ type: 'DamageDealt', attacker: 'p2', defender: 'p1', attack: 9, defense: 4, damage: 5 }, 'p1')).toBe(false);
  });

  it('o TurnStarted zera a conta', () => {
    const events: GameEvent[] = [{ type: 'GuardPlayed', player: 'p2', cards: [face('k1', 'K')] }, { type: 'TurnStarted', player: 'p2' }, buff('p2')];
    expect(momentsMs(events, 'p1')).toEqual({ ms: 3_200, count: 1 });
    expect(momentsMs([{ type: 'TurnStarted', player: 'p1' }], 'p1', 3)).toEqual({ ms: 0, count: 0 });
  });

  it('sem lado (`null`), as especiais dos dois contam', () => {
    expect(momentsMs([buff('p1'), buff('p2', 'j2')], null)).toEqual({ ms: 2_700, count: 2 });
  });

  it('uma Guarda de 3 K jogada de uma vez é um momento só', () => {
    const guard: GameEvent = { type: 'GuardPlayed', player: 'p2', cards: [face('k1', 'K'), face('k2', 'K'), face('k3', 'K')] };
    expect(momentsMs([guard], 'p1')).toEqual({ ms: 1_600, count: 1 });
  });

  it('a folga do passo soma as cenas e os momentos, até o teto', () => {
    const resurrected: GameEvent = { type: 'Resurrected', player: 'p2', card: { id: 'n1', kind: 'NUM', value: 5, suit: 'copas' }, row: 'ATK' };
    expect(stepAllowanceMs([resurrected, buff('p2'), buff('p2', 'j2')], 'p1')).toBe(7_300);
    expect(stepAllowanceMs([buff('p1')], 'p1')).toBe(SPECIAL_EQUIP_MS);
    expect(stepAllowanceMs([{ type: 'Exodia', player: 'p2' }, { type: 'AbsoluteAttack', player: 'p2' }, buff('p2')], 'p1')).toBe(SCENE_ALLOWANCE_CAP_MS);
  });
});

describe('a folga do Slot da Sorte', () => {
  const nine: Card = { id: 'n9', kind: 'NUM', value: 9, suit: 'copas' };
  const ace: SpecialCard = { id: 'a1', kind: 'A', suit: 'ouros' };
  const drawn = (player: 'p1' | 'p2', card: Card): GameEvent => ({ type: 'LuckSlotDrawn', player, row: 'ATK', value: 7, card, pool: [card.id] });
  const resurrected: GameEvent = { type: 'Resurrected', player: 'p1', card: { id: 'n7', kind: 'NUM', value: 7, suit: 'paus' }, row: 'ATK' };
  const round: GameEvent = { type: 'RoundStarted', round: 2, kind: 'ATTACK' };
  const used: GameEvent = { type: 'LuckSpecialUsed', player: 'p2', card: ace, outcome: 'EQUIPPED' };
  const botWait: SlotWait = (player) => (player === 'p2' ? SLOT_BOT_WAIT_MS : SLOT_WAIT_MS);

  it('os tempos do Slot: abertura, espera, giro, o extra da especial e a espera do Bot', () => {
    expect([SLOT_INTRO_MS, SLOT_WAIT_MS, SLOT_SPIN_MS, SLOT_SPECIAL_EXTRA_MS, SLOT_BOT_WAIT_MS]).toEqual([1_600, 5_000, 6_000, 600, 1_000]);
  });

  it('a folga do Slot é abertura + espera + giro, e a especial soma 600 ms', () => {
    expect(slotAllowanceMs({ type: 'LuckSlotDrawn', card: { kind: 'NUM' } })).toBe(12_600);
    expect(slotAllowanceMs({ type: 'LuckSlotDrawn', card: { kind: 'A' } })).toBe(13_200);
    expect(slotAllowanceMs({ type: 'LuckSlotDrawn', card: { kind: 'NUM' } }, SLOT_BOT_WAIT_MS)).toBe(8_600);
  });

  it('o sorteio não é cena; o vazio e o uso da especial não dão folga de Slot', () => {
    expect(sceneAllowanceMs([{ type: 'LuckSlotDrawn', card: { kind: 'NUM' } }])).toBe(0);
    expect(sceneAllowanceMs([{ type: 'LuckSlotEmpty' }, { type: 'LuckSpecialUsed' }])).toBe(0);
    expect(slotsMs([{ type: 'LuckSlotEmpty' }, { type: 'LuckSpecialUsed' }])).toBe(0);
  });

  it('o Slot fica fora do teto', () => {
    expect(stepAllowanceMs([resurrected, drawn('p1', nine), round], null)).toBe(4_600 + 12_600 + 900);
    // Com uma Exódia junto, o teto (8 000) só corta as cenas: a folga do Slot e o ritmo seguem inteiros.
    const exodia: GameEvent = { type: 'Exodia', player: 'p2' };
    expect(stepAllowanceMs([exodia, resurrected, drawn('p1', nine), round], null)).toBe(SCENE_ALLOWANCE_CAP_MS + 12_600 + 900);
  });

  it('o Slot do Bot conta a espera de 1 s', () => {
    expect(stepAllowanceMs([resurrected, drawn('p2', nine), round], null, 0, botWait)).toBe(4_600 + 8_600 + 900);
    expect(slotsMs([drawn('p1', nine), drawn('p2', nine)], botWait)).toBe(12_600 + 8_600);
  });

  it('o lead e o resto de cada Slot', () => {
    const events = [resurrected, drawn('p1', nine), drawn('p2', ace), used, round];
    expect(slotLeadMs(events, 0)).toBe(4_600);
    expect(slotLeadMs(events, 1)).toBe(0);
    expect(slotRemainingMs(events, 0)).toBe(6_000 + 13_200 + 900);
    expect(slotRemainingMs(events, 1)).toBe(6_600 + 900);
    expect(slotRemainingMs(events, 0, botWait)).toBe(6_000 + 9_200 + 900);
  });

  it('o passo com a especial do Slot usa o teto largo da especial recolhida: as cenas do passo cabem juntas', () => {
    const events = [{ type: 'Resurrected' }, { type: 'LuckSlotDrawn' }, { type: 'LuckSpecialUsed' }, { type: 'AbsoluteDefenseStarted' }];
    expect(sceneAllowanceMs(events)).toBe(4_600 + 4_800);
    expect(sceneAllowanceMs([...events, { type: 'Exodia' }])).toBe(4_600 + 4_800 + 5_800);
    expect(sceneAllowanceMs([...events.filter((e) => e.type !== 'LuckSpecialUsed'), { type: 'Exodia' }])).toBe(SCENE_ALLOWANCE_CAP_MS);
  });
});

describe('folga de cena (sub-projeto 6 §9)', () => {
  it('a cena rara rende a sua duração; evento sem cena não rende nada', () => {
    expect(sceneAllowanceMs([{ type: 'AbsoluteAttack' }])).toBe(4_500);
    expect(sceneAllowanceMs([{ type: 'AbsoluteDefenseStarted' }])).toBe(4_800);
    expect(sceneAllowanceMs([{ type: 'DamageDealt' }])).toBe(0);
    expect(sceneAllowanceMs([])).toBe(0);
  });

  it('a Devastação rende quando a fileira cai, ou a cena curta da cancelada; o lançamento não rende (fatia 3)', () => {
    expect(sceneAllowanceMs([{ type: 'RowDevastated' }])).toBe(3_100);
    expect(sceneAllowanceMs([{ type: 'DevastationCanceled' }])).toBe(1_400);
    expect(sceneAllowanceMs([{ type: 'Exodia' }])).toBe(5_800);
    expect(sceneAllowanceMs([{ type: 'DevastationCast' }])).toBe(0);
  });

  it('duas cenas no mesmo passo somam', () => {
    expect(sceneAllowanceMs([{ type: 'ReflectCanceled' }, { type: 'DamageDealt' }, { type: 'DevastationCanceled' }])).toBe(2_800);
  });

  it('a soma para no teto de 8 s', () => {
    expect(SCENE_ALLOWANCE_CAP_MS).toBe(8_000);
    expect(sceneAllowanceMs(Array.from({ length: 6 }, () => ({ type: 'Exodia' })))).toBe(8_000);
    // O Ataque Absoluto que bate num Reflect: 8,3 s de cena, e o relógio volta 0,3 s antes do fim.
    expect(sceneAllowanceMs([{ type: 'AbsoluteAttack' }, { type: 'ReflectTriggered' }])).toBe(8_000);
  });

  it('a tabela tem as cenas com os tempos do protótipo (fatia 2: os Absolutos; fatia 3: a Exódia e a Devastação; fatia 4: o Reflect; fatia 4b: a Ressurreição)', () => {
    expect(SCENE_MS).toEqual({
      Exodia: 5_800,
      AbsoluteAttack: 4_500,
      AbsoluteDefenseStarted: 4_800,
      RowDevastated: 3_100,
      DevastationCanceled: 1_400,
      ReflectPlayed: 1_500,
      ReflectTriggered: 3_800,
      ReflectCanceled: 1_400,
      Resurrected: 4_600,
    });
  });
});

const healed = (amount: number): GameEvent => ({ type: 'Healed', player: 'p1', amount, source: 'DEFENSE', card: { id: 'n7', kind: 'NUM', value: 7, suit: 'copas' } });

describe('a folga da cura (decisoes.md 2026-11-23 (9) e (10))', () => {
  it('a cura dura HEAL_MS', () => {
    expect(HEAL_MS).toBe(1_400);
  });

  it('o Roubo de vida (regras 27) dá a mesma folga da cura, e a faixa que o liga tem ritmo próprio para os dois lados', () => {
    const stolen = { type: 'LifeStolen', player: 'p1', damage: 50, percent: 20, gross: 10, amount: 0 } as GameEvent;
    expect(healsMs([stolen])).toBe(HEAL_MS);
    const ready = [{ type: 'LifeStealReady', player: 'p1' }] as GameEvent[];
    for (const viewer of ['p1', 'p2', null] as const) expect(paceMs(ready, viewer)).toBe(1_600);
  });

  it('cada Healed dá HEAL_MS de folga, também o de vida cheia (a cura toca com o líquido 0)', () => {
    expect(healsMs([healed(28), healed(0)])).toBe(2 * HEAL_MS);
    expect(healsMs([buff('p2')])).toBe(0);
    expect(stepAllowanceMs([healed(10)], null)).toBe(HEAL_MS);
  });

  it('a folga da cura soma às cenas e aos momentos, até o teto', () => {
    expect(stepAllowanceMs([{ type: 'Resurrected' } as GameEvent, healed(5)], null)).toBe(SCENE_MS.Resurrected! + HEAL_MS);
    expect(stepAllowanceMs([buff('p2'), healed(5)], 'p1')).toBe(SPECIAL_MOMENT_MS.first + HEAL_MS);
    expect(stepAllowanceMs([{ type: 'Exodia' } as GameEvent, healed(5), healed(5)], null)).toBe(SCENE_ALLOWANCE_CAP_MS);
  });

  it('o Veneno que age no passo de uma cena cabe inteiro: o teto dele é o maior', () => {
    const poison: GameEvent = { type: 'PoisonTicked', player: 'p1', damage: 50, left: 1 };
    const scene = { type: 'Resurrected' } as GameEvent;
    expect(stepAllowanceMs([healed(5), healed(5), scene, poison], null)).toBe(stepAllowanceMs([healed(5), healed(5), scene], null) + stepAllowanceMs([poison], null));
    expect(stepAllowanceMs([healed(5), healed(5), scene, poison], null)).toBeGreaterThan(SCENE_ALLOWANCE_CAP_MS);
  });
});

const exit = (player: 'p1' | 'p2', row: 'ATK' | 'DEF'): GameEvent => ({
  type: 'CardsRemovedFromRow',
  player,
  row,
  cards: [{ id: `${player}-${row}`, kind: 'NUM', value: 5, suit: 'copas' }],
});

describe('a folga da saída de fileira (2026-12-11, a carta voa ao cemitério)', () => {
  it('a saída dura ROW_EXIT_MS, uma vez por corrida de saídas seguidas', () => {
    expect(ROW_EXIT_MS).toBe(1_330);
    expect(rowExitsMs([exit('p2', 'ATK'), exit('p1', 'DEF')])).toBe(ROW_EXIT_MS);
    expect(rowExitsMs([exit('p2', 'ATK'), healed(5), exit('p1', 'DEF')])).toBe(2 * ROW_EXIT_MS);
    expect(rowExitsMs([buff('p2')])).toBe(0);
  });

  it('a folga da saída soma às curas e às cenas, até o teto', () => {
    expect(stepAllowanceMs([exit('p2', 'ATK'), exit('p1', 'DEF')], null)).toBe(ROW_EXIT_MS);
    expect(stepAllowanceMs([exit('p2', 'ATK'), healed(5)], null)).toBe(ROW_EXIT_MS + HEAL_MS);
    expect(stepAllowanceMs([{ type: 'Exodia' } as GameEvent, exit('p2', 'ATK'), healed(5), healed(5)], null)).toBe(SCENE_ALLOWANCE_CAP_MS);
  });
});

describe('o voo da especial que você equipa (2026-12-12)', () => {
  const guard = (player: 'p1' | 'p2'): GameEvent => ({ type: 'GuardPlayed', player, cards: [face('k1', 'K'), face('k2', 'K')] });

  it('quem jogou ganha SPECIAL_EQUIP_MS por especial; o outro lado fica com o momento', () => {
    expect(SPECIAL_EQUIP_MS).toBe(1_030);
    expect(stepAllowanceMs([buff('p1'), guard('p1')], 'p1')).toBe(2 * SPECIAL_EQUIP_MS);
    expect(stepAllowanceMs([buff('p1')], 'p2')).toBe(SPECIAL_MOMENT_MS.first);
  });

  it('com viewer null (o servidor) nada muda: o momento já cobre o voo', () => {
    expect(stepAllowanceMs([buff('p1')], null)).toBe(SPECIAL_MOMENT_MS.first);
    expect(stepAllowanceMs([guard('p2')], null)).toBe(SPECIAL_MOMENT_MS.first);
    expect(SPECIAL_EQUIP_MS).toBeLessThanOrEqual(SPECIAL_MOMENT_MS.next);
  });

  it('a do Slot da Sorte não sai da mão: sem voo, sem folga; a da Compra extra voa do centro da mesa, e conta', () => {
    const played = buff('p1');
    if (played.type !== 'BuffPlayed') throw new Error('esperava BuffPlayed');
    const used = (source?: 'EXTRA_DRAW'): GameEvent => ({ type: 'LuckSpecialUsed', player: 'p1', card: played.card, role: 'J', outcome: 'EQUIPPED', ...(source && { source }) });
    expect(stepAllowanceMs([used(), played], 'p1')).toBe(0);
    expect(stepAllowanceMs([used('EXTRA_DRAW'), played], 'p1')).toBe(SPECIAL_EQUIP_MS);
  });
});

describe('o momento do Roubo S+ (spec 2026-12-03-roubo-s-mais §6)', () => {
  const ace = (id: string): SpecialCard => ({ id, kind: 'A', suit: 'copas' });
  const stolen = (player: 'p1' | 'p2' = 'p1'): GameEvent => ({
    type: 'BuffStolen',
    player,
    from: player === 'p1' ? 'p2' : 'p1',
    card: face('j9'),
    as: 'J',
    aces: [ace('a1'), ace('a2')],
  });

  it('é momento e tem cauda, com a duração própria', () => {
    expect(MOMENT_PLAYS.has('BuffStolen')).toBe(true);
    expect(MOMENT_TAIL_PLAYS.has('BuffStolen')).toBe(true);
    expect(SUPER_STEAL_MS).toBe(2_400);
    expect(isMomentFor(stolen('p1'), 'p2')).toBe(true);
    expect(isMomentFor(stolen('p1'), 'p1')).toBe(false);
  });

  it('a folga é SUPER_STEAL_MS para quem sofre, para quem rouba e, uma vez só, com viewer null', () => {
    const events = [stolen('p1')];
    expect(stepAllowanceMs(events, 'p2')).toBe(SUPER_STEAL_MS);
    expect(stepAllowanceMs(events, 'p1')).toBe(SUPER_STEAL_MS);
    expect(stepAllowanceMs(events, null)).toBe(SUPER_STEAL_MS);
  });

  it('depois de um momento no mesmo turno ainda dá SUPER_STEAL_MS, e conta como momento do turno', () => {
    expect(stepAllowanceMs([stolen('p1')], 'p2', 1)).toBe(SUPER_STEAL_MS);
    expect(momentsMs([stolen('p1'), buff('p1')], 'p2')).toEqual({ ms: SUPER_STEAL_MS + SPECIAL_MOMENT_MS.next, count: 2 });
  });
});

describe('o ritmo de leitura (2026-12-14)', () => {
  const num = (id: string) => ({ id, kind: 'NUM', value: 5, suit: 'copas' }) as const;
  const turn = (player: 'p1' | 'p2'): GameEvent => ({ type: 'TurnStarted', player });
  const damage = (attacker: 'p1' | 'p2', defender: 'p1' | 'p2'): GameEvent => ({ type: 'DamageDealt', attacker, defender, attack: 30, defense: 10, damage: 20 });
  const placed = (player: 'p1' | 'p2', n: number): GameEvent => ({
    type: 'CardsPlaced',
    player,
    placements: Array.from({ length: n }, (_, i) => ({ card: num(`${player}-n${i}`), destination: 'ATK' })),
  } as GameEvent);
  const opened = (responder: 'p1' | 'p2'): GameEvent => ({ type: 'ReactionWindowOpened', responder, trigger: 'ATTACK' });
  const kept = (player: 'p1' | 'p2', reason: 'NO_ATTACK' | 'EMPTY_DEFENSE'): GameEvent => ({ type: 'RowCardKept', player, row: reason === 'NO_ATTACK' ? 'DEF' : 'ATK', card: num('k1'), reason });
  const initiative = (): GameEvent => ({ type: 'InitiativeDecided', player: 'p1', changed: false, damage: { p1: 0, p2: 0 }, streak: 1 });

  it('a tabela tem os pontos de partida da spec', () => {
    expect(PACE_MS).toMatchObject({ RoundStarted: 900, TurnStarted: 900, OrderChosen: 1_100, ReactionWindowOpened: 900, AttackDeclared: 500, DamageDealt: 1_100, GuardBroken: 700, DefenseBuffsBroken: 700, RowCardKept: 900, InitiativeDecided: 1_200 });
    expect([REVEAL_FLIGHT_MS, REVEAL_STAGGER_MS, RESHUFFLE_MS, PACE_CAP_MS, INITIATIVE_BANNER_MS]).toEqual([740, 70, 1_400, 6_000, 1_200]);
  });

  it('a Compra extra: a trinca acende em até 2 s, a carta comprada aparece, e o voo dela até a mesa (ou o cemitério) tem folga', () => {
    const cards = ['n1', 'n2', 'n3'].map((id) => ({ id, kind: 'NUM', suit: 'copas', value: 7 }) as const);
    const allowed = (event: GameEvent) => (['p1', 'p2', null] as const).map((viewer) => stepAllowanceMs([event], viewer));
    expect(allowed({ type: 'ExtraDrawEarned', player: 'p1', row: 'ATK', value: 7, cards })).toEqual([1_800, 1_800, 1_800]);
    expect(PACE_MS.ExtraDrawEarned).toBeLessThanOrEqual(2_000);
    expect(allowed({ type: 'ExtraDrawn', player: 'p1', row: 'ATK', value: 7, card: cards[0] })).toEqual([1_600, 1_600, 1_600]);
    expect(allowed({ type: 'ExtraPlaced', player: 'p1', card: cards[0], row: 'DEF' })).toEqual([800, 800, 800]);
    const back: GameEvent = { type: 'LuckSpecialUsed', player: 'p1', card: { id: 'q1', kind: 'Q', suit: 'copas' }, role: 'Q', outcome: 'RETURNED' };
    expect(allowed({ ...back, source: 'EXTRA_DRAW' })).toEqual([800, 800, 800]);
    expect(allowed(back)).toEqual([0, 0, 0]);
  });

  it('cada evento da tabela rende o seu ritmo; o resto, 0', () => {
    expect(paceBeatsMs([turn('p2'), damage('p2', 'p1'), { type: 'EquipSubmitted', player: 'p1' }], 'p1')).toEqual([900, 1_100, 0]);
  });

  it('a revelação conta só a do outro lado, 740 + 70 por carta além da primeira', () => {
    const both = [placed('p1', 3), placed('p2', 8)];
    expect(paceMs(both, 'p1')).toBe(740 + 70 * 7);
    expect(paceMs(both, 'p2')).toBe(740 + 70 * 2);
    expect(paceMs(both, null)).toBe(740 + 70 * 7);
    expect(paceMs([placed('p1', 0)], 'p2')).toBe(0);
  });

  it('a janela de reação conta só a do outro; com null, uma vez', () => {
    expect(paceMs([opened('p2')], 'p1')).toBe(900);
    expect(paceMs([opened('p2')], 'p2')).toBe(0);
    expect(paceMs([opened('p2')], null)).toBe(900);
  });

  it('encerrou sem atacar: conta para o dono da Defesa que fica', () => {
    expect(paceMs([kept('p1', 'NO_ATTACK')], 'p1')).toBe(900);
    expect(paceMs([kept('p1', 'NO_ATTACK')], 'p2')).toBe(0);
    expect(paceMs([kept('p1', 'NO_ATTACK')], null)).toBe(900);
    expect(paceMs([kept('p1', 'EMPTY_DEFENSE')], 'p1')).toBe(0);
  });

  it('o golpe absorvido pelo Ataque Absoluto não tem ritmo', () => {
    expect(paceBeatsMs([{ type: 'AbsoluteAttack', player: 'p2' }, damage('p2', 'p1')], 'p1')).toEqual([0, 0]);
  });

  it('a soma para em PACE_CAP_MS, encolhendo na proporção', () => {
    const many = Array.from({ length: 10 }, () => damage('p2', 'p1'));
    const beats = paceBeatsMs(many, 'p1');
    expect(beats.every((ms) => ms === Math.floor((1_100 * 6_000) / 11_000))).toBe(true);
    expect(paceMs(many, 'p1')).toBeLessThanOrEqual(PACE_CAP_MS);
  });

  it('a folga soma o ritmo fora do teto das cenas', () => {
    expect(stepAllowanceMs([{ type: 'Exodia', player: 'p2' }, damage('p2', 'p1')], 'p1')).toBe(SCENE_MS.Exodia! + 1_100);
    expect(stepAllowanceMs([{ type: 'DeckReshuffled', count: 9 }], null)).toBe(RESHUFFLE_MS);
    expect(stepAllowanceMs([initiative()], null)).toBe(INITIATIVE_BANNER_MS);
  });
});

describe('os efeitos (spec 2026-12-31-efeitos-rpg)', () => {
  const cast: GameEvent = { type: 'EffectCast', player: 'p2', target: 'p1', effect: 'POISON', cards: [face('a1'), face('j1')] };
  const drip = (player: 'p1' | 'p2'): GameEvent => ({ type: 'PoisonTicked', player, damage: 50, left: 1 });
  const rot = (player: 'p1' | 'p2'): GameEvent => ({ type: 'DeathTicked', player, cards: ['n1'], dead: [], left: 1 });

  it('o lançamento do oponente dá sempre o momento dele, e o seu não espera', () => {
    expect(momentsMs([cast, cast], 'p1')).toEqual({ ms: 2 * EFFECT_MOMENT_MS, count: 2 });
    expect(momentsMs([cast], 'p2').ms).toBe(0);
  });

  it('a gota do Veneno dá a folga da cura, e só o gelo tem batida no fim', () => {
    expect(healsMs([drip('p1'), drip('p2')])).toBe(2 * HEAL_MS);
    expect(paceMs([{ type: 'EffectEnded', player: 'p1', effect: 'FREEZE', reason: 'TIME', row: 'ATK' }], 'p1')).toBe(ICE_BREAK_MS);
    expect(paceMs([{ type: 'EffectEnded', player: 'p1', effect: 'POISON', reason: 'TIME' }], 'p1')).toBe(0);
  });

  it('o pior começo de rodada, com os dois envenenados e baixados e os gelos no fim, cabe inteiro na folga do servidor', () => {
    const thaw = (['p1', 'p2'] as const).flatMap((player) => (['ATK', 'DEF'] as const).map((row): GameEvent => ({ type: 'EffectEnded', player, effect: 'FREEZE', reason: 'TIME', row })));
    const events: GameEvent[] = [{ type: 'RoundStarted', round: 9, kind: 'ATTACK' }, drip('p1'), drip('p2'), rot('p1'), rot('p2'), { type: 'TurnStarted', player: 'p1' }];
    const pace = (list: GameEvent[]) => PACE_MS.RoundStarted! + PACE_MS.TurnStarted! + 2 * PACE_MS.DeathTicked! + (list.length - 6) * ICE_BREAK_MS;
    expect(stepAllowanceMs(events, null)).toBe(2 * HEAL_MS + pace(events));
    // Com os quatro gelos no mesmo passo, o ritmo encosta no teto dele e encolhe na proporção: nada fica de fora.
    expect(paceMs([...thaw, ...events], null)).toBeLessThanOrEqual(6_000);
    expect(paceBeatsMs([...thaw, ...events], 'p1').every((ms, i) => ms > 0 || [...thaw, ...events][i]!.type === 'PoisonTicked')).toBe(true);
  });
});
