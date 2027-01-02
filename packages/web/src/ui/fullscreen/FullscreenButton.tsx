// O botão da tela cheia na mesa: um carimbo igual ao da consulta e ao do chat, na outra ponta do trilho.
import { FULLSCREEN_LABEL, FULLSCREEN_LEAVE_LABEL } from '../../model/copy.ts';
import { CornersIcon } from './CornersIcon.tsx';
import { toggleFullscreen, useFullscreenChoice, useFullscreenOn } from './fullscreen-context.ts';

export function FullscreenButton() {
  const on = useFullscreenOn();
  const { choice } = useFullscreenChoice();
  return (
    <button
      type="button"
      data-sem-pulo
      aria-label={on ? FULLSCREEN_LEAVE_LABEL : FULLSCREEN_LABEL}
      onClick={toggleFullscreen}
      // De ouro, chama quem quer sempre a tela cheia e saiu dela.
      className={`carimbo ${choice === 'always' && !on ? 'carimbo-ouro' : 'carimbo-tinta'} grid size-11 flex-none place-items-center`}
    >
      <CornersIcon inward={on} />
    </button>
  );
}
