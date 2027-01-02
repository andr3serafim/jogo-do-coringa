import { buffsAreClosed } from '../buff-block.ts';
import { guardLimit, openingSpecialsOn } from '../opening.ts';
import { initiativeBlocks } from '../config.ts';
import { isFrozen, isSilenced, requireVoice } from '../effects.ts';
import { fail } from '../errors.ts';
import { endTurn, openReaction } from '../flow.ts';
import { assertDistinct, getPlayer, opponentOf, removeById, takeFromHand, toGraveyard } from '../state.ts';
import { reevaluateQuads, rowCards } from '../quads.ts';
import { heal, healFromDefense } from '../combat.ts';
import { stealAmount, stealOutcome } from '../preview.ts';
import type { GameEvent, GameState, NumCard, Phase, PlayerId, PlayerState, ReflectState, RowName, SpecialCard } from '../types.ts';

export function requireMain(s: GameState, playerId: PlayerId): PlayerState {
  const phase = s.phase;
  if (phase.kind !== 'ATTACK_MAIN') fail('WRONG_PHASE', 'não é a fase principal de um turno de ataque');
  if (phase.player !== playerId) fail('NOT_YOUR_TURN', 'não é o seu turno');
  return getPlayer(s, playerId);
}

export function playJ(s: GameState, p: PlayerState, cardId: string, ev: GameEvent[]): void {
  if (buffsAreClosed(s.config, p, 'J')) fail('BUFF_LIMIT', 'limite de J atingido');
  const card = takeFromHand(p, cardId, ['J', 'WILD']);
  // A carta vem antes do limite: no clique duplo, o erro é o da carta que já saiu da mão (o estado é clonado; a recusa não o muda).
  if (initiativeBlocks(s, p.id, 'J')) fail('INITIATIVE_LIMIT', 'com a iniciativa, só 1 J por turno nos Bônus');
  s.turnBuffs.J = true;
  equipBuff(s, p, card, 'J', ev);
}

export function playQ(s: GameState, p: PlayerState, cardId: string, ev: GameEvent[]): void {
  if (buffsAreClosed(s.config, p, 'Q')) fail('BUFF_LIMIT', 'limite de Q atingido');
  const card = takeFromHand(p, cardId, ['Q', 'WILD']);
  if (initiativeBlocks(s, p.id, 'Q')) fail('INITIATIVE_LIMIT', 'com a iniciativa, só 1 Q por turno nos Bônus');
  s.turnBuffs.Q = true;
  equipBuff(s, p, card, 'Q', ev);
}

export function equipBuff(s: GameState, p: PlayerState, card: SpecialCard, role: 'J' | 'Q', ev: GameEvent[]): void {
  const zone = role === 'J' ? p.attackBuffs : p.defenseBuffs;
  // A última trava: quem chama já confere; os Bônus nunca passam de `buffLimit` (o autor, 2026-12-21).
  if (buffsAreClosed(s.config, p, role)) fail('BUFF_LIMIT', `os Bônus cabem ${s.config.buffLimit} ${role}`);
  // Regras 27: com os Bônus cheios, a carta entra no lugar da última e o Absoluto da zona volta: o Ataque arma, e o escudo liga logo abaixo.
  const replaced = zone.length >= s.config.buffLimit ? zone.pop() : undefined;
  if (replaced) toGraveyard(s, [replaced]);
  zone.push(card);
  if (role === 'J') delete p.absoluteSpent;
  ev.push({ type: 'BuffPlayed', player: p.id, card, as: role, ...(replaced ? { replaced } : {}) });
  // Nas duas primeiras rodadas (regras 19), a quarta Q não liga o escudo: ele liga no começo da 3ª (`flow.ts`).
  if (role === 'Q' && !openingSpecialsOn(s.config, s.round)) startShieldIfFull(s, p, ev);
}

