import { describe, expect, it } from 'vitest';
import { applyAction, legalActions, makeConfig, viewFor, type Action, type GameState, type PlayerId } from '@coringa/engine';
// Builder de cenários do motor: monta estados reais sem inventar cartas.
import { P1, P2, setup, type PlayerSetup } from '@coringa/engine/testing';
import { GREEDY, greedyBot, prefersFirst, specialChoiceGain } from '../src/bots/greedy.ts';
import { reflectedDamage, resurrectionGain, superStealValue } from '../src/bots/eval.ts';
import { turtleBot } from '../src/bots/turtle.ts';
import type { Bot } from '../src/bots/types.ts';
import { runGame } from '../src/match.ts';
import { createRng } from '../src/rng.ts';

const decide = (bot: Bot, s: GameState, who: PlayerId = P1): Action => {
  const view = viewFor(s, who);
  return bot(view, legalActions(view), createRng('teste'));
};

describe('reflectedDamage (regra 7)', () => {
  it('ATK − DEF base de quem atacou, sem o ÷ 2; 0 no escudo da Defesa Absoluta', () => {
    // O exemplo da spec: ATK (8 + 6) × 2 = 28; DEF base 5 + 4 + 3 = 12.
    const s = setup({ p1: { attack: [8, 6], attackBuffs: ['J'], defense: [5, 4, 3], defenseBuffs: ['Q', 'Q'] } });
    expect(reflectedDamage(viewFor(s, P1).self, s.config)).toBe(16);
    const shielded = setup({ p1: { attack: [8, 6], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true } });
    expect(reflectedDamage(viewFor(shielded, P1).self, shielded.config)).toBe(0);
  });

  it('regras 16: 1 K segura o dano devolvido, salvo no Ataque Absoluto', () => {
    const config = { reflectBreaksDefenseBuffs: true };
    const guarded = setup({ config, p1: { attack: [8, 6], attackBuffs: ['J'], defense: [5, 4, 3], guard: 1 } });
    expect(reflectedDamage(viewFor(guarded, P1).self, guarded.config)).toBe(0);
    const bare = setup({ config, p1: { attack: [8, 6], attackBuffs: ['J'], defense: [5, 4, 3] } });
    expect(reflectedDamage(viewFor(bare, P1).self, bare.config)).toBe(16);
    // ATK (10 + 10) × 5 = 100 contra a DEF base 5: o Absoluto fura o K e volta 95.
    const absolute = setup({ config, p1: { attack: [10, 10], attackBuffs: ['J', 'J', 'J', 'J'], defense: [5], guard: 1 } });
    expect(reflectedDamage(viewFor(absolute, P1).self, absolute.config)).toBe(95);
  });
});

describe('greedy no Equipar do começo (regras 26)', () => {
  const equip = (hand: PlayerSetup['hand'], theirs: PlayerSetup = {}, mine: PlayerSetup = {}) => {
    const s = setup({ round: 2, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { hand, attack: [9, 8], defense: [2], pending: [5], ...mine }, p2: { pending: [3], ...theirs } });
    const action = decide(greedyBot, s);
    if (action.type !== 'EQUIP') throw new Error(action.type);
    // O papel com que cada especial entra: o tipo da carta ou, no Selvagem, `W` e o papel.
    return (action.specials ?? []).map((x) => (typeof x === 'string' ? s.players[0].hand.find((c) => c.id === x)!.kind : `W${x.wildAs}`)).toSorted();
  };

  it('equipa o Selvagem no papel que vale mais na mesa', () => {
    // Ataque forte contra Defesa curta: o J. Fileiras só de Defesa contra um Ataque grande: a Q.
    expect(equip(['W'], { defense: [4] })).toEqual(['WJ']);
    expect(equip(['W'], { attack: [10, 10, 9] }, { attack: [], defense: [9, 8], pending: [] })).toEqual(['WQ']);
  });

  it('o Selvagem só ocupa a vaga que o J ou a Q da mão deixam: com os dois, ele fica', () => {
    expect(equip(['J', 'Q', 'K', 'W'], { defense: [4] })).toEqual(['J', 'K', 'Q']);
    expect(equip(['J', 'W'], { defense: [4] })).toEqual(['J', 'WQ']);
    expect(equip(['W', 'W'], { defense: [4] })).toEqual(['WJ', 'WQ']);
  });
});

