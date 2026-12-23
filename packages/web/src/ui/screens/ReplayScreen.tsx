// A tela do replay de uma partida da lista (`/partidas/<id>`, spec do polimento §4.3): acha a partida, confere que dá para
// revê-la e monta a trilha (o motor re-executado, `replay-track.ts`), uma vez. A que acabou de ser jogada está na memória da página e abre
// sem rede; as outras vêm da conta. Quem navega pela trilha é o `ReplayViewer`. Os casos sem mesa (id que não está mais na conta, partida
// sem replay, replay que nem começa, sem conexão) mostram o motivo e o caminho de volta à lista, e nunca quebram a tela. Ao abrir, o foco
// vai ao título (o da tela sem mesa, ou o da mesa). O convidado vê o convite para entrar.
//
// Entra por `React.lazy` (`App.tsx`), com `key={id}` (outro id é outra partida): fica fora do JavaScript inicial, e por isso a
// exportação é a `default`.
import { useEffect, useState, type ReactNode } from 'react';
import { historyOf, type GameHistory } from '../../app/history.ts';
import { BACK_TO_LIST_LABEL, PAST_GAMES_LABEL, SCREEN_LOADING_TEXT } from '../../model/copy.ts';
import { roomNames } from '../../model/history.ts';
import type { PastGame } from '../../model/past-games.ts';
import {
  myName,
  NO_REPLAY_TEXT,
  opponentName,
  PAST_GAMES_OFFLINE_TEXT,
  replayStoppedText,
  RETRY_LABEL,
  UNKNOWN_GAME_TEXT,
} from '../../model/past-games-copy.ts';
import { buildTrack, type ReplayTrack } from '../../model/replay-track.ts';
import { loadPrefs, type KeyValueStore, type Prefs } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { requestLook } from '../cards/LooksProvider.tsx';
import { AppLink, Button, Panel, Screen, Title } from '../parts.tsx';
import { GuestGames } from './GuestGames.tsx';
import { ReplayViewer } from './ReplayViewer.tsx';

export interface ReplayScreenProps {
  store: KeyValueStore;
  /** O `id` da partida na lista (a rota só garante o formato). */
  id: string;
}

type Loaded = { kind: 'loading' } | { kind: 'offline' } | { kind: 'text'; text: string } | { kind: 'viewer'; game: PastGame; track: ReplayTrack; prefs: Prefs };

function prepare(store: KeyValueStore, game: PastGame | null): Loaded {
  if (game === null) return { kind: 'text', text: UNKNOWN_GAME_TEXT };
  const { replay } = game;
  // Uma entrada estragada pode guardar um assento que não joga o replay: sem ele a vista não existe.
  if (replay === undefined || !replay.players.includes(game.seat)) return { kind: 'text', text: NO_REPLAY_TEXT };
  const names = roomNames(game.seat, [
    { playerId: game.seat, nickname: myName(game.names.me) },
    { playerId: game.seat === 'p1' ? 'p2' : 'p1', nickname: opponentName(game.names.opponent) },
  ]);
  const track = buildTrack(replay, game.seat, names);
  // Nem a partida foi criada (config recusada, jogadores ruins): não há quadro para a mesa.
  if (track.frames.length === 0 && track.stoppedAt !== null) {
    return { kind: 'text', text: replayStoppedText(track.stoppedAt.step, track.stoppedAt.message) };
  }
  // Os pacotes das aparências gravadas com a partida (G3), pedidos assim que ela é achada e antes de a mesa montar, sem esperar nem falhar
  // (decks e raças, fatia 2): a mesa que nasce depois deles já tem a arte. Pedir duas vezes (o modo estrito) é pedir uma: a promessa fica
  // guardada.
  requestLook(game.looks?.me);
  requestLook(game.looks?.opponent);
  return { kind: 'viewer', game, track, prefs: loadPrefs(store) };
}

export default function ReplayScreen({ store, id }: ReplayScreenProps) {
  const { account, controller } = useAccount();
  if (account === null || controller === null) return <GuestGames />;
  return <AccountReplay key={account.id} history={historyOf(controller)} store={store} id={id} />;
}

function AccountReplay({ history, store, id }: ReplayScreenProps & { history: GameHistory }) {
  const [loaded, setLoaded] = useState<Loaded>(() => {
    const game = history.peek(id);
    return game === null ? { kind: 'loading' } : prepare(store, game);
  });
  useEffect(() => {
    if (loaded.kind !== 'loading') return;
    let live = true;
    history.find(id).then(
      (game) => {
        if (live) setLoaded(prepare(store, game));
      },
      () => {
        if (live) setLoaded({ kind: 'offline' });
      },
    );
    return () => {
      live = false;
    };
  }, [history, store, id, loaded]);

  // Uma chave por aviso: o título do novo recebe o foco, que estava no botão que saiu.
  if (loaded.kind === 'loading') return <Message key="loading" text={SCREEN_LOADING_TEXT} role="status" />;
  if (loaded.kind === 'offline') {
    return (
      <Message key="offline" text={PAST_GAMES_OFFLINE_TEXT} role="alert">
        <Button onClick={() => setLoaded({ kind: 'loading' })}>{RETRY_LABEL}</Button>
      </Message>
    );
  }
  if (loaded.kind === 'text') return <Message key="text" text={loaded.text} />;
  return <ReplayViewer game={loaded.game} track={loaded.track} prefs={loaded.prefs} />;
}

/** Uma tela sem mesa: o motivo e o caminho de volta. */
function Message({ text, role, children }: { text: string; role?: 'status' | 'alert'; children?: ReactNode }) {
  return (
    <Screen>
      <Title focusOnMount>{PAST_GAMES_LABEL}</Title>
      <Panel>
        <p role={role}>{text}</p>
        {children}
        <AppLink to="/partidas">{BACK_TO_LIST_LABEL}</AppLink>
      </Panel>
    </Screen>
  );
}
