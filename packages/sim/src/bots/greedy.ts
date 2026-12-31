import { canReactivate, specialResurrectionChoices, type Action, type Card, type NumCard, type PlayerView, type ReactionTrigger, type SpecialCard } from '@coringa/engine';
import type { Rng } from '../rng.ts';
import {
  attackBase,
  best,
  boardScore,
  canHoldReflect,
  emptied,
  defenseBase,
  effectValue,
  hpDamage,
  net,
  reactivationValue,
  placeEquip,
  placeGain,
  reflectedDamage,
  resurrectionGain,
  stealValue,
  superStealValue,
  wildsUsed,
  without,
} from './eval.ts';
import type { Bot } from './types.ts';

/** Limiares das heurísticas (spec §3). Mudar um deles muda o bot, não a regra. */
export const GREEDY = {
  /** Dano refletido a partir do qual vale responder ao Reflect do oponente com outro Reflect. */
  reflectThreat: 10,
  /** Valor mínimo do alvo para gastar A na fase principal (abaixo disso, guarda para reação). */
  trapMain: 12,
  /** Valor mínimo de um Roubo (mesa + dano ou cura) para gastar A nele. */
  stealMain: 12,
  /** Valor mínimo de um Roubo S+ (`superStealValue`) para gastar 2 Ases nele: o dobro do `trapMain`. */
  superSteal: 24,
  /** Dano evitado mínimo para gastar A na reação a um ataque. */
  trapReaction: 10,
  /** Dano que o oponente levaria do próprio ataque, refletido, a partir do qual vale responder ao ataque com Reflect. */
  reflectAttack: 30,
  /** Quanto a Devastação precisa mexer na avaliação de mesa (a meu favor) para valer as 3 cartas. */
  devastation: 25,
  /**
   * A quantos K da Exódia o greedy passa a gastar o A num K da Guarda do oponente, na fase principal e na reação ao K jogado
   * (decisoes.md 2026-11-16 (4)): com o Roubo mais forte, ele gastava os A roubando e chegava ao terceiro K sem nenhum.
   */
  exodiaWatch: 2,
  /** O golpe que passa a entrar (ou que o escudo passa a segurar) a partir do qual vale gastar o J (ou a Q) a mais para reativar o Absoluto. */
  reactivate: 10,
  /** Valor mínimo (`effectValue`) para gastar o par em cada efeito: as duas cartas também valem separadas. */
  effects: { POISON: 100, DEATH: 110, SILENCE: 60, FREEZE: 40, PURIFY: 60 },
} as const;

type Of<T extends Action['type']> = Extract<Action, { type: T }>;
const ofType = <T extends Action['type']>(legal: Action[], type: T): Of<T>[] =>
  legal.filter((a): a is Of<T> => a.type === type);

/** Entre jogadas equivalentes, a que gasta menos Selvagens; depois, sorteio. */
function cheapest<A extends Action>(actions: A[], view: PlayerView, rng: Rng): A {
  return best(actions, (a) => -wildsUsed(a, view.self.hand), (ties) => rng.pick(ties));
}

function closing(legal: Action[]): Action {
  const end = legal.find((a) => a.type === 'DECLARE_ATTACK' || a.type === 'END_TURN');
  // Não mude este texto sem mudar `BOT_TEXT_MARK` em `packages/web/scripts/smoke.ts`: o smoke da web o usa para achar o bot no bundle.
  if (!end) throw new Error('fase principal sem DECLARE_ATTACK/END_TURN');
  return end;
}

/**
 * O que cada especial vale na mão, para o descarte do limite (CHOOSE, E3): sai primeiro o J ou o Q sem lugar (buffs no limite),
 * depois Q, J, A, Selvagem e K. A política decide o resultado da medição da CHOOSE e vai escrita no relatório.
 */
export function keepValue(view: PlayerView, kind: SpecialCard['kind']): number {
  const { self, config } = view;
  if (kind === 'J') return self.attackBuffs.length >= config.buffLimit ? 0 : 2;
  if (kind === 'Q') return self.defenseBuffs.length >= config.buffLimit ? 0 : 1;
  return { A: 3, WILD: 4, K: 5 }[kind];
}

/** Equipar: os destinos que maximizam a avaliação de mesa no próximo ataque; antes, o descarte do limite, se houver. */
function chooseEquip(view: PlayerView, legal: Action[], rng: Rng): Action {
  const discards = ofType(legal, 'DISCARD');
  if (discards.length > 0) {
    const kinds = new Map(view.self.hand.map((c) => [c.id, c.kind]));
    return best(discards, (a) => -a.cardIds.reduce((sum, id) => sum + keepValue(view, kinds.get(id)!), 0), (ties) => rng.pick(ties));
  }
  return best(
    mostSpecials(ofType(legal, 'EQUIP')),
    (a) => boardScore(placeEquip(view, a), view.opponent),
    (ties) => rng.pick(ties),
  );
}

