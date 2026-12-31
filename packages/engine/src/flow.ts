import { startShieldIfFull } from './actions/main.ts';
import { continueAfterReaction } from './actions/reaction.ts';
import { countSilentTurn, thaw, tickEffects } from './effects.ts';
import { OPENING_ROUNDS } from './opening.ts';
import { expireMausoleum } from './mausoleum.ts';
import { pruneResurrections } from './quads.ts';
import { shuffle } from './rng.ts';
import { draw, getPlayer, opponentOf, toGraveyard } from './state.ts';
import type { Card, DevastationState, GameEvent, GameState, Phase, PlayerId, PlayerState, ReactionTrigger, SpecialCard } from './types.ts';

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

/** Quantas cartas `p` compra no Equipar, com o limite de especiais (E3). */
function drawCount(p: PlayerState, per: number, limit: GameState['config']['specialLimit']): number {
  // FEWER: só quem passou do limite compra menos, uma a menos por especial acima dele.
  if (limit?.penalty === 'FEWER') return Math.max(0, per - Math.max(0, p.hand.length - limit.max));
  // RETURN (regra 15): cada especial na mão é uma carta a menos na compra (2 na mão, compra 2; 4, nenhuma). Com o padrão (4 por Equipar e
  // limite 4) a mão nunca passa do limite; numa configuração que compra mais do que o limite, o excesso volta ao monte.
  if (limit?.penalty === 'RETURN') return Math.max(0, per - p.hand.length);
  return per;
}

/**
 * Distribui `cardsPerEquip` cartas, uma a uma, alternando a partir de quem tem a iniciativa (spec §1.4); quem compra menos sai da roda
 * quando acaba a parte dele. Com o limite de especiais (E3): na `FEWER` e na `RETURN`, a compra encolhe (`drawCount`); na `BURN`, a
 * especial que passaria do limite vai direto ao cemitério; na `RETURN`, ela volta ao monte, que é embaralhado (com a compra reduzida e o
 * padrão, isso não acontece: fica para as configurações que compram mais do que o limite).
 */
function startEquipRound(s: GameState, ev: GameEvent[]): void {
  const order: PlayerState[] = [getPlayer(s, s.initiative), opponentOf(s, s.initiative)];
  const dealt: Card[][] = [[], []];
  const limit = s.config.specialLimit;
  const per = s.config.cardsPerEquip;
  const counts = order.map((p) => drawCount(p, per, limit));
  const returned: SpecialCard[] = [];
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
    const back: SpecialCard[] = [];
    // O limite da iniciativa (regra 9, `initiativeFaceCap`): para quem tem a iniciativa (o primeiro da ordem), o segundo J ou a segunda Q
    // da rodada vai ao cemitério. O contador sobe também para a J ou a Q que a queimada leva (a mão cheia recebendo J, J: um de cada).
    const capped = idx === 0 && s.config.initiativeFaceCap === true;
    const kept = { J: 0, Q: 0 };
    const capSpent: SpecialCard[] = [];
    for (const card of dealt[idx]) {
      if (capped && (card.kind === 'J' || card.kind === 'Q') && kept[card.kind]++ >= 1) capSpent.push(card);
      else if (card.kind === 'NUM') p.pending.push(card);
      else if (limit?.penalty === 'BURN' && p.hand.length >= limit.max) burned.push(card);
      else if (limit?.penalty === 'RETURN' && p.hand.length >= limit.max) back.push(card);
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
    if (back.length > 0) {
      returned.push(...back);
      ev.push({ type: 'HandLimitPenalty', player: p.id, penalty: 'RETURN', cards: back, fewer: 0 });
    }
    if (counts[idx] < per) ev.push({ type: 'HandLimitPenalty', player: p.id, penalty: 'FEWER', cards: [], fewer: per - counts[idx] });
  });
  // O monte só é embaralhado quando alguma especial volta: sem isso, o gerador não anda e a ordem do monte segue a mesma. O aviso é o
  // próprio `HandLimitPenalty` RETURN (o `DeckReshuffled` diz que o cemitério virou o monte).
  if (returned.length > 0) s.deck = shuffle(s.rng, [...s.deck, ...returned]);
  s.phase = { kind: 'EQUIP' };
}

function startAttackRound(s: GameState, ev: GameEvent[]): void {
  for (const p of s.players) p.damageThisRound = 0;
  // Os 4 Q do Equipar do começo (regras 19): o escudo da Defesa Absoluta, preso até agora, liga no começo do primeiro Ataque.
  if (s.config.openingSpecials === true && s.round === OPENING_ROUNDS + 1) for (const p of s.players) startShieldIfFull(s, p, ev);
  tickEffects(s, ev);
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
  luckResume?: Phase,
): void {
  const window = trigger === 'K_PLAYED' && s.phase.kind === 'RESURRECTION' ? s.phase : undefined;
  s.phase = {
    kind: 'REACTION',
    responder,
    trigger,
    ...(devastation ? { devastation } : {}),
    ...(window ? { resurrection: { player: window.player, next: window.next, ...(window.source ? { source: window.source } : {}) } } : {}),
    ...(luckResume ? { luckResume } : {}),
  };
  // Quem defende não reage (regras 16): a janela não abre, nem aparece, e o jogo segue como no passe.
  if (getPlayer(s, responder).defending === true) {
    continueAfterReaction(s, ev);
    return;
  }
  ev.push({ type: 'ReactionWindowOpened', responder, trigger });
}

/**
 * Fim de um turno de ataque: encerra a Defesa Absoluta do OUTRO jogador, se houve ataque (spec §1.5 item 4), e avança. `attacked` diz se houve ataque
 * neste turno: só ele encerra a Defesa Absoluta do outro (spec §1.8, autor em 2026-10-30).
 */
export function endTurn(s: GameState, ev: GameEvent[], attacked: boolean): void {
  const current = s.turnOrder[s.turnIndex];
  if (s.config.resurrectSameTurn === true) getPlayer(s, current).resurrections = [];
  // A Compra extra que não foi usada no turno se perde (regras 20).
  if (s.config.extraDraw === true) getPlayer(s, current).extraDraws = [];
  expireEffects(s, opponentOf(s, current), attacked, ev);
  countSilentTurn(s, getPlayer(s, current), ev);
  // Com alguém defendendo (regras 16), a rodada tem um turno só: o do oponente de quem defende.
  const defended = s.players.some((p) => p.defending === true);
  if (s.turnIndex === 0 && !defended) startTurn(s, 1, ev);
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
  for (const p of s.players) {
    if (p.defending !== true) continue;
    // A marca de Defender (regras 16) acaba com a rodada; a Ressurreição pendente expira como no fim do turno que ele não teve.
    delete p.defending;
    if (p.defendedSilenced === true) {
      delete p.defendedSilenced;
      countSilentTurn(s, p, ev);
    }
    if (s.config.resurrectSameTurn === true) p.resurrections = [];
  }
  thaw(s, ev);
  expireMausoleum(s, ev);
  startRound(s, ev);
}
