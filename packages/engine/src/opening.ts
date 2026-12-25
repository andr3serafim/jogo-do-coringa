// Regras 19 (autor em 2026-12-21): nas duas rodadas de Equipar do começo, J, Q e K da mão também se equipam (J nos Bônus de Ataque, Q nos de
// Defesa, K na Guarda), em segredo, junto com as numéricas, e revelados com elas. Nenhum efeito acontece nesse momento: sem janela de reação,
// sem escudo da Defesa Absoluta (liga no começo da 3ª rodada), sem Juízo Final (travado: `exodiaLocked`) e sem cura passiva até a 3ª rodada.
// O Ás fica na mão. Regras 25 (autor em 2026-12-24): até uma de cada tipo por rodada, para os dois (`openingOnePerKind`). Regras 26 (autor em
// 2026-12-24): o Selvagem entra como J ou como Q, na vaga desse papel (`openingWild`); antes, ele ficava na mão. Valem também o limite dos Bônus
// (`buffLimit`) e o da Guarda (até `exodiaGuard` K). Nos replays de antes: uma só ao todo (regras 21, `openingSingleSpecial`) ou quantas couberem
// (regras 19 e 20), com o limite da iniciativa (1 J e 1 Q por rodada para quem a tem).
import { fail } from './errors.ts';
import type { EquipSpecial, PlayerId, RulesConfig, SpecialCard } from './types.ts';

/**
 * Quantos K cabem na Guarda (regras 19, o autor em 2026-12-21: nunca 5 ou mais): `exodiaGuard`. Sem a chave (replays de antes), sem limite.
 */
export function guardLimit(config: Pick<RulesConfig, 'openingSpecials' | 'exodiaGuard'>): number {
  return config.openingSpecials === true ? config.exodiaGuard : Infinity;
}

/** As rodadas de Equipar do começo, antes do primeiro Ataque. */
export const OPENING_ROUNDS = 2;

/** O Equipar do começo com as especiais ligadas (regras 19); nele, os efeitos (cura passiva, escudo, Juízo Final) esperam a 3ª rodada. */
export function openingSpecialsOn(config: Pick<RulesConfig, 'openingSpecials'>, round: number): boolean {
  return config.openingSpecials === true && round <= OPENING_ROUNDS;
}

/** Quantas especiais da mão, ao todo, cada jogador equipa numa rodada de Equipar do começo: uma nas regras 21; fora delas, quantas couberem (`openingRoom`). */
export function openingLimit(config: Pick<RulesConfig, 'openingSingleSpecial'>): number {
  return config.openingSingleSpecial === true ? 1 : Infinity;
}

export type OpeningKind = 'J' | 'Q' | 'K';

/** As especiais da mão que o Equipar do começo aceita: J, Q, K e, nas regras 26, o Selvagem. O Ás, nunca. */
export function isOpeningSpecial(config: Pick<RulesConfig, 'openingWild'>, card: SpecialCard): boolean {
  return card.kind === 'WILD' ? config.openingWild === true : card.kind !== 'A';
}

/** O id da carta de uma especial do Equipar do começo, com ou sem o papel do Selvagem. */
export const equipSpecialId = (special: EquipSpecial): string => (typeof special === 'string' ? special : special.cardId);

/** Uma especial do Equipar do começo já conferida: a carta da mão e o papel com que ela entra. */
export interface OpeningPick {
  card: SpecialCard;
  role: OpeningKind;
}

export interface OpeningSide {
  hand: readonly SpecialCard[];
  attackBuffs: readonly SpecialCard[];
  defenseBuffs: readonly SpecialCard[];
  guard: readonly SpecialCard[];
}

/** O Equipar do começo limita quantas especiais entram por rodada (regras 21 ou 25), e não só o espaço da mesa. */
export function openingIsLimited(config: Pick<RulesConfig, 'openingSingleSpecial' | 'openingOnePerKind'>): boolean {
  return config.openingSingleSpecial === true || config.openingOnePerKind === true;
}

/**
 * Quantos J, Q e K ainda cabem nesta rodada: o limite dos Bônus; na Guarda, até `exodiaGuard` K (o autor, 2026-12-21: o máximo são 4, e o que
 * passa fica na mão); e um de cada (regras 25), ou, antes delas, 1 J e 1 Q para quem tem a iniciativa.
 */
export function openingRoom(
  config: Pick<RulesConfig, 'buffLimit' | 'initiativeBuffCap' | 'exodiaGuard' | 'openingSpecials' | 'openingOnePerKind'>,
  side: OpeningSide,
  hasInitiative: boolean,
): { J: number; Q: number; K: number } {
  const each = config.openingOnePerKind === true ? 1 : Infinity;
  const cap = config.initiativeBuffCap === true && hasInitiative ? 1 : each;
  return {
    J: Math.max(0, Math.min(cap, config.buffLimit - side.attackBuffs.length)),
    Q: Math.max(0, Math.min(cap, config.buffLimit - side.defenseBuffs.length)),
    K: Math.max(0, Math.min(each, guardLimit(config) - side.guard.length)),
  };
}

