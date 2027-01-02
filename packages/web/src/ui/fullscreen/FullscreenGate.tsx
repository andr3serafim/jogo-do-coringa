// A pergunta da tela cheia, uma para o jogo inteiro (spec 2027-01-01-tela-cheia §3 a §5). O toque que começa uma partida passa por aqui, e a partida
// só começa com a resposta: a mesa, a abertura, o sorteio e os relógios ainda não existem enquanto ela está aberta.
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useRoute } from '../../app/router.ts';
import { loadFullscreen, saveFullscreen, type FullscreenChoice, type KeyValueStore } from '../../model/storage.ts';
import { enterFullscreen, FullscreenContext, fullscreenSupported, type FullscreenState } from './fullscreen-context.ts';
import { FullscreenAsk } from './FullscreenAsk.tsx';

/** Também a do F11, que não passa pela página. */
const alreadyFull = (): boolean => Boolean(document.fullscreenElement) || window.matchMedia?.('(display-mode: fullscreen)').matches === true;

export function FullscreenGate({ store, children }: { store: KeyValueStore; children: ReactNode }) {
  const [choice, setChoice] = useState(() => loadFullscreen(store));
  const [waiting, setWaiting] = useState<{ start: () => void } | null>(null);

  // Quem sai da tela com a pergunta aberta (o Voltar do navegador) desistiu da partida que ela segurava.
  const route = useRoute();
  const [asked, setAsked] = useState(route);
  if (asked !== route) {
    setAsked(route);
    setWaiting(null);
  }

  const choose = useCallback(
    (next: FullscreenChoice) => {
      setChoice(next);
      saveFullscreen(store, next);
    },
    [store],
  );
  const before = useCallback(
    (start: () => void) => {
      if (choice === 'never' || !fullscreenSupported() || alreadyFull()) return start();
      if (choice === 'ask') return setWaiting({ start });
      enterFullscreen();
      start();
    },
    [choice],
  );
  const value = useMemo<FullscreenState>(() => ({ choice, choose, before }), [choice, choose, before]);

  function answer(yes: boolean, remember: boolean) {
    if (yes) enterFullscreen();
    if (remember) choose(yes ? 'always' : 'never');
    setWaiting(null);
    waiting?.start();
  }

  return (
    <FullscreenContext value={value}>
      {children}
      <FullscreenAsk open={waiting !== null} onAnswer={answer} />
    </FullscreenContext>
  );
}
