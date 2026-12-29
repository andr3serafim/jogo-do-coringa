import type { OutcomeCause } from '@coringa/protocol';
import type { LogLine } from './types.ts';

/**
 * Nomes, faixas e chaves dos contadores da busca (spec 2026-12-22-busca-casual §6) e da sala por link (`invite_`, convite §4): só contagem por
 * hora, nada de quem é a pessoa.
 */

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
  | `left_${WaitBucket}`
  | 'invite_created'
  | 'invite_joined'
  | 'invite_started'
  | 'invite_rematch'
  | `invite_ended_${OutcomeCause}`;

/** A última faixa não tem teto: quem volta de um par falho pode passar um pouco dos 3 min. */
export function waitBucket(ms: number): WaitBucket {
  if (ms < 10_000) return 'lt10';
  if (ms < 30_000) return 'lt30';
  if (ms < 60_000) return 'lt60';
  if (ms < 120_000) return 'lt120';
  return 'lt180';
}

/** O que uma linha de log da sala soma. Da revanche em diante, só a largada. A da busca não conta ao nascer: a fila já a contou. */
export function metricsOf(line: LogLine): Metric[] {
  switch (line.evt) {
    case 'room.created':
      return line.origin === 'QUEUE' ? [] : ['invite_created'];
    case 'room.joined':
      return line.origin === 'QUEUE' ? [] : ['invite_joined'];
    case 'game.started': {
      const metric = line.gameNo === 1 ? 'started' : 'rematch';
      return [line.origin === 'QUEUE' ? metric : `invite_${metric}`];
    }
    case 'game.ended':
      if (line.gameNo !== 1) return [];
      return [line.origin === 'QUEUE' ? `ended_${line.cause}` : `invite_ended_${line.cause}`];
    default:
      return [];
  }
}

/** A hora em UTC: `2026-12-22T23`. */
export function hourKey(now: number): string {
  return new Date(now).toISOString().slice(0, 13);
}

/** O dia em UTC, prefixo da `hourKey` das horas dele: `2026-12-22`. */
export function dayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}
