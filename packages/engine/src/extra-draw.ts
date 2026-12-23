// Compra extra (regras 20, autor em 2026-12-22): a trinca numérica que quem está sem a iniciativa forma no próprio turno vale uma carta do
// monte, antes do ataque. A formada no Equipar da rodada 4 em diante também vale, a partir do começo do turno de Ataque dele (regras 22, autor em 2026-12-23). A numérica entra na fileira que ele escolher, como na Ressurreição; a especial é usada na hora, como a do Slot da Sorte.
// A trinca em si não soma nada à fileira (só a quadra soma).
import { autoDestinations } from './actions/equip.ts';
import { enterRow } from './actions/resurrection.ts';
import { requireMain } from './actions/main.ts';
import { fail } from './errors.ts';
import { resolveLuckSpecial } from './luck-slot.ts';
import { OPENING_ROUNDS } from './opening.ts';
import { reevaluateQuads, repeatedValues, resurrectionRows, rowCards } from './quads.ts';
import { draw, getPlayer, toGraveyard } from './state.ts';
import type { GameEvent, GameState, NumCard, PlayerId, PlayerState, PlayerView, Quad, RowName } from './types.ts';

const trioKey = (t: Quad): string => `${t.row}:${t.value}`;

/** As trincas: 3 ou mais numéricas de mesmo valor na mesma fileira, em qualquer posição (toda quadra é também uma trinca). */
export function currentTrios(p: Pick<PlayerState, 'attackRow' | 'defenseRow'>): Quad[] {
  const of = (row: RowName, cards: readonly NumCard[]): Quad[] => repeatedValues(cards, 3).map((value) => ({ row, value }));
  return [...of('ATK', p.attackRow), ...of('DEF', p.defenseRow)];
}

/**
 * Compara as trincas de agora com as guardadas: a nova, formada no próprio turno por quem está sem a iniciativa, libera uma Compra extra; a
 * formada no Equipar espera o turno dele (`earnEquipTrios`). A quarta igual não é trinca nova (a chave é a fileira e o valor), e a trinca que se desfaz leva a compra que ainda não foi usada.
 */
export function reevaluateTrios(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  const now = currentTrios(p);
  const before = new Set((p.trios ?? []).map(trioKey));
  const after = new Set(now.map(trioKey));
  const kept = (p.extraDraws ?? []).filter((t) => after.has(trioKey(t)));
  const earns = s.initiative !== p.id && s.roundKind === 'ATTACK' && s.turnOrder[s.turnIndex] === p.id;
  const fresh = now.filter((t) => !before.has(trioKey(t)));
  p.trios = now;
  if (s.config.extraDrawFromEquip === true) {
    const waiting = (p.equipTrios ?? []).filter((t) => after.has(trioKey(t)));
    // A das duas rodadas de Equipar do começo não vale (o autor, 2026-12-23: "só da rodada 4").
    const waits = s.roundKind === 'EQUIP' && s.round > OPENING_ROUNDS && s.initiative !== p.id;
    p.equipTrios = waits ? [...waiting, ...fresh] : waiting;
  }
  p.extraDraws = kept;
  if (earns) earn(p, fresh, ev);
}

/** No começo do turno de Ataque, as trincas do Equipar que sobreviveram até ele liberam a compra (regras 22). */
export function earnEquipTrios(p: PlayerState, ev: GameEvent[]): void {
  const waiting = p.equipTrios ?? [];
  if (waiting.length === 0) return;
  p.equipTrios = [];
  earn(p, waiting, ev);
}

function earn(p: PlayerState, trios: readonly Quad[], ev: GameEvent[]): void {
  for (const { row, value } of trios) {
    ev.push({ type: 'ExtraDrawEarned', player: p.id, row, value, cards: rowCards(p, row).filter((c) => c.value === value) });
  }
  p.extraDraws = [...(p.extraDraws ?? []), ...trios];
}

/** Há Compra extra a usar: a trinca liberou e existe carta para comprar (com o monte vazio, o cemitério vira monte). */
export function canExtraDraw(view: PlayerView): boolean {
  return (view.self.extraDraws ?? []).length > 0 && view.deckCount + view.graveyard.length > 0;
}

/** Usa uma Compra extra na fase principal: a carta sai do monte à vista dos dois e entra no jogo no mesmo turno. */
export function extraDraw(s: GameState, playerId: PlayerId, ev: GameEvent[]): void {
  const p = requireMain(s, playerId);
  const trio = p.extraDraws?.shift();
  if (!trio) fail('NO_EXTRA_DRAW', 'você não tem Compra extra disponível');
  if (s.deck.length + s.graveyard.length === 0) fail('NO_EXTRA_DRAW', 'não há carta para comprar');
  const card = draw(s, ev);
  ev.push({ type: 'ExtraDrawn', player: p.id, row: trio.row, value: trio.value, card });
  if (card.kind !== 'NUM') return resolveLuckSpecial(s, p, card, ev, 'EXTRA_DRAW');
  const rows = resurrectionRows(s.config, p);
  if (rows.ATK.kind === 'BLOCKED' && rows.DEF.kind === 'BLOCKED') return discardExtra(s, p, card, ev);
  s.phase = { kind: 'LUCK_SLOT', player: p.id, card, resume: s.phase, source: 'EXTRA_DRAW' };
}

function discardExtra(s: GameState, p: PlayerState, card: NumCard, ev: GameEvent[]): void {
  toGraveyard(s, [card]);
  ev.push({ type: 'ExtraPlaced', player: p.id, card });
}

/** A fileira da numérica comprada: no fim, ou no lugar da última com as duas cheias (`resurrectionRows`). */
export function placeExtra(s: GameState, playerId: PlayerId, row: RowName, ev: GameEvent[]): void {
  const phase = s.phase;
  if (phase.kind !== 'LUCK_SLOT' || phase.card.kind !== 'NUM') fail('WRONG_PHASE', 'não há numérica da Compra extra a pôr');
  if (phase.player !== playerId) fail('NOT_YOUR_TURN', 'a carta comprada é do oponente');
  const p = getPlayer(s, playerId);
  s.phase = phase.resume;
  enterRow(s, p, phase.card, row, ev);
  ev.push({ type: 'ExtraPlaced', player: p.id, card: phase.card, row });
  reevaluateQuads(s, p, ev);
}

/** No tempo esgotado, a numérica vai aonde o Equipar a poria (`autoDestinations`): a fileira com menos cartas ou, com as duas cheias, o cemitério. */
export function timeoutExtra(s: GameState, playerId: PlayerId, card: NumCard, ev: GameEvent[]): void {
  const p = getPlayer(s, playerId);
  const [to] = autoDestinations(s.config, { attack: p.attackRow.length, defense: p.defenseRow.length }, 1);
  if (to === 'ATK' || to === 'DEF') return placeExtra(s, playerId, to, ev);
  if (s.phase.kind === 'LUCK_SLOT') s.phase = s.phase.resume;
  discardExtra(s, p, card, ev);
}
