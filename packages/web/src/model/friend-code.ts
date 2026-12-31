// O código de amigo, como se digita, como se lê e como vai no link. Quem diz de quem ele é, é o banco; isto só serve ao link e à tela.
import { CODE_ALPHABET } from '@coringa/protocol';

/** As letras são as do código de sala, e são oito: um não se confunde com o outro. */
const PATTERN = new RegExp(`^[${CODE_ALPHABET}]{8}$`);

/** O código, em maiúsculas e sem espaço nem hífen; `null` se não é um. */
export function normalizeFriendCode(input: string): string | null {
  const code = input.replace(/[\s-]+/g, '').toUpperCase();
  return PATTERN.test(code) ? code : null;
}

/** De quatro em quatro: "K7RT 2MXP". */
export const friendCodeText = (code: string): string => `${code.slice(0, 4)} ${code.slice(4)}`;

export const friendLink = (origin: string, code: string): string => `${origin}/amigo/${code}`;