/** Todo quarto Q que entra nos Bônus de Defesa liga o escudo da Defesa Absoluta (11.1): pelo `playQ` e pelo Roubo S+. */
export function startShieldIfFull(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  if (p.defenseBuffs.length < s.config.buffLimit || p.absoluteDefense) return;
  // Em silêncio, o escudo espera: liga quando o Silêncio acabar (`endSilence`).
  if (p.effects && isSilenced(p)) {
    p.effects.shieldOwed = true;
    return;
  }
  p.absoluteDefense = true;
  ev.push({ type: 'AbsoluteDefenseStarted', player: p.id });
}

/**
 * Roubo S+ (spec 2026-12-03-roubo-s-mais-design.md), só na fase principal: os 2 Ases da mão (o Selvagem como A) levam o J dos Bônus de
 * Ataque do oponente para o fim dos seus Bônus de Ataque, ou a Q dos Bônus de Defesa dele para o fim dos seus. Os Ases vão ao cemitério.
 * Não passa pelo limite da iniciativa (`turnBuffs` não muda), não abre janela de reação e não mexe na vida. A ordem das recusas: o alvo
 * (é ele que dá o papel), a sua zona cheia, o escudo dele e os Ases; o clique duplo recusa pelo alvo, que já saiu.
 */
export function superSteal(s: GameState, p: PlayerState, aceIds: [string, string], targetId: string, ev: GameEvent[]): void {
  if (s.config.superSteal !== true) fail('INVALID_ACTION', 'o Roubo S+ não existe nesta versão das regras');
  requireVoice(p);
  const victim = opponentOf(s, p.id);
  const role: 'J' | 'Q' | null = victim.attackBuffs.some((c) => c.id === targetId)
    ? 'J'
    : victim.defenseBuffs.some((c) => c.id === targetId)
      ? 'Q'
      : null;
  if (role === null) fail('INVALID_TARGET', 'o Roubo S+ só leva J ou Q dos Bônus do oponente');
  const zone = role === 'J' ? 'attackBuffs' : 'defenseBuffs';
  if (p[zone].length >= s.config.buffLimit) fail('BUFF_LIMIT', role === 'J' ? 'seus Bônus de ataque estão cheios' : 'seus Bônus de defesa estão cheios');
  if (victim.absoluteDefense) fail('TARGET_PROTECTED', 'o oponente está sob Defesa Absoluta');
  if (!Array.isArray(aceIds) || aceIds.length !== 2) fail('INVALID_CARD', 'o Roubo S+ usa 2 Ases');
  assertDistinct(aceIds);
  const aces: [SpecialCard, SpecialCard] = [takeFromHand(p, aceIds[0], ['A', 'WILD']), takeFromHand(p, aceIds[1], ['A', 'WILD'])];
  toGraveyard(s, aces);
  const card = removeById(victim[zone], targetId) as SpecialCard;
  settleAbsolute(s, victim);
  p[zone].push(card);
  ev.push({ type: 'BuffStolen', player: p.id, from: victim.id, card, as: role, aces });
  if (role === 'Q') startShieldIfFull(s, p, ev);
}

export function declareAttack(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  if (p.attackRow.length === 0) fail('ATTACK_ROW_EMPTY', 'sua fileira de Ataque está vazia');
  ev.push({ type: 'AttackDeclared', player: p.id });
  openReaction(s, opponentOf(s, p.id).id, 'ATTACK', ev);
}

export function endTurnAction(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  if (p.attackRow.length > 0) fail('ATTACK_ROW_NOT_EMPTY', 'com cartas no Ataque, o turno termina declarando o ataque');
  endTurnWithoutAttack(s, p, ev);
}

/**
 * O turno que acaba com o Ataque vazio (o Encerrar turno e o tempo esgotado): sem ataque, a frente da Defesa do oponente fica, e o
 * motor avisa (decisoes.md 2026-11-30 (1)). O Reflect contra Reflect não passa por aqui (2026-11-30 (2), P1).
 */
export function endTurnWithoutAttack(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  const opponent = opponentOf(s, p.id);
  const front = opponent.defenseRow[0];
  if (front) ev.push({ type: 'RowCardKept', player: opponent.id, row: 'DEF', card: front, reason: 'NO_ATTACK' });
  endTurn(s, ev, false);
}

export type TargetZone = 'attackBuffs' | 'defenseBuffs' | 'guard';

