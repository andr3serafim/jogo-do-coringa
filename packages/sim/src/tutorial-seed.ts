/**
 * A semente do tutorial (`/tutorial`): uma partida de treino de verdade, numa semente em que as especiais caem cedo na mão do
 * jogador. Este arquivo roda no navegador (a web importa `TUTORIAL_SEED` por `@coringa/sim/tutorial`): nada de `node:*`.
 *
 * A distribuição é calculada, não jogada: o monte é fixo pela semente e o motor reparte `cardsPerEquip` cartas por Equipar,
 * uma a uma, a começar por quem tem a iniciativa. Os dois primeiros Equipares não têm ataque no meio (ciclo Equipar, Equipar,
 * Ataque, Equipar, …), então a iniciativa deles é a da criação e só depende da semente. O 3º vem depois do ataque da rodada 3,
 * e quem faz mais dano ali toma a iniciativa: de que lado do monte p1 recebe as cartas do 3º Equipar depende de como se joga.
 * Por isso o 3º Equipar só conta um especial que chega com qualquer das duas iniciativas. Sem reembaralhar (98 cartas, 24
 * compradas até o 3º Equipar), é só o Equipar que compra do monte.
 *
 * Com o limite de 4 especiais na mão (BURN, autor em 2026-10-31), a previsão "sem ter jogado nada" é exata até o 2º Equipar (não
 * há jogada antes do ataque da rodada 3), mas pessimista no 3º: o jogador pode ter aberto espaço na rodada 3. Por isso o critério
 * pede tudo até o 2º Equipar, sem nenhuma queimada.
 */
import { type Card, createGame, DEFAULT_CONFIG, type PlayerId, type SpecialKind } from '@coringa/engine';

/** Os dois assentos do treino: o mesmo par que a `LocalRoom` da web usa (`p1` é o jogador, `p2` o bot). */
const ME: PlayerId = 'p1';
const BOT: PlayerId = 'p2';

/** Até que Equipar a procura olha. */
export const TUTORIAL_EQUIPS = 3;

/** Equipar 1 a `TUTORIAL_EQUIPS`. */
type EquipNo = 1 | 2 | 3;

/**
 * Em que Equipar o jogador `p1` recebe pela primeira vez cada especial (e em que Equipar já tem um Reflect na mão, sem ter
 * jogado nada). `null`: não chega até o 3º Equipar, ou não chega com certeza (o 3º só conta se vale nas duas iniciativas).
 */
export interface TutorialDeal {
  firstEquipWithSpecial: Record<SpecialKind, number | null>;
  /** K + J + Q, com o Selvagem no lugar do J, do Q ou dos dois (como o motor aceita). */
  reflectByEquip: number | null;
  /** Quantas especiais de `p1` vão ao cemitério até o 2º Equipar: pela BURN (o limite da mão) ou pelo corte da iniciativa (regra 9). */
  burnedByEquip2: number;
  /** Quantas numéricas `p1` recebe no 1º Equipar: sem nenhuma, o Equipar dele sai sozinho e a dica 1 não aparece. */
  numericsInEquip1: number;
  /** `p1` começa com a iniciativa: na rodada 3 é ele quem escolhe a ordem (a dica 3). */
  initiativeIsMine: boolean;
}

const SPECIALS: readonly SpecialKind[] = ['J', 'Q', 'K', 'A', 'WILD'];

/** A mão tem um Reflect: um K, e o J e o Q, com o Selvagem cobrindo o que falta. */
function hasReflect(hand: readonly SpecialKind[]): boolean {
  const count = (kind: SpecialKind): number => hand.filter((k) => k === kind).length;
  const missing = (count('J') > 0 ? 0 : 1) + (count('Q') > 0 ? 0 : 1);
  return count('K') > 0 && missing <= count('WILD');
}

/** A `n`-ésima semente candidata, na ordem da procura (`pnpm sim:tutorial`). */
export function tutorialSeedAt(index: number): string {
  return `tutorial-${index}`;
}

/** O monte e a iniciativa da partida de treino (rodada 1 já distribuída). */
function startOfGame(seed: string): {
  equip1: SpecialKind[];
  /** As especiais de `p1` cortadas no 1º Equipar (regra 9): só com a iniciativa dele; a mão começa vazia, então não há queimada. */
  cut1: number;
  numerics1: number;
  deck: readonly Card[];
  initiative: PlayerId;
  perEquip: number;
} {
  const created = createGame(DEFAULT_CONFIG, seed, [ME, BOT]);
  if (!created.ok) throw new Error(`configuração inválida: ${created.error.message}`);
  const state = created.state;
  const me = state.players.find((p) => p.id === ME);
  if (!me) throw new Error('o jogador p1 não está na partida');
  return {
    equip1: me.hand.map((card) => card.kind),
    cut1: state.initiative === ME ? state.graveyard.length : 0,
    numerics1: me.pending.length,
    deck: state.deck,
    initiative: state.initiative,
    perEquip: state.config.cardsPerEquip,
  };
}

/**
 * Os especiais que `p1` tem na mão (ordenados por nome) depois do Equipar `equip`, sem ter jogado nenhum. `equip3Holder` é quem
 * tem a iniciativa quando o 3º Equipar é distribuído; nos dois primeiros ela é a da criação e o argumento não conta.
 */
