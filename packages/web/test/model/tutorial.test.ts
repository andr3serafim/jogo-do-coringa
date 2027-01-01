// As dicas do tutorial (spec 2026-12-23-cinco-melhorias §1). Estados de verdade: o builder do motor (`setup`) e a partida do tutorial
// contra o Fácil; os eventos saem do `applyAction`, redigidos para quem vê (`viewEvents`), como chegam na mensagem `state`.
import {
  viewEvents,
  viewFor,
  type GameEvent,
  type GameState,
  type PlayerId,
} from '@coringa/engine';
import { act, P1, P2, setup, type Setup } from '@coringa/engine/testing';
import type { PlayerAction } from '@coringa/protocol';
import { TUTORIAL_SEED } from '@coringa/sim/tutorial';
import { describe, expect, it } from 'vitest';
import { equipAction, type EquipPick } from '../../src/model/equip.ts';
import { LocalRoom } from '../../src/model/local-room.ts';
import { legalFor } from '../../src/model/plays.ts';
import {
  acknowledgeHint,
  advanceHint,
  currentHint,
  NO_HINT,
  tutorialOver,
  type Hint,
  type HintFlow,
  type HintId,
  type Situation,
} from '../../src/model/tutorial.ts';

/** O que a tela junta do `state` e do rascunho, para P1. */
function situation(state: GameState, events: GameEvent[] = [], extra: Partial<Situation> = {}): Situation {
  const view = viewFor(state, P1);
  return { view, events: viewEvents(events, P1), legal: legalFor(view), draft: [], picked: null, confirmed: view.self.equipSubmitted, ...extra };
}

interface Options {
  events?: GameEvent[];
  seen?: readonly HintId[];
  draft?: EquipPick[];
  picked?: string;
  confirmed?: boolean;
}

/** A dica de P1 para o estado, com as que já passaram. */
function hintFor(state: GameState, { events = [], seen = [], ...extra }: Options = {}): Hint | null {
  const s = situation(state, events, extra);
  return currentHint(advanceHint({ ...NO_HINT, seen: new Set(seen) }, s), s);
}

/** Vez do oponente, nada de especial na mesa: nenhuma dica vale. */
const quiet = (extra: Setup = {}): GameState =>
  setup({ phase: { kind: 'ATTACK_MAIN', player: P2 }, p1: { attack: [5, 6] }, p2: { attack: [7] }, ...extra });

const equipRound = (extra: Setup = {}): GameState => setup({ roundKind: 'EQUIP', round: 2, phase: { kind: 'EQUIP' }, ...extra });

const over = (extra: Setup = {}): GameState =>
  setup({ phase: { kind: 'GAME_OVER', result: { kind: 'WIN', winner: P1, reason: 'HP' } }, ...extra });

const handId = (state: GameState, kind: string, who: PlayerId = P1): string =>
  state.players.find((p) => p.id === who)!.hand.find((c) => c.kind === kind)!.id;

/** As frases do primeiro ataque já vistas: sobra o que o teste quer ver. */
const ATTACKS: readonly HintId[] = ['attackHits', 'attackHeld', 'attackGuarded'];

