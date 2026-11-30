// A figura de cada jogada da carta tocada (a lista "Jogadas", decisoes.md 2026-11-30 (5) a (10)): o quadrado de tinta só com o desenho, sem
// texto à vista; o nome (o `label`, com o "como J: …" do Selvagem) fica no leitor de tela e na dica do mouse. As figuras dos bônus e da Guarda
// são as letras de ouro J, Q e K (os bônus com o "+"; decisoes.md 2026-11-30 (11)); a Armadilha é a armadilha de frente com o A acima; o
// Sacrifício é o pentagrama com a letra da carta que ele abate (J ou Q), o que já separa o "como J" do "como Q" do Selvagem; o Roubo é a máscara
// com a letra da fileira de destino (J o Ataque, Q a Defesa). O Selvagem não leva marca própria (2026-11-30 (8)). O "Pôr N K" leva o número de K no canto (só quando há
// mais de uma opção de K: sem ele, as torres seriam iguais no toque). Só desenho (`aria-hidden`).
import type { ReactNode } from 'react';
import type { CardPlay } from '../../model/plays.ts';
import { CardLetterIcon, SacrificeIcon, StealIcon, TrapIcon } from './icons.tsx';
import { MAIN_ICON } from './controls.tsx';

/** A figura pela chave da jogada (`PLAY_J`, `PLAY_K:2`, `TRAP`, `SACRIFICE:Q`, `STEAL:ATK`). */
function mainIcon(key: string): ReactNode {
  switch (key.split(':')[0]) {
    case 'PLAY_J':
      return <CardLetterIcon letter="J" plus className={MAIN_ICON} />;
    case 'PLAY_Q':
      return <CardLetterIcon letter="Q" plus className={MAIN_ICON} />;
    case 'PLAY_K':
      return <CardLetterIcon letter="K" className={MAIN_ICON} />;
    case 'TRAP':
      return <TrapIcon className={MAIN_ICON} />;
    case 'SACRIFICE':
      return <SacrificeIcon target={key === 'SACRIFICE:Q' ? 'Q' : 'J'} className={MAIN_ICON} />;
    case 'STEAL':
      return <StealIcon row={key === 'STEAL:DEF' ? 'DEF' : 'ATK'} className={MAIN_ICON} />;
    default:
      return null;
  }
}

export function PlayArt({ play, kingCount }: { play: CardPlay; kingCount: number | null }) {
  return (
    <span aria-hidden="true" data-arte-jogada={play.key} className="relative grid size-full place-items-center">
      {mainIcon(play.key)}
      {kingCount !== null ? (
        <span
          data-conta-k=""
          className="absolute bottom-0 right-0 grid size-6 place-items-center rounded-full bg-ouro font-texto text-sm font-extrabold leading-none tabular-nums text-tinta ring-2 ring-tinta pc:size-7 pc:text-base"
        >
          {kingCount}
        </span>
      ) : null}
    </span>
  );
}
