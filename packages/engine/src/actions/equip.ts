import { healFromDefense } from '../combat.ts';
import { isFrozen } from '../effects.ts';
import { fail } from '../errors.ts';
import { openResurrectionWindow } from './resurrection.ts';
import { orderLuckQueue, settleLuckSlots } from '../luck-slot.ts';
import { reevaluateQuads } from '../quads.ts';
import { discardsOwed } from '../config.ts';
import { checkOpeningSpecials, equipSpecialId } from '../opening.ts';
import { assertDistinct, getPlayer, removeById, toGraveyard } from '../state.ts';
import type { Destination, EquipSpecial, GameEvent, GameState, NumCard, Placement, PlayerId, PlayerState, RulesConfig, SpecialCard } from '../types.ts';

const DESTINATIONS: readonly Destination[] = ['ATK', 'DEF', 'REPLACE_LAST_ATK', 'REPLACE_LAST_DEF', 'DISCARD'];

/** Spec §1.4: só fileira não cheia; substituir/descartar só com as duas cheias. */
export function validateDestinations(config: RulesConfig, p: PlayerState, destinations: Destination[]): void {
  if (!Array.isArray(destinations) || destinations.length !== p.pending.length) {
    fail('INVALID_DESTINATIONS', `esperava ${p.pending.length} destino(s)`);
  }
  let atk = p.attackRow.length;
  let def = p.defenseRow.length;
  const limit = config.rowLimit;
  for (const d of destinations) {
    if (!DESTINATIONS.includes(d)) fail('INVALID_DESTINATIONS', `destino desconhecido: ${String(d)}`);
    const bothFull = atk >= limit && def >= limit;
    if (d === 'ATK') {
      if (atk >= limit) fail('INVALID_DESTINATIONS', 'a fileira de Ataque está cheia');
      atk += 1;
    } else if (d === 'DEF') {
      if (def >= limit) fail('INVALID_DESTINATIONS', 'a fileira de Defesa está cheia');
      def += 1;
    } else if (!bothFull) {
      fail('INVALID_DESTINATIONS', 'só dá para substituir ou descartar com as duas fileiras cheias');
    } else if ((d === 'REPLACE_LAST_ATK' && isFrozen(p, 'ATK')) || (d === 'REPLACE_LAST_DEF' && isFrozen(p, 'DEF'))) {
      fail('ROW_FROZEN', 'nenhuma carta sai da fileira congelada');
    }
  }
}

/**
 * Equipar livre (E2 do sub-projeto 5): `order` diz em que ordem as numéricas pendentes entram, e precisa trazer cada uma
 * exatamente uma vez. Devolve as pendentes nessa ordem; sem `order`, a ordem de compra.
 */
function orderedPending(p: PlayerState, order: string[] | undefined): NumCard[] {
  if (order === undefined) return p.pending;
  if (!Array.isArray(order) || order.length !== p.pending.length) {
    fail('INVALID_DESTINATIONS', `a ordem deve trazer as ${p.pending.length} numérica(s) recebidas`);
  }
  assertDistinct(order);
  return order.map((id) => p.pending.find((c) => c.id === id) ?? fail('INVALID_CARD', `a carta ${String(id)} não está entre as recebidas`));
}

/** Timeout (spec §1.12): fileira com menos cartas, empate → Defesa; as duas cheias → cemitério. */
export function autoDestinations(config: Pick<RulesConfig, 'rowLimit'>, rows: { attack: number; defense: number }, count: number): Destination[] {
  let atk = rows.attack;
  let def = rows.defense;
  const limit = config.rowLimit;
  return Array.from({ length: count }, (): Destination => {
    if (atk >= limit && def >= limit) return 'DISCARD';
    if (atk >= limit) {
      def += 1;
      return 'DEF';
    }
    if (def >= limit || atk < def) {
      atk += 1;
      return 'ATK';
    }
    def += 1;
    return 'DEF';
  });
}

function submit(p: PlayerState, destinations: Destination[], ev: GameEvent[]): void {
  p.submittedDestinations = [...destinations];
  p.equipSubmitted = true;
  ev.push({ type: 'EquipSubmitted', player: p.id });
}

