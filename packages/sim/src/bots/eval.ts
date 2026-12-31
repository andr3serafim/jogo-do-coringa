import {
  absoluteAttackArmed,
  attackBase,
  attackPower,
  defenseBase,
  defensePower,
  equipSpecialId,
  resurrectionRows,
  type Action,
  type Destination,
  type NumCard,
  type PlayerView,
  type PublicPlayer,
  type RowName,
  type RulesConfig,
  type SpecialCard,
  stealAmount,
  stealOutcome,
} from '@coringa/engine';

/** ATK − DEF sem K, Reflect nem Absolutos (o "líquido" da spec §1.9, passo 6). */
export function net(attacker: PublicPlayer, defender: PublicPlayer): number {
  return Math.max(0, attackPower(attacker) - defensePower(defender));
}

/** Vida que o defensor perderia se o atacante atacasse agora (spec §1.9, passos 3 a 6). */
export function hpDamage(attacker: PublicPlayer, defender: PublicPlayer, buffLimit: number): number {
  if (attacker.attackRow.length === 0 || defender.reflect) return 0;
  const absolute = absoluteAttackArmed(attacker, { buffLimit });
  if (defender.absoluteDefense && !absolute) return 0;
  if (!absolute && defender.guard.length > 0) return 0;
  return net(attacker, defender);
}

/**
 * Dano que o atacante levaria batendo num Reflect: ATK − DEF base dele (regra 7, sem o ÷ 2); 0 no escudo da Defesa Absoluta. Nas regras 16
 * (`reflectBreaksDefenseBuffs`), 1 K dele segura o dano, salvo no Ataque Absoluto.
 */
export function reflectedDamage(
  attacker: PublicPlayer,
  config: Pick<RulesConfig, 'buffLimit' | 'reflectBreaksDefenseBuffs'>,
): number {
  if (attacker.attackRow.length === 0 || attacker.absoluteDefense) return 0;
  const absolute = absoluteAttackArmed(attacker, config);
  if (config.reflectBreaksDefenseBuffs === true && !absolute && attacker.guard.length > 0) return 0;
  return Math.max(0, attackPower(attacker) - defenseBase(attacker));
}

/**
 * O que reativar um Absoluto vale agora (regras 27), com um J ou uma Q no lugar da última: o Ataque Absoluto só ganha do Roubo de vida contra K ou
 * escudo (sem eles o dano é o mesmo, e o Roubo de vida ainda cura); o escudo vale o dano que ele seguraria. 0: melhor guardar a carta.
 */
export function reactivationValue(self: PublicPlayer, opponent: PublicPlayer, role: 'J' | 'Q'): number {
  if (role === 'J') return opponent.absoluteDefense || opponent.guard.length > 0 ? net(self, opponent) : 0;
  return net(opponent, self);
}

/** Avaliação de mesa: o quanto eu passo da defesa dele menos o quanto ele passa da minha. */
export function boardScore(self: PublicPlayer, opponent: PublicPlayer): number {
  return net(self, opponent) - net(opponent, self);
}

/** O que a Morte ainda tira da mesa de `p` em `rounds` rodadas, por alto: cada carta perde 1 por rodada, com o multiplicador da fileira dela. */
const deathLoss = (p: PublicPlayer, rounds: number): number =>
  ((p.attackRow.length * (1 + p.attackBuffs.length) + p.defenseRow.length * (1 + p.defenseBuffs.length)) * rounds) / 2;

/** O que o Veneno ainda tira de `p` em `rounds` rodadas: a vida para em 1. */
const poisonLoss = (p: PublicPlayer, rounds: number, damage: number): number => Math.min(p.hp - 1, damage * rounds);

/** O que o Veneno e a Morte ativos em `p` ainda lhe custam: o rollout do Difícil para antes de eles acabarem. */
export function pendingLoss(p: PublicPlayer, config: Pick<RulesConfig, 'effects'>): number {
  if (config.effects === undefined || p.effects === undefined) return 0;
  return poisonLoss(p, p.effects.poison ?? 0, config.effects.poison.damage) + deathLoss(p, p.effects.death ?? 0);
}

/**
 * O que rende lançar um efeito agora, em pontos de vitória contra a jogada de sempre com as mesmas cartas. Os valores são os medidos por
 * `scripts/medir-efeitos.ts`, que joga cada lançamento até o fim da partida. Quase tudo depende de a mesa estar travada: enquanto um golpe
 * passa, o J, a Q, o K e o Ás rendem mais sozinhos.
 */
