// Regras 27 (autor em 2026-12-28; spec `2026-12-28-roubo-de-vida-design.md`): depois do Ataque Absoluto os 4 J ficam e vale o Roubo de vida;
// o J ou a Q a mais entra no lugar da última e reativa o Absoluto da zona, venha de onde vier.
import { describe, expect, it } from 'vitest';
import { legalActions } from '../src/legal-actions.ts';
import { absoluteAttackArmed, lifeStealActive, lifeStealHeal, lifeStealPercent, previewAttack } from '../src/preview.ts';
import type { Action, Card, GameEvent, GameState, SpecialCard, SpecialResurrectionChoice } from '../src/types.ts';
import { viewEvents, viewFor } from '../src/view.ts';
import { checkInvariants } from './invariants.ts';
import { P1, P2, act, actErr, allCards, handId, player, setup, steps, type CardSpec, type PlayerSetup, type Setup, type SpecialSpec } from './helpers.ts';

const JACKS: PlayerSetup['attackBuffs'] = ['J', 'J', 'J', 'J'];
const QUEENS: PlayerSetup['defenseBuffs'] = ['Q', 'Q', 'Q', 'Q'];
/** Os 4 J com o Absoluto ainda por usar. */
const armed: PlayerSetup = { attackBuffs: JACKS };
/** Os 4 J com o Absoluto já usado: o Roubo de vida. */
const thirsty: PlayerSetup = { attackBuffs: JACKS, absoluteSpent: true };

const attack = (s: GameState) =>
  steps(s, [
    [P1, { type: 'DECLARE_ATTACK' }],
    [P2, { type: 'PASS' }],
  ]);
const of = <T extends GameEvent['type']>(events: GameEvent[], type: T): Extract<GameEvent, { type: T }>[] =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const ids = (cards: readonly Card[]): string[] => cards.map((c) => c.id);

describe('o Ataque Absoluto deixa os 4 J e liga o Roubo de vida', () => {
  it('dispara uma vez, nenhum J sai, não cura e avisa que o Roubo de vida vale do próximo ataque em diante', () => {
    const s = setup({ p1: { ...armed, attack: [10], hp: 40 }, p2: { defense: [5], guard: 2 } });
    const jacks = ids(player(s, P1).attackBuffs);
    const r = attack(s);
    expect(player(r.state, P2)).toMatchObject({ hp: 55, guard: [] });
    expect(ids(player(r.state, P1).attackBuffs)).toEqual(jacks);
    expect(player(r.state, P1).hp).toBe(40);
    expect(player(r.state, P1).absoluteSpent).toBe(true);
    expect(of(r.events, 'LifeStealReady')).toEqual([{ type: 'LifeStealReady', player: P1 }]);
    expect(of(r.events, 'LifeStolen')).toEqual([]);
    expect(of(r.events, 'BuffRemoved')).toEqual([]);
    checkInvariants(s, r.state, r.events);
  });

  it('o oponente vê que o Absoluto já foi usado, e as contas dos dois lados batem', () => {
    const s = setup({ p1: { ...thirsty, attack: [10], guard: 1 } });
    for (const view of [viewFor(s, P1).self, viewFor(s, P2).opponent]) {
      expect(absoluteAttackArmed(view, s.config)).toBe(false);
      expect(lifeStealActive(view, s.config)).toBe(true);
      expect(lifeStealPercent(view, s.config)).toBe(30);
    }
    expect(previewAttack(viewFor(s, P1), 'self')).toEqual(previewAttack(viewFor(s, P2), 'opponent'));
  });

  it('no golpe que mata, a partida acaba sem aviso nenhum depois', () => {
    const r = attack(setup({ p1: { ...armed, attack: [10] }, p2: { hp: 10 } }));
    expect(r.state.phase.kind).toBe('GAME_OVER');
    expect(of(r.events, 'LifeStealReady')).toEqual([]);
  });
});

