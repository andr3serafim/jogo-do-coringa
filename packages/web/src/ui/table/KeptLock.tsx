// O cadeado da carta que fica (regra 8, decisoes.md 2026-11-30 (1) e (3); spec `2026-11-30-carta-fica-design.md` §3): pequeno e discreto, no
// vértice do canto superior direito da carta que não foi ao cemitério (metade para fora dela, para a área de toque de 24 px não cobrir a
// carta, que pode ser alvo do Roubo). A figura é o `LockIcon` (16 px; 18 no PC). É um botão com a dica das figuras da mesa (`useMarkTip`:
// mouse, foco e toque, uma por vez), e o texto da dica, só o motivo, é também o nome acessível. Mora no `<li>` da carta, irmão do
// `TableCard` (nunca dentro: a carta pode ser um botão). O toque é só dele (`data-sem-pulo`: não pula a cena).
import { useEffect, useRef } from 'react';
import { KEPT_TEXT } from '../../model/copy.ts';
import type { KeptLock as Lock } from '../../model/kept-locks.ts';
import { useAnim } from '../anim/context.ts';
import { TipCard } from '../tip/TipCard.tsx';
import { LockIcon } from './icons.tsx';
import { useMarkTip } from './useMarkTip.ts';

export function KeptLock({ lock }: { lock: Lock }) {
  const { reduced } = useAnim();
  const button = useRef<HTMLButtonElement>(null);
  const { open, kind, handlers } = useMarkTip(`fica-${lock.cardId}`, button);
  const text = KEPT_TEXT[lock.reason];

  // Chega com um sopro (só `scale` e `opacity`); com movimento reduzido, parado.
  useEffect(() => {
    if (reduced) return;
    const motion = button.current?.animate?.([{ scale: '0.4', opacity: 0 }, { scale: '1.2', opacity: 1, offset: 0.6 }, { scale: '1' }], {
      duration: 320,
      easing: 'ease-out',
    });
    return () => motion?.cancel();
  }, [reduced]);

  return (
    <button
      ref={button}
      type="button"
      data-cadeado-fica={lock.reason}
      data-sem-pulo=""
      aria-label={text}
      aria-expanded={open}
      className="absolute -right-3 -top-3 z-20 grid size-6 cursor-help place-items-center"
      {...handlers}
    >
      <LockIcon className="size-4 pc:size-[18px]" />
      {open ? <TipCard anchor={button} kind={kind} text={text} /> : null}
    </button>
  );
}
