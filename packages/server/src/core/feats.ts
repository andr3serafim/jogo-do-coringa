/**
 * Os feitos de cada um na partida (progressão §12.3), contados a cada passo a partir dos eventos do motor, e o golpe final. O que não for
 * contado aqui não terá volta: na dúvida entre dois sentidos, há dois contadores.
 */
import type { EffectName, GameEvent, GameResult, GameState } from '@coringa/engine';
import type { FinalBlow } from '@coringa/protocol';
import type { SeatId } from './types.ts';

export interface Feats {
  quads: number;
  /** Numéricas roubadas. */
  steals: number;
  /** Roubos S+. */
  buffSteals: number;
  traps: number;
  sacrifices: number;
  /** Ataques devolvidos por Reflect, e o dano deles. */
  reflects: number;
  reflectedDamage: number;
  /** Fileiras do oponente que a minha Devastação esvaziou. */
  devastations: number;
  /** Fileiras do oponente que a Devastação dele esvaziou, porque a devolvi. */
  reflectedDevastations: number;
  /** Também os que o oponente devolveu. */
  absoluteAttacks: number;
  absoluteDefenses: number;
  resurrections: number;
  /** Só as que entraram na mesa ou foram usadas: a que voltou ao cemitério não conta. */
  specialResurrections: number;
  mausoleums: number;
  /** Slots da Sorte que deram carta. */
  luckSlots: number;
  extraDrawsEarned: number;
  extraDraws: number;
  /** Os efeitos lançados (regras 28), um contador para cada: Veneno, Morte, Silêncio, Congelamento e Purificação. */
  poisons: number;
  deaths: number;
  silences: number;
  freezes: number;
  purifications: number;
  /** A menor vida e a maior desvantagem, medidas depois de cada passo. Abaixo de zero vale zero. */
  lowestHp: number;
  largestDeficit: number;
}

export type SeatFeats = Record<SeatId, Feats>;

export type { FinalBlow };

export function emptyFeats(hp: number): Feats {
  return {
    quads: 0,
    steals: 0,
    buffSteals: 0,
    traps: 0,
    sacrifices: 0,
    reflects: 0,
    reflectedDamage: 0,
    devastations: 0,
    reflectedDevastations: 0,
    absoluteAttacks: 0,
    absoluteDefenses: 0,
    resurrections: 0,
    specialResurrections: 0,
    mausoleums: 0,
    luckSlots: 0,
    extraDrawsEarned: 0,
    extraDraws: 0,
    poisons: 0,
    deaths: 0,
    silences: 0,
    freezes: 0,
    purifications: 0,
    lowestHp: hp,
    largestDeficit: 0,
  };
}

/** Os eventos que valem um para `player`. */
const COUNTERS = {
  QuadFormed: 'quads',
  CardStolen: 'steals',
  BuffStolen: 'buffSteals',
  TrapUsed: 'traps',
  Sacrificed: 'sacrifices',
  AbsoluteAttack: 'absoluteAttacks',
  AbsoluteDefenseStarted: 'absoluteDefenses',
  Resurrected: 'resurrections',
  MausoleumActivated: 'mausoleums',
  LuckSlotDrawn: 'luckSlots',
  ExtraDrawEarned: 'extraDrawsEarned',
  ExtraDrawn: 'extraDraws',
} as const satisfies Partial<Record<GameEvent['type'], keyof Feats>>;

/** O contador de cada efeito lançado. */
const CASTS = {
  POISON: 'poisons',
  DEATH: 'deaths',
  SILENCE: 'silences',
  FREEZE: 'freezes',
  PURIFY: 'purifications',
} as const satisfies Record<EffectName, keyof Feats>;

const isCounter = (event: GameEvent): event is Extract<GameEvent, { type: keyof typeof COUNTERS }> => event.type in COUNTERS;

function countEvent(feats: SeatFeats, event: GameEvent): void {
  switch (event.type) {
    case 'ReflectTriggered': {
      const mine = feats[event.owner as SeatId];
      mine.reflects += 1;
      mine.reflectedDamage += event.damage;
      return;
    }
    case 'RowDevastated': {
      // `player` é quem perdeu a fileira: o feito é do outro.
      const mine = feats[event.player === 'p1' ? 'p2' : 'p1'];
      mine[event.reflected ? 'reflectedDevastations' : 'devastations'] += 1;
      return;
    }
    case 'SpecialResurrected':
      if (event.outcome !== 'RETURNED') feats[event.player as SeatId].specialResurrections += 1;
      return;
    case 'EffectCast':
      feats[event.player as SeatId][CASTS[event.effect]] += 1;
      return;
    default:
      if (isCounter(event)) feats[event.player as SeatId][COUNTERS[event.type]] += 1;
  }
}

/** Soma um passo: os eventos dele e a vida em que ele deixou os dois. */
export function countFeats(feats: SeatFeats, events: readonly GameEvent[], state: GameState): void {
  for (const event of events) countEvent(feats, event);
  const [one, two] = state.players.map((player) => Math.max(0, player.hp)) as [number, number];
  for (const [mine, hp, rival] of [[feats.p1, one, two], [feats.p2, two, one]] as const) {
    mine.lowestHp = Math.min(mine.lowestHp, hp);
    mine.largestDeficit = Math.max(mine.largestDeficit, rival - hp);
  }
}

/** Como a partida foi vencida, pelos eventos do último passo; `null` se ninguém levou golpe (desistência ou W.O.). */
export function finalBlowOf(result: GameResult, events: readonly GameEvent[]): FinalBlow | null {
  if (result.reason === 'EXODIA') return 'EXODIA';
  if (result.reason !== 'HP') return null;
  const has = (type: GameEvent['type']): boolean => events.some((event) => event.type === type);
  // O Ataque Absoluto sai nos eventos também quando o Reflect o devolve.
  if (has('ReflectTriggered')) return 'REFLECT';
  return has('AbsoluteAttack') ? 'ABSOLUTE_ATTACK' : 'ATTACK';
}
