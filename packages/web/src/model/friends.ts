// Os amigos de quem está na conta, como o banco os devolve (`my_friends` e as outras, `supabase/migrations/`). Quem decide quem se vê, quem pode
// pedir e o que cabe é ele: aqui só se confere o que chegou. Uma pessoa torta sai, e as outras ficam. Só as telas de amigos importam isto.
import { normalizeLook, type Look } from '@coringa/protocol';
import { isKnown, type SeenAchievement } from './achievements.ts';
import { isCount, isLevel, isTime, parseMedal, parseWorn, type Worn } from './progress.ts';
import { isRecord } from './storage.ts';

export interface Person {
  nickname: string;
  /** `null`: o XP está desligado. */
  level: number | null;
}

export interface Friend extends Person {
  /** O da amizade: o da conta nunca sai do banco. */
  id: string;
  frame: string | null;
}

const ORIGINS = ['CODE', 'NICKNAME', 'INVITE', 'QUEUE'] as const;

/** Um pedido que chegou. `INVITE` e `QUEUE`: no fim de uma partida, por link ou pela Busca. */
export interface Received extends Person {
  id: string;
  origin: (typeof ORIGINS)[number];
  at: string;
}

/** Um pedido que a pessoa mandou, e que ainda espera. O recusado também aparece aqui: ninguém fica sabendo. */
export interface Sent extends Person {
  id: string;
  at: string;
}

export interface Barred extends Person {
  id: string;
}

export interface FriendList {
  /** `null`: a conta ainda não tem apelido, e sem ele não há código. */
  code: string | null;
  /** A pessoa já respondeu a "Quem pode te achar?". */
  asked: boolean;
  /** Ser achado pelo apelido, e receber pedido de quem veio da Busca. */
  doors: { nickname: boolean; queue: boolean };
  limit: number;
  friends: Friend[];
  received: Received[];
  sent: Sent[];
  barred: Barred[];
}

function parsePerson(value: unknown): Person | null {
  if (!isRecord(value)) return null;
  const { nickname, level } = value;
  if (typeof nickname !== 'string' || nickname === '' || (level !== null && !isLevel(level))) return null;
  return { nickname, level };
}

/** Uma linha das quatro listas: a pessoa, o id e o que só aquela lista tem. */
function parseRow<T extends object>(value: unknown, more: (row: Record<string, unknown>) => T | null): (Person & { id: string } & T) | null {
  const person = parsePerson(value);
  if (person === null || !isRecord(value) || typeof value.id !== 'string' || value.id === '') return null;
  const rest = more(value);
  return rest === null ? null : { id: value.id, ...person, ...rest };
}

const rows = <T>(list: unknown[], parse: (value: unknown) => T | null): T[] => list.map(parse).filter((row) => row !== null);

function parseReceived(value: unknown): Received | null {
  return parseRow(value, ({ origin, at }) => {
    const known = ORIGINS.find((each) => each === origin);
    return known === undefined || !isTime(at) ? null : { origin: known, at };
  });
}

/** A lista inteira, ou `null` se ela não dá para ler: uma lista vazia por engano diria que ninguém é amigo. */
export function readFriends(value: unknown): FriendList | null {
  if (!isRecord(value)) return null;
  const { code, asked, doors, limit, friends, received, sent, barred } = value;
  if (typeof asked !== 'boolean' || !isLevel(limit) || !isRecord(doors) || typeof doors.nickname !== 'boolean' || typeof doors.queue !== 'boolean') return null;
  if (!Array.isArray(friends) || !Array.isArray(received) || !Array.isArray(sent) || !Array.isArray(barred)) return null;
  return {
    code: typeof code === 'string' ? code : null,
    asked,
    doors: { nickname: doors.nickname, queue: doors.queue },
    limit,
    friends: rows(friends, (row): Friend | null => parseRow(row, ({ frame }) => ({ frame: typeof frame === 'string' ? frame : null }))).sort((a, b) =>
      a.nickname.localeCompare(b.nickname, 'pt-BR'),
    ),
    received: rows(received, parseReceived),
    sent: rows(sent, (row): Sent | null => parseRow(row, ({ at }) => (isTime(at) ? { at } : null))),
    barred: rows(barred, (row): Barred | null => parseRow(row, () => ({}))),
  };
}

