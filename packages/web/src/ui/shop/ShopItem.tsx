// Um item na vitrine da loja: como ele fica na pessoa, a frase dele e o pé, que é o preço, "É sua" com "Usar", ou "Em uso".
import type { ReactNode } from 'react';
import type { Item } from '../../model/items.ts';
import { numberText } from '../../model/progress-copy.ts';
import { buyName, IN_USE_TEXT, missingLabel, ownedText, PHRASES, USE_LABEL, wearName } from '../../model/shop-copy.ts';
import { Coin } from '../coins/Coin.tsx';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { TitleRibbon } from '../level/TitleRibbon.tsx';
import { StampButton } from '../menu/parts.tsx';

/** `price`: o saldo dá; `short`: falta guizo; `yours`: é da pessoa; `worn`: é dela e está em uso. */
export type ShopItemState = 'price' | 'short' | 'yours' | 'worn';

export interface ShopItemProps {
  item: Item;
  price: number;
  state: ShopItemState;
  /** Quantos guizos faltam, em `short`. */
  missing: number;
  level: number;
  /** A foto da pessoa, ou a inicial. */
  face: ReactNode;
  onOpen: () => void;
  onWear: () => void;
}

export function ShopItem({ item, price, state, missing, level, face, onOpen, onWear }: ShopItemProps) {
  const framed = item.kind === 'frame';
  const foot = (
    <div className="lj-pe" data-pe={item.id}>
      {state === 'worn' ? (
        // Recebe o foco de quem acabou de tocar em "Usar", que some.
        <span className="lj-uso" tabIndex={-1}>
          {IN_USE_TEXT}
        </span>
      ) : state === 'yours' ? (
        <>
          <span className="lj-sua">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="4">
              <path d="M4 13l5 5L20 6" />
            </svg>
            {ownedText(item)}
          </span>
          <StampButton size="small" aria-label={wearName(item)} onClick={onWear}>
            {USE_LABEL}
          </StampButton>
        </>
      ) : (
        <>
          <StampButton size="small" tone={state === 'price' ? 'gold' : 'paper'} className="lj-preco" aria-label={buyName(item, price)} onClick={onOpen}>
            {numberText(price)}
            <Coin size={21} />
          </StampButton>
          {state === 'short' ? (
            <span className="lj-falta">
              {missingLabel(missing)} {numberText(missing)}
            </span>
          ) : null}
        </>
      )}
    </div>
  );
  return (
    <li className="lj-item" data-tipo={framed ? 'moldura' : 'titulo'}>
      {framed ? (
        <LevelFrame level={level} size="large" frame={item.id}>
          {face}
        </LevelFrame>
      ) : null}
      <div className="lj-texto">
        {framed ? <b>{item.name}</b> : <TitleRibbon title={item.id} />}
        <p className="lj-frase">{PHRASES[item.id]}</p>
        {framed ? foot : null}
      </div>
      {framed ? null : foot}
    </li>
  );
}
