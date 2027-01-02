// Entrar numa sala (spec §2.2) e viver nela (§6.2, §6.3). O lobby e a mesa são as telas de verdade; o fim de
// partida (painel, revanche) e o menu da partida moram na própria mesa (`PlayTable`).
import type { PlayerId, PlayerView } from '@coringa/engine';
import { DEFAULT_LOOK, HttpError, normalizeCode, normalizeLook, normalizeNickname, parseTarget, roomLink, type RoomMessage } from '@coringa/protocol';
import { createElement, useCallback, useEffect, useRef, useState, type ComponentType, type FormEvent } from 'react';
import { clearDiagnosticContext, setDiagnosticContext } from '../../app/diagnostic-context.ts';
import { forgetReload, openReloadMarks, reloadOnce } from '../../app/reload-once.ts';
import type { RoomApi } from '../../app/room-api.ts';
import { navigate } from '../../app/router.ts';
import { requestChallenge } from '../../model/challenge-intent.ts';
import { roomLooks, sentLook } from '../../model/looks.ts';
import { BLOCKED_TITLE, BLOCKED_TRAIN_LABEL } from '../../model/copy.ts';
import {
  ACCEPT_LABEL,
  CHALLENGE_BACK_LABEL,
  challengeTitle,
  CLOSED_TEXT,
  CLOSED_TITLE,
  emptyRoomTitle,
  GUIDED_NOTE,
} from '../../model/invite-copy.ts';
import { forgetAccept, pendingAccept } from '../../model/invite-intent.ts';
import type { Invite } from '../../model/invites.ts';
import { saysBlocked } from '../../model/nickname-claim.ts';
import { OTHER_OPPONENT_LABEL, PREPARING_LINE } from '../../model/queue-copy.ts';
import { requestSearch } from '../../model/queue-intent.ts';
import type { Session } from '../../model/session.ts';
import {
  forgetSeat,
  introSkipped,
  loadPrefs,
  loadSeat,
  loadTutorialState,
  neverPlayed,
  saveSeat,
  type KeyValueStore,
  type SeatSession,
} from '../../model/storage.ts';
import { useAccount, useKeep } from '../account-context.ts';
import { useReducedMotion } from '../anim/useReducedMotion.ts';
import { requestLook } from '../cards/LooksProvider.tsx';
import { ChatContext } from '../chat/chat-context.ts';
import { useRoomChat } from '../chat/useRoomChat.ts';
import { useBeforeMatch } from '../fullscreen/fullscreen-context.ts';
import { ClosedInvite } from '../friends/ClosedInvite.tsx';
import { BlockedText } from '../menu/BlockedNotice.tsx';
import { IntroBoundary } from '../intro/IntroBoundary.tsx';
import { Goal } from '../invite/Goal.tsx';
import { loadGuide } from '../invite/guide-loader.ts';
import type { GuidedTableProps } from '../invite/GuidedTable.tsx';
import type { OpeningProps } from '../opening/Opening.tsx';
import { loadedOpening, loadOpening } from '../opening/opening-loader.ts';
import { loadDraw } from '../draw/draw-loader.ts';
import { Button, Panel, Screen, TextField, Title } from '../parts.tsx';
import { ConnectionBanner } from '../table/Banners.tsx';
import { NicknameField } from '../NicknameField.tsx';
import { NICKNAME_ERROR, OFFLINE, ROOM_FULL, TOO_MANY } from '../text.ts';
import { useNickname } from '../useNickname.ts';
import { useSession } from '../useSession.ts';
import { PlayTable } from '../table/PlayTable.tsx';
import { Lobby } from './Lobby.tsx';
import { Stopped } from './Stopped.tsx';

const defaultReload = (): void => window.location.reload();

export interface RoomGateProps {
  code: string | null;
  api: RoomApi;
  store: KeyValueStore;
  /** Recarrega a página (padrão: `location.reload`). Os testes trocam. */
  reload?: () => void;
  /** Onde fica a marca contra o laço de recarga (padrão: `sessionStorage`). */
  marks?: KeyValueStore;
}

