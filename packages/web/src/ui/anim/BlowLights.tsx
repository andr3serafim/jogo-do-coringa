// As luzes da tela do golpe (impacto no combate §1, §3): a vinheta vermelha do dano em você e o brilho azul da sua defesa. Só acendem com a
// licença da trava de flash (`useBeatPlayer`, `shining`) e seguem até o fim delas, mesmo depois do pulo: o desligar gravado na trava é o do
// fim. A piscada do campo dele é das marcas do campo (`BlowMarks`). Só opacidade, pelo próprio navegador (Web Animations), uma vez: a forma
// (os degradês) mora no CSS; os instantes, em `model/blow-motion.ts`.
import { useEffect, useRef } from 'react';
import { BLOW_MS, GLOW_PEAK, VIGNETTE_PEAK, type Shining } from '../../model/blow-motion.ts';

/** Onde cada luz chega ao pico (fração da duração): a vinheta sobe rápido; o brilho, um pouco mais devagar. */
const PEAK_AT = { vignette: 0.12, glow: 0.18 } as const;

export function BlowLights({ shining }: { shining: Shining | null }) {
  if (shining === null || shining.light === 'flash') return null;
  return (
    <ScreenLight key={shining.serial} light={shining.light} onAt={shining.onAt} peak={shining.light === 'vignette' ? VIGNETTE_PEAK[shining.force ?? 'leve'] : GLOW_PEAK} />
  );
}

function ScreenLight({ light, onAt, peak }: { light: 'vignette' | 'glow'; onAt: number; peak: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const { durationMs } = BLOW_MS[light];
    // A partir do instante que a trava gravou (`onAt`): a luz acende e apaga quando a conta diz, e não quando a camada monta.
    const animation = ref.current?.animate?.(
      [
        { opacity: 0, offset: 0 },
        { opacity: peak, offset: PEAK_AT[light] },
        { opacity: 0, offset: 1 },
      ],
      { duration: durationMs, delay: onAt - performance.now(), easing: 'ease-out', fill: 'both' },
    );
    return () => animation?.cancel();
  }, [light, onAt, peak]);
  return <span ref={ref} aria-hidden="true" data-luz={light === 'vignette' ? 'vinheta' : 'brilho'} className={`luz-golpe ${light === 'vignette' ? 'luz-golpe--vinheta' : 'luz-golpe--brilho'}`} />;
}