describe('greedy', () => {
  it('usa a Compra extra antes de tudo e põe a numérica onde a mesa ganha mais', () => {
    const s = setup({ initiative: P2, p1: { attack: [7, 7, 7], attackBuffs: ['J', 'J'], defense: [2] } });
    s.players[0]!.extraDraws = [{ row: 'ATK', value: 7 }];
    const nine = s.deck.findIndex((c) => c.kind === 'NUM' && c.value === 9);
    s.deck.unshift(...s.deck.splice(nine, 1));
    const action = decide(greedyBot, s);
    expect(action).toEqual({ type: 'EXTRA_DRAW' });
    const bought = applyAction(s, P1, action);
    if (!bought.ok) throw new Error(bought.error.message);
    // 9 × 3 no Ataque contra 9 na Defesa.
    expect(decide(greedyBot, bought.state)).toEqual({ type: 'PLACE_EXTRA', row: 'ATK' });
  });

  it('com as duas fileiras cheias, troca a última só se a mesa melhora; senão descarta a comprada (regras 29)', () => {
    const choose = (value: number) => {
      const s = setup({ initiative: P2, p1: { attack: [7, 7, 7, 2, 3, 4, 9], defense: [2, 3, 4, 6, 8, 9, 6] }, p2: { attack: [5], defense: [5] } });
      const card = s.deck.splice(s.deck.findIndex((c) => c.kind === 'NUM' && c.value === value), 1)[0]!;
      s.phase = { kind: 'LUCK_SLOT', player: P1, card, resume: s.phase, source: 'EXTRA_DRAW' };
      return decide(greedyBot, s);
    };
    // O caso do autor: um 4 no lugar de um 9 ou de um 6.
    expect(choose(4)).toEqual({ type: 'DISCARD_EXTRA' });
    expect(choose(10)).toMatchObject({ type: 'PLACE_EXTRA' });
  });

  it('na janela da Compra extra (regras 24), compra sempre', () => {
    const s = setup({ round: 4, roundKind: 'EQUIP', phase: { kind: 'EXTRA_DRAW', player: P1 }, initiative: P2, p1: { attack: [7, 7, 7] } });
    s.players[0]!.extraDraws = [{ row: 'ATK', value: 7 }];
    for (const bot of [greedyBot, turtleBot]) expect(decide(bot, s)).toEqual({ type: 'EXTRA_DRAW' });
  });

  it('usa a fusão para recuperar o Mausoléu e depois recolher o K que completa Exódia', () => {
    const s = setup({ config: { resurrectSameTurn: true }, p1: { hand: ['A', 'A', 'A'], guard: 3 }, graveyard: ['K'] });
    const action = decide(greedyBot, s);
    expect(action.type).toBe('FUSE_ACES');
    const fused = applyAction(s, P1, action);
    if (!fused.ok) throw new Error(fused.error.message);
    const collect = decide(greedyBot, fused.state);
    expect(collect.type === 'RESURRECT_PLUS' && collect.special.cardId).toBe(s.graveyard[0].id);
  });

  it('a janela do dono recolhe numérica e especial em vez de desperdiçar a S+', () => {
    const s = setup({
      config: { resurrectSameTurn: true },
      phase: { kind: 'RESURRECTION', player: P1, next: null },
      roundKind: 'EQUIP',
      graveyard: [8, 'Q'],
    });
    s.mausoleum = { permanentOwner: P1 };
    s.players[0].resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
    const action = decide(greedyBot, s);
    expect(action.type).toBe('RESURRECT_PLUS');
    expect(action.type === 'RESURRECT_PLUS' && action.numeric?.cardId).toBe(s.graveyard[0].id);
  });

  it('turtle na frente conserva o Ataque vazio ao escolher a coleta dupla', () => {
    const s = setup({
      config: { resurrectSameTurn: true },
      phase: { kind: 'RESURRECTION', player: P1, next: null },
      roundKind: 'EQUIP',
      p1: { hp: 90 },
      p2: { hp: 50 },
      graveyard: [8, 'Q'],
    });
    s.mausoleum = { permanentOwner: P1 };
    s.players[0].resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
    for (let i = 0; i < 12; i += 1) {
      const view = viewFor(s, P1);
      const action = turtleBot(view, legalActions(view), createRng(`turtle-mausoleu-${i}`));
      expect(action.type).toBe('RESURRECT_PLUS');
      expect(action.type === 'RESURRECT_PLUS' && action.numeric?.row).toBe('DEF');
    }
  });
  it('turtle na frente também evita Roubo para Ataque com Ás recolhido', () => {
    const s = setup({
      config: { resurrectSameTurn: true },
      phase: { kind: 'RESURRECTION', player: P1, next: null },
      roundKind: 'EQUIP',
      p1: { hp: 90 },
      p2: { hp: 50, attack: [10] },
      graveyard: [8, 'A'],
    });
    s.mausoleum = { permanentOwner: P1 };
    s.players[0].resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
    for (let i = 0; i < 12; i += 1) {
      const view = viewFor(s, P1);
      const action = turtleBot(view, legalActions(view), createRng(`turtle-as-coletado-${i}`));
      expect(action.type).toBe('RESURRECT_PLUS');
      expect(action.type === 'RESURRECT_PLUS' && action.special.aceAction).toMatchObject({ type: 'STEAL', row: 'DEF' });
    }
  });
  it('só joga ações legais e a partida termina (20 partidas)', () => {
    const checked: Bot = (view, legal, rng) => {
      const action = greedyBot(view, legal, rng);
      expect(legal).toContainEqual(action);
      return action;
    };
    for (let i = 0; i < 20; i += 1) {
      expect(runGame({ config: makeConfig(), seed: `legal-greedy-${i}`, bots: [checked, checked] }).result).not.toBeNull();
    }
  });

  it('completa a Exódia jogando todos os K de uma vez', () => {
    const s = setup({ p1: { hand: ['K', 'K'], guard: 2, attack: [5] } });
    const action = decide(greedyBot, s);
    expect(action.type).toBe('PLAY_K');
    expect(action.type === 'PLAY_K' && action.cardIds).toHaveLength(2);
  });

  it('quebra um K com A na janela da jogada que completaria a Exódia', () => {
    const s = setup({
      p1: { hand: ['A'] },
      p2: { guard: 4 },
      phase: { kind: 'REACTION', responder: P1, trigger: 'K_PLAYED' },
    });
    const action = decide(greedyBot, s);
    expect(action.type).toBe('TRAP');
  });

  it('com o oponente a 2 K da Exódia, o A vai num K da Guarda dele, e não num Roubo gordo (decisoes.md 2026-11-16 (4))', () => {
    const s = setup({ p1: { hand: ['A'], hp: 300 }, p2: { guard: 2, attack: [10, 4], attackBuffs: ['J', 'J', 'J'] } });
    const action = decide(greedyBot, s);
    expect(action.type).toBe('TRAP');
    expect(action.type === 'TRAP' && s.players[1].guard.some((k) => k.id === action.targetId)).toBe(true);
    // Longe da Exódia (1 K), o Roubo de 40 segue valendo mais.
    const far = setup({ p1: { hand: ['A'], hp: 300 }, p2: { guard: 1, attack: [10, 4], attackBuffs: ['J', 'J', 'J'] } });
    expect(decide(greedyBot, far).type).toBe('STEAL');
  });

  it('na janela do K jogado, quebra um K quando o oponente fica a 2 da Exódia', () => {
    const s = setup({ p1: { hand: ['A'] }, p2: { guard: 2 }, phase: { kind: 'REACTION', responder: P1, trigger: 'K_PLAYED' } });
    expect(decide(greedyBot, s).type).toBe('TRAP');
    expect(GREEDY.exodiaWatch).toBe(2);
  });

  it('no Equipar, manda a numérica para a fileira que mais rende (J no Ataque → Ataque; 2 Q na Defesa → Defesa)', () => {
    const opponent: PlayerSetup = { attack: [10, 10], attackBuffs: ['J'] };
    const base = { phase: { kind: 'EQUIP' } as const, roundKind: 'EQUIP' as const, p2: opponent };
    const comJ = setup({ ...base, p1: { pending: [9], attack: [2], attackBuffs: ['J'] } });
    expect(decide(greedyBot, comJ)).toEqual({ type: 'EQUIP', destinations: ['ATK'] });
    const comQ = setup({ ...base, p1: { pending: [9], defense: [2], defenseBuffs: ['Q', 'Q'] } });
    expect(decide(greedyBot, comQ)).toEqual({ type: 'EQUIP', destinations: ['DEF'] });
  });

  it('na fase principal não há Reflect; na reação a um ataque forte, responde com ele', () => {
    const main = setup({ p1: { hand: ['K', 'J', 'Q'], attack: [2] }, p2: { attack: [10, 10, 10], attackBuffs: ['J', 'J'] } });
    expect(decide(greedyBot, main).type).not.toBe('REFLECT');
    const attacked = setup({
      p1: { hand: ['K', 'J', 'Q'], defense: [2] },
      p2: { attack: [10, 10, 10], attackBuffs: ['J', 'J'] },
      phase: { kind: 'REACTION', responder: P1, trigger: 'ATTACK' },
      turnOrder: [P2, P1],
    });
    expect(decide(greedyBot, attacked).type).toBe('REFLECT');
  });

  it('rouba a numérica que mais vale (mesa + dano) quando não há alvo melhor para a Armadilha', () => {
    const s = setup({ p1: { hand: ['A'], attack: [2], defense: [3] }, p2: { attack: [10, 2], defense: [4] } });
    const ten = s.players[1].attackRow[0]!;
    ten.suit = 'espadas';
    const action = decide(greedyBot, s);
    expect(action).toMatchObject({ type: 'STEAL', targetId: ten.id });
  });

  it('lança a Devastação quando esvaziar a fileira do oponente muda a mesa; numa fileira fraca, não', () => {
    const strong = setup({ p1: { hand: ['K', 'A', 'J'], attack: [2], defense: [3] }, p2: { attack: [10, 10, 10], attackBuffs: ['J'] } });
    expect(decide(greedyBot, strong)).toMatchObject({ type: 'DEVASTATE', row: 'ATK' });
    const weak = setup({ p1: { hand: ['K', 'A', 'J'], attack: [2], defense: [9] }, p2: { attack: [2] } });
    expect(decide(greedyBot, weak).type).not.toBe('DEVASTATE');
  });

  it('responde à Devastação com Reflect quando a fileira vale; numa fileira que não pesa, passa', () => {
    const valuable = setup({
      p1: { hand: ['K', 'J', 'Q'], attack: [10, 10, 10], attackBuffs: ['J'] },
      p2: { attack: [2], defense: [2] },
    });
    const at = (s: typeof valuable, row: 'ATK' | 'DEF') => {
      s.phase = { kind: 'REACTION', responder: P1, trigger: 'DEVASTATION', devastation: { player: P2, row, k: s.players[1].guard[0]!, a: s.players[1].guard[0]!, x: s.players[1].guard[0]! } };
      return s;
    };
    const withGuard = (s: typeof valuable) => {
      s.players[1].guard = [s.players[0].hand[0]!];
      return s;
    };
    expect(decide(greedyBot, at(withGuard(valuable), 'ATK')).type).toBe('REFLECT');
    const cheap = setup({ p1: { hand: ['K', 'J', 'Q'], defense: [2] }, p2: { attack: [2] } });
    expect(decide(greedyBot, at(withGuard(cheap), 'DEF')).type).toBe('PASS');
  });

  it('refletido num golpe que doeria, responde com outro Reflect; num golpe fraco, passa', () => {
    const strong = setup({
      p1: { hand: ['K', 'J', 'Q'], attack: [10, 10, 10], attackBuffs: ['J', 'J'] },
      p2: { reflect: true },
      phase: { kind: 'REACTION', responder: P1, trigger: 'REFLECT_PLAYED' },
    });
    expect(decide(greedyBot, strong).type).toBe('CANCEL_REFLECT');
    const weak = setup({
      p1: { hand: ['K', 'J', 'Q'], attack: [2], defense: [10] },
      p2: { reflect: true },
      phase: { kind: 'REACTION', responder: P1, trigger: 'REFLECT_PLAYED' },
    });
    expect(decide(greedyBot, weak).type).toBe('PASS');
  });

  it('sacrifica J quando o J do oponente vale mais que o próprio', () => {
    const s = setup({ p1: { hand: ['J'], attack: [2] }, p2: { attack: [10, 9, 8], attackBuffs: ['J'] } });
    expect(decide(greedyBot, s).type).toBe('SACRIFICE');
  });

  it('na reação a um ataque, usa A no J que mais reduz o dano', () => {
    const s = setup({
      p1: { hand: ['A'], defense: [10] },
      p2: { attack: [10, 10], attackBuffs: ['J'] },
      phase: { kind: 'REACTION', responder: P1, trigger: 'ATTACK' },
      turnOrder: [P2, P1],
    });
    const view = viewFor(s, P1);
    const action = decide(greedyBot, s);
    expect(action.type).toBe('TRAP');
    expect(action.type === 'TRAP' && view.opponent.attackBuffs.map((c) => c.id)).toContain(action.type === 'TRAP' && action.targetId);
    expect(GREEDY.trapReaction).toBe(10);
  });

  it('passa na reação quando a Armadilha evitaria pouco dano', () => {
    const s = setup({
      p1: { hand: ['A'], defense: [10] },
      p2: { attack: [3, 2], attackBuffs: ['J'] },
      phase: { kind: 'REACTION', responder: P1, trigger: 'ATTACK' },
      turnOrder: [P2, P1],
    });
    expect(decide(greedyBot, s)).toEqual({ type: 'PASS' });
  });

  it('Escolha da ordem: 1º com dano letal; 2º quando à frente sem letal; 1º quando atrás', () => {
    const order = { phase: { kind: 'ORDER_CHOICE', player: P1 } as const };
    expect(prefersFirst(viewFor(setup({ ...order, p1: { attack: [10, 10] }, p2: { hp: 15 } }), P1))).toBe(true);
    expect(prefersFirst(viewFor(setup({ ...order, p1: { hp: 90, attack: [2] }, p2: { hp: 80 } }), P1))).toBe(false);
    expect(prefersFirst(viewFor(setup({ ...order, p1: { hp: 50, attack: [2] }, p2: { hp: 80 } }), P1))).toBe(true);
  });

  it('com Defender (regras 16): defende só com o Ataque vazio ou sem dano; senão ataca primeiro', () => {
    const order = { config: { defendChoice: true }, phase: { kind: 'ORDER_CHOICE', player: P1 } as const, initiative: P1 };
    // Ataque vazio.
    expect(decide(greedyBot, setup({ ...order, p2: { defense: [5] } }))).toEqual({ type: 'DEFEND' });
    // ATK 5 contra DEF 10: não passa.
    expect(decide(greedyBot, setup({ ...order, p1: { attack: [5] }, p2: { defense: [10] } }))).toEqual({ type: 'DEFEND' });
    // ATK 10 contra DEF 5, mesmo com K na Guarda do oponente e à frente na vida: ataca primeiro.
    expect(decide(greedyBot, setup({ ...order, p1: { attack: [10] }, p2: { hp: 50, defense: [5], guard: 1 } }))).toEqual({
      type: 'CHOOSE_ORDER',
      first: true,
    });
  });

  it('é determinístico para a mesma semente de bot', () => {
    const a = runGame({ config: makeConfig(), seed: 'det', bots: [greedyBot, greedyBot] });
    const b = runGame({ config: makeConfig(), seed: 'det', bots: [greedyBot, greedyBot] });
    expect(b.finalState).toEqual(a.finalState);
  });
});


