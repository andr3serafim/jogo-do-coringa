import { validResurrections } from './quads.ts';
import { getPlayer, opponentOf } from './state.ts';
import type { GameEvent, GameState, PlayerId, PlayerState, PlayerView, PublicPlayer } from './types.ts';

function publicPart(s: GameState, p: PlayerState): PublicPlayer {
  return {
    id: p.id,
    hp: p.hp,
    attackRow: p.attackRow,
    defenseRow: p.defenseRow,
    attackBuffs: p.attackBuffs,
    defenseBuffs: p.defenseBuffs,
    guard: p.guard,
    reflect: p.reflect,
    absoluteDefense: p.absoluteDefense,
    ...(p.absoluteSpent === true ? { absoluteSpent: true } : {}),
    ...(p.effects ? { effects: p.effects } : {}),
    ...(p.defending === true ? { defending: true } : {}),
    quads: p.quads,
    ...(s.config.luckSlot === true ? { luckPrizes: p.luckPrizes ?? [] } : {}),
    ...(s.config.extraDraw === true ? { extraDraws: p.extraDraws ?? [] } : {}),
    resurrectionCount: validResurrections(s, p).length,
    ...(s.config.resurrectSameTurn === true ? { numericResurrectionProgress: p.numericResurrectionProgress ?? 0 } : {}),
    ...(p.collectionBlockedThroughRound === undefined ? {} : { collectionBlockedThroughRound: p.collectionBlockedThroughRound }),
    ...(p.temporaryMausoleumThroughRound === undefined ? {} : { temporaryMausoleumThroughRound: p.temporaryMausoleumThroughRound }),
    handCount: p.hand.length,
    pendingCount: p.pending.length,
    equipSubmitted: p.equipSubmitted,
    ...(p.exodiaLocked === true ? { exodiaLocked: true } : {}),
    damageThisRound: p.damageThisRound,
  };
}

/** Visão de um jogador (spec §2.6): nunca inclui semente, monte, mão ou pendentes do oponente. */
export function viewFor(s: GameState, playerId: PlayerId): PlayerView {
  return structuredClone(liveView(s, playerId));
}

/** A visão sem cópia: aponta para as cartas do próprio `s` e muda com ele. Só para ler na hora e descartar (os rollouts do Difícil). */
export function liveView(s: GameState, playerId: PlayerId): PlayerView {
  const me = getPlayer(s, playerId);
  return {
    me: me.id,
    config: s.config,
    round: s.round,
    roundKind: s.roundKind,
    initiative: s.initiative,
    lastInitiative: s.lastInitiative,
    turnOrder: s.turnOrder,
    turnIndex: s.turnIndex,
    turnBuffs: { ...s.turnBuffs },
    phase: s.phase,
    deckCount: s.deck.length,
    graveyard: s.graveyard,
    ...(s.config.resurrectSameTurn === true ? { mausoleum: s.mausoleum ?? { permanentOwner: null } } : {}),
    self: { ...publicPart(s, me), hand: me.hand, pending: me.pending, resurrections: validResurrections(s, me) },
    opponent: publicPart(s, opponentOf(s, playerId)),
  };
}

/** O oponente vê "comprou N cartas", nunca quais. */
export function viewEvents(events: GameEvent[], playerId: PlayerId): GameEvent[] {
  return events.map(
    (e): GameEvent =>
      e.type === 'CardsDealt' && e.player !== playerId ? { type: 'CardsDealt', player: e.player, count: e.count } : e,
  );
}
