// Adicionar um amigo (`/amigos/adicionar`; progressão, §7): o código da pessoa, para mandar, e a busca pelo código ou pelo apelido inteiro. O link de um
// código (`/amigo/<CÓDIGO>`) abre a mesma tela, já com a busca feita. Quem decide quem aparece é o banco. Entra sob demanda (`app/App.tsx`).
import { normalizeCode } from '@coringa/protocol';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { keepFriendLink } from '../../app/friend-link.ts';
import { askFriends } from '../../app/friends.ts';
import type { RoomApi } from '../../app/room-api.ts';
import { navigate } from '../../app/router.ts';
import { FRIENDS_LABEL } from '../../model/copy.ts';
import { friendCodeText, friendLink } from '../../model/friend-code.ts';
import {
  ACCEPT_LABEL,
  ADD_LINE,
  ADD_TITLE,
  addFullText,
  ALREADY_FRIENDS_NOTE,
  answeredText,
  ASK_LABEL,
  ASKED_YOU_NOTE,
  askedText,
  CODE_NOTE,
  CODE_TITLE,
  codeLabel,
  ENTER_ROOM_LABEL,
  FIND_FIELD_LABEL,
  FIND_HINT,
  FIND_LABEL,
  FIND_TITLE,
  FINDING_TEXT,
  FINDS_SPENT_TEXT,
  FRIENDS_GUEST_TEXT,
  LINK_GUEST_TEXT,
  LINK_GUEST_TITLE,
  NEW_CODE_LABEL,
  NOBODY_TEXT,
  NOBODY_TITLE,
  NOT_DONE_TEXT,
  NOT_FOUND_NOW_TEXT,
  notAskedText,
  ROOM_CODE_TEXT,
  SEE_PROFILE_LABEL,
  SELF_TEXT,
  SEND_CODE_LABEL,
  SHARE_CODE_TEXT,
} from '../../model/friends-copy.ts';
import { readFound, type Found, type FriendList } from '../../model/friends.ts';
import { COPY_LABEL } from '../../model/invite-copy.ts';
import type { KeyValueStore } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { leaveNotice } from '../friends/friend-notice.ts';
import { NewCodeDialog } from '../friends/FriendDialogs.tsx';
import { FriendsGate } from '../friends/FriendsGate.tsx';
import { PersonRow } from '../friends/PersonRow.tsx';
import { useFriends, type FriendsState } from '../friends/useFriends.ts';
import { canShare, SendOutcome, useSend } from '../invite/useSend.tsx';
import { useMail } from '../mail-context.ts';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackLink, MenuField, MenuPanel, MenuTitle, StampButton, StampLink } from '../menu/parts.tsx';
import { SignInButton } from '../menu/SignInButton.tsx';
import { LINK_COPIED } from '../text.ts';
import '../menu/account.css';
import '../collection/stage.css';
import '../friends/friends.css';

/** O código, e os botões de mandar o link dele. Sem a folha de compartilhar do aparelho (quase todo PC), copiar é o caminho. */
function SendCode({ code }: { code: string }) {
  const link = friendLink(window.location.origin, code);
  const send = useSend(link);
  const sheet = canShare();
  return (
    <>
      <p className="am-codigo" aria-hidden="true">
        {friendCodeText(code)}
      </p>
      <p className="sr-only">{codeLabel(code)}</p>
      {sheet ? (
        <StampButton tone="gold" onClick={() => void send.share(SHARE_CODE_TEXT)}>
          {SEND_CODE_LABEL}
        </StampButton>
      ) : null}
      <StampButton tone={sheet ? undefined : 'gold'} onClick={() => void send.copy(link, LINK_COPIED)}>
        {COPY_LABEL}
      </StampButton>
      <SendOutcome send={send} />
    </>
  );
}

function MyCode({ friends, code }: { friends: FriendsState; code: string }) {
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  async function renew() {
    setAsking(false);
    setFailed(false);
    setFailed((await friends.send('new_friend_code', {})) === 'silent');
  }
  return (
    <MenuPanel title={CODE_TITLE}>
      {/* Outro código, outro link: o "Link copiado" era do velho. */}
      <SendCode key={code} code={code} />
      <p className="menu-dica">{CODE_NOTE}</p>
      {failed ? (
        <p role="alert" className="menu-erro">
          {NOT_DONE_TEXT}
        </p>
      ) : null}
      <button type="button" className="menu-link" onClick={() => setAsking(true)}>
        {NEW_CODE_LABEL}
      </button>
      <NewCodeDialog open={asking} onCancel={() => setAsking(false)} onConfirm={() => void renew()} />
    </MenuPanel>
  );
}

type Reply =
  | { kind: 'found'; found: Found }
  /** O que se digitou é o código de uma sala aberta, com lugar. */
  | { kind: 'room'; code: string }
  | { kind: 'silent' };

/** O que veio do pedido ou do aceite. `retry`: ficou sem resposta, e o botão continua ali. */
type Said = { kind: 'sent' } | { kind: 'warning'; text: string; retry: boolean };