/**
 * No Equipar do começo (regras 19, 25 e 26), o bot nunca deixa de equipar a especial que cabe: fica com as montagens de mais especiais e, entre
 * elas, com as de menos Selvagens (com um J na mão, o Selvagem não toma a vaga dele).
 */
export function mostSpecials<T extends Extract<Action, { type: 'EQUIP' }>>(options: T[]): T[] {
  const wilds = (a: T) => (a.specials ?? []).filter((special) => typeof special !== 'string').length;
  const most = Math.max(0, ...options.map((a) => a.specials?.length ?? 0));
  const full = options.filter((a) => (a.specials?.length ?? 0) === most);
  const fewest = Math.min(...full.map(wilds));
  return full.filter((a) => wilds(a) === fewest);
}

/** Escolha da ordem pela situação de vida: 1º com letal; senão, 1º só se estiver atrás. */
export function prefersFirst(view: PlayerView): boolean {
  const { self, opponent, config } = view;
  if (hpDamage(self, opponent, config.buffLimit) >= opponent.hp) return true;
  return self.hp < opponent.hp;
}

/**
 * Com Defender (regras 16, decisão do autor em 2026-12-08): defende só com o Ataque vazio ou quando o ataque não passaria a DEF do
 * oponente (o líquido bruto, sem descontar K, Reflect nem escudo); senão, ataca primeiro.
 */
export function prefersDefend(view: PlayerView): boolean {
  const { self, opponent } = view;
  return self.attackRow.length === 0 || net(self, opponent) === 0;
}

/** Valor de destruir um J/Q/K do oponente (A na maior ameaça). */
export function targetValue(view: PlayerView, targetId: string): number {
  const { self, opponent, config } = view;
  if (opponent.guard.some((c) => c.id === targetId)) {
    if (opponent.guard.length >= config.exodiaGuard - GREEDY.exodiaWatch) return 1000;
    return opponent.guard.length === 1 ? hpDamage(self, without(opponent, targetId), config.buffLimit) : 0;
  }
  if (opponent.attackBuffs.some((c) => c.id === targetId)) {
    return attackBase(opponent) + (opponent.attackBuffs.length >= config.buffLimit ? 100 : 0);
  }
  return defenseBase(opponent);
}

/**
 * A melhor Ressurreição (ponto 16): a de maior ganho na avaliação de mesa e, no empate, na soma das fileiras. Só vale se não piora: com
 * vaga, nunca piora (a de hoje, "sempre"); a troca da última, com as duas cheias, pode piorar, e aí o greedy guarda. Sem opção, `null`.
 */
function bestResurrection(view: PlayerView, legal: Action[], rng: Rng): Of<'RESURRECT'> | null {
  const options = ofType(legal, 'RESURRECT');
  if (options.length === 0) return null;
  const gains = new Map(options.map((a) => [a, resurrectionGain(view, a)]));
  // A soma muda no máximo ±20: multiplicar a mesa por 1000 dá a ordem lexicográfica (mesa, depois soma).
  const pick = best(options, (a) => gains.get(a)![0] * 1000 + gains.get(a)![1], (ties) => rng.pick(ties));
  const [board, sum] = gains.get(pick)!;
  return board > 0 || (board === 0 && sum >= 0) ? pick : null;
}

type SpecialChoice = Extract<Action, { type: 'RESURRECT_PLUS' }>['special'];

/** O ganho de usar uma especial (K, J, Q, A ou Selvagem em algum papel) agora: serve à Ressurreição S+ e ao Slot da Sorte. */
export function specialChoiceGain(view: PlayerView, cards: ReadonlyMap<string, Card>, choice: SpecialChoice): number {
  const card = cards.get(choice.cardId);
  const role = card?.kind === 'WILD' ? choice.wildAs : card?.kind;
  let gain = 0;
  if (role === 'K') gain += view.self.guard.length + 1 >= view.config.exodiaGuard ? 100_000 : 35;
  if (role === 'J' && view.self.attackBuffs.length < view.config.buffLimit) gain += attackBase(view.self) + 10;
  if (role === 'Q' && view.self.defenseBuffs.length < view.config.buffLimit) gain += defenseBase(view.self) + 10;
  if (choice.buffAction?.type === 'SACRIFICE') gain += targetValue(view, choice.buffAction.targetId);
  else if (choice.buffAction === undefined && (role === 'J' || role === 'Q') && canReactivate(view.config, view.self, role)) {
    // Descartar vale 0: reativar o Ataque Absoluto sem K nem escudo a romper perderia a cura, e por isso vale menos.
    gain += reactivationValue(view.self, view.opponent, role) || -1;
  }
  if (choice.aceAction?.type === 'TRAP') gain += targetValue(view, choice.aceAction.targetId);
  if (choice.aceAction?.type === 'STEAL') {
    gain += stealValue(view, { type: 'STEAL', cardId: choice.cardId, targetId: choice.aceAction.targetId, row: choice.aceAction.row });
  }
  return gain;
}