export function playK(s: GameState, p: PlayerState, cardIds: string[], ev: GameEvent[]): void {
  if (!Array.isArray(cardIds) || cardIds.length === 0) fail('INVALID_CARD', 'escolha pelo menos um K');
  // A Guarda cabe até `exodiaGuard` K (o autor, 2026-12-21: nunca 5 ou mais); o que passa fica na mão.
  if (p.guard.length + cardIds.length > guardLimit(s.config)) fail('BUFF_LIMIT', `a Guarda cabe ${s.config.exodiaGuard} K`);
  assertDistinct(cardIds);
  equipGuard(s, p, cardIds.map((id) => takeFromHand(p, id, ['K'])), ev);
}

/** `luckResume`: o K veio do Slot da Sorte, e a reação volta a essa fase. */
export function equipGuard(s: GameState, p: PlayerState, cards: SpecialCard[], ev: GameEvent[], luckResume?: Phase): void {
  // A última trava: quem chama já confere; a Guarda nunca passa do limite (o autor, 2026-12-21: nunca 5 K ou mais).
  if (p.guard.length + cards.length > guardLimit(s.config)) fail('BUFF_LIMIT', `a Guarda cabe ${s.config.exodiaGuard} K`);
  // O Juízo Final travado pelo Equipar do começo (regras 19) volta a valer quando a Guarda, abaixo do limite, chega a ele de novo da 3ª
  // rodada em diante; a Guarda que chega ao limite nas duas primeiras (um K do Slot ou da coleta na revelação) também fica travada.
  if (p.guard.length < s.config.exodiaGuard) delete p.exodiaLocked;
  p.guard.push(...cards);
  if (openingSpecialsOn(s.config, s.round) && p.guard.length >= s.config.exodiaGuard) p.exodiaLocked = true;
  ev.push({ type: 'GuardPlayed', player: p.id, cards });
  openReaction(s, opponentOf(s, p.id).id, 'K_PLAYED', ev, undefined, luckResume);
}

function takeTarget(owner: PlayerState, targetId: string, zones: TargetZone[]): SpecialCard {
  for (const zone of zones) {
    const found = removeById(owner[zone], targetId);
    if (found) return found;
  }
  fail('INVALID_TARGET', 'alvo inválido para esta jogada');
}

/** Armadilha (spec §1.6): destrói 1 J, Q ou K do oponente. Nunca mira cartas de Reflect. */
export function useTrap(
  s: GameState,
  p: PlayerState,
  cardId: string,
  targetId: string,
  zones: TargetZone[],
  ev: GameEvent[],
): void {
  trapWithAce(s, p, () => takeFromHand(p, cardId, ['A', 'WILD']), targetId, zones, ev);
}

export function trapWithAce(
  s: GameState,
  p: PlayerState,
  takeAce: () => SpecialCard,
  targetId: string,
  zones: TargetZone[],
  ev: GameEvent[],
): void {
  const owner = opponentOf(s, p.id);
  if (owner.absoluteDefense) fail('TARGET_PROTECTED', 'o oponente está sob Defesa Absoluta');
  const card = takeAce();
  const target = takeTarget(owner, targetId, zones);
  settleAbsolute(s, owner);
  toGraveyard(s, [card, target]);
  ev.push({ type: 'TrapUsed', player: p.id, card, ...(card.kind === 'WILD' ? { as: 'A' as const } : {}), target, targetOwner: owner.id });
}

/** Sacrifício (spec §1.6): J da mão abate J do oponente; Q abate Q. Só na fase principal. */
export function sacrifice(s: GameState, p: PlayerState, cardId: string, targetId: string, ev: GameEvent[]): void {
  sacrificeWith(s, p, (role) => takeFromHand(p, cardId, [role, 'WILD']), targetId, ev);
}

