// A arte do alvo que se rouba (decisoes.md 2026-11-28 (7), (10) e (11)): a numérica do oponente em miniatura, só com o valor (o naipe não conta
// para o Roubo), e o disco da fileira dela no canto (a espada do Ataque, o escudo da Defesa). O texto que ela substitui ("9♦ do Ataque de Bot",
// "−9 para Bot") segue para o leitor de tela e para a dica do mouse. Só desenho: a carta de verdade tem `data-card-id` e mora na mesa (os voos e
// as cenas a procuram por ele), então aqui não entra a `Card`. Os alvos que quebram uma especial do oponente não têm arte (2026-11-28 (11)): são
// botões de texto, os `TwoLine` do `ActionBar`.
import type { NumCard, SpecialCard } from '@coringa/engine';
import type { ComponentType } from 'react';
import type { RowZone } from '../../model/copy.ts';
import { AttackIcon, DefenseIcon } from './icons.tsx';

const ROW_ICON: Record<RowZone, ComponentType<{ className?: string }>> = { attackRow: AttackIcon, defenseRow: DefenseIcon };

export function TargetArt({ card, zone }: { card: SpecialCard | NumCard; zone: RowZone }) {
  const RowIcon = ROW_ICON[zone];
  return (
    <span aria-hidden="true" data-arte-alvo={zone} className="relative grid size-full place-items-center">
      <span className="flex h-11 w-8 items-center justify-center rounded-[3px] border-2 border-tinta bg-papel font-texto text-[19px] font-extrabold leading-none tabular-nums text-tinta pc:h-[50px] pc:w-9 pc:text-2xl">
        {card.kind === 'NUM' ? card.value : ''}
      </span>
      <RowIcon className="absolute bottom-0 right-0 size-6 rounded-full bg-papel p-px ring-2 ring-tinta pc:size-7" />
    </span>
  );
}
