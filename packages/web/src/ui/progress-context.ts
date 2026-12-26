// O nível e o XP de quem está na conta, para as telas. Com o XP desligado no banco, é como se ele não tivesse respondido.
import { useMemo, useSyncExternalStore } from 'react';
import { progressOf, type ProgressSnapshot, type ProgressStore } from '../app/progress.ts';
import { useAccount } from './account-context.ts';

const NOBODY: ProgressSnapshot = { status: 'loading', progress: null };
const nobody = (): ProgressSnapshot => NOBODY;
const silent = () => () => undefined;

export function useProgress(): ProgressSnapshot & { store: ProgressStore | null } {
  const { account, controller } = useAccount();
  const store = controller === null || account === null ? null : progressOf(controller);
  const snapshot = useSyncExternalStore(store?.subscribe ?? silent, store?.getSnapshot ?? nobody);
  return useMemo(
    () => (snapshot.progress?.on === false ? { store, status: 'failed', progress: null } : { store, ...snapshot }),
    [store, snapshot],
  );
}
