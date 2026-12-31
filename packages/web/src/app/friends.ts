// Os pedidos das telas de amigos ao banco. Nenhum rejeita, nem espera para sempre, e nada de uma conta chega à outra. Só essas telas e o fim da partida
// os fazem: não entram no JavaScript inicial.
import { BLOCKED_CODE, bankCode, type AccountController, type FriendCalls } from './account.ts';
import { ask } from './ask.ts';
import { mailOf } from './mail.ts';

/** A resposta, ainda por ler (`model/friends.ts`). `'off'`: os amigos estão desligados no banco. `null`: sem resposta, e ele pode ter feito o que se pediu. */
export async function askFriends<K extends keyof FriendCalls>(controller: AccountController, call: K, args: FriendCalls[K]): Promise<unknown | 'off' | null> {
  const owner = controller.getSnapshot()?.id;
  let blocked = false;
  const answer = await ask(
    controller,
    (port) =>
      port.friends(call, args).catch((error: unknown) => {
        blocked = bankCode(error) === BLOCKED_CODE;
        throw error;
      }),
    (value) => value ?? 'off',
  );
  if (blocked && controller.getSnapshot()?.id === owner) mailOf(controller).noteBlock(true);
  return answer;
}
