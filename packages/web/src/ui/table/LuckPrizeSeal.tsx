// O prêmio do Slot da Sorte preso à quina (spec do Slot, item 3): a numérica sorteada, pequena, e o "+X" ao lado do total da fileira, para os
// dois lados da mesa. A carta é só a figura do prêmio: o valor soma na base da fileira, e a conta é a do motor (`attackPower`/`defensePower`).
// Quando a quina acaba, o selo se desfaz na batida do `LuckPrizeLost` (`fadeMs`): uma cópia que só esmaece, escondida do leitor de tela
// (o histórico diz o que aconteceu).
import type { NumCard } from '@coringa/engine';
import { luckPrizeName } from '../../model/copy.ts';
import type { CSSProperties } from 'react';
import { Card } from '../cards/Card.tsx';

export interface LuckPrizeSealProps {
  card: NumCard;
  /** O valor da quina a que o prêmio está preso. */
  value: number;
  row: 'ATK' | 'DEF';
  /** O selo que se desfaz: esmaece em `fadeMs` (a duração da batida, passada ao CSS por `--desfazer-ms`). */
  fadeMs?: number;
  /** O prêmio que a entrega do Slot ainda vai soltar: ocupa o lugar, invisível e fora do leitor de tela (o voo pousa nele). */
  held?: boolean;
}

export function LuckPrizeSeal({ card, value, row, fadeMs, held = false }: LuckPrizeSealProps) {
  const fading = fadeMs !== undefined;
  const hidden = fading || held;
  return (
    <span
      role={hidden ? undefined : 'group'}
      aria-label={hidden ? undefined : luckPrizeName(card, value, row)}
      aria-hidden={hidden ? true : undefined}
      data-premio-slot={value}
      data-premio-id={fading ? undefined : card.id}
      data-premio-retido={held ? '' : undefined}
      data-desfazendo={fading ? '' : undefined}
      className={`inline-flex items-center gap-1 [--mini-h:33px] [--mini-w:24px] ${fading ? 'premio-desfazendo' : ''} ${held ? 'invisible' : ''}`}
      style={fading ? ({ '--desfazer-ms': `${fadeMs}ms` } as CSSProperties) : undefined}
    >
      <Card card={card} size="mini" animated={false} ghost={hidden} />
      <span aria-hidden="true" className="selo-quadra-valor font-texto text-[13px] font-extrabold leading-none tabular-nums pc:text-base">
        +{card.value}
      </span>
    </span>
  );
}
