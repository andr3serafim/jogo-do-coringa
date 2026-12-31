import { isFrozen } from './effects.ts';
import { luckBonus } from './luck-slot.ts';
import { openingSpecialsOn } from './opening.ts';
import { previewBetween } from './preview.ts';
import { quadBonus, reevaluateQuads } from './quads.ts';
import { finishGame, getPlayer, isGameOver, opponentOf, toGraveyard } from './state.ts';
import type { GameEvent, GameState, LuckPrize, NumCard, PlayerId, PlayerState, RulesConfig, SpecialCard } from './types.ts';

const sum = (cards: NumCard[]): number => cards.reduce((total, c) => total + c.value, 0);

/** Lado que ataca: basta a fileira e os buffs (serve para `PlayerState`, `PublicPlayer` e `SelfView`). */
export interface AttackSide {
  attackRow: NumCard[];
  attackBuffs: SpecialCard[];
  luckPrizes?: readonly LuckPrize[];
}

/** Lado que defende: basta a fileira e os buffs; `defending`, quem escolheu Defender na rodada (regras 16). */
export interface DefenseSide {
  defenseRow: NumCard[];
  defenseBuffs: SpecialCard[];
  defending?: boolean;
  luckPrizes?: readonly LuckPrize[];
}

export function attackBase(p: AttackSide): number {
  return sum(p.attackRow) + quadBonus(p.attackRow) + luckBonus(p.luckPrizes, 'ATK', p.attackRow);
}

export function defenseBase(p: DefenseSide): number {
  return sum(p.defenseRow) + quadBonus(p.defenseRow) + luckBonus(p.luckPrizes, 'DEF', p.defenseRow);
}

/** ATK = (soma + bônus) × (1 + nJ) — spec §1.9. */
export function attackPower(p: AttackSide): number {
  return attackBase(p) * (1 + p.attackBuffs.length);
}

/**
 * Os Q do limite (4) na Defesa, com ou sem o escudo da Defesa Absoluta (`absoluteDefense`), que acaba sem tirar Q.
 */
export function fullDefense(p: { defenseBuffs: readonly unknown[] }, config: Pick<RulesConfig, 'buffLimit'>): boolean {
  return p.defenseBuffs.length >= config.buffLimit;
}

/**
 * A Fortaleza segura a frente da Defesa depois dos ataques, mas só enquanto a fileira de Defesa não estiver cheia
 * (decisão do autor em 2026-12-04): com a fileira cheia (`rowLimit` cartas), a frente volta a sair depois do ataque,
 * como sem Fortaleza. O escudo (`absoluteDefense`) não muda: a imunidade a dano continua valendo até o fim do turno.
 */
export function fortressKeepsFront(
  p: { defenseBuffs: readonly unknown[]; defenseRow: readonly unknown[] },
  config: Pick<RulesConfig, 'buffLimit' | 'rowLimit'>,
): boolean {
  return fullDefense(p, config) && p.defenseRow.length < config.rowLimit;
}

/**
 * DEF = (soma + bônus) × (1 + nQ). Quem defende (regras 16) tem a base dobrada antes dos Q: 30 com 2 Q dá 30 × 2 × 3 = 180. Só a conta do
 * ataque passa por aqui: a cura passiva (`defenseHealOf`) e o Roubo (`stealAmount`) não dobram.
 */
export function defensePower(p: DefenseSide): number {
  return defenseBase(p) * (p.defending === true ? 2 : 1) * (1 + p.defenseBuffs.length);
}

export function attackValue(p: PlayerState): number {
  return attackPower(p);
}

export function defenseValue(p: PlayerState): number {
  return defensePower(p);
}

/** Cura `amount` até a vida inicial (E3): o evento diz quanto entrou de fato. */
export function heal(s: GameState, p: PlayerState, amount: number, source: 'STEAL' | 'DEFENSE', card: NumCard, ev: GameEvent[]): void {
  const healed = Math.max(0, Math.min(amount, s.config.hp - p.hp));
  p.hp += healed;
  ev.push({ type: 'Healed', player: p.id, amount: healed, source, card });
}

