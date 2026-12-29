// O correio de quem está na conta, como o banco o devolve (`my_letters` e `take_gift`, `supabase/migrations/`): da carta mais nova para a mais
// velha. A web só mostra; quem diz o que foi lido e pego é ele.
import { isTime, parsePrize, type Prize } from './progress.ts';
import { isRecord } from './storage.ts';

export interface Letter extends Prize {
  id: string;
  body: string;
  sentAt: string;
  /** Já tinha sido aberta antes desta resposta. */
  read: boolean;
  /** O presente já foi pego. */
  taken: boolean;
}

export interface Mail {
  letters: Letter[];
  /** O saldo; `null`: os guizos estão desligados, e nenhum presente se pega. */
  coins: number | null;
}

/** Uma carta, ou `null` se ela não dá para mostrar. */
export function parseLetter(value: unknown): Letter | null {
  const prize = parsePrize(value);
  if (prize === null || !isRecord(value)) return null;
  const { id, body, sentAt, read, taken } = value;
  if (typeof id !== 'string' || id === '' || typeof body !== 'string' || !isTime(sentAt)) return null;
  if (typeof read !== 'boolean' || typeof taken !== 'boolean') return null;
  return { id, body, sentAt, read, taken, ...prize };
}

/** A resposta do banco, ou `null` se ela não dá para mostrar. Uma carta estragada sai, e as boas ficam. */
export function parseMail(value: unknown): Mail | null {
  if (!isRecord(value) || !Array.isArray(value.letters)) return null;
  return {
    letters: value.letters.map(parseLetter).filter((letter) => letter !== null),
    coins: Number.isSafeInteger(value.coins) ? (value.coins as number) : null,
  };
}

/** Tem presente. Também o item que a web não conhece: quem o põe na mochila é o banco. */
export const hasGift = ({ coins, items }: Letter): boolean => coins > 0 || Object.keys(items).length > 0;

/** Tem um presente por pegar. */
export const giftWaits = (letter: Letter): boolean => hasGift(letter) && !letter.taken;
