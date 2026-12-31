// O tutorial (`/tutorial`, spec do polimento, fatia 4): uma partida de treino de verdade contra o bot Fácil, na semente cujo
// começo ensina uma coisa por vez (`TUTORIAL_SEED`), com uma frase curta por jogada e a carta certa acesa. É a mesma mesa do treino (`local-game.tsx`
// cria a sala e a sessão), com a faixa "Tutorial" e o painel de dica. Não é um roteiro: o jogador joga o que quiser, e a frase certa
// aparece quando a situação acontece (`currentHint`, no modelo). Como em toda partida, a ordem não sai sozinha: quem lê a dica da ordem
// escolhe sem pressa.
//
// Esta tela chega por `React.lazy` (`App.tsx`). O painel e os textos são dela e da primeira partida por link (`GuidedTable`); a semente, só dela: nada disso
// pesa no JavaScript inicial (`scripts/smoke.ts` confere). A semente é sempre a do tutorial, nunca a da URL, e as dicas recomeçam a cada
// vez que a tela abre (o que fica guardado é só `coringa:tutorial`: `done` quando a dica do fim aparece, `skipped` no "Pular").
import { TUTORIAL_SEED } from '@coringa/sim/tutorial';
import { useCallback, useEffect, useState } from 'react';
import { BACK_HOME_LABEL, TRAINING_CONCEDE_WARNING } from '../../model/copy.ts';
import type { TrainingLevel } from '../../model/local-room.ts';
import type { Session } from '../../model/session.ts';
import type { KeyValueStore } from '../../model/storage.ts';
import { TUTORIAL_FAILED_TITLE, TUTORIAL_LOADING_TEXT } from '../../model/tutorial-copy.ts';
import { useKeep } from '../account-context.ts';
import { EndHintNote } from '../table/HintPanel.tsx';
import { PlayTable } from '../table/PlayTable.tsx';
import { useHints } from '../table/useHints.tsx';
import {
  defaultReload,
  goHome,
  loadLocalRoom,
  LocalRoomFailed,
  LocalRoomLoading,
  openLocalRoom,
  useGameDiagnostic,
  type LocalRoomModule,
} from './local-game.tsx';

/** O tutorial joga contra o Fácil (spec §5.1). */
const LEVEL: TrainingLevel = 'facil';

export interface TutorialProps {
  /** Onde as preferências do menu e o `coringa:tutorial` ficam guardados. */
  store: KeyValueStore;
  /** Carrega o módulo da sala local (os testes trocam). Tem que ser estável entre renderizações. */
  load?: () => Promise<LocalRoomModule>;
  /** Recarrega a página, se o módulo não carregar (padrão: `location.reload`). Os testes trocam. */
  reload?: () => void;
}

type Step =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'playing'; session: Session; seedOf: (gameNo: number) => string };

export default function Tutorial({ store, load = loadLocalRoom, reload = defaultReload }: TutorialProps) {
  const [step, setStep] = useState<Step>({ kind: 'loading' });

  // A sala nasce e morre com o efeito (como no treino): vale para o modo estrito, que monta duas vezes, e para o módulo que chega
  // depois de a tela sair de cena (`live`): nesse caso não nasce sala nenhuma, e o timer do bot não vaza.
  useEffect(() => {
    let live = true;
    let dispose: (() => void) | null = null;
    load()
      .then((module) => {
        if (!live) return;
        const game = openLocalRoom(module, { seed: TUTORIAL_SEED, level: LEVEL, store, effects: false });
        dispose = game.dispose;
        setStep({ kind: 'playing', session: game.session, seedOf: game.seedOf });
      })
      .catch(() => {
        dispose?.();
        dispose = null;
        if (live) setStep({ kind: 'failed' });
      });
    return () => {
      live = false;
      dispose?.();
    };
  }, [load, store]);

  switch (step.kind) {
    case 'loading':
      return <LocalRoomLoading>{TUTORIAL_LOADING_TEXT}</LocalRoomLoading>;
    case 'failed':
      return <LocalRoomFailed title={TUTORIAL_FAILED_TITLE} reload={reload} />;
    case 'playing':
      return <TutorialTable session={step.session} seedOf={step.seedOf} store={store} />;
  }
}

interface TutorialTableProps {
  session: Session;
  seedOf: (gameNo: number) => string;
  store: KeyValueStore;
}

function TutorialTable({ session, seedOf, store }: TutorialTableProps) {
  const keep = useKeep(store);
  useGameDiagnostic(session, 'TUTORIAL', LEVEL, seedOf);
  const { hint, ended } = useHints(session, store);

  // A dica do fim vai dentro do painel de fim da partida (o `EndPanel` é um diálogo modal: uma dica fora dele ficaria inerte atrás
  // dele, sem clique, sem foco e fora da árvore de acessibilidade). Aparecer ali é chegar ao fim do tutorial: `done` fica guardado
  // nesse momento, sem "Entendi". Sem o painel de fim aberto (as batidas ainda tocam, ou a pessoa recolheu o painel), a nota não
  // existe, e o tutorial só fica concluído quando ela aparece.
  const markDone = useCallback(() => keep({ tutorial: 'done' }), [keep]);

  return (
    <PlayTable
      session={session}
      store={store}
      training={LEVEL}
      tutorial
      hint={hint}
      endNote={ended ? <EndHintNote onShown={markDone} /> : undefined}
      onNewRoom={goHome}
      newRoomLabel={BACK_HOME_LABEL}
      onExit={goHome}
      concedeWarning={TRAINING_CONCEDE_WARNING}
    />
  );
}
