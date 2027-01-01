// Os textos das telas de amigos (progressão, §7), do protótipo aprovado em 31/12/2026. Só elas importam isto: não entra no JavaScript inicial.
import type { Answer, Received } from './friends.ts';
import { daysSince } from './progress-copy.ts';

export const FRIENDS_LINE = 'Jogue com quem você conhece';
export const FRIENDS_GUEST_TEXT = 'Entre com a sua conta para ter amigos, ver o perfil deles e chamar para uma partida num toque. Sem conta, você segue chamando quem quiser pelo link da sala.';
export const FRIENDS_LOADING_TEXT = 'Buscando os seus amigos…';
export const NO_FRIENDS_TEXT = 'Não deu para buscar os seus amigos agora. Ninguém saiu da lista.';
/** Um botão que ficou sem resposta. */
export const NOT_DONE_TEXT = 'Não deu para guardar agora. Tente de novo.';
export const NICKNAME_TITLE = 'O seu apelido';
export const NICKNAME_TEXT = 'Escolha o seu apelido para ter amigos.';

// ----- A lista -----

export const MINE_TITLE = 'Seus amigos';
export const NOBODY_YET_TEXT = 'Ninguém por aqui ainda. Mande o seu código a quem você conhece: quem pedir aparece nesta tela, e você decide se aceita.';
export const ADD_FRIEND_LABEL = 'Adicionar amigo';
export const SHOW_ALL_LABEL = 'Ver todos';
export const MY_PROFILE_LABEL = 'Ver o seu perfil';
export const fullText = (limit: number): string => `Você já tem ${limit} amigos. Para adicionar outro, remova alguém.`;
export const countText = (many: number, limit: number): string => `${many} de ${limit}`;
/** Só para o leitor de tela, antes do apelido, da patente e do nível, que são o resto do nome do link. */
export const PROFILE_OF_LABEL = 'Ver o perfil de';

export const requestsTitle = (many: number): string => (many === 1 ? 'Pedido de amizade' : 'Pedidos de amizade');
export const SENT_TITLE = 'Esperando resposta';
export const SENT_NOTE = 'Sem resposta, o pedido some em 30 dias.';
export const ACCEPT_LABEL = 'Aceitar';
export const REFUSE_LABEL = 'Recusar';
export const CANCEL_REQUEST_LABEL = 'Cancelar';
export const acceptLabel = (nickname: string): string => `Aceitar ${nickname}`;
export const refuseLabel = (nickname: string): string => `Recusar ${nickname}`;
export const cancelLabel = (nickname: string): string => `Cancelar o pedido a ${nickname}`;

/** "hoje", "ontem" ou "há 5 dias", na hora deste aparelho. */
function agoText(iso: string, now: number): string {
  const days = daysSince(iso, now);
  return days <= 0 ? 'hoje' : days === 1 ? 'ontem' : `há ${days} dias`;
}

const ORIGINS: Record<Received['origin'], string> = { CODE: 'Pelo seu código, ', NICKNAME: 'Pelo seu apelido, ', INVITE: 'Vocês jogaram ', QUEUE: 'Vocês jogaram ' };

/** De onde veio o pedido, e quando. */
export const receivedNote = ({ origin, at }: Pick<Received, 'origin' | 'at'>, now: number): string => `${ORIGINS[origin]}${agoText(at, now)}`;
export const sentNote = (at: string, now: number): string => `Enviado ${agoText(at, now)}`;

// ----- Quem pode te achar -----