/** O Slot da Sorte: a especial sorteada já saiu do cemitério e é sempre usada; vale a escolha de maior ganho. */
function bestLuckSpecial(view: PlayerView, legal: Action[], card: SpecialCard, rng: Rng): Action {
  const options = ofType(legal, 'USE_LUCK_SPECIAL');
  if (options.length === 0) return rng.pick(legal);
  const cards = new Map<string, Card>([[card.id, card]]);
  return best(options, (a) => specialChoiceGain(view, cards, a.special), (ties) => rng.pick(ties));
}

/** A numérica da Compra extra: a fileira de maior ganho, como na Ressurreição (mesa e, no empate, a soma). */
function bestExtraRow(view: PlayerView, legal: Action[], card: NumCard, rng: Rng): Action {
  return best(
    ofType(legal, 'PLACE_EXTRA'),
    (a) => {
      const [board, sum] = placeGain(view, card, a.row);
      return board * 1000 + sum;
    },
    (ties) => rng.pick(ties),
  );
}

/** Avalia cada carta e destino uma vez antes de comparar as combinações legais. */
function bestMausoleum(view: PlayerView, legal: Action[], rng: Rng): Action | null {
  const options = legal.filter((action) => action.type === 'RESURRECT_PLUS' || action.type === 'FUSE_ACES');
  if (options.length === 0) return null;
  const cards = new Map([...view.graveyard, ...view.self.hand].map((card) => [card.id, card]));
  const numericGains = new Map<string, number>();
  const specialGains = new Map<string, number>();
  const specialGain = (choice: SpecialChoice): number => {
    const key = JSON.stringify(choice);
    const cached = specialGains.get(key);
    if (cached !== undefined) return cached;
    const gain = specialChoiceGain(view, cards, choice);
    specialGains.set(key, gain);
    return gain;
  };
  const score = (action: (typeof options)[number]): number => {
    if (action.type === 'FUSE_ACES') {
      // A especial vem na janela depois da fusão: vale a melhor que a pilha terá, inclusive um dos Ases gastos.
      const aces = action.aceIds.flatMap((id) => cards.get(id) ?? []);
      const later = specialResurrectionChoices([...view.graveyard, ...aces], view.opponent, view).map(specialGain);
      return (view.mausoleum?.permanentOwner === view.me ? -30 : 60) + Math.max(0, ...later);
    }
    let gain = specialGain(action.special);
    if (action.type === 'RESURRECT_PLUS' && action.numeric) {
      const key = action.numeric.cardId + action.numeric.row;
      let numericGain = numericGains.get(key);
      if (numericGain === undefined) {
        const [board, sum] = resurrectionGain(view, { type: 'RESURRECT', ...action.numeric });
        numericGain = board + sum;
        numericGains.set(key, numericGain);
      }
      gain += numericGain;
    }
    return gain;
  };
  const chosen = best(options, score, (ties) => rng.pick(ties));
  return score(chosen) > 0 ? chosen : null;
}

/** O efeito que mais passa do mínimo dele, se algum passa. Sem sorteio no empate: com os efeitos desligados, a partida é a de sempre. */
function bestEffect(view: PlayerView, legal: Action[]): Action | null {
  const casts = ofType(legal, 'CAST_EFFECT');
  if (casts.length === 0) return null;
  // Quem já vence neste ataque guarda o par.
  if (hpDamage(view.self, view.opponent, view.config.buffLimit) >= view.opponent.hp) return null;
  // O Ás do par também armaria a Armadilha ou roubaria: o efeito precisa valer isso a mais. O da Purificação não, porque ela é defesa.
  const ace = Math.max(
    0,
    ...ofType(legal, 'TRAP').map((a) => targetValue(view, a.targetId)),
    ...ofType(legal, 'STEAL').map((a) => stealValue(view, a)),
  );
  const over = (a: Of<'CAST_EFFECT'>) =>
    effectValue(view, a) - GREEDY.effects[a.effect] - (a.effect === 'POISON' || a.effect === 'FREEZE' ? ace : 0);
  const pick = best(casts, (a) => over(a) - wildsUsed(a, view.self.hand) / 2, (ties) => ties[0]);
  return over(pick) >= 0 ? pick : null;
}