describe('o Equipar, carta a carta', () => {
  const start = (): GameState => equipRound({ p1: { pending: [7, 10, 9] } });
  const pending = (state: GameState) => state.players[0]!.pending;

  it('a primeira carta vai ao Ataque; a seguinte, à Defesa: a fileira com menos cartas é a da vez', () => {
    const state = start();
    const [seven, ten, nine] = pending(state);
    expect(hintFor(state)).toMatchObject({ id: 'equip', text: 'Ponha o 7 no Ataque: toque na espada.', lit: { cards: [seven!.id], button: 'ATK' } });
    const one: EquipPick[] = [{ cardId: seven!.id, destination: 'ATK' }];
    expect(hintFor(state, { draft: one })).toMatchObject({ text: 'Agora o 10 na Defesa: toque no escudo.', lit: { cards: [ten!.id], button: 'DEF' } });
    // Quem não seguiu a sugestão não fica preso a ela: a conta é refeita com o que está na mesa.
    const own: EquipPick[] = [{ cardId: seven!.id, destination: 'DEF' }];
    expect(hintFor(state, { draft: own })).toMatchObject({ text: 'Ponha o 10 no Ataque: toque na espada.', lit: { button: 'ATK' } });
    const two: EquipPick[] = [...one, { cardId: ten!.id, destination: 'DEF' }];
    expect(hintFor(state, { draft: two })).toMatchObject({ text: 'Ponha o 9 no Ataque: toque na espada.', lit: { cards: [nine!.id] } });
  });

  it('a frase fala da carta que o jogador tocou, a mesma que o toque no destino põe', () => {
    const state = start();
    const nine = pending(state)[2]!.id;
    expect(hintFor(state, { picked: nine })).toMatchObject({ text: 'Ponha o 9 no Ataque: toque na espada.', lit: { cards: [nine] } });
    // Uma que já foi posta não conta: vale a primeira que falta.
    expect(hintFor(state, { picked: nine, draft: [{ cardId: nine, destination: 'ATK' }] })?.text).toBe('Agora o 7 na Defesa: toque no escudo.');
  });

  it('com tudo posto, o Confirmar; com a montagem enviada (inclusive em voo), nada', () => {
    const state = start();
    const draft = pending(state).map((card): EquipPick => ({ cardId: card.id, destination: 'ATK' }));
    expect(hintFor(state, { draft })).toMatchObject({ text: 'Confirme para revelar as cartas dos dois.', lit: { cards: [], button: 'EQUIP' } });
    expect(hintFor(state, { draft, confirmed: true })).toBeNull();
    const sent = act(equipRound({ p1: { pending: [4, 5, 6] }, p2: { pending: [7] } }), P1, { type: 'EQUIP', destinations: ['ATK', 'ATK', 'DEF'] }).state;
    expect(hintFor(sent)).toBeNull();
  });

  it('guia os dois Equipares do começo, e mais nenhum', () => {
    expect(hintFor(equipRound({ round: 1, p1: { pending: [4] } }))?.id).toBe('equip');
    expect(hintFor(equipRound({ round: 2, p1: { pending: [4] } }))?.id).toBe('equip');
    expect(hintFor(equipRound({ round: 4, p1: { pending: [4] } }))).toBeNull();
    // Fora do Equipar, as pendentes não contam.
    expect(hintFor(setup({ p1: { pending: [4] } }))?.id).not.toBe('equip');
  });

  it('não sugere pôr especial no Equipar do começo: o J fica para o turno de ataque, onde o total dobra à vista', () => {
    const state = equipRound({ config: { openingSpecials: true }, p1: { pending: [4], hand: ['J', 'K'] } });
    expect(hintFor(state)?.lit?.cards).toEqual([pending(state)[0]!.id]);
  });
});

describe('a escolha da ordem e a janela da Ressurreição', () => {
  it('a ordem é sua: atacar primeiro; do oponente, nada', () => {
    expect(hintFor(setup({ phase: { kind: 'ORDER_CHOICE', player: P1 } }))).toMatchObject({
      id: 'order',
      text: 'Ataque primeiro. Defender dobra a sua Defesa, mas você não ataca.',
      lit: { button: 'CHOOSE_ORDER', action: { type: 'CHOOSE_ORDER', first: true } },
    });
    expect(hintFor(setup({ phase: { kind: 'ORDER_CHOICE', player: P2 } }))).toBeNull();
  });

  it('a janela da Ressurreição é sua e você pode ressuscitar; a do oponente não tem dica', () => {
    const window = (player: PlayerId): GameState => {
      const s = setup({ phase: { kind: 'RESURRECTION', player, next: null }, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7] }, graveyard: [5] });
      s.players[0]!.resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
      return s;
    };
    expect(hintFor(window(P1))).toMatchObject({ id: 'resurrection', text: 'Traga uma carta do cemitério de volta antes do ataque.', lit: { button: 'RESURRECT' } });
    expect(hintFor(window(P2))).toBeNull();
  });
});