export function tutorialHand(seed: string, equip: EquipNo, equip3Holder: PlayerId): SpecialKind[] {
  return dealt(seed, equip, equip3Holder).hand;
}

/**
 * Uma distribuição de `p1`, como o motor (`startEquipRound`): `block` são as especiais que ele recebe, na ordem. Com `capped` (ele tem a
 * iniciativa e vale a regra 9), o segundo J e a segunda Q vão ao cemitério; o contador sobe também para a J ou a Q que a queimada leva. Com
 * `max`, a especial que chegaria com a mão já tendo `max` vai ao cemitério (a BURN). `burned` soma os dois.
 */
export function keepFromBlock(
  hand: readonly SpecialKind[],
  block: readonly SpecialKind[],
  capped: boolean,
  max: number | null,
): { hand: SpecialKind[]; burned: number } {
  const kept: SpecialKind[] = [...hand];
  const seen = { J: 0, Q: 0 };
  let burned = 0;
  for (const kind of block) {
    if (capped && (kind === 'J' || kind === 'Q') && seen[kind]++ >= 1) burned += 1;
    else if (max !== null && kept.length >= max) burned += 1;
    else kept.push(kind);
  }
  return { hand: kept, burned };
}

/** A mão de `tutorialHand` e quantas especiais foram ao cemitério no caminho (a BURN e o corte da iniciativa). */
function dealt(seed: string, equip: EquipNo, equip3Holder: PlayerId): { hand: SpecialKind[]; burned: number } {
  const { equip1, cut1, deck, initiative, perEquip } = startOfGame(seed);
  const limit = DEFAULT_CONFIG.specialLimit;
  // A previsão conhece só a BURN, a forma do padrão: as outras mudam a compra (FEWER) ou o que fica na mão (CHOOSE).
  if (limit && limit.penalty !== 'BURN') throw new Error(`a previsão da mão do tutorial não conhece a penalidade ${limit.penalty}`);
  let hand: SpecialKind[] = [...equip1];
  let burned = cut1;
  for (let n = 2; n <= equip; n += 1) {
    const holder = n >= 3 ? equip3Holder : initiative;
    // Quem tem a iniciativa compra primeiro: as posições pares do bloco são dela, as ímpares do outro.
    const mine = holder === ME ? 0 : 1;
    const block = deck
      .slice((n - 2) * 2 * perEquip, (n - 1) * 2 * perEquip)
      .filter((card, i) => i % 2 === mine && card.kind !== 'NUM')
      .map((card) => card.kind as SpecialKind);
    const capped = holder === ME && DEFAULT_CONFIG.initiativeFaceCap === true;
    const next = keepFromBlock(hand, block, capped, limit ? limit.max : null);
    hand = next.hand;
    burned += next.burned;
  }
  return { hand: hand.sort(), burned };
}

/** A primeira vez (Equipar) em que `ok` vale em todas as iniciativas possíveis do 3º Equipar; `null` se não vale até lá. */
function firstEquipWhere(seed: string, ok: (hand: readonly SpecialKind[]) => boolean): number | null {
  for (let equip = 1; equip <= TUTORIAL_EQUIPS; equip += 1) {
    const holders: PlayerId[] = equip >= 3 ? [ME, BOT] : [ME];
    if (holders.every((holder) => ok(tutorialHand(seed, equip as EquipNo, holder)))) return equip;
  }
  return null;
}

export function tutorialDeal(seed: string): TutorialDeal {
  const firstEquipWithSpecial = {} as Record<SpecialKind, number | null>;
  for (const kind of SPECIALS) firstEquipWithSpecial[kind] = firstEquipWhere(seed, (hand) => hand.includes(kind));
  return {
    firstEquipWithSpecial,
    reflectByEquip: firstEquipWhere(seed, hasReflect),
    // Até o 2º Equipar a iniciativa é a da criação: o `holder` não conta.
    burnedByEquip2: dealt(seed, 2, ME).burned,
    numericsInEquip1: startOfGame(seed).numerics1,
    initiativeIsMine: startOfGame(seed).initiative === ME,
  };
}

/**
 * A iniciativa com o jogador (a dica 3 é a escolha da ordem), ao menos uma numérica no 1º Equipar (a dica 1 é a do Equipar) e,
 * até o 2º Equipar, sem nenhuma queimada: o K, o A, o Selvagem e um J ou um Q (a mão cheia de 4, com o Reflect pelo Selvagem).
 * Cobre as dicas dos bônus, da Armadilha, do Selvagem e do Reflect antes do primeiro ataque.
 */
export function meetsTutorialCriterion(result: TutorialDeal): boolean {
  const first = result.firstEquipWithSpecial;
  const by = (equip: number | null, limit: number): boolean => equip !== null && equip <= limit;
  return (
    result.initiativeIsMine &&
    result.numericsInEquip1 >= 1 &&
    result.burnedByEquip2 === 0 &&
    by(first.K, 2) &&
    by(first.A, 2) &&
    by(first.WILD, 2) &&
    (by(first.J, 2) || by(first.Q, 2)) &&
    by(result.reflectByEquip, 2)
  );
}

/** A semente do tutorial: a de menor índice na ordem de `tutorialSeedAt` que cumpre `meetsTutorialCriterion` (`pnpm sim:tutorial`). */
export const TUTORIAL_SEED = 'tutorial-381';
