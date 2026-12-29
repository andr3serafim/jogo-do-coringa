// O painel de mentira dos testes, como o banco o manda (`admin_players` e `admin_history`): contas inventadas.
import type { History, Period, Player, PlayersPage } from '../src/model/admin.ts';
import { letter } from './mail-fixtures.ts';

export const player = (extra: Partial<Player> = {}): Player => ({
  id: 'p1',
  me: false,
  nickname: 'Zé Trinca',
  createdAt: '2026-12-26T15:00:00.123456+00:00',
  level: 9,
  coins: 210,
  games: 41,
  wins: 22,
  minutes: 498,
  trainings: 6,
  lastPlayed: '2026-12-28T15:00:00+00:00',
  blocked: null,
  letters: [],
  ...extra,
});

/** Quem administra. */
export const BOSS = player({ id: 'p0', me: true, nickname: 'Dona do Baralho', level: 12, coins: 385 });
/** Zé Trinca, com uma carta já paga. */
export const ZE = player({ letters: [letter({ id: 'c1', body: 'Boas-vindas!', coins: 20, taken: true })] });
export const BLOCKED = player({ id: 'p2', nickname: 'Rei do Blefe', level: 2, coins: 12, blocked: { reason: 'Ofendeu gente na busca', at: '2026-12-27T15:00:00+00:00' } });
/** Sem apelido, e nunca jogou. */
export const NAMELESS = player({ id: 'p3', nickname: null, level: 1, coins: 0, games: 0, wins: 0, minutes: 0, trainings: 0, lastPlayed: null });

export const pageOf = (players: Player[] = [BOSS, ZE, BLOCKED, NAMELESS], extra: Partial<PlayersPage> = {}): PlayersPage => ({
  page: 1,
  pages: 1,
  total: players.length,
  letterItems: ['ovo'],
  players,
  ...extra,
});

export const period = (extra: Partial<Period> = {}): Period => ({ visits: 0, signedVisits: 0, newAccounts: 0, active: 0, earlier: 0, back: 0, games: 0, left: 0, ...extra });

/** Os números do protótipo. */
export const fourPeriods = (extra: Partial<History> = {}): History => ({
  day: period({ visits: 38, signedVisits: 12, newAccounts: 1, active: 6, earlier: 5, back: 3, games: 9, left: 0 }),
  week: period({ visits: 214, signedVisits: 71, newAccounts: 8, active: 19, earlier: 16, back: 11, games: 87, left: 11 }),
  month: period({ visits: 1803, signedVisits: 266, newAccounts: 31, active: 36, earlier: 14, back: 9, games: 322, left: 29 }),
  all: period({ visits: 1921, signedVisits: 301, newAccounts: 43, active: 41, earlier: 40, back: 27, games: 371, left: 33 }),
  visitsSince: '2026-12-28',
  ...extra,
});

/** Uma feira inteira: "Pessoa 1 da Feira", "Pessoa 2 da Feira"… */
export const crowd = (count: number): Player[] => Array.from({ length: count }, (_, i) => player({ id: `x${i + 1}`, nickname: `Pessoa ${i + 1} da Feira` }));

/** O corte do banco: 20 por página, e a página que não existe vira a mais próxima. */
export const bankOf =
  (players: Player[]) =>
  (page: number): Promise<PlayersPage> => {
    const pages = Math.max(1, Math.ceil(players.length / 20));
    const at = Math.min(Math.max(page, 1), pages);
    return Promise.resolve(pageOf(players.slice((at - 1) * 20, at * 20), { page: at, pages, total: players.length }));
  };
