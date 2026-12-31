// Os cinco efeitos (spec `2026-12-31-efeitos-rpg-design.md`): Veneno, Morte, Silêncio, Congelamento e Purificação, cada um por um par da mão. Só
// existem com `config.effects`. O tempo: o Veneno e depois a Morte agem no começo da rodada de Ataque (`tickEffects`); o Silêncio conta no fim do
// turno de quem o sofre (`countSilentTurn`); o gelo, no fim da rodada de Ataque (`thaw`).
import { fail } from './errors.ts';
import { currentTrios } from './extra-draw.ts';
import { currentQuinas } from './luck-slot.ts';
import { currentQuads, reevaluateQuads, rowCards } from './quads.ts';
import { assertDistinct, opponentOf, takeFromHand, toGraveyard } from './state.ts';
import type { Action, EffectName, GameEvent, GameState, NumCard, PlayerEffects, PlayerState, RowName, SpecialKind } from './types.ts';

type Affected = { effects?: PlayerEffects };

const ROWS = ['ATK', 'DEF'] as const;

export const isSilenced = (p: Affected): boolean => (p.effects?.silence ?? 0) > 0;
export const isFrozen = (p: Affected, row: RowName): boolean => (p.effects?.freeze?.[row] ?? 0) > 0;
/** Há o que a Purificação tire: Veneno, Morte ou Silêncio. */
export const hasBadEffect = (p: Affected): boolean => (p.effects?.poison ?? 0) > 0 || (p.effects?.death ?? 0) > 0 || isSilenced(p);

type PairRole = Exclude<SpecialKind, 'WILD'>;

/** Os papéis das duas cartas de cada par, na ordem de `cardIds`. */
export const EFFECT_PAIR: Record<EffectName, readonly [PairRole, PairRole]> = {
  POISON: ['A', 'J'],
  DEATH: ['K', 'J'],
  SILENCE: ['K', 'Q'],
  FREEZE: ['A', 'Q'],
  PURIFY: ['A', 'K'],
};

/** Os efeitos lançados no oponente: o escudo da Defesa Absoluta os barra. Os outros dois são em você. */
export const HOSTILE_EFFECTS: ReadonlySet<EffectName> = new Set(['POISON', 'DEATH', 'SILENCE']);

/** O Selvagem faz o A, o J ou a Q, nunca o K. */
const accepts = (role: PairRole): SpecialKind[] => (role === 'K' ? ['K'] : [role, 'WILD']);

/** Recusa o combo de quem está em silêncio. */
export function requireVoice(p: PlayerState): void {
  if (isSilenced(p)) fail('SILENCED', 'em silêncio: sem combos e sem Absolutos');
}

export function castEffect(s: GameState, p: PlayerState, action: Extract<Action, { type: 'CAST_EFFECT' }>, ev: GameEvent[]): void {
  const rules = s.config.effects;
  if (rules === undefined) fail('INVALID_ACTION', 'os efeitos não existem nesta versão das regras');
  const { effect, cardIds, row } = action;
  if (!Object.hasOwn(EFFECT_PAIR, effect)) fail('INVALID_ACTION', 'efeito desconhecido');
  // A Purificação é a saída do Silêncio: funciona nele.
  if (effect !== 'PURIFY') requireVoice(p);
  else if (!hasBadEffect(p)) fail('INVALID_TARGET', 'não há efeito ruim em você');
  const target = HOSTILE_EFFECTS.has(effect) ? opponentOf(s, p.id) : p;
  if (target !== p && target.absoluteDefense) fail('TARGET_PROTECTED', 'o oponente está sob Defesa Absoluta');
  if (effect === 'FREEZE' ? row !== 'ATK' && row !== 'DEF' : row !== undefined) fail('INVALID_TARGET', 'só o Congelamento escolhe fileira, uma das suas');
  if (!Array.isArray(cardIds) || cardIds.length !== 2) fail('INVALID_CARD', 'o efeito usa 2 cartas');
  assertDistinct(cardIds);
  const [first, second] = EFFECT_PAIR[effect];
  const cards = [takeFromHand(p, cardIds[0], accepts(first)), takeFromHand(p, cardIds[1], accepts(second))];
  toGraveyard(s, cards);
  ev.push({ type: 'EffectCast', player: p.id, target: target.id, effect, cards, ...(row ? { row } : {}) });
  if (effect === 'PURIFY') return purify(s, p, ev);
  // Lançar de novo renova o prazo, sem somar.
  const effects = (target.effects ??= {});
  if (effect === 'POISON') effects.poison = rules.poison.rounds;
  if (effect === 'DEATH') effects.death = rules.death.rounds;
  if (effect === 'SILENCE') {
    effects.silence = rules.silence.turns;
    // São sempre turnos inteiros: a rodada de quem já escolheu Defender não conta.
    delete target.defendedSilenced;
  }
  if (effect === 'FREEZE' && row) effects.freeze = { ...effects.freeze, [row]: rules.freeze.rounds };
}

/** Tira o Veneno, a Morte e o Silêncio de uma vez. O que já aconteceu fica: a vida perdida e os valores de agora. */
function purify(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  if (p.effects?.poison) endEffect(p, 'POISON', 'PURIFIED', ev);
  if (p.effects?.death) endEffect(p, 'DEATH', 'PURIFIED', ev);
  if (isSilenced(p)) endSilence(s, p, 'PURIFIED', ev);
}

const COUNTER = { POISON: 'poison', DEATH: 'death', SILENCE: 'silence' } as const;