/** O Sacrifício com a carta que `takeCard` entrega: a da mão ou, nas regras 27, a que o Slot, a Compra extra ou a coleta trouxe. */
export function sacrificeWith(s: GameState, p: PlayerState, takeCard: (role: 'J' | 'Q') => SpecialCard, targetId: string, ev: GameEvent[]): void {
  const owner = opponentOf(s, p.id);
  if (owner.absoluteDefense) fail('TARGET_PROTECTED', 'o oponente está sob Defesa Absoluta');
  const role = owner.attackBuffs.some((c) => c.id === targetId) ? 'J' : owner.defenseBuffs.some((c) => c.id === targetId) ? 'Q' : null;
  if (role === null) fail('INVALID_TARGET', 'o Sacrifício só abate J ou Q do oponente');
  const card = takeCard(role);
  const target = removeById(role === 'J' ? owner.attackBuffs : owner.defenseBuffs, targetId) as SpecialCard;
  settleAbsolute(s, owner);
  toGraveyard(s, [card, target]);
  ev.push({ type: 'Sacrificed', player: p.id, card, ...(card.kind === 'WILD' ? { as: role } : {}), target, targetOwner: owner.id });
}

/** Com menos J que o limite, o Roubo de vida acaba (regras 27): o próximo 4º J arma o Ataque Absoluto de novo. */
function settleAbsolute(s: GameState, p: PlayerState): void {
  if (p.attackBuffs.length < s.config.buffLimit) delete p.absoluteSpent;
}

export function takeReflectCards(p: PlayerState, kId: string, jId: string, qId: string): ReflectState {
  assertDistinct([kId, jId, qId]);
  return {
    k: takeFromHand(p, kId, ['K']),
    j: takeFromHand(p, jId, ['J', 'WILD']),
    q: takeFromHand(p, qId, ['Q', 'WILD']),
  };
}

/**
 * Devastação (F3 do sub-projeto 5): K + A + J da mão esvazia a Fileira de Ataque do oponente, K + A + Q a de Defesa. Abre a janela
 * dele, onde só o Reflect responde. Não vale contra Defesa Absoluta nem contra fileira vazia (confirmado pelo autor, 2026-11-15).
 */
export function devastate(s: GameState, p: PlayerState, kId: string, aId: string, xId: string, row: RowName, ev: GameEvent[]): void {
  if (row !== 'ATK' && row !== 'DEF') fail('INVALID_TARGET', 'fileira inválida');
  requireVoice(p);
  const owner = opponentOf(s, p.id);
  if (owner.absoluteDefense) fail('TARGET_PROTECTED', 'o oponente está sob Defesa Absoluta');
  if (rowCards(owner, row).length === 0) fail('INVALID_TARGET', 'a fileira do oponente está vazia');
  if (isFrozen(owner, row)) fail('ROW_FROZEN', 'a fileira do oponente está congelada');
  assertDistinct([kId, aId, xId]);
  const k = takeFromHand(p, kId, ['K']);
  const a = takeFromHand(p, aId, ['A', 'WILD']);
  const x = takeFromHand(p, xId, row === 'ATK' ? ['J', 'WILD'] : ['Q', 'WILD']);
  ev.push({ type: 'DevastationCast', player: p.id, target: owner.id, row, k, a, x });
  openReaction(s, owner.id, 'DEVASTATION', ev, { player: p.id, row, k, a, x });
}

/** A fileira inteira vai ao cemitério; os buffs ficam e a quadra se desfaz. As cartas destruídas pela Devastação não curam. */
export function devastateRow(s: GameState, victim: PlayerState, row: RowName, reflected: boolean, ev: GameEvent[]): void {
  const cards = rowCards(victim, row).splice(0);
  toGraveyard(s, cards);
  ev.push({ type: 'RowDevastated', player: victim.id, row, cards, reflected });
  reevaluateQuads(s, victim, ev);
}

/**
 * O dano do roubo: o `value` (`stealAmount`). Com `stealBuffed`, o K não anula nem quebra (decisoes.md 2026-11-16 (1) e (3)); sem a
 * chave (replays de antes), um K na Guarda da vítima anula e fica. O dano nunca mata (a vida fica em no mínimo 1) e não entra em
 * `damageThisRound`, porque não conta para a iniciativa. Por isso não usa o `loseHp` do combate.
 */
