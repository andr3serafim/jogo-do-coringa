// O que o fim da partida diz sobre o XP (progressão, §3.6), puro. O valor é sempre o do banco; aqui só se decide a quem mostrar e com que frase.
import type { Outcome } from '@coringa/protocol';
import { FINAL_WIN, gameNote, SPECIAL_WIN, TRAINING_LIMIT_TEXT } from './progress-copy.ts';
import type { XpGame } from './progress.ts';
import type { LevelFill } from './xp-growth.ts';

/**
 * De quem é o assento, para quem está na conta agora. `mine`: a mesma conta, e o servidor provou que a reconheceu (disse o nível dela).
 * `unproven`: não dá para saber (o login pode não ter sido aceito, ou o assento é de antes de guardar isso): o XP aparece se vier, sem promessa.
 * `other`: sentou como convidado, ou com outra conta: esta não ganha nada.
 */
export type SeatOwnership = 'mine' | 'unproven' | 'other';

export function ownershipOf(account: string, owner: string | null | undefined, level: number | undefined): SeatOwnership {
  if (owner === undefined) return 'unproven';
  if (owner !== account) return 'other';
  return level === undefined ? 'unproven' : 'mine';
}

export type GameXp =
  | { kind: 'waiting' }
  /** Não veio a tempo: vai aparecer na Jornada. */
  | { kind: 'late' }
  /** Entrou na conta com a sala aberta. */
  | { kind: 'midway' }
  /** O convidado: quanto a partida valeria. */
  | { kind: 'guest'; worth: number; won: boolean }
  /** O treino, com o limite do dia já gasto: o banco não guarda linha dele. */
  | { kind: 'capped'; level: number; have: number; need: number }
  /** O treino que não deu para registrar. */
  | { kind: 'lost' }
  /** `before`: o nível que esta partida terminou de encher (`levelBeforeGame`). */
  | { kind: 'line'; line: XpGame; level: number; have: number; need: number; before: LevelFill | null };

export const guestNote = (won: boolean): string => `É o que esta ${won ? 'vitória' : 'derrota'} valeria com a sua conta.`;

/** O que está ligado no banco, além do XP: a nota só fala do que há. */
export interface Rewards {
  coins: boolean;
  achievements: boolean;
}

/** O que mais a partida não valeu, para depois de "não vale XP". Com algum XP, ela conta para as conquistas. */
function alsoNothing({ xp, coins }: XpGame, on: Rewards): string {
  const noCoins = on.coins && coins === 0;
  const noMedal = on.achievements && xp === 0;
  return noCoins && noMedal ? ', guizos nem conquista' : noCoins ? ' nem guizos' : noMedal ? ' nem conquista' : '';
}

/** O treino com o limite do dia já gasto, antes desta vitória. */
export const cappedNote = (achievements: boolean): string =>
  achievements ? `${TRAINING_LIMIT_TEXT}: esta vitória não vale XP nem conquista` : TRAINING_LIMIT_TEXT;

const GUEST_LIMIT_TEXT = 'Você chegou ao limite de hoje contra convidados';

/** A nota embaixo do XP: por que valeu mais, menos ou nada. */
export function xpNote(line: XpGame, outcome: Outcome, opponent: string, on: Rewards): string | null {
  const nothing = alsoNothing(line, on);
  if (line.reason === 'LEFT') return 'Sair antes do fim custa XP';
  if (line.reason === 'TRAINING') return gameNote(line) === null ? null : TRAINING_LIMIT_TEXT;
  if (gameNote(line) !== null && (line.reason === 'WIN' || line.reason === 'LOSS')) {
    if (line.pool !== 'GUEST') return `Limite de hoje com ${opponent}: esta não vale XP${nothing}`;
    return on.achievements && line.xp === 0 ? `${GUEST_LIMIT_TEXT}: esta não vale XP${nothing}` : GUEST_LIMIT_TEXT;
  }
  if (line.reason === 'WIN' && outcome.finalBlow === 'EXODIA') return FINAL_WIN;
  if (line.reason === 'WIN' && (outcome.finalBlow === 'ABSOLUTE_ATTACK' || outcome.finalBlow === 'REFLECT')) return SPECIAL_WIN;
  const note = gameNote(line);
  return note === null ? null : note + nothing;
}

/** Onde a barra estava antes desta partida; quem mudou de nível a vê encher do começo ou esvaziar do fim. */
export function levelStart({ xp, levelBefore, levelAfter }: XpGame, have: number, need: number): number | undefined {
  if (xp === 0) return undefined;
  return levelAfter > levelBefore ? 0 : levelAfter < levelBefore ? need : have - xp;
}
