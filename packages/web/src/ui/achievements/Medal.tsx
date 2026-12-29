// A medalha de uma conquista: o fundo, que diz a cor, e a figura, um sobre o outro. É só desenho: a cor vai em texto ao lado.
import type { AchievementId } from '../../model/achievements-copy.ts';
import type { Medal as MedalColor } from '../../model/progress.ts';
import { artUrl } from './art.ts';
import './medal.css';

export function Medal({ medal, id }: { medal: MedalColor; id: AchievementId }) {
  return (
    <span className="cq-medalha" aria-hidden="true">
      <img src={artUrl(medal)} alt="" draggable={false} />
      <img src={artUrl(id)} alt="" draggable={false} />
    </span>
  );
}