function endEffect(p: PlayerState, effect: keyof typeof COUNTER, reason: 'TIME' | 'PURIFIED', ev: GameEvent[]): void {
  delete p.effects?.[COUNTER[effect]];
  dropEmpty(p);
  ev.push({ type: 'EffectEnded', player: p.id, effect, reason });
}

/** Sem efeito nenhum, o campo sai do estado, como antes do primeiro. */
function dropEmpty(p: PlayerState): void {
  if (p.effects?.freeze && Object.keys(p.effects.freeze).length === 0) delete p.effects.freeze;
  if (p.effects && Object.keys(p.effects).length === 0) delete p.effects;
}

/** O Silêncio acaba: o escudo que a 4ª Q não pôde ligar liga agora, se as Q ainda estão lá. */
function endSilence(s: GameState, p: PlayerState, reason: 'TIME' | 'PURIFIED', ev: GameEvent[]): void {
  const owed = p.effects?.shieldOwed === true;
  delete p.effects?.shieldOwed;
  delete p.defendedSilenced;
  endEffect(p, 'SILENCE', reason, ev);
  if (!owed || p.defenseBuffs.length < s.config.buffLimit) return;
  p.absoluteDefense = true;
  ev.push({ type: 'AbsoluteDefenseStarted', player: p.id });
}

/** O fim de um turno de `p`. A rodada em que ele defendeu conta, se o Silêncio já valia na escolha (`defendedSilenced`). */
export function countSilentTurn(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  if (!p.effects?.silence) return;
  if (p.effects.silence > 1) p.effects.silence -= 1;
  else endSilence(s, p, 'TIME', ev);
}

/** O começo da rodada de Ataque: primeiro o Veneno dos dois, depois a Morte. */
export function tickEffects(s: GameState, ev: GameEvent[]): void {
  if (s.config.effects === undefined) return;
  for (const p of s.players) tickPoison(p, s.config.effects.poison.damage, ev);
  for (const p of s.players) tickDeath(s, p, ev);
}

/** O Veneno nunca mata (a vida para em 1), o K não o segura e ele não conta para a iniciativa. */
function tickPoison(p: PlayerState, perRound: number, ev: GameEvent[]): void {
  if (!p.effects?.poison) return;
  const damage = Math.max(0, Math.min(perRound, p.hp - 1));
  const left = p.effects.poison - 1;
  p.hp -= damage;
  p.effects.poison = left;
  ev.push({ type: 'PoisonTicked', player: p.id, damage, left });
  if (left === 0) endEffect(p, 'POISON', 'TIME', ev);
}

/** A Morte tira 1 de cada numérica das duas fileiras. A que chega a 0 vai ao cemitério, sem cura; no gelo, ela fica até ele acabar. */
function tickDeath(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  if (!p.effects?.death) return;
  const left = p.effects.death - 1;
  p.effects.death = left;
  const cards: string[] = [];
  const dead: NumCard[] = [];
  for (const row of ROWS) {
    const inRow = rowCards(p, row);
    inRow.forEach((card, i) => {
      if (isDead(card)) return;
      inRow[i] = weaken(card);
      cards.push(card.id);
    });
    // O prêmio do Slot segue a quina que caiu inteira.
    for (const prize of p.luckPrizes ?? []) if (prize.row === row && prize.value > 0) prize.value = lower(prize.value);
    if (!isFrozen(p, row)) dead.push(...buryDead(s, p, row));
  }
  settleGroups(s, p, ev);
  ev.push({ type: 'DeathTicked', player: p.id, cards, dead, left });
  if (left === 0) endEffect(p, 'DEATH', 'TIME', ev);
}

/** O tipo do valor segue o das cartas do baralho; só a Morte passa abaixo dele, até o 0. */
const lower = (value: NumCard['value']): NumCard['value'] => (value - 1) as NumCard['value'];
const weaken = (card: NumCard): NumCard => ({ ...card, value: lower(card.value), printed: card.printed ?? card.value });
const isDead = (card: NumCard): boolean => (card.value as number) <= 0;

function buryDead(s: GameState, p: PlayerState, row: RowName): NumCard[] {
  const cards = rowCards(p, row);
  const dead = cards.filter(isDead);
  if (dead.length === 0) return dead;
  cards.splice(0, cards.length, ...cards.filter((card) => !isDead(card)));
  toGraveyard(s, dead);
  return dead;
}

/**
 * Depois da queda, as trincas, quadras e quinas de agora viram as de sempre: a que nasceu só da queda não dá prêmio. `reevaluateQuads` cuida do que
 * se desfez (o prêmio do Slot de uma quina que sumiu volta ao cemitério).
 */
function settleGroups(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  p.quads = currentQuads(p);
  p.quinas = currentQuinas(p);
  p.trios = currentTrios(p);
  reevaluateQuads(s, p, ev);
}

/** O fim da rodada de Ataque conta o gelo. Quando ele acaba, as cartas em 0 vão ao cemitério, sem cura. */
export function thaw(s: GameState, ev: GameEvent[]): void {
  for (const p of s.players) {
    for (const row of ROWS) {
      const freeze = p.effects?.freeze;
      const left = freeze?.[row];
      if (!freeze || !left) continue;
      if (left > 1) {
        freeze[row] = left - 1;
        continue;
      }
      delete freeze[row];
      dropEmpty(p);
      const dead = buryDead(s, p, row);
      ev.push({ type: 'EffectEnded', player: p.id, effect: 'FREEZE', reason: 'TIME', row, dead });
      if (dead.length > 0) settleGroups(s, p, ev);
    }
  }
}