describe('os bônus na sua vez, com os números do motor', () => {
  it('J: "dobra" com o primeiro, "sobe" com mais de um', () => {
    const one = setup({ p1: { attack: [8, 9, 7], hand: ['J'] } });
    expect(hintFor(one)).toMatchObject({ id: 'playJ', text: 'Jogue o J: seu Ataque dobra, de 24 para 48.', lit: { cards: [handId(one, 'J')], button: 'PLAY_J' } });
    const second = setup({ p1: { attack: [8, 9, 7], hand: ['J'], attackBuffs: ['J'] } });
    expect(hintFor(second)?.text).toBe('Jogue o J: seu Ataque sobe de 48 para 72.');
  });

  it('Q: só depois do J, e só quando a Defesa sobe', () => {
    const both = setup({ p1: { attack: [5], defense: [10, 8], hand: ['Q', 'J'] } });
    expect(hintFor(both)?.id).toBe('playJ');
    expect(hintFor(both, { seen: ['playJ'] })).toMatchObject({ id: 'playQ', text: 'Jogue a Q: sua Defesa sobe de 18 para 36.' });
    // Com a fileira vazia não há o que dobrar.
    expect(hintFor(setup({ p1: { hand: ['J', 'Q'] } }))).toBeNull();
  });

  it('K: segura um golpe inteiro, um K por vez', () => {
    const state = setup({ p1: { hand: ['K', 'K'] } });
    expect(hintFor(state)).toMatchObject({ id: 'playK', text: 'Jogue o K: ele segura um golpe inteiro.', lit: { button: 'PLAY_K:1' } });
    expect(hintFor(state)?.lit?.cards).toHaveLength(1);
  });

  it('só pelo que as ações legais deixam jogar: limite de J atingido, vez do oponente', () => {
    expect(hintFor(setup({ config: { buffLimit: 1 }, p1: { attack: [5], hand: ['J'], attackBuffs: ['J'] } }), { seen: ATTACKS })).toBeNull();
    expect(hintFor(quiet({ p1: { attack: [5], hand: ['J', 'Q', 'K'] } }))).toBeNull();
  });

  it('o Selvagem jogável como J, Q ou A não vira "Jogue o J" nem "Use o A": a frase dele é outra', () => {
    const state = setup({ p1: { attack: [5], hand: ['W'] }, p2: { attack: [9], attackBuffs: ['J'] } });
    expect(hintFor(state, { seen: ATTACKS })).toEqual({ id: 'wild', text: 'O Selvagem vale como J, Q ou A.', lit: null });
  });
});

describe('o Atacar, pela prévia do motor', () => {
  it('passa: a conta inteira', () => {
    expect(hintFor(setup({ p1: { attack: [8, 9, 7], attackBuffs: ['J'] }, p2: { defense: [10] } }))).toMatchObject({
      id: 'attackHits',
      text: 'Ataque: 48 contra a Defesa 10 tira 38 de vida.',
      lit: { cards: [], button: 'DECLARE_ATTACK', action: { type: 'DECLARE_ATTACK' } },
    });
  });

  it('a Defesa segura; o K segura e quebra', () => {
    expect(hintFor(setup({ p1: { attack: [5] }, p2: { defense: [10] } }))).toMatchObject({
      id: 'attackHeld',
      text: 'A Defesa dele segura, mas com cartas no Ataque você precisa atacar.',
    });
    expect(hintFor(setup({ p1: { attack: [5] }, p2: { defense: [10], absoluteDefense: true } }))?.id).toBe('attackHeld');
    expect(hintFor(setup({ p1: { attack: [10] }, p2: { defense: [5], guard: 1 } }))).toMatchObject({
      id: 'attackGuarded',
      text: 'O K dele segura este golpe e quebra.',
    });
  });

  it('não com o Ataque vazio (só dá para passar a vez), nem na vez do oponente', () => {
    expect(hintFor(setup({ p1: { attack: [] } }))).toBeNull();
    expect(hintFor(quiet())).toBeNull();
  });
});

