// Os textos do nível, do XP e das patentes, os do protótipo aprovado em 26/12/2026 (`docs/superpowers/specs/2026-12-26-progressao-telas-direcoes/`).
import type { XpTable } from '@coringa/protocol';
import type { Progress, XpGame } from './progress.ts';
import { rankOf } from './ranks.ts';

export const JOURNEY_LABEL = 'Jornada';
export const ACHIEVEMENTS_LABEL = 'Conquistas';
export const COLLECTION_LABEL = 'Coleção';
export const SHOP_LABEL = 'Loja';
/** A linha da Jornada, no Início e nela: o que há lá, com o que o banco tem ligado. */
export function journeyLine(progress: Progress | null): string {
  if (progress === null || (progress.coins === null && !progress.achievements)) return 'Seu nível e suas patentes';
  const what = progress.achievements ? 'conquistas' : 'guizos';
  return progress.coins === null || progress.card === null ? `Nível e ${what}` : `Nível, ${what} e Carta do dia`;
}
export const CARD_READY_LINE = 'A carta de hoje está pronta';
export const JOURNEY_GUEST_TEXT = 'Entre com a sua conta para ganhar XP e subir de patente.';
export const JOURNEY_LOADING_TEXT = 'Buscando o seu nível…';
export const MY_LEVEL_TITLE = 'Seu nível';
export const NO_ANSWER_TITLE = 'Sem resposta';
export const NO_ANSWER_TEXT = 'Não deu para buscar o seu nível agora. O que você ganhou está guardado.';
export const TRY_AGAIN_LABEL = 'Tentar de novo';
export const RANKS_TITLE = 'Patentes';
export const MY_RANK_LABEL = 'A sua';
export const LAST_GAMES_TITLE = 'Últimas partidas';
export const NO_GAMES_TEXT = 'Nenhuma ainda. Jogue online até o fim, ou vença no treino, e o XP aparece aqui.';
export const WORTH_TITLE = 'Quanto vale';
export const WORTH_TEXT = 'Só vale partida jogada até o fim. Contra a mesma pessoa, até 3 vitórias por dia; contra convidados, até 100 XP por dia.';
/** Sem os valores: eles são do banco, e `/api/xp` não os traz. */
export const TRAINING_WORTH_TEXT = 'No treino, só a vitória vale, e o bot mais difícil paga mais. São até 100 XP por dia.';
/** O nome de cada fim, o XP dele e se é vitória (os guizos de toda vitória são os mesmos). */
export const worthRows = ({ win, special, final, loss }: XpTable): [string, number, boolean][] => [
  ['Vitória', win, true],
  ['Com golpe especial', special, true],
  ['Com o Juízo Final', final, true],
  ['Derrota até o fim', loss, false],
];

export const numberText = (value: number): string => value.toLocaleString('pt-BR');
/** "+100", "−50" e "0". */
export const signedText = (xp: number): string => `${xp > 0 ? '+' : xp < 0 ? '−' : ''}${numberText(Math.abs(xp))}`;
export const xpText = (xp: number): string => `${signedText(xp)} XP`;
export const levelText = (level: number): string => `Nível ${level}`;
/** "Escudeiro, nível 9". */
export const rankLevelText = (level: number): string => `${rankOf(level).name}, nível ${level}`;
export const accountLevelLabel = (level: number): string => `Sua conta: nível ${level}, ${rankOf(level).name}`;

const DAY_MS = 86_400_000;
const two = (value: number): string => String(value).padStart(2, '0');
const hourText = (date: Date): string => `${date.getHours()}h${two(date.getMinutes())}`;

/** Quantas meias-noites já passaram, na hora deste aparelho: 0 é hoje, e 1, ontem. */
export function daysSince(when: string | Date, now: number): number {
  const midnight = (time: string | number | Date) => new Date(time).setHours(0, 0, 0, 0);
  return Math.round((midnight(now) - midnight(when)) / DAY_MS);
}

/** O dia, na hora deste aparelho: hoje, ontem ou "24/12". */
function dayText(date: Date, now: number): string {
  const days = daysSince(date, now);
  return days === 0 ? 'hoje' : days === 1 ? 'ontem' : `${two(date.getDate())}/${two(date.getMonth() + 1)}`;
}

