import { legalActions, type PlayerView } from '@coringa/engine';
import type { PlayerAction, StateMessage } from '@coringa/protocol';

/** As jogadas legais que o cliente pode enviar: `TIMEOUT` e `FORFEIT` são do servidor (nunca aparecem em `legalActions`, mas o tipo permite). */
export function playerActions(view: PlayerView): PlayerAction[] {
  return legalActions(view).filter((action): action is PlayerAction => action.type !== 'TIMEOUT' && action.type !== 'FORFEIT');
}

/** As jogadas do `state`: nenhuma depois que o servidor recebeu a escolha pós-fusão e a retém até o fim da animação. */
export function stateActions(state: Pick<StateMessage, 'view' | 'fusionChoiceReceived'>): PlayerAction[] {
  return state.fusionChoiceReceived ? [] : playerActions(state.view);
}