export const DOORS_TITLE = 'Quem pode te achar';
export const DOORS_TEXT = 'Quem tem o seu código, ou jogou com você numa sala por link, sempre pode pedir. Você decide se aceita.';
export const FIRST_DOORS_TITLE = 'Quem pode te achar?';
export const FIRST_DOORS_TEXT = 'Por enquanto, só quem tem o seu código ou jogou com você numa sala por link. Quer abrir mais?';
export const FIRST_DOORS_NOTE = 'Você sempre decide se aceita. Dá para mudar isto depois, aqui embaixo.';
export const READY_LABEL = 'Pronto';
export const NICKNAME_DOOR = { label: 'Achar pelo apelido', hint: 'Quem digitar o seu apelido inteiro vê o seu nível e a sua patente, e pode pedir amizade.' };
export const QUEUE_DOOR = { label: 'Pedidos de quem veio da Busca', hint: 'Quem jogar com você em “Buscar oponente” pode pedir amizade no fim da partida.' };
export const barredText = (many: number): string => (many === 1 ? '1 pessoa bloqueada' : `${many} pessoas bloqueadas`);
export const UNBAR_LABEL = 'Desbloquear';
export const unbarLabel = (nickname: string): string => `Desbloquear ${nickname}`;

// ----- O convite para uma partida -----

export const INVITE_TITLE = 'Convite para jogar';
export const NOT_NOW_LABEL = 'Agora não';
export const challengedTitle = (nickname: string): string => `${nickname} te desafiou!`;
export const acceptedTitle = (nickname: string): string => `${nickname} aceitou o desafio!`;
export const roomOpenNote = (hp: number): string => `${hp} de vida. A sala está aberta.`;
export const moreInvitesText = (many: number): string => (many === 1 ? 'E mais 1 convite' : `E mais ${many} convites`);

/** "agora há pouco", "há 6 min" ou "há 2 h": um convite vale 24 horas. */
function momentText(iso: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  return minutes < 5 ? 'agora há pouco' : minutes < 60 ? `há ${minutes} min` : `há ${Math.floor(minutes / 60)} h`;
}
/** A vida da partida, e quando o convite chegou. */
export const invitedNote = (hp: number, at: string, now: number): string => `${hp} de vida, ${momentText(at, now)}`;
export const invitesTitle = (many: number): string => (many === 1 ? INVITE_TITLE : 'Convites para jogar');
export const notNowLabel = (nickname: string): string => `${NOT_NOW_LABEL}, ${nickname}`;

export const CHALLENGE_LABEL = 'Desafiar';
/** O título da janela, e o botão de cada amigo para o leitor de tela. */
export const challengeLabel = (nickname: string): string => `Desafiar ${nickname}`;
export const SEND_INVITE_LABEL = 'Mandar o convite';
export const CANCEL_LABEL = 'Cancelar';
export const challengeNote = (nickname: string): string => `${nickname} vê o convite ao abrir o jogo. A sala espera por 24 horas.`;

export const sentInvitesTitle = (many: number): string => (many === 1 ? 'Convite que você mandou' : 'Convites que você mandou');
export const sentInviteNote = (hp: number, at: string, now: number): string => `${hp} de vida, enviado ${momentText(at, now)}`;
export const OPEN_ROOM_LABEL = 'Abrir a sala';
export const openRoomLabel = (nickname: string): string => `Abrir a sala com ${nickname}`;
export const UNDO_LABEL = 'Desfazer';
export const undoLabel = (nickname: string): string => `Desfazer o convite a ${nickname}`;
export const UNDONE_TEXT = 'Convite desfeito.';
export const UNDONE_CLOSED_TEXT = 'Convite desfeito, e a sala, fechada.';

// A sala que já não espera.
export const closedInviteText = (nickname: string): string =>
  `${nickname} saiu, ou a partida já começou. O convite vale por 24 horas, enquanto a sala estiver aberta.`;
export const challengeBackLabel = (nickname: string): string => `Desafiar ${nickname} de volta`;

// Na Sala de espera.
export const inviteSentTitle = (nickname: string): string => `Convite enviado a ${nickname}`;
export const inviteSentText = (hp: number, nickname: string): string =>
  `${hp} de vida. O aviso aparece quando ${nickname} abrir o jogo. Com pressa? Mande o link também.`;
