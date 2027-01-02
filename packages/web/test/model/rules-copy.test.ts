import { DEFAULT_CONFIG } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { RULES_SECTIONS } from '../../src/model/copy.ts';

// O resumo das regras tem os números fixos no texto (pt-BR, escrito à mão). Estes testes amarram esses números à config
// padrão do motor: se a config mudar, ou alguém mexer num número do texto, o resumo para de dizer a verdade e o teste cai.
// O W.O. (1 minuto fora, três estouros de tempo) é dos timers do servidor, não da config do motor, e fica de fora.

const items = RULES_SECTIONS.flatMap((section) => section.items);
const text = items.join('\n');
const { hp, rowLimit, buffLimit, cardsPerEquip, exodiaGuard, specialLimit, defenseHealGuard } = DEFAULT_CONFIG;

describe('resumo das regras: os números do texto seguem a config padrão do motor', () => {
  it.each([
    ['a vida inicial (hp)', `cada um começa com ${hp}, ou com a vida que a sala escolheu)`],
    ['o limite de cada fileira (rowLimit)', `(${rowLimit} cartas no máximo em cada)`],
    ['as cartas por Equipar (cardsPerEquip)', `cada jogador recebe ${cardsPerEquip} cartas`],
    ['os buffs que cabem (buffLimit)', `Cabem ${buffLimit} de cada`],
    ['a Defesa Absoluta pede buffLimit Q', `Defesa Absoluta (${buffLimit} Q)`],
    ['o Ataque Absoluto pede buffLimit J', `Ataque Absoluto (${buffLimit} J)`],
    ['os K da Guarda da Exódia (exodiaGuard)', `Juízo Final (${exodiaGuard} K na Guarda)`],
    ['a Ressurreição no mesmo turno (resurrectSameTurn)', 'Use no mesmo turno ou, quando a quadra se forma no Equipar, logo depois da revelação, antes do ataque'],
    ['a troca da última carta (resurrectOnQuad)', 'Com as duas fileiras cheias, ela entra no lugar da última, que vai ao cemitério. A última que faz parte da quadra fica'],
    ['a trava do cemitério (Ressurreição S+)', 'até o fim das 3 rodadas seguintes, incluindo Equipar e Ataque'],
    ['o limite de especiais na mão (specialLimit, RETURN)', `A mão guarda no máximo ${specialLimit!.max} especiais: a que passaria disso volta ao monte, que é embaralhado.`],
    ['a compra reduzida pelas especiais na mão (regra 15)', 'uma a menos por especial que já tem na mão'],
    ['os K que ligam a cura pela Defesa (defenseHealGuard)', `Com ${defenseHealGuard} K ou mais na Guarda`],
  ])('%s', (_label, phrase) => {
    expect(text).toContain(phrase);
  });

  it('a config padrão tem os valores que o texto assume (4 buffs, 4 K na Guarda), e o texto os diz em algarismos', () => {
    expect(buffLimit).toBe(4);
    expect(exodiaGuard).toBe(4);
    expect(text).toContain('Cabem 4 de cada');
    expect(text).toContain('Juízo Final (4 K na Guarda)');
  });
});

describe('resumo das regras: o Slot da Sorte (regras 18)', () => {
  it('as fórmulas de ATK e DEF somam o prêmio do Slot na base, antes do multiplicador', () => {
    expect(items).toContain('ATK = (soma da fileira de Ataque + bônus de quadra + prêmio do Slot da Sorte) × (1 + número de J).');
    expect(items).toContain('DEF = (soma da fileira de Defesa + bônus de quadra + prêmio do Slot da Sorte) × (1 + número de Q).');
  });

  it('a quina é de 5 iguais e o Slot sorteia uma carta do cemitério', () => {
    expect(DEFAULT_CONFIG.luckSlot).toBe(true);
    const quina = items.find((item) => item.startsWith('Quina e Slot da Sorte:'))!;
    expect(quina).toContain('5 ou mais numéricas do mesmo valor na mesma fileira');
    expect(quina).toContain('sorteia 1 carta do cemitério');
    expect(quina).toContain('a sexta carta igual não abre outro Slot');
  });

  it('a numérica fica presa à quina, e a especial é usada na hora sem entrar na mão', () => {
    const numeric = items.find((item) => item.startsWith('Numérica sorteada:'))!;
    expect(numeric).toContain('a carta presa volta ao cemitério, sem curar');
    expect(numeric).toContain('as especiais do cemitério também entram no sorteio');
    const special = items.find((item) => item.startsWith('Especial sorteada:'))!;
    expect(special).toContain('nunca vai para a mão');
    expect(special).toContain('O Slot não é coleta');
  });
});

describe('resumo das regras: a Iniciativa', () => {
  it('tem um item próprio na seção Rodadas, logo depois do Ataque', () => {
    const rounds = RULES_SECTIONS.find((section) => section.title === 'Rodadas')!.items;
    const attack = rounds.findIndex((item) => item.startsWith('Ataque:'));
    expect(attack).toBeGreaterThanOrEqual(0);
    expect(rounds[attack + 1]).toMatch(/^Iniciativa: começa sorteada\./);
    expect(rounds[attack + 1]).toContain('No empate, inclusive 0 a 0, não muda.');
  });
});

