/**
 * Filtro de apelidos da busca casual (spec 2026-12-22-busca-casual §4.3): só entre desconhecidos; a sala por link não o usa. Compara palavras
 * inteiras, para não barrar nomes comuns (Picasso, Computador). Falha às vezes: é a primeira barreira, não moderação.
 */

/** Controles de direção do texto: embaralham a tela de quem lê. */
const DIRECTION = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/;

const SWAPS: Readonly<Record<string, string>> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

/** Sem acento e em caixa baixa. Fora da lista de propósito: sobrenomes e palavras comuns (Pinto, Rola, Macaco, Piranha, Mongol). */
const BLOCKED: ReadonlySet<string> = new Set(
  `
  merda merdas bosta bostas caralho caralhos krl porra porras foda fodas foder fodase fodam fodido fodida foderam
  puta putas puto putos putaria putinha fdp filhodaputa pqp puteiro prostituta vagabunda vagabundas vadia vadias arrombado arrombada
  arrombados cu cus cuzao cuzona cuzinho buceta bucetas boceta bocetas xoxota xereca xota pica picas piroca pirocas rolao penis vagina
  punheta punheteiro punheteira siririca boquete boqueteiro boqueteira gozar gozada gozei porno pornografia sexo tesao tarado tarada
  estupro estuprador estuprar pedofilo pedofila pedofilia
  viado viados viadinho viadao bicha bichona boiola boiolas baitola baitolas sapatao sapatona traveco travecos
  crioulo crioula crioulos negrada nazista nazistas nazi hitler
  retardado retardada retardados mongoloide debiloide aleijado aleijada
  fuck fucker fucking shit bitch cunt dick pussy nigger nigga faggot whore
  `
    .trim()
    .split(/\s+/),
);

export function isNicknameAllowed(nickname: string): boolean {
  if (DIRECTION.test(nickname)) return false;
  const plain = nickname
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[013457@$]/g, (char) => SWAPS[char] ?? char);
  const words = plain.split(/[^\p{L}]+/u).filter((word) => word !== '');
  // O pássaro ("Pica-Pau") não é ofensa; "pica" sozinha é.
  const judged = words.filter((word, i) => !(word === 'pica' && words[i + 1] === 'pau'));
  if (judged.some((word) => BLOCKED.has(word))) return false;
  // Letras soltas ("m e r d a") só valem juntas quando o apelido inteiro é assim.
  return !(words.every((word) => [...word].length === 1) && BLOCKED.has(words.join('')));
}
