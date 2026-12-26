// Textos das telas de início e de entrada (pt-BR).
import type { Refusal } from '../model/nickname-claim.ts';

export const NICKNAME_ERROR = 'Apelido inválido: use de 1 a 20 caracteres, sem caracteres de controle.';
const REFUSALS: Record<Refusal, string> = {
  TAKEN: 'Esse apelido já tem dono. Escolha outro.',
  TOO_SOON: 'Você trocou de apelido há pouco. Ainda não dá para trocar de novo.',
  BLOCKED: 'Esse apelido não pode. Escolha outro.',
  INVALID: NICKNAME_ERROR,
};
/** Por que o apelido não foi reservado; na troca cedo demais, com o dia em que ela abre. */
export const refusalText = ({ reason, until }: { reason: Refusal; until?: string }): string =>
  reason === 'TOO_SOON' && until !== undefined
    ? `Você trocou de apelido há pouco. A próxima troca abre em ${new Date(until).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}.`
    : REFUSALS[reason];
export const keptText = (nickname: string): string =>
  `Não deu para guardar o apelido novo agora. Você joga como ${nickname}, e pode tentar de novo depois.`;
export const CLAIMED_TEXT = 'Esse apelido agora é só seu.';
export const CHANGE_HINT = 'Troca só a cada 30 dias.';
export const STORAGE_WARNING = 'Seu navegador não guarda dados desta página: se recarregar, você perde o lugar na sala';
export const ROOM_MISSING = 'Essa sala não existe ou já expirou';
export const ROOM_FULL = 'Essa sala já está com dois jogadores';
export const TOO_MANY = 'Muitas tentativas; espere um minuto';
export const OFFLINE = 'Sem conexão';

// Lobby (spec §2.3)
export const LOBBY_WO_NOTICE = 'Durante a partida, se você sair do navegador por mais de 1 minuto, perde por W.O.';
export const LOBBY_DROPPED = 'você saiu da sala; marque pronto de novo';
export const LINK_COPIED = 'Link copiado';
export const COPY_FAILED = 'Não deu para copiar. Selecione o link acima e copie à mão.';
export const SHARE_FAILED = 'Não deu para compartilhar. Copie o link e mande por onde preferir.';