export const notToldText = (nickname: string): string => `O convite não chegou a ${nickname}. Mande o link da sala.`;

// ----- Os recados -----

/** Quem foi recusado ainda pode ser bloqueado, no próprio recado. */
export const barLabel = (nickname: string): string => `Bloquear ${nickname}`;
export const GONE_REQUEST_TEXT = 'Este pedido não está mais aqui.';
const friendsNow = (nickname: string): string => `Você e ${nickname} agora são amigos.`;

/** O que o banco fez com a resposta a um pedido: ele pode já ter sido aceito em outro aparelho. */
export function answeredText(result: Answer['result'], nickname: string, limit: number): string {
  switch (result) {
    case 'FRIENDS':
      return friendsNow(nickname);
    case 'REFUSED':
      return `Pedido recusado. ${nickname} não recebe aviso.`;
    case 'FULL':
      return `Você já tem ${limit} amigos. Para aceitar ${nickname}, remova alguém antes.`;
    case 'FULL_OTHER':
      return `${nickname} já tem ${limit} amigos. O pedido fica aqui: tente de novo outro dia.`;
    default:
      return GONE_REQUEST_TEXT;
  }
}

/** O pedido que a pessoa cancelou pode ter sido aceito um instante antes. */
export const cancelledText = (result: Answer['result'], nickname: string): string =>
  result === 'OK' ? 'Pedido cancelado.' : result === 'FRIENDS' ? friendsNow(nickname) : GONE_REQUEST_TEXT;
export const barredNowText = (result: Answer['result'], nickname: string): string => (result === 'OK' ? `Você bloqueou ${nickname}.` : GONE_REQUEST_TEXT);
export const unbarredText = (nickname: string): string => `${nickname} pode te pedir amizade de novo.`;

// ----- As janelas -----

export const BAR_LABEL = 'Bloquear';
export const barTitle = (nickname: string): string => `Bloquear ${nickname}?`;
export const barText = (nickname: string, friend: boolean): string =>
  `${nickname} não vai mais te achar, pedir amizade nem te convidar, e não fica sabendo. ${friend ? 'Vocês deixam de ser amigos. ' : ''}A Busca ainda pode juntar vocês numa partida.`;

// ----- Adicionar -----

export const ADD_TITLE = 'Adicionar';
export const ADD_LINE = 'Pelo código ou pelo apelido';
export const CODE_TITLE = 'O seu código';
/** Letra por letra, para o leitor de tela. */
export const codeLabel = (code: string): string => `O seu código: ${[...code].join(' ')}`;
export const SEND_CODE_LABEL = 'Mandar o código';
/** Antes do link, na mensagem. */
export const SHARE_CODE_TEXT = 'Quer jogar o Jogo do Coringa comigo? Me adicione:';
export const CODE_NOTE = 'Quem abrir o link, ou digitar o código, pode te pedir amizade.';
export const NEW_CODE_LABEL = 'Gerar outro código';
export const NEW_CODE_TITLE = 'Gerar outro código?';
export const NEW_CODE_TEXT = 'O de agora para de valer, e os links que você já mandou também. Os seus amigos e os pedidos continuam.';
export const NEW_CODE_CONFIRM = 'Gerar outro';

