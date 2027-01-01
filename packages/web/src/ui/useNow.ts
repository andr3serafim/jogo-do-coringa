// O relógio de quem mostra "há 6 min": anda com a tela parada.
import { useEffect, useState } from 'react';

const STEP_MS = 30_000;

export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), STEP_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}
