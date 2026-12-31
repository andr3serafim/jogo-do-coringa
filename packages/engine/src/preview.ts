import { attackPower, defenseBase, defensePower, type AttackSide, type DefenseSide } from './combat.ts';
import { isSilenced } from './effects.ts';
import type { NumCard, PlayerEffects, PlayerView, RowName, RulesConfig } from './types.ts';

export type AttackOutcome = 'NO_ATTACK' | 'DAMAGE' | 'GUARD_ABSORBS' | 'ABSOLUTE_DEFENSE' | 'REFLECTED';

/** O que a conta de combate precisa de cada lado: serve para `PlayerState`, `PublicPlayer` e `SelfView`. */
export interface CombatSide extends AttackSide, DefenseSide {
  guard: readonly unknown[];
  reflect: unknown | null;
  absoluteDefense: boolean;
  absoluteSpent?: boolean;
  effects?: PlayerEffects;
}

export interface AttackPreview {
  outcome: AttackOutcome;
  /** ATK do atacante (com o multiplicador). */
  attack: number;
  /** DEF usada na conta; no Reflect, a DEF base do atacante (sem os Q; regra 7). */
  defense: number;
  /** max(0, attack − defense). */
  net: number;
  /** Dano na vida do defensor. */
  damage: number;
  /** Dano na vida do atacante (Reflect). */
  reflected: number;
  /** Ataque Absoluto (nJ ≥ buffLimit). */
  absolute: boolean;
  /** Quantas cartas quebram em cada pilha. `attackerDefenseBuffs`: as Q de quem atacou, só no Reflect das regras 16. */
  breaks: { defenderGuard: number; attackerGuard: number; attackerDefenseBuffs?: number };
  /** O Roubo de vida deste golpe (regras 27): a porcentagem e a cura, sem o corte da vida inicial. Só existe quando o golpe cura. */
  lifeSteal?: { percent: number; heal: number };
}

/**
 * Ataque Absoluto armado (spec 1 §1.6): `buffLimit` J, ou Selvagens no papel de J, nos buffs de ataque. Vale de cada lado e com
 * o Ataque vazio (a marca de estado da mesa); a prévia e a resolução usam a mesma regra. O Absoluto já usado por estes J (regras 27) não está
 * armado: no lugar dele vale o Roubo de vida.
 */
export function absoluteAttackArmed(side: Pick<CombatSide, 'attackBuffs' | 'absoluteSpent' | 'effects'>, config: Pick<RulesConfig, 'buffLimit'>): boolean {
  return !isSilenced(side) && side.attackBuffs.length >= config.buffLimit && side.absoluteSpent !== true;
}

/** O Roubo de vida está ligado (regras 27): os `buffLimit` J, com o Ataque Absoluto deles já usado. */
export function lifeStealActive(side: Pick<CombatSide, 'attackBuffs' | 'absoluteSpent'>, config: Pick<RulesConfig, 'buffLimit' | 'lifeSteal'>): boolean {
  return config.lifeSteal !== undefined && side.absoluteSpent === true && side.attackBuffs.length >= config.buffLimit;
}

/** A porcentagem do dano que o Roubo de vida cura, com os K da própria Guarda. */
export function lifeStealPercent(side: { guard: readonly unknown[] }, config: Pick<RulesConfig, 'lifeSteal'>): number {
  const rule = config.lifeSteal;
  return rule ? rule.base + rule.perKing * side.guard.length : 0;
}

/** A cura de um golpe de `damage`: para cima, então todo golpe que tira vida cura pelo menos 1. */
export function lifeStealHeal(damage: number, percent: number): number {
  return Math.ceil((damage * percent) / 100);
}

/**
 * A conta de um ataque, sem tocar no estado — spec 1 §1.6, §1.8 e §1.9.
 * `resolveAttack` aplica os efeitos a partir deste resultado: é a mesma conta.
 */