describe('o A: Roubo na sua vez, Armadilha na janela de reação', () => {
  it('o Roubo: a carta que mais tira vida, com o dano e a cura do motor', () => {
    const state = setup({ p1: { hand: ['A'], hp: 50 }, p2: { attack: [5, 9], defense: [7] } });
    const nine = state.players[1]!.attackRow[1]!.id;
    expect(hintFor(state)).toMatchObject({
      id: 'steal',
      text: 'Use o A para roubar o 9 dele: ele perde 9, você cura 9.',
      lit: { cards: [handId(state, 'A'), nine], button: 'STEAL:ATK', action: { type: 'STEAL', targetId: nine, row: 'ATK' } },
    });
    // Com os J dele, o dano é o da carta com o bônus da fileira de onde ela sai.
    const buffed = setup({ config: { stealBuffed: true }, p1: { hand: ['A'], hp: 50 }, p2: { attack: [9], attackBuffs: ['J'] } });
    expect(hintFor(buffed)?.text).toBe('Use o A para roubar o 9 dele: ele perde 18, você cura 18.');
  });

  it('com a vida cheia a frase não promete cura; quase cheia, diz o que entra de fato', () => {
    expect(hintFor(setup({ p1: { hand: ['A'] }, p2: { attack: [9] } }))?.text).toBe('Use o A para roubar o 9 dele: ele perde 9.');
    expect(hintFor(setup({ p1: { hand: ['A'], hp: 96 }, p2: { attack: [9] } }))?.text).toBe('Use o A para roubar o 9 dele: ele perde 9, você cura 4.');
  });

  it('o Roubo vai para a fileira com vaga: no Ataque cheio, a última carta sairia', () => {
    const full = setup().config.rowLimit;
    const atk = (count: number) => Array.from({ length: count }, (_, i) => ((i % 9) + 2) as never);
    const to = (p1: Setup['p1']) => hintFor(setup({ p1: { hand: ['A'], ...p1 }, p2: { attack: [9] } }))?.lit?.button;
    expect(to({ attack: atk(full - 1) })).toBe('STEAL:ATK');
    expect(to({ attack: atk(full) })).toBe('STEAL:DEF');
    expect(to({ attack: atk(full), defense: atk(full) })).toMatch(/^STEAL:/);
  });

  it('sem numérica do oponente, sem Roubo; na vez dele, nada', () => {
    expect(hintFor(setup({ p1: { hand: ['A'] } }))).toBeNull();
    expect(hintFor(quiet({ p1: { attack: [5], hand: ['A'] } }))).toBeNull();
  });

  it('o Roubo S+: com 2 A e um J ou uma Q dele', () => {
    expect(hintFor(setup({ p1: { hand: ['A', 'A'] }, p2: { attackBuffs: ['J'] } }))).toMatchObject({
      id: 'superSteal',
      text: 'Com 2 A, você rouba um J ou uma Q dele.',
      lit: { button: 'SUPER_STEAL', action: { type: 'SUPER_STEAL' } },
    });
    expect(hintFor(setup({ p1: { hand: ['A'] }, p2: { attackBuffs: ['J'] } }))).toBeNull();
  });

  it('a Armadilha contra o ataque: o J dele antes da Q e do K, com o nome do alvo', () => {
    const reaction = { kind: 'REACTION', responder: P1, trigger: 'ATTACK' } as const;
    const all = setup({ phase: reaction, p1: { hand: ['A'] }, p2: { attack: [5], attackBuffs: ['J'], defenseBuffs: ['Q'], guard: 1 } });
    expect(hintFor(all)).toMatchObject({
      id: 'trap',
      text: 'Ele vai atacar: use o A para destruir o J dele, ou passe.',
      lit: { cards: [handId(all, 'A'), all.players[1]!.attackBuffs[0]!.id], button: 'TRAP' },
    });
    expect(hintFor(setup({ phase: reaction, p1: { hand: ['A'] }, p2: { attack: [5], defenseBuffs: ['Q'], guard: 1 } }))?.text).toContain('destruir a Q dele');
    expect(hintFor(setup({ phase: reaction, p1: { hand: ['A'] }, p2: { attack: [5], guard: 1 } }))?.text).toContain('destruir o K dele');
  });

  it('a Armadilha contra o K que ele acabou de pôr', () => {
    const state = setup({ phase: { kind: 'REACTION', responder: P1, trigger: 'K_PLAYED' }, p1: { hand: ['A'] }, p2: { guard: 1 } });
    expect(hintFor(state)).toMatchObject({ id: 'trap', text: 'Ele pôs um K na Guarda: use o A para destruí-lo, ou passe.' });
    // Com J e Q dele na mesa, o que acende segue sendo o K da frase.
    const full = setup({ phase: { kind: 'REACTION', responder: P1, trigger: 'K_PLAYED' }, p1: { hand: ['A'] }, p2: { attackBuffs: ['J'], defenseBuffs: ['Q'], guard: 1 } });
    expect(hintFor(full)?.lit?.cards).toEqual([handId(full, 'A'), full.players[1]!.guard[0]!.id]);
  });

  it('a Armadilha: não sem A, sem alvo, contra a Defesa Absoluta, nem na resposta a um Reflect', () => {
    const reaction = { kind: 'REACTION', responder: P1, trigger: 'ATTACK' } as const;
    expect(hintFor(setup({ phase: reaction, p2: { attackBuffs: ['J'] } }))).toBeNull();
    expect(hintFor(setup({ phase: reaction, p1: { hand: ['A'] } }))).toBeNull();
    expect(hintFor(setup({ phase: reaction, p1: { hand: ['A'] }, p2: { attackBuffs: ['J'], absoluteDefense: true } }))).toBeNull();
    const reflectPlayed = { kind: 'REACTION', responder: P1, trigger: 'REFLECT_PLAYED' } as const;
    expect(hintFor(setup({ phase: reflectPlayed, p1: { hand: ['A'] }, p2: { attackBuffs: ['J'] } }))).toBeNull();
  });
});

