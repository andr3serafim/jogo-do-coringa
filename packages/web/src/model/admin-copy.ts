// Os textos do painel (`docs/superpowers/specs/2026-12-28-painel-jogadores-design.md`, §3). Só a tela dele os importa: nada aqui pesa no
// JavaScript inicial, nem conta a quem lê o arquivo do Início que há um painel.
import type { DeedKind, Period, Player, PlayersPage } from './admin.ts';
import { prizeText } from './items.ts';
import { hasGift, type Letter } from './mail.ts';
import { numberText, whenText } from './progress-copy.ts';
import type { Prize } from './progress.ts';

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

export const WRITE_LABEL = 'Escrever carta';
export const letterTitle = (player: Player): string => `Carta para ${nameIn(player)}`;
export const MESSAGE_LABEL = 'Mensagem';
export const MESSAGE_PLACEHOLDER = 'Parabéns pelo torneio de sábado!';
export const MESSAGE_LIMIT = 300;
export const countText = (length: number): string => `${length} de ${MESSAGE_LIMIT}. Quem recebe não pode responder.`;
export const NO_MESSAGE_TEXT = 'Escreva a mensagem: o presente vai junto dela.';
export const COINS_LIMIT = 1_000;
export const TOO_MANY_COINS_TEXT = `Até ${numberText(COINS_LIMIT)} guizos por carta.`;
export const QUICK_LABEL = 'Guizos prontos';
export const QUICK_COINS = [0, 20, 50, 100, 300] as const;
export const NO_COINS_LABEL = 'Nada';
export const COINS_FIELD_LABEL = 'Guizos de presente';
export const ITEMS_LABEL = 'Itens de presente';
export const SEND_LABEL = 'Mandar carta';
export const sendQuestion = (player: Player): string => `Mandar esta carta a ${nameIn(player)}?`;
export const giftSentence = (prize: Prize): string => (prizeText(prize) === '' ? 'Ela vai sem presente.' : `Vai com ${prizeText(prize)}.`);
export const SURE_LABEL = 'Sim, mandar';
export const BACK_LABEL = 'Voltar';

export const LETTERS_TITLE = 'Cartas enviadas';
/** O presente da carta, também o de um item que esta versão da web não conhece. */
export const giftText = (letter: Letter): string => prizeText(letter) || (hasGift(letter) ? 'Um presente' : 'Sem presente');
export const letterStateText = (letter: Letter): string =>
  letter.taken ? 'presente recebido' : !letter.read ? 'não lida' : hasGift(letter) ? 'lida, presente à espera' : 'lida';
export const UNDO_LABEL = 'Desfazer';
export const UNDO_TITLE = 'Desfazer esta carta?';
/** Verdade também se o presente foi pego depois que a lista chegou. */
export const undoText = (letter: Letter): string =>
  hasGift(letter) ? 'Ela some do correio. Se o presente já foi pego, volta o que a pessoa ainda não gastou.' : 'Ela some do correio.';

export const HISTORY_LABEL = 'Histórico';
export const HISTORY_LOADING_TEXT = 'Buscando os números…';
export const NO_HISTORY_TEXT = 'Não deu para buscar os números agora.';
export const VISITS_TITLE = 'Acessos';
export const PERIOD_LABEL = 'Período';
export type PeriodId = 'day' | 'week' | 'month' | 'all';
export const PERIODS: readonly { id: PeriodId; name: string }[] = [
  { id: 'day', name: 'Hoje' },
  { id: 'week', name: '7 dias' },
  { id: 'month', name: '30 dias' },
  { id: 'all', name: 'Tudo' },
];
/** `day` é só o dia ("2026-12-28"): por `Date` ele seria a meia-noite de Londres, que em Brasília ainda é a véspera. */
export const sinceText = (day: string): string => `Contados desde ${day.split('-').reverse().join('/')}.`;
export const PERIOD_HINT = 'Toque num período para ver os números dele.';
export const HISTORY_FOOT = 'Os acessos contam também quem joga sem conta. O resto, só quem tem.';

const BACK_NOTES: Record<PeriodId, string> = {
  day: 'De quem jogou ontem',
  week: 'De quem jogou nos 7 dias anteriores',
  month: 'De quem jogou nos 30 dias anteriores',
  all: 'Jogaram em mais de um dia',
};

export interface HistoryRow {
  name: string;
  note: string | null;
  value: string;
  alert: boolean;
}

/** As linhas de um período. Mais de 1 partida em cada 10 com alguém saindo é o ponto de rever o que sair custa (progressão, §14). */
export function historyRows(id: PeriodId, period: Period): HistoryRow[] {
  const { visits, signedVisits, newAccounts, active, earlier, back, games, left } = period;
  const many = left * 10 > games;
  const row = (name: string, value: string, note: string | null = null, alert = false): HistoryRow => ({ name, note, value, alert });
  const of = (part: number, whole: number) => `${numberText(part)} de ${numberText(whole)}`;
  return [
    row('Acessos com conta', of(signedVisits, visits)),
    row('Contas novas', numberText(newAccounts)),
    row('Jogaram', numberText(active), 'Online ou no treino'),
    row('Voltaram', of(back, earlier), BACK_NOTES[id]),
    row('Partidas online', numberText(games)),
    row('Acabaram com alguém saindo', of(left, games), many ? 'Passou de 1 em cada 10' : null, many),
  ];
}
