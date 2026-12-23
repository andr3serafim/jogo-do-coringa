// Entrar numa sala (spec §2.2) e viver nela (§6.2, §6.3). O lobby e a mesa são as telas de verdade; o fim de
// partida (painel, revanche) e o menu da partida moram na própria mesa (`PlayTable`).
import type { PlayerId, PlayerView } from '@coringa/engine';
import { DEFAULT_LOOK, HttpError, normalizeCode, normalizeLook, normalizeNickname, parseTarget, roomLink, type RoomMessage } from '@coringa/protocol';
import { createElement, useCallback, useEffect, useState, type FormEvent } from 'react';
import { clearDiagnosticContext, setDiagnosticContext } from '../../app/diagnostic-context.ts';
import { forgetReload, openReloadMarks, reloadOnce } from '../../app/reload-once.ts';
import type { RoomApi } from '../../app/room-api.ts';
import { navigate } from '../../app/router.ts';
import { roomLooks, sentLook } from '../../model/looks.ts';
import { OTHER_OPPONENT_LABEL, PREPARING_LINE } from '../../model/queue-copy.ts';
import { requestSearch } from '../../model/queue-intent.ts';
import type { Session } from '../../model/session.ts';
import {
  forgetSeat,
  introSkipped,
  loadNickname,
  loadPrefs,
  loadSeat,
  saveNickname,
  saveSeat,
  type KeyValueStore,
  type SeatSession,
} from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { useReducedMotion } from '../anim/useReducedMotion.ts';
import { requestLook } from '../cards/LooksProvider.tsx';
import { IntroBoundary } from '../intro/IntroBoundary.tsx';
import type { OpeningProps } from '../opening/Opening.tsx';
import { loadedOpening, loadOpening } from '../opening/opening-loader.ts';
import { Button, Panel, Screen, TextField, Title } from '../parts.tsx';
import { ConnectionBanner } from '../table/Banners.tsx';
import { NICKNAME_ERROR, OFFLINE, ROOM_FULL, ROOM_MISSING, TOO_MANY } from '../text.ts';
import { useSession } from '../useSession.ts';
import { useSound } from '../sound-context.ts';
import { PlayTable } from '../table/PlayTable.tsx';
import { Lobby } from './Lobby.tsx';
import { RoomChat } from './RoomChat.tsx';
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
  | { kind: 'form' }
  | { kind: 'missing' }
  | { kind: 'full' }
  | { kind: 'retry'; text: string }
  | { kind: 'online'; seat: SeatSession };

function failure(error: unknown): Step {
  if (error instanceof HttpError && error.status === 404) return { kind: 'missing' };
  if (error instanceof HttpError && error.status === 409) return { kind: 'full' };
  if (error instanceof HttpError && error.status === 429) return { kind: 'retry', text: TOO_MANY };
  if (error instanceof HttpError) return { kind: 'retry', text: 'O servidor não conseguiu responder' };
  return { kind: 'retry', text: OFFLINE };
}

interface EntryProps {
  code: string;
  api: RoomApi;
  store: KeyValueStore;
  reload: () => void;
  marks: KeyValueStore | undefined;
}