export function handleEquip(
  s: GameState,
  playerId: PlayerId,
  destinations: Destination[],
  order: string[] | undefined,
  ev: GameEvent[],
  specials: EquipSpecial[] = [],
): void {
  if (s.phase.kind !== 'EQUIP') fail('WRONG_PHASE', 'não é a rodada de Equipar');
  const p = getPlayer(s, playerId);
  if (p.equipSubmitted) fail('ALREADY_SUBMITTED', 'você já confirmou o Equipar desta rodada');
  const owed = discardsOwed(s.config, p.hand.length);
  if (owed > 0) fail('HAND_LIMIT', `descarte ${owed} especial${owed === 1 ? '' : 'is'} da mão antes de confirmar`);
  validateDestinations(s.config, p, destinations);
  // As especiais do começo (regras 19) ficam na mão, em segredo, até a revelação.
  checkOpeningSpecials(s.config, s.round, p, p.id, s.initiative, specials);
  // A revelação casa `destinations[i]` com `pending[i]`: confirmar com `order` deixa as pendentes na ordem escolhida.
  p.pending = orderedPending(p, order);
  if (specials.length > 0) p.submittedSpecials = structuredClone(specials);
  else delete p.submittedSpecials;
  submit(p, destinations, ev);
  if (s.players.every((pl) => pl.equipSubmitted)) resolveEquip(s, ev);
}

/** Limite de especiais com a penalidade `CHOOSE` (E3): descarta exatamente o excesso da mão, antes de confirmar o Equipar. */
export function handleDiscard(s: GameState, playerId: PlayerId, cardIds: string[], ev: GameEvent[]): void {
  if (s.phase.kind !== 'EQUIP') fail('WRONG_PHASE', 'não é a rodada de Equipar');
  const p = getPlayer(s, playerId);
  if (p.equipSubmitted) fail('ALREADY_SUBMITTED', 'você já confirmou o Equipar desta rodada');
  const owed = discardsOwed(s.config, p.hand.length);
  if (!Array.isArray(cardIds) || owed === 0 || cardIds.length !== owed) {
    fail('HAND_LIMIT', owed === 0 ? 'a sua mão está no limite' : `descarte exatamente ${owed} especial${owed === 1 ? '' : 'is'}`);
  }
  assertDistinct(cardIds);
  const cards = cardIds.map((id) => removeById(p.hand, id) ?? fail('CARD_NOT_IN_HAND', `a carta ${String(id)} não está na sua mão`));
  toGraveyard(s, cards);
  ev.push({ type: 'HandLimitPenalty', player: p.id, penalty: 'CHOOSE', cards, fewer: 0 });
}

export function timeoutEquip(s: GameState, ev: GameEvent[]): void {
  for (const p of s.players) {
    // No tempo esgotado, saem as especiais compradas por último (E3, [I]).
    const owed = p.equipSubmitted ? 0 : discardsOwed(s.config, p.hand.length);
    if (owed > 0) {
      const cards = p.hand.splice(p.hand.length - owed, owed);
      toGraveyard(s, cards);
      ev.push({ type: 'HandLimitPenalty', player: p.id, penalty: 'CHOOSE', cards, fewer: 0 });
    }
    if (!p.equipSubmitted) submit(p, autoDestinations(s.config, { attack: p.attackRow.length, defense: p.defenseRow.length }, p.pending.length), ev);
  }
  resolveEquip(s, ev);
}

