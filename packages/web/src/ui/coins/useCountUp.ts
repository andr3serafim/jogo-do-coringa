// O saldo que sobe em passos quando a carteira muda na tela. O primeiro valor aparece pronto; o que desce, e o movimento reduzido, trocam na hora.
import { useEffect, useRef, useState } from 'react';

const STEP_MS = 40;
const MAX_STEPS = 15;

export interface CountUp {
  shown: number | null;
  /** Já subiu nesta tela: o guizo do saldo balança. */
  rang: boolean;
}

export function useCountUp(value: number | null, reduced: boolean): CountUp {
  const [state, setState] = useState<CountUp>({ shown: value, rang: false });
  const last = useRef(value);

  useEffect(() => {
    const from = last.current;
    if (value === from) return;
    if (value === null || from === null || value < from || reduced) {
      last.current = value;
      setState(({ rang }) => ({ shown: value, rang: rang || (value !== null && from !== null && value > from) }));
      return;
    }
    const steps = Math.min(value - from, MAX_STEPS);
    let step = 0;
    const timer = setInterval(() => {
      step++;
      last.current = from + Math.round(((value - from) * step) / steps);
      setState({ shown: last.current, rang: true });
      if (step === steps) clearInterval(timer);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [value, reduced]);

  return state;
}
