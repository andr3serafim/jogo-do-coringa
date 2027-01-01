// As marcas dos efeitos ativos num campo (spec 2026-12-31-efeitos-rpg): o medalhão de cada um, com o que falta no selo. Quem envenenou, calou ou
// baixou é o oponente; o gelo é de quem o tem, um por fileira.
import type { PlayerId, RulesConfig } from '@coringa/engine';
import type { ReactNode } from 'react';
import { effectMarkLine, effectMarkName, type EffectMark } from '../../model/effect-copy.ts';
import type { EffectsShown } from '../../model/effects-shown.ts';
import { DeathIcon, FreezeIcon, PoisonIcon, SilenceIcon } from './effect-icons.tsx';
import { MarkFigure } from './MarkFigure.tsx';
import './effects.css';

const ICON = 'efeito-marca';

interface EffectMarksProps {
  player: PlayerId;
  shown: EffectsShown;
  /** O campo é o de quem olha. */
  self: boolean;
  rules: NonNullable<RulesConfig['effects']>;
}

export function EffectMarks({ player, shown, self, rules }: EffectMarksProps) {
  const effects = shown.effects ?? {};
  const marks: Array<[EffectMark, number | undefined, ReactNode]> = [
    ['veneno', effects.poison, <PoisonIcon className={ICON} />],
    ['morte', effects.death, <DeathIcon className={ICON} />],
    ['silencio', effects.silence, <SilenceIcon className={ICON} />],
    ['gelo-atk', effects.freeze?.ATK, <FreezeIcon row="ATK" mark className={ICON} />],
    ['gelo-def', effects.freeze?.DEF, <FreezeIcon row="DEF" mark className={ICON} />],
  ];
  return marks.map(([kind, left, icon]) =>
    left ? (
      // `data-vem`: a do lançamento do oponente guarda o lugar, invisível, até o par chegar; depois, como a sua, entra com o estalo.
      <li
        key={kind}
        data-placa-estado={kind}
        data-efeito=""
        data-vem={shown.arriving.has(kind) ? 'chegando' : shown.fresh.has(kind) ? 'agora' : undefined}
        data-sai={shown.leaving.has(kind) ? '' : undefined}
        aria-hidden={shown.arriving.has(kind) || undefined}
      >
        <MarkFigure kind={kind} id={`${player}-${kind}`} name={effectMarkName(kind, left)} does={effectMarkLine(kind, left, self, rules)} icon={icon} count={left} large />
      </li>
    ) : null,
  );
}