export function RoomGate({ code, api, store, reload = defaultReload, marks }: RoomGateProps) {
  if (code === null) return <InvalidCode />;
  return <RoomEntry key={code} code={code} api={api} store={store} reload={reload} marks={marks} />;
}

// ---------------------------------------------------------------------------------------------
// Código fora do formato

function InvalidCode() {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    let code = normalizeCode(value);
    if (code === null) {
      try {
        code = parseTarget(value, window.location.origin).code;
      } catch {
        code = null;
      }
    }
    if (code === null) {
      setError('Esse não parece um código de sala: são 6 caracteres, ou o link inteiro.');
      return;
    }
    navigate(`/s/${code}`);
  }

  return (
    <Screen>
      <Title>Código inválido</Title>
      <Panel>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <TextField
            label="Digite outro código"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            error={error}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
          <Button type="submit">Entrar</Button>
        </form>
        <Button variant="secondary" onClick={() => navigate('/')}>
          Voltar ao início
        </Button>
      </Panel>
    </Screen>
  );
}

// ---------------------------------------------------------------------------------------------
// Entrada (sem token → `info` → apelido → `join`)

type Step =
  | { kind: 'checking' }
  /** `host`: quem chamou, ou `null` numa sala sem ninguém. */
  | { kind: 'form'; host: string | null }
  | { kind: 'missing' }
  | { kind: 'full' }
  /** Já aceitou, pela lista de amigos: entra sem formulário. */
  | { kind: 'entering' }
  | { kind: 'closed'; invite: Invite }
  | { kind: 'retry'; text: string }
  /** `accepted`: entrou agora, por "Aceitar o desafio"; quem volta com o assento guardado, não. */
  | { kind: 'online'; seat: SeatSession; accepted: boolean };

function failure(error: unknown): Step {
  if (error instanceof HttpError && error.status === 404) return { kind: 'missing' };
  if (error instanceof HttpError && error.status === 409) return { kind: 'full' };
  if (error instanceof HttpError && error.status === 429) return { kind: 'retry', text: TOO_MANY };
  if (error instanceof HttpError) return { kind: 'retry', text: 'O servidor não conseguiu responder' };
  return { kind: 'retry', text: OFFLINE };
}

/** A sala que se foi, ou encheu: quem veio por um convite lê de quem ele era. */
const orClosed = (step: Step, invite: Invite | null): Step => (invite !== null && (step.kind === 'missing' || step.kind === 'full') ? { kind: 'closed', invite } : step);

interface EntryProps {
  code: string;
  api: RoomApi;
  store: KeyValueStore;
  reload: () => void;
  marks: KeyValueStore | undefined;
}

