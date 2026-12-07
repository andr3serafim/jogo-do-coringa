import { expireMausoleum } from './mausoleum.ts';
import { pruneResurrections } from './quads.ts';
import { draw, getPlayer, opponentOf, toGraveyard } from './state.ts';
import type { Card, DevastationState, GameEvent, GameState, PlayerId, PlayerState, ReactionTrigger, SpecialCard } from './types.ts';

/** Ciclo da spec §1.3: Equipar, Equipar, Ataque, Equipar, Ataque, … */
export function startRound(s: GameState, ev: GameEvent[]): void {
  const kind = s.round <= 1 ? 'EQUIP' : s.roundKind === 'EQUIP' ? 'ATTACK' : 'EQUIP';
  s.round += 1;
  s.roundKind = kind;
  ev.push({ type: 'RoundStarted', round: s.round, kind });
  for (const p of s.players) pruneResurrections(s, p);
  if (kind === 'EQUIP') startEquipRound(s, ev);
  else startAttackRound(s, ev);
}

/**
 * Distribui `cardsPerEquip` cartas, uma a uma, alternando a partir de quem tem a iniciativa (spec §1.4). Com o limite de especiais
 * (E3): na `FEWER`, quem está acima do limite compra menos; na `BURN`, a especial que passaria do limite vai direto ao cemitério.
 */
function startEquipRound(s: GameState, ev: GameEvent[]): void {
  const order: PlayerState[] = [getPlayer(s, s.initiative), opponentOf(s, s.initiative)];
  const dealt: Card[][] = [[], []];
  const limit = s.config.specialLimit;
  const per = s.config.cardsPerEquip;
  const counts = order.map((p) => (limit?.penalty === 'FEWER' ? Math.max(0, per - Math.max(0, p.hand.length - limit.max)) : per));
  for (const p of s.players) {
    p.equipSubmitted = false;
    p.submittedDestinations = null;
  }
  for (let i = 0; i < per; i += 1) {
    for (let idx = 0; idx < order.length; idx += 1) {
      if (i < counts[idx]) dealt[idx].push(draw(s, ev));
    }
  }
  order.forEach((p, idx) => {
    const burned: SpecialCard[] = [];
    // O limite da iniciativa (regra 9, `initiativeFaceCap`): para quem tem a iniciativa (o primeiro da ordem), o segundo J ou a segunda Q
    // da rodada vai ao cemitério. O contador sobe também para a J ou a Q que a queimada leva (a mão cheia recebendo J, J: um de cada).
    const capped = idx === 0 && s.config.initiativeFaceCap === true;
    const kept = { J: 0, Q: 0 };
    const capSpent: SpecialCard[] = [];
    for (const card of dealt[idx]) {
      if (capped && (card.kind === 'J' || card.kind === 'Q') && kept[card.kind]++ >= 1) capSpent.push(card);
      else if (card.kind === 'NUM') p.pending.push(card);
      else if (limit?.penalty === 'BURN' && p.hand.length >= limit.max) burned.push(card);
      else p.hand.push(card);
    }
    ev.push({ type: 'CardsDealt', player: p.id, count: dealt[idx].length, cards: dealt[idx] });
    if (capSpent.length > 0) {
      toGraveyard(s, capSpent);
      ev.push({ type: 'InitiativeCapPenalty', player: p.id, cards: capSpent });
    }
    if (burned.length > 0) {
      toGraveyard(s, burned);
      ev.push({ type: 'HandLimitPenalty', player: p.id, penalty: 'BURN', cards: burned, fewer: 0 });
    }
    if (counts[idx] < per) ev.push({ type: 'HandLimitPenalty', player: p.id, penalty: 'FEWER', cards: [], fewer: per - counts[idx] });
  });
  s.phase = { kind: 'EQUIP' };
}

function startAttackRound(s: GameState, ev: GameEvent[]): void {
  for (const p of s.players) p.damageThisRound = 0;
  if (s.config.initiativeChoice) {
    s.phase = { kind: 'ORDER_CHOICE', player: s.initiative };
  } else {
    setTurnOrder(s, true);
    startTurn(s, 0, ev);
  }
}

export function setTurnOrder(s: GameState, initiativeFirst: boolean): void {
  const other = opponentOf(s, s.initiative).id;
  s.turnOrder = initiativeFirst ? [s.initiative, other] : [other, s.initiative];
}

export function startTurn(s: GameState, index: 0 | 1, ev: GameEvent[]): void {
  s.turnIndex = index;
  s.turnBuffs = { J: false, Q: false };
  const current = s.turnOrder[index];
  s.phase = { kind: 'ATTACK_MAIN', player: current };
  ev.push({ type: 'TurnStarted', player: current });
}

export function openReaction(
  s: GameState,
  responder: PlayerId,
  trigger: ReactionTrigger,
  ev: GameEvent[],
  devastation?: DevastationState,
): void {
  const window = trigger === 'K_PLAYED' && s.phase.kind === 'RESURRECTION' ? s.phase : undefined;
  s.phase = {
    kind: 'REACTION',
    responder,
    trigger,
    ...(devastation ? { devastation } : {}),
    ...(window ? { resurrection: { player: window.player, next: window.next, ...(window.source ? { source: window.source } : {}) } } : {}),
  };
  ev.push({ type: 'ReactionWindowOpened', responder, trigger });
}

/**
 * Fim de um turno de ataque: encerra a Defesa Absoluta do OUTRO jogador, se houve ataque (spec §1.5 item 4), e avança. `attacked` diz se houve ataque
 * neste turno: só ele encerra a Defesa Absoluta do outro (spec §1.8, autor em 2026-10-30).
 */
export function endTurn(s: GameState, ev: GameEvent[], attacked: boolean): void {
  const current = s.turnOrder[s.turnIndex];
  if (s.config.resurrectSameTurn === true) getPlayer(s, current).resurrections = [];
  expireEffects(s, opponentOf(s, current), attacked, ev);
  if (s.turnIndex === 0) startTurn(s, 1, ev);
  else endAttackRound(s, ev);
}

function expireEffects(s: GameState, owner: PlayerState, attacked: boolean, ev: GameEvent[]): void {
  if (owner.absoluteDefense && attacked) {
    // Acaba o escudo, e os 4 Q ficam (regra 7, decisoes.md 2026-11-24 (3)): seguem segurando a frente da Defesa enquanto a
    // fileira não estiver cheia (`fortressKeepsFront`).
    owner.absoluteDefense = false;
    ev.push({ type: 'AbsoluteDefenseEnded', player: owner.id });
  }
}

/**
 * Iniciativa (spec §1.10): fica com quem causou mais dano na rodada; no empate, não muda. A decisão sai sempre, com os dois
 * danos (autor, 2026-10-31: a tela tem que dizer por quê). Sem anti-travamento (E1 do sub-projeto 5): a rodada nunca encerra a
 * partida.
 */
function endAttackRound(s: GameState, ev: GameEvent[]): void {
  const [a, b] = s.players;
  const leader = a.damageThisRound > b.damageThisRound ? a : b.damageThisRound > a.damageThisRound ? b : null;
  const player = leader ? leader.id : s.initiative;
  const changed = player !== s.initiative;
  const streak = changed ? 1 : (s.lastInitiative?.streak ?? 0) + 1;
  const decision = { player, changed, damage: { [a.id]: a.damageThisRound, [b.id]: b.damageThisRound }, streak };
  s.initiative = player;
  s.lastInitiative = decision;
  ev.push({ type: 'InitiativeDecided', ...decision });
  expireMausoleum(s, ev);
  startRound(s, ev);
}
