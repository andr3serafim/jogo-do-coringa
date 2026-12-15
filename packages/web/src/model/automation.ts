// Jogadas automáticas (spec §3.7 e §5). Puro: só decide; quem agenda e envia é a sessão. A ordem automática da spec §3.6 saiu a pedido do
// autor (decisoes.md 2026-11-02 (9), ponto 7): quem tem a iniciativa escolhe sem pressa; online vale o prazo do servidor.
import type { PlayerView } from '@coringa/engine';
import type { PlayerAction } from '@coringa/protocol';

/** Uma janela de reação sem resposta possível: só `PASS`. Não há o que reagir, então a mesa não convida ("Você pode reagir"). */
export function isNoReplyReaction(view: PlayerView, legal: readonly PlayerAction[]): boolean {
  return view.phase.kind === 'REACTION' && legal.length === 1 && legal[0]?.type === 'PASS';
}

/**
 * Uma janela sem resposta e com a mão vazia: só aí o passe é automático (autor, 2026-12-15). Com carta na mão a janela fica aberta, para a
 * carta mostrar o que jogaria e por que agora não joga (as barradas do momento, `blockedActions`), até o Passar ou o prazo.
 */
export function isPassOnlyReaction(view: PlayerView, legal: readonly PlayerAction[]): boolean {
  return isNoReplyReaction(view, legal) && view.self.hand.length === 0;
}