describe('as combinações', () => {
  it('a Devastação: as cartas de verdade e a fileira', () => {
    const seen: HintId[] = ['playK', 'steal', ...ATTACKS];
    expect(hintFor(setup({ p1: { hand: ['K', 'A', 'J'] }, p2: { attack: [5] } }), { seen })).toMatchObject({
      id: 'devastation',
      text: 'K, A e J juntos esvaziam o Ataque dele.',
      lit: { button: 'DEVASTATE:ATK', action: { type: 'DEVASTATE', row: 'ATK' } },
    });
    expect(hintFor(setup({ p1: { hand: ['K', 'A', 'Q'] }, p2: { defense: [5] } }), { seen })?.text).toBe('K, A e Q juntos esvaziam a Defesa dele.');
    expect(hintFor(setup({ p1: { hand: ['K', 'A', 'W'] }, p2: { attack: [5] } }), { seen })?.text).toBe('K, A e Selvagem juntos esvaziam o Ataque dele.');
    expect(hintFor(setup({ p1: { hand: ['K', 'A', 'J'] } }), { seen })).toBeNull();
  });

  const attacked = (extra: Setup = {}): GameState =>
    setup({ phase: { kind: 'REACTION', responder: P1, trigger: 'ATTACK' }, turnOrder: [P2, P1], p1: { hand: ['K', 'J', 'Q'] }, p2: { attack: [5] }, ...extra });

  it('o Reflect, só na janela do ataque, com o Selvagem quando ele entra; vem antes da Armadilha, que aparece mais vezes', () => {
    expect(hintFor(attacked())).toMatchObject({ id: 'reflect', text: 'K, J e Q juntos devolvem o golpe para ele.', lit: { button: 'REFLECT', action: { type: 'REFLECT' } } });
    expect(hintFor(attacked({ p1: { hand: ['K', 'J', 'W'] } }))?.text).toBe('K, J e Selvagem juntos devolvem o golpe para ele.');
    expect(hintFor(attacked({ p1: { hand: ['K', 'J', 'Q', 'A'] }, p2: { attack: [5], attackBuffs: ['J'] } }))?.id).toBe('reflect');
    expect(hintFor(setup({ p1: { hand: ['K', 'J', 'Q'] } }), { seen: ['playK'] })).toBeNull();
    // Contra a Defesa Absoluta dele nada volta: a frase não promete.
    expect(hintFor(attacked({ p2: { attack: [5], absoluteDefense: true } }))).toBeNull();
  });

  it('o Reflect dele chega pelo evento; o seu não conta', () => {
    const reflectIds = (state: GameState, who: PlayerId) => ({ kId: handId(state, 'K', who), jId: handId(state, 'J', who), qId: handId(state, 'Q', who) });
    const mine = act(setup({ p2: { hand: ['K', 'J', 'Q'] }, p1: { attack: [5] } }), P1, { type: 'DECLARE_ATTACK' }).state;
    const theirs = act(mine, P2, { type: 'REFLECT', ...reflectIds(mine, P2) });
    expect(hintFor(theirs.state, { events: theirs.events })).toEqual({
      id: 'reflected',
      text: 'Ele jogou K, J e Q: o seu golpe volta para você.',
      lit: null,
    });
    expect(hintFor(theirs.state)).toBeNull();
    const own = act(attacked(), P1, { type: 'REFLECT', ...reflectIds(attacked(), P1) });
    expect(own.events.some((e) => e.type === 'ReflectPlayed')).toBe(true);
    expect(hintFor(own.state, { events: own.events })).toBeNull();
  });
});

