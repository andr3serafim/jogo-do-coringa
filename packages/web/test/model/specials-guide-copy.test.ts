import { DEFAULT_CONFIG, EFFECT_PAIR, type EffectName } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import {
  SPECIALS_GUIDE_LABEL,
  SPECIALS_GUIDE_SECTIONS,
  SPECIALS_GUIDE_TITLE,
  SPECIALS_GUIDE_WILD,
  specialsGuideSections,
  type SpecialCombo,
} from '../../src/model/specials-guide-copy.ts';

// A consulta de ataques especiais (spec 2026-12-15-consulta-especiais): o texto aprovado no quadro, e os números amarrados à config padrão
// do motor, como o resumo das regras (`rules-copy.test.ts`).

const combos = SPECIALS_GUIDE_SECTIONS.flatMap((section) => section.items);
const byId = (id: SpecialCombo['id']) => combos.find((combo) => combo.id === id)!;
const EFFECTS: readonly EffectName[] = ['POISON', 'DEATH', 'SILENCE', 'FREEZE', 'PURIFY'];
const { buffLimit, exodiaGuard } = DEFAULT_CONFIG;

describe('consulta de ataques especiais: o texto', () => {
  it('tem o nome do botão e o título do diálogo', () => {
    expect(SPECIALS_GUIDE_LABEL).toBe('Consultar ataques especiais');
    expect(SPECIALS_GUIDE_TITLE).toBe('Ataques especiais');
  });

  it('lista as 13 combinações, na ordem e nas partes da spec (o Roubo de vida entrou nas regras 27, e os efeitos, nas 28)', () => {
    expect(SPECIALS_GUIDE_SECTIONS.map((section) => [section.title, section.items.map((combo) => combo.name)])).toEqual([
      ['Da mão', ['Reflect', 'Devastação', 'Roubo S+', 'Mausoléu permanente']],
      ['Efeitos', ['Veneno', 'Morte', 'Silêncio', 'Congelamento', 'Purificação']],
      ['No campo', ['Ataque Absoluto', 'Roubo de vida', 'Defesa Absoluta', 'Juízo Final']],
    ]);
  });

  it.each([
    ['REFLECT', ['K', 'J', 'Q'], undefined, 'Na janela de reação', 'Devolve o ataque a quem atacou, que perde todas as Q. Contra a Devastação, ela volta para quem a lançou.'],
    ['DEVASTATION', ['K', 'A', 'J'], 'Q', 'No seu turno', 'Esvazia a fileira de Ataque (com J) ou a de Defesa (com Q) do oponente. Só o Reflect responde.'],
    ['SUPER_STEAL', ['A', 'A'], undefined, 'No seu turno', 'Leva um J dos Bônus de Ataque ou uma Q dos Bônus de Defesa do oponente para os seus.'],
    [
      'MAUSOLEUM',
      ['A', 'A', 'A'],
      undefined,
      'No seu turno',
      'Os 3 Ases vão ao cemitério e você recolhe 1 especial. Daí em diante, cada quadra sua recolhe também 1 especial.',
    ],
    ['POISON', ['A', 'J'], undefined, 'No seu turno', 'O oponente perde 50 de vida em cada uma das 3 próximas rodadas de Ataque. O K não segura, e ele não morre disso.'],
    ['DEATH', ['K', 'J'], undefined, 'No seu turno', 'Cada numérica do oponente em campo perde 1 em cada uma das 5 próximas rodadas de Ataque. Com 0, vai ao cemitério.'],
    ['SILENCE', ['K', 'Q'], undefined, 'No seu turno', 'Por 2 turnos dele, o oponente fica sem combos e sem Absolutos. Ás, J, Q e K sozinhos, Sacrifício e Purificação seguem livres.'],
    ['FREEZE', ['A', 'Q'], undefined, 'No seu turno', 'Por 3 rodadas de Ataque, com a atual, nenhuma carta sai da fileira que você escolher. Cheia, ela manda a carta nova para a outra.'],
    ['PURIFY', ['A', 'K'], undefined, 'No seu turno', 'Tira de você o Veneno, a Morte e o Silêncio de uma vez. Funciona também em silêncio.'],
    ['ABSOLUTE_ATTACK', ['J', 'J', 'J', 'J'], undefined, '4 J nos Bônus de Ataque', 'Ataque × 5 e quebra todos os K do alvo. Vale para um ataque, e os 4 J ficam. Um J a mais arma de novo.'],
    [
      'LIFE_STEAL',
      ['J', 'J', 'J', 'J'],
      undefined,
      'Os 4 J depois do Ataque Absoluto',
      'Ataque × 5, e cura 20% do dano, mais 10% por K seu. Um K do alvo segura o golpe, sem cura.',
    ],
    [
      'ABSOLUTE_DEFENSE',
      ['Q', 'Q', 'Q', 'Q'],
      undefined,
      '4 Q nos Bônus de Defesa',
      'Defesa × 5 e escudo: imune a dano e às especiais do oponente até o próximo ataque dele; só o Ataque Absoluto fura. A Fortaleza segura a carta da frente da Defesa. Uma Q a mais, no lugar da última, liga o escudo de novo.',
    ],
    ['FINAL_JUDGMENT', ['K', 'K', 'K', 'K'], undefined, '4 K na Guarda', 'Você vence na hora, depois da janela de reação.'],
  ] as const)('%s: as cartas, quando vale e o efeito', (id, cards, orLast, when, effect) => {
    const combo = byId(id);
    expect(combo.cards).toEqual(cards);
    expect(combo.orLast).toBe(orLast);
    expect(combo.when).toBe(when);
    expect(combo.effect).toBe(effect);
  });

  it('o rodapé do Coringa Selvagem', () => {
    expect(SPECIALS_GUIDE_WILD).toBe('O Coringa Selvagem faz o J, a Q ou o A (vale como Ás no Mausoléu), nunca o K.');
  });
});