export const FIND_TITLE = 'Achar um amigo';
export const FIND_FIELD_LABEL = 'Código ou apelido';
export const FIND_HINT = 'O apelido vai inteiro. Maiúsculas, acentos e espaços não importam.';
export const FIND_LABEL = 'Procurar';
export const FINDING_TEXT = 'Procurando…';
export const NOT_FOUND_NOW_TEXT = 'Não deu para procurar agora. Tente de novo.';
export const SELF_TEXT = 'Este é você. Mande o código a um amigo e espere o pedido chegar.';
/** A mesma para quem não existe, para quem não deixou e para quem bloqueou: nada aqui pode dizer qual dos três. */
export const NOBODY_TITLE = 'Ninguém apareceu.';
export const NOBODY_TEXT = 'Confira as letras. Pelo apelido, só aparece quem deixou: se for o caso, peça o código.';
export const FINDS_SPENT_TEXT = 'Você já procurou 100 vezes hoje. Amanhã dá para procurar de novo.';
export const ROOM_CODE_TEXT = 'Este código é de uma sala, não de um amigo.';
export const ENTER_ROOM_LABEL = 'Entrar na sala';
export const ALREADY_FRIENDS_NOTE = 'Vocês já são amigos';
export const ASKED_YOU_NOTE = 'Já te pediu amizade';
export const SEE_PROFILE_LABEL = 'Ver o perfil';
export const ASK_LABEL = 'Pedir amizade';
export const askedText = (nickname: string): string => `Pedido enviado. Quando ${nickname} aceitar, vocês aparecem na lista um do outro.`;
export const addFullText = (nickname: string, limit: number): string => `Você já tem ${limit} amigos. Para adicionar ${nickname}, remova alguém.`;

/** Por que o pedido não saiu. */
export function notAskedText(result: Answer['result'], nickname: string, limit: number): string {
  switch (result) {
    case 'FULL':
      return addFullText(nickname, limit);
    case 'FULL_OTHER':
      return `${nickname} já tem ${limit} amigos. Tente de novo outro dia.`;
    case 'DAY':
      return 'Você já fez 20 pedidos hoje. Amanhã dá para pedir de novo.';
    case 'WAIT':
      return FINDS_SPENT_TEXT;
    default:
      return `${NOBODY_TITLE} ${NOBODY_TEXT}`;
  }
}

/** O link de um código, aberto por quem está sem conta. */
export const LINK_GUEST_TITLE = 'Alguém quer jogar com você';
export const LINK_GUEST_TEXT = 'Entre com a sua conta para pedir amizade.';

// ----- O perfil -----

export const PROFILE_LABEL = 'Perfil';
export const OWN_PROFILE_TITLE = 'O seu perfil';
export const profileTitle = (nickname: string): string => `Perfil de ${nickname}`;
export const OWN_PROFILE_TEXT = 'É assim que os seus amigos veem você. Quem não é seu amigo não abre esta tela.';
export const PROFILE_LOADING_TEXT = 'Abrindo o perfil…';
export const NO_PROFILE_TEXT = 'Não deu para abrir o perfil agora.';
/** Também para quem foi removido ou bloqueado: a tela não diz qual dos dois. */
export const NOT_FRIENDS_TEXT = 'Só amigos veem este perfil.';
export const BACK_TO_FRIENDS_LABEL = 'Voltar aos amigos';
export const PROFILE_STAGE_LABEL = 'Como aparece na abertura';
export const WINS_LABEL = 'Vitórias';
export const winsWord = (wins: number): string => (wins === 1 ? 'vitória online' : 'vitórias online');
export const NO_MEDALS_YET_TEXT = 'Nenhuma medalha ainda.';
export const LATEST_ONLY_LABEL = 'Só as últimas';
export const SECRETS_NOTE = 'As secretas só aparecem quando você também ganhar.';
export const LOOKS_TITLE = 'Decks e Coringas';
export const DECKS_LABEL = 'Decks';
export const JOKERS_LABEL = 'Coringas';
/** A insígnia da patente, quando a pessoa usa uma moldura. */
export const RANK_FRAME_NOTE = 'Insígnia';
export const NO_ITEMS_TEXT = 'Nenhuma moldura nem título ainda.';

export const REMOVE_LABEL = 'Remover';
export const removeTitle = (nickname: string): string => `Remover ${nickname}?`;
export const removeText = (nickname: string): string => `Vocês saem da lista um do outro. ${nickname} não recebe aviso. Para voltar, é só pedir de novo.`;
export const removedText = (nickname: string): string => `Você e ${nickname} não são mais amigos.`;
