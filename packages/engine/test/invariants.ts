import { totalCards } from '../src/deck.ts';
import { isFrozen } from '../src/effects.ts';
import { currentTrios } from '../src/extra-draw.ts';
import { OPENING_ROUNDS } from '../src/opening.ts';
import { legalActions } from '../src/legal-actions.ts';
import { currentQuinas } from '../src/luck-slot.ts';
import { guardLimit } from '../src/opening.ts';
import { hasResurrectPlay } from '../src/quads.ts';
import { getPlayer } from '../src/state.ts';
import { viewEvents, viewFor } from '../src/view.ts';
import type { GameEvent, GameState } from '../src/types.ts';
import { allCards } from './helpers.ts';

/** Invariantes da spec §5. Usa checagens simples (sem `expect`) porque roda em todo passo. */
export function checkInvariants(before: GameState, after: GameState, events: GameEvent[]): void {
  const cards = allCards(after);
  if (cards.length !== totalCards(after.config)) throw new Error(`cartas: ${cards.length}`);
  if (new Set(cards.map((c) => c.id)).size !== cards.length) throw new Error('carta duplicada');
  // Com a cura (E3) a vida pode subir, mas nunca passa da inicial, e só sobe com um `Healed` ou um `LifeStolen` (regras 27).
  after.players.forEach((p, i) => {
    if (p.hp > after.config.hp) throw new Error('a vida passou da inicial');
    const healed = events.some((e) => (e.type === 'Healed' || e.type === 'LifeStolen') && e.player === p.id && e.amount > 0);
    if (p.hp > before.players[i].hp && !healed) throw new Error('a vida subiu sem cura');
  });
  // Ponto 16: nenhuma fileira passa do limite, a janela da Ressurreição só existe com jogada e a Ressurreição nunca desfaz quadra.
  for (const p of after.players) {
    if (p.attackRow.length > after.config.rowLimit || p.defenseRow.length > after.config.rowLimit) throw new Error('fileira acima do limite');
    // Nenhuma zona de especiais passa do limite, por nenhum caminho (regras 19: a Guarda cabe `exodiaGuard` K, nunca 5 ou mais).
    if (p.attackBuffs.length > after.config.buffLimit || p.defenseBuffs.length > after.config.buffLimit) throw new Error('Bônus acima do limite');
    if (p.guard.length > guardLimit(after.config)) throw new Error('Guarda acima do limite');
    // Regras 27: o Absoluto só fica "usado" enquanto os 4 J estão na mesa; com menos, o próximo 4º J arma de novo.
    if (p.absoluteSpent && p.attackBuffs.length < after.config.buffLimit) throw new Error('Absoluto usado sem os 4 J');
  }
  // Os efeitos: o valor da face só acompanha a carta que a Morte baixou em campo, e a que chegou a 0 só fica no gelo.
  for (const card of [...after.deck, ...after.graveyard]) if (card.kind === 'NUM' && card.printed !== undefined) throw new Error('carta gasta fora do campo');
  for (const p of after.players) {
    for (const row of ['ATK', 'DEF'] as const) {
      const zero = (row === 'ATK' ? p.attackRow : p.defenseRow).some((c) => (c.value as number) <= 0);
      if (zero && !isFrozen(p, row)) throw new Error('carta em 0 fora do gelo');
    }
  }
  // A janela da fusão não depende de quadra nem da trava: a jogada dela é a coleta de uma especial (os Ases fundidos já estão na pilha).
  if (after.phase.kind === 'RESURRECTION') {
    const { player } = after.phase;
    const playable = after.phase.source === 'FUSION'
      ? legalActions(viewFor(after, player)).some((action) => action.type === 'RESURRECT_PLUS')
      : hasResurrectPlay(after, getPlayer(after, player));
    if (!playable) throw new Error('janela da Ressurreição sem jogada');
  }
  // Slot da Sorte e Compra extra: a fase `LUCK_SLOT` só existe com uma escolha legal, e todo prêmio preso aponta para uma quina de agora.
  if (after.phase.kind === 'LUCK_SLOT') {
    const { player, card } = after.phase;
    const choice = card.kind === 'NUM' ? 'PLACE_EXTRA' : 'USE_LUCK_SPECIAL';
    if (!legalActions(viewFor(after, player)).some((action) => action.type === choice)) throw new Error(`fase LUCK_SLOT sem ${choice} legal`);
  }
  // Compra extra (regras 20 a 24): só de trinca que existe, nunca de quem tem a iniciativa, e até o fim do turno do dono. Antes do turno dele, só a do
  // Equipar da rodada 4 em diante, e com a janela (regras 24) ela não passa do Equipar.
  for (const p of after.players) {
    const trios = currentTrios(p);
    for (const t of p.extraDraws ?? []) {
      if (!trios.some((now) => now.row === t.row && now.value === t.value)) throw new Error(`Compra extra sem trinca: ${t.row} ${t.value}`);
    }
    if ((p.extraDraws ?? []).length === 0) continue;
    if (after.initiative === p.id) throw new Error('Compra extra de quem tem a iniciativa');
    // O Equipar que acabou de revelar ainda pode ter uma janela aberta (a da Ressurreição, a do Slot, a reação a um K).
    const beforeTurns = after.roundKind === 'EQUIP' || after.phase.kind === 'ORDER_CHOICE';
    if (after.phase.kind === 'EQUIP') throw new Error('Compra extra que passou da rodada de Ataque');
    if (!beforeTurns && after.turnOrder[after.turnIndex] === p.id) continue;
    if (after.config.extraDrawWindow === true && after.roundKind !== 'EQUIP') throw new Error('Compra extra do Equipar que passou da janela');
    if (after.config.extraDrawFromEquip !== true || after.round <= OPENING_ROUNDS) throw new Error('Compra extra fora do turno do dono');
    if (!beforeTurns && after.turnIndex === 1) throw new Error('Compra extra depois do turno do dono');
  }
  for (const p of after.players) {
    const quinas = currentQuinas(p);
    for (const prize of p.luckPrizes ?? []) {
      if (!quinas.some((q) => q.row === prize.row && q.value === prize.value)) throw new Error(`prêmio do Slot sem quina: ${prize.row} ${prize.value}`);
    }
  }
  const resurrected = new Set(events.flatMap((e) => (e.type === 'Resurrected' ? [e.player] : [])));
  const collected = new Set<string>();
  const stoleAfterCollection = new Map<string, string>();
  for (const event of events) {
    if (event.type === 'Resurrected') collected.add(event.player);
    // O Ás da coleta dupla usa o Roubo comum depois da numérica. A troca desse Roubo pode desfazer a quadra.
    if (event.type === 'CardStolen' && collected.has(event.player)) stoleAfterCollection.set(event.player, event.toRow);
    if (event.type === 'QuadBroken' && resurrected.has(event.player) && stoleAfterCollection.get(event.player) !== event.quad.row) {
      throw new Error('a Ressurreição desfez uma quadra');
    }
  }
  for (const viewer of after.players) {
    const opponent = after.players.find((p) => p.id !== viewer.id);
    if (!opponent) throw new Error('sem oponente');
    const json = JSON.stringify(viewFor(after, viewer.id));
    if (json.includes('"rng"')) throw new Error('a visão expõe a semente');
    for (const c of [...opponent.hand, ...opponent.pending, ...after.deck]) {
      if (json.includes(`"${c.id}"`)) throw new Error(`vazamento na visão de ${viewer.id}: ${c.id}`);
    }
    for (const e of viewEvents(events, viewer.id)) {
      if (e.type === 'CardsDealt' && e.player !== viewer.id && e.cards) throw new Error('vazamento em CardsDealt');
    }
  }
}