describe('as que só contam o que aconteceu', () => {
  it('a primeira carta de cada fila: depois de um golpe que levou as duas; contra a Defesa vazia, não', () => {
    const blow = (defense: number[]) => {
      const state = setup({ config: { keepAttackOnEmptyDefense: true }, p1: { attack: [5, 6] }, p2: { attack: [4], defense: defense as never } });
      const declared = act(state, P1, { type: 'DECLARE_ATTACK' });
      if (declared.state.phase.kind !== 'REACTION') return declared;
      const passed = act(declared.state, P2, { type: 'PASS' });
      return { state: passed.state, events: [...declared.events, ...passed.events] };
    };
    const both = blow([3, 2]);
    expect(both.events.some((e) => e.type === 'DamageDealt')).toBe(true);
    expect(hintFor(both.state, { events: both.events })).toEqual({
      id: 'spent',
      text: 'A primeira carta de cada fila foi ao cemitério: é assim a cada golpe.',
      lit: null,
    });
    const empty = blow([]);
    expect(empty.events.some((e) => e.type === 'RowCardKept')).toBe(true);
    expect(hintFor(empty.state, { events: empty.events })).toBeNull();
  });

  it('a quadra, sua ou dele: o valor, e a Ressurreição só com alvo no cemitério', () => {
    const formed: GameEvent[] = [{ type: 'QuadFormed', player: P1, quad: { row: 'ATK', value: 9 } }];
    const bare = quiet({ p1: { attack: [9, 9, 9, 9] } });
    expect(hintFor(bare, { events: formed })?.text).toBe('Quatro cartas iguais na fileira: +9.');
    bare.players[0]!.resurrections = [{ row: 'ATK', value: 9, formedAtRound: bare.round }];
    expect(hintFor(bare, { events: formed })?.text).toBe('Quatro cartas iguais na fileira: +9 e uma Ressurreição.');
    const theirs = equipRound({ p1: { equipSubmitted: true }, p2: { pending: [5], attack: [5, 5, 5] } });
    const { state: next, events } = act(theirs, P2, { type: 'EQUIP', destinations: ['ATK'] });
    expect(events.some((e) => e.type === 'QuadFormed' && e.player === P2)).toBe(true);
    expect(hintFor(next, { events, seen: ['order'] })?.id).toBe('quad');
    // Só quando ela se forma: a quadra que já estava lá não chama a frase.
    expect(hintFor(quiet({ p1: { attack: [9, 9, 9, 9] } }))).toBeNull();
  });

  it('as especiais guardadas: a compra menor, a volta ao monte e a queimada, e só as suas', () => {
    const penalty = (player: PlayerId, kind: 'FEWER' | 'RETURN' | 'BURN', fewer = 0): GameEvent[] => [
      { type: 'HandLimitPenalty', player, penalty: kind, cards: kind === 'FEWER' ? [] : [{ id: 'k9', kind: 'K', suit: 'copas' }], fewer },
    ];
    const text = 'Cada especial guardada é uma carta a menos no próximo Equipar.';
    expect(hintFor(quiet(), { events: penalty(P1, 'FEWER', 2) })).toEqual({ id: 'heldSpecials', text, lit: null });
    expect(hintFor(quiet(), { events: penalty(P1, 'RETURN') })?.text).toBe(text);
    expect(hintFor(quiet(), { events: penalty(P1, 'BURN') })?.text).toBe(text);
    expect(hintFor(quiet(), { events: penalty(P2, 'FEWER', 2) })).toBeNull();
  });

  it('o limite da iniciativa (regra 10): o J ou a Q do turno já posto e outro na mão; sem a iniciativa, não', () => {
    const placed = (initiative: PlayerId, role: 'J' | 'Q'): GameState => {
      const s = setup({ initiative, p1: { hand: [role, role] } });
      s.turnBuffs = { J: role === 'J', Q: role === 'Q' };
      return s;
    };
    expect(hintFor(placed(P1, 'J'))).toEqual({ id: 'initiativeCap', text: 'Com a iniciativa, só 1 J e 1 Q por turno.', lit: null });
    expect(hintFor(placed(P1, 'Q'))?.id).toBe('initiativeCap');
    expect(hintFor(placed(P2, 'J'))).toBeNull();
  });

  it('o Selvagem: na sua vez; na do oponente, não', () => {
    expect(hintFor(setup({ p1: { hand: ['W'] } }))?.id).toBe('wild');
    expect(hintFor(quiet({ p1: { attack: [5], hand: ['W'] } }))).toBeNull();
  });
});

