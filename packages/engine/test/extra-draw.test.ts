import { describe, expect, it } from 'vitest';
import { attackPower } from '../src/combat.ts';
import { currentTrios } from '../src/extra-draw.ts';
import { legalActions } from '../src/legal-actions.ts';
import type { Action, Card, GameEvent, GameState, PlayerId, Rank } from '../src/types.ts';
import { viewFor } from '../src/view.ts';
import { act, actErr, allCards, handId, P1, P2, player, setup, values, type CardSpec, type Setup } from './helpers.ts';
import { checkInvariants } from './invariants.ts';

/** P2 tem a iniciativa e P1 está no turno de Ataque dele: quem pode ter Compra extra é P1. */
const on = (spec: Setup = {}): GameState => setup({ initiative: P2, ...spec, config: { resurrectSameTurn: true, ...spec.config } });

/** Põe no topo do monte a primeira carta que serve. */
function stack(s: GameState, spec: CardSpec): Card {
  const index = s.deck.findIndex((c) => (typeof spec === 'number' ? c.kind === 'NUM' && c.value === spec : c.kind === (spec === 'W' ? 'WILD' : spec)));
  const [card] = s.deck.splice(index, 1);
  s.deck.unshift(card!);
  return card!;
}

/** P1 com uma trinca que já liberou a Compra extra e `top` no topo do monte. */
function ready(top: CardSpec, spec: Setup = {}): { s: GameState; card: Card } {
  const s = on({ p1: { attack: [7, 7, 7] }, ...spec });
  player(s, P1).extraDraws = [currentTrios(player(s, P1))[0]!];
  return { s, card: stack(s, top) };
}

const draw: Action = { type: 'EXTRA_DRAW' };
const types = (s: GameState, id: PlayerId): string[] => legalActions(viewFor(s, id)).map((a) => a.type);
const earned = (events: readonly GameEvent[]): GameEvent[] => events.filter((e) => e.type === 'ExtraDrawEarned');
const steal = (s: GameState, value: Rank, row: 'ATK' | 'DEF' = 'ATK'): Action => ({
  type: 'STEAL',
  cardId: handId(s, P1, 'A'),
  targetId: player(s, P2).attackRow.find((c) => c.value === value)!.id,
  row,
});

