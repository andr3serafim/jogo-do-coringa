import { finishReveal, handleDiscard, handleEquip, timeoutEquip, withQuadFormers } from './actions/equip.ts';
import {
  declareAttack,
  devastate,
  endTurnAction,
  endTurnWithoutAttack,
  playJ,
  playK,
  playQ,
  requireMain,
  sacrifice,
  steal,
  superSteal,
  useTrap,
} from './actions/main.ts';
import { chooseOrder, handleChooseOrder, handleDefend } from './actions/order.ts';
import { cancelReflect, closeReaction, pass, reactReflect, reactTrap } from './actions/reaction.ts';
import { advanceResurrection, fuseAces, passResurrection, resurrect, resurrectPlus } from './actions/resurrection.ts';
import { castEffect } from './effects.ts';
import { fail, RuleViolation } from './errors.ts';
import { discardExtra, extraDraw, passExtra, placeExtra } from './extra-draw.ts';
import { settleLuckSlots, timeoutLuckSlot, useLuckSpecial } from './luck-slot.ts';
import { finishGame, getPlayer, opponentOf } from './state.ts';
import type { Action, ActionResult, GameEvent, GameState, PlayerId } from './types.ts';

/**
 * Ponto único de entrada. Nunca muta `state`; erros de regra viram `{ ok: false }`. Os eventos saem como cópia: as cartas, o
 * Reflect e as quadras que eles citam não são os objetos do estado novo, e quem guardar um não altera o outro.
 */
export function applyAction(state: GameState, player: PlayerId | 'system', action: Action): ActionResult {
  if (typeof action !== 'object' || action === null || typeof (action as { type?: unknown }).type !== 'string') {
    return { ok: false, error: { code: 'INVALID_ACTION', message: 'ação malformada' } };
  }
  if (state.phase.kind === 'GAME_OVER') {
    return { ok: false, error: { code: 'GAME_OVER', message: 'a partida já terminou' } };
  }
  const s = structuredClone(state);
  try {
    return { ok: true, state: s, events: structuredClone(applyInPlace(s, player, action)) };
  } catch (e) {
    if (e instanceof RuleViolation) return { ok: false, error: { code: e.code, message: e.message } };
    throw e;
  }
}

/**
 * A mesma ação de `applyAction`, aplicada no próprio `s`, sem cópia: só para quem é dono do estado e o descarta depois (os rollouts do
 * Difícil, em que copiar a cada passo custava mais da metade do tempo). Uma recusa lança `RuleViolation` e deixa `s` pela metade: não o use mais.
 */
export function applyInPlace(s: GameState, player: PlayerId | 'system', action: Action): GameEvent[] {
  const ev: GameEvent[] = [];
  if (player === 'system') {
    applySystem(s, action, ev);
  } else {
    getPlayer(s, player);
    applyPlayer(s, player, action, ev);
  }
  if (s.config.luckSlot === true) settleLuckSlots(s, ev);
  // A revelação do Equipar suspensa por um Slot ou pela Compra extra termina quando a fila se esvazia e a fase volta ao Equipar. A quadra que a
  // carta deles formou nesta jogada entra na lista, mesmo que outro Slot suspenda a revelação de novo.
  if (s.pendingReveal) s.pendingReveal = withQuadFormers(s, s.pendingReveal, ev);
  const formed = s.pendingReveal;
  if (formed && (s.phase.kind === 'GAME_OVER' || (s.phase.kind === 'EQUIP' && (s.luckQueue ?? []).length === 0))) {
    delete s.pendingReveal;
    if (s.phase.kind === 'EQUIP') finishReveal(s, formed, ev);
  }
  return ev;
}

