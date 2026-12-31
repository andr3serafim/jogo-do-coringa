// A coleção (`/colecao`; progressão, §6.5): a moldura e o título que são da pessoa, para ela escolher o que usa, com o deck e o Coringa, e como ela
// aparece na abertura. O que é dela e o que ela usa são do banco; os nomes e os desenhos, daqui. Entra sob demanda (`app/App.tsx`).
import { DEFAULT_LOOK, type Look } from '@coringa/protocol';
import { useEffect, useId, useReducer, useRef } from 'react';
import {
  COLLECTION_GUEST_TEXT,
  COLLECTION_LINE,
  COLLECTION_LOADING_TEXT,
  FRAME_TITLE,
  fromNote,
  IN_USE_NOTE,
  LOOK_TITLE,
  NEXT_ROOM_NOTE,
  NO_COLLECTION_TEXT,
  NOT_KEPT_TEXT,
  NOTHING,
  STAGE_LABEL,
  TITLE_TITLE,
  TO_SHOP_LABEL,
} from '../../model/collection-copy.ts';
import { CHOICES_NOT_SAVED_TEXT } from '../../model/copy.ts';
import { itemOf, ownedItems, type Item } from '../../model/items.ts';
import { openingLookText } from '../../model/opening.ts';
import { COLLECTION_LABEL, JOURNEY_LABEL, NO_ANSWER_TITLE, rankLevelText } from '../../model/progress-copy.ts';
import type { Progress, Worn } from '../../model/progress.ts';
import { loadPrefs, type KeyValueStore } from '../../model/storage.ts';
import type { Wallet } from '../../model/wallet.ts';
import { useAccount, useKeep, useUnsaved } from '../account-context.ts';
import { useWallet } from '../coins/useWallet.ts';
import { useWear, type WearState } from '../collection/useWear.ts';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { TitleRibbon } from '../level/TitleRibbon.tsx';
import { LookChoice } from '../LookChoice.tsx';
import { useMail } from '../mail-context.ts';
import { BlockedPanel } from '../menu/BlockedNotice.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackLink, MenuPanel, MenuTitle, StampLink } from '../menu/parts.tsx';
import { RetryPanel } from '../menu/RetryPanel.tsx';
import { SignInButton } from '../menu/SignInButton.tsx';
import { ToJourney } from '../menu/ToJourney.tsx';
import { useProgress } from '../progress-context.ts';
import { NameStamp } from '../versus/NameStamp.tsx';
import '../menu/account.css';
import '../collection/collection.css';

/** Como a pessoa aparece na abertura: o apelido, a medalha, o título, a patente e o deck. */
function Stage({ nickname, level, worn, look }: { nickname: string | null; level: number; worn: Worn; look: Look }) {
  return (
    <section aria-label={STAGE_LABEL} className="lj-palco co-palco">
      {nickname === null ? null : (
        <div className="co-nome">
          <NameStamp nickname={nickname} side="me" maxPx={40} />
        </div>
      )}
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
    </section>
  );
}

interface ChoicesProps {
  slot: keyof Worn;
  items: readonly Item[];
  level: number;
  worn: Worn;
  wear: WearState['wear'];
}

/** As opções de um lugar, em rádios: a primeira é não usar nada. A em uso que a web não conhece conta como nada. */
function Choices({ slot, items, level, worn, wear }: ChoicesProps) {
  const name = useId();
  const used = itemOf(worn[slot], slot)?.id ?? null;
  return (
    <div role="radiogroup" aria-label={slot === 'frame' ? FRAME_TITLE : TITLE_TITLE} className={slot === 'frame' ? 'co-molduras' : 'co-titulos'}>
      {[null, ...items].map((item) => {
        const id = item?.id ?? null;
        const checked = id === used;
        return (
          <label key={id} className={slot === 'frame' ? 'co-opcao' : 'co-titulo'} data-item={id ?? ''} data-marcada={checked ? '' : undefined}>
            <input type="radio" name={name} checked={checked} onChange={() => wear(slot, id)} className="sr-only" />
            {slot === 'frame' ? <LevelFrame level={level} size="sample" frame={id} /> : null}
            {slot === 'title' && id !== null ? <TitleRibbon title={id} /> : <b>{item?.label ?? NOTHING[slot].name}</b>}
            <span>{checked ? IN_USE_NOTE : item === null ? NOTHING[slot].note : fromNote(item)}</span>
          </label>
        );
      })}
    </div>
  );
}

