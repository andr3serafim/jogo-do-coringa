// Os textos do painel (`docs/superpowers/specs/2026-12-28-painel-jogadores-design.md`, §3). Só a tela dele os importa: nada aqui pesa no
// JavaScript inicial, nem conta a quem lê o arquivo do Início que há um painel.
import type { DeedKind, Player, PlayersPage } from './admin.ts';
import { numberText, whenText } from './progress-copy.ts';

export const ADMIN_TITLE = 'Painel';
export const ADMIN_LINE = 'Só a sua conta abre esta tela.';
export const NO_PLAYERS_TEXT = 'Não deu para buscar os jogadores agora.';
export const playersTitle = (total: number): string => `Jogadores (${numberText(total)})`;

export const NAMELESS_LABEL = 'Sem apelido';
export const BLOCKED_LABEL = 'Bloqueada';

/** "Ontem, 21h40"; na conta de quem administra, "Você · hoje, 21h40". */
export function lastPlayedText({ me, lastPlayed }: Player, now: number): string {
  if (lastPlayed === null) return 'Sem partida registrada';
  const when = whenText(lastPlayed, now);
  return me ? `Você · ${when.toLowerCase()}` : when;
}

export const PAGES_LABEL = 'Páginas';
export const PREVIOUS_LABEL = 'Anterior';
export const NEXT_LABEL = 'Próxima';
/** O corte é do banco (`admin_players`). */
const PAGE_SIZE = 20;
/** "21 a 40 de 43". */
export const rangeText = ({ page, total }: PlayersPage): string =>
  `${numberText((page - 1) * PAGE_SIZE + 1)} a ${numberText(Math.min(total, page * PAGE_SIZE))} de ${numberText(total)}`;

/** No meio de uma frase, quem não tem apelido é "esta conta". */
const nameIn = ({ nickname }: Player): string => nickname ?? 'esta conta';
const two = (value: number): string => String(value).padStart(2, '0');

/** "38 min", "8 h 18". */
export const timeText = (minutes: number): string => (minutes < 60 ? `${minutes} min` : `${numberText(Math.floor(minutes / 60))} h ${two(minutes % 60)}`);
/** Os números da ficha, na ordem da tela. */
export const numbersOf = ({ games, wins, minutes, trainings }: Player): [string, string][] => [
  ['Partidas', numberText(games)],
  ['Vitórias', numberText(wins)],
  ['Tempo online', timeText(minutes)],
  ['Treinos vencidos', numberText(trainings)],
];
/** Com o ano: a conta vive mais que ele. */
export function factsText({ level, createdAt }: Player): string {
  const date = new Date(createdAt);
  return `Nível ${level}. Conta criada em ${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()}.`;
}

export const BLOCKED_NOTE_LABEL = 'Bloqueada:';
export const BLOCK_ACCOUNT_LABEL = 'Bloquear conta';
export const UNBLOCK_ACCOUNT_LABEL = 'Desbloquear conta';
export const BLOCK_LABEL = 'Bloquear';
export const UNBLOCK_LABEL = 'Desbloquear';
export const blockTitle = (player: Player): string => `Bloquear ${nameIn(player)}?`;
export const unblockTitle = (player: Player): string => `Desbloquear ${nameIn(player)}?`;
export const BLOCK_TEXT =
  'A conta deixa de jogar online, de ganhar XP e guizos e de abrir o correio. O progresso fica guardado, e você pode desbloquear quando quiser.';
export const UNBLOCK_TEXT = 'A conta volta a jogar online, a ganhar XP e guizos e a abrir o correio, com tudo o que tinha.';
export const REASON_LABEL = 'Motivo';
export const REASON_HINT = 'Só você vê.';
export const NO_REASON_TEXT = 'Escreva o motivo.';

/** Enquanto o banco não responde. */
export const DOING: Record<DeedKind, string> = { send: 'Mandando…', undo: 'Desfazendo…', block: 'Bloqueando…', unblock: 'Desbloqueando…' };

export function doneText(kind: DeedKind, player: Player): string {
  switch (kind) {
    case 'send':
      return `Carta a caminho do correio ${player.nickname === null ? 'desta conta' : `de ${player.nickname}`}.`;
    case 'undo':
      return 'Carta desfeita.';
    case 'block':
      return 'Conta bloqueada.';
    case 'unblock':
      return 'Conta desbloqueada.';
  }
}

/** Repetir é seguro: o banco reconhece o pedido que já fez. */
export const silentText = (kind: DeedKind): string => `Sem resposta. Tentar de novo não ${kind === 'send' ? 'manda' : 'faz'} duas vezes.`;

/** Por que o banco disse não. Os códigos são os dele (`app/admin.ts`). */
export function refusedText(kind: DeedKind, code: string): string {
  if (kind === 'send' && code === 'NMAIL') return 'A carta não foi: esta conta está bloqueada.';
  if (kind === 'send' && code === '55000') return 'A carta não foi: os guizos estão desligados. Ela só pode ir sem presente.';
  return 'O banco recusou o pedido. Nada mudou.';
}
/** No alto da lista, porque a ficha some com a conta. */
export const GONE_TEXT = 'Esta conta não existe mais.';
