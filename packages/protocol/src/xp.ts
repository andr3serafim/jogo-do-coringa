import type { PlayerId } from '@coringa/engine';
import type { FinalBlow, Outcome } from './messages.ts';

/** Quanto vale cada fim de partida (`GET /api/xp`). Os números moram no banco: mudam sem deploy. */
export interface XpTable {
  /** Vitória por ataque comum. */
  win: number;
  /** Por Ataque Absoluto ou por Reflect. */
  special: number;
  /** Pelo Ataque Final (Exodia). */
  final: number;
  loss: number;
}

const WINS: Record<FinalBlow, keyof XpTable> = { ATTACK: 'win', ABSOLUTE_ATTACK: 'special', REFLECT: 'special', EXODIA: 'final' };

/** O XP que `me` teria nesta partida, para dizer ao convidado; `null` se ela não acabou no jogo: aí, quem decide é o banco, pelo que já se jogou. */
export function worthOf(table: XpTable, outcome: Outcome, me: PlayerId): number | null {
  if (outcome.cause !== 'NORMAL' || !outcome.result) return null;
  if (outcome.result.winner !== me) return table.loss;
  return table[outcome.finalBlow ? WINS[outcome.finalBlow] : 'win'];
}
