import { guardLimit } from '../opening.ts';
import { healFromDefense } from '../combat.ts';
import { requireVoice } from '../effects.ts';
import { fail } from '../errors.ts';
import { openExtraWindow } from '../extra-draw.ts';
import { startRound } from '../flow.ts';
import { activateMausoleum, canCollectSpecial, fullBuffChoices, recordNumericCollection, resurrectionAceActions } from '../mausoleum.ts';
import { graveyardIsBlocked, hasResurrectPlay, reevaluateQuads, resurrectionRows, rowCards, validResurrections } from '../quads.ts';
import { assertDistinct, getPlayer, opponentOf, removeById, takeFromHand, toGraveyard } from '../state.ts';
import type {
  Action,
  Card,
  GameEvent,
  GameState,
  NumCard,
  PlayerId,
  PlayerState,
  ResurrectionRole,
  ResurrectionRow,
  RowName,
  SpecialCard,
  SpecialResurrectionChoice,
} from '../types.ts';
import { equipBuff, equipGuard, requireMain, sacrificeWith, stealWithAce, trapWithAce } from './main.ts';

/**
 * A janela da Ressurreição (spec §1.8, ponto 16): depois da revelação do Equipar, quem formou quadra nela pode ressuscitar antes da
 * rodada seguinte. `formed` vem na ordem da iniciativa: decide primeiro quem a tem. Só abre para quem tem jogada (tudo o que decide é
 * público, e pular não revela nada); sem ninguém, a rodada segue. A Compra extra de uma trinca do Equipar vem antes (regras 24), também a da
 * trinca que uma Ressurreição desta janela formou.
 */
export function openResurrectionWindow(s: GameState, formed: PlayerId[], ev: GameEvent[]): void {
  if (openExtraWindow(s)) {
    s.pendingReveal = formed;
    return;
  }
  const [first, second] = formed;
  if (first !== undefined && hasResurrectPlay(s, getPlayer(s, first))) {
    s.phase = { kind: 'RESURRECTION', player: first, next: second ?? null };
    return;
  }
  if (second !== undefined && hasResurrectPlay(s, getPlayer(s, second))) {
    s.phase = { kind: 'RESURRECTION', player: second, next: null };
    return;
  }
  startRound(s, ev);
}

/**
 * Encerra a coleta: na fusão retoma o turno; no Equipar passa a quem ainda tem jogada ou avança a rodada. Com um Slot da Sorte na fila
 * (a coleta ou a reação ao K dela formou quina), a janela do Equipar espera aberta: o sorteio é da jogada, antes da janela seguinte e da
 * compra da próxima rodada (spec do Slot, item 7). O gancho de `applyAction` sorteia e fecha a janela sem jogada (`settleLuckSlots`).
 */
export function advanceResurrection(s: GameState, ev: GameEvent[]): void {
  const phase = s.phase;
  if (phase.kind !== 'RESURRECTION') throw new Error('advanceResurrection fora da janela da Ressurreição');
  if (phase.source === 'FUSION') {
    s.phase = { kind: 'ATTACK_MAIN', player: phase.player };
    return;
  }
  if ((s.luckQueue ?? []).length > 0) return;
  if (s.config.resurrectSameTurn === true) getPlayer(s, phase.player).resurrections = [];
  openResurrectionWindow(s, phase.next === null ? [] : [phase.next], ev);
}

function requireWindow(s: GameState, playerId: PlayerId): PlayerState {
  const phase = s.phase;
  if (phase.kind !== 'RESURRECTION') fail('WRONG_PHASE', 'não há janela da Ressurreição aberta');
  if (phase.player !== playerId) fail('NOT_YOUR_TURN', 'a janela da Ressurreição é do oponente');
  return getPlayer(s, playerId);
}

/** Passar encerra a chance atual; as configurações históricas permitem guardá-la. */
export function passResurrection(s: GameState, playerId: PlayerId, ev: GameEvent[]): void {
  requireWindow(s, playerId);
  advanceResurrection(s, ev);
}

function requireCollector(s: GameState, playerId: PlayerId): PlayerState {
  const p = s.phase.kind === 'RESURRECTION' ? requireWindow(s, playerId) : requireMain(s, playerId);
  if (inFusionWindow(s)) return p;
  if (graveyardIsBlocked(s, p)) {
    fail('NO_RESURRECTION', 'a sua coleta está bloqueada até o fim da rodada ' + p.collectionBlockedThroughRound);
  }
  if (validResurrections(s, p).length === 0) fail('NO_RESURRECTION', 'você não tem Ressurreição disponível');
  return p;
}

/** A trava é só de quem coletou: ela encerra também as outras chances de quadra dele. */
function blockCollector(s: GameState, p: PlayerState): void {
  p.collectionBlockedThroughRound = s.round + 3;
  p.resurrections = [];
}

const inFusionWindow = (s: GameState): boolean => s.phase.kind === 'RESURRECTION' && s.phase.source === 'FUSION';