/** Ela troca de lugar com o botão, que tinha o foco. */
function SaidLine({ focus, warning, children }: { focus: boolean; warning: boolean; children: ReactNode }) {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (focus) line.current?.focus();
  }, [focus]);
  return (
    <p ref={line} tabIndex={-1} className={warning ? 'lj-aviso' : 'am-feito'}>
      {warning ? null : (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="am-certo">
          <path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" strokeWidth="4" />
        </svg>
      )}
      <span>{children}</span>
    </p>
  );
}

function Nobody() {
  return (
    <p>
      <b>{NOBODY_TITLE}</b> {NOBODY_TEXT}
    </p>
  );
}

interface FoundPersonProps {
  found: Extract<Found, { person: unknown }>;
  list: FriendList;
  said: Said | null;
  busy: boolean;
  onAsk: () => void;
  onAccept: (request: string) => void;
}

/** Quem apareceu, e o que dá para fazer. A lista, que cada resposta do banco traz de novo, sabe mais que a busca de antes. */
function FoundPerson({ found, list, said, busy, onAsk, onAccept }: FoundPersonProps) {
  const { person } = found;
  const { nickname } = person;
  const same = (each: { nickname: string }) => each.nickname === nickname;
  const friend = list.friends.find(same);
  const friendship = friend?.id ?? (found.result === 'FRIEND' ? found.id : null);
  const request = list.received.find(same)?.id ?? (found.result === 'RECEIVED' ? found.id : null);
  const sent = said?.kind === 'sent' || found.result === 'SENT' || list.sent.some(same);

  function next(): ReactNode {
    if (friendship !== null) return <StampLink to={`/amigos/${friendship}`}>{SEE_PROFILE_LABEL}</StampLink>;
    if (sent) {
      return (
        <SaidLine focus={said !== null} warning={false}>
          {askedText(nickname)}
        </SaidLine>
      );
    }
    const text = said?.kind === 'warning' ? said.text : list.friends.length >= list.limit ? addFullText(nickname, list.limit) : null;
    const button =
      request === null ? (
        <StampButton tone="gold" disabled={busy} onClick={onAsk}>
          {ASK_LABEL}
        </StampButton>
      ) : (
        <StampButton tone="gold" disabled={busy} onClick={() => onAccept(request)}>
          {ACCEPT_LABEL}
        </StampButton>
      );
    return (
      <>
        {text === null ? null : (
          <SaidLine key={text} focus={said !== null} warning>
            {text}
          </SaidLine>
        )}
        {text === null || (said?.kind === 'warning' && said.retry) ? button : null}
      </>
    );
  }
  return (
    <>
      <ul className="am-lista">
        <PersonRow person={person} frame={friend?.frame} note={friendship !== null ? ALREADY_FRIENDS_NOTE : request === null ? undefined : ASKED_YOU_NOTE} />
      </ul>
      {next()}
    </>
  );
}

interface FindProps {
  friends: FriendsState;
  list: FriendList;
  api: RoomApi;
  /** O código do link: a tela abre com a busca feita. Nulo: o link não tem código que se leia. */
  link: string | null | undefined;
}

