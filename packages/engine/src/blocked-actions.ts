import { buffBlock, type BuffBlock } from './buff-block.ts';
import { legalActions, sources } from './legal-actions.ts';
import type { Action, PlayerView } from './types.ts';

export type BlockReason = BuffBlock | 'TARGET_PROTECTED';

export interface BlockedAction {
  action: Action;
  /** O mesmo código com que o motor recusa a jogada. */
  reason: BlockReason;
}

/** As jogadas que a Defesa Absoluta barra. */
const SHIELDED: ReadonlySet<Action['type']> = new Set(['TRAP', 'SACRIFICE', 'STEAL', 'DEVASTATE']);

/**
 * As jogadas que quem vê `view` teria agora se uma regra não as barrasse: limite de Bônus, J ou Q do turno de quem tem a
 * iniciativa e Defesa Absoluta do oponente. Falta de alvo não conta. Nenhuma delas está em `legalActions`.
 */
export function blockedActions(view: PlayerView): BlockedAction[] {
  const { phase, me, opponent } = view;
  const main = phase.kind === 'ATTACK_MAIN' && phase.player === me;
  if (!main && !(phase.kind === 'REACTION' && phase.responder === me)) return [];

  const blocked: BlockedAction[] = [];
  if (main) {
    for (const role of ['J', 'Q'] as const) {
      const reason = buffBlock(view, role);
      if (reason === null) continue;
      const type = role === 'J' ? 'PLAY_J' : 'PLAY_Q';
      for (const card of sources(view.self.hand, role)) blocked.push({ action: { type, cardId: card.id }, reason });
    }
  }
  if (opponent.absoluteDefense) {
    // O que o motor listaria sem o escudo: os alvos e as combinações saem do mesmo código das jogadas legais.
    const unshielded: PlayerView = { ...view, opponent: { ...opponent, absoluteDefense: false } };
    for (const action of legalActions(unshielded)) {
      if (SHIELDED.has(action.type)) blocked.push({ action, reason: 'TARGET_PROTECTED' });
    }
  }
  return blocked;
}