export function effectValue(view: PlayerView, action: Extract<Action, { type: 'CAST_EFFECT' }>): number {
  const { self, opponent, config } = view;
  const rules = config.effects;
  if (rules === undefined) return -Infinity;
  const theirs = opponent.effects ?? {};
  const mine = attackPower(self) - defensePower(opponent);
  const locked = mine <= 0 && attackPower(opponent) <= defensePower(self);
  const holds = (kind: SpecialCard['kind']) => self.hand.some((c) => c.kind === kind);
  switch (action.effect) {
    case 'POISON': {
      // Lançar de novo só renova: conta as rodadas a mais.
      const loss = poisonLoss(opponent, rules.poison.rounds - (theirs.poison ?? 0), rules.poison.damage);
      return locked && loss >= 60 ? loss / 15 : -8;
    }
    case 'DEATH': {
      // Só com o oponente já ferido, eu inteiro e nenhum golpe bom na mão.
      if (self.hp <= 140 || opponent.hp > 265 || hpDamage(self, opponent, config.buffLimit) > 30) return -7;
      return Math.min(4, deathLoss(opponent, rules.death.rounds - (theirs.death ?? 0)) / 20);
    }
    case 'SILENCE':
      if ((theirs.silence ?? 0) > 1) return -7;
      // O Ataque Absoluto que ele não dá, e que passaria pela minha Guarda.
      if (absoluteAttackArmed(opponent, config)) return 5;
      return mine <= -12 && holds('A') ? 3.5 : -7;
    case 'FREEZE': {
      const left = (action.row && self.effects?.freeze?.[action.row]) ?? 0;
      if (left > 1 || !locked || holds('J')) return -8;
      return (holds('K') ? 7 : 2) + (action.row === 'DEF' ? 0.5 : 0);
    }
    case 'PURIFY': {
      // Preso no Silêncio com os 4 J prontos, ela solta o Ataque Absoluto.
      if ((self.effects?.silence ?? 0) > 0 && self.attackBuffs.length >= config.buffLimit && self.absoluteSpent !== true) return 5;
      return pendingLoss(self, config) >= (self.guard.length > 0 ? 140 : 100) ? 3 : -4;
    }
  }
}

/** Campo depois do `EQUIP`: as numéricas nos destinos e as especiais do começo (regras 19, 25 e 26) nos Bônus e na Guarda. */
export function placeEquip(view: PlayerView, action: Extract<Action, { type: 'EQUIP' }>): PlayerView['self'] {
  const placed = placeAll(view.self, view.self.pending, action.destinations);
  if (!action.specials?.length) return placed;
  const chosen = action.specials.flatMap((special) => {
    const card = view.self.hand.find((c) => c.id === equipSpecialId(special));
    return card ? [{ card, role: typeof special === 'string' ? card.kind : special.wildAs }] : [];
  });
  const as = (role: SpecialCard['kind']) => chosen.filter((c) => c.role === role).map((c) => c.card);
  return {
    ...placed,
    attackBuffs: [...placed.attackBuffs, ...as('J')],
    defenseBuffs: [...placed.defenseBuffs, ...as('Q')],
    guard: [...placed.guard, ...as('K')],
  };
}

/** Campo depois de aplicar os destinos do Equipar às numéricas `pending`, na ordem de compra. */
export function placeAll<T extends PublicPlayer>(p: T, pending: NumCard[], destinations: Destination[]): T {
  const attackRow = [...p.attackRow];
  const defenseRow = [...p.defenseRow];
  pending.forEach((card, i) => {
    const d = destinations[i];
    if (d === 'ATK') attackRow.push(card);
    else if (d === 'DEF') defenseRow.push(card);
    else if (d === 'REPLACE_LAST_ATK') attackRow[attackRow.length - 1] = card;
    else if (d === 'REPLACE_LAST_DEF') defenseRow[defenseRow.length - 1] = card;
  });
  return { ...p, attackRow, defenseRow };
}

/**
 * O que um Roubo vale para quem rouba: a mudança na avaliação de mesa (a carta sai da fileira dele e entra no fim da minha, que
 * perde a última se estiver cheia) mais o dano (o valor da carta com o buff da fileira de onde sai, `stealAmount`; nunca mata) e a
 * cura (o mesmo valor, até a vida inicial).
 */
export function stealValue(view: PlayerView, action: Extract<Action, { type: 'STEAL' }>): number {
  const { self, opponent, config } = view;
  const card = [...opponent.attackRow, ...opponent.defenseRow].find((c) => c.id === action.targetId);
  if (!card) return -Infinity;
  const victim = {
    ...opponent,
    attackRow: opponent.attackRow.filter((c) => c.id !== card.id),
    defenseRow: opponent.defenseRow.filter((c) => c.id !== card.id),
  };
  const mine = action.row === 'ATK' ? self.attackRow : self.defenseRow;
  const row = [...(mine.length >= config.rowLimit ? mine.slice(0, -1) : mine), card];
  const thief = action.row === 'ATK' ? { ...self, attackRow: row } : { ...self, defenseRow: row };
  const amount = stealAmount(card, opponent.attackRow.some((c) => c.id === card.id) ? 'ATK' : 'DEF', opponent, config);
  const { damage, heal } = stealOutcome(amount, opponent, self, config);
  return boardScore(thief, victim) - boardScore(self, opponent) + damage + heal;
}

/**
 * O que um Roubo S+ vale para quem rouba (spec 2026-12-03-roubo-s-mais §9): a mudança na avaliação de mesa com a carta saindo dos Bônus
 * dele e entrando no fim dos meus; mais 100 se for o 4º J dele (o Ataque Absoluto se desfaz, como em `targetValue`); e, se for a minha 4ª
 * Q, o dano que ele me daria agora, que o escudo da Defesa Absoluta anula.
 */
