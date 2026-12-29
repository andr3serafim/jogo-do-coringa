// Os textos do painel (`docs/superpowers/specs/2026-12-28-painel-jogadores-design.md`, §3). Só a tela dele os importa: nada aqui pesa no
// JavaScript inicial, nem conta a quem lê o arquivo do Início que há um painel.
import type { Player, PlayersPage } from './admin.ts';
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
