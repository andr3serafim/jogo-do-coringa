// O perfil de um amigo (`/amigos/<amizade>`), e o próprio, como os amigos o veem (`/amigos/eu`); progressão, §7. O que se mostra é o que o banco manda:
// nada de derrotas, guizos, foto ou e-mail. Entra sob demanda (`app/App.tsx`).
import { DECK_IDS, type Look } from '@coringa/protocol';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { RoomApi } from '../../app/room-api.ts';
import { navigate } from '../../app/router.ts';
import { DECK_LABEL, DECK_RACE, RACE_LABEL } from '../../looks/catalog.ts';
import { IN_USE_NOTE } from '../../model/collection-copy.ts';
import { FRIENDS_LABEL } from '../../model/copy.ts';
import {
  BACK_TO_FRIENDS_LABEL,
  BAR_LABEL,
  barredNowText,
  CHALLENGE_LABEL,
  DECKS_LABEL,
  FRIENDS_GUEST_TEXT,
  JOKERS_LABEL,
  LOOKS_TITLE,
  NO_ITEMS_TEXT,
  NO_PROFILE_TEXT,
  NOT_DONE_TEXT,
  NOT_FRIENDS_TEXT,
  OWN_PROFILE_TEXT,
  OWN_PROFILE_TITLE,
  PROFILE_LABEL,
  PROFILE_LOADING_TEXT,
  PROFILE_STAGE_LABEL,
  profileTitle,
  RANK_FRAME_NOTE,
  REMOVE_LABEL,
  removedText,
  WINS_LABEL,
  winsWord,
} from '../../model/friends-copy.ts';
import type { FriendProfile as Profile } from '../../model/friends.ts';
import { itemOf, ownedItems } from '../../model/items.ts';
import { COLLECTION_LABEL, NO_ANSWER_TITLE, numberText } from '../../model/progress-copy.ts';
import { rankOf } from '../../model/ranks.ts';
import type { KeyValueStore } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { Who } from '../collection/Who.tsx';
import { ChallengeDialog, type Rival } from '../friends/ChallengeDialog.tsx';
import { leaveNotice } from '../friends/friend-notice.ts';
import { BarDialog, RemoveDialog } from '../friends/FriendDialogs.tsx';
import { portraitOf } from '../friends/portraits.ts';
import { ProfileMedals } from '../friends/ProfileMedals.tsx';
import { useFriends } from '../friends/useFriends.ts';
import { useProfile } from '../friends/useProfile.ts';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { TitleRibbon } from '../level/TitleRibbon.tsx';
import { LookEmblem } from '../LookEmblem.tsx';
import { useMail } from '../mail-context.ts';
import { BlockedPanel } from '../menu/BlockedNotice.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackLink, MenuPanel, StampButton, StampLink } from '../menu/parts.tsx';
import { RetryPanel } from '../menu/RetryPanel.tsx';
import { SignInButton } from '../menu/SignInButton.tsx';
import { NameStamp } from '../versus/NameStamp.tsx';
import '../menu/account.css';
import '../collection/stage.css';
import '../collection/collection.css';
import '../friends/friends.css';

/** Para criar a sala do desafio. */
interface Places {
  api: RoomApi;
  store: KeyValueStore;
}

/** Todos os decks e os Coringas, com os em uso marcados. */
function Looks({ look }: { look: Look }) {
  return (
    <MenuPanel title={LOOKS_TITLE} order={3}>
      <ul className="am-looks" aria-label={DECKS_LABEL}>
        {DECK_IDS.map((deck) => (
          <li key={deck} data-usa={deck === look.deck ? '' : undefined}>
            <span className="am-deck" data-deck={deck}>
              <LookEmblem deck={deck} />
            </span>
            <b>{DECK_LABEL[deck]}</b>
            {deck === look.deck ? <small>{IN_USE_NOTE}</small> : null}
          </li>
        ))}
      </ul>
      <ul className="am-looks" aria-label={JOKERS_LABEL}>
        {DECK_IDS.map((deck) => {
          const race = DECK_RACE[deck];
          const portrait = portraitOf(race);
          return (
            <li key={race} data-usa={race === look.race ? '' : undefined}>
              <span className="am-coringa">{portrait === undefined ? <LookEmblem deck="cordel" /> : <img src={portrait} alt="" draggable={false} />}</span>
              <b>{RACE_LABEL[race]}</b>
              {race === look.race ? <small>{IN_USE_NOTE}</small> : null}
            </li>
          );
        })}
      </ul>
    </MenuPanel>
  );
}

