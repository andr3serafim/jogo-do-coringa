// A mochila: os guizos, os itens que a web conhece e por onde andaram os últimos guizos.
import { useState } from 'react';
import { ownedItems } from '../../model/items.ts';
import { numberText, whenText } from '../../model/progress-copy.ts';
import type { Worn } from '../../model/progress.ts';
import { BAG_TITLE, EMPTY_BAG_TEXT, itemNote, LOG_TITLE, moveTitle, shownMoves } from '../../model/wallet-copy.ts';
import type { Wallet } from '../../model/wallet.ts';
import { MenuPanel } from '../menu/parts.tsx';
import { pieceUrl } from './art.ts';
import { Coins } from './Coin.tsx';
import './backpack.css';

/** `coins`: o saldo à vista, que ainda pode estar subindo. */
export function Backpack({ wallet, coins, worn, order }: { wallet: Wallet; coins: number; worn: Worn; order: number }) {
  const [now] = useState(() => Date.now());
  const items = ownedItems(wallet.items);
  const moves = shownMoves(wallet.log);
  return (
    <MenuPanel title={BAG_TITLE} order={order}>
      <ul className="mo-itens">
        <li className="mo-guizos">
          <img src={pieceUrl('guizo')} alt="" draggable={false} />
          <b>{numberText(coins)}</b>
          <span>{coins === 1 ? 'guizo' : 'guizos'}</span>
        </li>
        {items.map(({ item, amount }) => (
          <li key={item.id}>
            <img src={pieceUrl(item.art)} alt="" draggable={false} />
            <b>
              {item.name}
              {amount === 1 ? '' : ` × ${numberText(amount)}`}
            </b>
            <span>{itemNote(item, worn)}</span>
          </li>
        ))}
      </ul>
      {items.length === 0 ? <p className="menu-dica">{EMPTY_BAG_TEXT}</p> : null}
      {moves.length === 0 ? null : (
        <details className="mo-extrato">
          <summary>{LOG_TITLE}</summary>
          <ul className="jornada-linhas">
            {moves.map((move, i) => (
              <li key={i} data-saiu={move.coins < 0 ? '' : undefined}>
                <span>
                  <b>{moveTitle(move)}</b>
                  <small>{whenText(move.at, now)}</small>
                </span>
                {move.coins === 0 ? null : <Coins amount={move.coins} />}
              </li>
            ))}
          </ul>
        </details>
      )}
    </MenuPanel>
  );
}