describe('o fluxo entre um `state` e o seguinte', () => {
  const advance = (flow: HintFlow, state: GameState, events: GameEvent[] = []) => advanceHint(flow, situation(state, events));
  const now = (flow: HintFlow, state: GameState, events: GameEvent[] = []) => currentHint(flow, situation(state, events))?.id ?? null;
  const attack = (hand: Setup['p1'] = {}): GameState => setup({ p1: { attack: [5], ...hand }, p2: { defense: [2] } });

  it('uma mesa quieta não tem dica', () => {
    expect(advance(NO_HINT, quiet())).toEqual(NO_HINT);
    expect(now(NO_HINT, quiet())).toBeNull();
  });

  it('a que pede jogada sai quando a jogada é feita, e não volta', () => {
    const before = attack({ hand: ['J'] });
    const flow = advance(NO_HINT, before);
    expect(now(flow, before)).toBe('playJ');
    const after = act(before, P1, { type: 'PLAY_J', cardId: handId(before, 'J') });
    const next = advance(flow, after.state, after.events);
    expect(next.seen).toEqual(new Set(['playJ']));
    expect(now(next, after.state, after.events)).toBe('attackHits');
    expect(now(advance(next, attack({ hand: ['J'] })), attack({ hand: ['J'] }))).not.toBe('playJ');
  });

  it('com 2 J (sem a iniciativa), a frase segue para o segundo, com a conta nova', () => {
    const before = setup({ initiative: P2, p1: { attack: [5], hand: ['J', 'J'] } });
    const flow = advance(NO_HINT, before);
    const after = act(before, P1, { type: 'PLAY_J', cardId: handId(before, 'J') });
    const next = advance(flow, after.state, after.events);
    expect(currentHint(next, situation(after.state))?.text).toBe('Jogue o J: seu Ataque sobe de 10 para 15.');
  });

  it('ignorar a sugestão não trava nada: a vez que passa leva a frase, e a próxima é a do estado novo', () => {
    const flow = advance(NO_HINT, attack({ hand: ['J', 'K'] }));
    expect(flow.asking).toBe('playJ');
    const passed = advance(flow, quiet());
    expect(passed.asking).toBeNull();
    expect(now(passed, quiet())).toBeNull();
    expect(now(advance(passed, attack({ hand: ['J', 'K'] })), attack({ hand: ['J', 'K'] }))).toBe('playK');
  });

  it('o K posto antes do J abre a resposta dele, e a frase do J volta com a vez', () => {
    const before = setup({ p1: { attack: [5], hand: ['J', 'K'] }, p2: { hand: ['A'], defense: [2] } });
    const flow = advance(NO_HINT, before);
    expect(flow.asking).toBe('playJ');
    const placed = act(before, P1, { type: 'PLAY_K', cardIds: [handId(before, 'K')] });
    expect(placed.state.phase).toMatchObject({ kind: 'REACTION', responder: P2, trigger: 'K_PLAYED' });
    const waiting = advance(flow, placed.state, placed.events);
    expect(now(waiting, placed.state)).toBeNull();
    const back = act(placed.state, P2, { type: 'PASS' });
    const next = advance(waiting, back.state, back.events);
    expect(now(next, back.state)).toBe('playJ');
    // A dica da própria jogada que abriu a resposta passou.
    const only = setup({ p1: { attack: [5], hand: ['K', 'K'] }, p2: { hand: ['A'], defense: [2] } });
    const asked = advance(NO_HINT, only);
    expect(asked.asking).toBe('playK');
    const played = act(only, P1, { type: 'PLAY_K', cardIds: [handId(only, 'K')] });
    expect(advance(asked, played.state, played.events).seen).toEqual(new Set(['playK']));
  });

  it('a do Equipar guia os dois do começo: não conta como vista ao confirmar o primeiro', () => {
    const first = advance(NO_HINT, equipRound({ round: 1, p1: { pending: [4] } }));
    const between = advance(first, equipRound({ round: 1, p1: { equipSubmitted: true } }));
    expect(between.seen.size).toBe(0);
    const second = equipRound({ round: 2, p1: { pending: [6] } });
    expect(now(advance(between, second), second)).toBe('equip');
  });

  it('a que só conta algo espera a vez dela atrás das que pedem jogada, com o texto de quando aconteceu, até o "Entendi"', () => {
    const quad: GameEvent[] = [{ type: 'QuadFormed', player: P2, quad: { row: 'ATK', value: 4 } }];
    const order = setup({ phase: { kind: 'ORDER_CHOICE', player: P1 } });
    const queued = advance(NO_HINT, order, quad);
    expect(now(queued, order, quad)).toBe('order');
    // O "Entendi" não existe na que pede jogada; a fila segue.
    const later = advance(queued, quiet());
    expect(currentHint(later, situation(quiet()))).toEqual({ id: 'quad', text: 'Quatro cartas iguais na fileira: +4.', lit: null });
    // O mesmo acontecimento de novo não entra duas vezes na fila.
    expect(advance(later, quiet(), quad).waiting).toHaveLength(1);
    const done = acknowledgeHint(later);
    expect(now(done, quiet())).toBeNull();
    expect(advance(done, quiet(), quad).waiting).toEqual([]);
    expect(acknowledgeHint(done)).toBe(done);
  });

  it('no fim da partida vale a do fim, que mora no painel de fim; depois dela, nem a revanche tem dica', () => {
    const ended = advance(advance(NO_HINT, attack({ hand: ['J', 'W'] })), over({ p1: { attack: [5, 5, 5, 5] } }));
    expect(ended.asking).toBe('end');
    expect(now(ended, over())).toBeNull();
    expect(tutorialOver(ended)).toBe(false);
    const rematch = equipRound({ round: 1, p1: { pending: [4] } });
    const again = advance(ended, rematch);
    expect(tutorialOver(again)).toBe(true);
    expect(now(again, rematch)).toBeNull();
    expect(advance(again, attack({ hand: ['J'] })).asking).toBeNull();
  });

  it('é pura: não muda a situação nem o fluxo recebidos', () => {
    const s = situation(setup({ p1: { attack: [5, 5, 5, 5], hand: ['K', 'J', 'Q', 'W'] } }), [{ type: 'QuadFormed', player: P2, quad: { row: 'ATK', value: 4 } }]);
    const flow = advanceHint(NO_HINT, s);
    const before = JSON.stringify([s, flow, [...flow.seen]]);
    expect(currentHint(flow, s)).toEqual(currentHint(flow, s));
    acknowledgeHint(flow);
    advanceHint(flow, s);
    expect(JSON.stringify([s, flow, [...flow.seen]])).toBe(before);
    expect(NO_HINT.seen.size).toBe(0);
  });
});

