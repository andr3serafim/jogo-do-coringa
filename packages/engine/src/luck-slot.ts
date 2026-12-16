import { toGraveyard } from './state.ts';
import type { GameEvent, GameState, LuckPrize, NumCard, PlayerState, Quad, Rank, RowName } from './types.ts';

const rowOf = (p: Pick<PlayerState, 'attackRow' | 'defenseRow'>, row: RowName): NumCard[] => (row === 'ATK' ? p.attackRow : p.defenseRow);

/** Valores com 5+ cópias na fileira, em qualquer posição (a quina é uma quadra com a quinta igual). */
export function quinaValues(cards: readonly NumCard[]): Rank[] {
  const counts = new Map<Rank, number>();
  for (const c of cards) counts.set(c.value, (counts.get(c.value) ?? 0) + 1);
  return [...counts.entries()]
    .filter(([, count]) => count >= 5)
    .map(([value]) => value)
    .sort((a, b) => a - b);
}

export function currentQuinas(p: Pick<PlayerState, 'attackRow' | 'defenseRow'>): Quad[] {
  return (['ATK', 'DEF'] as const).flatMap((row) => quinaValues(rowOf(p, row)).map((value) => ({ row, value })));
}

/**
 * O prêmio preso das quinas da fileira `row` que ainda existem em `cards`. Conferir a fileira, e não só o estado guardado, deixa a conta
 * certa num estado ainda não reavaliado (a prévia do Equipar que desmonta a quina, as vistas).
 */
export function luckBonus(prizes: readonly LuckPrize[] | undefined, row: RowName, cards: readonly NumCard[]): number {
  if (!prizes || prizes.length === 0) return 0;
  const alive = quinaValues(cards);
  return prizes.reduce((sum, prize) => (prize.row === row && alive.includes(prize.value) ? sum + prize.card.value : sum), 0);
}

const quinaKey = (q: Quad): string => `${q.row}:${q.value}`;

/**
 * Compara as quinas atuais com as guardadas: a nova enfileira um Slot, a desfeita devolve o prêmio ao cemitério (sem cura). A sexta
 * carta igual não é quina nova, porque a chave é a fileira e o valor.
 */
export function reevaluateQuinas(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  const now = currentQuinas(p);
  const before = new Set((p.quinas ?? []).map(quinaKey));
  const after = new Set(now.map(quinaKey));
  for (const quina of now) {
    if (!before.has(quinaKey(quina))) (s.luckQueue ??= []).push({ player: p.id, row: quina.row, value: quina.value });
  }
  const prizes = p.luckPrizes ?? [];
  if (prizes.some((prize) => !after.has(quinaKey({ row: prize.row, value: prize.value })))) {
    p.luckPrizes = prizes.filter((prize) => after.has(quinaKey({ row: prize.row, value: prize.value })));
    for (const prize of prizes) {
      if (after.has(quinaKey({ row: prize.row, value: prize.value }))) continue;
      toGraveyard(s, [prize.card]);
      ev.push({ type: 'LuckPrizeLost', player: p.id, row: prize.row, value: prize.value, card: prize.card });
    }
  }
  p.quinas = now;
}
