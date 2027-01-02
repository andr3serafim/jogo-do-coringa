import type { ConfigError, PlayerId, RulesConfig, TurnBuffs } from './types.ts';

/** Os números dos cinco efeitos (regras 28, spec 2026-12-31-efeitos-rpg). Também servem de texto à interface, onde a config da partida não chega. */
export const EFFECT_RULES = { poison: { damage: 50, rounds: 3 }, death: { rounds: 5 }, silence: { turns: 2 }, freeze: { rounds: 3 } } as const satisfies RulesConfig['effects'];

export const DEFAULT_CONFIG: RulesConfig = {
  hp: 500,
  rowLimit: 8,
  buffLimit: 4,
  cardsPerEquip: 4,
  exodiaGuard: 4,
  resurrectMinRounds: 3,
  deck: { numericCopies: 8, faceCopies: 6, aceCopies: 8 },
  initiativeChoice: true,
  wildJokers: true,
  defenseHealGuard: 2,
  // A compra reduzida (regra 15, autor em 2026-12-08; antes, a BURN de 2026-10-31): cada especial na mão é uma carta a menos no Equipar,
  // e a especial que ainda passasse de 4 volta ao monte embaralhado, em vez de ir ao cemitério.
  specialLimit: { max: 4, penalty: 'RETURN' },
  // A Ressurreição no instante da quadra (ponto 16, autor em 2026-11-03).
  resurrectOnQuad: true,
  // Ressurreição no mesmo turno, bloqueio de três rodadas e Mausoléu (2026-12-07).
  resurrectSameTurn: true,
  // O Roubo com o buff da fileira, sem o K anular (decisoes.md 2026-11-16 (1) e (3)).
  stealBuffed: true,
  // A carta do Ataque fica contra a Defesa vazia (regra 8, decisoes.md 2026-11-30 (1)).
  keepAttackOnEmptyDefense: true,
  // Quem tem a iniciativa põe 1 J e 1 Q por turno nos Bônus (regra 10, decisoes.md 2026-12-01 (25)). Substitui no padrão o corte ao
  // receber da regra 9 (`initiativeFaceCap`), que fica no motor só para os replays gravados nela.
  initiativeBuffCap: true,
  // O Roubo S+: 2 Ases roubam um J ou uma Q dos Bônus do oponente (spec 2026-12-03-roubo-s-mais-design.md).
  superSteal: true,
  // Regras 16 (spec 2026-12-08-reflect-quebra-q-e-defender-design.md): o Reflect quebra as Q de quem atacou e 1 K segura o dano devolvido;
  // na escolha da ordem, Defender toma o lugar de atacar em segundo.
  reflectBreaksDefenseBuffs: true,
  defendChoice: true,
  // Regras 17 (autor em 2026-12-15): na janela da jogada de K, a Armadilha mira J, Q ou K, como contra o ataque.
  kingReactionAnyTarget: true,
  // Regras 18 (spec 2026-12-16-slot-da-sorte-design.md): a quina numérica abre o Slot da Sorte.
  luckSlot: true,
  // Regras 19 (autor em 2026-12-21): J, Q e K também se equipam nas duas rodadas de Equipar do começo, sem efeito até a 3ª rodada.
  openingSpecials: true,
  // Regras 25 (autor em 2026-12-24): em cada uma dessas duas rodadas, até uma de cada tipo, para os dois jogadores (nas regras 21, uma só ao todo).
  openingOnePerKind: true,
  // Regras 26 (autor em 2026-12-24): nelas o Selvagem também se equipa, como J ou como Q, na vaga desse papel.
  openingWild: true,
  // Regras 20 (autor em 2026-12-22): a trinca numérica formada no turno de quem está sem a iniciativa vale uma Compra extra.
  extraDraw: true,
  // Regras 22 (autor em 2026-12-23): a trinca do Equipar da rodada 4 em diante também vale.
  extraDrawFromEquip: true,
  // Regras 24 (autor em 2026-12-24): a do Equipar é usada na hora, numa janela logo depois da revelação, como a Ressurreição.
  extraDrawWindow: true,
  // Regras 29 (autor em 2027-01-02): com as duas fileiras cheias, a numérica comprada também pode ser descartada, como no Equipar.
  extraDrawDiscard: true,
  // Regras 27 (autor em 2026-12-28): o Roubo de vida depois do Ataque Absoluto, e o J ou a Q a mais que reativa o Absoluto.
  lifeSteal: { base: 20, perKing: 10 },
  // Regras 28 (autor em 2026-12-31): Veneno, Morte, Silêncio, Congelamento e Purificação, com pares da mão.
  effects: EFFECT_RULES,
};

