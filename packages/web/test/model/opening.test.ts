import { DECK_IDS, OPENING_MS, RACE_IDS, normalizeLook } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { cardLandDelayMs, OPENING, openingFan, openingLine, openingLookText, openingPlan, OPENING_REDUCED_MS } from '../../src/model/opening.ts';

describe('o plano da abertura com os decks (spec 2026-12-22-busca-casual §2.4)', () => {
  it('a completa dura o que o servidor espera, com o pano, dez cartas e o choque, em ordem e antes do fim', () => {
    const { variant, total, cues } = openingPlan(false);
    expect([variant, total]).toEqual(['full', OPENING_MS]);
    expect(cues.map(({ at }) => at)).toEqual(cues.map(({ at }) => at).sort((a, b) => a - b));
    expect(cues.every(({ at }) => at >= 0 && at < total)).toBe(true);
    const count = (name: string) => cues.filter(({ cue }) => cue === name).length;
    expect([count('peleja-pano'), count('carta'), count('peleja-choque')]).toEqual([1, 10, 1]);
    expect(cues.find(({ cue }) => cue === 'peleja-choque')!.at).toBe(OPENING.impactAt - 10);
  });

  it('a batida de cada carta cai no pouso dela', () => {
    const landings = openingPlan(false)
      .cues.filter(({ cue }) => cue === 'carta')
      .map(({ at }) => at + cardLandDelayMs);
    const expected = [0, OPENING.myLagMs].flatMap((lag) => [0, 1, 2, 3, 4].map((i) => OPENING.cardsAt + lag + i * OPENING.cardStepMs + OPENING.cardFlyMs));
    expect(landings).toEqual(expected.sort((a, b) => a - b));
  });

  it('com movimento reduzido, um quadro parado e mudo, mais curto que a folga do servidor', () => {
    expect(openingPlan(true)).toEqual({ variant: 'still', total: OPENING_REDUCED_MS, cues: [] });
    expect(OPENING_REDUCED_MS).toBe(2_600);
    expect(OPENING_REDUCED_MS).toBeLessThan(OPENING_MS);
  });

  it('todo gesto acaba antes do fim da cena', () => {
    const o = OPENING;
    const ends = [o.clothMs, o.railAt + o.railMs, o.cardsAt + o.myLagMs + 4 * o.cardStepMs + o.cardFlipMs, o.nameAt + o.myLagMs + o.nameMs];
    expect(Math.max(...ends)).toBeLessThan(o.clashAt);
    const last = [o.leaveAt + o.myLagMs * 0.4 + o.leaveMs, o.leaveAt + o.leaveTextMs, o.bannerTextOutAt + o.bannerTextOutMs, o.bannerOutAt + o.bannerOutMs];
    expect(Math.max(...last)).toBeLessThan(o.total);
    expect(o.clashAt + 0.62 * (o.clashEndAt - o.clashAt)).toBeCloseTo(o.impactAt + 8, 0);
  });
});

describe('as cartas do leque', () => {
  it('cinco, na ordem desenhada, com o Coringa no meio', () => {
    expect(openingFan({ deck: 'celestial', race: 'egipcio' })).toEqual([2, 10, 'WILD', 8, 7]);
    expect(openingFan({ deck: 'humano', race: 'real' })).toEqual([7, 10, 'WILD', 9, 8]);
    expect(openingFan({ deck: 'egito', race: 'egipcio' })).toEqual([6, 10, 'WILD', 9, 7]);
    expect(openingFan({ deck: 'bestiario', race: 'real' })).toEqual([4, 10, 'WILD', 9, 7]);
    expect(openingFan({ deck: 'cordel', race: 'bufao' })).toEqual([4, 10, 'WILD', 9, 7]);
  });
});

describe('os textos', () => {
  it('o deck e a raça, com os rótulos do catálogo, para toda aparência', () => {
    expect(openingLookText({ deck: 'celestial', race: 'egipcio' })).toBe('Celestial · Coringa Egípcio');
    expect(openingLookText({ deck: 'humano', race: 'real' })).toBe('Humano · Coringa Corte Real');
    expect(openingLookText({ deck: 'egito', race: 'egipcio' })).toBe('Egípcio · Coringa Egípcio');
    for (const deck of DECK_IDS) for (const race of RACE_IDS) expect(openingLookText(normalizeLook({ deck, race }))).toMatch(/^\S+ · Coringa \S/);
  });

  it('a frase do leitor de tela', () => {
    const me = { nickname: 'André', look: { deck: 'celestial', race: 'egipcio' } } as const;
    const opponent = { nickname: 'Duda', look: { deck: 'humano', race: 'real' } } as const;
    expect(openingLine(me, opponent)).toBe('André, deck Celestial, contra Duda, deck Humano. Hora do Duelo!');
    expect(openingLine({ ...me, level: 9 }, opponent)).toBe('André, Escudeiro, nível 9, deck Celestial, contra Duda, deck Humano. Hora do Duelo!');
  });

  it('o título vem depois do apelido; sem nível, ou um que a web não conhece, não se diz', () => {
    const bia = { nickname: 'Bia', look: { deck: 'humano', race: 'real' }, level: 11, title: 'titulo-carta-na-manga' } as const;
    const caio = { nickname: 'Caio', look: { deck: 'cordel', race: 'bufao' }, level: 24, title: 'titulo-lenda-de-cordel' } as const;
    expect(openingLine(bia, caio)).toBe(
      'Bia, Carta na Manga, Cavaleiro, nível 11, deck Humano, contra Caio, Lenda de Cordel, Dama, nível 24, deck Cordel. Hora do Duelo!',
    );
    expect(openingLine({ ...bia, level: undefined }, { ...caio, title: 'titulo-novo' })).toBe('Bia, deck Humano, contra Caio, Dama, nível 24, deck Cordel. Hora do Duelo!');
  });
});