describe('greedy no Slot da Sorte', () => {
  it('greedy escolhe a melhor jogada do Ás sorteado', () => {
    const s = setup({
      config: { luckSlot: true },
      phase: { kind: 'LUCK_SLOT', player: P1, card: { id: 'slot-as', kind: 'A', suit: 'espadas' }, resume: { kind: 'ATTACK_MAIN', player: P1 } },
      p1: { hp: 90 },
      p2: { hp: 90, attack: [9, 8], defense: [2], attackBuffs: ['J'], defenseBuffs: ['Q'] },
    });
    const view = viewFor(s, P1);
    const legal = legalActions(view);
    expect(legal.length).toBeGreaterThan(1);
    const card = { id: 'slot-as', kind: 'A' as const, suit: 'espadas' as const };
    const value = (a: Action) => (a.type === 'USE_LUCK_SPECIAL' ? specialChoiceGain(view, new Map([[card.id, card]]), a.special) : -1);
    const top = Math.max(...legal.map(value));
    // Há mais de uma jogada de valor diferente: sortear uma ao acaso erraria em alguma das sementes.
    expect(new Set(legal.map(value)).size).toBeGreaterThan(1);
    for (let i = 0; i < 12; i += 1) {
      const action = greedyBot(view, legal, createRng(`slot-as-${i}`));
      expect(action.type).toBe('USE_LUCK_SPECIAL');
      expect(value(action)).toBe(top);
    }
  });
});