describe('resumo das regras: o limite da iniciativa (regra 10)', () => {
  it('vem na seção Rodadas, logo depois da Iniciativa; o corte ao receber (regra 9) saiu', () => {
    const rounds = RULES_SECTIONS.find((section) => section.title === 'Rodadas')!.items;
    const initiative = rounds.findIndex((item) => item.startsWith('Iniciativa: começa sorteada.'));
    expect(initiative).toBeGreaterThan(0);
    expect(rounds[initiative + 1]).toBe(
      'Com a iniciativa, no seu turno você põe nos Bônus no máximo 1 J e 1 Q (o Coringa Selvagem conta pelo papel: como J ou como Q); o outro espera na mão o próximo turno. O J ou a Q do Roubo S+ não contam. Quem não tem a iniciativa não tem esse limite.',
    );
    expect(rounds.some((item) => item.includes('das cartas recebidas no Equipar'))).toBe(false);
  });
});

describe('resumo das regras: o bloco E3 + F2 + F3 (o motor de 2026-10-31)', () => {
  it('a RETURN do limite de especiais é a forma padrão (regra 15)', () => {
    expect(specialLimit).toEqual({ max: 4, penalty: 'RETURN' });
  });

  it('o Roubo: sem naipe, o dano que o K anula e que nunca mata, e a cura do mesmo valor', () => {
    const steal = items.find((i) => i.startsWith('A (Armadilha ou Roubo)'))!;
    expect(steal).toContain('ele perde de vida o valor dela com o bônus da fileira de onde ela sai (× (1 + J) do Ataque, × (1 + Q) da Defesa, sem a quadra; o K não anula, e o roubo nunca mata) e você cura o mesmo valor');
    expect(text).not.toMatch(/♣|♠|♥|♦|naipe/);
  });

  it('o Reflect só responde (na janela de reação), e a Devastação tem item próprio', () => {
    const reflect = items.find((i) => i.startsWith('Reflect'))!;
    expect(reflect).toContain('só na janela de reação');
    expect(reflect).not.toMatch(/fica ativo|no seu turno/);
    expect(items.some((i) => i.startsWith('Devastação (K + A + J'))).toBe(true);
  });

  it('a iniciativa: o dano do Roubo não conta, e a faixa do centro mostra o placar', () => {
    const initiative = items.find((i) => i.startsWith('Iniciativa:'))!;
    expect(initiative).toContain('o do Roubo, não');
    expect(initiative).toContain('a faixa do centro mostra o dano de cada um na rodada');
  });
});

describe('resumo das regras: o fim da partida (o anti-travamento saiu na E1 do sub-projeto 5)', () => {
  const end = RULES_SECTIONS.find((section) => section.title === 'Fim da partida')!.items;

  it('diz que não há limite de rodadas e como a partida acaba', () => {
    expect(end).toContain('Não há limite de rodadas: a partida só acaba pela vida, pelo Juízo Final ou por W.O.');
  });

  it('não fala mais em anti-travamento nem em empate', () => {
    expect(text).not.toMatch(/travamento|empata/);
  });
});

describe('resumo das regras: a Defesa Absoluta dura até o ataque (motor: `endTurn` com `attacked`)', () => {
  const item = items.find((i) => i.startsWith('Defesa Absoluta'))!;

  it('diz que o escudo dura até o fim do turno do oponente com ataque, e que nenhum Q sai (regra 7)', () => {
    expect(item).toContain('Até o fim do primeiro turno do oponente que termina com ataque');
    expect(item).toContain('Quando o escudo acaba, os 4 Q ficam');
  });

  it('não promete mais o fim no próximo turno', () => {
    expect(item).not.toContain('próximo turno');
  });
});

describe('resumo das regras: a cura passiva tem o nome da marca da mesa', () => {
  it('o item começa por "Cura passiva", o texto da marca de estado do campo', () => {
    expect(items.some((i) => i.startsWith('Cura passiva (pela Defesa): '))).toBe(true);
  });
});

describe('resumo das regras: a janela de reação diz o que o motor faz', () => {
  const window = RULES_SECTIONS.find((section) => section.title === 'Janela de reação')!.items;

  // No motor (`actions/reaction.ts`): a Armadilha (A) deixa a janela aberta, então cabem várias; o Reflect (F2) responde ao ataque
  // e à Devastação, e quem o levou pode responder com outro (`CANCEL_REFLECT`); a Armadilha não responde à Devastação.
  it('o segundo item separa o A (quantas quiser, e depois passa; contra o K, só um K da Guarda) do Reflect (contra o ataque e a Devastação; outro Reflect anula)', () => {
    expect(window[1]).toBe(
      'Quem responde pode usar A quantas vezes quiser e depois passa: contra o ataque, o A destrói um J, Q ou K de quem atacou; contra um K jogado, só um K da Guarda. Contra o ataque, também pode lançar um Reflect; contra a Devastação, o Reflect é a única resposta. Quem levou o Reflect pode responder com outro: os dois se anulam e o golpe não acontece.',
    );
  });

  it('não promete "quantas respostas quiser" também contra o Reflect', () => {
    expect(text).not.toContain('Pode dar quantas respostas quiser');
  });
});