function finishCollection(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  if (s.phase.kind === 'RESURRECTION' && (inFusionWindow(s) || !hasResurrectPlay(s, p))) advanceResurrection(s, ev);
}

function takeFromGraveyard(s: GameState, cardId: string): Card {
  const card = removeById(s.graveyard, cardId);
  if (!card) fail('CARD_NOT_IN_GRAVEYARD', `a carta ${cardId} não está no cemitério`);
  return card;
}

/** Onde a numérica entra na fileira `row` (`resurrectionRows`), ou a recusa. */
function requireRow(s: GameState, p: PlayerState, row: RowName): Exclude<ResurrectionRow, { kind: 'BLOCKED' }> {
  if (row !== 'ATK' && row !== 'DEF') fail('INVALID_TARGET', 'fileira inválida');
  const entry = resurrectionRows(s.config, p)[row];
  if (entry.kind === 'BLOCKED') {
    if (entry.reason === 'QUAD') fail('QUAD_PROTECTED', 'a última carta da fileira é da quadra e não sai');
    if (entry.reason === 'FROZEN') fail('ROW_FROZEN', 'a fileira congelada está cheia');
    fail('ROW_FULL', 'a fileira escolhida está cheia');
  }
  return entry;
}

/** Uma numérica entra no fim, ou substitui a última quando a regra permite (a Ressurreição e a Compra extra). */
export function enterRow(s: GameState, p: PlayerState, card: NumCard, row: RowName, ev: GameEvent[]): void {
  const entry = requireRow(s, p, row);
  const target = rowCards(p, row);
  if (entry.kind === 'REPLACE') {
    const displaced = target.splice(target.length - 1, 1);
    toGraveyard(s, displaced);
    ev.push({ type: 'CardsRemovedFromRow', player: p.id, row, cards: displaced });
    if (row === 'DEF') healFromDefense(s, p, displaced, ev);
  }
  target.push(card);
}

function collectNumeric(s: GameState, p: PlayerState, cardId: string, row: RowName, ev: GameEvent[]): void {
  requireRow(s, p, row);
  const card = takeFromGraveyard(s, cardId);
  if (card.kind !== 'NUM') fail('INVALID_CARD', 'só cartas numéricas cabem nas fileiras');
  enterRow(s, p, card, row, ev);
  const [used] = validResurrections(s, p);
  p.resurrections = p.resurrections.filter((r) => r !== used);
  ev.push({ type: 'Resurrected', player: p.id, card, row });
  recordNumericCollection(s, p, ev);
}

export function resurrect(s: GameState, playerId: PlayerId, cardId: string, row: RowName, ev: GameEvent[]): void {
  const p = requireCollector(s, playerId);
  if (inFusionWindow(s)) fail('INVALID_ACTION', 'a fusão permite recolher apenas uma especial');
  collectNumeric(s, p, cardId, row, ev);
  if (s.config.resurrectSameTurn === true) blockCollector(s, p);
  reevaluateQuads(s, p, ev);
  finishCollection(s, p, ev);
}

function collectSpecial(s: GameState, p: PlayerState, choice: SpecialResurrectionChoice, ev: GameEvent[]): void {
  if (!choice || typeof choice.cardId !== 'string') fail('INVALID_CARD', 'escolha a especial a recolher');
  const card = takeFromGraveyard(s, choice.cardId);
  if (card.kind === 'NUM') fail('INVALID_CARD', 'a coleta especial não aceita numéricas');
  applyCollectedSpecial(s, p, card, choice, ev, (role, outcome) => {
    ev.push({ type: 'SpecialResurrected', player: p.id, card, role, outcome });
  });
}

/**
 * Usa na hora uma especial que já saiu do cemitério (a coleta especial da S+ e a especial do Slot da Sorte): J e Q nos Bônus, sem
 * gastar o limite da iniciativa; K na Guarda, abrindo a reação; Ás com a Armadilha ou o Roubo; sem vaga ou sem alvo, volta ao
 * cemitério. Com os Bônus cheios, o J e a Q reativam o Absoluto ou se sacrificam (regras 27). `report` emite o evento de quem chamou, antes do
 * efeito; `drawn`, a carta do Slot ou da Compra extra, que também pode ser descartada.
 */
