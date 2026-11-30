// A figura de cada jogada da carta tocada (a lista "Jogadas", decisoes.md 2026-11-30 (5) a (10)): o quadrado de tinta só com o desenho, sem
// texto à vista; o nome (o `label`, com o "como J: …" do Selvagem) fica no leitor de tela e na dica do mouse. As figuras dos bônus e da Guarda
// são as mesmas das zonas da mesa; o Sacrifício é pela carta que ele abate (a espada com a chama, o escudo com a chama), o que já separa o
// "como J" do "como Q" do Selvagem. O Selvagem não leva marca própria (2026-11-30 (8)). O "Pôr N K" leva o número de K no canto (só quando há
// mais de uma opção de K: sem ele, as torres seriam iguais no toque). Só desenho (`aria-hidden`).
import type { ReactNode } from 'react';
import type { CardPlay } from '../../model/plays.ts';
import { AttackBuffIcon, DefenseBuffIcon, GuardIcon, SacrificeIcon, StealIcon, TrapIcon } from './icons.tsx';
import { MAIN_ICON } from './controls.tsx';

/** A figura pela chave da jogada (`PLAY_J`, `PLAY_K:2`, `TRAP`, `SACRIFICE:Q`, `STEAL:ATK`). */
function mainIcon(key: string): ReactNode {
  switch (key.split(':')[0]) {
    case 'PLAY_J':
      return <AttackBuffIcon className={MAIN_ICON} />;
    case 'PLAY_Q':
      return <DefenseBuffIcon className={MAIN_ICON} />;
    case 'PLAY_K':
      return <GuardIcon className={MAIN_ICON} />;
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