describe('consulta de ataques especiais: os números seguem a config padrão do motor', () => {
  it('os Absolutos pedem buffLimit cartas e multiplicam por buffLimit + 1', () => {
    for (const [id, letter] of [['ABSOLUTE_ATTACK', 'J'], ['ABSOLUTE_DEFENSE', 'Q']] as const) {
      const combo = byId(id);
      expect(combo.cards).toEqual(Array.from({ length: buffLimit }, () => letter));
      expect(combo.when).toContain(`${buffLimit} ${letter}`);
      expect(combo.effect).toContain(`× ${buffLimit + 1}`);
    }
  });

  it('os cinco efeitos: os números e os pares são os do motor, e a parte deles só existe na partida que os tem', () => {
    const { poison, death, silence, freeze } = DEFAULT_CONFIG.effects!;
    expect(byId('POISON').effect).toContain(`perde ${poison.damage} de vida em cada uma das ${poison.rounds} próximas`);
    expect(byId('DEATH').effect).toContain(`cada uma das ${death.rounds} próximas`);
    expect(byId('SILENCE').effect).toContain(`Por ${silence.turns} turnos`);
    expect(byId('FREEZE').effect).toContain(`Por ${freeze.rounds} rodadas`);
    for (const effect of EFFECTS) expect([...byId(effect).cards].sort()).toEqual([...EFFECT_PAIR[effect]].sort());
    expect(specialsGuideSections(true)).toBe(SPECIALS_GUIDE_SECTIONS);
    expect(specialsGuideSections(false).map((section) => section.title)).toEqual(['Da mão', 'No campo']);
  });

  it('o Juízo Final pede exodiaGuard K na Guarda', () => {
    const combo = byId('FINAL_JUDGMENT');
    expect(combo.cards).toEqual(Array.from({ length: exodiaGuard }, () => 'K'));
    expect(combo.when).toBe(`${exodiaGuard} K na Guarda`);
  });
});