export function applyCollectedSpecial(
  s: GameState,
  p: PlayerState,
  card: SpecialCard,
  choice: SpecialResurrectionChoice,
  ev: GameEvent[],
  report: (role: ResurrectionRole, outcome: 'EQUIPPED' | 'USED' | 'RETURNED') => void,
  drawn = false,
): void {
  const role = card.kind === 'WILD' ? choice.wildAs : card.kind;
  if (card.kind === 'WILD' ? (role !== 'J' && role !== 'Q' && role !== 'A') : choice.wildAs !== undefined) {
    fail('INVALID_CARD', 'só o Selvagem recebe um papel escolhido entre J, Q e A');
  }
  if (role === undefined) fail('INVALID_CARD', 'falta o papel do Selvagem');
  if (role !== 'A' && choice.aceAction !== undefined) fail('INVALID_ACTION', 'só o Ás usa a jogada imediata');
  if (role === 'A' && choice.buffAction !== undefined) fail('INVALID_ACTION', 'só o J e a Q escolhem o que fazer com os Bônus cheios');
  const returned = (): void => {
    report(role, 'RETURNED');
    toGraveyard(s, [card]);
  };
  if (role === 'A') {
    const action = choice.aceAction;
    if (action === undefined) {
      if (resurrectionAceActions(opponentOf(s, p.id)).length > 0) fail('INVALID_TARGET', 'escolha a jogada imediata do Ás');
      return returned();
    }
    report(role, 'USED');
    if (action?.type === 'TRAP') return trapWithAce(s, p, () => card, action.targetId, ['attackBuffs', 'defenseBuffs', 'guard'], ev);
    if (action?.type === 'STEAL') return stealWithAce(s, p, () => card, action.targetId, action.row, ev);
    fail('INVALID_ACTION', 'a jogada imediata do Ás deve ser Armadilha ou Roubo');
  }
  if (role !== 'K') {
    const options = fullBuffChoices(s.config, p, opponentOf(s, p.id), role);
    const action = choice.buffAction;
    const listed = (action === undefined && options.includes(undefined)) || (action?.type === 'SACRIFICE' && options.some((o) => o?.type === 'SACRIFICE' && o.targetId === action.targetId));
    if (options.length === 0 ? action !== undefined : !listed && action?.type !== 'DISCARD') fail('INVALID_TARGET', 'essa jogada não vale para esta carta agora');
    if (action?.type === 'DISCARD') {
      if (!drawn) fail('INVALID_ACTION', 'só a carta sorteada ou comprada se descarta');
      return returned();
    }
    if (action?.type === 'SACRIFICE') {
      report(role, 'USED');
      return sacrificeWith(s, p, () => card, action.targetId, ev);
    }
    if (options.length > 0) {
      report(role, 'EQUIPPED');
      return equipBuff(s, p, card, role, ev);
    }
  } else if (choice.buffAction !== undefined) fail('INVALID_ACTION', 'só o J e a Q escolhem o que fazer com os Bônus cheios');
  // Sem espaço na zona, a especial volta ao cemitério: os Bônus cabem `buffLimit`, a Guarda `exodiaGuard` K (nunca 5 ou mais).
  if (role === 'K' ? p.guard.length >= guardLimit(s.config) : (role === 'J' ? p.attackBuffs : p.defenseBuffs).length >= s.config.buffLimit) {
    return returned();
  }
  report(role, 'EQUIPPED');
  if (role === 'K') equipGuard(s, p, [card], ev);
  else equipBuff(s, p, card, role, ev);
}

export function resurrectPlus(
  s: GameState,
  playerId: PlayerId,
  action: Extract<Action, { type: 'RESURRECT_PLUS' }>,
  ev: GameEvent[],
): void {
  const p = requireCollector(s, playerId);
  const { numeric, special } = action;
  const fusion = inFusionWindow(s);
  if (fusion && numeric !== undefined) fail('INVALID_ACTION', 'a fusão permite recolher apenas uma especial');
  if (!canCollectSpecial(s, p, numeric !== undefined)) fail('NO_RESURRECTION', 'você não tem coleta especial disponível');
  if (numeric !== undefined) {
    if (!numeric || typeof numeric.cardId !== 'string') fail('INVALID_CARD', 'escolha a numérica a recolher');
    collectNumeric(s, p, numeric.cardId, numeric.row, ev);
    reevaluateQuads(s, p, ev);
  }
  collectSpecial(s, p, special, ev);
  // A especial da fusão não inicia nem renova a trava e preserva os direitos de quadra.
  if (!fusion) blockCollector(s, p);
  finishCollection(s, p, ev);
}

export function fuseAces(
  s: GameState,
  p: PlayerState,
  action: Extract<Action, { type: 'FUSE_ACES' }>,
  ev: GameEvent[],
): void {
  if (s.config.resurrectSameTurn !== true) fail('INVALID_ACTION', 'a fusão não existe nesta versão das regras');
  requireVoice(p);
  const { aceIds } = action;
  if ('special' in action) fail('INVALID_ACTION', 'a especial é escolhida depois da ativação do Mausoléu');
  if (!Array.isArray(aceIds) || aceIds.length !== 3) fail('INVALID_CARD', 'a fusão usa 3 Ases');
  assertDistinct(aceIds);
  const aces = aceIds.map((id) => takeFromHand(p, id, ['A', 'WILD']));
  toGraveyard(s, aces);
  activateMausoleum(s, p, ev, aces);
  s.phase = { kind: 'RESURRECTION', player: p.id, next: null, source: 'FUSION' };
}
