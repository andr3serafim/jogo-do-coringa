// O painel de quem administra, como o banco o devolve (as funções `admin_*`, `supabase/migrations/`). A web só mostra: quem conta, corta as
// páginas e guarda as cartas é ele. O que vier a mais na resposta não passa daqui.
import { parseLetter, type Letter } from './mail.ts';
import { isCount, isLevel, isTime } from './progress.ts';
import { isRecord } from './storage.ts';

export interface Player {
  id: string;
  /** A própria conta de quem administra: sem botão de bloquear. */
  me: boolean;
  nickname: string | null;
  createdAt: string;
  level: number;
  /** `null`: os guizos estão desligados. */
  coins: number | null;
  games: number;
  wins: number;
  /** O tempo em partidas online. */
  minutes: number;
  /** Os treinos vencidos. */
  trainings: number;
  /** `null`: nenhuma partida registrada. */
  lastPlayed: string | null;
  blocked: { reason: string; at: string } | null;
  /** As últimas cinco, da mais nova para a mais velha, sem as desfeitas. */
  letters: Letter[];
}

export interface PlayersPage {
  /** A partir de 1. É a que veio, que pode não ser a pedida. */
  page: number;
  pages: number;
  total: number;
  /** Os itens que uma carta pode levar. */
  letterItems: string[];
  players: Player[];
}

export interface Period {
  visits: number;
  signedVisits: number;
  newAccounts: number;
  active: number;
  /** Quantos jogaram no período anterior, e quantos desses voltaram neste. Em `all`: quantos já jogaram, e quantos em mais de um dia. */
  earlier: number;
  back: number;
  games: number;
  left: number;
}

export interface History {
  day: Period;
  week: Period;
  month: Period;
  all: Period;
  /** O primeiro dia com acessos contados ("2026-12-28"), sem hora: por `Date`, em Brasília ele viraria a véspera. */
  visitsSince: string | null;
}

/** A carta que se vai mandar. O mesmo `id` com o mesmo conteúdo nunca manda duas. */
export interface Draft {
  id: string;
  body: string;
  coins: number;
  items: Record<string, 1>;
}

/** O que o painel faz com uma conta. */
export type DeedKind = 'send' | 'undo' | 'block' | 'unblock';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** `undefined`: o bloqueio não dá para ler. */
function parseBlock(value: unknown): Player['blocked'] | undefined {
  if (value === null) return null;
  if (!isRecord(value) || typeof value.reason !== 'string' || !isTime(value.at)) return undefined;
  return { reason: value.reason, at: value.at };
}

export function parsePlayer(value: unknown): Player | null {
  if (!isRecord(value)) return null;
  const { id, me, nickname, createdAt, level, coins, games, wins, minutes, trainings, lastPlayed } = value;
  const blocked = parseBlock(value.blocked);
  if (typeof id !== 'string' || id === '' || typeof me !== 'boolean' || !isTime(createdAt) || !isLevel(level)) return null;
  if (!isCount(games) || !isCount(wins) || !isCount(minutes) || !isCount(trainings)) return null;
  if ((lastPlayed !== null && !isTime(lastPlayed)) || blocked === undefined || !Array.isArray(value.letters)) return null;
  return {
    id,
    me,
    nickname: typeof nickname === 'string' && nickname !== '' ? nickname : null,
    createdAt,
    level,
    coins: Number.isSafeInteger(coins) ? (coins as number) : null,
    games,
    wins,
    minutes,
    trainings,
    lastPlayed,
    blocked,
    letters: value.letters.map(parseLetter).filter((letter) => letter !== null),
  };
}

/** Uma página, ou `null` se ela não dá para mostrar. Uma conta estragada sai, e as boas ficam. */
export function parsePlayers(value: unknown): PlayersPage | null {
  if (!isRecord(value) || !Array.isArray(value.players)) return null;
  const { page, pages, total, letterItems } = value;
  if (!isLevel(page) || !isLevel(pages) || !isCount(total)) return null;
  return {
    page,
    pages,
    total,
    letterItems: Array.isArray(letterItems) ? letterItems.filter((item) => typeof item === 'string') : [],
    players: value.players.map(parsePlayer).filter((player) => player !== null),
  };
}

function parsePeriod(value: unknown): Period | null {
  if (!isRecord(value)) return null;
  const { visits, signedVisits, newAccounts, active, earlier, back, games, left } = value;
  if (!isCount(visits) || !isCount(signedVisits) || !isCount(newAccounts) || !isCount(active)) return null;
  if (!isCount(earlier) || !isCount(back) || !isCount(games) || !isCount(left)) return null;
  return { visits, signedVisits, newAccounts, active, earlier, back, games, left };
}

export function parseHistory(value: unknown): History | null {
  if (!isRecord(value)) return null;
  const [day, week, month, all] = [parsePeriod(value.day), parsePeriod(value.week), parsePeriod(value.month), parsePeriod(value.all)];
  if (day === null || week === null || month === null || all === null) return null;
  const since = value.visitsSince;
  return { day, week, month, all, visitsSince: typeof since === 'string' && DAY.test(since) ? since : null };
}
