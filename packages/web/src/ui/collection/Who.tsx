// Quem é a pessoa, como na abertura da partida: a medalha com a moldura, o título, a patente e o deck. No palco da coleção e no do título, na loja.
import type { Look } from '@coringa/protocol';
import { openingLookText } from '../../model/opening.ts';
import { rankLevelText } from '../../model/progress-copy.ts';
import type { Worn } from '../../model/progress.ts';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { TitleRibbon } from '../level/TitleRibbon.tsx';

export function Who({ level, worn, look }: { level: number; worn: Worn; look: Look }) {
  return (
    <div className="lj-quem">
      <LevelFrame level={level} size="medal" frame={worn.frame}>
        {level}
      </LevelFrame>
      <p>
        <TitleRibbon title={worn.title} />
        <b>{rankLevelText(level)}</b>
        <small>{openingLookText(look)}</small>
      </p>
    </div>
  );
}
