// Os textos da busca de oponente (spec 2026-12-22-busca-casual §2; aprovados no protótipo). Os do painel Buscar, em Jogar online, ficam no
// `copy.ts`: só eles entram no JavaScript inicial.
import type { QueueEndReason } from '@coringa/protocol';
import { BLOCKED_TEXT, BLOCKED_TITLE, PRIVACY_WORD } from './copy.ts';

export const SEARCHING_TITLE = 'Procurando oponente…';
export const RECONNECTING_TITLE = 'Reconectando…';
export const SLOW_LINE = 'Está demorando. Pode não haver ninguém agora.';
export const RETRY_LINE = 'O oponente não respondeu. Procurando outro…';
export const NO_SHOW_LINE = 'O oponente não chegou. Procurando outro…';
export const WHO_LABEL = 'Quem será?';
export const NOBODY_LABEL = 'Ninguém';
export const TIPS_TITLE = 'Você sabia?';

export const CANCEL_LABEL = 'Cancelar';
export const LEAVE_AND_TRAIN_LABEL = 'Sair e treinar';
export const LEAVE_INTRO = 'Enquanto isso, você pode sair da busca e:';
export const TRAIN_LABEL = 'Treinar com o bot';
export const INVITE_LABEL = 'Chamar um amigo';
export const LEAVE_AND_INVITE_LABEL = 'Sair da busca e chamar um amigo';
export const SEARCH_AGAIN_LABEL = 'Buscar de novo';
export const CHANGE_NICKNAME_LABEL = 'Trocar apelido';
export const TRY_AGAIN_LABEL = 'Tentar de novo';
export const OTHER_TAB_TITLE = 'A busca está aberta em outra aba';
export const OTHER_TAB_LINE = 'Para buscar aqui, a outra aba vai ser desconectada.';
export const USE_HERE_LABEL = 'Usar aqui';

export const FOUND_TITLE = 'Oponente encontrado!';
export const PLAY_LABEL = 'Jogar';
/** Na sala da busca, que larga sozinha: os dois acabaram de confirmar. */
export const PREPARING_LINE = 'Preparando a partida…';
/** No fim da partida da busca, no lugar de "Nova sala". */
export const OTHER_OPPONENT_LABEL = 'Buscar outro oponente';
export const waitingFor = (nickname: string): string => `Esperando ${nickname}…`;

/** Quanto tempo o aviso de um par que falhou fica no lugar da linha de estado. */
export const NOTICE_LINE_MS = 8_000;

export type WaitStage = 'searching' | 'slow';

/** A partir daqui a tela admite a demora e destaca a saída para o treino. */
export const SLOW_AT_MS = 30_000;

export function waitStage(elapsedMs: number): WaitStage {
  return elapsedMs >= SLOW_AT_MS ? 'slow' : 'searching';
}

/** `12_000` → `0:12`. Os relógios dos dois lados podem diferir um pouco: nunca negativo. */
export function clockText(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export interface EndCopy {
  title: string;
  line: string;
}

const END: Record<QueueEndReason | 'REFUSED', EndCopy> = {
  TIMEOUT: { title: 'Ninguém apareceu desta vez', line: 'Você procurou por 3 minutos.' },
  NO_ANSWER: { title: 'Você saiu da busca', line: 'Você não respondeu a tempo.' },
  FULL: { title: 'Muita gente buscando agora', line: 'Tente em instantes.' },
  DAY_LIMIT: { title: 'A busca atingiu o limite de hoje', line: 'Volte mais tarde ou chame um amigo pelo link.' },
  BAD_NICKNAME: { title: 'Escolha outro apelido', line: 'Este não pode ser usado na busca.' },
  ACCOUNT_BLOCKED: { title: BLOCKED_TITLE, line: `${BLOCKED_TEXT} ${PRIVACY_WORD}.` },
  REFUSED: { title: 'Não deu para buscar agora', line: 'Tente de novo em instantes.' },
};

/** O título e a linha de cada fim da busca. Um servidor mais novo que a aba pode mandar um motivo que ela não conhece. */
export function endCopy(reason: QueueEndReason | 'REFUSED'): EndCopy {
  return (END as Partial<typeof END>)[reason] ?? END.REFUSED;
}
