// A tela cheia: o que o navegador diz dela, e o que a pessoa escolheu para quando começa uma partida (quem guarda e pergunta é o `FullscreenGate`).
import { createContext, useContext, useSyncExternalStore } from 'react';
import type { FullscreenChoice } from '../../model/storage.ts';

/** No iPhone, e em alguns navegadores de dentro de apps, ela não existe. */
export const fullscreenSupported = (): boolean => document.fullscreenEnabled === true;

function subscribe(onChange: () => void): () => void {
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
}
const isOn = (): boolean => Boolean(document.fullscreenElement);

export const useFullscreenOn = (): boolean => useSyncExternalStore(subscribe, isOn);

/** Só vale dentro de um toque, antes de qualquer espera. Recusado, o jogo segue como estava. */
export function enterFullscreen(): void {
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined);
}

/** Só a que a página ligou: a do F11 é do navegador. */
export function exitFullscreen(): void {
  if (isOn()) document.exitFullscreen().catch(() => undefined);
}

export function toggleFullscreen(): void {
  if (isOn()) exitFullscreen();
  else enterFullscreen();
}

/** O toque que começa uma partida: `start` corre depois da resposta, ou na hora, se não há o que perguntar. */
export type BeforeMatch = (start: () => void) => void;

export interface FullscreenState {
  choice: FullscreenChoice;
  choose: (choice: FullscreenChoice) => void;
  before: BeforeMatch;
}

export const FullscreenContext = createContext<FullscreenState>({
  choice: 'ask',
  choose: () => undefined,
  before: (start) => start(),
});

export const useFullscreenChoice = (): FullscreenState => useContext(FullscreenContext);
export const useBeforeMatch = (): BeforeMatch => useContext(FullscreenContext).before;