/** A carta e o papel de uma escolha: o J, a Q e o K pelo tipo; o Selvagem (regras 26), como J ou Q, o que a escolha disser. */
function openingPick(config: Pick<RulesConfig, 'openingWild'>, hand: readonly SpecialCard[], special: EquipSpecial): OpeningPick {
  const id = equipSpecialId(special);
  const card = hand.find((c) => c.id === id) ?? fail('CARD_NOT_IN_HAND', `a carta ${String(id)} não está na sua mão`);
  const wildAs = typeof special === 'string' ? undefined : special.wildAs;
  if (card.kind === 'WILD' && isOpeningSpecial(config, card)) {
    if (wildAs !== 'J' && wildAs !== 'Q') fail('INVALID_CARD', 'no Equipar do começo o Selvagem entra como J ou como Q');
    return { card, role: wildAs };
  }
  if (card.kind === 'WILD' || card.kind === 'A') fail('INVALID_CARD', `no Equipar do começo só se equipam J, Q${config.openingWild === true ? ', K e o Selvagem' : ' e K'}`);
  if (typeof special !== 'string') fail('INVALID_CARD', 'só o Selvagem escolhe o papel');
  return { card, role: card.kind };
}

/**
 * Confere as especiais escolhidas para o Equipar do começo e as devolve como cartas da mão com o papel, na ordem dada. Recusa fora do começo,
 * carta repetida, fora da mão, o Ás, o Selvagem sem papel ou antes das regras 26, mais de uma ao todo nas regras 21 (`openingLimit`), e J, Q ou
 * K além do que cabe (`openingRoom`; o Selvagem conta pelo papel).
 */
export function checkOpeningSpecials(
  config: Pick<RulesConfig, 'openingSpecials' | 'openingSingleSpecial' | 'openingOnePerKind' | 'openingWild' | 'buffLimit' | 'initiativeBuffCap' | 'exodiaGuard'>,
  round: number,
  side: OpeningSide,
  player: PlayerId,
  initiative: PlayerId,
  specials: readonly EquipSpecial[],
): OpeningPick[] {
  if (!Array.isArray(specials)) fail('INVALID_CARD', 'as especiais devem vir numa lista');
  if (specials.length === 0) return [];
  if (!openingSpecialsOn(config, round)) fail('WRONG_PHASE', 'as especiais só se equipam no Equipar das duas primeiras rodadas');
  if (specials.some((special) => typeof special !== 'string' && typeof (special as { cardId?: unknown } | null)?.cardId !== 'string')) {
    fail('INVALID_CARD', 'cada especial vem pelo id ou, no Selvagem, com o papel');
  }
  if (new Set(specials.map(equipSpecialId)).size !== specials.length) fail('INVALID_CARD', 'a mesma especial veio mais de uma vez');
  const picks = specials.map((special) => openingPick(config, side.hand, special));
  if (picks.length > openingLimit(config)) fail('BUFF_LIMIT', 'só cabe uma especial em cada rodada de Equipar do começo');
  const room = openingRoom(config, side, player === initiative);
  for (const role of ['J', 'Q', 'K'] as const) {
    const count = picks.filter((pick) => pick.role === role).length;
    if (count <= room[role]) continue;
    const zone = role === 'J' ? side.attackBuffs : role === 'Q' ? side.defenseBuffs : side.guard;
    const limit = role === 'K' ? config.exodiaGuard : config.buffLimit;
    fail(config.openingOnePerKind !== true && room[role] < limit - zone.length ? 'INITIATIVE_LIMIT' : 'BUFF_LIMIT', `cabem ${room[role]} ${role} nesta rodada`);
  }
  return picks;
}

/**
 * O Equipar vazio sai sozinho (servidor e treino): sem numéricas por montar e, no começo com as regras 19, com a mão vazia. Com especiais
 * na mão, quem escolhe se equipa é o jogador; a regra olha só a contagem da mão (pública), para não revelar ao outro quais cartas são.
 */
export function equipIsAutomatic(config: Pick<RulesConfig, 'openingSpecials'>, round: number, player: { pending: readonly unknown[]; hand: readonly unknown[] }): boolean {
  return equipIsAutomaticByCount(config, round, player.pending.length, player.hand.length);
}

/** O mesmo, pelas contagens públicas (`pendingCount`, `handCount`): é o que a mesa sabe do Equipar do oponente. */
export function equipIsAutomaticByCount(config: Pick<RulesConfig, 'openingSpecials'>, round: number, pendingCount: number, handCount: number): boolean {
  return pendingCount === 0 && !(openingSpecialsOn(config, round) && handCount > 0);
}