function RoomEntry({ code, api, store, reload, marks }: EntryProps) {
  // O convite que a pessoa aceitou no aviso ou em `/amigos`, com a sala conferida ali. Recarregar o perde, e a tela volta a ser a do link.
  const [acceptance] = useState(() => pendingAccept(code));
  useEffect(forgetAccept, []);
  const [invite, setInvite] = useState(acceptance?.invite ?? null);
  const [step, setStep] = useState<Step>(() => {
    const seat = loadSeat(store, code);
    if (seat !== null) return { kind: 'online', seat, accepted: false };
    if (acceptance?.standing === 'closed') return { kind: 'closed', invite: acceptance.invite };
    return { kind: acceptance === null ? 'checking' : 'entering' };
  });
  const nickname = useNickname(api, store);
  const keep = useKeep(store);
  const { controller } = useAccount();
  const before = useBeforeMatch();
  const [busy, setBusy] = useState(false);
  // Quem nunca jogou lê o objetivo antes da mesa, e nela vê o que tocar. Visto ao abrir: entrar já salva o apelido.
  const [novice] = useState(() => neverPlayed(store));
  // Sem `sessionStorage` de verdade a marca não sobrevive à recarga: `null` quer dizer "não recarregue" (spec §6.3).
  const [reloadMarks] = useState(() => openReloadMarks(marks));

  // A abertura com os decks: pedida já aqui, antes do apelido, para ter chegado quando a partida largar.
  useEffect(() => {
    loadOpening().catch(() => undefined);
    loadDraw().catch(() => undefined);
    if (novice) loadGuide().catch(() => undefined);
  }, [novice]);

  // Sem token salvo: a sala existe, está no lobby e tem vaga?
  useEffect(() => {
    if (step.kind !== 'checking') return;
    let live = true;
    api.info(code).then(
      (info) => {
        if (!live) return;
        if (info.full || info.status !== 'LOBBY') setStep(orClosed({ kind: 'full' }, invite));
        else if (invite === null) setStep({ kind: 'form', host: info.nicknames[0] ?? null });
        // O mesmo código pode já ser de outra pessoa.
        else setStep(info.nicknames.includes(invite.host) ? { kind: 'entering' } : { kind: 'closed', invite });
      },
      (error: unknown) => {
        if (live) setStep(orClosed(failure(error), invite));
      },
    );
    return () => {
      live = false;
    };
  }, [api, code, step.kind, invite]);

  // O token foi recusado (4003): volta ao começo do fluxo, que pode oferecer o assento livre.
  const restart = useCallback(() => {
    setInvite(null);
    setStep({ kind: 'checking' });
  }, []);

  /** Uma entrada por vez: o modo estrito pede duas. */
  const flying = useRef(false);
  async function join(accepted: boolean) {
    if (flying.current) return;
    flying.current = true;
    const valid = await nickname.settle();
    if (valid === null) {
      flying.current = false;
      setBusy(false);
      askNickname();
      return;
    }
    try {
      // A aparência das preferências, lida na hora de entrar (a entrada por link não mostra o painel); no padrão, a chamada é a de hoje (H1).
      const sent = sentLook(loadPrefs(store).look ?? DEFAULT_LOOK);
      // De quem é o assento: a conta de quando o pedido saiu, que é a que o servidor vê.
      const owner = controller?.getSnapshot()?.id ?? null;
      const joined = await (novice ? api.join(code, valid, sent, true) : sent === undefined ? api.join(code, valid) : api.join(code, valid, sent));
      const seat: SeatSession = { token: joined.token, playerId: joined.playerId, nickname: valid, owner, ...(novice ? { guided: true } : {}) };
      keep({ nickname: valid });
      saveSeat(store, code, seat);
      setStep({ kind: 'online', seat, accepted });
    } catch (error) {
      if (saysBlocked(error)) {
        nickname.block();
        askNickname();
      } else if (error instanceof HttpError && error.status === 400) {
        nickname.refuse(NICKNAME_ERROR);
        askNickname();
      } else setStep(orClosed(failure(error), invite));
    } finally {
      flying.current = false;
      setBusy(false);
    }
  }

  /** Quem entrava sem formulário precisa dele: o apelido falta, ou foi recusado. Aceitar segue valendo. */
  function askNickname() {
    setStep((now) => (now.kind === 'entering' && invite !== null ? { kind: 'form', host: invite.host } : now));
  }
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- é um pedido de rede: o estado muda quando ele responde
    if (step.kind === 'entering') void join(true);
    else if (step.kind === 'form' && invite !== null) nickname.field.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando a tela muda de passo
  }, [step.kind]);

  switch (step.kind) {
    case 'online':
      return (
        <Online
          code={code}
          seat={step.seat}
          accepted={step.accepted}
          api={api}
          store={store}
          marks={reloadMarks}
          reload={reload}
          onAuth={restart}
        />
      );
    case 'checking':
      return (
        <Screen>
          <p role="status">Procurando a sala…</p>
        </Screen>
      );
    case 'entering':
      return <Connecting />;
    case 'closed':
      return <ClosedInvite invite={step.invite} />;
    case 'form':
      if (nickname.blocked) {
        return (
          <Screen>
            <Title>{BLOCKED_TITLE}</Title>
            <Panel>
              <BlockedText />
              <Button onClick={() => navigate('/treinar')}>{BLOCKED_TRAIN_LABEL}</Button>
            </Panel>
          </Screen>
        );
      }
      return (
        <Screen>
          <div className="[overflow-wrap:anywhere]">
            <Title>{step.host === null ? emptyRoomTitle(code) : challengeTitle(step.host)}</Title>
          </div>
          <Panel>
            {novice && step.host !== null ? <Goal host={step.host} /> : null}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const enter = () => {
                  setBusy(true);
                  void join(step.host !== null);
                };
                // Aceitar já marca o pronto: a pergunta vem antes de entrar. Numa sala vazia, quem pergunta é o "Estou pronto"; sem apelido, o campo diz o que
                // falta; e quem veio de um convite aceito já respondeu.
                if (step.host === null || invite !== null || normalizeNickname(nickname.value) === null) enter();
                else before(enter);
              }}
              className="flex flex-col gap-4"
              noValidate
            >
              <NicknameField nickname={nickname} busy={busy} />
              <Button type="submit" disabled={busy}>
                {step.host === null ? 'Entrar' : ACCEPT_LABEL}
              </Button>
              {novice ? <p className="text-center text-sm">{GUIDED_NOTE}</p> : null}
            </form>
          </Panel>
        </Screen>
      );
    case 'missing':
      return (
        <Screen>
          <Title>{CLOSED_TITLE}</Title>
          <Panel>
            <p>{CLOSED_TEXT}</p>
            <Button onClick={() => navigate('/jogar')}>{CHALLENGE_BACK_LABEL}</Button>
          </Panel>
        </Screen>
      );
    case 'full':
      return (
        <Screen>
          <Title>{ROOM_FULL}</Title>
          <Panel>
            <Button onClick={() => navigate('/jogar')}>Criar outra sala</Button>
          </Panel>
        </Screen>
      );
    case 'retry':
      return (
        <Screen>
          <Title>{step.text}</Title>
          <Panel>
            <Button onClick={() => setStep({ kind: 'checking' })}>Tentar de novo</Button>
          </Panel>
        </Screen>
      );
  }
}