describe('Compra extra: a trinca que a libera', () => {
  it('a trinca é 3 ou mais iguais na mesma fileira, em qualquer posição, e não soma nada', () => {
    const s = on({ p1: { attack: [7, 3, 7, 7], defense: [5, 5] } });
    expect(currentTrios(player(s, P1))).toEqual([{ row: 'ATK', value: 7 }]);
    expect(attackPower(player(s, P1))).toBe(24);
  });

  it('formada no próprio turno, por um Roubo, libera a compra antes do ataque', () => {
    const s = on({ p1: { hand: ['A'], attack: [7, 7] }, p2: { attack: [7, 2] } });
    expect(types(s, P1)).not.toContain('EXTRA_DRAW');
    const r = act(s, P1, steal(s, 7));
    expect(player(r.state, P1).extraDraws).toEqual([{ row: 'ATK', value: 7 }]);
    expect(types(r.state, P1)).toEqual(expect.arrayContaining(['EXTRA_DRAW', 'DECLARE_ATTACK']));
    // A mesa acende as três cartas: o evento as leva, na ordem da fileira.
    expect(earned(r.events)).toEqual([{ type: 'ExtraDrawEarned', player: P1, row: 'ATK', value: 7, cards: player(r.state, P1).attackRow }]);
    expect(player(r.state, P1).attackRow).toHaveLength(3);
  });

  it('quem tem a iniciativa não ganha a compra', () => {
    const s = on({ initiative: P1, p1: { hand: ['A'], attack: [7, 7] }, p2: { attack: [7, 2] } });
    const r = act(s, P1, steal(s, 7));
    expect(player(r.state, P1).extraDraws).toEqual([]);
    expect(earned(r.events)).toEqual([]);
    expect(actErr(r.state, P1, draw)).toBe('NO_EXTRA_DRAW');
  });

  /** P1, sem a iniciativa, fecha a trinca de 7 no Equipar da rodada 4; P2 ainda não escolheu a ordem. */
  const equipped = (extra: Partial<Parameters<typeof on>[0]> = {}) => {
    const s = on({ round: 4, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { hand: ['A'], pending: [7], attack: [7, 7] }, p2: { defense: [7, 2] }, ...extra });
    const r = act(s, P1, { type: 'EQUIP', destinations: ['ATK'] });
    return act(r.state, P2, { type: 'EQUIP', destinations: [] });
  };

  it('a formada no Equipar ativa a compra na hora, espera o turno do dono, e a quarta igual não dá outra', () => {
    let r = equipped();
    expect(earned(r.events)).toEqual([{ type: 'ExtraDrawEarned', player: P1, row: 'ATK', value: 7, cards: player(r.state, P1).attackRow }]);
    expect(player(r.state, P1).extraDraws).toEqual([{ row: 'ATK', value: 7 }]);
    expect(types(r.state, P1)).not.toContain('EXTRA_DRAW');
    r = act(r.state, P2, { type: 'CHOOSE_ORDER', first: true });
    // Ativada, mas na vez de quem tem a iniciativa: ainda não dá para usar.
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P2 });
    expect(types(r.state, P1)).not.toContain('EXTRA_DRAW');
    expect(actErr(r.state, P1, draw)).toBe('NOT_YOUR_TURN');
    r = act(r.state, P2, { type: 'END_TURN' });
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(earned(r.events)).toEqual([]);
    expect(types(r.state, P1)).toContain('EXTRA_DRAW');
    const targetId = player(r.state, P2).defenseRow[0]!.id;
    const four = act(r.state, P1, { type: 'STEAL', cardId: handId(r.state, P1, 'A'), targetId, row: 'ATK' });
    expect(values(player(four.state, P1).attackRow)).toEqual([7, 7, 7, 7]);
    expect(player(four.state, P1).extraDraws).toHaveLength(1);
  });

  it('a do Equipar se perde se o oponente a desfaz antes do turno do dono, por ataque ou por captura', () => {
    // O ataque de P2 leva a 7 da frente da Defesa de P1.
    const placed = on({ round: 4, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { pending: [7], defense: [7, 7] }, p2: { attack: [9] } });
    let r = act(act(placed, P1, { type: 'EQUIP', destinations: ['DEF'] }).state, P2, { type: 'EQUIP', destinations: [] });
    expect(player(r.state, P1).extraDraws).toEqual([{ row: 'DEF', value: 7 }]);
    r = act(r.state, P2, { type: 'CHOOSE_ORDER', first: true });
    r = act(r.state, P2, { type: 'DECLARE_ATTACK' });
    if (r.state.phase.kind === 'REACTION') r = act(r.state, P1, { type: 'PASS' });
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(types(r.state, P1)).not.toContain('EXTRA_DRAW');

    // O Roubo de P2 captura uma das três.
    let stolen = equipped({ p2: { hand: ['A'], defense: [9, 2] } });
    stolen = act(stolen.state, P2, { type: 'CHOOSE_ORDER', first: true });
    const target = player(stolen.state, P1).attackRow[0]!.id;
    stolen = act(stolen.state, P2, { type: 'STEAL', cardId: handId(stolen.state, P2, 'A'), targetId: target, row: 'ATK' });
    expect(player(stolen.state, P1).extraDraws).toEqual([]);
  });

  it('a do Equipar que não foi usada no turno não volta no seguinte', () => {
    let late = act(act(equipped().state, P2, { type: 'CHOOSE_ORDER', first: true }).state, P2, { type: 'END_TURN' });
    late = act(late.state, P1, { type: 'DECLARE_ATTACK' });
    if (late.state.phase.kind === 'REACTION') late = act(late.state, P2, { type: 'PASS' });
    expect(late.state.round).toBe(6);
    expect(player(late.state, P1).extraDraws).toEqual([]);
  });

  it('a das duas rodadas de Equipar do começo não vale', () => {
    let r = equipped({ round: 2 });
    expect(currentTrios(player(r.state, P1))).toEqual([{ row: 'ATK', value: 7 }]);
    expect(earned(r.events)).toEqual([]);
    r = act(act(r.state, P2, { type: 'CHOOSE_ORDER', first: true }).state, P2, { type: 'END_TURN' });
    expect(r.state.round).toBe(3);
    expect(types(r.state, P1)).not.toContain('EXTRA_DRAW');
  });

  it('a do Equipar de quem tem a iniciativa não vale, nem se ele a perder depois', () => {
    const r = equipped({ initiative: P1 });
    expect(earned(r.events)).toEqual([]);
    expect(player(r.state, P1).extraDraws).toEqual([]);
  });

  it('sem a chave das regras 22, a do Equipar não vale', () => {
    let r = equipped({ config: { extraDrawFromEquip: undefined } });
    r = act(act(r.state, P2, { type: 'CHOOSE_ORDER', first: true }).state, P2, { type: 'END_TURN' });
    expect(types(r.state, P1)).not.toContain('EXTRA_DRAW');
  });

  it('a formada no turno por uma Ressurreição libera a compra', () => {
    const s = on({ p1: { attack: [7, 7] }, graveyard: [7] });
    player(s, P1).resurrections = [{ row: 'DEF', value: 9, formedAtRound: s.round }];
    const r = act(s, P1, { type: 'RESURRECT', cardId: s.graveyard[0]!.id, row: 'ATK' });
    expect(types(r.state, P1)).toContain('EXTRA_DRAW');
  });

  it('a quarta igual não é trinca nova; desfazer e refazer é', () => {
    const s = on({ p1: { hand: ['A', 'A'], attack: [7, 7, 7] }, p2: { attack: [7, 7] } });
    const four = act(s, P1, steal(s, 7));
    expect(player(four.state, P1).extraDraws).toEqual([]);
    expect(earned(four.events)).toEqual([]);

    const again = on({ p1: { hand: ['A'], attack: [7, 7, 7] }, p2: { attack: [7, 2] } });
    const p1 = player(again, P1);
    again.graveyard.push(p1.attackRow.pop()!);
    p1.trios = currentTrios(p1);
    expect(player(act(again, P1, steal(again, 7)).state, P1).extraDraws).toEqual([{ row: 'ATK', value: 7 }]);
  });

  it('sem a chave, a trinca não vale nada', () => {
    const s = on({ config: { extraDraw: undefined }, p1: { hand: ['A'], attack: [7, 7] }, p2: { attack: [7, 2] } });
    const r = act(s, P1, steal(s, 7));
    expect(types(r.state, P1)).not.toContain('EXTRA_DRAW');
    expect(viewFor(r.state, P1).self).not.toHaveProperty('extraDraws');
  });

  it('sem usar até o fim do turno, a compra se perde', () => {
    const { s } = ready(5, { p1: { defense: [7, 7, 7] } });
    const r = act(s, P1, { type: 'END_TURN' });
    expect(player(r.state, P1).extraDraws).toEqual([]);
  });

  it('a compra se perde com a trinca que se desfaz', () => {
    // Com as duas fileiras cheias, a primeira compra tira a última 6 e desfaz a trinca que valia a segunda.
    const { s } = ready(5, { p1: { attack: [7, 7, 7, 2, 3, 4, 8], defense: [2, 3, 4, 9, 6, 6, 6] } });
    player(s, P1).extraDraws!.push({ row: 'DEF', value: 6 });
    const r = act(act(s, P1, draw).state, P1, { type: 'PLACE_EXTRA', row: 'DEF' });
    expect(values(player(r.state, P1).defenseRow)).toEqual([2, 3, 4, 9, 6, 6, 5]);
    expect(player(r.state, P1).extraDraws).toEqual([]);
  });
});

