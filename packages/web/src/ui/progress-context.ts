// O nível e o XP de quem está na conta, para as telas. Com o XP desligado no banco, é como se ele não tivesse respondido.
import { useMemo, useSyncExternalStore } from 'react';
import { progressOf, type ProgressSnapshot, type ProgressStore } from '../app/progress.ts';
import { useAccount } from './account-context.ts';

const NOBODY: ProgressSnapshot = { status: 'loading', progress: null };
const nobody = (): ProgressSnapshot => NOBODY;
const silent = () => () => undefined;

export interface ProgressState extends ProgressSnapshot {
  store: ProgressStore | null;
  /** O XP está desligado no banco. */
  off: boolean;
}

export function useProgress(): ProgressState {
  const { account, controller } = useAccount();
  const store = controller === null || account === null ? null : progressOf(controller);
  const snapshot = useSyncExternalStore(store?.subscribe ?? silent, store?.getSnapshot ?? nobody);
  return useMemo(
    () => (snapshot.progress?.on === false ? { store, status: 'failed', progress: null, off: true } : { store, ...snapshot, off: false }),
    [store, snapshot],
  );
}