describe('o Roubo de vida', () => {
  it.each([
    [0, 20, 10],
    [1, 30, 15],
    [2, 40, 20],
    [3, 50, 25],
  ])('com %i K próprios cura %i%% do dano', (guard, percent, heal) => {
    // ATK 12 × 5 = 60; DEF 10: dano 50.
    const s = setup({ p1: { ...thirsty, attack: [7, 5], hp: 30, guard }, p2: { defense: [10] } });
    expect(previewAttack(viewFor(s, P1), 'self').lifeSteal).toEqual({ percent, heal });
    const r = attack(s);
    expect(player(r.state, P2).hp).toBe(50);
    expect(player(r.state, P1).hp).toBe(30 + heal);
    expect(of(r.events, 'AbsoluteAttack')).toEqual([]);
    expect(of(r.events, 'LifeStolen')).toEqual([{ type: 'LifeStolen', player: P1, damage: 50, percent, gross: heal, amount: heal }]);
    expect(player(r.state, P1).attackBuffs).toHaveLength(4);
    checkInvariants(s, r.state, r.events);
  });

  it('arredonda para cima: 52 a 30% são 16', () => {
    expect(lifeStealHeal(52, 30)).toBe(16);
    expect(lifeStealHeal(1, 20)).toBe(1);
    expect(lifeStealHeal(50, 40)).toBe(20);
  });

  it('para na vida inicial: o evento leva a cura cheia e a que entrou', () => {
    const r = attack(setup({ p1: { ...thirsty, attack: [10], hp: 97 }, p2: {} }));
    expect(player(r.state, P1).hp).toBe(100);
    expect(of(r.events, 'LifeStolen')[0]).toMatchObject({ damage: 50, gross: 10, amount: 3 });
  });

  it('1 K do oponente segura o golpe e quebra, sem cura; os outros ficam', () => {
    const s = setup({ p1: { ...thirsty, attack: [10], hp: 40, guard: 2 }, p2: { guard: 2 } });
    expect(previewAttack(viewFor(s, P1), 'self').lifeSteal).toBeUndefined();
    const r = attack(s);
    expect(player(r.state, P2)).toMatchObject({ hp: 100 });
    expect(player(r.state, P2).guard).toHaveLength(1);
    expect(player(r.state, P1).hp).toBe(40);
    expect(of(r.events, 'LifeStolen')).toEqual([]);
  });

  it('o escudo da Defesa Absoluta segura o golpe: sem dano e sem cura', () => {
    const r = attack(setup({ p1: { ...thirsty, attack: [10], hp: 40 }, p2: { defense: [2], defenseBuffs: QUEENS, absoluteDefense: true } }));
    expect(player(r.state, P2).hp).toBe(100);
    expect(player(r.state, P1).hp).toBe(40);
    expect(of(r.events, 'LifeStolen')).toEqual([]);
  });

  it('a Defesa que cobre o ataque: sem cura', () => {
    const r = attack(setup({ p1: { ...thirsty, attack: [2], hp: 40 }, p2: { defense: [10] } }));
    expect(player(r.state, P1).hp).toBe(40);
    expect(of(r.events, 'LifeStolen')).toEqual([]);
  });

  it('refletido, é um ataque comum: quem atacou leva o golpe, não cura, e os 4 J ficam', () => {
    const r = attack(setup({ p1: { ...thirsty, attack: [10], defense: [5] }, p2: { reflect: true, defense: [3] } }));
    expect(player(r.state, P1).hp).toBe(55);
    expect(of(r.events, 'LifeStolen')).toEqual([]);
    expect(player(r.state, P1)).toMatchObject({ absoluteSpent: true });
    expect(player(r.state, P1).attackBuffs).toHaveLength(4);
  });

  it('o dano devolvido por um Reflect não cura quem refletiu, mesmo com o Roubo de vida', () => {
    const r = attack(setup({ p1: { attack: [10] }, p2: { ...thirsty, reflect: true, hp: 50 } }));
    expect(player(r.state, P1).hp).toBe(90);
    expect(player(r.state, P2).hp).toBe(50);
  });

  it('o Ás que tira um J na janela de reação acaba com ele antes do golpe', () => {
    const s = setup({ p1: { ...thirsty, attack: [10], hp: 40 }, p2: { hand: ['A'] } });
    const r = steps(s, [
      [P1, { type: 'DECLARE_ATTACK' }],
      [P2, { type: 'TRAP', cardId: handId(s, P2, 'A'), targetId: player(s, P1).attackBuffs[0]!.id }],
      [P2, { type: 'PASS' }],
    ]);
    expect(player(r.state, P2).hp).toBe(60);
    expect(player(r.state, P1).hp).toBe(40);
    expect(player(r.state, P1).absoluteSpent).toBeUndefined();
  });

  it('a cura não mexe na iniciativa: o dano da rodada é só o do golpe', () => {
    const r = attack(setup({ p1: { ...thirsty, attack: [10], hp: 40 }, p2: {} }));
    expect(player(r.state, P1).damageThisRound).toBe(50);
  });
});

