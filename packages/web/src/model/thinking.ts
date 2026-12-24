// Quando a nuvem de pensamento aparece no retrato do oponente (pedido do autor, 2026-12-21 e 2026-12-22). Puro: só lê de quem é a decisão pendente na `view`.
import { equipIsAutomaticByCount, type PlayerView } from '@coringa/engine';

/** O oponente tem uma decisão pendente: o Equipar dele por montar, a vez dele, a reação dele, a ordem, a Ressurreição, a Compra extra ou o Slot da Sorte. */
export function opponentDeciding(view: PlayerView): boolean {
  const them = view.opponent.id;
  const phase = view.phase;
  switch (phase.kind) {
    case 'EQUIP':
      // No começo (regras 19), quem tem especiais na mão escolhe mesmo sem numéricas: o servidor espera.
      return !view.opponent.equipSubmitted && !equipIsAutomaticByCount(view.config, view.round, view.opponent.pendingCount, view.opponent.handCount);
    case 'ATTACK_MAIN':
    case 'ORDER_CHOICE':
    case 'RESURRECTION':
    case 'EXTRA_DRAW':
    case 'LUCK_SLOT':
      return phase.player === them;
    case 'REACTION':
      return phase.responder === them;
    case 'GAME_OVER':
      return false;
  }
}
