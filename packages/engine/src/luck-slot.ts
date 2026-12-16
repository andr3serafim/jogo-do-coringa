import { advanceResurrection } from './actions/resurrection.ts';
import { ownsMausoleum } from './mausoleum.ts';
import { hasResurrectPlay } from './quads.ts';
import { nextInt } from './rng.ts';
import { getPlayer, removeById, toGraveyard } from './state.ts';
import type { Card, GameEvent, GameState, LuckPrize, NumCard, PlayerState, Quad, Rank, RowName } from './types.ts';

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

/** As cartas que o Slot pode sortear: as numéricas do cemitério e, com o Mausoléu do dono da quina, as especiais. Na ordem do cemitério. */
export function luckPool(s: GameState, p: PlayerState): Card[] {
  const specials = ownsMausoleum(s, p);
  return s.graveyard.filter((c) => c.kind === 'NUM' || specials);
}

/** Estável: os Slots de quem tem a iniciativa saem primeiro (na revelação do Equipar). */
export function orderLuckQueue(s: GameState): void {
  const queue = s.luckQueue;
  if (!queue || queue.length < 2) return;
  s.luckQueue = [...queue.filter((t) => t.player === s.initiative), ...queue.filter((t) => t.player !== s.initiative)];
}

const SETTLE_PHASES: ReadonlySet<string> = new Set(['ATTACK_MAIN', 'RESURRECTION', 'ORDER_CHOICE', 'EQUIP']);

/**
 * Sorteia os Slots da fila ao fim da jogada, um a um. O Slot de uma quina que já se desfez é cancelado. A carta sorteada sai do
 * cemitério: a numérica fica presa à quina; a especial é usada na hora (Task 3; por ora volta ao cemitério).
 */
export function settleLuckSlots(s: GameState, ev: GameEvent[]): void {
  let drew = false;
  while (s.luckQueue && s.luckQueue.length > 0 && SETTLE_PHASES.has(s.phase.kind)) {
    const ticket = s.luckQueue.shift()!;
    const p = getPlayer(s, ticket.player);
    if (!(p.quinas ?? []).some((q) => q.row === ticket.row && q.value === ticket.value)) continue;
    const pool = luckPool(s, p);
    if (pool.length === 0) {
      ev.push({ type: 'LuckSlotEmpty', player: p.id, row: ticket.row, value: ticket.value });
      continue;
    }
    const card = removeById(s.graveyard, pool[nextInt(s.rng, pool.length)].id);
    if (!card) throw new Error('invariante violada: a carta da pool não está no cemitério');
    ev.push({ type: 'LuckSlotDrawn', player: p.id, row: ticket.row, value: ticket.value, card, pool: pool.map((c) => c.id) });
    drew = true;
    if (card.kind === 'NUM') {
      (p.luckPrizes ??= []).push({ row: ticket.row, value: ticket.value, card });
    } else {
      // Provisório (a Task 3 troca por resolveLuckSpecial): a especial volta ao cemitério.
      toGraveyard(s, [card]);
    }
  }
  // O Slot pode ter levado a última numérica elegível: a janela sem jogada fecha sozinha.
  if (drew && s.phase.kind === 'RESURRECTION' && s.phase.source === undefined && !hasResurrectPlay(s, getPlayer(s, s.phase.player))) {
    advanceResurrection(s, ev);
  }
}
