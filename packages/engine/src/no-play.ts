import { buffBlock } from './buff-block.ts';
import { legalActions } from './legal-actions.ts';
import { guardLimit, isOpeningSpecial, openingIsLimited, openingSpecialsOn } from './opening.ts';
import type { Action, PlayerView, SpecialCard, SpecialKind } from './types.ts';

/**
 * Por que uma carta da mão não tem jogada agora (B2 do sub-projeto 5): a interface só traduz o código.
 * - `GAME_OVER`: a partida acabou.
 * - `EQUIP_ROUND`: rodada de Equipar (também a janela da quadra formada nela); as especiais da mão aguardam o Ataque.
 * - `OPENING_LIMIT`: no Equipar do começo (regras 25), só uma de cada tipo (J, Q e K; o Selvagem conta pelo papel) entra em cada rodada; as
 *   repetidas esperam na mão.
 * - `OPENING_DONE`: no Equipar do começo (regras 21 e 25), o jogador já confirmou, ou a janela da quadra já abriu: as especiais esperam na mão.
 * - `OPENING_KIND`: no Equipar do começo, o Ás não se equipa (antes das regras 26, nem o Selvagem).
 * - `FUSION_COLLECTION`: a fusão abriu a escolha de uma especial do cemitério; a mão aguarda essa coleta ou a dispensa.
 * - `LUCK_SLOT_CHOICE`: o Slot da Sorte sorteou uma especial que pede escolha; a mão aguarda essa escolha.
 * - `ORDER_CHOICE`: a ordem dos turnos ainda está sendo escolhida.
 * - `OPPONENT_TURN`: é a vez do oponente (o turno dele ou a janela de reação dele).
 * - `REACTION_TRAP_ONLY`: na sua janela de reação só o A (ou o Selvagem como A) responde (spec §1.7).
 * - `REACTION_REFLECT`: na resposta a um Reflect, só outro Reflect (K + J + Q da mão).
 * - `REACTION_DEVASTATION`: contra uma Devastação, só o Reflect (K + J + Q da mão).
 * - `BUFF_LIMIT`: os buffs daquele papel já estão no limite, e o Sacrifício não tem alvo; no K, a Guarda já tem `exodiaGuard` K.
 * - `INITIATIVE_LIMIT`: com a iniciativa, o J (ou a Q) deste turno já foi posto nos Bônus (regra 10), e o Sacrifício não tem alvo.
 * - `NO_TARGET`: o A não tem J, Q ou K do oponente para mirar (as cartas de um Reflect não contam) nem numérica para roubar.
 * - `NO_GUARD_TARGET`: contra K jogado, sem `kingReactionAnyTarget` (replays de antes das regras 17), o A só mira a Guarda, e ela está vazia.
 * - `TARGET_PROTECTED`: o oponente está sob Defesa Absoluta (imune a Armadilha e a Sacrifício).
 * - `NO_ROLE`: o Selvagem não serve agora como J, Q nem A.
 */
export type NoPlayReason =
  | 'GAME_OVER'
  | 'EQUIP_ROUND'
  | 'OPENING_LIMIT'
  | 'OPENING_DONE'
  | 'OPENING_KIND'
  | 'FUSION_COLLECTION'
  | 'LUCK_SLOT_CHOICE'
  | 'ORDER_CHOICE'
  | 'OPPONENT_TURN'
  | 'REACTION_TRAP_ONLY'
  | 'REACTION_REFLECT'
  | 'REACTION_DEVASTATION'
  | 'BUFF_LIMIT'
  | 'INITIATIVE_LIMIT'
  | 'NO_TARGET'
  | 'NO_GUARD_TARGET'
  | 'TARGET_PROTECTED'
  | 'NO_ROLE';

/** As cartas da mão que abrem a jogada no seletor da carta, incluindo o Roubo S+ e a fusão. O Reflect tem botão próprio. */
function singleCardIds(action: Action): string[] {
  switch (action.type) {
    case 'PLAY_J':
    case 'PLAY_Q':
    case 'TRAP':
    case 'SACRIFICE':
    case 'STEAL':
      return [action.cardId];
    case 'PLAY_K':
    case 'CAST_EFFECT':
      return action.cardIds;
    case 'SUPER_STEAL':
    case 'FUSE_ACES':
      return action.aceIds;
    default:
      return [];
  }
}

/** Na rodada de Equipar a mão espera: no começo, com o limite por rodada (regras 21 e 25), o motivo diz esse limite ou que o Equipar já fechou. */
function equipReason(view: PlayerView, card: SpecialCard): NoPlayReason {
  if (!openingIsLimited(view.config) || !openingSpecialsOn(view.config, view.round)) return 'EQUIP_ROUND';
  if (!isOpeningSpecial(view.config, card)) return 'OPENING_KIND';
  return view.phase.kind === 'EQUIP' && !view.self.equipSubmitted ? 'OPENING_LIMIT' : 'OPENING_DONE';
}

/**
 * A carta tem jogada se o seletor de uma carta do mesmo tipo abre uma das ações listadas por `legalActions`.
 * A lista usa representantes canônicos e o motor aceita as cartas equivalentes da mão. `null` indica que há jogada.
 */
export function noPlayReason(view: PlayerView, card: SpecialCard): NoPlayReason | null {
  const kindOf = new Map<string, SpecialKind>(view.self.hand.map((c) => [c.id, c.kind]));
  const playable = legalActions(view).some((action) => singleCardIds(action).some((id) => kindOf.get(id) === card.kind));
  if (playable) return null;

  const { phase, opponent } = view;
  switch (phase.kind) {
    case 'GAME_OVER':
      return 'GAME_OVER';
    case 'EQUIP':
      return equipReason(view, card);
    case 'RESURRECTION':
      return phase.source === 'FUSION' ? 'FUSION_COLLECTION' : equipReason(view, card);
    case 'EXTRA_DRAW':
      return equipReason(view, card);
    case 'ORDER_CHOICE':
      return 'ORDER_CHOICE';
    case 'LUCK_SLOT':
      return phase.player === view.me ? 'LUCK_SLOT_CHOICE' : 'OPPONENT_TURN';
    case 'ATTACK_MAIN':
      if (phase.player !== view.me) return 'OPPONENT_TURN';
      if (card.kind === 'J' || card.kind === 'Q') return buffBlock(view, card.kind) ?? 'BUFF_LIMIT';
      // O K sem jogada: a Guarda já tem os `exodiaGuard` K.
      if (card.kind === 'K' && view.self.guard.length >= guardLimit(view.config)) return 'BUFF_LIMIT';
      if (card.kind === 'WILD') return 'NO_ROLE';
      return opponent.absoluteDefense ? 'TARGET_PROTECTED' : 'NO_TARGET';
    case 'REACTION':
      if (phase.responder !== view.me) return 'OPPONENT_TURN';
      if (phase.trigger === 'REFLECT_PLAYED') return 'REACTION_REFLECT';
      if (phase.trigger === 'DEVASTATION') return 'REACTION_DEVASTATION';
      if (card.kind !== 'A' && card.kind !== 'WILD') return 'REACTION_TRAP_ONLY';
      if (opponent.absoluteDefense) return 'TARGET_PROTECTED';
      return phase.trigger === 'K_PLAYED' && view.config.kingReactionAnyTarget !== true ? 'NO_GUARD_TARGET' : 'NO_TARGET';
  }
}
