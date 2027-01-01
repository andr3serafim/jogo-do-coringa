// Os amigos (`/amigos`; progressão, §7): os pedidos que chegaram, a lista, os que esperam resposta e quem pode achar a pessoa. Quem decide é o banco, e
// quem foi recusado ou bloqueado não fica sabendo: nada aqui pode dizer isso. Entra sob demanda (`app/App.tsx`).
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { RoomApi } from '../../app/room-api.ts';
import { FRIENDS_LABEL } from '../../model/copy.ts';
import {
  ACCEPT_LABEL,
  acceptLabel,
  ADD_FRIEND_LABEL,
  answeredText,
  barredNowText,
  barredText,
  CANCEL_REQUEST_LABEL,
  cancelLabel,
  cancelledText,
  CHALLENGE_LABEL,
  challengeLabel,
  countText,
  DOORS_TEXT,
  DOORS_TITLE,
  FIRST_DOORS_NOTE,
  FIRST_DOORS_TEXT,
  FIRST_DOORS_TITLE,
  FRIENDS_GUEST_TEXT,
  FRIENDS_LINE,
  fullText,
  MINE_TITLE,
  MY_PROFILE_LABEL,
  NOBODY_YET_TEXT,
  NOT_DONE_TEXT,
  READY_LABEL,
  receivedNote,
  REFUSE_LABEL,
  refuseLabel,
  requestsTitle,
  SENT_NOTE,
  SENT_TITLE,
  sentNote,
  SHOW_ALL_LABEL,
  UNBAR_LABEL,
  unbarLabel,
  unbarredText,
} from '../../model/friends-copy.ts';
import type { Friend, FriendList, Received } from '../../model/friends.ts';
import { forgetRival, pendingRival } from '../../model/invite-intent.ts';
import type { KeyValueStore } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { ChallengeDialog, type Rival } from '../friends/ChallengeDialog.tsx';
import { Doors } from '../friends/Doors.tsx';
import { forgetNotice, pendingNotice } from '../friends/friend-notice.ts';
import { BarDialog } from '../friends/FriendDialogs.tsx';
import { FriendsGate } from '../friends/FriendsGate.tsx';
import { GameInvites } from '../friends/GameInvites.tsx';
import { Notice, type FriendNotice } from '../friends/Notice.tsx';
import { PersonRow } from '../friends/PersonRow.tsx';
import { useFriends, type FriendsState, type Outcome } from '../friends/useFriends.ts';
import { useMail } from '../mail-context.ts';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackHome, MenuPanel, MenuTitle, StampButton, StampLink } from '../menu/parts.tsx';
import { SignInButton } from '../menu/SignInButton.tsx';
import '../menu/account.css';
import '../collection/stage.css';
import '../coins/backpack.css';
import '../friends/friends.css';

/** Acima de `MANY`, a lista abre com `FEW`. */
const MANY = 12;
const FEW = 10;

/** A pergunta da primeira visita. Nada vai ao banco antes do "Pronto". */
function FirstVisit({ friends, list, title }: { friends: FriendsState; list: FriendList; title: RefObject<HTMLHeadingElement | null> }) {
  const [doors, setDoors] = useState(list.doors);
  const [failed, setFailed] = useState(false);
  async function answer() {
    setFailed(false);
    const outcome = await friends.send('set_doors', doors);
    if (outcome === 'silent') setFailed(true);
    // O painel some com o botão, que tinha o foco.
    else if (outcome === 'OK') title.current?.focus();
  }
  return (
    <MenuPanel title={FIRST_DOORS_TITLE}>
      <p>{FIRST_DOORS_TEXT}</p>
      <Doors doors={doors} onChange={setDoors} failed={failed} />
      <StampButton tone="gold" disabled={friends.sending !== null} onClick={() => void answer()}>
        {READY_LABEL}
      </StampButton>
      <p className="menu-dica">{FIRST_DOORS_NOTE}</p>
    </MenuPanel>
  );
}