const RESULTS = ['OK', 'FRIENDS', 'REFUSED', 'FULL', 'FULL_OTHER', 'GONE', 'SENT', 'FRIEND', 'DAY', 'WAIT', 'NOBODY', 'SELF', 'NO_NICKNAME'] as const;

/** O que aconteceu com o pedido de quem escreve, e a lista como ficou: a tela não faz conta. */
export interface Answer {
  result: (typeof RESULTS)[number];
  friends: FriendList;
}

export function readAnswer(value: unknown): Answer | null {
  if (!isRecord(value)) return null;
  const result = RESULTS.find((known) => known === value.result);
  const friends = readFriends(value.friends);
  return result === undefined || friends === null ? null : { result, friends };
}

/** Quem apareceu na busca. `id`: o da amizade ou do pedido que já há. */
export type Found =
  | { result: 'FOUND'; id: null; person: Person }
  | { result: 'FRIEND' | 'SENT' | 'RECEIVED'; id: string; person: Person }
  /** Ninguém, a própria pessoa, o limite de buscas do dia, ou a conta sem apelido. */
  | { result: 'NOBODY' | 'SELF' | 'WAIT' | 'NO_NICKNAME' };

export function readFound(value: unknown): Found | null {
  if (!isRecord(value)) return null;
  const { result, id } = value;
  if (result === 'NOBODY' || result === 'SELF' || result === 'WAIT' || result === 'NO_NICKNAME') return { result };
  const person = parsePerson(value.person);
  if (person === null) return null;
  if (result === 'FOUND') return { result, id: null, person };
  return (result === 'FRIEND' || result === 'SENT' || result === 'RECEIVED') && typeof id === 'string' ? { result, id, person } : null;
}

export interface FriendProfile extends Person {
  worn: Worn;
  /** Sempre uma que a web conhece. */
  look: Look;
  /** As vitórias online, menos as por saída do outro. */
  wins: number;
  /** As molduras e os títulos que a pessoa tem, pelo nome no banco. */
  items: string[];
  /** `null`: as conquistas estão desligadas. */
  medals: {
    won: number;
    total: number;
    /** Quantas secretas quem olha ainda não ganhou: o banco não diz se o amigo as tem. */
    hidden: number;
    /** Só as que a web conhece. */
    list: SeenAchievement[];
  } | null;
}

function parseSteps(value: unknown): SeenAchievement['steps'] | null {
  if (!isRecord(value) || !Array.isArray(value.steps) || value.steps.length === 0) return null;
  const steps = rows(value.steps, (step) => {
    if (!isRecord(step) || (step.at !== null && !isTime(step.at))) return null;
    const medal = parseMedal(step.medal);
    return medal === null ? null : { medal, at: step.at };
  });
  return steps.length === value.steps.length ? steps : null;
}

function parseMedals(value: unknown, won: unknown): FriendProfile['medals'] {
  if (!Array.isArray(value)) return null;
  const hidden = value.filter((each) => isRecord(each) && each.secret === true && each.id === undefined).length;
  const seen = value.flatMap((each: unknown) => {
    const steps = parseSteps(each);
    return steps === null ? [] : [{ id: (each as { id?: unknown }).id, steps }];
  });
  const all = seen.flatMap(({ steps }) => steps);
  return {
    won: isCount(won) ? won : all.filter(({ at }) => at !== null).length,
    total: all.length + hidden,
    hidden,
    list: seen.filter((each): each is SeenAchievement => isKnown(each.id)),
  };
}

/** `gone`: não é mais amigo de quem olha, ou nunca foi. */
export function readProfile(value: unknown): FriendProfile | 'gone' | null {
  if (!isRecord(value)) return null;
  if (value.result === 'GONE') return 'gone';
  const person = parsePerson(value);
  if (value.result !== 'OK' || person === null || !isCount(value.wins)) return null;
  return {
    ...person,
    worn: parseWorn(value.worn),
    look: normalizeLook(value.look),
    wins: value.wins,
    items: Array.isArray(value.items) ? value.items.filter((item) => typeof item === 'string') : [],
    medals: parseMedals(value.achievements, value.medals),
  };
}
