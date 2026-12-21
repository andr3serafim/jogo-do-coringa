// Os textos do tutorial: uma dica por id, um parágrafo cada. A dica do anti-travamento saiu com a regra (E1 do sub-projeto 5).
import { describe, expect, it } from 'vitest';
import { hintParagraphs } from '../../src/model/tutorial-copy.ts';
import type { HintId } from '../../src/model/tutorial.ts';

const IDS: readonly HintId[] = ['equip', 'quad', 'order', 'firstAttack', 'buffs', 'trap', 'wild', 'reflect', 'end'];

describe('hintParagraphs', () => {
  it('toda dica tem texto, e as dicas são todas diferentes', () => {
    const texts = IDS.map((id) => hintParagraphs(id).join(' '));
    for (const text of texts) expect(text.trim()).not.toBe('');
    expect(new Set(texts).size).toBe(IDS.length);
  });

  it('toda dica tem um parágrafo só', () => {
    for (const id of IDS) expect(hintParagraphs(id)).toHaveLength(1);
  });

  it('nenhuma dica fala do anti-travamento nem da Pressão da mesa (as duas regras saíram no sub-projeto 5)', () => {
    for (const id of IDS) expect(hintParagraphs(id).join(' ')).not.toMatch(/travamento|Pressão|sem ninguém perder vida/);
  });

  it('a dica do Equipar nomeia as figuras dos destinos, que perderam a palavra (decisoes.md 2026-11-25 (4))', () => {
    const [equip] = hintParagraphs('equip');
    expect(equip).toContain('no destino, a espada (Ataque) ou o escudo (Defesa)');
  });

  it('a dica do Reflect diz as regras 16: volta menos a Defesa base dele, os Q quebram e 1 K segura', () => {
    const [reflect] = hintParagraphs('reflect');
    expect(reflect).toContain('menos a Defesa base dele; ele perde os Q, e 1 K dele segura o dano (o Ataque Absoluto fura todos)');
    expect(reflect).not.toMatch(/K e Q/);
  });

  it('a dica 1 diz que você escolhe a ordem das numéricas (Equipar livre, E2 do sub-projeto 5)', () => {
    const [equip] = hintParagraphs('equip');
    expect(equip).toContain('na ordem que quiser');
    // A compra reduzida (regra 15) é dita aqui: a dica do limite não a mostra.
    expect(equip).toContain('cada especial na mão é uma carta a menos no próximo Equipar');
    expect(equip).not.toMatch(/ordem em que saíram/);
  });

  it('a dica da Armadilha diz que, contra um K jogado, o A só destrói um K da Guarda, e que no seu turno ele também rouba', () => {
    expect(hintParagraphs('trap')).toEqual([
      'Janela de reação: quando o oponente ataca, você pode responder com um A, que destrói um J, Q ou K dele; quando ele joga K, o A só destrói um K da Guarda. Ou passar. No seu turno, o A vale como Armadilha ou como Roubo.',
    ]);
  });

  it('a dica do Roubo diz o dano que o K anula e que nunca mata, e a cura do mesmo valor', () => {
    const [steal] = hintParagraphs('steal');
    expect(steal).toContain('um 10 com 3 J vale 40; o K não anula, e o roubo nunca mata');
    expect(steal).toContain('você cura o mesmo valor');
  });

  it('a dica do limite da iniciativa diz 1 J e 1 Q por turno e que o outro espera na mão (regra 10)', () => {
    expect(hintParagraphs('initiativeCap')).toEqual([
      'Com a iniciativa, você põe só 1 J e 1 Q por turno nos Bônus; o outro espera na mão o próximo turno.',
    ]);
  });

  it('a dica do limite diz os 4 especiais e a volta ao monte (regra 15)', () => {
    expect(hintParagraphs('limit')).toEqual([
      'Sua mão guarda no máximo 4 especiais: a que passaria disso volta ao monte, que é embaralhado. Jogue as especiais para abrir espaço.',
    ]);
  });

  it('a dica do fim fala da Exódia e do convite para uma sala (o link "Jogar com um amigo" é da tela)', () => {
    const [end] = hintParagraphs('end');
    expect(end).toContain('Juízo Final: 4 K na Guarda');
    expect(end).toContain('Chame alguém para uma sala.');
  });
});

describe('a dica do Roubo S+', () => {
  it('o texto da spec §7.5', () => {
    expect(hintParagraphs('superSteal')).toEqual([
      'Roubo S+: com 2 A na mão (o Selvagem vale como A), você rouba um J ou uma Q do oponente, que entra nos seus Bônus sem contar no limite da iniciativa. Toque no A, escolha o Roubo S+ e toque no J ou na Q dele.',
    ]);
  });
});
