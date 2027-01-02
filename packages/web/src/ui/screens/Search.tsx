// A busca de oponente (`/buscar`; spec 2026-12-22-busca-casual §2.2 e §2.3): abre a conexão com a fila, desenha o retrato dela e, com o
// assento na mão, passa à sala (`/s/<código>`), que daí em diante é a de hoje.
//
// Toda saída troca a entrada do histórico: o Voltar nunca cai aqui de novo, porque abrir esta tela é entrar na fila.
import { DEFAULT_LOOK, normalizeNickname } from '@coringa/protocol';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createQueueApi, type QueueApi } from '../../app/queue-api.ts';
import { forgetReload, openReloadMarks, reloadOnce } from '../../app/reload-once.ts';
import { navigate } from '../../app/router.ts';
import { sentLook } from '../../model/looks.ts';
import {
  CHANGE_NICKNAME_LABEL,
  endCopy,
  INVITE_LABEL,
  NO_SHOW_LINE,
  NOTICE_LINE_MS,
  OTHER_TAB_LINE,
  OTHER_TAB_TITLE,
  RETRY_LINE,
  SEARCH_AGAIN_LABEL,
  TRAIN_LABEL,
  TRY_AGAIN_LABEL,
  USE_HERE_LABEL,
} from '../../model/queue-copy.ts';
import { currentNotice, forgetIntent, requestSearch } from '../../model/queue-intent.ts';
import type { QueueSession, QueueSnapshot } from '../../model/queue-session.ts';
import { loadNickname, loadPrefs, saveSeat, type KeyValueStore } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { loadScenes } from '../anim/scenes-loader.ts';
import { useSound } from '../sound-context.ts';
import { loadOpening } from '../opening/opening-loader.ts';
import { useBeforeMatch } from '../fullscreen/fullscreen-context.ts';
import { LooksProvider } from '../cards/LooksProvider.tsx';
import { useMenuMotion } from '../menu/menu-theme.tsx';
import { StampButton } from '../menu/parts.tsx';
import { Found } from '../search/Found.tsx';
import { SearchOver, Waiting, type Exit } from '../search/Waiting.tsx';
import { TOO_MANY } from '../text.ts';
import { useWakeLock } from '../useWakeLock.ts';
import { Stopped } from './Stopped.tsx';

const defaultReload = (): void => window.location.reload();
const CONNECTING: QueueSnapshot = { kind: 'connecting' };

export interface SearchProps {
  /** A porta da fila (os testes trocam). O padrão fala com o próprio site; nasce aqui, e não no `App`, para ficar fora do JavaScript inicial. */
  queue?: QueueApi;
  store: KeyValueStore;
  /** Recarrega a página (padrão: `location.reload`). Os testes trocam. */
  reload?: () => void;
  /** Onde fica a marca contra o laço de recarga (padrão: `sessionStorage`). */
  marks?: KeyValueStore;
}

export function Search({ queue: given, store, reload = defaultReload, marks }: SearchProps) {
  const { controller } = useAccount();
  const [queue] = useState(() => given ?? createQueueApi({ store, ...(controller ? { login: controller.login } : {}) }));
  const [nickname] = useState(() => normalizeNickname(loadNickname(store)));
  const [reloadMarks] = useState(() => openReloadMarks(marks));
  // Quem abre o endereço direto, sem nunca ter dito o apelido, diz em Jogar online.
  useEffect(() => {
    if (nickname === null) navigate('/jogar', { replace: true });
  }, [nickname]);
  if (nickname === null) return null;
  return <Searching queue={queue} nickname={nickname} store={store} marks={reloadMarks} reload={reload} />;
}

/** O que a sala precisa, enquanto a pessoa espera: a mesa, as cenas e a abertura com os decks. Se não chegarem, a sala pede de novo. */
function preloadRoom(): void {
  void import('./RoomGate.tsx').catch(() => undefined);
  void loadScenes();
  void loadOpening().catch(() => undefined);
}

interface SearchingProps {
  queue: QueueApi;
  nickname: string;
  store: KeyValueStore;
  marks: KeyValueStore | null;
  reload: () => void;
}

