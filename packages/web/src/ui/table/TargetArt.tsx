// A arte do alvo, no quadrado de papel (decisoes.md 2026-11-28 (7), (10) e (11); 2026-11-30 (6)). O que se rouba (o A): a numérica do
// oponente em miniatura, só com o valor (o naipe não conta para o Roubo), e o disco da fileira dela no canto (a espada do Ataque, o escudo da
// Defesa). O que se quebra (a Armadilha, o Sacrifício): a mira vermelha com só a figura da zona dentro (a espada, o escudo, a torre), sem a
// letra nem o naipe; o Selvagem não se distingue (vale a zona). O texto que ela substitui ("9♦ do Ataque de Bot", "Quebrar o K de Bot") segue
// para o leitor de tela e para a dica do mouse. Só desenho: a carta de verdade tem `data-card-id` e mora na mesa (os voos e as cenas a
// procuram por ele), então aqui não entra a `Card`.
import type { NumCard, SpecialCard } from '@coringa/engine';
import type { ComponentType } from 'react';
import { isRowZone, type RowZone, type TargetZone } from '../../model/copy.ts';
import { MAIN_ICON } from './controls.tsx';
import { AimIcon, AttackIcon, DefenseIcon } from './icons.tsx';

const ROW_ICON: Record<RowZone, ComponentType<{ className?: string }>> = { attackRow: AttackIcon, defenseRow: DefenseIcon };

export function TargetArt({ card, zone }: { card: SpecialCard | NumCard; zone: TargetZone }) {
  if (!isRowZone(zone)) {
    return (
      <span aria-hidden="true" data-arte-alvo={zone} className="grid size-full place-items-center">
        <AimIcon zone={zone} className={MAIN_ICON} />
      </span>
    );
  }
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