// ---------------------------------------------------------------------------------------------
// Conectado

interface OnlineProps {
  code: string;
  seat: SeatSession;
  /** Acabou de aceitar o desafio: entra já pronto. */
  accepted: boolean;
  api: RoomApi;
  store: KeyValueStore;
  /** `null`: sem `sessionStorage`, a marca não sobreviveria à recarga e a página giraria sem fim. */
  marks: KeyValueStore | null;
  reload: () => void;
  onAuth: () => void;
}

function Online({ code, seat, accepted, api, store, marks, reload, onAuth }: OnlineProps) {
  const [session, setSession] = useState<Session | null>(null);

  // A sessão nasce e morre com este efeito: o `dispose()` solta os ouvintes e fecha a conexão. Criar a conexão
  // aqui (e não ao renderizar) faz o modo estrito, que monta duas vezes, abrir um socket só no fim.
  useEffect(() => {
    const created = api.connect(code, seat);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publica o recurso criado por este efeito; é o único jeito de a árvore enxergá-lo
    setSession(created);
    let handled = false;
    let opening = false;
    let readied = !accepted;

    const onChange = () => {
      const snapshot = created.snapshot();
      // A abertura toca se dá para tocar agora: senão a mesa abre direto. É decidido aqui, antes de a tela desenhar o `state` (este ouvinte
      // vem antes do dela), e uma vez só: a cena nunca entra por cima de uma mesa que já apareceu.
      const starting = snapshot.opening && !opening;
      opening = snapshot.opening;
      if (starting && (loadedOpening() === null || document.hidden || introSkipped(store))) {
        created.endOpening();
        return;
      }
      // A marca só sai com a prova de que o servidor aceitou o `hello` (a primeira `room` ou `state`). O `open` do
      // socket vem antes do `hello`, e o 4001 é a resposta a ele: limpar no `open` reabriria o laço de recargas.
      if (snapshot.room !== null || snapshot.state !== null) forgetReload(marks);
      // Aceitar já marca o pronto, uma vez só: depois de uma queda, quem marca é a pessoa. Se quem chamou saiu nesse meio-tempo, não marca: a
      // partida largaria com o próximo que chegasse.
      if (!readied && snapshot.room?.status === 'LOBBY') {
        readied = true;
        if (snapshot.room.seats.length > 1) created.ready(true);
      }
      if (snapshot.stop === null) {
        handled = false;
        return;
      }
      if (handled) return;
      handled = true;
      switch (snapshot.stop) {
        case 'ROOM_GONE':
          forgetSeat(store, code);
          return;
        case 'AUTH':
          forgetSeat(store, code);
          onAuth();
          return;
        case 'PROTOCOL':
          reloadOnce(marks, reload);
          return;
        case 'LEFT':
          navigate('/');
          return;
        case 'NO_SHOW':
          // A sala da busca que não largou: volta à fila, e a volta não conta como busca nova.
          forgetSeat(store, code);
          requestSearch({ fresh: false, notice: 'NO_SHOW' });
          navigate('/buscar', { replace: true });
          return;
        case 'OTHER_TAB':
          return;
      }
    };
    const unsubscribe = created.subscribe(onChange);

    // A aba voltou ao primeiro plano ou a rede voltou: reconecta já, ou sonda o socket (spec §6.2).
    const wake = () => {
      if (created.snapshot().status !== 'stopped') created.wake();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') wake();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', wake);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', wake);
      unsubscribe();
      created.dispose();
    };
  }, [api, code, seat, accepted, store, marks, reload, onAuth]);

  if (session === null) return <Connecting />;
  return <OnlineRoom session={session} accepted={accepted} guided={seat.guided === true} code={code} api={api} store={store} reload={reload} />;
}