export type ConfigOverrides = Partial<Omit<RulesConfig, 'deck'>> & {
  deck?: Partial<RulesConfig['deck']>;
};

/** Monta uma config a partir do padrão. */
export function makeConfig(overrides: ConfigOverrides = {}): RulesConfig {
  const disablesQuadWindow = Object.hasOwn(overrides, 'resurrectOnQuad') && overrides.resurrectOnQuad !== true;
  const inheritSameTurn = !Object.hasOwn(overrides, 'resurrectSameTurn');
  return {
    ...DEFAULT_CONFIG,
    ...overrides,
    ...(disablesQuadWindow && inheritSameTurn ? { resurrectSameTurn: false } : {}),
    deck: { ...DEFAULT_CONFIG.deck, ...overrides.deck },
  };
}

const isInt = (n: number, min: number, max = Number.MAX_SAFE_INTEGER): boolean =>
  Number.isInteger(n) && n >= min && n <= max;

/**
 * Quantas especiais a mão de `handCount` cartas ainda deve descartar na rodada de Equipar: só com a penalidade `CHOOSE` do limite
 * de especiais (E3); nas outras formas (e sem limite), 0.
 */
export function discardsOwed(config: Pick<RulesConfig, 'specialLimit'>, handCount: number): number {
  const limit = config.specialLimit;
  return limit?.penalty === 'CHOOSE' ? Math.max(0, handCount - limit.max) : 0;
}

/**
 * O limite da iniciativa ao pôr nos Bônus (regra 10) barra o papel `role` para `player`: a chave ligada, `player` com a iniciativa e o papel
 * já posto neste turno. Serve ao `legalActions` (pela visão) e ao `playJ`/`playQ` (pelo estado).
 */
export function initiativeBlocks(
  source: { config: Pick<RulesConfig, 'initiativeBuffCap'>; initiative: PlayerId; turnBuffs: TurnBuffs },
  player: PlayerId,
  role: 'J' | 'Q',
): boolean {
  return source.config.initiativeBuffCap === true && source.initiative === player && source.turnBuffs[role];
}

function validEffects(effects: NonNullable<RulesConfig['effects']>): boolean {
  const { poison, death, silence, freeze } = effects ?? {};
  return [poison?.damage, poison?.rounds, death?.rounds, silence?.turns, freeze?.rounds].every((n) => isInt(n, 1));
}

