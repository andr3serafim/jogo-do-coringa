// O prêmio do Slot da Sorte preso à quina (spec do Slot, item 3): a numérica sorteada, pequena, e o "+X" ao lado do total da fileira, para os
// dois lados da mesa. A carta é só a figura do prêmio: o valor soma na base da fileira, e a conta é a do motor (`attackPower`/`defensePower`).
import type { NumCard } from '@coringa/engine';
import { luckPrizeName } from '../../model/copy.ts';
import { Card } from '../cards/Card.tsx';

export interface LuckPrizeSealProps {
  card: NumCard;
  /** O valor da quina a que o prêmio está preso. */
  value: number;
  row: 'ATK' | 'DEF';
}

export function LuckPrizeSeal({ card, value, row }: LuckPrizeSealProps) {
  return (
    <span
      role="group"
      aria-label={luckPrizeName(card, value, row)}
      data-premio-slot={value}
      className="mt-1 inline-flex items-center gap-1 [--mini-h:33px] [--mini-w:24px]"
    >
      <Card card={card} size="mini" animated={false} />
      <span aria-hidden="true" className="selo-quadra-valor font-texto text-[13px] font-extrabold leading-none tabular-nums pc:text-base">
        +{card.value}
      </span>
    </span>
  );
}
