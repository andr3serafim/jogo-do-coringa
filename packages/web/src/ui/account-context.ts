// O que as telas sabem da conta: quem entrou (ou `null`) e o controlador, que o `App` cria e provê. Fora dele (um componente solto, os
// testes) todo mundo é convidado.
import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import type { AccountController } from '../app/account.ts';
import type { Account } from '../model/account.ts';
import { saveChoices, type Choices, type KeyValueStore } from '../model/storage.ts';

export const AccountContext = createContext<AccountController | null>(null);

const nobody = (): null => null;
const never = (): boolean => false;
const silent = () => () => undefined;

/** O que a pessoa escolheu não chegou à conta. */
export function useUnsaved(): boolean {
  const controller = useContext(AccountContext);
  return useSyncExternalStore(controller?.subscribe ?? silent, controller?.unsaved ?? never);
}

/** Guarda uma escolha da pessoa: na conta de quem entrou, ou neste navegador, para o convidado. */
export function useKeep(store: KeyValueStore | undefined): (choices: Choices) => void {
  const controller = useContext(AccountContext);
  return useCallback(
    (choices) => {
      if (controller !== null && controller.getSnapshot() !== null) void controller.keep(choices);
      else if (store !== undefined) saveChoices(store, choices);
    },
    [controller, store],
  );
}

export function useAccount(): { account: Account | null; controller: AccountController | null } {
  const controller = useContext(AccountContext);
  const account = useSyncExternalStore(controller?.subscribe ?? silent, controller?.getSnapshot ?? nobody);
  return { account, controller };
}