export function validateConfig(c: RulesConfig): ConfigError | null {
  // A config pode vir de JSON ou de outro pacote: sem o objeto (ou sem o baralho), a resposta é o erro, não um TypeError.
  if (typeof c !== 'object' || c === null) return { code: 'INVALID_CONFIG', message: 'a config deve ser um objeto' };
  if (typeof c.deck !== 'object' || c.deck === null) {
    return { code: 'INVALID_CONFIG', message: 'deck deve ser um objeto { numericCopies, faceCopies }' };
  }
  const checks: Array<[boolean, string]> = [
    [isInt(c.hp, 1), 'hp deve ser um inteiro ≥ 1'],
    [isInt(c.rowLimit, 1), 'rowLimit deve ser um inteiro ≥ 1'],
    [isInt(c.buffLimit, 1), 'buffLimit deve ser um inteiro ≥ 1'],
    [isInt(c.cardsPerEquip, 1), 'cardsPerEquip deve ser um inteiro ≥ 1'],
    [isInt(c.exodiaGuard, 1), 'exodiaGuard deve ser um inteiro ≥ 1'],
    [isInt(c.resurrectMinRounds, 0), 'resurrectMinRounds deve ser um inteiro ≥ 0'],
    [isInt(c.deck.numericCopies, 1, 8), 'deck.numericCopies deve ser um inteiro entre 1 e 8'],
    [isInt(c.deck.faceCopies, 0, 8), 'deck.faceCopies deve ser um inteiro entre 0 e 8'],
    [c.deck.aceCopies === undefined || isInt(c.deck.aceCopies, 0, 8), 'deck.aceCopies deve ser um inteiro entre 0 e 8'],
    [c.defenseHealGuard === undefined || isInt(c.defenseHealGuard, 1), 'defenseHealGuard deve ser um inteiro ≥ 1'],
    [
      c.specialLimit === undefined ||
        (typeof c.specialLimit === 'object' &&
          c.specialLimit !== null &&
          isInt(c.specialLimit.max, 3) &&
          ['BURN', 'CHOOSE', 'FEWER', 'RETURN'].includes(c.specialLimit.penalty)),
      'specialLimit deve ser { max: inteiro ≥ 3, penalty: BURN | CHOOSE | FEWER | RETURN }',
    ],
    [c.resurrectOnQuad === undefined || typeof c.resurrectOnQuad === 'boolean', 'resurrectOnQuad deve ser verdadeiro ou falso'],
    [c.resurrectSameTurn === undefined || typeof c.resurrectSameTurn === 'boolean', 'resurrectSameTurn deve ser verdadeiro ou falso'],
    [c.resurrectSameTurn !== true || c.resurrectOnQuad === true, 'resurrectSameTurn exige resurrectOnQuad'],
    [c.stealBuffed === undefined || typeof c.stealBuffed === 'boolean', 'stealBuffed deve ser verdadeiro ou falso'],
    [
      c.keepAttackOnEmptyDefense === undefined || typeof c.keepAttackOnEmptyDefense === 'boolean',
      'keepAttackOnEmptyDefense deve ser verdadeiro ou falso',
    ],
    [
      c.initiativeFaceCap === undefined || typeof c.initiativeFaceCap === 'boolean',
      'initiativeFaceCap deve ser verdadeiro ou falso',
    ],
    [
      c.initiativeBuffCap === undefined || typeof c.initiativeBuffCap === 'boolean',
      'initiativeBuffCap deve ser verdadeiro ou falso',
    ],
    [c.superSteal === undefined || typeof c.superSteal === 'boolean', 'superSteal deve ser verdadeiro ou falso'],
    [
      c.reflectBreaksDefenseBuffs === undefined || typeof c.reflectBreaksDefenseBuffs === 'boolean',
      'reflectBreaksDefenseBuffs deve ser verdadeiro ou falso',
    ],
    [c.defendChoice === undefined || typeof c.defendChoice === 'boolean', 'defendChoice deve ser verdadeiro ou falso'],
    [c.luckSlot === undefined || typeof c.luckSlot === 'boolean', 'luckSlot deve ser verdadeiro ou falso'],
    [c.openingSpecials === undefined || typeof c.openingSpecials === 'boolean', 'openingSpecials deve ser verdadeiro ou falso'],
    [
      c.openingSingleSpecial === undefined || typeof c.openingSingleSpecial === 'boolean',
      'openingSingleSpecial deve ser verdadeiro ou falso',
    ],
    [c.openingOnePerKind === undefined || typeof c.openingOnePerKind === 'boolean', 'openingOnePerKind deve ser verdadeiro ou falso'],
    [c.openingWild === undefined || typeof c.openingWild === 'boolean', 'openingWild deve ser verdadeiro ou falso'],
    [c.extraDraw === undefined || typeof c.extraDraw === 'boolean', 'extraDraw deve ser verdadeiro ou falso'],
    [
      c.extraDrawFromEquip === undefined || typeof c.extraDrawFromEquip === 'boolean',
      'extraDrawFromEquip deve ser verdadeiro ou falso',
    ],
    [c.extraDrawWindow === undefined || typeof c.extraDrawWindow === 'boolean', 'extraDrawWindow deve ser verdadeiro ou falso'],
    [c.extraDrawDiscard === undefined || typeof c.extraDrawDiscard === 'boolean', 'extraDrawDiscard deve ser verdadeiro ou falso'],
    [
      c.lifeSteal === undefined ||
        (typeof c.lifeSteal === 'object' && c.lifeSteal !== null && isInt(c.lifeSteal.base, 0, 100) && isInt(c.lifeSteal.perKing, 0, 100)),
      'lifeSteal deve ser { base, perKing }, inteiros de 0 a 100',
    ],
    [
      c.effects === undefined || validEffects(c.effects),
      'effects deve ser { poison: { damage, rounds }, death: { rounds }, silence: { turns }, freeze: { rounds } }, inteiros ≥ 1',
    ],
    [
      c.kingReactionAnyTarget === undefined || typeof c.kingReactionAnyTarget === 'boolean',
      'kingReactionAnyTarget deve ser verdadeiro ou falso',
    ],
  ];
  for (const [ok, message] of checks) {
    if (!ok) return { code: 'INVALID_CONFIG', message };
  }
  // Garantia de compra (spec §1.4): numéricas nunca ficam na mão; o campo comporta 4 × rowLimit.
  const maxOnField = 4 * c.rowLimit;
  const budget = 9 * c.deck.numericCopies - 2 * c.cardsPerEquip;
  if (maxOnField > budget) {
    return {
      code: 'INVALID_CONFIG',
      message: `rowLimit ${c.rowLimit} quebra a garantia de compra: 4 × rowLimit deve ser ≤ ${budget}`,
    };
  }
  return null;
}
