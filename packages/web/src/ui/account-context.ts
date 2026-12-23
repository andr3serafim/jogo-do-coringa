// O que as telas sabem da conta: quem entrou (ou `null`) e o controlador, que o `App` cria e provê. Fora dele (um componente solto, os
// testes) todo mundo é convidado.
import { createContext, useContext, useSyncExternalStore } from 'react';
import type { AccountController } from '../app/account.ts';
import type { Account } from '../model/account.ts';

export const AccountContext = createContext<AccountController | null>(null);

const nobody = (): null => null;
const silent = () => () => undefined;

export function useAccount(): { account: Account | null; controller: AccountController | null } {
  const controller = useContext(AccountContext);
  const account = useSyncExternalStore(controller?.subscribe ?? silent, controller?.getSnapshot ?? nobody);
  return { account, controller };
}