function mainPhase(view: PlayerView, legal: Action[], rng: Rng): Action {
  const { self, opponent, config } = view;
  const kings = ofType(legal, 'PLAY_K');
  const allKings = kings.at(-1);
  // 1. Exódia: se os K da mão completam a Guarda, joga todos.
  if (allKings && self.guard.length + allKings.cardIds.length >= config.exodiaGuard) return allKings;
  const mausoleum = bestMausoleum(view, legal, rng);
  if (mausoleum) return mausoleum;
  // A Compra extra é sempre carta a mais: vem antes da Ressurreição, porque a numérica pode fechar uma quadra.
  const extra = legal.find((a) => a.type === 'EXTRA_DRAW');
  if (extra) return extra;
  // 2. Ressurreição, no lugar que mais melhora a mesa, se não a piora (no fim de uma fileira, sempre).
  const resurrection = bestResurrection(view, legal, rng);
  if (resurrection) return resurrection;
  // Os efeitos vêm antes das jogadas que gastam as mesmas cartas uma a uma.
  const effect = bestEffect(view, legal);
  if (effect) return effect;
  // 3. Devastação na fileira cuja perda mais muda a mesa a meu favor (o Reflect do oponente fica por conta dele).
  const devastations = ofType(legal, 'DEVASTATE');
  if (devastations.length > 0) {
    const gain = (a: Of<'DEVASTATE'>) => boardScore(self, emptied(opponent, a.row)) - boardScore(self, opponent);
    const pick = best(devastations, (a) => gain(a) - wildsUsed(a, self.hand) / 2, (ties) => rng.pick(ties));
    if (gain(pick) >= GREEDY.devastation) return pick;
  }
  // 4. O A na fase principal: Armadilha na maior ameaça ou Roubo, o que valer mais, se valer gastar o A agora.
  const traps = ofType(legal, 'TRAP');
  const steals = ofType(legal, 'STEAL');
  const trap = traps.length > 0 ? best(traps, (a) => targetValue(view, a.targetId) - wildsUsed(a, self.hand) / 2, (ties) => rng.pick(ties)) : null;
  const stolen = steals.length > 0 ? best(steals, (a) => stealValue(view, a) - wildsUsed(a, self.hand) / 2, (ties) => rng.pick(ties)) : null;
  const trapWorth = trap && targetValue(view, trap.targetId) >= GREEDY.trapMain ? targetValue(view, trap.targetId) : -Infinity;
  const stealWorth = stolen && stealValue(view, stolen) >= GREEDY.stealMain ? stealValue(view, stolen) : -Infinity;
  // O Roubo S+ gasta 2 Ases: entra só se valer o limiar e mais que a Armadilha e o Roubo.
  const supers = ofType(legal, 'SUPER_STEAL');
  const superPick = supers.length > 0 ? best(supers, (a) => superStealValue(view, a) - wildsUsed(a, self.hand) / 2, (ties) => rng.pick(ties)) : null;
  const superWorth = superPick ? superStealValue(view, superPick) : -Infinity;
  if (superPick && superWorth >= GREEDY.superSteal && superWorth > trapWorth && superWorth > stealWorth) return superPick;
  if (trap && trapWorth >= stealWorth && trapWorth > -Infinity) return trap;
  if (stolen && stealWorth > -Infinity) return stolen;
  // 5. Sacrifício quando o buff do oponente vale mais que o meu.
  const sacrifices = ofType(legal, 'SACRIFICE');
  const worth = sacrifices.filter((s) =>
    opponent.attackBuffs.some((c) => c.id === s.targetId)
      ? attackBase(opponent) > attackBase(self)
      : defenseBase(opponent) > defenseBase(self),
  );
  if (worth.length > 0) return cheapest(worth, view, rng);
  // 6. Guarda: joga os K, guardando um enquanto der para montar um Reflect (a resposta a um ataque).
  const playable = kings.length - (canHoldReflect(view) ? 1 : 0);
  if (playable > 0) return kings[playable - 1];
  // 7. Buffs onde há fileira para multiplicar.
  // Com os Bônus cheios, a carta a mais reativa o Absoluto (regras 27): só quando ele muda o golpe.
  const worthPlaying = (role: 'J' | 'Q') => !canReactivate(config, self, role) || reactivationValue(self, opponent, role) >= GREEDY.reactivate;
  const js = ofType(legal, 'PLAY_J');
  if (js.length > 0 && self.attackRow.length > 0 && worthPlaying('J')) return cheapest(js, view, rng);
  const qs = ofType(legal, 'PLAY_Q');
  if (qs.length > 0 && self.defenseRow.length > 0 && worthPlaying('Q')) return cheapest(qs, view, rng);
  return closing(legal);
}

