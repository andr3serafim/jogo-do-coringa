// O nível, o XP e as últimas partidas de quem está na conta, como o banco os devolve (`my_progress`, `supabase/migrations/`). A web só mostra:
// a curva, os limites do dia e o que cada partida valeu são contas dele.
import { isRecord } from './storage.ts';

const REASONS = ['WIN', 'LOSS', 'LEFT', 'LEFT_FREE', 'OPPONENT_LEFT', 'NO_RESULT', 'TRAINING'] as const;
const POOLS = ['PEOPLE', 'GUEST', 'TRAINING'] as const;
const MEDALS = ['bronze', 'prata', 'ouro'] as const;

/** Como a partida acabou, para o XP. `LEFT_FREE`: saiu enquanto sair não custava. */
export type XpReason = (typeof REASONS)[number];
/** Contra quem: gente com conta, convidado ou o bot. */
export type XpPool = (typeof POOLS)[number];
export type Medal = (typeof MEDALS)[number];

/** Guizos, itens ou os dois. Os itens vão pelo nome que têm no banco (`model/items.ts`). */
export interface Prize {
  coins: number;
  items: Record<string, number>;
}

/** Uma medalha que uma partida ou uma carta deu, com o título junto, se ela o traz. */
export interface Won extends Prize {
  /** O nome no banco: a web pode não conhecê-lo (`model/achievements.ts`). */
  id: string;
  /** O grau, a partir de 1. */
  step: number;
  medal: Medal;
}

export interface XpGame {
  /** O código da sala; `null` no treino. */
  code: string | null;
  gameNo: number;
  endedAt: string;
  /** Quando o XP entrou. Volta ao banco como veio, com os microssegundos: passar por `Date` os corta, e o aviso de saída voltaria sempre. */
  appliedAt: string;
  reason: XpReason;
  pool: XpPool;
  /** O que a partida valeria sem os limites do dia. */
  fullXp: number;
  /** O que ela valeu. */
  xp: number;
  levelBefore: number;
  levelAfter: number;
  /** Os guizos da partida. */
  coins: number;
  /** O que ela deu por subir de nível; `null`: nada. */
  prize: Prize | null;
  /** As medalhas que ela deu, a de maior prêmio primeiro; vazia se nenhuma, ou se as conquistas estão desligadas. */
  achievements: Won[];
}

/** A moldura e o título em uso, pelo nome no banco; `null`: a insígnia da patente, ou nenhum título. A web pode não conhecê-los (`itemOf`). */
export interface Worn {
  frame: string | null;
  title: string | null;
}

export interface Progress {
  /** O XP está ligado. */
  on: boolean;
  xp: number;
  level: number;
  /** O XP dentro do nível, e quanto o nível pede. */
  have: number;
  need: number;
  /** Quanto custa sair da próxima partida; `null` enquanto sair não custa. */
  nextLoss: number | null;
  /** O apelido reservado da conta. */
  nickname: string | null;
  /** Quando ela pode trocá-lo; `null`: já pode. */
  nicknameFreeAt: string | null;
  /** As últimas partidas, da mais nova para a mais velha. */
  games: XpGame[];
  /** As saídas que a pessoa ainda não viu, da mais velha para a mais nova. */
  losses: XpGame[];
  /** O saldo de guizos. `null`: desligados, ou um banco que ainda não os manda. */
  coins: number | null;
  /** A Carta do dia: se há uma para virar agora, e quantas já foram. `null`: desligada. */
  card: { open: boolean; turned: number } | null;
  /** As conquistas estão ligadas. `false` também com um banco que ainda não as manda. */
  achievements: boolean;
  /** O que a pessoa usa. Nada também com um banco que ainda não o manda. */
  worn: Worn;
  /** A loja está aberta. `false` também com um banco que ainda não a tem. */
  shop: boolean;
  /** Os amigos estão ligados. `false` também com um banco que ainda não os tem. */
  friends: boolean;
}

