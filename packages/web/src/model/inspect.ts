// A inspeção de carta (spec 2026-12-10, parte 4): o toque segurado acha a carta pelo `data-card-id`, e este núcleo puro diz qual é a
// carta na `view`, de quem é a aparência dela e o papel do Selvagem na zona. A regra do papel é a da mesa (`PlayerField`): nos Bônus de
// Ataque, J; nos de Defesa, Q; no Reflect, a 2ª carta J e a 3ª Q. O dono segue os `LookZone` da `Table`: a sua mão e as suas zonas, você;
// as do oponente, ele; o cemitério e as pendentes do Equipar, ninguém (a aparência do lugar).
import type { Card, PlayerId, PlayerView, PublicPlayer } from '@coringa/engine';

export interface Inspectable {
  card: Card;
  /** O dono da aparência: você, o oponente, ou `null` (o cemitério, as pendentes). */
  owner: PlayerId | null;
  /** O papel do Selvagem na zona; só existe quando a carta é `WILD` numa zona que dá papel. */
  as?: 'J' | 'Q';
  /** Da mão: a carta grande leva o papel escrito da mão (`HAND_ROLE`). */
  inHand: boolean;
}

type Role = 'J' | 'Q' | undefined;

/** As zonas públicas de um jogador, em ordem, com o papel que cada uma dá ao Selvagem. */
function zonesOf(player: PublicPlayer): [readonly Card[], Role][] {
  const { reflect } = player;
  return [
    [player.attackRow, undefined],
    [player.defenseRow, undefined],
    [player.attackBuffs, 'J'],
    [player.defenseBuffs, 'Q'],
    [player.guard, undefined],
    ...(reflect === null ? [] : ([[[reflect.k], undefined], [[reflect.j], 'J'], [[reflect.q], 'Q']] as [readonly Card[], Role][])),
  ];
}

function found(card: Card, owner: PlayerId | null, role: Role, inHand = false): Inspectable {
  return role !== undefined && card.kind === 'WILD' ? { card, owner, as: role, inHand } : { card, owner, inHand };
}

/** A carta de id `cardId` na `view`, com o dono e o papel; `null` se ela não está em nenhuma zona aberta. */
export function findInspectable(view: PlayerView, cardId: string): Inspectable | null {
  const hand = view.self.hand.find((card) => card.id === cardId);
  if (hand) return found(hand, view.me, undefined, true);
  const pending = view.self.pending.find((card) => card.id === cardId);
  if (pending) return found(pending, null, undefined);
  for (const player of [view.self, view.opponent]) {
    for (const [cards, role] of zonesOf(player)) {
      const card = cards.find((c) => c.id === cardId);
      if (card) return found(card, player.id, role);
    }
  }
  const grave = view.graveyard.find((card) => card.id === cardId);
  return grave ? found(grave, null, undefined) : null;
}
