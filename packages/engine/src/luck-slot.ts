import { equipGuard } from './actions/main.ts';
import { advanceResurrection, applyCollectedSpecial } from './actions/resurrection.ts';
import { fail } from './errors.ts';
import { timeoutExtra } from './extra-draw.ts';
import { fullBuffChoices, ownsMausoleum, resurrectionAceActions } from './mausoleum.ts';
import { guardLimit } from './opening.ts';
import { hasResurrectPlay } from './quads.ts';
import { nextInt } from './rng.ts';
import { getPlayer, opponentOf, removeById, toGraveyard } from './state.ts';
import type {
  Card,
  GameEvent,
  GameState,
  LuckPrize,
  NumCard,
  Phase,
  PlayerId,
  PlayerState,
  Quad,
  Rank,
  ResurrectionRole,
  RowName,
  SpecialCard,
  SpecialResurrectionChoice,
} from './types.ts';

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
  return livePrizes(prizes, row, cards).reduce((sum, prize) => sum + prize.card.value, 0);
}

/** Os prêmios da fileira `row` cuja quina ainda existe em `cards`: os que contam no total e que a mesa mostra. */
export function livePrizes(prizes: readonly LuckPrize[] | undefined, row: RowName, cards: readonly NumCard[]): LuckPrize[] {
  if (!prizes || prizes.length === 0) return [];
  const alive = quinaValues(cards);
  return prizes.filter((prize) => prize.row === row && alive.includes(prize.value));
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
 * cemitério: a numérica fica presa à quina; a especial é usada na hora (`resolveLuckSpecial`). A especial que pede escolha ou abre a
 * reação suspende a fila, que segue no gancho da jogada que a resolver.
 */
export function settleLuckSlots(s: GameState, ev: GameEvent[]): void {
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
    if (card.kind === 'NUM') (p.luckPrizes ??= []).push({ row: ticket.row, value: ticket.value, card });
    else resolveLuckSpecial(s, p, card, ev);
  }
  // A janela sem jogada fecha aqui: a coleta que formou a quina a deixou aberta à espera do Slot (`advanceResurrection`), ou o Slot levou a
  // última numérica elegível, agora ou antes de uma escolha ou reação que suspendeu a janela. A fila está vazia: a janela avança de fato.
  // Ao fim de cada jogada, a janela nunca fica aberta sem jogada.
  if (s.phase.kind === 'RESURRECTION' && s.phase.source === undefined && !hasResurrectPlay(s, getPlayer(s, s.phase.player))) {
    advanceResurrection(s, ev);
  }
}

/**
 * A especial sorteada, usada na hora (spec do Slot, item 4): J, Q e o Ás sem alvo resolvem direto; o K vai à Guarda e abre a reação,
 * que volta a esta fase; o Ás com alvo e o Selvagem abrem a escolha do dono (`LUCK_SLOT`), e também, com os Bônus cheios (regras 27), o J e a Q
 * que podem reativar o Absoluto ou ser sacrificados. A especial da Compra extra (regras 20) segue o
 * mesmo caminho, com `source`.
 */
export function resolveLuckSpecial(s: GameState, p: PlayerState, card: SpecialCard, ev: GameEvent[], source?: 'EXTRA_DRAW'): void {
  const from = source ? { source } : {};
  const report = (role: ResurrectionRole, outcome: 'EQUIPPED' | 'USED' | 'RETURNED'): void => {
    ev.push({ type: 'LuckSpecialUsed', player: p.id, card, role, outcome, ...from });
  };
  if (card.kind === 'K') {
    // Com a Guarda cheia (`exodiaGuard` K), o K volta ao cemitério, como o J e a Q sem espaço.
    if (p.guard.length >= guardLimit(s.config)) {
      report('K', 'RETURNED');
      toGraveyard(s, [card]);
      return;
    }
    report('K', 'EQUIPPED');
    equipGuard(s, p, [card], ev, s.phase);
    return;
  }
  const full = (card.kind === 'J' || card.kind === 'Q') && fullBuffChoices(s.config, p, opponentOf(s, p.id), card.kind).length > 0;
  if (full || card.kind === 'WILD' || (card.kind === 'A' && resurrectionAceActions(opponentOf(s, p.id)).length > 0)) {
    s.phase = { kind: 'LUCK_SLOT', player: p.id, card, resume: s.phase, ...from };
    return;
  }
  applyCollectedSpecial(s, p, card, { cardId: card.id }, ev, report);
}

function requireLuckSlot(s: GameState): Extract<Phase, { kind: 'LUCK_SLOT' }> {
  const phase = s.phase;
  if (phase.kind !== 'LUCK_SLOT') fail('WRONG_PHASE', 'não há especial do Slot da Sorte a usar');
  return phase;
}

/** A escolha do dono para o Ás ou o Selvagem sorteado. Retoma a fase antes do efeito: um Roubo que forma quina entra na fila. */
export function useLuckSpecial(s: GameState, playerId: PlayerId, special: SpecialResurrectionChoice, ev: GameEvent[]): void {
  const phase = requireLuckSlot(s);
  if (phase.player !== playerId) fail('NOT_YOUR_TURN', 'a especial do Slot é do oponente');
  if (!special || special.cardId !== phase.card.id) fail('INVALID_CARD', 'use a carta sorteada pelo Slot');
  const p = getPlayer(s, playerId);
  const { card, source } = phase;
  if (card.kind === 'NUM') fail('INVALID_ACTION', 'a numérica comprada vai para uma fileira');
  s.phase = phase.resume;
  applyCollectedSpecial(s, p, card, special, ev, (role, outcome) => {
    ev.push({ type: 'LuckSpecialUsed', player: p.id, card, role, outcome, ...(source ? { source } : {}) });
  }, true);
}

/** No tempo esgotado, a especial volta ao cemitério e a fase retoma. O Selvagem sai sem papel: ninguém o escolheu. */
export function timeoutLuckSlot(s: GameState, ev: GameEvent[]): void {
  const phase = requireLuckSlot(s);
  const { card, source } = phase;
  if (card.kind === 'NUM') return timeoutExtra(s, phase.player, card, ev);
  s.phase = phase.resume;
  ev.push({
    type: 'LuckSpecialUsed',
    player: phase.player,
    card,
    ...(card.kind === 'WILD' ? {} : { role: card.kind }),
    outcome: 'RETURNED',
    ...(source ? { source } : {}),
  });
  toGraveyard(s, [card]);
}