/** Revela as duas montagens ao mesmo tempo (spec §1.4 item 4). */
function resolveEquip(s: GameState, ev: GameEvent[]): void {
  for (const p of s.players) {
    const destinations = p.submittedDestinations ?? [];
    const placements: Placement[] = [];
    // As que saem da própria Defesa pela troca vão ao cemitério: curam depois de as cartas entrarem (confirmado pelo autor, 2026-11-15).
    const leftDefense: NumCard[] = [];
    p.pending.forEach((card, i) => {
      const destination = destinations[i];
      let replaced: NumCard | undefined;
      switch (destination) {
        case 'ATK':
          p.attackRow.push(card);
          break;
        case 'DEF':
          p.defenseRow.push(card);
          break;
        case 'REPLACE_LAST_ATK':
          replaced = p.attackRow.pop();
          p.attackRow.push(card);
          break;
        case 'REPLACE_LAST_DEF':
          replaced = p.defenseRow.pop();
          p.defenseRow.push(card);
          if (replaced) leftDefense.push(replaced);
          break;
        case 'DISCARD':
          toGraveyard(s, [card]);
          break;
      }
      if (replaced) toGraveyard(s, [replaced]);
      placements.push(replaced ? { card, destination, replaced } : { card, destination });
    });
    p.pending = [];
    p.submittedDestinations = null;
    ev.push({ type: 'CardsPlaced', player: p.id, placements });
    healFromDefense(s, p, leftDefense, ev);
    placeOpeningSpecials(s, p, ev);
  }
  const before = ev.length;
  for (const p of s.players) reevaluateQuads(s, p, ev);
  const formed = withQuadFormers(s, [], ev.slice(before));
  orderLuckQueue(s);
  // Os Slots resolvem na própria revelação, antes da Ressurreição e da próxima rodada (a compra pode embaralhar o cemitério). A fase
  // ainda é EQUIP. Um Slot que pede escolha ou abre a reação suspende a revelação, que termina no gancho de `applyAction`.
  if (s.config.luckSlot === true) settleLuckSlots(s, ev);
  if (s.phase.kind === 'EQUIP' && (s.luckQueue ?? []).length === 0) return finishReveal(s, formed, ev);
  s.pendingReveal = formed;
}

/**
 * Quem está em `formed` ou formou quadra em `events`, quem tem a iniciativa primeiro e sem repetir. Na revelação suspensa por um Slot, o
 * gancho de `applyAction` soma a `pendingReveal` a quadra que a especial do Slot formou (o Roubo do Ás).
 */
export function withQuadFormers(s: GameState, formed: readonly PlayerId[], events: readonly GameEvent[]): PlayerId[] {
  const quads = new Set([...formed, ...events.flatMap((e) => (e.type === 'QuadFormed' ? [e.player] : []))]);
  return [s.initiative, ...s.players.map((p) => p.id).filter((id) => id !== s.initiative)].filter((id) => quads.has(id));
}

/** O fim da revelação, depois dos Slots: a janela da Compra extra e a da Ressurreição (ponto 16) para `formed`, na ordem, ou a rodada seguinte. */
export function finishReveal(s: GameState, formed: PlayerId[], ev: GameEvent[]): void {
  openResurrectionWindow(s, s.config.resurrectOnQuad === true ? formed : [], ev);
}

/**
 * As especiais do Equipar do começo (regras 19) saem da mão para a mesa na revelação, sem nenhum efeito: o J e a Q não passam pelo escudo
 * (ele liga no começo da 3ª rodada, `flow.ts`) e o K não abre janela de reação. Com a Guarda em `exodiaGuard`, o Juízo Final fica travado.
 */
function placeOpeningSpecials(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  const specials = p.submittedSpecials ?? [];
  delete p.submittedSpecials;
  const kings: SpecialCard[] = [];
  for (const special of specials) {
    const card = removeById(p.hand, equipSpecialId(special));
    if (!card) continue;
    if (card.kind === 'K') kings.push(card);
    else {
      // O Selvagem (regras 26) entra no papel escolhido, como o que se joga no Ataque.
      const role = typeof special === 'string' ? (card.kind === 'J' ? 'J' : 'Q') : special.wildAs;
      (role === 'J' ? p.attackBuffs : p.defenseBuffs).push(card);
      ev.push({ type: 'BuffPlayed', player: p.id, card, as: role });
    }
  }
  if (kings.length === 0) return;
  p.guard.push(...kings);
  ev.push({ type: 'GuardPlayed', player: p.id, cards: kings });
  if (p.guard.length >= s.config.exodiaGuard) p.exodiaLocked = true;
}
