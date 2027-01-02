import { HOSTILE_EFFECTS, isSilenced } from './effects.ts';
import { guardLimit } from './opening.ts';
import { buffBlock, type BuffBlock } from './buff-block.ts';
import { legalActions, sources, superStealsOn } from './legal-actions.ts';
import type { Action, PlayerView } from './types.ts';

/**
 * Por que a jogada está barrada. `WRONG_PHASE` e `NOT_YOUR_TURN` são do momento: a jogada é da sua fase principal, e agora é uma janela
 * de reação (`WRONG_PHASE`) ou o turno do oponente (`NOT_YOUR_TURN`).
 */
export type BlockReason = BuffBlock | 'TARGET_PROTECTED' | 'SILENCED' | 'WRONG_PHASE' | 'NOT_YOUR_TURN';

export interface BlockedAction {
  action: Action;
  /** O mesmo código com que o motor recusa a jogada. */
  reason: BlockReason;
}

/** As jogadas que a Defesa Absoluta barra. */
const SHIELDED: ReadonlySet<Action['type']> = new Set(['TRAP', 'SACRIFICE', 'STEAL', 'DEVASTATE', 'SUPER_STEAL']);
const isShielded = (action: Action): boolean => SHIELDED.has(action.type) || (action.type === 'CAST_EFFECT' && HOSTILE_EFFECTS.has(action.effect));

/** Os combos que o Silêncio cala: toda jogada de 2 cartas ou mais da mão, menos os K da Guarda e a Purificação. */
const COMBOS: ReadonlySet<Action['type']> = new Set(['DEVASTATE', 'SUPER_STEAL', 'FUSE_ACES', 'REFLECT', 'CANCEL_REFLECT']);
const isSilencedCombo = (action: Action): boolean => COMBOS.has(action.type) || (action.type === 'CAST_EFFECT' && action.effect !== 'PURIFY');

/**
 * As jogadas de uma carta da fase principal (as que aparecem ao tocar a carta). Os combos (Reflect, Devastação) não entram nas barradas
 * do momento.
 */
const CARD_PLAYS: ReadonlySet<Action['type']> = new Set([
  'PLAY_J',
  'PLAY_Q',
  'PLAY_K',
  'TRAP',
  'SACRIFICE',
  'STEAL',
  'SUPER_STEAL',
  'FUSE_ACES',
]);

/**
 * As jogadas que quem vê `view` teria agora se uma regra não as barrasse. Na sua fase principal: limite de Bônus, J ou Q do turno de quem
 * tem a iniciativa e Defesa Absoluta do oponente. Na rodada de Ataque fora dela (o turno do oponente e as janelas de reação), também as
 * jogadas de carta da sua fase principal, barradas pelo momento. No Equipar, na escolha da ordem e na Ressurreição, nada. Falta de alvo não
 * conta. Nenhuma delas está em `legalActions`.
 */
export function blockedActions(view: PlayerView): BlockedAction[] {
  const { phase, me } = view;
  if (phase.kind === 'ATTACK_MAIN') return phase.player === me ? ruleBlocked(view, true) : momentBlocked(view, 'NOT_YOUR_TURN');
  if (phase.kind !== 'REACTION') return [];
  const moment = momentBlocked(view, 'WRONG_PHASE');
  return phase.responder === me ? [...ruleBlocked(view, false), ...moment] : moment;
}

/** As barradas por regra de quando você pode jogar (`main`: a sua fase principal; senão, a sua janela de reação). */
function ruleBlocked(view: PlayerView, main: boolean): BlockedAction[] {
  const { opponent } = view;
  const blocked: BlockedAction[] = [];
  if (main) {
    for (const role of ['J', 'Q'] as const) {
      const reason = buffBlock(view, role);
      if (reason === null) continue;
      const type = role === 'J' ? 'PLAY_J' : 'PLAY_Q';
      for (const card of sources(view.self.hand, role)) blocked.push({ action: { type, cardId: card.id }, reason });
    }
    // A Guarda cheia (`exodiaGuard` K): o K da mão fica nela.
    const king = view.self.hand.find((c) => c.kind === 'K');
    if (king && view.self.guard.length >= guardLimit(view.config)) blocked.push({ action: { type: 'PLAY_K', cardIds: [king.id] }, reason: 'BUFF_LIMIT' });
    // Roubo S+ com a sua zona do papel cheia: BUFF_LIMIT, com ou sem o escudo dele (o motor confere a zona antes do escudo). Em silêncio, é
    // ele o motivo: o motor o confere antes de tudo.
    const full = isSilenced(view.self) ? 'SILENCED' : 'BUFF_LIMIT';
    for (const role of ['J', 'Q'] as const) {
      const mine = role === 'J' ? view.self.attackBuffs : view.self.defenseBuffs;
      if (mine.length < view.config.buffLimit) continue;
      for (const action of superStealsOn(view, role)) blocked.push({ action, reason: full });
    }
  }
  if (opponent.absoluteDefense) {
    // O que o motor listaria sem o escudo: os alvos e as combinações saem do mesmo código das jogadas legais.
    const unshielded: PlayerView = { ...view, opponent: { ...opponent, absoluteDefense: false } };
    for (const action of legalActions(unshielded)) {
      if (isShielded(action)) blocked.push({ action, reason: 'TARGET_PROTECTED' });
    }
  }
  if (isSilenced(view.self)) {
    // O mesmo, sem o Silêncio. O escudo dele não muda o motivo: o combo que os dois barram sai uma vez só, como calado.
    const voiced: PlayerView = {
      ...view,
      self: { ...view.self, effects: { ...view.self.effects, silence: 0 } },
      opponent: { ...opponent, absoluteDefense: false },
    };
    for (const action of legalActions(voiced)) if (isSilencedCombo(action)) blocked.push({ action, reason: 'SILENCED' });
  }
  return blocked;
}

/**
 * As jogadas de carta que você teria na sua fase principal (as que valeriam e as que uma regra barraria lá), barradas agora pelo momento,
 * com o código da recusa do motor: a fase é conferida antes de tudo. Na janela de reação a Armadilha fica de fora: ela tem regra própria ali.
 */
function momentBlocked(view: PlayerView, reason: 'WRONG_PHASE' | 'NOT_YOUR_TURN'): BlockedAction[] {
  const main: PlayerView = { ...view, phase: { kind: 'ATTACK_MAIN', player: view.me } };
  const candidates = [...legalActions(main), ...ruleBlocked(main, true).map((b) => b.action)];
  const now = new Set(legalActions(view).map((action) => JSON.stringify(action)));
  const seen = new Set<string>();
  const blocked: BlockedAction[] = [];
  for (const action of candidates) {
    if (!CARD_PLAYS.has(action.type)) continue;
    if (reason === 'WRONG_PHASE' && action.type === 'TRAP') continue;
    const key = JSON.stringify(action);
    if (now.has(key) || seen.has(key)) continue;
    seen.add(key);
    blocked.push({ action, reason });
  }
  return blocked;
}