/** O relógio da mesa local: os timers do bot, na ordem. */
function fakeTimers() {
  let now = 1_000;
  let serial = 0;
  const pending = new Map<number, { at: number; run: () => void }>();
  return {
    now: () => now,
    setTimer: (run: () => void, ms: number) => {
      serial += 1;
      pending.set(serial, { at: now + ms, run });
      return serial;
    },
    clearTimer: (id: unknown) => void pending.delete(id as number),
    /** Dispara o próximo timer. */
    next: () => {
      const [id, timer] = [...pending].sort((a, b) => a[1].at - b[1].at)[0] ?? [];
      if (id === undefined || timer === undefined) throw new Error('nenhum timer: a mesa parou');
      pending.delete(id);
      now = Math.max(now, timer.at);
      timer.run();
    },
  };
}

describe('seguir o que acende, na partida do tutorial, contra o Fácil', () => {
  it('ensina uma coisa por vez, e o primeiro golpe tira vida exatamente como a frase diz', () => {
    const timers = fakeTimers();
    const room = new LocalRoom({ seed: TUTORIAL_SEED, level: 'facil', effects: false, now: timers.now, setTimer: timers.setTimer, clearTimer: timers.clearTimer });
    const shown: string[] = [];
    const blows: Extract<GameEvent, { type: 'DamageDealt' }>[] = [];
    let flow = NO_HINT;
    let seq = -1;
    room.connect();
    while (blows.length === 0) {
      const { view, events, seq: now } = room.state!;
      const base: Situation = { view, events, legal: legalFor(view), draft: [], picked: null, confirmed: view.self.equipSubmitted };
      if (now !== seq) {
        seq = now;
        flow = advanceHint(flow, base);
        blows.push(...events.flatMap((event) => (event.type === 'DamageDealt' ? [event] : [])));
        continue;
      }
      if (base.legal.length === 0) {
        timers.next();
        continue;
      }
      // Só o que acende: no Equipar, carta a carta até o Confirmar; no resto, a jogada da frase.
      const draft: EquipPick[] = [];
      let action: PlayerAction | null = null;
      while (action === null) {
        const hint = currentHint(flow, { ...base, draft });
        if (hint?.lit == null) throw new Error(`nada aceso em ${view.phase.kind} (rodada ${view.round})`);
        if (shown.at(-1) !== hint.text) shown.push(hint.text);
        if (hint.lit.button === 'EQUIP') action = equipAction(draft);
        else if (hint.id === 'equip') draft.push({ cardId: hint.lit.cards[0]!, destination: hint.lit.button as EquipPick['destination'] });
        else action = hint.lit.action!;
      }
      // No Equipar a lista legal só tem o tamanho da jogada; o motor confere a ordem das cartas.
      if (action.type !== 'EQUIP') expect(base.legal).toContainEqual(action);
      void room.act(action);
    }
    room.close();
    expect(shown).toEqual([
      'Ponha o 7 no Ataque: toque na espada.',
      'Agora o 10 na Defesa: toque no escudo.',
      'Ponha o 9 no Ataque: toque na espada.',
      'Agora o 5 na Defesa: toque no escudo.',
      'Confirme para revelar as cartas dos dois.',
      'Ponha o 4 no Ataque: toque na espada.',
      'Agora o 7 na Defesa: toque no escudo.',
      'Confirme para revelar as cartas dos dois.',
      'Ataque primeiro. Defender dobra a sua Defesa, mas você não ataca.',
      'Jogue o J: seu Ataque dobra, de 20 para 40.',
      'Use o A para roubar o 10 dele: ele perde 10.',
      'Ataque: 60 contra a Defesa 10 tira 50 de vida.',
    ]);
    expect(blows).toMatchObject([{ attacker: P1, attack: 60, defense: 10, damage: 50 }]);
  });
});
