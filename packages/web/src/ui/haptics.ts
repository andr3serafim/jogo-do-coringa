// A vibração do aparelho (`navigator.vibrate`), para o Slot da Sorte. Mora no JavaScript inicial (o GIRAR a usa): fica mínima. Só age
// onde o navegador a tem e com a aba à vista; como o som, é enfeite, e um erro do navegador nunca chega a quem chama.

/** Vibra `pattern` (ms, ou o padrão vibra-pausa-vibra…). */
export function vibrate(pattern: number | readonly number[]): void {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (document.visibilityState !== 'visible') return;
    navigator.vibrate(typeof pattern === 'number' ? pattern : [...pattern]);
  } catch {
    // O navegador pode recusar (sem gesto, política da página): segue sem vibrar.
  }
}