function Searching({ queue, nickname, store, marks, reload }: SearchingProps) {
  const [look] = useState(() => loadPrefs(store).look ?? DEFAULT_LOOK);
  const sound = useSound();
  /** A chamada soa uma vez por busca: a reconexão e o par que falhou voltam à mesma. */
  const called = useRef(false);
  const { controller } = useAccount();
  const [session, setSession] = useState<QueueSession | null>(null);
  const [notice, setNotice] = useState(() =>
    currentNotice() === 'NO_SHOW' ? { line: NO_SHOW_LINE, until: Date.now() + NOTICE_LINE_MS } : null,
  );

  // A conexão nasce e morre com este efeito, como a da sala (`RoomGate`): o modo estrito monta duas vezes e sobra uma só.
  useEffect(() => {
    const created = queue.connect({ nickname, look: sentLook(look) });
    // De quem é o assento: a conta de quando a busca abriu, que é a que a fila vê.
    const owner = controller?.getSnapshot()?.id ?? null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publica o recurso criado por este efeito; é o único jeito de a árvore enxergá-lo
    setSession(created);

    const unsubscribe = created.subscribe(() => {
      const snapshot = created.snapshot();
      switch (snapshot.kind) {
        case 'waiting':
          forgetReload(marks);
          preloadRoom();
          if (!called.current) {
            called.current = true;
            sound.play('busca');
          }
          if (snapshot.retry) setNotice({ line: RETRY_LINE, until: Date.now() + NOTICE_LINE_MS });
          return;
        case 'found':
          setNotice(null);
          return;
        case 'seat':
          // O assento primeiro: a sala o lê ao abrir.
          saveSeat(store, snapshot.code, { token: snapshot.token, playerId: snapshot.playerId, nickname: snapshot.nickname, owner });
          forgetIntent();
          navigate(`/s/${snapshot.code}`, { replace: true });
          return;
        case 'stopped':
          if (snapshot.reason === 'PROTOCOL') reloadOnce(marks, reload);
          return;
        default:
          return;
      }
    });

    // A aba voltou ao primeiro plano ou a rede voltou: reconecta já, ou sonda o socket.
    const onVisibility = () => {
      if (document.visibilityState === 'visible') created.wake();
    };
    const onOnline = () => created.wake();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      unsubscribe();
      created.dispose();
    };
  }, [queue, nickname, look, store, marks, reload, controller, sound]);

  const subscribe = useCallback((listener: () => void) => session?.subscribe(listener) ?? (() => undefined), [session]);
  const snapshot = useSyncExternalStore(subscribe, () => session?.snapshot() ?? CONNECTING);
  const { reduced } = useMenuMotion();
  const before = useBeforeMatch();
  useWakeLock(snapshot.kind !== 'ended' && snapshot.kind !== 'stopped');

  const leave = (to: Exit) => {
    // Sai da fila antes de sair da tela.
    session?.dispose();
    forgetIntent();
    navigate(to, { replace: true });
  };
  /** Um toque que pede outra busca. */
  const again = () =>
    before(() => {
      called.current = false;
      requestSearch({ fresh: true });
      setNotice(null);
      session?.restart();
    });

  const train = <StampButton onClick={() => leave('/treinar')}>{TRAIN_LABEL}</StampButton>;
  const invite = <StampButton onClick={() => leave('/jogar')}>{INVITE_LABEL}</StampButton>;

  switch (snapshot.kind) {
    case 'connecting':
    case 'reconnecting':
    case 'waiting':
      return (
        <LooksProvider look={look}>
          <Waiting
            nickname={nickname}
            since={snapshot.kind === 'waiting' ? snapshot.since : null}
            reconnecting={snapshot.kind === 'reconnecting'}
            notice={notice}
            onLeave={leave}
          />
        </LooksProvider>
      );
    case 'found':
      return <Found snapshot={snapshot} reduced={reduced} onConfirm={() => session?.confirm()} />;
    case 'seat':
      return null;
    case 'ended': {
      const { title, line } = endCopy(snapshot.reason);
      if (snapshot.reason === 'ACCOUNT_BLOCKED') {
        return (
          <LooksProvider look={look}>
            <SearchOver key={snapshot.reason} title={title} line={line} nickname={nickname}>
              {train}
            </SearchOver>
          </LooksProvider>
        );
      }
      return (
        <LooksProvider look={look}>
          <SearchOver key={snapshot.reason} title={title} line={line} nickname={nickname}>
            {snapshot.reason === 'BAD_NICKNAME' ? (
              <StampButton tone="gold" onClick={() => leave('/jogar')}>
                {CHANGE_NICKNAME_LABEL}
              </StampButton>
            ) : (
              <StampButton tone="gold" onClick={again}>
                {SEARCH_AGAIN_LABEL}
              </StampButton>
            )}
            {train}
            {snapshot.reason === 'BAD_NICKNAME' ? null : invite}
          </SearchOver>
        </LooksProvider>
      );
    }
    case 'stopped': {
      if (snapshot.reason === 'PROTOCOL') return <Stopped reason="PROTOCOL" onUseHere={() => undefined} onReload={reload} />;
      const { title, line } =
        snapshot.reason === 'OTHER_TAB'
          ? { title: OTHER_TAB_TITLE, line: OTHER_TAB_LINE }
          : snapshot.reason === 'LIMITED'
            ? { title: TOO_MANY, line: undefined }
            : endCopy('REFUSED');
      return (
        <LooksProvider look={look}>
          <SearchOver key={snapshot.reason} title={title} line={line} nickname={nickname}>
            {snapshot.reason === 'OTHER_TAB' ? (
              // Não é uma busca nova: é a mesma, trazida para esta aba.
              <StampButton tone="gold" onClick={() => session?.restart()}>
                {USE_HERE_LABEL}
              </StampButton>
            ) : (
              <StampButton tone="gold" onClick={again}>
                {TRY_AGAIN_LABEL}
              </StampButton>
            )}
            {train}
          </SearchOver>
        </LooksProvider>
      );
    }
  }
}
