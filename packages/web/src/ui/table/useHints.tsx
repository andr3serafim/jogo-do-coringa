// As dicas do tutorial numa mesa qualquer: a do treino guiado (`Tutorial`) e a da primeira partida por link (`GuidedTable`). O modelo
// (`model/tutorial.ts`) só lê a vista e a lista legal: aqui se guardam as que já passaram e se monta o painel.
import { useState } from 'react';
import type { Session } from '../../model/session.ts';
import type { KeyValueStore } from '../../model/storage.ts';
import { acknowledgeHint, advanceHint, currentHint, NO_HINT, tutorialOver, type HintFlow, type Situation } from '../../model/tutorial.ts';
import { useKeep } from '../account-context.ts';
import { useSession } from '../useSession.ts';
import { HintPanel } from './HintPanel.tsx';
import type { TableHint } from './Table.tsx';

export interface Hints {
  /** O que a mesa mostra; `undefined` depois do "Pular" e depois do fim. */
  hint: TableHint | undefined;
  /** A partida acabou com as dicas ligadas. */
  ended: boolean;
}

export function useHints(session: Session, store: KeyValueStore): Hints {
  const keep = useKeep(store);
  const { state, legal, equipDraft, equipConfirmed, drawing } = useSession(session);
  const [picked, setPicked] = useState<string | null>(null);
  const situation: Situation | null =
    state === null ? null : { view: state.view, events: state.events, legal, draft: equipDraft, picked, confirmed: equipConfirmed !== 'none' };
  // As vistas e a fila moram só aqui (recarregar recomeça); a cada `state` novo o fluxo avança (ajuste durante o desenho, como a `Table` faz
  // com as linhas do histórico: sem um desenho a mais com a dica velha).
  const [flow, setFlow] = useState<HintFlow>(NO_HINT);
  const [lastState, setLastState] = useState<typeof state>(null);
  if (state !== lastState) {
    setLastState(state);
    if (situation !== null) setFlow(advanceHint(flow, situation));
  }
  const [skipped, setSkipped] = useState(false);
  if (skipped || tutorialOver(flow)) return { hint: undefined, ended: false };

  // O sorteio da iniciativa cobre a mesa travada: a frase espera por ela.
  const current = situation === null || drawing ? null : currentHint(flow, situation);
  return {
    hint: {
      lit: current?.lit ?? null,
      onPickNumeric: setPicked,
      panel: (
        <HintPanel
          hint={current}
          onGotIt={() => setFlow(acknowledgeHint(flow))}
          onSkip={() => {
            keep({ tutorial: 'skipped' });
            setSkipped(true);
          }}
        />
      ),
    },
    ended: flow.asking === 'end',
  };
}