/** As molduras, a começar pela insígnia, e os títulos. A em uso que a web não conhece conta como nenhuma. */
function Items({ profile: { level, worn, items } }: { profile: Profile }) {
  const owned = ownedItems(Object.fromEntries(items.map((id) => [id, 1]))).map(({ item }) => item);
  const frames = owned.filter(({ kind }) => kind === 'frame');
  const titles = owned.filter(({ kind }) => kind === 'title');
  const frame = itemOf(worn.frame, 'frame')?.id ?? null;
  return (
    <MenuPanel title={COLLECTION_LABEL} order={4}>
      <ul className="am-molduras">
        {level === null ? null : (
          <li>
            <LevelFrame level={level} size="sample" frame={null} />
            <b>{rankOf(level).name}</b>
            <span>{frame === null ? IN_USE_NOTE : RANK_FRAME_NOTE}</span>
          </li>
        )}
        {frames.map(({ id, label }) => (
          <li key={id}>
            <LevelFrame level={level ?? 1} size="sample" frame={id} />
            <b>{label}</b>
            {id === frame ? <span>{IN_USE_NOTE}</span> : null}
          </li>
        ))}
      </ul>
      {owned.length === 0 ? <p>{NO_ITEMS_TEXT}</p> : null}
      {titles.length === 0 ? null : (
        <ul className="am-titulos">
          {titles.map(({ id }) => (
            <li key={id}>
              <TitleRibbon title={id} />
              {id === worn.title ? <span>{IN_USE_NOTE}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </MenuPanel>
  );
}

function Page({ profile, own, challenge, children }: { profile: Profile; own: boolean; challenge?: ReactNode; children?: ReactNode }) {
  const { nickname, level, worn, look, wins, medals } = profile;
  return (
    <>
      <section aria-label={PROFILE_STAGE_LABEL} className="lj-palco co-palco am-palco">
        <div className="co-nome">
          <NameStamp nickname={nickname} side={own ? 'me' : 'opponent'} maxPx={44} />
        </div>
        {level === null ? null : <Who level={level} worn={worn} look={look} />}
      </section>
      {challenge}
      <section aria-label={WINS_LABEL} className="menu-painel am-vitorias">
        <p className="cq-total">
          <b>{numberText(wins)}</b>
          <span> {winsWord(wins)}</span>
        </p>
      </section>
      {medals === null ? null : <ProfileMedals medals={medals} />}
      <Looks look={look} />
      <Items profile={profile} />
      {children}
    </>
  );
}

/** O botão, e a janela dele. */
function ChallengeButton({ rival, api, store }: { rival: Rival } & Places) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <StampButton tone="gold" onClick={() => setOpen(true)}>
        {CHALLENGE_LABEL}
      </StampButton>
      <ChallengeDialog rival={open ? rival : null} api={api} store={store} onClose={close} />
    </>
  );
}

/** Remover e bloquear. Feito, a lista conta. */
function Leave({ id, owner, nickname, onGone }: { id: string; owner: string; nickname: string; onGone: () => void }) {
  const { send, sending } = useFriends(false);
  const [asking, setAsking] = useState<'remove' | 'bar' | null>(null);
  const [failed, setFailed] = useState(false);
  /** Quem já saiu daqui não é puxado de volta por uma resposta atrasada. */
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  async function leave(how: 'remove' | 'bar') {
    setAsking(null);
    setFailed(false);
    const outcome = how === 'remove' ? await send('remove_friend', { friendship: id }) : await send('bar_friend', { id });
    if (!live.current || outcome === 'busy') return;
    if (outcome === 'silent') setFailed(true);
    else if (outcome === 'off') navigate('/', { replace: true });
    // O outro desfez a amizade um instante antes.
    else if (outcome === 'GONE') onGone();
    else {
      leaveNotice(owner, { text: how === 'remove' ? removedText(nickname) : barredNowText(outcome, nickname) });
      navigate('/amigos');
    }
  }
  const cancel = () => setAsking(null);
  return (
    <>
      <div className="am-sair">
        <StampButton size="small" disabled={sending !== null} onClick={() => setAsking('remove')}>
          {REMOVE_LABEL}
        </StampButton>
        <StampButton size="small" disabled={sending !== null} onClick={() => setAsking('bar')}>
          {BAR_LABEL}
        </StampButton>
      </div>
      {failed ? (
        <p role="alert" className="menu-erro text-center">
          {NOT_DONE_TEXT}
        </p>
      ) : null}
      <RemoveDialog nickname={asking === 'remove' ? nickname : null} onCancel={cancel} onConfirm={() => void leave('remove')} />
      <BarDialog nickname={asking === 'bar' ? nickname : null} friend onCancel={cancel} onConfirm={() => void leave('bar')} />
    </>
  );
}

function Elsewhere({ to }: { to: string }) {
  useEffect(() => navigate(to, { replace: true }), [to]);
  return null;
}

/** O `<h1>` é só para quem ouve: quem vê tem o apelido no palco. */
function Heading({ children }: { children: string }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  return (
    <h1 ref={title} tabIndex={-1} className="sr-only">
      {children}
    </h1>
  );
}

function Seen({ id, owner, api, store }: { id: string | null; owner: string } & Places) {
  const { blocked } = useMail();
  const { view, ask } = useProfile(id, !blocked);
  /** A amizade acabou enquanto a tela estava aberta. */
  const [over, setOver] = useState(false);
  const own = id === null;
  const shown = !over && !blocked && typeof view === 'object' ? view : null;

  function body(): ReactNode {
    if (blocked) return <BlockedPanel />;
    if (over || view === 'gone') {
      return (
        <>
          <p>{NOT_FRIENDS_TEXT}</p>
          <StampLink to="/amigos" tone="gold">
            {BACK_TO_FRIENDS_LABEL}
          </StampLink>
        </>
      );
    }
    if (view === 'off') return <Elsewhere to="/" />;
    // Sem apelido, os amigos não o veem: a lista oferece escolher um.
    if (view === 'nameless') return <Elsewhere to="/amigos" />;
    if (view === 'failed') return <RetryPanel title={NO_ANSWER_TITLE} text={NO_PROFILE_TEXT} ask={ask} order={0} />;
    if (view === 'loading') return <p role="status">{PROFILE_LOADING_TEXT}</p>;
    return (
      <Page profile={view} own={own} challenge={id === null ? null : <ChallengeButton rival={{ id, nickname: view.nickname }} api={api} store={store} />}>
        {id === null ? null : <Leave id={id} owner={owner} nickname={view.nickname} onGone={() => setOver(true)} />}
      </Page>
    );
  }
  return (
    <>
      <Heading>{own ? OWN_PROFILE_TITLE : shown === null ? PROFILE_LABEL : profileTitle(shown.nickname)}</Heading>
      {own && shown !== null ? <p>{OWN_PROFILE_TEXT}</p> : null}
      {body()}
    </>
  );
}

function Guest() {
  return (
    <>
      <Heading>{PROFILE_LABEL}</Heading>
      <p>{FRIENDS_GUEST_TEXT}</p>
      <SignInButton />
    </>
  );
}

export interface FriendProfileProps extends Places {
  /** O da amizade. Nulo: o próprio perfil. */
  id: string | null;
}

export default function FriendProfile({ id, api, store }: FriendProfileProps) {
  const { account } = useAccount();
  return (
    <MenuScreen>
      <BackLink to="/amigos">{FRIENDS_LABEL}</BackLink>
      {account === null ? <Guest /> : <Seen key={account.id} id={id} owner={account.id} api={api} store={store} />}
    </MenuScreen>
  );
}