export function previewBetween(
  attacker: CombatSide,
  defender: CombatSide,
  config: Pick<RulesConfig, 'buffLimit' | 'reflectBreaksDefenseBuffs' | 'lifeSteal'>,
): AttackPreview {
  const breaks: AttackPreview['breaks'] = { defenderGuard: 0, attackerGuard: 0 };
  if (attacker.attackRow.length === 0) {
    return { outcome: 'NO_ATTACK', attack: 0, defense: 0, net: 0, damage: 0, reflected: 0, absolute: false, breaks };
  }
  const absolute = absoluteAttackArmed(attacker, config);
  const attack = attackPower(attacker);

  if (defender.reflect) {
    // Regra 7 (decisoes.md 2026-11-24 (4)): volta ATK − DEF base de quem atacou, sem o ÷ 2; os K dele quebram, os Q ficam.
    const defense = defenseBase(attacker);
    const net = Math.max(0, attack - defense);
    // Contra um atacante sob Defesa Absoluta o Reflect é anulado: segura o golpe (o dono leva 0), mas não devolve dano nem quebra
    // Q e K (autor, 2026-10-30).
    if (attacker.absoluteDefense) return { outcome: 'REFLECTED', attack, defense, net, damage: 0, reflected: 0, absolute, breaks };
    if (config.reflectBreaksDefenseBuffs === true) {
      // Regras 16: as Q de quem atacou quebram sempre; a Guarda dele segura o dano devolvido como no ataque normal (1 K, ou todos os K
      // e o dano passa contra o Ataque Absoluto, mesmo com dano 0).
      breaks.attackerDefenseBuffs = attacker.defenseBuffs.length;
      let reflected = net;
      if (absolute) breaks.attackerGuard = attacker.guard.length;
      else if (net > 0 && attacker.guard.length > 0) {
        breaks.attackerGuard = 1;
        reflected = 0;
      }
      return { outcome: 'REFLECTED', attack, defense, net, damage: 0, reflected, absolute, breaks };
    }
    breaks.attackerGuard = attacker.guard.length;
    return { outcome: 'REFLECTED', attack, defense, net, damage: 0, reflected: net, absolute, breaks };
  }

  const defense = defensePower(defender);
  const net = Math.max(0, attack - defense);
  if (absolute) breaks.defenderGuard = defender.guard.length;
  if (defender.absoluteDefense) {
    if (!absolute) return { outcome: 'ABSOLUTE_DEFENSE', attack, defense, net, damage: 0, reflected: 0, absolute, breaks };
    return { outcome: 'DAMAGE', attack, defense, net, damage: net, reflected: 0, absolute, breaks };
  }
  if (net > 0 && defender.guard.length > 0 && !absolute) {
    breaks.defenderGuard = 1;
    return { outcome: 'GUARD_ABSORBS', attack, defense, net, damage: 0, reflected: 0, absolute, breaks };
  }
  if (net > 0 && lifeStealActive(attacker, config)) {
    const percent = lifeStealPercent(attacker, config);
    return { outcome: 'DAMAGE', attack, defense, net, damage: net, reflected: 0, absolute, breaks, lifeSteal: { percent, heal: lifeStealHeal(net, percent) } };
  }
  return { outcome: 'DAMAGE', attack, defense, net, damage: net, reflected: 0, absolute, breaks };
}

/** Prévia do ataque de `attacker` ('self' = você, 'opponent' = o oponente) a partir da visão pública. */
export function previewAttack(view: PlayerView, attacker: 'self' | 'opponent'): AttackPreview {
  return attacker === 'self'
    ? previewBetween(view.self, view.opponent, view.config)
    : previewBetween(view.opponent, view.self, view.config);
}

/**
 * O valor do Roubo. Com `stealBuffed` (decisoes.md 2026-11-16 (1) e (3)): a carta com o buff da fileira de onde ela sai, valor × (1 + nº
 * de J) do Ataque e valor × (1 + nº de Q) da Defesa, sem o bônus de quadra, contado no instante do Roubo (os buffs são da fileira e
 * ficam). Sem a chave (replays de antes): o valor seco.
 */
export function stealAmount(
  card: Pick<NumCard, 'value'>,
  fromRow: RowName,
  victim: { attackBuffs: readonly unknown[]; defenseBuffs: readonly unknown[] },
  config: Pick<RulesConfig, 'stealBuffed'>,
): number {
  if (config.stealBuffed !== true) return card.value;
  return card.value * (1 + (fromRow === 'ATK' ? victim.attackBuffs.length : victim.defenseBuffs.length));
}

/** O efeito de um Roubo na vida: o valor (`stealAmount`), o dano que sai de fato e a cura. */
export interface StealOutcome {
  value: number;
  /** Nunca mata: a vida da vítima fica em no mínimo 1. 0 quando um K anula (`blocked`, só sem `stealBuffed`). */
  damage: number;
  /** A cura de quem rouba, cheia mesmo quando o dano sai menor, até a vida inicial. */
  heal: number;
  blocked: boolean;
}

/** A conta do Roubo de `value` (o `stealAmount` da carta), a mesma do motor e da prévia da mesa. */
export function stealOutcome(
  value: number,
  victim: { hp: number; guard: readonly unknown[] },
  thief: { hp: number },
  config: Pick<RulesConfig, 'hp' | 'stealBuffed'>,
): StealOutcome {
  const blocked = config.stealBuffed !== true && victim.guard.length > 0;
  return {
    value,
    damage: blocked ? 0 : Math.max(0, Math.min(value, victim.hp - 1)),
    heal: Math.max(0, Math.min(value, config.hp - thief.hp)),
    blocked,
  };
}

/** A prévia de roubar a carta `targetId` das fileiras do oponente; `null` se ela não está lá. */
export function stealPreview(view: PlayerView, targetId: string): StealOutcome | null {
  const { opponent } = view;
  const fromRow: RowName | null = opponent.attackRow.some((c) => c.id === targetId)
    ? 'ATK'
    : opponent.defenseRow.some((c) => c.id === targetId)
      ? 'DEF'
      : null;
  if (fromRow === null) return null;
  const card = (fromRow === 'ATK' ? opponent.attackRow : opponent.defenseRow).find((c) => c.id === targetId)!;
  return stealOutcome(stealAmount(card, fromRow, opponent, view.config), opponent, view.self, view.config);
}
