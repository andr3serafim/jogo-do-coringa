// Regras 19 (autor em 2026-12-21): nas duas rodadas de Equipar do começo, J, Q e K da mão também se equipam (J nos Bônus de Ataque, Q nos de
// Defesa, K na Guarda), em segredo, junto com as numéricas, e revelados com elas. Nenhum efeito acontece nesse momento: sem janela de reação,
// sem escudo da Defesa Absoluta (liga no começo da 3ª rodada), sem Juízo Final (travado: `exodiaLocked`) e sem cura passiva até a 3ª rodada.
// Ás e Selvagem ficam na mão. Regras 21 (autor em 2026-12-22): uma especial só por rodada, para os dois (`openingSingleSpecial`). Valem também o
// limite dos Bônus (`buffLimit`) e o da Guarda (até `exodiaGuard` K). Sem a chave nova (replays das regras 19 e 20), quantas couberem, com o
// limite da iniciativa (1 J e 1 Q por rodada para quem a tem).
import { fail } from './errors.ts';
import type { PlayerId, RulesConfig, SpecialCard } from './types.ts';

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

/** Quantas especiais da mão cada jogador equipa numa rodada de Equipar do começo: uma (regras 21); sem a chave, quantas couberem. */
export function openingLimit(config: Pick<RulesConfig, 'openingSingleSpecial'>): number {
  return config.openingSingleSpecial === true ? 1 : Infinity;
}

export type OpeningKind = 'J' | 'Q' | 'K';

/** As especiais da mão que o Equipar do começo aceita: J, Q e K (Ás e Selvagem, não). */
export function isOpeningSpecial(card: SpecialCard): card is SpecialCard & { kind: OpeningKind } {
  return card.kind === 'J' || card.kind === 'Q' || card.kind === 'K';
}

export interface OpeningSide {
  hand: readonly SpecialCard[];
  attackBuffs: readonly SpecialCard[];
  defenseBuffs: readonly SpecialCard[];
  guard: readonly SpecialCard[];
}

/**
 * Quantos J, Q e K ainda cabem: o limite dos Bônus e, para quem tem a iniciativa, 1 J e 1 Q por rodada; na Guarda, até `exodiaGuard` K (o
 * autor, 2026-12-21: o máximo são 4, e o que passa fica na mão).
 */
export function openingRoom(
  config: Pick<RulesConfig, 'buffLimit' | 'initiativeBuffCap' | 'exodiaGuard' | 'openingSpecials'>,
  side: OpeningSide,
  hasInitiative: boolean,
): { J: number; Q: number; K: number } {
  const cap = config.initiativeBuffCap === true && hasInitiative ? 1 : Infinity;
  return {
    J: Math.max(0, Math.min(cap, config.buffLimit - side.attackBuffs.length)),
    Q: Math.max(0, Math.min(cap, config.buffLimit - side.defenseBuffs.length)),
    K: Math.max(0, guardLimit(config) - side.guard.length),
  };
}

/**
 * Confere as especiais escolhidas para o Equipar do começo e as devolve como cartas da mão, na ordem dada. Recusa fora do começo, carta
 * repetida, fora da mão, Ás ou Selvagem, mais de uma por rodada (`openingLimit`), e J, Q ou K além do que cabe (`openingRoom`).
 */
export function checkOpeningSpecials(
  config: Pick<RulesConfig, 'openingSpecials' | 'openingSingleSpecial' | 'buffLimit' | 'initiativeBuffCap' | 'exodiaGuard'>,
  round: number,
  side: OpeningSide,
  player: PlayerId,
  initiative: PlayerId,
  ids: readonly string[],
): Array<SpecialCard & { kind: OpeningKind }> {
  if (!Array.isArray(ids)) fail('INVALID_CARD', 'as especiais devem vir numa lista');
  if (ids.length === 0) return [];
  if (!openingSpecialsOn(config, round)) fail('WRONG_PHASE', 'as especiais só se equipam no Equipar das duas primeiras rodadas');
  if (new Set(ids).size !== ids.length) fail('INVALID_CARD', 'a mesma especial veio mais de uma vez');
  const cards = ids.map((id) => {
    const card = side.hand.find((c) => c.id === id) ?? fail('CARD_NOT_IN_HAND', `a carta ${String(id)} não está na sua mão`);
    if (!isOpeningSpecial(card)) fail('INVALID_CARD', 'no Equipar do começo só se equipam J, Q e K');
    return card;
  });
  if (cards.length > openingLimit(config)) fail('BUFF_LIMIT', 'só cabe uma especial em cada rodada de Equipar do começo');
  const room = openingRoom(config, side, player === initiative);
  for (const role of ['J', 'Q', 'K'] as const) {
    const count = cards.filter((c) => c.kind === role).length;
    if (count <= room[role]) continue;
    const zone = role === 'J' ? side.attackBuffs : role === 'Q' ? side.defenseBuffs : side.guard;
    const limit = role === 'K' ? config.exodiaGuard : config.buffLimit;
    fail(room[role] < limit - zone.length ? 'INITIATIVE_LIMIT' : 'BUFF_LIMIT', `cabem ${room[role]} ${role} nesta rodada`);
  }
  return cards;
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