describe('greedy com a carta a mais (regras 27)', () => {
  const mine: PlayerSetup = { attack: [10, 8], defense: [6], attackBuffs: ['J', 'J', 'J', 'J'], absoluteSpent: true };

  it('gasta o J da mão para romper K ou escudo, e o guarda quando o Roubo de vida já daria o mesmo dano e ainda cura', () => {
    const play = (p2: PlayerSetup) => decide(greedyBot, setup({ p1: { ...mine, hand: ['J'] }, p2: { defense: [5], hp: 90, ...p2 }, config: { hp: 500 } })).type;
    expect(play({ hp: 400, guard: 2 })).toBe('PLAY_J');
    expect(play({ hp: 400, defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true })).toBe('PLAY_J');
    expect(play({ hp: 400 })).toBe('DECLARE_ATTACK');
  });

  it('gasta a Q da mão só quando o escudo seguraria dano', () => {
    const play = (attack: PlayerSetup['attack']) =>
      decide(greedyBot, setup({ config: { hp: 500 }, p1: { attack: [4], defense: [2], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], hand: ['Q'] }, p2: { attack, defense: [9] } })).type;
    expect(play([10, 9, 8])).toBe('PLAY_Q');
    expect(play([2])).toBe('DECLARE_ATTACK');
  });

  it('do Slot: reativa contra K, sacrifica se houver alvo melhor, e descarta quando nada ajuda', () => {
    const card = { id: 'slot-j', kind: 'J' as const, suit: 'espadas' as const };
    const pick = (p2: PlayerSetup) => {
      const s = setup({ config: { hp: 500 }, phase: { kind: 'LUCK_SLOT', player: P1, card, resume: { kind: 'ATTACK_MAIN', player: P1 } }, p1: mine, p2: { hp: 400, defense: [5], ...p2 } });
      const action = decide(greedyBot, s);
      return action.type === 'USE_LUCK_SPECIAL' ? (action.special.buffAction?.type ?? 'REATIVAR') : action.type;
    };
    expect(pick({ guard: 2 })).toBe('REATIVAR');
    expect(pick({})).toBe('DISCARD');
    expect(pick({ attack: [10, 9], attackBuffs: ['J'] })).toBe('SACRIFICE');
  });
});