describe('com menos de 4 J o Roubo de vida acaba, e o 4º J arma o Absoluto de novo', () => {
  const cut: [string, (s: GameState) => Action, PlayerSetup][] = [
    ['Armadilha', (s) => ({ type: 'TRAP', cardId: handId(s, P1, 'A'), targetId: player(s, P2).attackBuffs[0]!.id }), { hand: ['A'] }],
    ['Sacrifício', (s) => ({ type: 'SACRIFICE', cardId: handId(s, P1, 'J'), targetId: player(s, P2).attackBuffs[0]!.id }), { hand: ['J'] }],
    [
      'Roubo S+',
      (s) => ({ type: 'SUPER_STEAL', aceIds: [handId(s, P1, 'A'), handId(s, P1, 'A', 1)], targetId: player(s, P2).attackBuffs[0]!.id }),
      { hand: ['A', 'A'] },
    ],
  ];
  it.each(cut)('%s do oponente', (_name, action, p1) => {
    const s = setup({ p1, p2: thirsty });
    const r = act(s, P1, action(s));
    expect(player(r.state, P2).attackBuffs).toHaveLength(3);
    expect(player(r.state, P2).absoluteSpent).toBeUndefined();
    checkInvariants(s, r.state, r.events);
  });

  it('voltar a 4 J arma o Ataque Absoluto', () => {
    const s = setup({ p1: { attackBuffs: ['J', 'J', 'J'], hand: ['J'], attack: [10] }, p2: { guard: 2 } });
    const r = act(s, P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J') });
    expect(absoluteAttackArmed(player(r.state, P1), s.config)).toBe(true);
    expect(of(r.events, 'BuffPlayed')[0]).not.toHaveProperty('replaced');
    expect(player(attack(r.state).state, P2).guard).toEqual([]);
  });
});

describe('a carta a mais da mão reativa o Absoluto', () => {
  it.each(['J', 'W'] as const)('%s no lugar do último J: nunca 5, e o Ataque Absoluto arma na hora', (kind) => {
    const s = setup({ p1: { ...thirsty, hand: [kind], attack: [10], hp: 40 }, p2: { guard: 3 } });
    const before = ids(player(s, P1).attackBuffs);
    const cardId = player(s, P1).hand[0]!.id;
    expect(legalActions(viewFor(s, P1))).toContainEqual({ type: 'PLAY_J', cardId });
    const r = act(s, P1, { type: 'PLAY_J', cardId });
    expect(ids(player(r.state, P1).attackBuffs)).toEqual([...before.slice(0, 3), cardId]);
    expect(r.state.graveyard.at(-1)?.id).toBe(before[3]);
    expect(of(r.events, 'BuffPlayed')).toEqual([expect.objectContaining({ player: P1, as: 'J', replaced: expect.objectContaining({ id: before[3] }) })]);
    // O golpe seguinte é o Absoluto inteiro: quebra os 3 K, o dano entra, e não cura.
    const hit = attack(r.state);
    expect(player(hit.state, P2)).toMatchObject({ hp: 50, guard: [] });
    expect(player(hit.state, P1)).toMatchObject({ hp: 40, absoluteSpent: true });
    checkInvariants(s, r.state, r.events);
  });

  it.each(['Q', 'W'] as const)('%s no lugar da última Q: o escudo liga na hora', (kind) => {
    const s = setup({ p1: { defenseBuffs: QUEENS, hand: [kind] } });
    const before = ids(player(s, P1).defenseBuffs);
    const cardId = player(s, P1).hand[0]!.id;
    const r = act(s, P1, { type: 'PLAY_Q', cardId });
    expect(ids(player(r.state, P1).defenseBuffs)).toEqual([...before.slice(0, 3), cardId]);
    expect(player(r.state, P1).absoluteDefense).toBe(true);
    expect(r.state.graveyard.at(-1)?.id).toBe(before[3]);
    expect(r.events.map((e) => e.type)).toEqual(['BuffPlayed', 'AbsoluteDefenseStarted']);
  });

  it('com o Absoluto ainda armado, ou o escudo ainda ligado, a carta seria gasta à toa: não joga', () => {
    const j = setup({ p1: { ...armed, hand: ['J'] } });
    expect(actErr(j, P1, { type: 'PLAY_J', cardId: handId(j, P1, 'J') })).toBe('BUFF_LIMIT');
    const q = setup({ p1: { defenseBuffs: QUEENS, absoluteDefense: true, hand: ['Q'] } });
    expect(actErr(q, P1, { type: 'PLAY_Q', cardId: handId(q, P1, 'Q') })).toBe('BUFF_LIMIT');
    for (const s of [j, q]) expect(legalActions(viewFor(s, P1)).some((a) => a.type === 'PLAY_J' || a.type === 'PLAY_Q')).toBe(false);
  });

  it('quem tem a iniciativa segue com 1 J e 1 Q por turno, a mais incluída; o outro não tem limite', () => {
    const spec: Setup = { p1: { attackBuffs: ['J', 'J', 'J'], hand: ['J', 'J'], attack: [10] } };
    for (const [initiative, error] of [[P1, 'INITIATIVE_LIMIT'], [P2, 'BUFF_LIMIT']] as const) {
      const s = setup({ ...spec, initiative });
      const once = act(s, P1, { type: 'PLAY_J', cardId: handId(s, P1, 'J') }).state;
      // Com o Absoluto recém-armado, a barreira de quem não tem a iniciativa é outra: nada a reativar.
      player(once, P1).absoluteSpent = initiative === P1;
      expect(actErr(once, P1, { type: 'PLAY_J', cardId: handId(once, P1, 'J') })).toBe(error);
    }
  });
});

describe('a carta a mais que não vem da mão', () => {
  /** Uma especial no topo do cemitério, com a janela da coleta de quem tem o Mausoléu. */
  function collection(special: SpecialSpec, p1: PlayerSetup, p2: PlayerSetup = {}): GameState {
    const s = setup({ config: { resurrectSameTurn: true }, p1: { defense: [7, 7, 7, 7], ...p1 }, p2, graveyard: [special] });
    s.mausoleum = { permanentOwner: P1 };
    player(s, P1).resurrections = [{ row: 'DEF', value: 7, formedAtRound: s.round }];
    return s;
  }
  /** A mesma especial sorteada pelo Slot ou comprada do monte: a fase da escolha. */
  function drawn(special: SpecialSpec, p1: PlayerSetup, p2: PlayerSetup = {}, source?: 'EXTRA_DRAW'): GameState {
    const s = setup({ p1, p2, graveyard: [special] });
    const card = s.graveyard.pop() as SpecialCard;
    s.phase = { kind: 'LUCK_SLOT', player: P1, card, resume: { kind: 'ATTACK_MAIN', player: P1 }, ...(source ? { source } : {}) };
    return s;
  }
  const choicesOf = (s: GameState): SpecialResurrectionChoice[] =>
    legalActions(viewFor(s, P1)).flatMap((a) => (a.type === 'USE_LUCK_SPECIAL' || a.type === 'RESURRECT_PLUS' ? [a.special] : []));

  it.each([undefined, 'EXTRA_DRAW'] as const)('do Slot ou da Compra extra (%s): Reativar, Sacrificar ou Descartar', (source) => {
    const s = drawn('J', thirsty, { attackBuffs: ['J'] }, source);
    const cardId = (s.phase as { card: SpecialCard }).card.id;
    const targetId = player(s, P2).attackBuffs[0]!.id;
    expect(choicesOf(s)).toEqual([{ cardId }, { cardId, buffAction: { type: 'SACRIFICE', targetId } }, { cardId, buffAction: { type: 'DISCARD' } }]);

    const again = act(s, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId } });
    expect(player(again.state, P1).attackBuffs.at(-1)?.id).toBe(cardId);
    expect(absoluteAttackArmed(player(again.state, P1), s.config)).toBe(true);
    expect(of(again.events, 'LuckSpecialUsed')[0]).toMatchObject({ outcome: 'EQUIPPED', role: 'J' });
    expect(again.state.turnBuffs.J).toBe(false);

    const cut = act(s, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId, buffAction: { type: 'SACRIFICE', targetId } } });
    expect(player(cut.state, P2).attackBuffs).toEqual([]);
    expect(player(cut.state, P1).absoluteSpent).toBe(true);
    expect(ids(cut.state.graveyard).slice(-2)).toEqual([cardId, targetId]);
    expect(of(cut.events, 'LuckSpecialUsed')[0]).toMatchObject({ outcome: 'USED' });

    const off = act(s, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId, buffAction: { type: 'DISCARD' } } });
    expect(off.state.graveyard.at(-1)?.id).toBe(cardId);
    expect(player(off.state, P1).absoluteSpent).toBe(true);
    expect(of(off.events, 'LuckSpecialUsed')[0]).toMatchObject({ outcome: 'RETURNED' });

    const late = act(s, 'system', { type: 'TIMEOUT' });
    expect(late.state.graveyard.at(-1)?.id).toBe(cardId);
    for (const r of [again, cut, off, late]) {
      expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P1 });
      expect(allCards(r.state)).toHaveLength(allCards(s).length);
      checkInvariants(s, r.state, r.events);
    }
  });

  it('do cemitério: Reativar ou Sacrificar, sem Descartar (basta não recolher)', () => {
    const s = collection('Q', { defenseBuffs: QUEENS }, { defenseBuffs: ['Q', 'W'] });
    const cardId = s.graveyard[0]!.id;
    const targets = ids(player(s, P2).defenseBuffs);
    expect(choicesOf(s)).toEqual([{ cardId }, ...targets.map((targetId) => ({ cardId, buffAction: { type: 'SACRIFICE', targetId } }))]);
    expect(actErr(s, P1, { type: 'RESURRECT_PLUS', special: { cardId, buffAction: { type: 'DISCARD' } } })).toBe('INVALID_ACTION');
    const r = act(s, P1, { type: 'RESURRECT_PLUS', special: { cardId } });
    expect(player(r.state, P1)).toMatchObject({ absoluteDefense: true });
    expect(player(r.state, P1).defenseBuffs.at(-1)?.id).toBe(cardId);
  });

  it('o Selvagem escolhe o papel, e cada papel cheio tem as suas saídas', () => {
    const s = drawn('W', { ...thirsty, defenseBuffs: ['Q'] }, { attackBuffs: ['J'] });
    const cardId = (s.phase as { card: SpecialCard }).card.id;
    const targetId = player(s, P2).attackBuffs[0]!.id;
    expect(choicesOf(s).filter((c) => c.wildAs !== 'A')).toEqual([
      { cardId, wildAs: 'J' },
      { cardId, wildAs: 'J', buffAction: { type: 'SACRIFICE', targetId } },
      { cardId, wildAs: 'J', buffAction: { type: 'DISCARD' } },
      { cardId, wildAs: 'Q' },
    ]);
  });

  it('com o Absoluto ainda armado só resta o Sacrifício (ou o Descarte)', () => {
    const s = drawn('J', armed, { attackBuffs: ['J'] });
    expect(choicesOf(s).map((c) => c.buffAction?.type)).toEqual(['SACRIFICE', 'DISCARD']);
    const cardId = (s.phase as { card: SpecialCard }).card.id;
    expect(actErr(s, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId } })).toBe('INVALID_TARGET');
  });

  it('o escudo do oponente impede o Sacrifício', () => {
    const s = drawn('Q', { defenseBuffs: ['Q', 'Q', 'W', 'W'] }, { defenseBuffs: ['Q', 'Q', 'Q'], absoluteDefense: true });
    expect(choicesOf(s).map((c) => c.buffAction?.type)).toEqual([undefined, 'DISCARD']);
  });

  it('recusa a jogada que não vale: alvo errado, ou escolha numa carta que entra direto', () => {
    const s = drawn('J', thirsty, { attackBuffs: ['J'], defenseBuffs: ['Q'] });
    const cardId = (s.phase as { card: SpecialCard }).card.id;
    const wrong = player(s, P2).defenseBuffs[0]!.id;
    expect(actErr(s, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId, buffAction: { type: 'SACRIFICE', targetId: wrong } } })).toBe('INVALID_TARGET');
    const free = collection('J', {});
    const freeId = free.graveyard[0]!.id;
    expect(actErr(free, P1, { type: 'RESURRECT_PLUS', special: { cardId: freeId, buffAction: { type: 'DISCARD' } } })).toBe('INVALID_TARGET');
    const king = collection('K', {});
    expect(actErr(king, P1, { type: 'RESURRECT_PLUS', special: { cardId: king.graveyard[0]!.id, buffAction: { type: 'DISCARD' } } })).toBe('INVALID_ACTION');
    const ace = collection('A', {});
    expect(actErr(ace, P1, { type: 'RESURRECT_PLUS', special: { cardId: ace.graveyard[0]!.id, buffAction: { type: 'DISCARD' } } })).toBe('INVALID_ACTION');
  });

  it('o oponente recebe os mesmos eventos: nada aqui é segredo', () => {
    const s = drawn('J', thirsty);
    const cardId = (s.phase as { card: SpecialCard }).card.id;
    const r = act(s, P1, { type: 'USE_LUCK_SPECIAL', special: { cardId } });
    expect(viewEvents(r.events, P2)).toEqual(viewEvents(r.events, P1));
  });
});

describe('uma config sem `lifeSteal` (partidas em andamento e replays de antes) segue como era', () => {
  const old: Setup['config'] = { lifeSteal: undefined };
  const top = (spec: CardSpec, p1: PlayerSetup): GameState => setup({ config: old, p1: { ...p1, hand: [spec as SpecialSpec] } });

  it('1 J sai depois do Absoluto, e não há Roubo de vida', () => {
    const r = attack(setup({ config: old, p1: { ...armed, attack: [10], hp: 40 } }));
    expect(player(r.state, P1).attackBuffs).toHaveLength(3);
    expect(player(r.state, P1).absoluteSpent).toBeUndefined();
    expect(player(r.state, P1).hp).toBe(40);
    expect(of(r.events, 'LifeStealReady')).toEqual([]);
  });

  it('a quinta Q não joga, nem com o escudo acabado', () => {
    const s = top('Q', { defenseBuffs: QUEENS });
    expect(actErr(s, P1, { type: 'PLAY_Q', cardId: handId(s, P1, 'Q') })).toBe('BUFF_LIMIT');
  });
});
