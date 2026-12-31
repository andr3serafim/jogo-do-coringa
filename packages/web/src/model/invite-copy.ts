// Os textos do convite a um amigo (spec 2026-12-28-convite-amigo §3): a tela de quem recebe o link e a Sala de espera. Moram aqui, e não no
// `copy.ts`, porque só o pedaço da sala os importa: o `copy.ts` é do JavaScript inicial.

// Quem recebe o link.
export const challengeTitle = (host: string): string => `${host} te desafiou`;
export const ACCEPT_LABEL = 'Aceitar o desafio';
/** Sob o botão, para quem nunca jogou. */
export const GUIDED_NOTE = 'Primeira vez? A mesa mostra o que tocar.';
/** Sala sem ninguém dentro: quem chamou saiu, e não há desafio a aceitar. */
export const emptyRoomTitle = (code: string): string => `Entrar na sala ${code}`;
export const CLOSED_TITLE = 'Esse desafio já fechou';
/** A mesma tela serve a quem errou o código em Jogar online. */
export const CLOSED_TEXT = 'O link vale por 24 horas. Se você digitou o código, confira as letras.';
export const CHALLENGE_BACK_LABEL = 'Criar uma sala e desafiar de volta';

// A Sala de espera.
export const WAITING_TITLE = 'Sala de espera';
export const acceptedTitle = (friend: string): string => `${friend} aceitou!`;
export const againstTitle = (host: string): string => `Contra ${host}`;
export const CALL_TITLE = 'Chame o seu amigo';
export const SEND_LABEL = 'Mandar o convite';
export const COPY_LABEL = 'Copiar o link';
export const LINK_LASTS = 'O link vale por 24 horas. Pode fechar o jogo e voltar depois pelo mesmo link.';
export const tellLabel = (nickname: string): string => `Avisar ${nickname} que cheguei`;

// O que vai na mensagem, antes do link.
export const SHARE_TITLE = 'Jogo do Coringa';
/** `comeback`: por quanto quem desafia perdia na partida que acabou de virar. */
export const challengeText = (comeback: number | null): string =>
  comeback === null ? 'Duvido você me vencer no Jogo do Coringa:' : `Virei uma partida que perdia por ${comeback}. Duvido você me vencer:`;
export const ARRIVED_TEXT = 'Cheguei! Já estou na sala do Jogo do Coringa:';

export const messageCopied = (nickname: string): string => `Recado copiado. Mande para ${nickname}.`;
/** Nas duas falhas, o link aparece logo abaixo. */
export const COPY_BY_HAND = 'Não deu para copiar. Selecione o link e copie à mão:';
export const SHARE_BY_HAND = 'Não deu para compartilhar. Copie o link e mande por onde preferir:';

export const DROPPED_NOTE = 'você saiu da sala; marque pronto de novo';
export const WO_NOTICE = 'Durante a partida, se você sair do navegador por mais de 1 minuto, perde por W.O.';

/** O que falta para a partida começar, do ponto de vista de quem olha. */
export function waitingText(ready: boolean, other: { nickname: string; connected: boolean; ready: boolean }): string {
  if (!other.connected) return `Esperando ${other.nickname} voltar.`;
  if (ready && other.ready) return 'Começando a partida…';
  if (ready) return `Falta só ${other.nickname} tocar em “Estou pronto”.`;
  if (other.ready) return `${other.nickname} já está na mesa. Toque para começar.`;
  return 'A partida começa quando os dois marcarem pronto.';
}