/**
 * A cura passiva está ligada (E3): `defenseHealGuard` K ou mais na Guarda. Vale de cada lado (a marca de estado da mesa); a cura
 * usa a mesma regra. Sem o campo (replays de antes da E3), nunca.
 */
export function defenseHealActive(side: { guard: SpecialCard[] }, config: Pick<RulesConfig, 'defenseHealGuard'>): boolean {
  const guard = config.defenseHealGuard;
  return guard !== undefined && side.guard.length >= guard;
}

/**
 * Cura passiva (E3): com `defenseHealGuard` K ou mais na Guarda, cada numérica da própria Fileira de Defesa que vai ao cemitério
 * cura valor × (1 + nº de Q). Conferida quando a carta chega ao cemitério, depois dos K que o mesmo golpe quebrou ([I]). A
 * Devastação não chama: as cartas destruídas por ela não curam.
 */
export function healFromDefense(s: GameState, p: PlayerState, cards: NumCard[], ev: GameEvent[]): void {
  // Ativa desde o Equipar do começo, a cura só começa a valer na 3ª rodada (regras 19).
  if (!defenseHealActive(p, s.config) || openingSpecialsOn(s.config, s.round)) return;
  for (const card of cards) heal(s, p, defenseHealOf(card, p), 'DEFENSE', card, ev);
}

/**
 * O bruto da cura passiva de uma carta da Defesa: valor × (1 + nº de Q). A interface o usa para explicar a conta (bloco A dos pontos do
 * playtest, ponto 9); o que entra na vida é o `amount` do `Healed`, até a vida inicial.
 */
export function defenseHealOf(card: NumCard, side: { defenseBuffs: readonly SpecialCard[] }): number {
  return card.value * (1 + side.defenseBuffs.length);
}

function loseHp(s: GameState, victim: PlayerState, amount: number, dealer: PlayerState, ev: GameEvent[]): void {
  if (amount <= 0) return;
  victim.hp -= amount;
  dealer.damageThisRound += amount;
  if (victim.hp <= 0) finishGame(s, { kind: 'WIN', winner: dealer.id, reason: 'HP' }, ev);
}

/** O Roubo de vida (regras 27): cura quem atacou, até a vida inicial. A conta vem da prévia, e o golpe que mata não chega aqui. */
function stealLife(s: GameState, p: PlayerState, damage: number, { percent, heal: gross }: { percent: number; heal: number }, ev: GameEvent[]): void {
  const amount = Math.max(0, Math.min(gross, s.config.hp - p.hp));
  p.hp += amount;
  ev.push({ type: 'LifeStolen', player: p.id, damage, percent, gross, amount });
}

function breakGuards(s: GameState, p: PlayerState, count: number, ev: GameEvent[]): void {
  if (count <= 0) return;
  const broken = p.guard.splice(0, count);
  toGraveyard(s, broken);
  ev.push({ type: 'GuardBroken', player: p.id, cards: broken });
}

/**
 * Passos 2 a 10 da spec §1.9. A janela de reação (passo 1) já aconteceu.
 * A conta vem de `previewBetween`, a mesma que a interface mostra; aqui só se aplicam os efeitos.
 */