describe('Compra extra: a numérica', () => {
  it('sai do monte à vista e entra no fim da fileira escolhida, no mesmo turno', () => {
    const { s, card } = ready(5, { p1: { attack: [7, 7, 7], defense: [2] } });
    const drawn = act(s, P1, draw);
    expect(drawn.events).toEqual([{ type: 'ExtraDrawn', player: P1, row: 'ATK', value: 7, card }]);
    expect(drawn.state.phase).toMatchObject({ kind: 'LUCK_SLOT', player: P1, card, source: 'EXTRA_DRAW' });
    expect(legalActions(viewFor(drawn.state, P1))).toEqual([{ type: 'PLACE_EXTRA', row: 'ATK' }, { type: 'PLACE_EXTRA', row: 'DEF' }]);
    checkInvariants(s, drawn.state, drawn.events);
    const r = act(drawn.state, P1, { type: 'PLACE_EXTRA', row: 'DEF' });
    expect(values(player(r.state, P1).defenseRow)).toEqual([2, 5]);
    expect(r.events).toEqual([{ type: 'ExtraPlaced', player: P1, card, row: 'DEF' }]);
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(types(r.state, P1)).not.toContain('EXTRA_DRAW');
    expect(allCards(r.state)).toHaveLength(allCards(s).length);
  });

  it('com uma fileira cheia, só a outra aceita', () => {
    const { s } = ready(5, { p1: { attack: [7, 7, 7, 2, 3, 4, 6] } });
    const drawn = act(s, P1, draw);
    expect(legalActions(viewFor(drawn.state, P1))).toEqual([{ type: 'PLACE_EXTRA', row: 'DEF' }]);
    expect(actErr(drawn.state, P1, { type: 'PLACE_EXTRA', row: 'ATK' })).toBe('ROW_FULL');
  });

  it('com as duas cheias, a última da fileira escolhida sai, e a da Defesa cura como na Ressurreição', () => {
    const { s } = ready(5, { p1: { hp: 50, attack: [7, 7, 7, 2, 3, 4, 6], defense: [2, 3, 4, 6, 8, 9, 10], guard: 2 } });
    const drawn = act(s, P1, draw);
    const r = act(drawn.state, P1, { type: 'PLACE_EXTRA', row: 'DEF' });
    expect(values(player(r.state, P1).defenseRow)).toEqual([2, 3, 4, 6, 8, 9, 5]);
    expect(r.events.map((e) => e.type)).toEqual(['CardsRemovedFromRow', 'Healed', 'ExtraPlaced']);
    expect(player(r.state, P1).hp).toBe(60);
    expect(r.state.graveyard).toContainEqual(expect.objectContaining({ value: 10 }));
  });

  it('com as duas cheias e a última das duas na quadra, a carta comprada vai ao cemitério', () => {
    const { s, card } = ready(5, { p1: { attack: [2, 3, 4, 7, 7, 7, 7], defense: [2, 3, 4, 8, 8, 8, 8] } });
    const r = act(s, P1, draw);
    expect(r.events).toContainEqual({ type: 'ExtraPlaced', player: P1, card });
    expect(r.state.graveyard).toContainEqual(card);
    expect(r.state.phase.kind).toBe('ATTACK_MAIN');
  });

  it('a que completa a quadra dá a Ressurreição, e a que forma outra trinca libera outra compra', () => {
    const quad = ready(7, { p1: { attack: [7, 7, 7] }, graveyard: [9] });
    const four = act(act(quad.s, P1, draw).state, P1, { type: 'PLACE_EXTRA', row: 'ATK' });
    expect(four.events.map((e) => e.type)).toEqual(['ExtraPlaced', 'QuadFormed']);
    expect(types(four.state, P1)).toContain('RESURRECT');
    expect(types(four.state, P1)).not.toContain('EXTRA_DRAW');

    const chain = ready(5, { p1: { attack: [7, 7, 7], defense: [5, 5] } });
    const again = act(act(chain.s, P1, draw).state, P1, { type: 'PLACE_EXTRA', row: 'DEF' });
    expect(player(again.state, P1).extraDraws).toEqual([{ row: 'DEF', value: 5 }]);
    expect(types(again.state, P1)).toContain('EXTRA_DRAW');
  });

  it('no tempo esgotado, vai para a fileira com menos cartas; com as duas cheias, ao cemitério', () => {
    const open = act(ready(5).s, P1, draw);
    const placed = act(open.state, 'system', { type: 'TIMEOUT' });
    expect(values(player(placed.state, P1).defenseRow)).toEqual([5]);
    expect(placed.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });

    const { s, card } = ready(5, { p1: { attack: [7, 7, 7, 2, 3, 4, 6], defense: [2, 3, 4, 6, 8, 9, 10] } });
    const full = act(act(s, P1, draw).state, 'system', { type: 'TIMEOUT' });
    expect(full.events).toEqual([{ type: 'ExtraPlaced', player: P1, card }]);
    expect(full.state.graveyard).toContainEqual(card);
    expect(full.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
  });

  it('só o dono põe a carta, e a numérica não serve como especial', () => {
    const { state } = act(ready(5).s, P1, draw);
    expect(actErr(state, P2, { type: 'PLACE_EXTRA', row: 'ATK' })).toBe('NOT_YOUR_TURN');
    const { phase } = state;
    if (phase.kind !== 'LUCK_SLOT') throw new Error('esperava a escolha');
    expect(actErr(state, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId: phase.card.id } })).toBe('INVALID_ACTION');
    expect(actErr(ready(5).s, P1, { type: 'PLACE_EXTRA', row: 'ATK' })).toBe('WRONG_PHASE');
  });

  it('com o monte vazio, o cemitério vira monte', () => {
    const { s } = ready(5);
    s.graveyard.push(...s.deck.splice(0));
    const r = act(s, P1, draw);
    expect(r.events[0]).toMatchObject({ type: 'DeckReshuffled' });
    expect(r.events[1]).toMatchObject({ type: 'ExtraDrawn' });
  });
});

