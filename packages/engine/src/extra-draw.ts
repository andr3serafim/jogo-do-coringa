// Compra extra (regras 20, autor em 2026-12-22): a trinca numérica que quem está sem a iniciativa forma no próprio turno vale uma carta do
// monte, antes do ataque. A formada no Equipar da rodada 4 em diante também vale (regras 22), e é usada na hora: uma janela abre logo depois da
// revelação, antes da Ressurreição (regras 24, autor em 2026-12-24: "usar assim que formar, senão perde"). A numérica entra na fileira que ele
// escolher, como na Ressurreição, ou, com as duas cheias, pode ser descartada (regras 29); a especial é usada na hora, como a do Slot da Sorte.
// A trinca em si não soma nada à fileira (só a quadra soma).
import { autoDestinations } from './actions/equip.ts';
import { enterRow } from './actions/resurrection.ts';
import { requireMain } from './actions/main.ts';
import { fail } from './errors.ts';
import { resolveLuckSpecial } from './luck-slot.ts';
import { OPENING_ROUNDS } from './opening.ts';
import { reevaluateQuads, repeatedValues, resurrectionRows, rowCards } from './quads.ts';
import { draw, getPlayer, toGraveyard } from './state.ts';
import type { GameEvent, GameState, NumCard, Phase, PlayerId, PlayerState, PlayerView, Quad, RowName, RulesConfig } from './types.ts';

const trioKey = (t: Quad): string => `${t.row}:${t.value}`;

/** As trincas: 3 ou mais numéricas de mesmo valor na mesma fileira, em qualquer posição (toda quadra é também uma trinca). */
export function currentTrios(p: Pick<PlayerState, 'attackRow' | 'defenseRow'>): Quad[] {
  const of = (row: RowName, cards: readonly NumCard[]): Quad[] => repeatedValues(cards, 3).map((value) => ({ row, value }));
  return [...of('ATK', p.attackRow), ...of('DEF', p.defenseRow)];
}

/**
 * Compara as trincas de agora com as guardadas: a nova de quem está sem a iniciativa ativa uma Compra extra na hora, no próprio turno ou no Equipar
 * da rodada 4 em diante. A do Equipar é usada na janela dela (`openExtraWindow`); sem a chave da janela (regras 22 e 23), espera a fase principal
 * dele. A quarta igual não é trinca nova (a chave é a fileira e o valor), e a trinca que se desfaz leva a compra que ainda não foi usada.
 */
export function reevaluateTrios(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  const now = currentTrios(p);
  const before = new Set((p.trios ?? []).map(trioKey));
  const after = new Set(now.map(trioKey));
  const kept = (p.extraDraws ?? []).filter((t) => after.has(trioKey(t)));
  const fresh = s.initiative !== p.id && earnsNow(s, p.id) ? now.filter((t) => !before.has(trioKey(t))) : [];
  p.trios = now;
  p.extraDraws = [...kept, ...fresh];
  for (const { row, value } of fresh) {
    ev.push({ type: 'ExtraDrawEarned', player: p.id, row, value, cards: rowCards(p, row).filter((c) => c.value === value) });
  }
}

/** O momento em que uma trinca nova vale: o próprio turno, ou o Equipar depois das duas rodadas do começo (o autor, 2026-12-23: "só da rodada 4"). */
function earnsNow(s: GameState, id: PlayerId): boolean {
  if (s.roundKind === 'EQUIP') return s.config.extraDrawFromEquip === true && s.round > OPENING_ROUNDS;
  return s.roundKind === 'ATTACK' && s.turnOrder[s.turnIndex] === id;
}

/** Há Compra extra a usar: a trinca liberou e existe carta para comprar (com o monte vazio, o cemitério vira monte). */
export function canExtraDraw(view: PlayerView): boolean {
  return (view.self.extraDraws ?? []).length > 0 && view.deckCount + view.graveyard.length > 0;
}

/**
 * Abre a janela da Compra extra (regras 24) para quem formou trinca no Equipar e ainda não a usou; `false` se não há janela a abrir. Enquanto ela
 * está aberta, a revelação espera em `pendingReveal`, como num Slot que pede escolha.
 */
export function openExtraWindow(s: GameState): boolean {
  const p = s.config.extraDrawWindow === true ? s.players.find((one) => (one.extraDraws ?? []).length > 0) : undefined;
  if (!p) return false;
  if (s.deck.length + s.graveyard.length === 0) {
    p.extraDraws = [];
    return false;
  }
  s.phase = { kind: 'EXTRA_DRAW', player: p.id };
  return true;
}

/** Sai da janela: a revelação segue no gancho de `applyAction`, que abre a janela da trinca seguinte, a da Ressurreição ou a rodada. */
function leaveExtraWindow(s: GameState, playerId: PlayerId): PlayerState {
  if (s.phase.kind !== 'EXTRA_DRAW') fail('WRONG_PHASE', 'não há janela da Compra extra aberta');
  if (s.phase.player !== playerId) fail('NOT_YOUR_TURN', 'a Compra extra é do oponente');
  s.phase = { kind: 'EQUIP' };
  return getPlayer(s, playerId);
}