function Mine({ friends, limit, onChallenge }: { friends: FriendList['friends']; limit: number; onChallenge: (friend: Friend) => void }) {
  const [all, setAll] = useState(false);
  const rows = useRef<HTMLUListElement>(null);
  // O "Ver todos" some: o foco segue para a primeira pessoa que ele trouxe.
  useEffect(() => {
    if (all) rows.current?.querySelectorAll('a')[FEW]?.focus();
  }, [all]);
  const seen = all || friends.length <= MANY ? friends : friends.slice(0, FEW);
  const none = friends.length === 0;
  const full = friends.length >= limit;
  return (
    <MenuPanel title={MINE_TITLE} order={1}>
      {none ? <p>{NOBODY_YET_TEXT}</p> : null}
      {full ? (
        <p className="lj-aviso">{fullText(limit)}</p>
      ) : (
        <StampLink to="/amigos/adicionar" tone={none ? 'gold' : undefined}>
          {ADD_FRIEND_LABEL}
        </StampLink>
      )}
      {none ? null : (
        <ul ref={rows} className="am-lista">
          {seen.map((friend) => (
            <PersonRow key={friend.id} person={friend} frame={friend.frame} to={`/amigos/${friend.id}`}>
              <StampButton size="small" tone="gold" aria-label={challengeLabel(friend.nickname)} onClick={() => onChallenge(friend)}>
                {CHALLENGE_LABEL}
              </StampButton>
            </PersonRow>
          ))}
        </ul>
      )}
      {seen.length === friends.length ? null : <StampButton onClick={() => setAll(true)}>{SHOW_ALL_LABEL}</StampButton>}
      {none || full ? null : <p className="menu-dica am-conta">{countText(friends.length, limit)}</p>}
    </MenuPanel>
  );
}

export interface FriendsProps {
  api: RoomApi;
  store: KeyValueStore;
}

