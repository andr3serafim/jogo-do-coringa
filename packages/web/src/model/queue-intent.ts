// A intenção de buscar, que passa de uma tela à outra (spec 2026-12-22-busca-casual §6): a pessoa tocou agora? volta com que aviso? Mora na
// memória do módulo de propósito, e não no armazenamento: recarregar a página a apaga, e é isso que distingue uma busca nova, que conta, de
// uma recarga, que não conta.

/** Por que a pessoa voltou à busca sem ter pedido: a sala da busca não largou, porque o oponente não chegou. */
export type QueueNotice = 'NO_SHOW';

let fresh = false;
let notice: QueueNotice | null = null;

/** Quem leva a pessoa a `/buscar` diz antes por quê. `fresh`: ela tocou em Buscar (ou em "Buscar de novo", "Buscar outro oponente"). */
export function requestSearch(intent: { fresh: boolean; notice?: QueueNotice }): void {
  fresh = intent.fresh;
  notice = intent.notice ?? null;
}

/** `true` uma vez só, no primeiro `enter` depois de um toque; depois, e numa página recarregada, `false`. */
export function takeFresh(): boolean {
  const taken = fresh;
  fresh = false;
  return taken;
}

/** O aviso da volta. Ler não o gasta: o modo estrito monta a tela duas vezes. */
export function currentNotice(): QueueNotice | null {
  return notice;
}

/** Na saída da tela da busca, e nos testes. */
export function forgetIntent(): void {
  fresh = false;
  notice = null;
}