function stealDamage(s: GameState, thief: PlayerState, victim: PlayerState, value: number, ev: GameEvent[]): void {
  const { damage, blocked } = stealOutcome(value, victim, thief, s.config);
  victim.hp -= damage;
  ev.push({ type: 'StealDamage', player: thief.id, victim: victim.id, value, damage, blocked });
}

/**
 * Roubo (E3 do sub-projeto 5), só na fase principal: o Ás (ou o Selvagem como A) leva uma numérica de qualquer fileira do oponente
 * para o fim da fileira que o ladrão escolher; com ela cheia, a última dela vai ao cemitério. Sem naipe (autor, 2026-10-31). O valor
 * é o da carta com o buff da fileira de onde ela sai, contado antes de ela sair (`stealAmount`, decisoes.md 2026-11-16 (1) e (3)): o
 * oponente o perde e o ladrão cura o mesmo valor, cheio, mesmo quando o "não mata" corta o dano (confirmado pelo autor, 2026-11-15).
 * A Defesa Absoluta do oponente bloqueia o roubo inteiro. Não abre janela de reação (confirmado pelo autor, 2026-11-15).
 */
export function steal(s: GameState, p: PlayerState, cardId: string, targetId: string, row: RowName, ev: GameEvent[]): void {
  stealWithAce(s, p, () => takeFromHand(p, cardId, ['A', 'WILD']), targetId, row, ev);
}

export function stealWithAce(
  s: GameState, p: PlayerState, takeAce: () => SpecialCard, targetId: string, row: RowName, ev: GameEvent[],
): void {
  if (row !== 'ATK' && row !== 'DEF') fail('INVALID_TARGET', 'fileira inválida');
  const victim = opponentOf(s, p.id);
  if (victim.absoluteDefense) fail('TARGET_PROTECTED', 'o oponente está sob Defesa Absoluta');
  const fromRow: RowName | null = victim.attackRow.some((c) => c.id === targetId)
    ? 'ATK'
    : victim.defenseRow.some((c) => c.id === targetId)
      ? 'DEF'
      : null;
  if (fromRow === null) fail('INVALID_TARGET', 'o Roubo só leva numéricas das fileiras do oponente');
  if (isFrozen(victim, fromRow)) fail('ROW_FROZEN', 'a fileira do oponente está congelada');
  // A sua fileira congelada e cheia não solta carta: a roubada vai para a outra e, com as duas assim, para o cemitério.
  const stuck = (r: RowName): boolean => isFrozen(p, r) && rowCards(p, r).length >= s.config.rowLimit;
  const toRow = !stuck(row) ? row : row === 'ATK' ? 'DEF' : 'ATK';
  const ace = takeAce();
  const amount = stealAmount(rowCards(victim, fromRow).find((c) => c.id === targetId) as NumCard, fromRow, victim, s.config);
  const card = removeById(rowCards(victim, fromRow), targetId) as NumCard;
  toGraveyard(s, [ace]);
  ev.push({ type: 'CardStolen', player: p.id, from: victim.id, card, fromRow, toRow, ace, ...(ace.kind === 'WILD' ? { as: 'A' as const } : {}) });
  const target = rowCards(p, toRow);
  if (stuck(toRow)) {
    // Ela nunca foi da fileira: sai sem cura.
    toGraveyard(s, [card]);
    ev.push({ type: 'CardsRemovedFromRow', player: p.id, row: toRow, cards: [card] });
  } else {
    if (target.length >= s.config.rowLimit) {
      const displaced = target.splice(target.length - 1, 1);
      toGraveyard(s, displaced);
      ev.push({ type: 'CardsRemovedFromRow', player: p.id, row: toRow, cards: displaced });
      // A carta que o ladrão perde na própria Defesa cura, se ele cumprir a cura passiva.
      if (toRow === 'DEF') healFromDefense(s, p, displaced, ev);
    }
    target.push(card);
  }
  reevaluateQuads(s, victim, ev);
  reevaluateQuads(s, p, ev);
  stealDamage(s, p, victim, amount, ev);
  heal(s, p, amount, 'STEAL', card, ev);
}