function Find({ friends, list, api, link }: FindProps) {
  const { account, controller } = useAccount();
  const { ask, send, sending } = friends;
  const [field, setField] = useState(typeof link === 'string' ? friendCodeText(link) : '');
  /** O texto da busca à vista. É ele que vai no pedido, e nunca o que está no campo agora. */
  const [handle, setHandle] = useState('');
  const [reply, setReply] = useState<Reply | null>(link === null ? { kind: 'found', found: { result: 'NOBODY' } } : null);
  const [searching, setSearching] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const box = useRef<HTMLDivElement>(null);
  /** A busca que vale: mexer no campo larga a que está no ar, e a resposta dela não aparece. */
  const turn = useRef(0);
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const drop = useCallback(() => {
    setReply(null);
    setSaid(null);
    return ++turn.current;
  }, []);

  const search = useCallback(
    async (text: string) => {
      if (controller === null) return;
      const mine = drop();
      setHandle(text);
      setSearching(true);
      const answer = await askFriends(controller, 'find_friend', { handle: text });
      if (mine !== turn.current) return;
      const found = readFound(answer);
      let next: Reply = found === null ? { kind: 'silent' } : { kind: 'found', found };
      // Desligados, ou sem apelido: quem sabe o que mostrar é a lista.
      if (answer === 'off' || found?.result === 'NO_NICKNAME') await ask();
      else if (found?.result === 'NOBODY') {
        // Um apelido pode parecer um código de sala: primeiro as pessoas.
        const code = normalizeCode(text);
        const room = code === null ? null : await api.info(code).catch(() => null);
        if (room !== null && !room.full && room.status === 'LOBBY') next = { kind: 'room', code: room.code };
      }
      if (mine !== turn.current) return;
      setSearching(false);
      setReply(next);
    },
    [api, ask, controller, drop],
  );

  // Uma busca só, também no modo estrito, que monta duas vezes: elas são contadas.
  const begun = useRef(false);
  useEffect(() => {
    if (typeof link !== 'string' || begun.current) return;
    begun.current = true;
    void search(link);
  }, [link, search]);

  // A resposta pode nascer abaixo da dobra. (O jsdom não tem `scrollIntoView`.)
  useEffect(() => {
    if (reply !== null) box.current?.scrollIntoView?.({ block: 'nearest' });
  }, [reply]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (field.trim() !== '' && !(searching && field === handle)) void search(field);
  }

  /** Viraram amigos: a lista conta. */
  function toList(nickname: string) {
    if (account === null || !live.current) return;
    leaveNotice(account.id, { text: answeredText('FRIENDS', nickname, list.limit) });
    navigate('/amigos');
  }

  async function request(nickname: string) {
    const mine = turn.current;
    const result = await send('ask_friend', { handle });
    if (result === 'busy' || result === 'off' || mine !== turn.current) return;
    if (result === 'FRIENDS') toList(nickname);
    else if (result === 'SENT') setSaid({ kind: 'sent' });
    else if (result === 'silent') setSaid({ kind: 'warning', text: NOT_DONE_TEXT, retry: true });
    else setSaid({ kind: 'warning', text: notAskedText(result, nickname, list.limit), retry: false });
  }

  async function accept(id: string, nickname: string) {
    const mine = turn.current;
    const result = await send('answer_friend', { request: id, accept: true });
    if (result === 'busy' || result === 'off' || mine !== turn.current) return;
    if (result === 'FRIENDS') toList(nickname);
    else if (result === 'silent') setSaid({ kind: 'warning', text: NOT_DONE_TEXT, retry: true });
    else setSaid({ kind: 'warning', text: answeredText(result, nickname, list.limit), retry: false });
  }

  function shown(answer: Reply): ReactNode {
    if (answer.kind === 'silent') return <p>{NOT_FOUND_NOW_TEXT}</p>;
    if (answer.kind === 'room') {
      return (
        <>
          <p>{ROOM_CODE_TEXT}</p>
          <StampLink to={`/s/${answer.code}`} tone="gold">
            {ENTER_ROOM_LABEL}
          </StampLink>
        </>
      );
    }
    const { found } = answer;
    if ('person' in found) {
      const { nickname } = found.person;
      return (
        <FoundPerson
          found={found}
          list={list}
          said={said}
          busy={sending !== null}
          onAsk={() => void request(nickname)}
          onAccept={(id) => void accept(id, nickname)}
        />
      );
    }
    if (found.result === 'SELF') return <p>{SELF_TEXT}</p>;
    return found.result === 'WAIT' ? <p>{FINDS_SPENT_TEXT}</p> : <Nobody />;
  }

  return (
    <MenuPanel title={FIND_TITLE} order={1}>
      <form className="flex flex-col gap-4" noValidate onSubmit={submit}>
        <MenuField
          label={FIND_FIELD_LABEL}
          value={field}
          onChange={(event) => {
            setField(event.target.value);
            drop();
            setSearching(false);
          }}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          hint={FIND_HINT}
        />
        <StampButton type="submit" tone={reply === null ? 'gold' : undefined}>
          {FIND_LABEL}
        </StampButton>
      </form>
      <div ref={box} aria-live="polite" className="am-achado empty:hidden">
        {searching ? <p className="am-resposta">{FINDING_TEXT}</p> : reply === null ? null : <div className="am-resposta">{shown(reply)}</div>}
      </div>
    </MenuPanel>
  );
}

export interface AddFriendProps {
  api: RoomApi;
  store: KeyValueStore;
  /** De `/amigo/<CÓDIGO>`: o código, ou nulo se o endereço não traz um que se leia. */
  link?: string | null;
}

/** A de uma conta. Trocou a conta, é outra (`key`): nada passa de uma para a outra. */
function Adding({ api, store, link }: AddFriendProps) {
  const { blocked } = useMail();
  const friends = useFriends(!blocked);
  return (
    <FriendsGate friends={friends} api={api} store={store}>
      {(list) => (
        <>
          {list.code === null ? null : <MyCode friends={friends} code={list.code} />}
          <Find friends={friends} list={list} api={api} link={link} />
        </>
      )}
    </FriendsGate>
  );
}

function Guest({ link }: Pick<AddFriendProps, 'link'>) {
  if (link === null) return <Nobody />;
  if (link === undefined) {
    return (
      <>
        <p>{FRIENDS_GUEST_TEXT}</p>
        <SignInButton />
      </>
    );
  }
  return (
    <MenuPanel title={LINK_GUEST_TITLE}>
      <p>{LINK_GUEST_TEXT}</p>
      <SignInButton onEnter={() => keepFriendLink(link)} />
    </MenuPanel>
  );
}

export default function AddFriend({ api, store, link }: AddFriendProps) {
  const { account } = useAccount();
  return (
    <MenuScreen>
      <BackLink to="/amigos">{FRIENDS_LABEL}</BackLink>
      <MenuTitle line={ADD_LINE} focusOnMount>
        {ADD_TITLE}
      </MenuTitle>
      {account === null ? <Guest link={link} /> : <Adding key={account.id} api={api} store={store} link={link} />}
    </MenuScreen>
  );
}
