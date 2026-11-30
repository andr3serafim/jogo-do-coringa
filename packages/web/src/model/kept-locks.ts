// O cadeado da carta que fica (regra 8, decisoes.md 2026-11-30 (1) e (3); spec `2026-11-30-carta-fica-design.md` §3): liga no
// `RowCardKept` do motor e some quando o turno seguinte acaba. É estado da mesa que o motor não guarda, então sai dos eventos e da `view`,
// como a desolação. Puro: sem React nem DOM.
import type { GameEvent, PlayerId, PlayerView, RowName } from '@coringa/engine';

export interface KeptLock {
  cardId: string;
  /** O dono da carta e a fileira dela. */
  player: PlayerId;
  row: RowName;
  reason: Extract<GameEvent, { type: 'RowCardKept' }>['reason'];
  /** O turno seguinte já começou: o próximo fim de turno o tira. */
  started: boolean;
}

/** Os cadeados por id de carta. */
export type KeptLocks = ReadonlyMap<string, KeptLock>;

export const NO_KEPT: KeptLocks = new Map();

/**
 * Os cadeados depois de um `state`. Os eventos, em ordem: o `RowCardKept` liga (ou religa) o da carta; o `TurnStarted` começa o que ainda
 * não começou (é o turno seguinte) e tira o que já tinha começado (o turno seguinte acabou: todo turno começa com `TurnStarted`); o
 * `InitiativeDecided` tira o começado (o turno seguinte era o último da rodada); o `GameOver` tira todos. Depois, sai o cadeado cuja carta
 * não está mais na fileira dele (o Roubo, a Devastação, a frente que saiu). O `resync` zera: os `TurnStarted` perdidos não chegam, e um
 * cadeado velho diria o que já não vale. Nada mudou: devolve o mesmo mapa.
 */
export function keptLocksAfter(before: KeptLocks, message: { events: readonly GameEvent[]; view: PlayerView; resync?: boolean }): KeptLocks {
  if (message.resync === true) return NO_KEPT;
  const next = new Map(before);
  let changed = false;
  for (const event of message.events) {
    if (event.type === 'RowCardKept') {
      next.set(event.card.id, { cardId: event.card.id, player: event.player, row: event.row, reason: event.reason, started: false });
      changed = true;
    } else if (event.type === 'TurnStarted') {
      for (const [id, lock] of next) {
        if (lock.started) next.delete(id);
        else next.set(id, { ...lock, started: true });
        changed = true;
      }
    } else if (event.type === 'InitiativeDecided') {
      for (const [id, lock] of next) {
        if (!lock.started) continue;
        next.delete(id);
        changed = true;
      }
    } else if (event.type === 'GameOver' && next.size > 0) {
      next.clear();
      changed = true;
    }
  }
  const sides = [message.view.self, message.view.opponent];
  for (const [id, lock] of next) {
    const side = sides.find((candidate) => candidate.id === lock.player);
    const row = lock.row === 'ATK' ? side?.attackRow : side?.defenseRow;
    if (row?.some((card) => card.id === id)) continue;
    next.delete(id);
    changed = true;
  }
  if (!changed) return before;
  return next.size === 0 ? NO_KEPT : next;
}
