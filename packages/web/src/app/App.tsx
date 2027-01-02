// Casca da interface: o `Storage`, a porta do servidor e o controlador de som nascem aqui, uma vez, e a rota escolhe a tela
// (spec §2.1). O som chega às telas pelo `SoundContext`; os ouvintes de gesto do controlador moram no `document`. A abertura do jogo
// (`ui/intro/Intro.tsx`) é uma camada por cima do Início, só quando a página abre nele, e chega num pedaço à parte
// (`intro-loader.ts`): até ele chegar, uma capa escura cobre o menu.
import { Suspense, useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { FRIENDS_LABEL, LEARN_LABEL, MAIL_LABEL, PRIVACY_LABEL, SCREEN_LOADING_TEXT, SEARCH_TITLE, SIGN_IN_LABEL } from '../model/copy.ts';
import { skipsIntro, type MenuArrival } from '../model/intro.ts';
import { ACHIEVEMENTS_LABEL, COLLECTION_LABEL, JOURNEY_LABEL, NO_ANSWER_TITLE, SHOP_LABEL } from '../model/progress-copy.ts';
import { introSkipped, loadPrefs, type KeyValueStore } from '../model/storage.ts';
import { SoundController, browserSoundDeps } from '../sound/controller.ts';
import { AccountContext } from '../ui/account-context.ts';
import { attachUiSounds } from '../ui/ui-sounds.ts';
import { useReducedMotion } from '../ui/anim/useReducedMotion.ts';
import { FullscreenGate } from '../ui/fullscreen/FullscreenGate.tsx';
import { InviteWatch } from '../ui/InviteWatch.tsx';
import type { IntroProps } from '../ui/intro/Intro.tsx';
import { IntroBoundary } from '../ui/intro/IntroBoundary.tsx';
import { loadIntro, loadedIntro } from '../ui/intro/intro-loader.ts';
import { Button, Screen } from '../ui/parts.tsx';
import { MenuThemeProvider } from '../ui/menu/menu-theme.tsx';
import { Farewell } from '../ui/screens/Farewell.tsx';
import { Home } from '../ui/screens/Home.tsx';
import { NotFound } from '../ui/screens/NotFound.tsx';
import { Options } from '../ui/screens/Options.tsx';
import { PlayOnline } from '../ui/screens/PlayOnline.tsx';
import { Practice } from '../ui/screens/Practice.tsx';
import type { AddFriendProps } from '../ui/screens/AddFriend.tsx';
import type { CollectionProps } from '../ui/screens/Collection.tsx';
import type { FriendProfileProps } from '../ui/screens/FriendProfile.tsx';
import type { FriendsProps } from '../ui/screens/Friends.tsx';
import type { JourneyProps } from '../ui/screens/Journey.tsx';
import type { RoomGateProps } from '../ui/screens/RoomGate.tsx';
import type { SearchProps } from '../ui/screens/Search.tsx';
import type { ShopProps } from '../ui/screens/Shop.tsx';
import type { TrainingProps } from '../ui/screens/Training.tsx';
import { SoundContext } from '../ui/sound-context.ts';
import { STORAGE_WARNING } from '../ui/text.ts';
import { AccountController } from './account.ts';
import { openStore } from './browser-store.ts';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { lazyScreen, ScreenBoundary } from './lazy-screen.tsx';
import type { QueueApi } from './queue-api.ts';
import { createRoomApi, type RoomApi } from './room-api.ts';
import { parseRoute, useRoute } from './router.ts';
import { loadAuth } from './supabase.ts';

// A lista das partidas e o visualizador do replay chegam sob demanda: nada deles pesa no JavaScript inicial (`scripts/smoke.ts`).
// Se o `import()` falhar, a rota mostra o aviso com "Atualizar" (`lazy-screen.tsx`), e não o erro genérico do app.
const PastGames = lazyScreen(() => import('../ui/screens/PastGames.tsx'));
const ReplayScreen = lazyScreen(() => import('../ui/screens/ReplayScreen.tsx'));
// O tutorial (o painel das dicas, os textos e a semente) também: um pedaço só dele, fora do JavaScript inicial.
const Tutorial = lazyScreen(() => import('../ui/screens/Tutorial.tsx'));
// O nível, as patentes e o XP.
const Journey = lazyScreen<JourneyProps>(() => import('../ui/screens/Journey.tsx'));
// As conquistas: a tela e os textos delas.
const Achievements = lazyScreen(() => import('../ui/screens/Achievements.tsx'));
// O que a pessoa usa: a moldura, o título, o deck e o Coringa.
const Collection = lazyScreen<CollectionProps>(() => import('../ui/screens/Collection.tsx'));
// A loja: as molduras e os títulos por guizos.
const Shop = lazyScreen<ShopProps>(() => import('../ui/screens/Shop.tsx'));
// Os amigos: a lista, os pedidos e quem pode achar a pessoa; a busca, que também abre pelo link de um código; e o perfil.
const Friends = lazyScreen<FriendsProps>(() => import('../ui/screens/Friends.tsx'));
const AddFriend = lazyScreen<AddFriendProps>(() => import('../ui/screens/AddFriend.tsx'));
const FriendProfile = lazyScreen<FriendProfileProps>(() => import('../ui/screens/FriendProfile.tsx'));
// A volta do Google e a política de privacidade.
const SignIn = lazyScreen(() => import('../ui/screens/SignIn.tsx'));
const Mail = lazyScreen(() => import('../ui/screens/Mail.tsx'));
const AdminPanel = lazyScreen(() => import('../ui/screens/AdminPanel.tsx'));
const Privacy = lazyScreen(() => import('../ui/screens/Privacy.tsx'));
// As rotas de partida dividem a mesa em um pedaço carregado após sair do menu.
const RoomGate = lazyScreen<RoomGateProps>(async () => ({ default: (await import('../ui/screens/RoomGate.tsx')).RoomGate }));
const Search = lazyScreen<SearchProps>(async () => ({ default: (await import('../ui/screens/Search.tsx')).Search }));
const Training = lazyScreen<TrainingProps>(async () => ({ default: (await import('../ui/screens/Training.tsx')).Training }));

export interface AppProps {
  /** Troca o HTTP e a conexão (testes). O padrão fala com o próprio site. */
  api?: RoomApi;
  /** Troca a conexão com a fila da busca (testes). */
  queue?: QueueApi;
  /**
   * Mostra a abertura do jogo (decisoes.md 2026-11-16 (5)) quando a página abre no Início. Só o `main.tsx` liga: nos testes, e num
   * `App` solto, o padrão é sem ela.
   */
  intro?: boolean;
}

export function App({ api: injected, queue, intro = false }: AppProps = {}) {
  const [{ store, available }] = useState(() => openStore('local'));
  const [account] = useState(() => new AccountController({ store, loadAuth: () => loadAuth(store), origin: window.location.origin }));
  const [api] = useState(() => injected ?? createRoomApi({ store, login: account.login }));
  const [warned, setWarned] = useState(!available);
  // Um controlador só, com a preferência guardada. Sem gesto não há contexto de áudio nem sintetizador (`controller.ts`).
  const [sound] = useState(() => {
    const prefs = loadPrefs(store);
    return new SoundController(browserSoundDeps, prefs.sound, prefs.music, prefs.musicVolume);
  });
  useEffect(() => sound.attach(document), [sound]);
  useEffect(() => account.attach(window), [account]);
  useEffect(() => void account.sync(), [account]);
  // Entrar, sair ou a escolha feita em outro aparelho mudam as preferências: o som as segue já.
  useEffect(
    () =>
      account.subscribe(() => {
        const prefs = loadPrefs(store);
        sound.setEnabled(prefs.sound);
        sound.setMusicEnabled(prefs.music);
        sound.setMusicVolume(prefs.musicVolume);
      }),
    [account, store, sound],
  );
  // As partidas que o jogo guardava no navegador até as contas: agora elas ficam só na conta (desenho das contas, 2026-12-23).
  useEffect(() => store.remove('coringa:partidas'), [store]);
  // Os sons de foco e de clique (spec dos sons premium §5.4): um ouvinte só, no `document`, depois do de ativação do áudio.
  useEffect(() => attachUiSounds(document, sound), [sound]);
  // A abertura só toca quando a página ABRE no Início: um link de sala, a reconexão, o treino e o replay abrem direto (ninguém espera
  // 5 s com o relógio da partida correndo), e voltar ao Início por dentro do app não a traz de volta. Não há "já vi" guardado; a
  // marca do armazenamento é só dos testes de ponta a ponta (`introSkipped`).
  const [introOpen, setIntroOpen] = useState(() => intro && parseRoute(window.location.pathname).name === 'home' && !introSkipped(store));
  const [menuReducesMotion] = useState(() => loadPrefs(store).reduceMotion);
  const reducedMotion = useReducedMotion(menuReducesMotion);
  // Como o Início aparece de baixo dela: quem diz é a abertura. Se ela acaba sem dizer (não chegou, quebrou, pularam a capa), ele já está pronto.
  const [arrival, setArrival] = useState<MenuArrival | undefined>(introOpen ? 'espera' : undefined);
  const closeIntro = useCallback(() => {
    setIntroOpen(false);
    setArrival((now) => (now === undefined || now === 'pousou' ? now : 'pronto'));
  }, []);
  // O pedaço da abertura: já carregado (os testes o carregam antes), ou pedido agora. Se não chegar, a abertura não toca e o menu abre.
  const [introScreen, setIntroScreen] = useState<{ Intro: ComponentType<IntroProps> } | null>(() => {
    const loaded = introOpen ? loadedIntro() : null;
    return loaded === null ? null : { Intro: loaded };
  });
  useEffect(() => {
    if (!introOpen || introScreen !== null) return;
    let live = true;
    loadIntro().then(
      (Intro) => {
        if (live) setIntroScreen({ Intro });
      },
      () => {
        if (live) closeIntro();
      },
    );
    return () => {
      live = false;
    };
  }, [introOpen, introScreen, closeIntro]);
  // Também na capa, as teclas que pulam a abertura (`skipsIntro`) abrem o menu: com a rede lenta, a capa pode durar um segundo ou mais.
  useEffect(() => {
    if (!introOpen || introScreen !== null) return;
    const onKey = (event: KeyboardEvent) => {
      if (!skipsIntro(event)) return;
      event.preventDefault();
      closeIntro();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [introOpen, introScreen, closeIntro]);
  // A abertura toca antes de qualquer gesto: o controlador tenta ligar o áudio, e onde o navegador não deixa ela roda muda.
  useEffect(() => {
    if (introOpen) sound.prime();
    // Só ao abrir: o fim da abertura não tenta de novo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sound]);

  return (
    <ErrorBoundary>
      <SoundContext value={sound}>
        <MenuMusic sound={sound} covered={introOpen} />
        {/* O app inteiro fica inerte por baixo da abertura (já montado, carregando o que o menu precisa). `contents`: a caixa não existe para o layout. */}
        <div className="contents" inert={introOpen}>
          {warned ? (
            // Um único aviso para o site inteiro, e não um por tela (spec §6.1).
            <aside aria-label="Aviso do navegador" className="flex items-center gap-3 bg-tinta px-4 py-3 text-papel">
              <p className="flex-1">{STORAGE_WARNING}</p>
              <Button variant="secondary" onClick={() => setWarned(false)}>
                Entendi
              </Button>
            </aside>
          ) : null}
          {/* O tema e o movimento das telas fora da mesa (rosa ou verde), uma vez para o site inteiro. */}
          <AccountContext value={account}>
            <MenuThemeProvider store={store}>
              <FullscreenGate store={store}>
                <Routes api={api} queue={queue} store={store} covered={introOpen} arrival={arrival} />
                <InviteWatch api={api} store={store} covered={introOpen} />
              </FullscreenGate>
            </MenuThemeProvider>
          </AccountContext>
        </div>
        {introOpen && introScreen !== null ? (
          <IntroBoundary onError={closeIntro}>
            <introScreen.Intro reduced={reducedMotion} onMenu={setArrival} onDone={closeIntro} />
          </IntroBoundary>
        ) : null}
        {/* A capa, enquanto o pedaço da abertura não chega: o escuro de onde a abertura começa. Um toque nela, ou uma tecla, abre o menu. */}
        {introOpen && introScreen === null ? (
          <div data-abertura-capa="" aria-hidden="true" className="fixed inset-0 z-100 bg-tinta" onClick={closeIntro} />
        ) : null}
      </SoundContext>
    </ErrorBoundary>
  );
}

/**
 * O tema das telas fora da partida: segue de tela em tela, sem recomeçar, e espera a abertura do jogo. O replay não tem música (spec
 * 2026-12-10-musica-de-fundo §2), nem a despedida. Nas rotas de partida ele toca até a mesa abrir, que daí em diante manda na música. Não desenha nada.
 */
function MenuMusic({ sound, covered }: { sound: SoundController; covered: boolean }) {
  const route = useRoute();
  const on = !covered && route.name !== 'pastGame' && route.name !== 'farewell';
  useEffect(() => sound.menuMusic(on), [sound, on]);
  return null;
}

interface RoutesProps {
  api: RoomApi;
  queue: QueueApi | undefined;
  store: KeyValueStore;
  /** A abertura do jogo está por cima. */
  covered: boolean;
  /** Como o Início sai de baixo dela; sem abertura, `undefined`. */
  arrival: MenuArrival | undefined;
}

function Routes({ api, queue, store, covered, arrival }: RoutesProps) {
  const route = useRoute();
  switch (route.name) {
    case 'home':
      return <Home store={store} covered={covered} arrival={arrival} />;
    case 'farewell':
      return <Farewell />;
    case 'play':
      return <PlayOnline api={api} store={store} />;
    case 'practice':
      return <Practice store={store} />;
    case 'options':
      return <Options store={store} />;
    case 'room':
      return (
        <LazyRoute key="room" title="Sala">
          <RoomGate code={route.code} api={api} store={store} />
        </LazyRoute>
      );
    case 'training':
      return (
        <LazyRoute key="training" title="Treino">
          <Training store={store} />
        </LazyRoute>
      );
    // Uma chave por rota: a falha de uma das telas não segue para a outra quando o jogador navega entre elas.
    case 'tutorial':
      return (
        <LazyRoute key="tutorial" title={LEARN_LABEL}>
          <Tutorial store={store} />
        </LazyRoute>
      );
    case 'journey':
      return (
        <LazyRoute key="journey" title={JOURNEY_LABEL}>
          <Journey loadTable={api.xpTable} />
        </LazyRoute>
      );
    case 'achievements':
      return (
        <LazyRoute key="achievements" title={ACHIEVEMENTS_LABEL}>
          <Achievements />
        </LazyRoute>
      );
    case 'collection':
      return (
        <LazyRoute key="collection" title={COLLECTION_LABEL}>
          <Collection store={store} />
        </LazyRoute>
      );
    case 'shop':
      return (
        <LazyRoute key="shop" title={SHOP_LABEL}>
          <Shop store={store} />
        </LazyRoute>
      );
    case 'friends':
      return (
        <LazyRoute key="friends" title={FRIENDS_LABEL}>
          <Friends api={api} store={store} />
        </LazyRoute>
      );
    case 'friend':
      return (
        <LazyRoute key="friend" title={FRIENDS_LABEL}>
          <FriendProfile key={route.id} id={route.id} api={api} store={store} />
        </LazyRoute>
      );
    case 'addFriend':
    case 'friendLink': {
      const link = route.name === 'friendLink' ? route.code : undefined;
      return (
        <LazyRoute key="addFriend" title={FRIENDS_LABEL}>
          {/* Outro link, outra busca. */}
          <AddFriend key={link} api={api} store={store} link={link} />
        </LazyRoute>
      );
    }
    case 'mail':
      return (
        <LazyRoute key="mail" title={MAIL_LABEL}>
          <Mail />
        </LazyRoute>
      );
    // O título, que só aparece se o pedaço não chega, não conta que aqui há um painel.
    case 'panel':
      return (
        <LazyRoute key="panel" title={NO_ANSWER_TITLE}>
          <AdminPanel />
        </LazyRoute>
      );
    case 'pastGames':
      return (
        <LazyRoute key="pastGames">
          <PastGames />
        </LazyRoute>
      );
    case 'pastGame':
      return (
        <LazyRoute key="pastGame">
          <ReplayScreen key={route.id} store={store} id={route.id} />
        </LazyRoute>
      );
    case 'search':
      return (
        <LazyRoute key="search" title={SEARCH_TITLE}>
          <Search queue={queue} store={store} />
        </LazyRoute>
      );
    case 'signIn':
      return (
        <LazyRoute key="signIn" title={SIGN_IN_LABEL}>
          <SignIn />
        </LazyRoute>
      );
    case 'privacy':
      return (
        <LazyRoute key="privacy" title={PRIVACY_LABEL}>
          <Privacy />
        </LazyRoute>
      );
    case 'notFound':
      return <NotFound />;
  }
}

/** Uma tela sob demanda: "Carregando…" até o pedaço chegar, e o aviso de falha se ele não chegar. */
function LazyRoute({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <ScreenBoundary title={title}>
      <Suspense fallback={<ScreenLoading />}>{children}</Suspense>
    </ScreenBoundary>
  );
}

function ScreenLoading() {
  return (
    <Screen>
      <p role="status">{SCREEN_LOADING_TEXT}</p>
    </Screen>
  );
}
