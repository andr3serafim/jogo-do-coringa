// A janela de compra (progressão, §4). Mostra como o item fica, o preço e com quanto a pessoa fica, e diz o que o banco respondeu. Nasce a cada abertura.
// Enquanto a resposta não vem, ela não fecha e não pede de novo; sem resposta, repete o mesmo pedido, que nunca cobra duas vezes.
import type { Look } from '@coringa/protocol';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { Bought } from '../../app/shop.ts';
import type { Item } from '../../model/items.ts';
import { numberText, TRY_AGAIN_LABEL } from '../../model/progress-copy.ts';
import type { Won, Worn } from '../../model/progress.ts';
import {
  BACK_LABEL,
  BACK_TO_SHOP_LABEL,
  boughtText,
  boughtTitle,
  buyLabel,
  BUYING_LABEL,
  EARN_TEXT,
  HAVE_LABEL,
  ITEM_GONE_TEXT,
  keepText,
  LEFT_LABEL,
  missingLabel,
  PHRASES,
  PRICE_CHANGED_TEXT,
  PRICE_LABEL,
  UNSURE_TEXT,
  USE_NOW_LABEL,
} from '../../model/shop-copy.ts';
import type { Wallet } from '../../model/wallet.ts';
import { MedalNotice } from '../achievements/MedalNotice.tsx';
import { Coin } from '../coins/Coin.tsx';
import { Who } from '../collection/Who.tsx';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { StampButton } from '../menu/parts.tsx';
import { useSound } from '../sound-context.ts';
import { Modal } from '../table/Modal.tsx';

/** Como a pessoa aparece hoje, para o item se mostrar nela. */
export interface Me {
  level: number;
  worn: Worn;
  look: Look;
  /** A foto, ou a inicial. */
  face: ReactNode;
}

type Phase =
  | { kind: 'ready' }
  | { kind: 'asking' }
  /** Sem resposta: a compra pode ter entrado ou não. */
  | { kind: 'unsure' }
  | { kind: 'gone' }
  /** `won`: as medalhas que a compra deu. */
  | { kind: 'yours'; won: readonly Won[] };

/** A moldura, no retrato grande; o título, na linha de quem é, como na abertura. */
function Stage({ item, me, fresh }: { item: Item; me: Me; fresh: boolean }) {
  return (
    <div className="lj-palco" data-chega={fresh ? '' : undefined}>
      {item.kind === 'frame' ? (
        <LevelFrame level={me.level} size="large" plate frame={item.id}>
          {me.face}
        </LevelFrame>
      ) : (
        <Who level={me.level} worn={{ ...me.worn, title: item.id }} look={me.look} />
      )}
    </div>
  );
}

function Line({ name, amount, was = null, missing = false }: { name: string; amount: number; was?: number | null; missing?: boolean }) {
  return (
    <div data-falta={missing ? '' : undefined}>
      <dt>{name}</dt>
      <dd>
        {was === null ? null : (
          <>
            <s>
              <span className="sr-only">antes </span>
              {numberText(was)}
            </s>{' '}
          </>
        )}
        {numberText(amount)}
        <Coin />
        <span className="sr-only"> {amount === 1 ? 'guizo' : 'guizos'}</span>
      </dd>
    </div>
  );
}

export interface BuyDialogProps {
  item: Item;
  /** O preço que a pessoa viu na lista. */
  price: number;
  /** A de agora: cada resposta do banco a acerta. */
  wallet: Wallet;
  me: Me;
  /** Não rejeita; `null`: sem resposta. */
  onBuy: (item: string, price: number) => Promise<Bought | null>;
  onWear: () => void;
  onClose: () => void;
}

