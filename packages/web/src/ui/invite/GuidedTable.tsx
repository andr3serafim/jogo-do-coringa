// A primeira partida por link de quem nunca jogou (spec 2026-12-28-convite-amigo §3.5): a mesa online de sempre, com as dicas do tutorial. Chega
// por `import()` (`guide-loader.ts`): quem já jogou não a baixa. O oponente não é avisado. Terminou a partida, o tutorial conta como feito.
import { useEffect } from 'react';
import type { KeyValueStore } from '../../model/storage.ts';
import { useKeep } from '../account-context.ts';
import { PlayTable, type PlayTableProps } from '../table/PlayTable.tsx';
import { useHints } from '../table/useHints.tsx';

export type GuidedTableProps = PlayTableProps & { store: KeyValueStore };

export function GuidedTable(props: GuidedTableProps) {
  const { session, store } = props;
  const keep = useKeep(store);
  const { hint, ended } = useHints(session, store);
  useEffect(() => {
    if (ended) keep({ tutorial: 'done' });
  }, [ended, keep]);
  return <PlayTable {...props} hint={hint} />;
}