export function superStealValue(view: PlayerView, action: Extract<Action, { type: 'SUPER_STEAL' }>): number {
  const { self, opponent, config } = view;
  const jack = opponent.attackBuffs.find((c) => c.id === action.targetId);
  const card = jack ?? opponent.defenseBuffs.find((c) => c.id === action.targetId);
  if (!card) return -Infinity;
  const victim = without(opponent, card.id);
  const shieldOn = !jack && !self.absoluteDefense && self.defenseBuffs.length + 1 >= config.buffLimit;
  const thief = jack
    ? { ...self, attackBuffs: [...self.attackBuffs, card] }
    : { ...self, defenseBuffs: [...self.defenseBuffs, card], absoluteDefense: self.absoluteDefense || shieldOn };
  const broken = jack && opponent.attackBuffs.length >= config.buffLimit ? 100 : 0;
  const shield = shieldOn ? hpDamage(opponent, self, config.buffLimit) : 0;
  return boardScore(thief, victim) - boardScore(self, opponent) + broken + shield;
}

/** O campo depois da Ressurreição de `card` em `row` (ponto 16): no fim da fileira ou, com as duas cheias, no lugar da última. */
export function resurrectPlace<T extends PublicPlayer>(p: T, card: NumCard, row: RowName, config: RulesConfig): T {
  const cards = row === 'ATK' ? p.attackRow : p.defenseRow;
  const next = resurrectionRows(config, p)[row].kind === 'REPLACE' ? [...cards.slice(0, -1), card] : [...cards, card];
  return row === 'ATK' ? { ...p, attackRow: next } : { ...p, defenseRow: next };
}

const rowsSum = (p: PublicPlayer): number => [...p.attackRow, ...p.defenseRow].reduce((sum, c) => sum + c.value, 0);

/**
 * O que uma Ressurreição muda para quem a usa: a avaliação de mesa e, para desempatar, a soma das duas fileiras (a troca que tira um 10
 * para pôr um 2 pode não mexer na avaliação, mas perde valor).
 */
export function resurrectionGain(view: PlayerView, action: Extract<Action, { type: 'RESURRECT' }>): [board: number, sum: number] {
  const card = view.graveyard.find((c) => c.id === action.cardId);
  return card?.kind === 'NUM' ? placeGain(view, card, action.row) : [-Infinity, -Infinity];
}

/** O mesmo, para uma numérica que não vem do cemitério (a da Compra extra). */
export function placeGain(view: PlayerView, card: NumCard, row: RowName): [board: number, sum: number] {
  const after = resurrectPlace(view.self, card, row, view.config);
  return [boardScore(after, view.opponent) - boardScore(view.self, view.opponent), rowsSum(after) - rowsSum(view.self)];
}

/** Com a fileira `row` vazia (efeito de uma Devastação). */
export function emptied<T extends PublicPlayer>(p: T, row: 'ATK' | 'DEF'): T {
  return row === 'ATK' ? { ...p, attackRow: [] } : { ...p, defenseRow: [] };
}

/** Sem o card `id` nos buffs e na Guarda (efeito de uma Armadilha ou Sacrifício). */
export function without<T extends PublicPlayer>(p: T, id: string): T {
  const keep = (cards: SpecialCard[]) => cards.filter((c) => c.id !== id);
  return { ...p, attackBuffs: keep(p.attackBuffs), defenseBuffs: keep(p.defenseBuffs), guard: keep(p.guard) };
}

export const count = (hand: SpecialCard[], kind: SpecialCard['kind']): number => hand.filter((c) => c.kind === kind).length;

/** A mão tem um Reflect (K + J + Q, com Selvagens no papel de J/Q) para responder a um ataque? */
export function canHoldReflect(view: PlayerView): boolean {
  const hand = view.self.hand;
  const [k, j, q, w] = [count(hand, 'K'), count(hand, 'J'), count(hand, 'Q'), count(hand, 'WILD')];
  return k > 0 && j + w > 0 && q + w > 0 && j + q + w >= 2;
}

/** Quantos Selvagens a jogada gasta: desempate para guardar o Selvagem, que é mais flexível. */
export function wildsUsed(action: Action, hand: SpecialCard[]): number {
  const ids = Object.values(action).flat().filter((v): v is string => typeof v === 'string');
  return hand.filter((c) => c.kind === 'WILD' && ids.includes(c.id)).length;
}

/** O melhor elemento por `score`; empates resolvidos por `pickTie`. */
export function best<T>(items: readonly T[], score: (item: T) => number, pickTie: (ties: T[]) => T): T {
  let top = -Infinity;
  let ties: T[] = [];
  for (const item of items) {
    const value = score(item);
    if (value > top) {
      top = value;
      ties = [item];
    } else if (value === top) {
      ties.push(item);
    }
  }
  return pickTie(ties);
}

export { attackBase, defenseBase };