/** Quem troca lá embaixo, na lista dos títulos, não veria o aviso no alto da tela. (O jsdom não tem `scrollIntoView`.) */
function NotKept() {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => void line.current?.scrollIntoView?.({ block: 'center' }), []);
  return (
    <p ref={line} role="alert" className="lj-aviso">
      {NOT_KEPT_TEXT}
    </p>
  );
}

function Mine({ progress, items, store }: { progress: Progress; items: Wallet['items']; store: KeyValueStore }) {
  const { account } = useAccount();
  const { shown, failed, wear } = useWear(progress.worn);
  const unsaved = useUnsaved();
  const keep = useKeep(store);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const look = loadPrefs(store).look ?? DEFAULT_LOOK;
  const owned = ownedItems(items).map(({ item }) => item);
  const choices = { level: progress.level, worn: shown, wear };
  return (
    <>
      {failed ? <NotKept /> : null}
      <Stage nickname={progress.nickname ?? account?.nickname ?? null} level={progress.level} worn={shown} look={look} />
      <MenuPanel title={FRAME_TITLE} order={1}>
        <Choices slot="frame" items={owned.filter(({ kind }) => kind === 'frame')} {...choices} />
      </MenuPanel>
      <MenuPanel title={TITLE_TITLE} order={2}>
        <Choices slot="title" items={owned.filter(({ kind }) => kind === 'title')} {...choices} />
      </MenuPanel>
      <MenuPanel title={LOOK_TITLE} order={3}>
        {unsaved ? (
          <p role="alert" className="menu-erro">
            {CHOICES_NOT_SAVED_TEXT}
          </p>
        ) : null}
        <LookChoice
          skin="menu"
          value={look}
          onChange={(next) => {
            keep({ look: next });
            redraw();
          }}
          note={NEXT_ROOM_NOTE}
        />
      </MenuPanel>
      {progress.shop ? <StampLink to="/loja">{TO_SHOP_LABEL}</StampLink> : null}
    </>
  );
}

/** A de uma conta. Trocou a conta, é outra (`key`): nada passa de uma para a outra. */
function MyCollection({ store }: CollectionProps) {
  const { store: progresses, status, progress, off } = useProgress();
  const { blocked } = useMail();
  const { status: found, wallet, ask } = useWallet(!blocked && progress !== null && progress.coins !== null);

  useEffect(() => void progresses?.refresh(), [progresses]);

  if (blocked) return <BlockedPanel />;
  if (off || progress?.coins === null) return <ToJourney />;
  if (progress !== null && wallet !== null) return <Mine progress={progress} items={wallet.items} store={store} />;
  // Sem o nível, nem se sabe o que ela usa: pergunta-se por ele, e a mochila vem atrás.
  if (progress === null ? status === 'failed' : found === 'failed') {
    return <RetryPanel title={NO_ANSWER_TITLE} text={NO_COLLECTION_TEXT} ask={progress === null ? async () => void (await progresses?.refresh()) : ask} order={1} />;
  }
  return <p role="status">{COLLECTION_LOADING_TEXT}</p>;
}

export interface CollectionProps {
  store: KeyValueStore;
}

export default function Collection({ store }: CollectionProps) {
  const { account } = useAccount();
  return (
    <MenuScreen>
      <div className="lj-tela">
        <BackLink to="/jornada">{JOURNEY_LABEL}</BackLink>
        <MenuTitle card="journey" line={COLLECTION_LINE} focusOnMount>
          {COLLECTION_LABEL}
        </MenuTitle>
        {account === null ? (
          <>
            <p>{COLLECTION_GUEST_TEXT}</p>
            <SignInButton />
          </>
        ) : (
          <MyCollection key={account.id} store={store} />
        )}
      </div>
    </MenuScreen>
  );
}