function Connecting() {
  return (
    <Screen>
      <p role="status">Conectando à sala…</p>
    </Screen>
  );
}

/** "Desafiar outro amigo": sair da tela da sala desmonta `Online`, cujo efeito descarta a sessão e fecha a conexão. */
const goChallenge = (comeback: number | null): void => {
  requestChallenge({ comeback });
  navigate('/jogar');
};
const goHome = (): void => navigate('/');

/** "Buscar outro oponente", no fim da partida da busca. */
const goSearch = (): void => {
  requestSearch({ fresh: true });
  navigate('/buscar');
};

/** Os dois lados da abertura: o apelido, a aparência e o que cada assento traz da conta. */
function openingSides({ seats }: RoomMessage, { me, opponent }: PlayerView): Pick<OpeningProps, 'me' | 'opponent'> {
  const { mine, theirs } = roomLooks(seats, me, opponent.id);
  const who = (id: PlayerId) => {
    const seat = seats.find(({ playerId }) => playerId === id);
    return { nickname: seat?.nickname ?? '', level: seat?.level, frame: seat?.frame, title: seat?.title };
  };
  return { me: { ...who(me), look: mine }, opponent: { ...who(opponent.id), look: theirs } };
}

/** A mesa da sala: a de sempre ou, na primeira partida de quem nunca jogou, a que mostra o que tocar. `null` enquanto o pedaço dela não chega. */
function useRoomTable(guided: boolean, store: KeyValueStore): ComponentType<GuidedTableProps> | null {
  // Pular as dicas, ou acabar a partida, já as tira da mesa: trocá-la por outra remontaria tudo.
  const [wanted] = useState(() => guided && loadTutorialState(store) === null);
  const [table, setTable] = useState<{ Table: ComponentType<GuidedTableProps> } | null>(() => (wanted ? null : { Table: PlayTable }));
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    loadGuide().then(
      (Table) => live && setTable({ Table }),
      // Sem as dicas, joga-se do mesmo jeito.
      () => live && setTable({ Table: PlayTable }),
    );
    return () => {
      live = false;
    };
  }, [wanted]);
  return table?.Table ?? null;
}

