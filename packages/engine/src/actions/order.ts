import { isSilenced } from '../effects.ts';
import { fail } from '../errors.ts';
import { setTurnOrder, startTurn } from '../flow.ts';
import { getPlayer } from '../state.ts';
import type { GameEvent, GameState, PlayerId } from '../types.ts';

export function chooseOrder(s: GameState, first: boolean, ev: GameEvent[]): void {
  setTurnOrder(s, first);
  ev.push({ type: 'OrderChosen', player: s.initiative, first, turnOrder: [...s.turnOrder] });
  startTurn(s, 0, ev);
}

function requireOrderChoice(s: GameState, playerId: PlayerId): void {
  const phase = s.phase;
  if (phase.kind !== 'ORDER_CHOICE') fail('WRONG_PHASE', 'não há escolha de ordem pendente');
  if (phase.player !== playerId) fail('NOT_YOUR_TURN', 'só quem tem a iniciativa escolhe a ordem');
}

export function handleChooseOrder(s: GameState, playerId: PlayerId, first: boolean, ev: GameEvent[]): void {
  requireOrderChoice(s, playerId);
  if (typeof first !== 'boolean') fail('INVALID_ACTION', 'first deve ser verdadeiro ou falso');
  // Com Defender (regras 16), atacar em segundo deixa de existir.
  if (!first && s.config.defendChoice === true) fail('INVALID_ACTION', 'nesta versão das regras, a escolha é atacar primeiro ou defender');
  chooseOrder(s, first, ev);
}

/**
 * Defender (regras 16, spec 2026-12-08-reflect-quebra-q-e-defender-design.md): quem tem a iniciativa abre mão do turno e das reações da
 * rodada; o oponente joga o único turno, contra a DEF base dobrada (`defensePower`). A marca sai no fim da rodada (`endAttackRound`).
 */
export function handleDefend(s: GameState, playerId: PlayerId, ev: GameEvent[]): void {
  if (s.config.defendChoice !== true) fail('INVALID_ACTION', 'Defender não existe nesta versão das regras');
  requireOrderChoice(s, playerId);
  const p = getPlayer(s, playerId);
  p.defending = true;
  // Defender conta como um turno do Silêncio que já valia na escolha.
  if (isSilenced(p)) p.defendedSilenced = true;
  setTurnOrder(s, false);
  ev.push({ type: 'OrderChosen', player: playerId, first: false, defend: true, turnOrder: [...s.turnOrder] });
  startTurn(s, 0, ev);
}
