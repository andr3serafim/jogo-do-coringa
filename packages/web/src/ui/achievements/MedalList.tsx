// Todas as medalhas de uma partida, por cima do painel do fim: ninguém sai da sala, e a Revanche continua esperando. É irmã do painel, e vem depois dele
// na página (o `Modal.tsx` diz por quê; o balão do chat também mora no último diálogo aberto).
import { useId } from 'react';
import { copyOf, medalsTitle, medalText } from '../../model/achievements-copy.ts';
import { knownWon } from '../../model/achievements.ts';
import { BACK_LABEL } from '../../model/copy.ts';
import { ownedItems } from '../../model/items.ts';
import type { Won } from '../../model/progress.ts';
import { pieceUrl } from '../coins/art.ts';
import { Coins } from '../coins/Coin.tsx';
import { Modal } from '../table/Modal.tsx';
import { Medal } from './Medal.tsx';
import './notice.css';

export function MedalList({ open, won, onClose }: { open: boolean; won: readonly Won[]; onClose: () => void }) {
  const titleId = useId();
  const medals = knownWon(won);
  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} className="cq-dialogo w-[min(92vw,26rem)]">
      <h2 id={titleId} className="cq-dialogo-tit textura">
        {medalsTitle(medals.length)}
      </h2>
      {/* Só ela rola: com o foco nela, as setas a movem. */}
      <ul className="cq-lista" tabIndex={0} aria-labelledby={titleId}>
        {medals.map(({ id, step, medal, coins, items }) => (
          <li key={`${id}:${step}`} className="cq">
            <Medal medal={medal} id={id} />
            <div className="cq-texto">
              <p className="cq-topo">
                <b>{copyOf(id).name}</b>
                <Coins amount={coins} />
              </p>
              <p className="cq-frase">{copyOf(id).line}</p>
              {ownedItems(items).map(({ item }) => (
                <p key={item.id} className="cq-titulo" data-ganho="">
                  <img src={pieceUrl(item.art)} alt="" draggable={false} />
                  <span>{item.name}</span>
                </p>
              ))}
              <span className="sr-only">{medalText(medal)}</span>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onClose} className="carimbo menu-carimbo carimbo-grande carimbo-ouro">
        {BACK_LABEL}
      </button>
    </Modal>
  );
}
