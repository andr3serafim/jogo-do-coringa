// A figura de cada jogada da carta tocada (a lista "Jogadas", decisoes.md 2026-11-30 (5) a (14), 2026-12-01 (8)): o quadrado de tinta só com o
// desenho, sem texto à vista; o nome (o `label`, com o "como J: …" do Selvagem) fica no leitor de tela e na dica do mouse. As figuras são
// as cheias do `play-figures.tsx` (2026-12-31). As dos bônus e da Guarda são as letras de papel J, Q e K (as três com o "+" vermelho no canto; o "^^" verde dos bônus saiu em 2026-12-02); a Armadilha é a Coroa de dentes com o A;
// o Sacrifício é o pentagrama com a letra da carta que ele abate (J ou Q), o que já separa o "como J" do "como Q" do Selvagem; o Roubo é o
// "ROUBAR P/" com a figura e o nome da fileira de destino (a espada em pé de prata o Ataque, o escudo azul a Defesa); o Roubo S+, os dois A com o selo S+. O Selvagem não leva marca própria
// (2026-11-30 (8)). O "Pôr N K" leva o número de K no canto (só quando há mais de uma opção de K: sem ele, os K seriam iguais no toque). Só
// desenho (`aria-hidden`).
import type { ReactNode } from 'react';
import type { CardPlay } from '../../model/plays.ts';
import { DeathIcon, FreezeIcon, PoisonIcon, PurifyIcon, SilenceIcon } from './effect-icons.tsx';
import { AbsoluteAttackIcon, AbsoluteDefenseIcon, CardLetterIcon, SacrificeIcon, StealIcon, SuperStealIcon, TrapIcon } from './icons.tsx';
import { MAIN_ICON, PLAY_ICON } from './controls.tsx';
import { MausoleumIcon } from './MausoleumIcon.tsx';

/** A figura pela chave da jogada (`PLAY_J`, `PLAY_K:2`, `TRAP`, `SACRIFICE:Q`, `STEAL:ATK`, `SUPER_STEAL`, `FREEZE:DEF`). */
function mainIcon(key: string, kingCount: number | null, fusionWildCount: number | null, reactivates: boolean): ReactNode {
  // Com os Bônus cheios (regras 27), a figura é a do que a carta faz: arma o Absoluto de novo.
  if (reactivates) return key === 'PLAY_J' ? <AbsoluteAttackIcon className={MAIN_ICON} /> : <AbsoluteDefenseIcon className={MAIN_ICON} />;
  switch (key.split(':')[0]) {
    case 'PLAY_J':
      return <CardLetterIcon letter="J" className={PLAY_ICON} />;
    case 'PLAY_Q':
      return <CardLetterIcon letter="Q" className={PLAY_ICON} />;
    case 'PLAY_K':
      return <CardLetterIcon letter="K" count={kingCount} className={PLAY_ICON} />;
    case 'TRAP':
      return <TrapIcon className={PLAY_ICON} />;
    case 'SACRIFICE':
      return <SacrificeIcon target={key === 'SACRIFICE:Q' ? 'Q' : 'J'} className={PLAY_ICON} />;
    case 'STEAL':
      return <StealIcon row={key === 'STEAL:DEF' ? 'DEF' : 'ATK'} />;
    case 'SUPER_STEAL':
      return <SuperStealIcon className={PLAY_ICON} />;
    case 'POISON':
      return <PoisonIcon className={PLAY_ICON} />;
    case 'DEATH':
      return <DeathIcon className={PLAY_ICON} />;
    case 'SILENCE':
      return <SilenceIcon className={PLAY_ICON} />;
    case 'FREEZE':
      return <FreezeIcon row={key === 'FREEZE:ATK' ? 'ATK' : 'DEF'} className={PLAY_ICON} />;
    case 'PURIFY':
      return <PurifyIcon className={PLAY_ICON} />;
    case 'FUSE_ACES':
      return <>
        <MausoleumIcon className={PLAY_ICON} />
        {fusionWildCount !== null ? (
          <span className="absolute bottom-0 right-0 rounded-full bg-papel px-1 text-xs font-bold leading-tight text-tinta">{3 - fusionWildCount}A</span>
        ) : null}
      </>;
    default:
      return null;
  }
}

export function PlayArt({ play, kingCount, fusionWildCount = null }: { play: CardPlay; kingCount: number | null; fusionWildCount?: number | null }) {
  return (
    <span aria-hidden="true" data-arte-jogada={play.key} className="relative grid size-full place-content-center place-items-center">
      {mainIcon(play.key, kingCount, fusionWildCount, play.reactivates === true)}
    </span>
  );
}
