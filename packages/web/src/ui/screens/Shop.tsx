// A loja (`/loja`; progressão, §4): as molduras e os títulos à venda por guizos. O que se vende, os preços, o saldo e o que é da pessoa são do banco; os
// nomes, as frases e os desenhos, daqui. O que o banco vende e a web não conhece não aparece. Entra sob demanda (`app/App.tsx`).
import { DEFAULT_LOOK } from '@coringa/protocol';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { navigate } from '../../app/router.ts';
import type { Account } from '../../model/account.ts';
import { itemOf, type Item, type ItemKind } from '../../model/items.ts';
import { JOURNEY_LABEL, NO_ANSWER_TITLE, SHOP_LABEL } from '../../model/progress-copy.ts';
import type { Progress } from '../../model/progress.ts';
import {
  FOREVER_TEXT,
  FRAMES_TITLE,
  NO_SHOP_TEXT,
  SHOP_GUEST_TEXT,
  SHOP_LINE,
  SHOP_LOADING_TEXT,
  SOLD_OUT_TEXT,
  TITLES_TITLE,
  TO_COLLECTION_LABEL,
} from '../../model/shop-copy.ts';
import { loadPrefs, type KeyValueStore } from '../../model/storage.ts';
import type { Wallet } from '../../model/wallet.ts';
import { useAccount } from '../account-context.ts';
import { TopBar } from '../coins/TopBar.tsx';
import { useCountUp, type CountUp } from '../coins/useCountUp.ts';
import { useWallet, type WalletState } from '../coins/useWallet.ts';
import { NotKept } from '../collection/NotKept.tsx';
import { useWear } from '../collection/useWear.ts';
import { forgetWear, requestWear } from '../collection/wear-intent.ts';
import { useMail } from '../mail-context.ts';
import { AccountPhoto } from '../menu/AccountPhoto.tsx';
import { BlockedPanel } from '../menu/BlockedNotice.tsx';
import { useMenuMotion } from '../menu/menu-theme.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackHome, BackLink, MenuPanel, MenuTitle, StampLink } from '../menu/parts.tsx';
import { RetryPanel } from '../menu/RetryPanel.tsx';
import { SignInButton } from '../menu/SignInButton.tsx';
import { ToJourney } from '../menu/ToJourney.tsx';
import { useProgress } from '../progress-context.ts';
import { BuyDialog } from '../shop/BuyDialog.tsx';
import { ShopItem } from '../shop/ShopItem.tsx';
import '../menu/account.css';
import '../collection/stage.css';
import '../shop/shop.css';

type Wearable = Item & { kind: 'frame' | 'title' };
interface Offer {
  item: Wearable;
  price: number;
}

const offersOf = (shop: Wallet['shop'], kind: Extract<ItemKind, 'frame' | 'title'>): Offer[] =>
  (shop ?? []).flatMap(({ id, price }) => {
    const item = itemOf(id, kind);
    return item === null ? [] : [{ item: { ...item, kind }, price }];
  });

interface ShelvesProps {
  account: Account;
  progress: Progress;
  wallet: Wallet;
  ask: WalletState['ask'];
  buy: WalletState['buy'];
  store: KeyValueStore;
  /** Onde o foco cai quando o item que a pessoa olhava já não está na loja. */
  title: RefObject<HTMLHeadingElement | null>;
}

