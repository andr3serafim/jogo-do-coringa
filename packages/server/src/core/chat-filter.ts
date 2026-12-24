/**
 * Filtro do chat entre desconhecidos (spec 2026-12-24-chat-fala §2.4): só na sala da busca; a sala por link, entre amigos, não o usa. A lista e a
 * leitura das palavras são as do filtro de apelidos. Falha às vezes: é a primeira barreira, não moderação.
 */
import { hasOffense, hasTextDirection } from './nickname-filter.ts';

/** Os finais de endereço mais comuns. Ficam de fora os que se confundem com o fim de uma frase sem espaço (`me`, `to`, `gg`, `top`). */
const TLD = 'com|net|org|br|bet|vip|io|app|dev|xyz|info|link|site|online|club|shop|store|tv|ru|biz|cc';

const CONTACTS: readonly RegExp[] = [
  // `https://…`, `www.…`
  /\bhttps?:|\bwww\./iu,
  // `jogo.com`, `eu@mail.com`; com caminho, qualquer final: `t.me/x`.
  new RegExp(`[\\p{L}\\d-]\\.(?:${TLD})(?![\\p{L}\\d])`, 'iu'),
  /[\p{L}\d-]\.\p{L}{2,}\/\S/iu,
  // `jogo ponto com`, mas não "perdi um ponto com o K".
  /\bponto\s+(?:net|br|com(?!\s+(?!br\b|ponto\b|barra\b)\p{L}))\b/iu,
  // Telefone: 8 dígitos ou mais juntos, ou em dois blocos. As contas do jogo ("300 x 212") não chegam a isso.
  /(?<!\d)(?:\d{8,}|\d{4,5}[-.\s]{1,3}\d{4})(?!\d)/u,
];

/** O que só pesa numa conversa: as siglas, e "macaco" dito a alguém (sozinho é sobrenome, e por isso falta na lista dos apelidos). */
const INSULTS = /(?<!\p{L})(?:vsf|vtnc|tmnc|tnc|pnc|fud(?:er|eu|e|ido|ida)|caraio|seus?\s+macacos?|suas?\s+macacas?)(?!\p{L})/iu;

export type ChatRefusal = 'OFFENSE' | 'CONTACT';

/** O que lê quem escreveu, em cima do campo: pede outra frase, sem acusar. */
export const CHAT_REFUSAL_TEXT: Readonly<Record<ChatRefusal, string>> = {
  OFFENSE: 'Essa mensagem não passa aqui. Escreva de outro jeito.',
  CONTACT: 'Aqui não passam links, e-mails nem telefones.',
};

/** Por que a mensagem não passa entre desconhecidos, ou `null` se passa. */
export function chatRefusal(message: string): ChatRefusal | null {
  if (hasTextDirection(message)) return 'OFFENSE';
  // Os caracteres invisíveis partem a palavra para o filtro, e não para quem lê.
  const text = message.replace(/\p{Cf}/gu, '');
  if (CONTACTS.some((pattern) => pattern.test(text))) return 'CONTACT';
  if (INSULTS.test(text) || hasOffense(text)) return 'OFFENSE';
  // "merdaaa": a letra esticada vale por uma ou por duas.
  const once = text.replace(/(\p{L})\1{2,}/giu, '$1');
  const twice = text.replace(/(\p{L})\1{2,}/giu, '$1$1');
  if (hasOffense(once) || hasOffense(twice)) return 'OFFENSE';
  // "vai a m e r d a": três letras soltas ou mais, em seguida, valem juntas.
  const spelled = text.replace(/(?<![\p{L}\d])[\p{L}\d@$](?:[^\p{L}\d]+[\p{L}\d@$](?![\p{L}\d])){2,}/gu, (run) => run.replace(/[^\p{L}\d@$]+/gu, ''));
  return spelled !== text && hasOffense(spelled) ? 'OFFENSE' : null;
}
