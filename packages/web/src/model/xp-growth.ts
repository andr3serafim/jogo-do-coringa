// A barra de XP que cresce no fim da partida (progressão, §3.6), pura: de onde ela sai, aonde chega e o que mostra em cada instante. Só desenho: os
// números das pontas são sempre os do banco.
import { levelStart, type GameXp } from './game-xp.ts';
import type { Progress, XpGame } from './progress.ts';

/** Quanto de um nível já foi. */
export interface LevelFill {
  have: number;
  need: number;
}

/** Os instantes, em ms: a barra espera o carimbo do resultado assentar, enche e, ao subir de nível, para cheia um pouco antes do nível novo. */
export const XP_GROWTH = { waitMs: 700, fillMs: 1_100, fullMs: 300 } as const;

export interface XpGrowth extends LevelFill {
  from: number;
  /** O nível que terminou de encher; `null` se ela não subiu, ou se não se sabe como ele estava: aí só o novo enche. */
  before: LevelFill | null;
}

/** O que a barra mostra num instante. `old`: ainda é a do nível de antes. */
export interface XpGrowthStep extends LevelFill {
  from: number;
  old: boolean;
  done: boolean;
}

/**
 * O nível como estava antes da partida, pela última resposta do banco antes dela (`known`). Só vale se a conta fecha com a de agora: outra partida,
 * num aparelho ao lado, pode ter entrado no meio.
 */
export function levelBeforeGame({ xp, levelBefore, levelAfter }: XpGame, now: Progress, known: Progress | null): LevelFill | null {
  const fits = known !== null && levelAfter > levelBefore && known.level === levelBefore && known.xp + xp === now.xp;
  return fits ? { have: known.have, need: known.need } : null;
}

/** O crescimento da partida; `null` se nada entrou. */
export function growthOf(xp: GameXp): XpGrowth | null {
  if (xp.kind !== 'line' || xp.line.xp <= 0) return null;
  const { line, have, need, before } = xp;
  return { from: Math.max(0, levelStart(line, have, need) ?? have), have, need, before };
}

const ease = (t: number): number => t * t * (3 - 2 * t);

const between = (from: number, to: number, ms: number): number => Math.round(from + (to - from) * ease(Math.min(Math.max(ms / XP_GROWTH.fillMs, 0), 1)));

export function growthAt({ from, have, need, before }: XpGrowth, ms: number): XpGrowthStep {
  const { waitMs, fillMs, fullMs } = XP_GROWTH;
  const start = before === null ? waitMs : waitMs + fillMs + fullMs;
  if (before !== null && ms < start) return { from: before.have, have: between(before.have, before.need, ms - waitMs), need: before.need, old: true, done: false };
  return { from, have: between(from, have, ms - start), need, old: false, done: ms >= start + fillMs };
}
