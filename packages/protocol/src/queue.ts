/** Tipos das mensagens da fila da busca casual (`GET /api/queue/ws`; spec 2026-12-22-busca-casual §4.1). Só tipos. */
import type { PlayerId } from '@coringa/engine';
import type { Look } from './looks.ts';

/** A localidade aproximada de um jogador: país (ISO de duas letras) e, se houver, o estado. Nunca cidade nem IP. */
export interface Place {
  country: string;
  region?: string;
  regionCode?: string;
}

/** Um dos lados do par. `look` ausente é a aparência padrão: vai no `found` para a web baixar a arte do oponente durante a confirmação. */
export interface QueuePlayer {
  nickname: string;
  place?: Place;
  look?: Look;
}

export type QueueEndReason = 'NO_ANSWER' | 'TIMEOUT' | 'FULL' | 'DAY_LIMIT' | 'BAD_NICKNAME' | 'ACCOUNT_BLOCKED';

/** Cliente → fila. Sair da busca é fechar o socket. */
export type QueueClientMessage =
  /**
   * `browser` é um id aleatório guardado no navegador (o mesmo navegador não joga contra si). `fresh`: a pessoa tocou em Buscar, e conta
   * como busca; a recarga, a reconexão e a volta automática mandam `false`. `login` é o token de quem está na conta: o navegador não põe
   * cabeçalho num WebSocket, e no endereço ele iria parar em logs. Quem passa de `LIMITS.loginBytes` não o manda.
   */
  | { t: 'enter'; protocol: number; nickname: string; look?: Look; browser: string; fresh: boolean; login?: string }
  | { t: 'confirm'; match: string };

/** Fila → cliente. Os instantes são do relógio do servidor. */
export type QueueServerMessage =
  /** `retry`: o par anterior falhou, e a pessoa manteve o lugar. */
  | { t: 'waiting'; since: number; endsAt: number; serverNow: number; retry?: true }
  | { t: 'found'; match: string; me: QueuePlayer; opponent: QueuePlayer; deadlineAt: number; serverNow: number }
  | { t: 'seat'; code: string; token: string; playerId: PlayerId }
  | { t: 'ended'; reason: QueueEndReason };
