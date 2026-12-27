import { describe, expect, it } from 'vitest';
import { DECK_IDS, DEFAULT_LOOK, normalizeLook, RACE_IDS } from '../src/looks.ts';

describe('aparência (decks e raças, spec §2)', () => {
  it('as listas de ids e o padrão', () => {
    expect(DECK_IDS).toEqual(['cordel', 'bestiario', 'celestial', 'humano', 'egito']);
    expect(RACE_IDS).toEqual(['bufao', 'egipcio', 'real', 'bestial', 'celeste']);
    expect(DEFAULT_LOOK).toEqual({ deck: 'cordel', race: 'bufao' });
    expect(Object.isFrozen(DEFAULT_LOOK)).toBe(true);
  });

  it.each([[undefined], [null], ['bestiario'], [42], [[]], [['bestiario', 'egipcio']]])('o que não é objeto (%j) vira o padrão', (input) =>
    expect(normalizeLook(input)).toEqual(DEFAULT_LOOK),
  );

  it.each([
    { deck: 'cordel', race: 'bufao' },
    { deck: 'bestiario', race: 'bufao' },
    { deck: 'bestiario', race: 'egipcio' },
    { deck: 'celestial', race: 'bufao' },
    { deck: 'celestial', race: 'egipcio' },
    { deck: 'humano', race: 'bufao' },
    { deck: 'humano', race: 'real' },
    { deck: 'bestiario', race: 'real' },
    { deck: 'humano', race: 'egipcio' },
    { deck: 'egito', race: 'bufao' },
    { deck: 'egito', race: 'egipcio' },
    { deck: 'egito', race: 'real' },
    { deck: 'bestiario', race: 'bestial' },
    { deck: 'celestial', race: 'celeste' },
    { deck: 'egito', race: 'bestial' },
    { deck: 'humano', race: 'celeste' },
  ] as const)('a combinação válida $deck + $race passa igual', (look) => expect(normalizeLook(look)).toEqual(look));

  it('a raça desconhecida vira o padrão só da raça', () => {
    expect(normalizeLook({ deck: 'bestiario', race: 'x' })).toEqual({ deck: 'bestiario', race: 'bufao' });
  });

  it('o deck desconhecido vira o Cordel, e a trava vem depois do padrão', () => {
    expect(normalizeLook({ deck: 'x', race: 'egipcio' })).toEqual({ deck: 'cordel', race: 'bufao' });
  });

  it('a trava (§2.1): o Cordel só anda com o Bufão', () => {
    expect(normalizeLook({ deck: 'cordel', race: 'egipcio' })).toEqual({ deck: 'cordel', race: 'bufao' });
    expect(normalizeLook({ deck: 'cordel', race: 'real' })).toEqual({ deck: 'cordel', race: 'bufao' });
    expect(normalizeLook({ deck: 'cordel', race: 'bestial' })).toEqual({ deck: 'cordel', race: 'bufao' });
    expect(normalizeLook({ deck: 'cordel', race: 'celeste' })).toEqual({ deck: 'cordel', race: 'bufao' });
  });

  it('o Cordel Escuro saiu (decisoes.md 2026-11-24 (10)): o id guardado de antes vira o Cordel com o Bufão', () => {
    expect(normalizeLook({ deck: 'cordel-escuro', race: 'bufao' })).toEqual({ deck: 'cordel', race: 'bufao' });
    expect(normalizeLook({ deck: 'cordel-escuro', race: 'egipcio' })).toEqual({ deck: 'cordel', race: 'bufao' });
  });

  it('`egito` é o deck e `egipcio` é a raça: um no lugar do outro vira o padrão', () => {
    expect(normalizeLook({ deck: 'egipcio', race: 'egito' })).toEqual(DEFAULT_LOOK);
  });

  it('`celestial` é o deck e `celeste` é a raça: um no lugar do outro vira o padrão', () => {
    expect(normalizeLook({ deck: 'celeste', race: 'celestial' })).toEqual(DEFAULT_LOOK);
  });

  it('um campo a mais não aparece na saída', () => {
    expect(normalizeLook({ deck: 'celestial', race: 'egipcio', extra: 1 })).toEqual({ deck: 'celestial', race: 'egipcio' });
  });

  it('um id que só existe no protótipo do objeto não vale', () => {
    expect(normalizeLook({ deck: 'toString', race: 'constructor' })).toEqual(DEFAULT_LOOK);
  });

  it('a saída é sempre um objeto novo: mudá-la não muda o padrão', () => {
    const out = normalizeLook(undefined);
    expect(out).not.toBe(DEFAULT_LOOK);
    out.deck = 'bestiario';
    expect(DEFAULT_LOOK.deck).toBe('cordel');
    const look = { deck: 'bestiario', race: 'egipcio' } as const;
    expect(normalizeLook(look)).not.toBe(look);
  });
});
