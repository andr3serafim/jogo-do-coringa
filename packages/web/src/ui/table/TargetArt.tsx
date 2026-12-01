// A arte do alvo que quebra uma especial do oponente (a Armadilha, o Sacrifício), no quadrado de papel (decisoes.md 2026-11-30 (6) e (11)): a
// mira vermelha com só a figura da zona dentro (a espada, o escudo, a torre), sem a letra nem o naipe; o Selvagem não se distingue (vale a
// zona). O texto que ela substitui ("Quebrar o K de Bot") segue para o leitor de tela e para a dica do mouse. O Roubo não tem mais quadrado:
// o alvo dele é a numérica tocada na mesa (decisoes.md 2026-12-01 (11)). Só desenho: a carta de verdade tem `data-card-id` e mora na mesa
// (os voos e as cenas a procuram por ele), então aqui não entra a `Card`.
import type { BuffZone } from '../../model/copy.ts';
import { MAIN_ICON } from './controls.tsx';
import { AimIcon } from './icons.tsx';

export function TargetArt({ zone }: { zone: BuffZone }) {
  return (
    <span aria-hidden="true" data-arte-alvo={zone} className="grid size-full place-items-center">
      <AimIcon zone={zone} className={MAIN_ICON} />
    </span>
  );
}
