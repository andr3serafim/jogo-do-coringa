// O número do envelope e se a conta está bloqueada, para as telas.
import { useMemo, useSyncExternalStore } from 'react';
import { mailOf, type MailSnapshot, type MailStore } from '../app/mail.ts';
import { useAccount } from './account-context.ts';

const NOBODY: MailSnapshot = { count: null, blocked: false };
const nobody = (): MailSnapshot => NOBODY;
const silent = () => () => undefined;

export interface MailState extends MailSnapshot {
  store: MailStore | null;
}

export function useMail(): MailState {
  const { account, controller } = useAccount();
  const store = controller === null || account === null ? null : mailOf(controller);
  const snapshot = useSyncExternalStore(store?.subscribe ?? silent, store?.getSnapshot ?? nobody);
  return useMemo(() => ({ store, ...snapshot }), [store, snapshot]);
}