export const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
export const isLevel = (value: unknown): value is number => isCount(value) && value >= 1;
export const isTime = (value: unknown): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value));
const textOr = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** Há carta para virar agora: quem diz é o banco, na última resposta. */
export const cardReady = (progress: Progress | null): boolean => progress !== null && progress.coins !== null && progress.card?.open === true;

/** Um prêmio, ou `null` se ele não dá para mostrar. */
export function parsePrize(value: unknown): Prize | null {
  if (!isRecord(value) || !isCount(value.coins) || !isRecord(value.items)) return null;
  const items = Object.entries(value.items).filter((entry): entry is [string, number] => isLevel(entry[1]));
  return { coins: value.coins, items: Object.fromEntries(items) };
}

export const parseMedal = (value: unknown): Medal | null => MEDALS.find((known) => known === value) ?? null;

function parseMedalWon(value: unknown): Won | null {
  const prize = parsePrize(value);
  if (prize === null || !isRecord(value)) return null;
  const { id, step } = value;
  const medal = parseMedal(value.medal);
  return typeof id !== 'string' || id === '' || !isLevel(step) || medal === null ? null : { id, step, medal, ...prize };
}

/** As medalhas que uma partida ou uma carta deu. A torta sai, e as boas ficam. */
export const parseWon = (value: unknown): Won[] => (Array.isArray(value) ? value.map(parseMedalWon).filter((won) => won !== null) : []);

function parseGame(value: unknown): XpGame | null {
  if (!isRecord(value)) return null;
  const { gameNo, endedAt, appliedAt, fullXp, xp, levelBefore, levelAfter } = value;
  const reason = REASONS.find((known) => known === value.reason);
  const pool = POOLS.find((known) => known === value.pool);
  if (reason === undefined || pool === undefined || !isLevel(gameNo) || !isLevel(levelBefore) || !isLevel(levelAfter)) return null;
  if (!isTime(endedAt) || !isTime(appliedAt) || !Number.isSafeInteger(fullXp) || !Number.isSafeInteger(xp)) return null;
  return {
    code: textOr(value.code),
    gameNo,
    endedAt,
    appliedAt,
    reason,
    pool,
    fullXp: fullXp as number,
    xp: xp as number,
    levelBefore,
    levelAfter,
    coins: isCount(value.coins) ? value.coins : 0,
    prize: parsePrize(value.prize),
    achievements: parseWon(value.achievements),
  };
}

const parseGames = (value: unknown): XpGame[] => (Array.isArray(value) ? value.map(parseGame).filter((game) => game !== null) : []);

/** O XP que o banco deu à vitória no treino (`record_training`); `null` se a resposta não dá para ler. */
export const parseTrainingXp = (value: unknown): number | null => (isRecord(value) && isCount(value.xp) ? value.xp : null);

/** O que se usa, na resposta de `my_progress` ou de `wear`. O que não for texto fica como se não houvesse nada. */
export const parseWorn = (value: unknown): Worn => (isRecord(value) ? { frame: textOr(value.frame), title: textOr(value.title) } : { frame: null, title: null });

/** A resposta do banco, ou `null` se ela não dá para mostrar. Uma linha estragada sai, e as boas ficam. */
export function parseProgress(value: unknown): Progress | null {
  if (!isRecord(value)) return null;
  const { on, xp, level, have, need, nextLoss, coins, card } = value;
  if (typeof on !== 'boolean' || !isCount(xp) || !isLevel(level) || !isCount(have) || !isLevel(need) || have >= need) return null;
  return {
    on,
    xp,
    level,
    have,
    need,
    nextLoss: isLevel(nextLoss) ? nextLoss : null,
    nickname: textOr(value.nickname),
    nicknameFreeAt: isTime(value.nicknameFreeAt) ? value.nicknameFreeAt : null,
    games: parseGames(value.games),
    losses: parseGames(value.losses),
    coins: Number.isSafeInteger(coins) ? (coins as number) : null,
    card: isRecord(card) && typeof card.open === 'boolean' && isCount(card.turned) ? { open: card.open, turned: card.turned } : null,
    achievements: value.achievements === true,
    worn: parseWorn(value.worn),
    shop: value.shop === true,
    friends: value.friends === true,
  };
}
