// Textos das duas telas das partidas anteriores (a lista e o visualizador do replay), em pt-BR. Ficam fora do `copy.ts` de
// propósito: o `copy.ts` entra no JavaScript inicial, e estes só as telas carregadas sob demanda usam. Se morassem lá, o
// minificador os deixaria no pacote inicial (o `scripts/smoke.ts` confere que não vazam). Os textos que o código inicial
// também usa (o título "Partidas anteriores", "Voltar à lista", "Revendo a partida") ficam no `copy.ts`.
import type { PlayerId } from '@coringa/engine';
import { trainingLevelText } from './copy.ts';
import type { PastGameMode, StoredOutcome } from './past-games.ts';

// --- A lista ---

export const PAST_GAMES_EMPTY_TEXT = 'Nenhuma partida guardada ainda. As 10 últimas que você terminar aparecem aqui.';
/** O convidado que abre a lista ou um replay por um link. */
export const PAST_GAMES_GUEST_TEXT = 'Entre para guardar e rever suas próximas partidas.';
export const PAST_GAMES_OFFLINE_TEXT = 'Não deu para carregar suas partidas. Verifique a conexão.';
export const RETRY_LABEL = 'Tentar de novo';
/** O botão de cada linha com replay. O nome é só este; o resto da linha o descreve (`aria-describedby`). */
export const REVIEW_LABEL = 'Rever';

const two = (n: number): string => String(n).padStart(2, '0');

/** "25/10, 14:30": dia/mês e hora local, em 24 h. */
export function pastGameDateText(ms: number): string {
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return 'data desconhecida';
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}, ${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** O resultado do ponto de vista de quem guardou a partida (`seat`). O empate só vem das partidas guardadas até a versão 2 das regras. */
export function pastGameResultText(outcome: StoredOutcome, seat: PlayerId): string {
  const { result } = outcome;
  if (result === null) return 'Sem resultado';
  if (result.kind === 'DRAW') return 'Empate';
  return result.winner === seat ? 'Vitória' : 'Derrota';
}

/**
 * O tom da linha (decisoes.md 2026-11-23 (9) e (10)): a vitória em verde e a derrota em vermelho, do ponto de vista do seu assento; o
 * empate e a partida sem resultado ficam neutros.
 */
export function pastGameResultKind(outcome: StoredOutcome, seat: PlayerId): 'vitoria' | 'derrota' | 'neutro' {
  const { result } = outcome;
  if (result === null || result.kind === 'DRAW') return 'neutro';
  return result.winner === seat ? 'vitoria' : 'derrota';
}

/** "Treino · Médio" ou "Sala ABC234". */
export const pastGameModeText = (mode: PastGameMode): string =>
  mode.kind === 'training' ? trainingLevelText(mode.level) : `Sala ${mode.code}`;

/** Um apelido guardado vazio (entrada estragada) vira "Oponente"/"Você", como a mesa faz sem a sala. */
export const opponentName = (name: string): string => (name === '' ? 'Oponente' : name);
export const myName = (name: string): string => (name === '' ? 'Você' : name);

export const againstText = (opponent: string): string => `contra ${opponentName(opponent)}`;

// --- Apagar (F1 do sub-projeto 5) ---

/** O botão de cada linha e o de confirmar a confirmação; como no "Rever", a linha o descreve. */
export const DELETE_LABEL = 'Apagar';
export const CLEAR_PAST_GAMES_LABEL = 'Apagar o histórico';
export const CLEAR_PAST_GAMES_TITLE = 'Apagar o histórico?';
export const DELETE_PAST_GAME_TITLE = 'Apagar esta partida?';

export const clearPastGamesText = (count: number): string =>
  count === 1
    ? 'A partida guardada na sua conta some. Não dá para desfazer.'
    : `As ${count} partidas guardadas na sua conta somem. Não dá para desfazer.`;

/** Diz qual partida é (adversário, data e resultado), e fala do replay só quando ela tem um. */
export function deletePastGameText(
  game: { date: number; seat: PlayerId; names: { opponent: string }; outcome: StoredOutcome },
  withReplay: boolean,
): string {
  const which = `${againstText(game.names.opponent)} de ${pastGameDateText(game.date)} (${pastGameResultText(game.outcome, game.seat)})`;
  return `A partida ${which} some da sua conta${withReplay ? ', junto com o replay' : ''}. Não dá para desfazer.`;
}

export const DELETING_TEXT = 'Apagando…';
export const PAST_GAME_DELETED_TEXT = 'Partida apagada.';
export const PAST_GAMES_CLEARED_TEXT = 'Histórico apagado.';
export const DELETE_FAILED_TEXT = 'Não deu para apagar. Verifique a conexão e tente de novo.';

// --- O visualizador ---

export const REPLAY_CONTROLS_LABEL = 'Controles do replay';
export const REPLAY_START_LABEL = 'Início';
export const REPLAY_PREVIOUS_LABEL = 'Passo anterior';
export const REPLAY_NEXT_LABEL = 'Próximo passo';
export const REPLAY_PLAY_LABEL = 'Tocar';
export const REPLAY_PAUSE_LABEL = 'Pausar';
export const REPLAY_ROUND_LABEL = 'Rodada';

/** "Passo 12 de 240". O total são os passos que existem para ver (numa parada, só os de antes do passo recusado). */
export const stepCounterText = (step: number, total: number): string => `Passo ${step} de ${total}`;

export const OTHER_RULES_VERSION_TEXT =
  'Esta partida foi gravada com outra versão das regras. Ela pode não se repetir igual.';

/** O replay foi até o fim e o resultado do último quadro não é o que ficou guardado (vale também com a mesma versão das regras). */
export const DIVERGED_TEXT = 'Esta partida terminou diferente quando foi reexecutada: as regras mudaram desde que ela foi gravada.';

/** O bloco do Equipar do replay: as numéricas que o seu assento recebeu na rodada (só de leitura). */
export const REPLAY_EQUIP_LABEL = 'Numéricas que você recebeu';

/** O motor costuma dizer o motivo sem ponto final; com ele, a frase não ganha um segundo. */
const withoutFinalDot = (message: string): string => message.trim().replace(/\.+$/, '');

/** "O replay parou no passo 37: <motivo>."; no passo 0 a partida nem chegou a começar. */
export const replayStoppedText = (step: number, message: string): string =>
  step === 0 ? `O replay não pôde começar: ${withoutFinalDot(message)}.` : `O replay parou no passo ${step}: ${withoutFinalDot(message)}.`;

export const UNKNOWN_GAME_TEXT = 'Esta partida não está mais na sua conta.';
export const NO_REPLAY_TEXT = 'Esta partida não tem replay.';