/** A de uma conta. Trocou a conta, é outra (`key`): nada passa de uma para a outra. */
function MyFriends({ api, store, title, owner }: FriendsProps & { title: RefObject<HTMLHeadingElement | null>; owner: string }) {
  const { blocked } = useMail();
  const friends = useFriends(!blocked);
  // O de quem aceitou, removeu ou bloqueou noutra tela, e volta à lista.
  const [notice, setNotice] = useState<FriendNotice | null>(() => pendingNotice(owner));
  useEffect(() => {
    forgetNotice();
    forgetRival();
  }, []);
  /** Quem a janela pergunta se é para bloquear. */
  const [barring, setBarring] = useState<{ id: string; nickname: string } | null>(null);
  /** Quem a janela pergunta se é para desafiar. */
  const [rival, setRival] = useState<Rival | null>(pendingRival);
  const closeChallenge = useCallback(() => setRival(null), []);
  const [doorsFailed, setDoorsFailed] = useState(false);
  const { send, sending, now } = friends;
  const busy = sending !== null;

  /** Diz o que aconteceu. O pedido que nem saiu, e o de quem está indo ao Início, não dizem nada. */
  function tell(outcome: Outcome, say: (result: Exclude<Outcome, 'silent' | 'busy' | 'off'>) => FriendNotice) {
    if (outcome === 'busy' || outcome === 'off') return;
    setNotice(outcome === 'silent' ? { text: NOT_DONE_TEXT } : say(outcome));
  }
  async function answer({ id, nickname }: Received, accept: boolean, limit: number) {
    tell(await send('answer_friend', { request: id, accept }), (result) => ({
      text: answeredText(result, nickname, limit),
      ...(result === 'REFUSED' ? { bar: { id, nickname } } : {}),
    }));
  }
  async function cancel(request: string, nickname: string) {
    tell(await send('cancel_request', { request }), (result) => ({ text: cancelledText(result, nickname) }));
  }
  async function bar({ id, nickname }: { id: string; nickname: string }) {
    setBarring(null);
    tell(await send('bar_friend', { id }), (result) => ({ text: barredNowText(result, nickname) }));
  }
  async function unbar(id: string, nickname: string) {
    tell(await send('unbar', { id }), () => ({ text: unbarredText(nickname) }));
  }
  async function change(doors: FriendList['doors']) {
    setDoorsFailed(false);
    setDoorsFailed((await send('set_doors', doors)) === 'silent');
  }

  return (
    <>
      {/* Antes do recado: a janela se fecha primeiro, e só então ele pode receber o foco. Atrás dela, a página é inerte. */}
      <BarDialog nickname={barring?.nickname ?? null} friend={false} onCancel={() => setBarring(null)} onConfirm={() => barring !== null && void bar(barring)} />
      <ChallengeDialog rival={rival} api={api} store={store} onClose={closeChallenge} />
      <Notice notice={notice} onBar={setBarring} />
      <FriendsGate friends={friends} api={api} store={store}>
        {(list) => (
          <>
            {list.asked ? null : <FirstVisit friends={friends} list={list} title={title} />}
            <GameInvites api={api} store={store} onTell={setNotice} onGone={() => title.current?.focus()} />
            {list.received.length === 0 ? null : (
              <MenuPanel title={requestsTitle(list.received.length)}>
                <ul className="am-lista">
                  {list.received.map((request) => (
                    <PersonRow key={request.id} person={request} note={receivedNote(request, now)}>
                      <StampButton size="small" tone="gold" aria-label={acceptLabel(request.nickname)} disabled={busy} onClick={() => void answer(request, true, list.limit)}>
                        {ACCEPT_LABEL}
                      </StampButton>
                      <StampButton size="small" aria-label={refuseLabel(request.nickname)} disabled={busy} onClick={() => void answer(request, false, list.limit)}>
                        {REFUSE_LABEL}
                      </StampButton>
                    </PersonRow>
                  ))}
                </ul>
              </MenuPanel>
            )}
            <Mine friends={list.friends} limit={list.limit} onChallenge={setRival} />
            {list.sent.length === 0 ? null : (
              <MenuPanel title={SENT_TITLE} order={2}>
                <ul className="am-lista">
                  {list.sent.map((request) => (
                    <PersonRow key={request.id} person={request} note={sentNote(request.at, now)}>
                      <StampButton size="small" aria-label={cancelLabel(request.nickname)} disabled={busy} onClick={() => void cancel(request.id, request.nickname)}>
                        {CANCEL_REQUEST_LABEL}
                      </StampButton>
                    </PersonRow>
                  ))}
                </ul>
                <p className="menu-dica">{SENT_NOTE}</p>
              </MenuPanel>
            )}
            {list.asked ? (
              <MenuPanel title={DOORS_TITLE} order={3}>
                <p>{DOORS_TEXT}</p>
                <Doors doors={sending?.call === 'set_doors' ? sending.args : list.doors} onChange={(doors) => void change(doors)} failed={doorsFailed} />
                {list.barred.length === 0 ? null : (
                  <details className="mo-extrato">
                    <summary>{barredText(list.barred.length)}</summary>
                    <ul className="am-lista">
                      {list.barred.map((person) => (
                        <PersonRow key={person.id} person={person}>
                          <StampButton size="small" aria-label={unbarLabel(person.nickname)} disabled={busy} onClick={() => void unbar(person.id, person.nickname)}>
                            {UNBAR_LABEL}
                          </StampButton>
                        </PersonRow>
                      ))}
                    </ul>
                  </details>
                )}
              </MenuPanel>
            ) : null}
            <StampLink to="/amigos/eu">{MY_PROFILE_LABEL}</StampLink>
          </>
        )}
      </FriendsGate>
    </>
  );
}

export default function Friends({ api, store }: FriendsProps) {
  const { account } = useAccount();
  const title = useRef<HTMLHeadingElement>(null);
  return (
    <MenuScreen>
      <BackHome />
      <MenuTitle ref={title} line={FRIENDS_LINE} focusOnMount>
        {FRIENDS_LABEL}
      </MenuTitle>
      {account === null ? (
        <>
          <p>{FRIENDS_GUEST_TEXT}</p>
          <SignInButton />
        </>
      ) : (
        <MyFriends key={account.id} owner={account.id} api={api} store={store} title={title} />
      )}
    </MenuScreen>
  );
}