describe('resumo das regras: o Equipar livre (E2 do sub-projeto 5; motor: `order` da ação EQUIP)', () => {
  it('diz que você vê as numéricas e escolhe a fileira e a ordem, e não fala mais da ordem do monte', () => {
    const equip = items.find((item) => item.startsWith('Equipar:'))!;
    expect(equip).toContain('você escolhe a fileira e a ordem de cada uma');
    expect(equip).toContain('a primeira que você põe numa fileira fica na frente da fila');
    expect(equip).not.toMatch(/ordem em que saíram/);
  });
});

// A regra 7 (decisoes.md 2026-11-24 (3), (4) e (8)): a Defesa Absoluta em duas fases e o Reflect que devolve ATK − DEF base.
describe('resumo das regras: a Defesa Absoluta e o Reflect da regra 7', () => {
  it('a Defesa Absoluta: o escudo, os 4 Q que seguram a frente e o escudo que volta', () => {
    expect(items).toContain(
      'Defesa Absoluta (4 Q): o 4º Q liga o escudo. Até o fim do primeiro turno do oponente que termina com ataque, você é imune a dano, a Armadilha, a Roubo, a Roubo S+, a Sacrifício e a Devastação; só o Ataque Absoluto fura a imunidade a dano (quebra os seus K e causa o dano normal). Enquanto você tiver os 4 Q, a DEF segue × 5. A Fortaleza vale durante o escudo e depois dele. Após um ataque, a carta da frente da Defesa fica se a fileira tiver menos de 8 cartas. Com a fileira cheia, a frente vai para o cemitério. Quando o escudo acaba, os 4 Q ficam e podem ser alvo de Armadilha, Sacrifício e Roubo S+. Todo 4º Q que entra liga o escudo de novo. Com o escudo já acabado, uma Q a mais entra no lugar da última e também o liga.',
    );
    expect(text).not.toContain('1 Q vai para o cemitério');
  });

  it('o Reflect: ATK menos a Defesa base inteira, os Q quebram e 1 K segura', () => {
    expect(items).toContain(
      'Reflect (K + J + Q da mão): só na janela de reação, contra um ataque ou uma Devastação. Contra o ataque, quem atacou leva de volta o próprio ataque, com o multiplicador, menos a Defesa base dele, sem o multiplicador dos Q (o dano nunca fica abaixo de 0), e perde todos os Q. Se ele tiver K, 1 K segura o dano e quebra; o Ataque Absoluto quebra todos os K e o dano passa; você não leva nada. Se ele estiver no escudo da Defesa Absoluta, o Reflect só segura o golpe. Contra a Devastação, ela volta para quem a lançou.',
    );
  });

  it('a imunidade é só do escudo', () => {
    expect(text).toContain('Nada disso alcança quem está no escudo da Defesa Absoluta.');
    expect(text).toContain('Não funciona contra o escudo da Defesa Absoluta.');
    expect(text).toContain('Não vale contra fileira vazia nem contra o escudo da Defesa Absoluta.');
  });
});

// Regras 27 (autor em 2026-12-28): os números vêm da config do motor.
describe('resumo das regras: o Roubo de vida e a carta a mais', () => {
  it('o Ataque Absoluto não gasta J, e o Roubo de vida diz a conta', () => {
    const { base, perKing } = DEFAULT_CONFIG.lifeSteal!;
    expect(text).not.toContain('1 J vai para o cemitério');
    expect(text).toContain('Vale para um ataque, e nenhum J sai.');
    expect(text).toContain(`você cura ${base}%, mais ${perKing}% por K na sua Guarda, arredondado para cima, até a vida inicial.`);
  });

  it('a Compra extra diz que, com as duas fileiras cheias, a numérica troca a última ou é descartada (regras 29)', () => {
    const extra = items.find((item) => item.startsWith('Compra extra:'))!;
    expect(extra).toContain('com as duas cheias, no lugar da última, que vai ao cemitério (a da quadra fica), ou você a descarta');
  });

  it('a carta a mais diz de onde vem e o que faz', () => {
    const extra = items.find((item) => item.startsWith('O J ou a Q a mais'))!;
    for (const part of ['no lugar do último', 'limite da iniciativa', 'cemitério', 'Slot da Sorte', 'Compra extra', 'Sacrifício', 'descartar']) expect(extra).toContain(part);
  });
});

describe('resumo das regras: o Roubo S+ (spec 2026-12-03-roubo-s-mais §2.2)', () => {
  it('tem o item dele nas especiais, fora do limite da iniciativa e barrado pelo escudo', () => {
    expect(text).toContain('Roubo S+ (A + A da mão, no seu turno)');
    expect(text).toContain('O J ou a Q do Roubo S+ não contam.');
    expect(text).toContain('a Roubo S+, a Sacrifício');
  });
});
