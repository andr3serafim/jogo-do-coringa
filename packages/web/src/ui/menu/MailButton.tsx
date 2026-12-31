// O medalhão do correio no Início, ao lado do avatar: abre o correio e diz quantas cartas esperam (painel, §7). É feito no metal da moldura do retrato, e
// muda com ela (`ui/level/frames.ts`).
import { mailLabel } from '../../model/copy.ts';
import { pieceUrl } from '../level/frames.ts';
import { followLink } from './parts.tsx';

export interface MailButtonProps {
  count: number | null;
  /** Enquanto o nível não chega, o medalhão é o da primeira patente. */
  level?: number;
  /** A moldura em uso, no lugar da insígnia. */
  frame?: string | null;
}

export function MailButton({ count, level = 1, frame }: MailButtonProps) {
  const label = mailLabel(count ?? 0);
  return (
    <a href="/correio" onClick={followLink('/correio')} className="conta-correio" aria-label={label} title={label}>
      <img src={pieceUrl('correio', level, frame)} alt="" draggable={false} decoding="async" />
      {count === null || count === 0 ? null : (
        <span className="conta-correio-numero" data-tres={count > 99 ? '' : undefined} style={{ backgroundImage: `url(${pieceUrl('conta', level, frame)})` }}>
          {count}
        </span>
      )}
    </a>
  );
}