function reaction(view: PlayerView, legal: Action[], trigger: ReactionTrigger, rng: Rng): Action {
  const { self, opponent, config } = view;
  const pass: Action = { type: 'PASS' };
  const devastation = view.phase.kind === 'REACTION' ? view.phase.devastation : undefined;
  /** O quanto a minha mesa piora se eu perder a fileira `row` (Devastação). */
  const rowLoss = (row: 'ATK' | 'DEF') => boardScore(self, opponent) - boardScore(emptied(self, row), opponent);
  if (trigger === 'DEVASTATION') {
    const reflects = ofType(legal, 'REFLECT');
    if (!devastation || reflects.length === 0 || rowLoss(devastation.row) < GREEDY.reflectThreat) return pass;
    return cheapest(reflects, view, rng);
  }
  if (trigger === 'REFLECT_PLAYED') {
    // Fui refletido: outro Reflect anula os dois quando o golpe que volta doeria (ou a fileira que eu perderia valia).
    const back = devastation ? rowLoss(devastation.row) : reflectedDamage(self, config);
    if (back < GREEDY.reflectThreat && back < self.hp) return pass;
    const cancels = ofType(legal, 'CANCEL_REFLECT');
    return cancels.length > 0 ? cheapest(cancels, view, rng) : pass;
  }
  // Contra um ataque, o Reflect vem antes da Armadilha: tirar um J do atacante diminuiria o que volta para ele.
  const reflects = ofType(legal, 'REFLECT');
  if (trigger === 'ATTACK' && reflects.length > 0) {
    const lethal = hpDamage(opponent, self, config.buffLimit) >= self.hp;
    if (reflectedDamage(opponent, config) >= GREEDY.reflectAttack || lethal) return cheapest(reflects, view, rng);
  }
  const traps = ofType(legal, 'TRAP');
  if (traps.length === 0) return pass;
  if (trigger === 'K_PLAYED') {
    // Contra a Exódia, só o K adianta: com as regras 17 a lista traz também J e Q, que o greedy ignora aqui.
    const onGuard = traps.filter((a) => opponent.guard.some((k) => k.id === a.targetId));
    const watch = opponent.guard.length >= config.exodiaGuard - GREEDY.exodiaWatch;
    return watch && onGuard.length > 0 ? cheapest(onGuard, view, rng) : pass;
  }
  // ATTACK: a Armadilha que mais reduz o dano que vou levar.
  const incoming = hpDamage(opponent, self, config.buffLimit);
  const after = (a: Of<'TRAP'>) => hpDamage(without(opponent, a.targetId), self, config.buffLimit);
  const trap = best(traps, (a) => incoming - after(a) - wildsUsed(a, self.hand) / 2, (ties) => rng.pick(ties));
  const saved = incoming - after(trap);
  const savesLife = incoming >= self.hp && after(trap) < self.hp;
  return saved >= GREEDY.trapReaction || savesLife ? trap : pass;
}

export const greedyBot: Bot = (view, legal, rng) => {
  const phase = view.phase;
  switch (phase.kind) {
    case 'EQUIP':
      return chooseEquip(view, legal, rng);
    case 'RESURRECTION':
      // A janela da Ressurreição (ponto 16): a mesma escolha da fase principal; sem uma que não piore, guarda.
      return bestMausoleum(view, legal, rng) ?? bestResurrection(view, legal, rng) ?? { type: 'PASS' };
    case 'EXTRA_DRAW':
      return { type: 'EXTRA_DRAW' };
    case 'ORDER_CHOICE':
      if (legal.some((a) => a.type === 'DEFEND')) return prefersDefend(view) ? { type: 'DEFEND' } : { type: 'CHOOSE_ORDER', first: true };
      return { type: 'CHOOSE_ORDER', first: prefersFirst(view) };
    case 'ATTACK_MAIN':
      return mainPhase(view, legal, rng);
    case 'REACTION':
      return reaction(view, legal, phase.trigger, rng);
    case 'LUCK_SLOT':
      return phase.card.kind === 'NUM' ? bestExtraRow(view, legal, phase.card, rng) : bestLuckSpecial(view, legal, phase.card, rng);
    case 'GAME_OVER':
      throw new Error('bot chamado depois do fim da partida');
  }
};
