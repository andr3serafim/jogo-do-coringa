// O Defender ×2 (spec `2026-12-14-defender-x2-design.md`): qual marca de Defender a mesa mostra num instante da linha do tempo, e os
// tempos do pino de ouro no selo da Defesa. A regra é do motor (`defending`, regras 16); aqui só se diz quando a mesa a vê.
import type { PlayerId } from '@coringa/engine';
import type { Beat } from './timeline.ts';

/** O pino entra (escala e opacidade) e, quando assenta, o total troca para o dobro; ao sair, o total volta na hora. */
export const DEFEND_PIN = { inMs: 280, outMs: 260 } as const;

/**
 * A marca de Defender de `player` na batida `index`: parte da de antes da linha do tempo (`before`) e segue as batidas até ali. A escolha
 * de Defender (`OrderChosen` com `defend`) liga; o fim da rodada (`InitiativeDecided`) desliga. O motor tira a marca no mesmo `state` do
 * último ataque da rodada: até a batida do fim da rodada, o golpe foi contra a Defesa dobrada, e a mesa a mostra.
 */
export function defendingShown(beats: readonly Beat[], index: number, player: PlayerId, before: boolean): boolean {
  let on = before;
  for (let i = 0; i <= index && i < beats.length; i++) {
    const event = beats[i]!.event;
    if (event.type === 'OrderChosen' && event.defend === true && event.player === player) on = true;
    else if (event.type === 'InitiativeDecided') on = false;
  }
  return on;
}

/** O nome do pino, no balão e no começo do nome do botão. */
export const DEFEND_PIN_NAME = 'Defender ×2';

/** O porquê do ×2, do lado de quem vê (pedido do autor, 2026-12-15): `owner` é o nome do oponente que defende; sem ele, é você. */
export function defendPinTip(owner?: string): string {
  return owner === undefined
    ? 'Você escolheu Defender: a sua Defesa vale o dobro até o fim da rodada.'
    : `${owner} escolheu Defender: a Defesa dele vale o dobro até o fim da rodada.`;
}
