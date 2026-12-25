/** O recibo de uma partida online (progressão §12.3): o fato, e não o prêmio. Um por conta; quem o guarda é a casca, até o banco o receber. */
import { RULES_VERSION } from '@coringa/engine';
import type { Look, OutcomeCause, RoomOrigin } from '@coringa/protocol';
import type { Feats, FinalBlow } from './feats.ts';
import type { RoomRecord, SeatRecord } from './types.ts';

/**
 * O que vai ao banco (`record_receipt`). Mudou a forma: o banco precisa aceitar também a de antes, que pode esperar até 7 dias na fila de saída.
 */
export interface Receipt {
  account: string;
  /** `null`: convidado. */
  opponent: string | null;
  /** O código e o instante de criação da sala: o mesmo código pode ser sorteado de novo. */
  room: string;
  gameNo: number;
  origin: RoomOrigin | 'INVITE';
  /** A vida inicial. */
  hp: number;
  /** `NONE`: partida abandonada pelos dois. */
  result: 'WIN' | 'LOSS' | 'NONE';
  cause: OutcomeCause;
  /** `null` quando ninguém levou golpe: desistência, W.O. ou abandono. */
  finalBlow: FinalBlow | null;
  hpLeft: number;
  leftBy: 'SELF' | 'OPPONENT' | null;
  rounds: number;
  startedAt: number;
  endedAt: number;
  rulesVersion: number;
  /** `null`: a aparência padrão. */
  look: Look | null;
  feats: Feats;
}

/** De que sala e partida ele é, para o log: nunca de quem. */
export function receiptLabel({ room, gameNo }: Receipt): { code: string; gameNo: number } {
  return { code: room.slice(0, room.indexOf('-')), gameNo };
}

/** Os recibos da partida que acabou: um por conta, e nenhum se a mesma conta jogou dos dois lados. */
export function receiptsOf(record: RoomRecord): Receipt[] {
  const { game, outcome, seats } = record;
  const [one, two] = seats;
  if (!game?.feats || !outcome || !one || !two || one.account === two.account) return [];
  const { feats, state } = game;
  const { result, cause } = outcome;
  const forfeited = result?.reason === 'FORFEIT';

  const receipt = (mine: SeatRecord, other: SeatRecord): Receipt[] => {
    if (mine.account === undefined) return [];
    const won = result?.winner === mine.id;
    return [
      {
        account: mine.account,
        opponent: other.account ?? null,
        room: `${record.code}-${record.createdAt}`,
        gameNo: outcome.gameNo,
        origin: record.origin ?? 'INVITE',
        hp: state.config.hp,
        result: result === null ? 'NONE' : won ? 'WIN' : 'LOSS',
        cause,
        finalBlow: game.finalBlow ?? null,
        hpLeft: Math.max(0, state.players.find((player) => player.id === mine.id)!.hp),
        leftBy: !forfeited ? null : won ? 'OPPONENT' : 'SELF',
        rounds: state.round,
        startedAt: game.startedAt,
        endedAt: game.startedAt + (outcome.durationMs ?? 0),
        rulesVersion: RULES_VERSION,
        look: mine.look ?? null,
        feats: feats[mine.id],
      },
    ];
  };
  return [...receipt(one, two), ...receipt(two, one)];
}
