import type { OutcomeCause } from '@coringa/protocol';

/** Nomes, faixas e chaves dos contadores da busca (spec 2026-12-22-busca-casual §6): só contagem por hora, nada de quem é a pessoa. */

/** Quanto a pessoa esperou, em faixas de segundos. */
export type WaitBucket = 'lt10' | 'lt30' | 'lt60' | 'lt120' | 'lt180';

export type Metric =
  | 'search'
  | 'pair'
  | 'no_answer'
  | 'timeout'
  | 'full'
  | 'day_limit'
  | 'room'
  | 'room_failed'
  | 'started'
  | 'rematch'
  | `ended_${OutcomeCause}`
  | `paired_${WaitBucket}`
  | `left_${WaitBucket}`;

/** A última faixa não tem teto: quem volta de um par falho pode passar um pouco dos 3 min. */
export function waitBucket(ms: number): WaitBucket {
  if (ms < 10_000) return 'lt10';
  if (ms < 30_000) return 'lt30';
  if (ms < 60_000) return 'lt60';
  if (ms < 120_000) return 'lt120';
  return 'lt180';
}

/** A hora em UTC: `2026-12-22T23`. */
export function hourKey(now: number): string {
  return new Date(now).toISOString().slice(0, 13);
}

/** O dia em UTC, prefixo da `hourKey` das horas dele: `2026-12-22`. */
export function dayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}
