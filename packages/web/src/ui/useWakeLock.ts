// A tela acesa durante a espera (spec 2026-12-22-busca-casual §2.2): sem isto, o celular apaga, a conexão cai e a pessoa perde o oponente. O
// navegador solta o pedido quando a página some; ao voltar, pede de novo. Sem suporte, ou recusado (bateria fraca), segue sem ele, em silêncio.
import { useEffect } from 'react';

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let live = true;
    let held: Pick<WakeLockSentinel, 'release'> | null = null;
    const drop = (lock: Pick<WakeLockSentinel, 'release'> | null) => void lock?.release().catch(() => undefined);
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (lock) => {
          if (!live) {
            drop(lock);
            return;
          }
          drop(held);
          held = lock;
        },
        () => undefined,
      );
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', ask);
      drop(held);
    };
  }, [active]);
}
