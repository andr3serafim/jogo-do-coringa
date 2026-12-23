// A partida terminada como a conta a guarda (desenho das contas, 2026-12-23): a forma e a validação do que volta do banco, que pode ser de
// outra versão ou estar estragado. Quem grava, lista e apaga é o `app/history.ts`.
// `TrainingLevel` entra só como tipo: o módulo da sala local carrega os bots e fica fora do JavaScript inicial, onde este mora.
import type { GameResult, PlayerId, Replay } from '@coringa/engine';
import { normalizeLook, type Look, type Outcome, type OutcomeCause, type Score } from '@coringa/protocol';
import type { TrainingLevel } from './local-room.ts';

export type PastGameMode = { kind: 'training'; level: TrainingLevel } | { kind: 'online'; code: string };

/**
 * Resultado guardado pelas regras até a versão 2, quando o anti-travamento encerrava a partida: vitória de quem tinha mais vida
 * ou empate. O motor não o produz mais (E1 do sub-projeto 5), mas a lista continua mostrando essas partidas.
 */
export type LegacyResult = { kind: 'WIN'; winner: PlayerId; reason: 'ANTI_STALL' } | { kind: 'DRAW'; reason: 'ANTI_STALL' };
export type StoredResult = GameResult | LegacyResult;
export type StoredOutcome = Omit<Outcome, 'result'> & { result: StoredResult | null };

/** As aparências da mesa quando a partida acabou (decks e raças, fatia 2, G3): a de quem guardou e a do oponente. */
export interface PastLooks {
  me: Look;
  opponent: Look;
}

export interface PastGame {
  /** Curto e seguro para a URL (`/partidas/<id>`). Online vem da sala e do número da partida: gravar a mesma de novo não a repete. */
  id: string;
  /** Quando a partida terminou (ms). */
  date: number;
  mode: PastGameMode;
  /** O assento de quem guardou, de onde o replay é visto. */
  seat: PlayerId;
  names: { me: string; opponent: string };
  outcome: StoredOutcome;
  rounds: number;
  /** O placar da sala depois desta partida. */
  score: Score;
  /** A `RULES_VERSION` de quando foi jogada. Outra versão não invalida a entrada: o aviso é da tela. */
  rulesVersion: number;
  replay?: Replay;
  /**
   * As aparências, que o replay veste. O treino fora do tutorial e a sala online as gravam quando alguma não é o padrão (G3, H5); sem
   * elas (as partidas de antes, as com os dois no padrão e as do tutorial), o replay fica em Cordel dos dois lados.
   */
  looks?: PastLooks;
}

// --- Validação à mão (o Zod fica só no servidor) ---

// Cada tabela cobre todos os valores do tipo: se o tipo ganhar um valor novo, o compilador pede a linha aqui.
const LEVELS: Record<TrainingLevel, true> = { facil: true, medio: true, dificil: true };
const CAUSES: Record<OutcomeCause, true> = { NORMAL: true, RECONNECT_TIMEOUT: true, AFK: true, CONCEDE: true, ABANDONED: true };
const WIN_REASONS: Record<Extract<StoredResult, { kind: 'WIN' }>['reason'], true> = {
  HP: true,
  EXODIA: true,
  ANTI_STALL: true,
  FORFEIT: true,
};
const DRAW_REASONS: Record<Extract<StoredResult, { kind: 'DRAW' }>['reason'], true> = { ANTI_STALL: true };

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isOneOf = (table: Record<string, true>, value: unknown): boolean =>
  typeof value === 'string' && Object.hasOwn(table, value);

function isMode(value: unknown): value is PastGameMode {
  if (!isRecord(value)) return false;
  if (value.kind === 'training') return isOneOf(LEVELS, value.level);
  return value.kind === 'online' && isText(value.code);
}

function isResult(value: unknown): value is StoredResult | null {
  if (value === null) return true;
  if (!isRecord(value)) return false;
  if (value.kind === 'WIN') return isText(value.winner) && isOneOf(WIN_REASONS, value.reason);
  return value.kind === 'DRAW' && isOneOf(DRAW_REASONS, value.reason);
}

function isOutcome(value: unknown): value is StoredOutcome {
  return isRecord(value) && isNumber(value.gameNo) && isOneOf(CAUSES, value.cause) && isResult(value.result);
}

/** O placar guardado até a versão 2 trazia `draws`: a entrada vale, e o campo fica de fora (`parsePastGame`). */
function isScore(value: unknown): value is Score {
  return isRecord(value) && isNumber(value.p1) && isNumber(value.p2);
}

function isNames(value: unknown): value is PastGame['names'] {
  return isRecord(value) && typeof value.me === 'string' && typeof value.opponent === 'string';
}

/**
 * Confere só a forma, para a tela não quebrar ao ler. O conteúdo (a config, se cada jogada é legal) quem julga é o motor, ao
 * reexecutar: a tela do replay para na jogada que ele recusar.
 */
function isReplay(value: unknown): value is Replay {
  if (!isRecord(value)) return false;
  if (typeof value.name !== 'string' || typeof value.seed !== 'string' || !isRecord(value.config)) return false;
  const { players, steps } = value;
  if (!Array.isArray(players) || players.length !== 2 || !players.every((p) => typeof p === 'string')) return false;
  const isStep = (step: unknown): boolean =>
    isRecord(step) && typeof step.player === 'string' && isRecord(step.action) && typeof step.action.type === 'string';
  return Array.isArray(steps) && steps.every(isStep);
}

/**
 * A entrada validada, montada campo a campo (nada de campo de fora). Forma errada: `null`, e a entrada se perde. Só o replay
 * com forma errada é descartado sozinho: a linha ainda diz quando, contra quem e como foi a partida.
 */
export function parsePastGame(value: unknown): PastGame | null {
  if (!isRecord(value)) return null;
  const { id, date, mode, seat, names, outcome, rounds, score, rulesVersion, replay, looks } = value;
  if (!isText(id) || !isText(seat)) return null;
  if (!isNumber(date) || !isNumber(rounds) || !isNumber(rulesVersion)) return null;
  if (!isMode(mode) || !isNames(names) || !isOutcome(outcome) || !isScore(score)) return null;
  const game: PastGame = { id, date, mode, seat, names, outcome, rounds, score: { p1: score.p1, p2: score.p2 }, rulesVersion };
  if (replay !== undefined && isReplay(replay)) game.replay = replay;
  // As aparências nunca derrubam a linha: um valor que não é objeto fica de fora, e cada lado vira uma aparência válida.
  if (isRecord(looks)) game.looks = { me: normalizeLook(looks.me), opponent: normalizeLook(looks.opponent) };
  return game;
}
