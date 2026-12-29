// A medalha de uma conquista: o fundo, que diz a cor, e a figura, um sobre o outro. É só desenho: a cor vai em texto ao lado.
import type { AchievementId } from '../../model/achievements-copy.ts';
import type { Medal as MedalColor } from '../../model/progress.ts';
import { artUrl } from './art.ts';
import './medal.css';

export interface MedalProps {
  medal: MedalColor;
  /** A figura; `secreta`: a interrogação. Sem ela, o fundo liso, para onde a medalha é miúda. */
  id?: AchievementId | 'secreta';
  /** Por ganhar: em cinza. */
  dim?: boolean;
}

export function Medal({ medal, id, dim = false }: MedalProps) {
  return (
    <span className="cq-medalha" data-apagada={dim ? '' : undefined} aria-hidden="true">
      <img src={artUrl(id === undefined ? `${medal}-lisa` : medal)} alt="" draggable={false} />
      {id === undefined ? null : <img src={artUrl(id)} alt="" draggable={false} />}
    </span>
  );
}
