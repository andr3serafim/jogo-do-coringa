// O balão "está pensando" no campo do oponente (pedido do autor, 2026-12-21). Puro: só lê de quem é a decisão pendente na `view`.
import type { PlayerView } from '@coringa/engine';

/** O oponente tem uma decisão pendente: o Equipar dele por montar, a vez dele, a reação dele, a ordem, a Ressurreição ou o Slot da Sorte. */
export function opponentDeciding(view: PlayerView): boolean {
  const them = view.opponent.id;
  const phase = view.phase;
  switch (phase.kind) {
    case 'EQUIP':
      return !view.opponent.equipSubmitted && view.opponent.pendingCount > 0;
    case 'ATTACK_MAIN':
    case 'ORDER_CHOICE':
    case 'RESURRECTION':
    case 'LUCK_SLOT':
      return phase.player === them;
    case 'REACTION':
      return phase.responder === them;
    case 'GAME_OVER':
      return false;
  }
}