export function resolveAttack(s: GameState, attackerId: PlayerId, ev: GameEvent[]): void {
  const attacker = getPlayer(s, attackerId);
  const defender = opponentOf(s, attackerId);
  const result = previewBetween(attacker, defender, s.config);
  const { absolute } = result;
  // O Ataque Absoluto é anunciado antes de tudo, também contra um Reflect (que o intercepta: os K do dono ficam). O J que ele
  // gasta sai no fim, depois da carta da frente do Ataque.
  if (absolute) ev.push({ type: 'AbsoluteAttack', player: attacker.id });

  if (result.outcome === 'REFLECTED') {
    const reflect = defender.reflect;
    if (!reflect) throw new Error('prévia de Reflect sem Reflect ativo');
    defender.reflect = null;
    // Regras 16 (`reflectBreaksDefenseBuffs`): as Q de quem atacou quebram, e a Guarda segura como no ataque normal. Sem a chave, a regra 7
    // (decisoes.md 2026-11-24 (4)): os K quebram todos e os Q ficam. Quantos de cada vêm da prévia.
    const brokenQ = attacker.defenseBuffs.splice(0, result.breaks.attackerDefenseBuffs ?? 0);
    if (brokenQ.length > 0) {
      toGraveyard(s, brokenQ);
      ev.push({ type: 'DefenseBuffsBroken', player: attacker.id, cards: brokenQ });
    }
    breakGuards(s, attacker, result.breaks.attackerGuard, ev);
    toGraveyard(s, [reflect.k, reflect.j, reflect.q]);
    ev.push({ type: 'ReflectTriggered', owner: defender.id, attacker: attacker.id, damage: result.reflected });
    loseHp(s, attacker, result.reflected, defender, ev);
  } else {
    breakGuards(s, defender, result.breaks.defenderGuard, ev);
    ev.push({
      type: 'DamageDealt',
      attacker: attacker.id,
      defender: defender.id,
      attack: result.attack,
      defense: result.defense,
      damage: result.damage,
    });
    loseHp(s, defender, result.damage, attacker, ev);
  }
  if (isGameOver(s)) return;
  if (result.lifeSteal) stealLife(s, attacker, result.damage, result.lifeSteal, ev);

  // Contra a Defesa vazia (também a de quem refletiu), a frente do Ataque fica (decisoes.md 2026-11-30 (1)); sem a chave (replays de
  // antes da regra 8), sai como antes.
  const keptAtk = s.config.keepAttackOnEmptyDefense === true && defender.defenseRow.length === 0 ? attacker.attackRow[0] : undefined;
  if (isFrozen(attacker, 'ATK')) {
    ev.push({ type: 'RowCardKept', player: attacker.id, row: 'ATK', card: attacker.attackRow[0], reason: 'FROZEN' });
  } else if (keptAtk) {
    ev.push({ type: 'RowCardKept', player: attacker.id, row: 'ATK', card: keptAtk, reason: 'EMPTY_DEFENSE' });
  } else {
    const removedAtk = attacker.attackRow.splice(0, 1);
    toGraveyard(s, removedAtk);
    ev.push({ type: 'CardsRemovedFromRow', player: attacker.id, row: 'ATK', cards: removedAtk });
  }
  // Com os 4 Q (no escudo ou depois dele) e a fileira de Defesa não cheia, a frente da Defesa de quem foi atacado, ou de
  // quem refletiu, fica. Com a fileira cheia, a Fortaleza não segura mais a frente: ela sai depois do ataque.
  if (isFrozen(defender, 'DEF') && defender.defenseRow.length > 0) {
    ev.push({ type: 'RowCardKept', player: defender.id, row: 'DEF', card: defender.defenseRow[0], reason: 'FROZEN' });
  } else if (!fortressKeepsFront(defender, s.config) && defender.defenseRow.length > 0) {
    const removedDef = defender.defenseRow.splice(0, 1);
    toGraveyard(s, removedDef);
    ev.push({ type: 'CardsRemovedFromRow', player: defender.id, row: 'DEF', cards: removedDef });
    healFromDefense(s, defender, removedDef, ev);
  }
  if (absolute && s.config.lifeSteal !== undefined) {
    // Regras 27: nenhum J sai. O Absoluto destes J está usado, e o Roubo de vida vale do próximo ataque em diante.
    attacker.absoluteSpent = true;
    ev.push({ type: 'LifeStealReady', player: attacker.id });
  } else if (absolute) {
    const consumed = attacker.attackBuffs.splice(0, 1);
    toGraveyard(s, consumed);
    ev.push({ type: 'BuffRemoved', player: attacker.id, cards: consumed });
  }
  reevaluateQuads(s, attacker, ev);
  reevaluateQuads(s, defender, ev);
}
