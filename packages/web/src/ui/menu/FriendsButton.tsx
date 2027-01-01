// O medalhão dos amigos no Início, à esquerda do correio: abre a lista e diz quantos pedidos e convites esperam (progressão, §7). Irmão do `MailButton`, no mesmo
// metal.
import { friendsLabel } from '../../model/copy.ts';
import { pieceUrl } from '../level/frames.ts';
import type { MailButtonProps } from './MailButton.tsx';
import { followLink } from './parts.tsx';

export function FriendsButton({ count, level = 1, frame }: MailButtonProps) {
  const label = friendsLabel(count ?? 0);
  return (
    <a href="/amigos" onClick={followLink('/amigos')} className="conta-correio am-medalhao" aria-label={label} title={label}>
      <img src={pieceUrl('amigos', level, frame)} alt="" draggable={false} decoding="async" />
      {count === null || count === 0 ? null : (
        <span className="conta-correio-numero" data-tres={count > 99 ? '' : undefined} style={{ backgroundImage: `url(${pieceUrl('conta', level, frame)})` }}>
          {count}
        </span>
      )}
    </a>
  );
}
