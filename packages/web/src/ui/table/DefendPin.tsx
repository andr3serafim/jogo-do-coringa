// O pino de ouro "×2" no selo da Defesa de quem escolheu Defender (spec Defender ×2 §1, §4, §5): entra batendo com a escolha e sai no
// fim da rodada. Os tempos moram em `model/defend-mark.ts`; com `animate` desligado (a mesa que abre, o pulo, o `catchUp`, o movimento
// reduzido), aparece e some sem animar.
//
// Ele é um botão (pedido do autor, 2026-12-15): o toque abre o balão de gelatina das marcas do Coringa com o porquê do ×2, e o mouse e o
// foco abrem a dica (`useMarkTip`, um cartão por vez). Leva `data-sem-pulo`: não manda jogada, e o toque durante uma batida não a pula.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DEFEND_PIN, defendPinTip, DEFEND_PIN_NAME } from '../../model/defend-mark.ts';
import { TipCard } from '../tip/TipCard.tsx';
import { useMarkTip } from './useMarkTip.ts';

/** `owner`: o nome de quem defende, do lado do oponente; sem ele, o pino é seu. */
export function DefendPin({ on, animate, tipId, owner }: { on: boolean; animate: boolean; tipId: string; owner?: string }) {
  const pin = useRef<HTMLButtonElement>(null);
  const [was, setWas] = useState(on);
  const [entering, setEntering] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { open, kind, handlers } = useMarkTip(tipId, pin);
  if (on !== was) {
    setWas(on);
    setEntering(on && animate);
    setLeaving(!on && animate);
  }
  useLayoutEffect(() => {
    if (!entering) return;
    const entry = pin.current?.animate?.(
      [
        { scale: '1.8', opacity: 0 },
        { scale: '1', opacity: 1 },
      ],
      { duration: DEFEND_PIN.inMs, easing: 'cubic-bezier(0.2, 1.5, 0.4, 1)' },
    );
    return () => entry?.cancel();
  }, [entering]);
  useEffect(() => {
    if (!leaving) return;
    const exit = pin.current?.animate?.(
      [
        { scale: '1', opacity: 1 },
        { scale: '0.6', opacity: 0 },
      ],
      { duration: DEFEND_PIN.outMs, easing: 'ease-in', fill: 'forwards' },
    );
    const id = window.setTimeout(() => setLeaving(false), DEFEND_PIN.outMs);
    return () => {
      window.clearTimeout(id);
      exit?.cancel();
    };
  }, [leaving]);
  if (!on && !leaving) return null;
  const text = defendPinTip(owner);
  return (
    <button
      ref={pin}
      type="button"
      data-pino-x2=""
      data-sem-pulo=""
      // O pino que sai não se toca mais.
      tabIndex={on ? undefined : -1}
      aria-label={`${DEFEND_PIN_NAME}: ${text}`}
      aria-expanded={open}
      className="pino-x2"
      {...(on ? handlers : {})}
    >
      <span aria-hidden="true">×2</span>
      {open && on ? <TipCard anchor={pin} kind={kind} name={DEFEND_PIN_NAME} text={text} /> : null}
    </button>
  );
}