/** Dispensar, ou deixar o tempo acabar, perde a Compra extra. */
export function passExtra(s: GameState, playerId: PlayerId): void {
  leaveExtraWindow(s, playerId).extraDraws = [];
}

/** Usa uma Compra extra, na janela dela ou na fase principal: a carta sai do monte à vista dos dois e entra no jogo na hora. */
export function extraDraw(s: GameState, playerId: PlayerId, ev: GameEvent[]): void {
  const p = s.phase.kind === 'EXTRA_DRAW' ? leaveExtraWindow(s, playerId) : requireMain(s, playerId);
  const trio = p.extraDraws?.shift();
  if (!trio) fail('NO_EXTRA_DRAW', 'você não tem Compra extra disponível');
  if (s.deck.length + s.graveyard.length === 0) fail('NO_EXTRA_DRAW', 'não há carta para comprar');
  const card = draw(s, ev);
  ev.push({ type: 'ExtraDrawn', player: p.id, row: trio.row, value: trio.value, card });
  if (card.kind !== 'NUM') return resolveLuckSpecial(s, p, card, ev, 'EXTRA_DRAW');
  const rows = resurrectionRows(s.config, p);
  if (rows.ATK.kind === 'BLOCKED' && rows.DEF.kind === 'BLOCKED') return extraToGraveyard(s, p, card, ev);
  s.phase = { kind: 'LUCK_SLOT', player: p.id, card, resume: s.phase, source: 'EXTRA_DRAW' };
}

/** A numérica comprada pode ser descartada (regras 29): só com as duas fileiras cheias, como no Equipar. Fonte única do motor e da lista legal. */
export function canDiscardExtra(
  config: Pick<RulesConfig, 'rowLimit' | 'extraDrawDiscard'>,
  rows: { attackRow: readonly NumCard[]; defenseRow: readonly NumCard[] },
): boolean {
  return config.extraDrawDiscard === true && rows.attackRow.length >= config.rowLimit && rows.defenseRow.length >= config.rowLimit;
}

function extraToGraveyard(s: GameState, p: PlayerState, card: NumCard, ev: GameEvent[]): void {
  toGraveyard(s, [card]);
  ev.push({ type: 'ExtraPlaced', player: p.id, card });
}

/** A numérica comprada à espera do dono, e a fase que volta depois da escolha. */
function waitingExtra(s: GameState, playerId: PlayerId): { card: NumCard; resume: Phase } {
  const phase = s.phase;
  if (phase.kind !== 'LUCK_SLOT' || phase.card.kind !== 'NUM') fail('WRONG_PHASE', 'não há numérica da Compra extra a pôr');
  if (phase.player !== playerId) fail('NOT_YOUR_TURN', 'a carta comprada é do oponente');
  return { card: phase.card, resume: phase.resume };
}

/** A fileira da numérica comprada: no fim, ou no lugar da última com as duas cheias (`resurrectionRows`). */
export function placeExtra(s: GameState, playerId: PlayerId, row: RowName, ev: GameEvent[]): void {
  const { card, resume } = waitingExtra(s, playerId);
  const p = getPlayer(s, playerId);
  s.phase = resume;
  enterRow(s, p, card, row, ev);
  ev.push({ type: 'ExtraPlaced', player: p.id, card, row });
  reevaluateQuads(s, p, ev);
}

/** Com as duas fileiras cheias, o dono prefere a mesa como está (regras 29): a numérica comprada vai ao cemitério. */
export function discardExtra(s: GameState, playerId: PlayerId, ev: GameEvent[]): void {
  const { card, resume } = waitingExtra(s, playerId);
  const p = getPlayer(s, playerId);
  if (!canDiscardExtra(s.config, p)) fail('INVALID_ACTION', 'a carta da Compra extra só se descarta com as duas fileiras cheias');
  s.phase = resume;
  extraToGraveyard(s, p, card, ev);
}

/** No tempo esgotado, a numérica vai aonde o Equipar a poria (`autoDestinations`): a fileira com menos cartas ou, com as duas cheias, o cemitério. */
export function timeoutExtra(s: GameState, playerId: PlayerId, card: NumCard, ev: GameEvent[]): void {
  const p = getPlayer(s, playerId);
  const [to] = autoDestinations(s.config, { attack: p.attackRow.length, defense: p.defenseRow.length }, 1);
  if (to === 'ATK' || to === 'DEF') return placeExtra(s, playerId, to, ev);
  if (s.phase.kind === 'LUCK_SLOT') s.phase = s.phase.resume;
  extraToGraveyard(s, p, card, ev);
}