/** "Hoje", "Ontem", "24/12". */
export function dayLabel(iso: string, now: number): string {
  const day = dayText(new Date(iso), now);
  return day.charAt(0).toUpperCase() + day.slice(1);
}

/** "Hoje, 21h40", "24/12, 23h15". */
export const whenText = (iso: string, now: number): string => `${dayLabel(iso, now)}, ${hourText(new Date(iso))}`;

export const SPECIAL_WIN = 'Vitória com golpe especial';
export const FINAL_WIN = 'Vitória com o Juízo Final';

const TITLES: Record<Exclude<XpGame['reason'], 'WIN'>, string> = {
  LOSS: 'Derrota',
  LEFT: 'Você saiu',
  LEFT_FREE: 'Você saiu',
  OPPONENT_LEFT: 'O adversário saiu',
  NO_RESULT: 'Sem resultado',
  TRAINING: 'Treino',
};

/** Como a partida acabou. O banco só diz que foi vitória: o golpe sai do valor dela, se a tabela de agora ainda o distingue. */
export function gameTitle({ reason, fullXp }: XpGame, table: XpTable | null): string {
  if (reason !== 'WIN') return TITLES[reason];
  if (table === null || fullXp === table.win) return 'Vitória';
  return fullXp === table.special ? SPECIAL_WIN : fullXp === table.final ? FINAL_WIN : 'Vitória';
}

export const INCOMPLETE_NOTE = 'Partida incompleta não vale XP';
const LIMIT_NOTES: Record<XpGame['pool'], string> = {
  GUEST: 'Limite do dia contra convidados',
  PEOPLE: 'Limite do dia com esta pessoa',
  TRAINING: 'Limite do dia no treino',
};

/** No fim do treino. */
export const TRAINING_LIMIT_TEXT = 'Você chegou ao limite de hoje no treino';
export const TRAINING_LOST_TEXT = 'Não deu para registrar o XP deste treino.';

/** Por que ela valeu menos do que valeria, ou nada. */
export function gameNote({ reason, pool, xp, fullXp }: XpGame): string | null {
  if (reason === 'OPPONENT_LEFT' || reason === 'NO_RESULT' || reason === 'LEFT_FREE') return INCOMPLETE_NOTE;
  return reason !== 'LEFT' && xp < fullXp ? LIMIT_NOTES[pool] : null;
}

export const CONCEDE_START = 'Você perde a partida por W.O. e';
/** O que vem depois do preço, na confirmação de desistir. Um preço que não é nenhum dos três fica sem explicação. */
export const concedeExtra = (cost: number): string =>
  cost === 100 ? ' É a segunda saída de hoje: a primeira custa 50.' : cost === 150 ? ' Da terceira saída do dia em diante, custa 150.' : '';

export const UNDERSTOOD_LABEL = 'Entendi';
export const leaveTitle = (count: number): string => (count === 1 ? 'Você saiu de uma partida' : `Você saiu de ${count} partidas`);

/** O que o aviso conta de quem saiu: quando, quanto custou e a queda de nível. `losses` vem da mais velha para a mais nova. */
export function leaveText(losses: readonly XpGame[], now: number): string {
  const [first] = losses;
  const last = losses.at(-1);
  if (first === undefined || last === undefined) return '';
  const days = new Set(losses.map(({ endedAt }) => dayText(new Date(endedAt), now)));
  const day = dayText(new Date(first.endedAt), now);
  const when = `Foi ${day.includes('/') ? 'em ' : ''}${day}`;
  const costs = losses.map(({ xp }) => numberText(Math.abs(xp)));
  const fell = last.levelAfter < first.levelBefore ? ` Com isso, você voltou ao nível ${last.levelAfter}.` : '';
  if (losses.length === 1) {
    return `${when}, às ${hourText(new Date(first.endedAt))}.${fell} Sair antes do fim custa XP: 50 na primeira vez do dia, 100 na segunda e 150 da terceira em diante.`;
  }
  const story =
    losses.length === 2
      ? `${days.size === 1 ? `${when}: a` : 'A'} primeira custou ${costs[0]} e a segunda, ${costs[1]}.`
      : `Custaram, na ordem, ${costs.slice(0, -1).join(', ')} e ${costs.at(-1)} de XP.`;
  return `${story}${fell} Sair antes do fim custa XP.`;
}
