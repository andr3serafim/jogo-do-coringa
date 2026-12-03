// O botão barrado por regra (spec `2026-12-02-botao-barrado-balao-design.md` §6.2): em vez de mandar, ele explica. Quem tem um botão assim
// liga este gancho: a dica no mouse e no foco, o balão no clique, no toque e no Enter, uma por vez com as outras da mesa. O id começa em
// `barrado-` para a mesa fechar estes quando chega um `state` de época nova.
import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { LockIcon } from '../table/icons.tsx';
import { currentTip, openTip } from '../table/mark-tip.ts';
import { useMarkTip, type MarkTipHandlers } from '../table/useMarkTip.ts';
import { TipCard } from './TipCard.tsx';

export interface BlockedTip<E extends HTMLElement> {
  anchorRef: RefObject<E | null>;
  open: boolean;
  /** `null` sem motivo: o botão segue como é. */
  handlers: MarkTipHandlers | null;
  tip: ReactNode;
}

/** `reason`: por que o botão está barrado; `null` não barra (e fecha o que estiver aberto dele). */
export function useBlockedTip<E extends HTMLElement>(reason: string | null): BlockedTip<E> {
  const anchorRef = useRef<E>(null);
  const id = `barrado-${useId()}`;
  const { open, kind, handlers } = useMarkTip(id, anchorRef);
  useEffect(() => {
    if (reason === null && currentTip() === id) openTip(null);
  }, [reason, id]);
  if (reason === null) return { anchorRef, open: false, handlers: null, tip: null };
  return { anchorRef, open, handlers, tip: open ? <TipCard anchor={anchorRef} kind={kind} prefer="acima" text={reason} /> : null };
}

/** O selo do botão barrado: o cadeado num disco de papel, no canto de cima. */
export function BlockedSeal() {
  return (
    <span
      aria-hidden="true"
      data-selo-barrado=""
      className="absolute -right-[7px] -top-[7px] z-10 grid size-[22px] place-items-center rounded-full border-2 border-tinta bg-papel"
    >
      <LockIcon className="size-3.5" />
    </span>
  );
}
