// O pino de ouro "×2" no selo da Defesa de quem escolheu Defender (spec Defender ×2 §1, §4, §5): entra batendo com a escolha e sai no
// fim da rodada. Os tempos moram em `model/defend-mark.ts`; com `animate` desligado (a mesa que abre, o pulo, o `catchUp`, o movimento
// reduzido), aparece e some sem animar.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DEFEND_PIN } from '../../model/defend-mark.ts';

export function DefendPin({ on, animate }: { on: boolean; animate: boolean }) {
  const pin = useRef<HTMLSpanElement>(null);
  const [was, setWas] = useState(on);
  const [entering, setEntering] = useState(false);
  const [leaving, setLeaving] = useState(false);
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
  return (
    <span ref={pin} aria-hidden="true" data-pino-x2="" className="pino-x2">
      ×2
    </span>
  );
}