describe('greedy: descarte do limite de especiais (CHOOSE, E3)', () => {
  it('descarta primeiro o J ou o Q sem lugar, depois Q, J, A, Selvagem e K', () => {
    const s = setup({
      config: { specialLimit: { max: 4, penalty: 'CHOOSE' } },
      round: 4,
      roundKind: 'EQUIP',
      phase: { kind: 'EQUIP' },
      p1: { hand: ['K', 'W', 'A', 'J', 'Q', 'J'], attackBuffs: ['J', 'J', 'J', 'J'], pending: [5] },
    });
    const action = decide(greedyBot, s);
    expect(action.type).toBe('DISCARD');
    const kinds = action.type === 'DISCARD' ? action.cardIds.map((id) => s.players[0].hand.find((c) => c.id === id)!.kind) : [];
    // Os J não têm lugar (4 J nos buffs): saem os dois.
    expect(kinds).toEqual(['J', 'J']);
  });
});

describe('greedy na Ressurreição da quadra (ponto 16)', () => {
  const token = { row: 'ATK' as const, value: 7 as const, formedAtRound: 3 };
  const window = { kind: 'RESURRECTION' as const, player: P1, next: null };
  const withToken = (s: GameState): GameState => {
    s.players[0].resurrections = [token];
    return s;
  };

  it('na janela, ressuscita a opção que mais melhora a mesa', () => {
    const s = withToken(setup({ phase: window, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7], defense: [2] }, p2: { attack: [9, 9] }, graveyard: [3, 10] }));
    const action = decide(greedyBot, s);
    expect(action).toMatchObject({ type: 'RESURRECT', cardId: s.graveyard[1].id });
  });

  it('na janela, com só trocas que pioram a mesa, guarda (PASS)', () => {
    const s = withToken(
      setup({ phase: window, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7, 8, 9, 10], defense: [9, 10, 8, 9, 10, 8, 10] }, graveyard: [2] }),
    );
    expect(decide(greedyBot, s)).toEqual({ type: 'PASS' });
  });

  it('na fase principal, a troca que piora não é feita: o greedy segue (ataca)', () => {
    const s = withToken(setup({ p1: { attack: [7, 7, 7, 7, 8, 9, 10], defense: [9, 10, 8, 9, 10, 8, 10] }, graveyard: [2] }));
    expect(decide(greedyBot, s)).toEqual({ type: 'DECLARE_ATTACK' });
  });

  it('na fase principal, com vaga, continua ressuscitando sempre', () => {
    const s = withToken(setup({ p1: { attack: [7, 7, 7, 7] }, graveyard: [2] }));
    expect(decide(greedyBot, s).type).toBe('RESURRECT');
  });

  it('avalia a troca como troca: a fileira fica com o mesmo tamanho (a última sai)', () => {
    // A última da Defesa é um 2 e o cemitério tem um 10: a troca melhora a Defesa em 8, não em 10.
    const s = withToken(setup({ p1: { attack: [7, 7, 7, 7, 3, 4, 5], defense: [3, 4, 5, 6, 8, 9, 2] }, graveyard: [10] }));
    const view = viewFor(s, P1);
    const action = legalActions(view).find((a) => a.type === 'RESURRECT' && a.row === 'DEF');
    if (action?.type !== 'RESURRECT') throw new Error('sem a troca na Defesa');
    expect(resurrectionGain(view, action)[1]).toBe(8);
  });

  it('o turtle na frente não ressuscita no Ataque na janela', () => {
    const s = withToken(setup({ phase: window, roundKind: 'EQUIP', p1: { hp: 90, attack: [7, 7, 7, 7] }, p2: { hp: 50 }, graveyard: [10] }));
    const action = decide(turtleBot, s);
    expect(action.type === 'RESURRECT' ? action.row : 'PASS').not.toBe('ATK');
  });
});

