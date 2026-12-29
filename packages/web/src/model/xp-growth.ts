// A barra de XP que cresce no fim da partida (progressão, §3.6), pura: de onde ela sai, aonde chega e o que mostra em cada instante. Só desenho: os
// números das pontas são sempre os do banco.
import { levelStart, type GameXp } from './game-xp.ts';
import type { Progress, XpGame } from './progress.ts';

/** Quanto de um nível já foi. */
export interface LevelFill {
  have: number;
  need: number;
}

/** Os instantes, em ms: a barra espera o carimbo do resultado assentar, enche e, ao subir de nível, para cheia um pouco antes da comemoração. */
export const XP_GROWTH = { waitMs: 700, fillMs: 1_100, fullMs: 250 } as const;

/** A comemoração do nível novo, em ms do começo dela: a insígnia de antes treme, bate (e vira a nova) e a cena sai. */
export const LEVEL_UP = { hitMs: 750, leaveMs: 2_700, totalMs: 2_950 } as const;

/** `charge`: a insígnia de antes, tremendo; `hit`: a nova; `leave`: a cena sai. */
export type LevelUpPhase = 'charge' | 'hit' | 'leave';

export interface XpGrowth extends LevelFill {
  from: number;
  /** O nível que terminou de encher; `null` se ela não subiu, ou se não se sabe como ele estava: aí só o novo enche. */
  before: LevelFill | null;
  /** Subiu de nível: há comemoração. */
  up: boolean;
}

/** O que o painel mostra num instante. `old`: ainda é o nível de antes; `filling`: a barra está subindo agora. */
export interface XpGrowthStep extends LevelFill {
  from: number;
  old: boolean;
  filling: boolean;
  scene: LevelUpPhase | null;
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
  return { from: Math.max(0, levelStart(line, have, need) ?? have), have, need, before, up: line.levelAfter > line.levelBefore };
}

const ease = (t: number): number => t * t * (3 - 2 * t);

const between = (from: number, to: number, ms: number): number => Math.round(from + (to - from) * ease(Math.min(Math.max(ms / XP_GROWTH.fillMs, 0), 1)));

/** Quando a comemoração começa; sem saber como o nível de antes estava, logo depois da espera. */
const sceneStart = ({ before }: XpGrowth): number => XP_GROWTH.waitMs + (before === null ? 0 : XP_GROWTH.fillMs + XP_GROWTH.fullMs);

/** Onde o relógio vai parar se a pessoa pula a comemoração: a saída dela. */
export const skipTo = (growth: XpGrowth): number => sceneStart(growth) + LEVEL_UP.leaveMs;

/**
 * Ao subir de nível: a comemoração ainda vem, ou está na tela. `old` não basta: sem saber como o nível de antes estava, o novo aparece logo, e a cena
 * só começa depois da espera.
 */
export const partyAhead = (step: XpGrowthStep | null): boolean =>
  step !== null && (step.old || step.scene !== null || !(step.filling || step.done));

export function growthAt(growth: XpGrowth, ms: number): XpGrowthStep {
  const { from, have, need, before, up } = growth;
  const { waitMs, fillMs } = XP_GROWTH;
  const scene = ms - sceneStart(growth);
  const phase = !up || scene < 0 || scene >= LEVEL_UP.totalMs ? null : scene < LEVEL_UP.hitMs ? 'charge' : scene < LEVEL_UP.leaveMs ? 'hit' : 'leave';
  if (before !== null && scene < LEVEL_UP.hitMs) {
    const filling = ms > waitMs && ms < waitMs + fillMs;
    return { from: before.have, have: between(before.have, before.need, ms - waitMs), need: before.need, old: true, filling, scene: phase, done: false };
  }
  const start = up ? sceneStart(growth) + LEVEL_UP.totalMs : waitMs;
  const filling = ms > start && ms < start + fillMs;
  return { from, have: between(from, have, ms - start), need, old: false, filling, scene: phase, done: ms >= start + fillMs };
}