describe('Compra extra: a especial é usada na hora', () => {
  const used = (r: { events: GameEvent[] }) => r.events.find((e) => e.type === 'LuckSpecialUsed');

  it('J e Q entram nos Bônus, e a quarta Q liga o escudo', () => {
    const j = act(ready('J').s, P1, draw);
    expect(player(j.state, P1).attackBuffs).toHaveLength(1);
    expect(used(j)).toMatchObject({ role: 'J', outcome: 'EQUIPPED', source: 'EXTRA_DRAW' });
    expect(j.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    const q = act(ready('Q', { p1: { attack: [7, 7, 7], defenseBuffs: ['Q', 'Q', 'Q'] } }).s, P1, draw);
    expect(player(q.state, P1).absoluteDefense).toBe(true);
  });

  it('sem vaga, volta ao cemitério: nunca há 5 J, Q ou K', () => {
    const { s, card } = ready('J', { p1: { attack: [7, 7, 7], attackBuffs: ['J', 'J', 'J', 'J'] } });
    const r = act(s, P1, draw);
    expect(player(r.state, P1).attackBuffs).toHaveLength(4);
    expect(r.state.graveyard).toContainEqual(card);
    const k = ready('K', { p1: { attack: [7, 7, 7], guard: 4 } });
    const full = act(k.s, P1, draw);
    expect(player(full.state, P1).guard).toHaveLength(4);
    expect(full.state.graveyard).toContainEqual(k.card);
  });

  it('o K vai à Guarda, abre a reação e o passe volta ao turno; o quarto K invoca o Juízo Final', () => {
    const r = act(ready('K').s, P1, draw);
    expect(r.state.phase).toMatchObject({ kind: 'REACTION', responder: P2, trigger: 'K_PLAYED' });
    expect(act(r.state, P2, { type: 'PASS' }).state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    const fourth = act(ready('K', { p1: { attack: [7, 7, 7], guard: 3 } }).s, P1, draw);
    expect(act(fourth.state, P2, { type: 'PASS' }).state.phase).toMatchObject({ kind: 'GAME_OVER', result: { winner: P1, reason: 'EXODIA' } });
  });

  it('o Ás com alvo pede a escolha; sem alvo, volta ao cemitério', () => {
    const { s, card } = ready('A', { p2: { attackBuffs: ['J'] } });
    const drawn = act(s, P1, draw);
    expect(drawn.state.phase).toMatchObject({ kind: 'LUCK_SLOT', card, source: 'EXTRA_DRAW' });
    checkInvariants(s, drawn.state, drawn.events);
    const targetId = player(s, P2).attackBuffs[0]!.id;
    const r = act(drawn.state, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId: card.id, aceAction: { type: 'TRAP', targetId } } });
    expect(player(r.state, P2).attackBuffs).toEqual([]);
    expect(used(r)).toMatchObject({ outcome: 'USED', source: 'EXTRA_DRAW' });
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
    expect(actErr(drawn.state, P1, { type: 'PLACE_EXTRA', row: 'ATK' })).toBe('WRONG_PHASE');

    const none = ready('A');
    expect(act(none.s, P1, draw).state.graveyard).toContainEqual(none.card);
  });

  it('o Selvagem no tempo esgotado volta ao cemitério', () => {
    const { s, card } = ready('W');
    const r = act(act(s, P1, draw).state, 'system', { type: 'TIMEOUT' });
    expect(r.state.graveyard).toContainEqual(card);
    expect(used(r)).toEqual({ type: 'LuckSpecialUsed', player: P1, card, outcome: 'RETURNED', source: 'EXTRA_DRAW' });
  });
});
