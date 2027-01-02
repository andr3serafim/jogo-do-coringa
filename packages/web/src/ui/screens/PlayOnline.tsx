// Jogar online (`/jogar`; spec 2026-11-18-menus-folheto-design.md §2): buscar um oponente (spec 2026-12-22-busca-casual §2.1), criar sala e
// entrar numa sala, os formulários que eram do Início (spec da web §2.1). Quem vem de "Desafiar um amigo" (spec 2026-12-28-convite-amigo §3.6) cai
// direto na sala nova; sem apelido, ou se ela não nasce, o painel de criar vem primeiro, e é dele o Enter do apelido. O apelido fica lembrado, e na conta de quem entrou; a aparência que vai junto na criação é a das Opções (fatia 3 dos decks, H1).
import { HttpError, normalizeNickname, parseTarget } from '@coringa/protocol';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { openRoom } from '../../app/open-room.ts';
import type { RoomApi } from '../../app/room-api.ts';
import { navigate } from '../../app/router.ts';
import { forgetChallenge, keepComeback, pendingChallenge } from '../../model/challenge-intent.ts';
import {
  CREATING_ROOM_TEXT,
  FIRST_TIME_LABEL,
  FRIEND_TITLE,
  FROM_FRIENDS_LABEL,
  PLAY_ONLINE_LABEL,
  PLAY_ONLINE_LINE,
  SEARCH_LABEL,
  SEARCH_LINE,
  SEARCH_PLACE_NOTE,
  SEARCH_TITLE,
} from '../../model/copy.ts';
import { saysBlocked } from '../../model/nickname-claim.ts';
import { requestSearch } from '../../model/queue-intent.ts';
import { loadTutorialState, neverPlayed, type KeyValueStore } from '../../model/storage.ts';
import { useAccount, useKeep } from '../account-context.ts';
import { useBeforeMatch } from '../fullscreen/fullscreen-context.ts';
import { HpChoice } from '../HpChoice.tsx';
import { BlockedPanel } from '../menu/BlockedNotice.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackHome, followLink, MenuField, MenuPanel, MenuTitle, StampButton } from '../menu/parts.tsx';
import { NicknameField } from '../NicknameField.tsx';
import { useProgress } from '../progress-context.ts';
import { NICKNAME_ERROR, notCreatedText } from '../text.ts';
import { useNickname } from '../useNickname.ts';

/** A vida que vem marcada para jogar com um amigo: a partida tem 17 rodadas, contra 29 com 500 (spec 2026-12-28-convite-amigo §2). */
const FRIEND_HP = 300;
const TARGET_ERROR = 'Digite o código de 6 caracteres ou o link da sala.';

const SEARCH_ICON = (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L21 21" />
  </svg>
);
const CREATE_ICON = (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M12 8.5v7M8.5 12h7" />
  </svg>
);
const JOIN_ICON = (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M3 12h11M10 8l4 4-4 4" />
  </svg>
);

export interface PlayOnlineProps {
  api: RoomApi;
  store: KeyValueStore;
}