function RoomEntry({ code, api, store, reload, marks }: EntryProps) {
  const [step, setStep] = useState<Step>(() => {
    const seat = loadSeat(store, code);
    return seat === null ? { kind: 'checking' } : { kind: 'online', seat };
  });
  const [nickname, setNickname] = useState(() => loadNickname(store));
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const { controller } = useAccount();
  const [busy, setBusy] = useState(false);
  // Sem `sessionStorage` de verdade a marca não sobrevive à recarga: `null` quer dizer "não recarregue" (spec §6.3).
  const [reloadMarks] = useState(() => openReloadMarks(marks));

  // A abertura com os decks: pedida já aqui, antes do apelido, para ter chegado quando a partida largar.
  useEffect(() => {
    loadOpening().catch(() => undefined);
  }, []);

  // Sem token salvo: a sala existe, está no lobby e tem vaga?
  useEffect(() => {
    if (step.kind !== 'checking') return;
    let live = true;
    api.info(code).then(
      (info) => {
        if (!live) return;
        setStep(info.full || info.status !== 'LOBBY' ? { kind: 'full' } : { kind: 'form' });
      },
      (error: unknown) => {
        if (live) setStep(failure(error));
      },
    );
    return () => {
      live = false;
    };
  }, [api, code, step.kind]);

  // O token foi recusado (4003): volta ao começo do fluxo, que pode oferecer o assento livre.
  const restart = useCallback(() => setStep({ kind: 'checking' }), []);

  async function join(event: FormEvent) {
    event.preventDefault();
    const valid = normalizeNickname(nickname);
    if (valid === null) {
      setNicknameError(NICKNAME_ERROR);
      return;
    }
    setNicknameError(null);
    setBusy(true);
    try {
      // A aparência das preferências, lida na hora de entrar (a entrada por link não mostra o painel); no padrão, a chamada é a de hoje (H1).
      const sent = sentLook(loadPrefs(store).look ?? DEFAULT_LOOK);
      const joined = await (sent === undefined ? api.join(code, valid) : api.join(code, valid, sent));
      const seat: SeatSession = { token: joined.token, playerId: joined.playerId, nickname: valid };
      saveNickname(store, valid);
      void controller?.keepNickname(valid);
      saveSeat(store, code, seat);
      setStep({ kind: 'online', seat });
    } catch (error) {
      if (error instanceof HttpError && error.status === 400) setNicknameError(NICKNAME_ERROR);
      else setStep(failure(error));
    } finally {
      setBusy(false);
    }
  }

  switch (step.kind) {
    case 'online':
      return (
        <Online code={code} seat={step.seat} api={api} store={store} marks={reloadMarks} reload={reload} onAuth={restart} />
      );
    case 'checking':
      return (
        <Screen>
          <p role="status">Procurando a sala…</p>
        </Screen>
      );
    case 'form':
      return (
        <Screen>
          <Title>Entrar na sala {code}</Title>
          <Panel>
            <form onSubmit={(event) => void join(event)} className="flex flex-col gap-4" noValidate>
              <TextField
                label="Seu apelido"
                hint="De 1 a 20 caracteres."
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                error={nicknameError}
                autoComplete="nickname"
                autoCapitalize="words"
              />
              <Button type="submit" disabled={busy}>
                Entrar
              </Button>
            </form>
          </Panel>
        </Screen>
      );
    case 'missing':
      return (
        <Screen>
          <Title>{ROOM_MISSING}</Title>
          <Panel>
            <Button onClick={() => navigate('/jogar')}>Criar sala</Button>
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
  api: RoomApi;
  store: KeyValueStore;
  /** `null`: sem `sessionStorage`, a marca não sobreviveria à recarga e a página giraria sem fim. */
  marks: KeyValueStore | null;
  reload: () => void;
  onAuth: () => void;
}

function Online({ code, seat, api, store, marks, reload, onAuth }: OnlineProps) {
  const [session, setSession] = useState<Session | null>(null);

  // A sessão nasce e morre com este efeito: o `dispose()` solta os ouvintes e fecha a conexão. Criar a conexão
  // aqui (e não ao renderizar) faz o modo estrito, que monta duas vezes, abrir um socket só no fim.
  useEffect(() => {
    const created = api.connect(code, seat);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publica o recurso criado por este efeito; é o único jeito de a árvore enxergá-lo
    setSession(created);
    let handled = false;
    let opening = false;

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
  }, [api, code, seat, store, marks, reload, onAuth]);

  if (session === null) return <Connecting />;
  return <OnlineRoom session={session} code={code} api={api} store={store} reload={reload} />;
}

function Connecting() {
  return (
    <Screen>
      <p role="status">Conectando à sala…</p>
    </Screen>
  );
}

/** "Nova sala": sair da tela da sala desmonta `Online`, cujo efeito descarta a sessão e fecha a conexão. */
const goPlay = (): void => navigate('/jogar');

/** "Buscar outro oponente", no fim da partida da busca. */
const goSearch = (): void => {
  requestSearch({ fresh: true });
  navigate('/buscar');
};

/** Os dois lados da abertura: o apelido e a aparência de cada assento. */
function openingSides({ seats }: RoomMessage, { me, opponent }: PlayerView): Pick<OpeningProps, 'me' | 'opponent'> {
  const { mine, theirs } = roomLooks(seats, me, opponent.id);
  const nickname = (id: PlayerId) => seats.find((seat) => seat.playerId === id)?.nickname ?? '';
  return { me: { nickname: nickname(me), look: mine }, opponent: { nickname: nickname(opponent.id), look: theirs } };
}

interface OnlineRoomProps {
  session: Session;
  code: string;
  api: RoomApi;
  store: KeyValueStore;
  reload: () => void;
}

function OnlineRoom({ session, code, api, store, reload }: OnlineRoomProps) {
  const snapshot = useSession(session);
  const sound = useSound();
  const [chatOpen, setChatOpen] = useState(false);
  const [chatReadThrough, setChatReadThrough] = useState(0);
  const reduced = useReducedMotion(snapshot.prefs.reduceMotion);
  const endOpening = useCallback(() => session.endOpening(), [session]);
  const seq = snapshot.state?.seq ?? null;
  const epoch = snapshot.state?.epoch ?? null;

  useEffect(() => {
    let received = session.snapshot().chatReceived;
    return session.subscribe(() => {
      const current = session.snapshot();
      if (current.chatReceived > received && current.chatConnected) sound.play('chat');
      received = current.chatReceived;
    });
  }, [session, sound]);

  if (!snapshot.chatConnected && chatReadThrough !== snapshot.chatReceived) {
    setChatReadThrough(snapshot.chatReceived);
  }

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
  // Durante a abertura o chat fechou: o que chega conta como não lido.
  const chatShown = chatOpen && opening === null;
  const unread = chatShown || !snapshot.chatConnected ? 0 : snapshot.chatReceived - chatReadThrough;
  const screen = lobby ? (
    <Screen>
      {banner}
      {queued ? <p role="status">{PREPARING_LINE}</p> : <Lobby session={session} />}
    </Screen>
  ) : snapshot.state === null ? <Connecting /> : opening !== null ? (
    <IntroBoundary onError={endOpening}>
      {createElement(opening, { ...openingSides(room, snapshot.state.view), reduced, onDone: endOpening })}
    </IntroBoundary>
  ) : (
    <PlayTable
      session={session}
      store={store}
      inviteLink={queued ? undefined : roomLink(window.location.origin, code)}
      loadVersion={api.version}
      // "Nova sala" leva direto ao formulário de criar (o Início virou um menu, decisoes.md 2026-11-18 (2)).
      onNewRoom={queued ? goSearch : goPlay}
      newRoomLabel={queued ? OTHER_OPPONENT_LABEL : undefined}
    />
  );
  return (
    <>
      {screen}
      {/* Durante a abertura, o chat só se esconde: o rascunho fica. */}
      {room.chat ? (
        <div hidden={opening !== null} className="contents">
          <RoomChat
            open={chatShown}
            unread={unread}
            messages={snapshot.chatMessages}
            me={snapshot.me}
            connected={snapshot.chatConnected}
            opponentConnected={room.seats.some((seat) => seat.playerId !== snapshot.me && seat.connected)}
            onOpen={() => setChatOpen(true)}
            onClose={() => {
              setChatOpen(false);
              setChatReadThrough(snapshot.chatReceived);
            }}
            onSend={(text) => session.sendChat(text)}
          />
        </div>
      ) : null}
    </>
  );
}