interface OnlineRoomProps {
  session: Session;
  accepted: boolean;
  /** Primeira partida de quem nunca jogou. */
  guided: boolean;
  code: string;
  api: RoomApi;
  store: KeyValueStore;
  reload: () => void;
}

function OnlineRoom({ session, accepted, guided, code, api, store, reload }: OnlineRoomProps) {
  const snapshot = useSession(session);
  const reduced = useReducedMotion(snapshot.prefs.reduceMotion);
  const chat = useRoomChat(session, snapshot, code, store, reduced);
  const endOpening = useCallback(() => session.endOpening(), [session]);
  const roomTable = useRoomTable(guided, store);
  const before = useBeforeMatch();
  /** "Buscar outro oponente": a revanche pedida sai antes, ou o aceite dela largaria a partida por baixo da pergunta. */
  const searchAnother = () => {
    session.rematch(false);
    before(() => {
      if (session.snapshot().room?.status !== 'PLAYING') goSearch();
    });
  };
  const seq = snapshot.state?.seq ?? null;
  const epoch = snapshot.state?.epoch ?? null;

  // O diagnóstico copiável da fronteira de erro sabe em que sala e em que `seq` a tela estava.
  useEffect(() => {
    setDiagnosticContext({ code, seq, epoch });
    return clearDiagnosticContext;
  }, [code, seq, epoch]);

  // Os pacotes das aparências dos assentos (decks e raças, fatia 3), pedidos assim que o `room` as traz, ainda no lobby: a mesa não nasce em
  // cordel. A dependência é o texto das aparências, não o `seats` (um vetor novo a cada mensagem de presença); o padrão não pede nada.
  const seatLooks = (snapshot.room?.seats ?? [])
    .map((seat) => {
      const look = normalizeLook(seat.look);
      return `${look.deck}:${look.race}`;
    })
    .join(',');
  useEffect(() => {
    if (seatLooks === '') return;
    for (const pair of seatLooks.split(',')) {
      const [deck, race] = pair.split(':');
      requestLook(normalizeLook({ deck, race }));
    }
  }, [seatLooks]);

  const { stop, status, room } = snapshot;
  if (stop === 'ROOM_GONE' || stop === 'PROTOCOL' || stop === 'OTHER_TAB') {
    return <Stopped reason={stop} onUseHere={() => session.wake()} onReload={reload} />;
  }
  if (stop !== null || room === null) return <Connecting />;

  const banner = status === 'reconnecting' ? <ConnectionBanner slowRetry={snapshot.slowRetry} /> : null;

  const lobby = room.status === 'LOBBY';
  // A sala da busca larga sozinha e não tem convite: os dois já confirmaram na fila.
  const queued = room.origin === 'QUEUE';
  const opening = snapshot.opening && !lobby && snapshot.state !== null ? loadedOpening() : null;
  const screen = lobby ? (
    <Screen>
      {banner}
      {queued ? <p role="status">{PREPARING_LINE}</p> : <Lobby session={session} accepted={accepted} />}
    </Screen>
  ) : snapshot.state === null ? <Connecting /> : opening !== null ? (
    <IntroBoundary onError={endOpening}>
      {createElement(opening, { ...openingSides(room, snapshot.state.view), reduced, onDone: endOpening })}
    </IntroBoundary>
  ) : roomTable === null ? <Connecting /> : (
    createElement(roomTable, {
      session,
      store,
      inviteLink: queued ? undefined : roomLink(window.location.origin, code),
      loadVersion: api.version,
      loadXpTable: api.xpTable,
      onNewRoom: queued ? searchAnother : goChallenge,
      newRoomLabel: queued ? OTHER_OPPONENT_LABEL : undefined,
      onHome: goHome,
    })
  );
  // A mesa e o lobby põem o chat no lugar dele. Na abertura com os decks não há nenhum dos dois: o que chega espera a mesa.
  return <ChatContext value={chat}>{screen}</ChatContext>;
}
