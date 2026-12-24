// O placar no tempo do golpe (spec 2026-12-23-cinco-melhorias §3). O `state` que traz o golpe já traz a rodada seguinte e as fileiras sem as
// cartas gastas; enquanto as batidas tocam, a placa do meio e os totais mostram os números que fizeram a conta. Puro: sem React nem DOM. O leitor
// de tela segue com a `view`.
import type { GameEvent, PlayerId, PlayerView, RowName } from '@coringa/engine';
import type { Beat } from './timeline.ts';

/** Se um total espera (`hold`), conta até o novo (`count`, em `ms`) ou já é o da `view` (`idle`). */
export type CountPhase = 'idle' | 'hold' | 'count';

type Blow = Extract<GameEvent, { type: 'DamageDealt' }>;

export interface TotalsClock {
  phase: CountPhase;
  ms: number;
  /** O golpe cuja conta os totais mostram agora: o Ataque de quem bate e a Defesa de quem apanha. */
  blow: Blow | null;
}

export const IDLE_TOTALS: TotalsClock = { phase: 'idle', ms: 0, blow: null };

/**
 * Os totais das fileiras na batida `index`, com o dano em `damageIndex` (`damageBeatIndex`). No golpe, também no do Ataque Absoluto, eles param
 * nos números da conta até ele acabar (é o que explica o dano), e contam até os novos enquanto as cartas gastas saem. No Roubo, no Reflect e na
 * cura, contam na batida deles.
 */
export function totalsAt(beats: readonly Beat[], index: number, damageIndex: number): TotalsClock {
  const damage = beats[damageIndex];
  if (damage === undefined) return IDLE_TOTALS;
  if (damage.event.type !== 'DamageDealt') return index < damageIndex ? { ...IDLE_TOTALS, phase: 'hold' } : index === damageIndex ? { ...IDLE_TOTALS, phase: 'count', ms: damage.durationMs } : IDLE_TOTALS;
  if (index <= damageIndex) return { phase: 'hold', ms: 0, blow: damage.event };
  // As saídas são seguidas: a contagem começa na primeira e acaba com a última.
  const after = beats.slice(damageIndex + 1);
  const stays = after.findIndex(({ event }) => event.type !== 'CardsRemovedFromRow');
  const exits = stays === -1 ? after : after.slice(0, stays);
  return index <= damageIndex + exits.length ? { phase: 'count', ms: exits.reduce((sum, beat) => sum + beat.durationMs, 0), blow: null } : IDLE_TOTALS;
}

/** O total que a conta do golpe usou nesta fileira, ou `null` se ela não entra na conta. */
export const accountOf = (blow: Blow | null, player: PlayerId, row: RowName): number | null =>
  blow === null ? null : row === 'ATK' && player === blow.attacker ? blow.attack : row === 'DEF' && player === blow.defender ? blow.defense : null;

/** Os lances que mexem na vida ou acabam a partida: a placa não conta o fim deles antes da hora. */
const DECISIVE: ReadonlySet<GameEvent['type']> = new Set<GameEvent['type']>(['DamageDealt', 'ReflectTriggered', 'StealDamage', 'Exodia']);

/**
 * A mesa que a placa do meio mostra na batida `index` (a rodada, a fase e o dano da rodada), ou `null` para a `view`. Até o golpe acabar
 * (ou o Reflect, o Roubo, o Juízo Final), a rodada dele, sem o dano dele; depois, com ele, até a faixa "Rodada N" trazer a rodada nova.
 */
export function plateAt(beats: readonly Beat[], index: number, before: PlayerView, view: PlayerView): PlayerView | null {
  if (view.round < before.round) return null;
  const blowing = index <= beats.findLastIndex(({ event }) => DECISIVE.has(event.type));
  const waiting = view.round > before.round && index < beats.findLastIndex(({ event }) => event.type === 'RoundStarted');
  if (!blowing && !waiting) return null;
  const { round, roundKind } = before;
  // O dano final da rodada que acabou é o da decisão da iniciativa.
  const scored = (id: PlayerId, was: number): number => (blowing ? was : (view.lastInitiative?.damage[id] ?? was));
  return {
    ...view,
    round,
    roundKind,
    phase: roundKind === 'ATTACK' ? { kind: 'ATTACK_MAIN', player: before.initiative } : before.phase,
    self: { ...view.self, damageThisRound: scored(view.self.id, before.self.damageThisRound) },
    opponent: { ...view.opponent, damageThisRound: scored(view.opponent.id, before.opponent.damageThisRound) },
  };
}