describe('Roubo S+ (spec 2026-12-03-roubo-s-mais §9)', () => {
  const superOf = (s: GameState, role: 'J' | 'Q' = 'J') => {
    const view = viewFor(s, P1);
    const zone = role === 'J' ? view.opponent.attackBuffs : view.opponent.defenseBuffs;
    const action = legalActions(view).find((a) => a.type === 'SUPER_STEAL' && zone.some((c) => c.id === a.targetId));
    if (action?.type !== 'SUPER_STEAL') throw new Error('sem Roubo S+ na lista');
    return { view, action };
  };

  it('roubar o 4º J dele (o Ataque Absoluto se desfaz) vale mais que roubar um J com ele em 2', () => {
    const four = superOf(setup({ p1: { hand: ['A', 'A'], attack: [5] }, p2: { attack: [6], attackBuffs: ['J', 'J', 'J', 'J'] } }));
    const two = superOf(setup({ p1: { hand: ['A', 'A'], attack: [5] }, p2: { attack: [6], attackBuffs: ['J', 'J'] } }));
    expect(superStealValue(four.view, four.action)).toBeGreaterThan(superStealValue(two.view, two.action));
  });

  it('a 4ª Q que liga o seu escudo vale mais que uma Q sem escudo', () => {
    const shield = superOf(setup({ p1: { hand: ['A', 'A'], defense: [3], defenseBuffs: ['Q', 'Q', 'Q'] }, p2: { attack: [9], attackBuffs: ['J', 'J'], defenseBuffs: ['Q'] } }), 'Q');
    const plain = superOf(setup({ p1: { hand: ['A', 'A'], defense: [3], defenseBuffs: ['Q'] }, p2: { attack: [9], attackBuffs: ['J', 'J'], defenseBuffs: ['Q'] } }), 'Q');
    expect(superStealValue(shield.view, shield.action)).toBeGreaterThan(superStealValue(plain.view, plain.action));
  });

  it(`o greedy joga o Roubo S+ quando ele vale ≥ ${GREEDY.superSteal} e mais que a Armadilha e o Roubo`, () => {
    expect(GREEDY.superSteal).toBe(24);
    const s = setup({ p1: { hand: ['A', 'A'], attack: [10, 10] }, p2: { attackBuffs: ['J', 'J', 'J', 'J'] } });
    expect(decide(greedyBot, s).type).toBe('SUPER_STEAL');
  });

  it('abaixo do limiar, guarda os Ases', () => {
    const s = setup({ p1: { hand: ['A', 'A'] }, p2: { attackBuffs: ['J'] } });
    expect(decide(greedyBot, s).type).not.toBe('SUPER_STEAL');
  });
});
