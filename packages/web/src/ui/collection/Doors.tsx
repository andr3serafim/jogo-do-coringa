// As portas da loja e da coleção, na Jornada. Com a loja fechada, só a da coleção.
import { COLLECTION_LINE, DOORS_LABEL, SHOP_DOOR_LINE, SHOP_LABEL } from '../../model/collection-copy.ts';
import type { Piece } from '../../model/items.ts';
import { COLLECTION_LABEL } from '../../model/progress-copy.ts';
import { pieceUrl } from '../coins/art.ts';
import { followLink } from '../menu/parts.tsx';

function Door({ to, art, name, line }: { to: string; art: Piece; name: string; line: string }) {
  return (
    <a href={to} onClick={followLink(to)} className="carimbo carimbo-papel lj-porta">
      <img src={pieceUrl(art)} alt="" draggable={false} />
      <b>{name}</b>
      <span>{line}</span>
    </a>
  );
}

export function Doors({ shop }: { shop: boolean }) {
  return (
    <nav aria-label={shop ? DOORS_LABEL : COLLECTION_LABEL} className="lj-portas">
      {shop ? <Door to="/loja" art="moldura-casa" name={SHOP_LABEL} line={SHOP_DOOR_LINE} /> : null}
      <Door to="/colecao" art="titulo" name={COLLECTION_LABEL} line={COLLECTION_LINE} />
    </nav>
  );
}
