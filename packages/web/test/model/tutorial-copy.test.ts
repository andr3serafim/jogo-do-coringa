// Os textos do tutorial (spec 2026-12-23-cinco-melhorias §1): frases curtas, com os números que o modelo lhes dá.
import { describe, expect, it } from 'vitest';
import { END_HINT, HINT_TEXT } from '../../src/model/tutorial-copy.ts';

const TRIO = ['K', 'J', 'Q'];
/** Cada frase, com números de dois e três dígitos onde ela leva números. */
const ALL: Record<keyof typeof HINT_TEXT, string> = {
  equipAttack: HINT_TEXT.equipAttack(10),
  equipDefense: HINT_TEXT.equipDefense(10),
  equipConfirm: HINT_TEXT.equipConfirm,
  order: HINT_TEXT.order,
  playJ: HINT_TEXT.playJ(120, 180),
  playQ: HINT_TEXT.playQ(18, 36),
  playK: HINT_TEXT.playK,
  attackHits: HINT_TEXT.attackHits(148, 110, 38),
  attackHeld: HINT_TEXT.attackHeld,
  attackGuarded: HINT_TEXT.attackGuarded,
  spent: HINT_TEXT.spent,
  trapAttack: HINT_TEXT.trapAttack('o J'),
  trapGuard: HINT_TEXT.trapGuard,
  steal: HINT_TEXT.steal(10, 40, 40),
  superSteal: HINT_TEXT.superSteal,
  wild: HINT_TEXT.wild,
  devastation: HINT_TEXT.devastation(['K', 'A', 'J'], 'o Ataque'),
  reflect: HINT_TEXT.reflect(TRIO, 'o golpe'),
  reflected: HINT_TEXT.reflected(TRIO, 'o seu golpe'),
  quad: HINT_TEXT.quad(9, true),
  resurrection: HINT_TEXT.resurrection,
  initiativeCap: HINT_TEXT.initiativeCap,
  heldSpecials: HINT_TEXT.heldSpecials,
};

describe('as frases do tutorial', () => {
  it('são curtas (até 15 palavras), diferentes e terminam em ponto', () => {
    const texts = Object.values(ALL);
    for (const text of texts) {
      expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(15);
      expect(text).toMatch(/\.$/);
    }
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('nenhuma fala das regras que saíram (anti-travamento, Pressão da mesa)', () => {
    for (const text of [...Object.values(ALL), END_HINT]) expect(text).not.toMatch(/travamento|Pressão|sem ninguém perder vida/);
  });

  it('as do Equipar nomeiam as figuras dos destinos, que não têm palavra à vista (decisoes.md 2026-11-25 (4))', () => {
    expect(ALL.equipAttack).toBe('Ponha o 10 no Ataque: toque na espada.');
    expect(ALL.equipDefense).toBe('Agora o 10 na Defesa: toque no escudo.');
  });

  it('o J "dobra" só quando dobra mesmo', () => {
    expect(HINT_TEXT.playJ(24, 48)).toBe('Jogue o J: seu Ataque dobra, de 24 para 48.');
    expect(HINT_TEXT.playJ(48, 72)).toBe('Jogue o J: seu Ataque sobe de 48 para 72.');
  });

  it('a do fim fala dos 4 K e chama para uma sala (o link "Jogar com um amigo" é da tela)', () => {
    expect(END_HINT).toBe('Você também vence com 4 K na Guarda. Gostou? Chame alguém para uma sala.');
  });
});
