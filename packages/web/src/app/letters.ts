// Os pedidos do correio ao banco: as cartas e o presente de uma delas. Só a tela do correio os faz, e por isso não entram no JavaScript inicial.
// Nenhum rejeita.
import { parseMail, type Mail } from '../model/mail.ts';
import { BLOCKED_CODE, bankCode, type AccountController, type AuthPort } from './account.ts';
import { limited } from './limited.ts';

export type MailAnswer =
  | { kind: 'mail'; mail: Mail }
  | { kind: 'blocked' }
  /** Sem resposta que sirva, ou a conta mudou no caminho. */
  | { kind: 'silent' };

const SILENT: MailAnswer = { kind: 'silent' };

async function ask(controller: AccountController, action: (port: AuthPort) => Promise<unknown>): Promise<MailAnswer> {
  const owner = controller.getSnapshot()?.id;
  if (owner === undefined) return SILENT;
  const same = () => controller.getSnapshot()?.id === owner;
  try {
    const request = controller.run((port) => {
      // O banco responde por quem está na conta neste instante, e o cliente pode ter demorado a chegar.
      if (!same()) throw new Error('a conta mudou');
      return action(port);
    });
    const mail = parseMail(await limited(request));
    return mail === null || !same() ? SILENT : { kind: 'mail', mail };
  } catch (error) {
    return bankCode(error) === BLOCKED_CODE && same() ? { kind: 'blocked' } : SILENT;
  }
}

/** As cartas, que com isso ficam lidas; a resposta ainda diz quais eram novas. */
export const askLetters = (controller: AccountController): Promise<MailAnswer> => ask(controller, (port) => port.letters());

/** Pega o presente da carta. Repetir o mesmo `letter` nunca paga de novo: a resposta que se perdeu volta igual. */
export const askGift = (controller: AccountController, letter: string): Promise<MailAnswer> => ask(controller, (port) => port.takeGift(letter));