function applySystem(s: GameState, action: Action, ev: GameEvent[]): void {
  if (action.type === 'FORFEIT') {
    const loser = getPlayer(s, action.loser);
    finishGame(s, { kind: 'WIN', winner: opponentOf(s, loser.id).id, reason: 'FORFEIT' }, ev);
    return;
  }
  if (action.type !== 'TIMEOUT') fail('PLAYER_ONLY', 'o sistema só envia TIMEOUT ou FORFEIT');
  const phase = s.phase;
  switch (phase.kind) {
    case 'EQUIP':
      return timeoutEquip(s, ev);
    case 'RESURRECTION':
      return advanceResurrection(s, ev);
    case 'EXTRA_DRAW':
      return passExtra(s, phase.player);
    case 'ORDER_CHOICE':
      return chooseOrder(s, true, ev);
    case 'ATTACK_MAIN': {
      const p = getPlayer(s, phase.player);
      if (p.attackRow.length > 0) return declareAttack(s, p, ev);
      return endTurnWithoutAttack(s, p, ev);
    }
    case 'REACTION':
      return closeReaction(s, ev);
    case 'LUCK_SLOT':
      return timeoutLuckSlot(s, ev);
    case 'GAME_OVER':
      return;
  }
}

function applyPlayer(s: GameState, player: PlayerId, action: Action, ev: GameEvent[]): void {
  switch (action.type) {
    case 'EQUIP':
      return handleEquip(s, player, action.destinations, action.order, ev, action.specials);
    case 'DISCARD':
      return handleDiscard(s, player, action.cardIds, ev);
    case 'CHOOSE_ORDER':
      return handleChooseOrder(s, player, action.first, ev);
    case 'DEFEND':
      return handleDefend(s, player, ev);
    case 'PLAY_J':
      return playJ(s, requireMain(s, player), action.cardId, ev);
    case 'PLAY_Q':
      return playQ(s, requireMain(s, player), action.cardId, ev);
    case 'DECLARE_ATTACK':
      return declareAttack(s, requireMain(s, player), ev);
    case 'END_TURN':
      return endTurnAction(s, requireMain(s, player), ev);
    case 'PLAY_K':
      return playK(s, requireMain(s, player), action.cardIds, ev);
    case 'SACRIFICE':
      return sacrifice(s, requireMain(s, player), action.cardId, action.targetId, ev);
    case 'TRAP':
      if (s.phase.kind === 'REACTION') return reactTrap(s, player, action.cardId, action.targetId, ev);
      return useTrap(s, requireMain(s, player), action.cardId, action.targetId, ['attackBuffs', 'defenseBuffs', 'guard'], ev);
    case 'REFLECT':
      if (s.phase.kind !== 'REACTION') fail('WRONG_PHASE', 'o Reflect só se joga em resposta a um golpe');
      return reactReflect(s, player, action.kId, action.jId, action.qId, ev);
    case 'CANCEL_REFLECT':
      return cancelReflect(s, player, action.kId, action.jId, action.qId, ev);
    case 'RESURRECT':
      return resurrect(s, player, action.cardId, action.row, ev);
    case 'RESURRECT_PLUS':
      return resurrectPlus(s, player, action, ev);
    case 'FUSE_ACES':
      return fuseAces(s, requireMain(s, player), action, ev);
    case 'DEVASTATE':
      return devastate(s, requireMain(s, player), action.kId, action.aId, action.xId, action.row, ev);
    case 'CAST_EFFECT':
      return castEffect(s, requireMain(s, player), action, ev);
    case 'STEAL':
      return steal(s, requireMain(s, player), action.cardId, action.targetId, action.row, ev);
    case 'SUPER_STEAL':
      return superSteal(s, requireMain(s, player), action.aceIds, action.targetId, ev);
    case 'USE_LUCK_SPECIAL':
      return useLuckSpecial(s, player, action.special, ev);
    case 'EXTRA_DRAW':
      return extraDraw(s, player, ev);
    case 'PLACE_EXTRA':
      return placeExtra(s, player, action.row, ev);
    case 'DISCARD_EXTRA':
      return discardExtra(s, player, ev);
    case 'PASS':
      if (s.phase.kind === 'RESURRECTION') return passResurrection(s, player, ev);
      if (s.phase.kind === 'EXTRA_DRAW') return passExtra(s, player);
      return pass(s, player, ev);
    case 'TIMEOUT':
    case 'FORFEIT':
      return fail('SYSTEM_ONLY', 'apenas o sistema envia esta ação');
    default:
      return fail('INVALID_ACTION', `ação desconhecida: ${String((action as { type?: unknown }).type)}`);
  }
}