function Shelves({ account, progress, wallet, ask, buy, store, title }: ShelvesProps) {
  const { shown, failed, wear } = useWear(progress.worn);
  const [open, setOpen] = useState<Offer | null>(null);
  const root = useRef<HTMLDivElement>(null);
  /** O item que a pessoa tocou: o botão dele pode virar outro, e o foco vai para o que ficou no lugar. */
  const touched = useRef<string | null>(null);
  /** A última compra ficou sem resposta: ao fechar a janela, a loja pergunta se ela entrou. */
  const unsure = useRef(false);

  // Roda depois do efeito do `Modal`, que ao fechar devolve o foco ao botão que o abriu, se ele ainda existe.
  useEffect(() => {
    if (open !== null || touched.current === null) return;
    const foot = root.current?.querySelector(`[data-pe="${touched.current}"]`);
    touched.current = null;
    (foot?.querySelector<HTMLElement>('button, [tabindex]') ?? title.current)?.focus({ preventScroll: true });
  });

  if (wallet.shop === null && open === null) return <ToJourney />;

  const face = <AccountPhoto account={account} />;
  const owned = (id: string) => (wallet.items[id] ?? 0) > 0;
  const soldOut = wallet.shop !== null && wallet.shop.every(({ id }) => owned(id));

  const use = ({ kind, id }: Wearable) => {
    touched.current = id;
    forgetWear();
    wear(kind, id);
  };
  const close = () => {
    setOpen(null);
    if (unsure.current) void ask();
    unsure.current = false;
  };

  const shelf = (name: string, order: number, offers: Offer[]) =>
    offers.length === 0 ? null : (
      <MenuPanel title={name} order={order}>
        <ul className="lj-lista">
          {offers.map(({ item, price }) => (
            <ShopItem
              key={item.id}
              item={item}
              price={price}
              state={shown[item.kind] === item.id ? 'worn' : owned(item.id) ? 'yours' : wallet.coins < price ? 'short' : 'price'}
              missing={price - wallet.coins}
              level={progress.level}
              face={face}
              onOpen={() => {
                touched.current = item.id;
                setOpen({ item, price });
              }}
              onWear={() => use(item)}
            />
          ))}
        </ul>
      </MenuPanel>
    );

  return (
    <div ref={root} className="lj-tela">
      {failed ? <NotKept /> : null}
      {shelf(FRAMES_TITLE, 0, offersOf(wallet.shop, 'frame'))}
      {shelf(TITLES_TITLE, 1, offersOf(wallet.shop, 'title'))}
      <p>{soldOut ? SOLD_OUT_TEXT : FOREVER_TEXT}</p>
      <StampLink to="/colecao">{TO_COLLECTION_LABEL}</StampLink>
      {open === null ? null : (
        <BuyDialog
          item={open.item}
          price={open.price}
          wallet={wallet}
          me={{ level: progress.level, worn: shown, look: loadPrefs(store).look ?? DEFAULT_LOOK, face }}
          onBuy={async (id, price) => {
            const bought = await buy(id, price);
            unsure.current = bought === null;
            return bought;
          }}
          onWear={() => {
            requestWear({ owner: account.id, slot: open.item.kind, item: open.item.id });
            navigate('/colecao');
          }}
          onClose={close}
        />
      )}
    </div>
  );
}

/** O alto da tela: o caminho de volta, o saldo e o título. */
function Top({ back, balance, title }: { back: ReactNode; balance: CountUp | null; title?: RefObject<HTMLHeadingElement | null> }) {
  return (
    <>
      <TopBar back={back} balance={balance} />
      <MenuTitle ref={title} card="journey" line={SHOP_LINE} focusOnMount>
        {SHOP_LABEL}
      </MenuTitle>
    </>
  );
}

/** A de uma conta. Trocou a conta, é outra (`key`): nenhum número passa de uma para a outra. */
function MyShop({ account, store }: ShopProps & { account: Account }) {
  const { store: progresses, status, progress, off } = useProgress();
  const { blocked } = useMail();
  const { reduced } = useMenuMotion();
  const { status: found, wallet, ask, buy } = useWallet(!blocked && progress !== null && progress.coins !== null);
  const balance = useCountUp(wallet?.coins ?? null, reduced);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => void progresses?.refresh(), [progresses]);

  if (!blocked && (off || progress?.coins === null)) return <ToJourney />;
  return (
    <>
      <Top back={<BackLink to="/jornada">{JOURNEY_LABEL}</BackLink>} balance={blocked ? null : balance} title={title} />
      {blocked ? (
        <BlockedPanel />
      ) : progress !== null && wallet !== null ? (
        <Shelves account={account} progress={progress} wallet={wallet} ask={ask} buy={buy} store={store} title={title} />
      ) : (progress === null ? status === 'failed' : found === 'failed') ? (
        <RetryPanel title={NO_ANSWER_TITLE} text={NO_SHOP_TEXT} ask={progress === null ? async () => void (await progresses?.refresh()) : ask} order={1} />
      ) : (
        <p role="status">{SHOP_LOADING_TEXT}</p>
      )}
    </>
  );
}

export interface ShopProps {
  store: KeyValueStore;
}

export default function Shop({ store }: ShopProps) {
  const { account } = useAccount();
  return (
    <MenuScreen>
      <div className="lj-tela">
        {account === null ? (
          <>
            <Top back={<BackHome />} balance={null} />
            <p>{SHOP_GUEST_TEXT}</p>
            <SignInButton />
          </>
        ) : (
          <MyShop key={account.id} account={account} store={store} />
        )}
      </div>
    </MenuScreen>
  );
}
