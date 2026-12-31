// O retrato na insígnia da patente (progressão, §3.6), ou na moldura que a pessoa usa (§6.5): a foto, a inicial ou o número no meio, e a placa do nível
// embaixo, no metal dela. É só desenho: quem diz o nível e a patente é o texto ao lado, ou o nome do botão que o envolve.
import type { ReactNode } from 'react';
import { rankOf } from '../../model/ranks.ts';
import { frameUrl, pieceUrl, wornFrameUrl } from './frames.ts';
import './level.css';

export interface LevelFrameProps {
  level: number;
  /** `corner`: o canto do Início; `table`: o placar da mesa; `medium`: o fim da partida e o aviso; `large`: a Jornada; `medal`: a abertura; `sample`: a lista das patentes. */
  size: 'corner' | 'table' | 'medium' | 'large' | 'medal' | 'sample';
  plate?: boolean;
  /** A moldura em uso, no lugar da insígnia. Nula, ou uma que a web não conhece: a insígnia. */
  frame?: string | null;
  children?: ReactNode;
}

export function LevelFrame({ level, size, plate = false, frame, children }: LevelFrameProps) {
  const { id } = rankOf(level);
  const worn = wornFrameUrl(frame);
  return (
    <span className="nivel-retrato" data-patente={worn === undefined ? id : undefined} data-moldura={worn === undefined ? undefined : frame} data-tamanho={size} aria-hidden="true">
      <img src={worn ?? frameUrl(id)} alt="" draggable={false} decoding="async" className="nivel-moldura" />
      <span className="nivel-foto">{children}</span>
      {plate ? (
        <span className="nivel-placa" data-tres={level > 99 ? '' : undefined} style={{ backgroundImage: `url(${pieceUrl('placa', level, frame)})` }}>
          {level}
        </span>
      ) : null}
    </span>
  );
}
