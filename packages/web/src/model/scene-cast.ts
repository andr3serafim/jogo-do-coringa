// As cartas de verdade das cenas raras (spec 2026-12-23-cinco-melhorias §4): as do Reflect e as quatro iguais dos Absolutos, com o Selvagem no
// lugar em que ele foi jogado. Os eventos nem sempre as trazem: o resto sai da mesa. Puro: sem React nem DOM.
import type { GameEvent, PlayerId, PlayerView, SpecialCard } from '@coringa/engine';

export interface SceneCast {
  /** Quem as jogou: elas vestem a aparência dele. */
  owner: PlayerId;
  cards: readonly SpecialCard[];
}

const ABSOLUTE_CARDS = 4;

/**
 * As cartas da cena de `event`: K, J e Q no Reflect, os J no Ataque Absoluto e as Q na Defesa Absoluta. `before` é a mesa de antes do passo, e
 * `view`, a de depois. `null` nas outras cenas, ou se a mesa não as tem mais (a reconexão): a cena mostra a letra.
 */
export function sceneCast(event: GameEvent, before: PlayerView | null, view: PlayerView): SceneCast | null {
  const side = (table: PlayerView | null, id: PlayerId) => (table === null ? null : table.self.id === id ? table.self : table.opponent);
  const four = (id: PlayerId, row: 'attackBuffs' | 'defenseBuffs'): SceneCast | null => {
    const cards = [side(before, id)?.[row], side(view, id)?.[row]].find((buffs) => (buffs?.length ?? 0) >= ABSOLUTE_CARDS);
    return cards ? { owner: id, cards: cards.slice(0, ABSOLUTE_CARDS) } : null;
  };
  switch (event.type) {
    case 'ReflectPlayed': {
      const { k, j, q } = event.reflect;
      return { owner: event.player, cards: [k, j, q] };
    }
    case 'ReflectTriggered': {
      const reflect = side(before, event.owner)?.reflect;
      return reflect ? { owner: event.owner, cards: [reflect.k, reflect.j, reflect.q] } : null;
    }
    case 'AbsoluteAttack':
      return four(event.player, 'attackBuffs');
    case 'AbsoluteDefenseStarted':
      return four(event.player, 'defenseBuffs');
    default:
      return null;
  }
}