export function PlayOnline({ api, store }: PlayOnlineProps) {
  const nickname = useNickname(api, store);
  const [challenge] = useState(pendingChallenge);
  /** A sala do desafio está nascendo sozinha: sem apelido, a pessoa o diz antes. */
  const [creating, setCreating] = useState(() => challenge !== null && normalizeNickname(nickname.value) !== null);
  const [hp, setHp] = useState(FRIEND_HP);
  const [createError, setCreateError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState('');
  const [targetError, setTargetError] = useState<string | null>(null);
  /** Quem vem do fim de uma partida já jogou uma. */
  const [novice] = useState(() => challenge === null && neverPlayed(store));
  const [tutorialPending] = useState(() => loadTutorialState(store) === null);
  const keep = useKeep(store);
  const { controller } = useAccount();
  const { progress } = useProgress();
  const before = useBeforeMatch();

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    // Sem apelido não há partida a perguntar: o campo diz o que falta.
    if (normalizeNickname(nickname.value) === null) void search();
    else before(() => void search());
  }

  async function search() {
    setBusy(true);
    const valid = await nickname.settle();
    setBusy(false);
    if (valid === null) return;
    keep({ nickname: valid });
    requestSearch({ fresh: true });
    navigate('/buscar');
  }

  /** A pessoa segue nesta tela: a sala que nasce depois de ela sair não a puxa de volta. */
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  async function create() {
    setCreateError(null);
    setBusy(true);
    const valid = await nickname.settle();
    if (valid === null) {
      setBusy(false);
      setCreating(false);
      return;
    }
    try {
      const code = await openRoom({ api, store, controller }, valid, hp, novice);
      keep({ nickname: valid });
      if (challenge !== null) keepComeback(code, challenge);
      // O Voltar da sala do desafio não passa por aqui: vai à partida de onde ele saiu.
      if (live.current) navigate(`/s/${code}`, { replace: challenge !== null });
    } catch (error) {
      setBusy(false);
      setCreating(false);
      if (saysBlocked(error)) nickname.block();
      else if (error instanceof HttpError && error.status === 400) nickname.refuse(NICKNAME_ERROR);
      else setCreateError(notCreatedText(error));
    }
  }

  // O desafio vale para esta visita: quem volta a Jogar online pelo menu encontra a tela de sempre.
  const asked = useRef(false);
  useEffect(() => {
    forgetChallenge();
    // Uma sala só, também no modo estrito, que monta duas vezes.
    if (!creating || asked.current) return;
    asked.current = true;
    void create();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir
  }, []);

  // O campo do apelido só existe com os formulários à vista: o foco espera por eles.
  const nameless = challenge !== null && !creating && (nickname.error !== null || normalizeNickname(nickname.value) === null);
  useEffect(() => {
    if (nameless) nickname.field.current?.focus();
  }, [nameless, nickname.field]);

  function join(event: FormEvent) {
    event.preventDefault();
    let code: string | null;
    try {
      // O servidor do link é ignorado: a interface só fala com o próprio site.
      code = parseTarget(target, window.location.origin).code;
    } catch {
      code = null;
    }
    if (code === null) {
      setTargetError(TARGET_ERROR);
      return;
    }
    navigate(`/s/${code}`);
  }

  const top = (
    <>
      <BackHome />
      <MenuTitle card="online" line={PLAY_ONLINE_LINE} focusOnMount>
        {PLAY_ONLINE_LABEL}
      </MenuTitle>
    </>
  );
  if (nickname.blocked) {
    return (
      <MenuScreen>
        {top}
        <BlockedPanel />
      </MenuScreen>
    );
  }
  if (creating) {
    return (
      <MenuScreen>
        {top}
        <p role="status">{CREATING_ROOM_TEXT}</p>
      </MenuScreen>
    );
  }

  const challenging = challenge !== null;
  const searchPanel = (
    <MenuPanel title={SEARCH_TITLE} icon={SEARCH_ICON} order={challenging ? 2 : 1}>
      <p>{SEARCH_LINE}</p>
      <StampButton type="submit" tone={challenging ? undefined : 'gold'} disabled={busy}>
        {SEARCH_LABEL}
      </StampButton>
      <p className="menu-dica">{SEARCH_PLACE_NOTE}</p>
      {tutorialPending ? (
        <a href="/tutorial" onClick={followLink('/tutorial', before)} className="menu-link">
          {FIRST_TIME_LABEL}
        </a>
      ) : null}
    </MenuPanel>
  );
  const friendPanel = (
    <MenuPanel title={FRIEND_TITLE} icon={CREATE_ICON} order={challenging ? 1 : 2}>
      <HpChoice value={hp} onChange={setHp} standard={FRIEND_HP} skin="menu" />
      {createError ? (
        <p role="alert" className="menu-erro">
          {createError}
        </p>
      ) : null}
      <StampButton type="submit" tone={challenging ? 'gold' : undefined} disabled={busy}>
        Criar sala
      </StampButton>
      {progress?.friends === true ? (
        <a href="/amigos" onClick={followLink('/amigos')} className="menu-link">
          {FROM_FRIENDS_LABEL}
        </a>
      ) : null}
    </MenuPanel>
  );
  const submitCreate = (event: FormEvent) => {
    event.preventDefault();
    void create();
  };
  return (
    <MenuScreen>
      {top}
      {/* O apelido serve à busca e à criação; o Enter nele faz a ação do primeiro painel. */}
      <form onSubmit={challenging ? submitCreate : submitSearch} className="flex flex-col gap-5" noValidate>
        <div className="menu-campo-solto">
          <NicknameField nickname={nickname} busy={busy} hint="De 1 a 20 caracteres." enterKeyHint="go" />
        </div>
        {challenging ? friendPanel : searchPanel}
      </form>
      <form onSubmit={challenging ? submitSearch : submitCreate} noValidate>
        {challenging ? searchPanel : friendPanel}
      </form>
      <MenuPanel title="Entrar numa sala" icon={JOIN_ICON} order={3}>
        <form onSubmit={join} className="flex flex-col gap-4" noValidate>
          <MenuField
            label="Código ou link da sala"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            error={targetError}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="go"
          />
          <StampButton type="submit">Entrar</StampButton>
        </form>
      </MenuPanel>
    </MenuScreen>
  );
}
