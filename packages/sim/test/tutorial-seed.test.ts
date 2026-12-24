import { applyAction, createGame, DEFAULT_CONFIG, legalActions, viewFor } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { meetsTutorialCriterion, TUTORIAL_SEED, tutorialDeal, tutorialSeedAt, type TutorialDeal } from '../src/tutorial-seed.ts';

const GOOD: TutorialDeal = { numericsInEquip1: 4, handInEquip2: ['A', 'J'], botSpecialsInEquip1: 1, initiativeIsMine: true };

/** O que `p1` recebe no 2º Equipar em cada jogada legal do bot no 1º. */
function secondDeals(seed: string): Set<string> {
  const created = createGame(DEFAULT_CONFIG, seed, ['p1', 'p2']);
  if (!created.ok) throw new Error(created.error.message);
  const deals = new Set<string>();
  for (const equip of legalActions(viewFor(created.state, 'p2'))) {
    const bot = applyAction(created.state, 'p2', equip);
    if (!bot.ok) throw new Error(bot.error.message);
    const second = applyAction(bot.state, 'system', { type: 'TIMEOUT' });
    if (!second.ok) throw new Error(second.error.message);
    const me = second.state.players.find((p) => p.id === 'p1')!;
    deals.add([...me.pending, ...me.hand].map((card) => card.id).sort().join());
  }
  return deals;
}

describe('a semente do tutorial', () => {
  it('o 1º Equipar só com numéricas, o J e o A no 2º, e a iniciativa com o jogador', () => {
    expect(tutorialDeal(TUTORIAL_SEED)).toEqual(GOOD);
    expect(meetsTutorialCriterion(tutorialDeal(TUTORIAL_SEED))).toBe(true);
  });

  it('é a de menor índice em tutorial-0, tutorial-1, … que passa no critério', () => {
    const index = Number(TUTORIAL_SEED.replace('tutorial-', ''));
    expect(TUTORIAL_SEED).toBe(tutorialSeedAt(index));
    for (let i = 0; i < index; i += 1) {
      expect(meetsTutorialCriterion(tutorialDeal(tutorialSeedAt(i))), tutorialSeedAt(i)).toBe(false);
    }
  });

  it('as cartas do 2º Equipar são as mesmas, qualquer que seja a jogada do bot no 1º', () => {
    expect(secondDeals(TUTORIAL_SEED).size).toBe(1);
    // Com duas especiais na mão do bot, elas mudam: é o que o critério recusa.
    expect(tutorialDeal('tutorial-8').botSpecialsInEquip1).toBe(2);
    expect(secondDeals('tutorial-8').size).toBeGreaterThan(1);
  });

  it('a distribuição é a do motor, e determinística', () => {
    for (let i = 0; i < 20; i += 1) {
      const seed = `motor-${i}`;
      const created = createGame(DEFAULT_CONFIG, seed, ['p1', 'p2']);
      if (!created.ok) throw new Error(created.error.message);
      const deal = tutorialDeal(seed);
      const me = created.state.players.find((p) => p.id === 'p1')!;
      expect(deal.numericsInEquip1 + me.hand.length, seed).toBe(DEFAULT_CONFIG.cardsPerEquip);
      expect(deal.botSpecialsInEquip1, seed).toBe(created.state.players.find((p) => p.id === 'p2')!.hand.length);
      expect(deal.initiativeIsMine, seed).toBe(created.state.initiative === 'p1');
      // O 2º Equipar só acrescenta: ninguém joga especial entre os dois.
      for (const card of me.hand) expect(deal.handInEquip2, seed).toContain(card.kind);
      expect(tutorialDeal(seed)).toEqual(deal);
    }
  });
});

describe('o critério da procura', () => {
  it('uma coisa por vez: recusa especial no 1º Equipar, a mais, a menos ou trocada, e a iniciativa do bot', () => {
    expect(meetsTutorialCriterion(GOOD)).toBe(true);
    expect(meetsTutorialCriterion({ ...GOOD, numericsInEquip1: 3 })).toBe(false);
    expect(meetsTutorialCriterion({ ...GOOD, initiativeIsMine: false })).toBe(false);
    expect(meetsTutorialCriterion({ ...GOOD, botSpecialsInEquip1: 0 })).toBe(true);
    expect(meetsTutorialCriterion({ ...GOOD, botSpecialsInEquip1: 2 })).toBe(false);
    for (const handInEquip2 of [[], ['J'], ['A'], ['A', 'A', 'J'], ['J', 'K'], ['A', 'WILD']] as TutorialDeal['handInEquip2'][]) {
      expect(meetsTutorialCriterion({ ...GOOD, handInEquip2 }), handInEquip2.join()).toBe(false);
    }
  });
});