export function BuyDialog({ item, price: seen, wallet, me, onBuy, onWear, onClose }: BuyDialogProps) {
  const sound = useSound();
  const titleId = useId();
  const [phase, setPhase] = useState<Phase>({ kind: 'ready' });
  /** `was`: o preço que a pessoa via, se ele acabou de mudar. */
  const [price, setPrice] = useState<{ now: number; was: number | null }>({ now: seen, was: null });
  const busy = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  /** O recado da resposta, quando é preciso lê-lo antes de tocar em qualquer botão. */
  const message = useRef<HTMLDivElement & HTMLParagraphElement>(null);
  /** O banco já respondeu alguma vez. */
  const answered = useRef(false);

  const asking = phase.kind === 'asking';
  const short = phase.kind === 'ready' && wallet.coins < price.now;

  async function pay() {
    if (busy.current) return;
    busy.current = true;
    setPrice({ now: price.now, was: null });
    setPhase({ kind: 'asking' });
    const bought = await onBuy(item.id, price.now);
    busy.current = false;
    answered.current = true;
    // A pessoa saiu da tela pelo navegador: a compra vale, mas não há a quem contar.
    if (box.current === null) return;
    if (bought === null) return setPhase({ kind: 'unsure' });
    if (bought.kind === 'yours') sound.play('guizos');
    if (bought.kind === 'price') setPrice({ now: bought.price, was: price.now });
    // Se faltam guizos, a carteira nova já diz quantos.
    setPhase(bought.kind === 'yours' ? { kind: 'yours', won: bought.achievements } : { kind: bought.kind === 'gone' ? 'gone' : 'ready' });
  }

  // Ao abrir, no nome: num botão, o Enter ainda preso compraria sem a pessoa ler. Enquanto compra, também: o botão apagado soltaria o foco, e o Esc
  // fecharia a janela. A cada resposta, no recado, ou no botão que a resolve.
  useEffect(() => {
    const read = phase.kind === 'asking' || !answered.current;
    const next = read ? title.current : (message.current ?? box.current?.querySelector<HTMLElement>('button:not(:disabled)'));
    next?.focus({ preventScroll: true });
  }, [phase]);

  function close() {
    if (!asking) return onClose();
    // O voltar do Android fecha o `<dialog>` sem perguntar: enquanto compra, ele volta.
    const dialog = box.current?.closest('dialog');
    if (dialog?.open === false) dialog.showModal();
  }

  const heading = (text: string) => (
    <h2 ref={title} id={titleId} tabIndex={-1} className="lj-dialogo-tit">
      {text}
    </h2>
  );

  return (
    <Modal open onClose={close} labelledBy={titleId} className="lj-dialogo">
      <div ref={box} className="lj-caixa">
        {phase.kind === 'yours' ? (
          <>
            {heading(boughtTitle(item))}
            <Stage item={item} me={me} fresh />
            <div ref={message} role="status" tabIndex={-1} className="lj-dito">
              <p>{boughtText(item)}</p>
              <MedalNotice won={phase.won} />
            </div>
            <div className="lj-botoes">
              <StampButton tone="gold" onClick={onWear}>
                {USE_NOW_LABEL}
              </StampButton>
              <StampButton onClick={onClose}>{BACK_TO_SHOP_LABEL}</StampButton>
            </div>
          </>
        ) : (
          <>
            {heading(item.name)}
            <Stage item={item} me={me} fresh={false} />
            {phase.kind === 'gone' ? (
              <p ref={message} role="alert" tabIndex={-1} className="lj-aviso">
                {ITEM_GONE_TEXT}
              </p>
            ) : phase.kind === 'unsure' ? (
              <p role="alert" className="lj-aviso">
                {UNSURE_TEXT}
              </p>
            ) : price.was !== null ? (
              <p ref={message} role="alert" tabIndex={-1} className="lj-aviso">
                {PRICE_CHANGED_TEXT}
              </p>
            ) : (
              <p className="lj-frase">{PHRASES[item.id]}</p>
            )}
            {phase.kind === 'gone' ? null : (
              <>
                <dl className="lj-conta">
                  <Line name={PRICE_LABEL} amount={price.now} was={price.was} />
                  <Line name={HAVE_LABEL} amount={wallet.coins} />
                  {short ? (
                    <Line name={missingLabel(price.now - wallet.coins)} amount={price.now - wallet.coins} missing />
                  ) : (
                    <Line name={LEFT_LABEL} amount={wallet.coins - price.now} />
                  )}
                </dl>
                <p className="menu-dica">{short ? EARN_TEXT : keepText(item)}</p>
              </>
            )}
            <div className="lj-botoes">
              {short || phase.kind === 'gone' ? null : (
                <StampButton
                  tone="gold"
                  disabled={asking}
                  aria-label={phase.kind === 'ready' ? `${buyLabel(price.now)} guizos` : undefined}
                  onClick={() => void pay()}
                >
                  {asking ? (
                    BUYING_LABEL
                  ) : phase.kind === 'unsure' ? (
                    TRY_AGAIN_LABEL
                  ) : (
                    <>
                      {buyLabel(price.now)}
                      <Coin size={20} />
                    </>
                  )}
                </StampButton>
              )}
              <StampButton disabled={asking} onClick={onClose}>
                {BACK_LABEL}
              </StampButton>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
