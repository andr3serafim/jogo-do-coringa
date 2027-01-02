// O Início no Folheto (decisoes.md 2026-11-18 (2) a (5); spec 2026-11-18-menus-folheto-design.md §2): o emblema do Coringa e o menu em
// lista de mini cartas — Jogar online, Treinar, a Jornada (só para quem está na conta) e Opções —, cada entrada com a sua rota. O controle
// discreto do tema fica no canto esquerdo. Embaixo da lista, o convidado pode entrar com Google; quem entrou tem o avatar no canto direito, na
// insígnia da patente e com o nível, e as partidas anteriores no menu dele (desenho das contas, 2026-12-23; progressão, §3.6). Enquanto o tutorial não foi feito nem pulado, a carta do Treinar leva o selo (dentro, "Aprender jogando" vem em ouro).
// Com uma Carta do dia para virar, a da Jornada leva o guizo e a linha diz isso. Ao lado do avatar ficam o medalhão do correio e, com eles ligados no
// banco, o dos amigos. A conta bloqueada vê o aviso no lugar da Jornada e dos medalhões: nada disso vale para ela (painel, §4.2 e §7).
// No pé, ao lado da privacidade, "Sair do jogo" leva à despedida (spec 2027-01-02-sair-do-jogo).
import { useEffect, useState } from 'react';
import { leaveGame } from '../../app/leave-game.ts';
import {
  LEAVE_GAME_LABEL,
  MENU_NAV_LABEL,
  OPTIONS_LABEL,
  OPTIONS_LINE,
  PLAY_ONLINE_LABEL,
  PLAY_ONLINE_LINE,
  PRACTICE_LABEL,
  PRACTICE_LINE,
  PRIVACY_LABEL,
} from '../../model/copy.ts';
import type { MenuArrival } from '../../model/intro.ts';
import { CARD_READY_LINE, JOURNEY_LABEL, journeyLine } from '../../model/progress-copy.ts';
import { cardReady } from '../../model/progress.ts';
import { loadTutorialState, type KeyValueStore } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { useFriendNews } from '../friend-news-context.ts';
import { useMail } from '../mail-context.ts';
import { BlockedNotice } from '../menu/BlockedNotice.tsx';
import { Emblem } from '../menu/Emblem.tsx';
import { FriendsButton } from '../menu/FriendsButton.tsx';
import { MailButton } from '../menu/MailButton.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { MenuItem } from '../menu/MiniCard.tsx';
import { followLink } from '../menu/parts.tsx';
import { SignInButton } from '../menu/SignInButton.tsx';
import { ThemeToggle } from '../menu/ThemeToggle.tsx';
import { UserMenu } from '../menu/UserMenu.tsx';
import { LeaveNotice } from '../level/LeaveNotice.tsx';
import { useProgress } from '../progress-context.ts';
import '../menu/account.css';

export interface HomeProps {
  store: KeyValueStore;
  /** A abertura do jogo está por cima: o aviso de quem saiu espera ela acabar. */
  covered?: boolean;
  /** Como o Início sai de baixo da abertura (`model/intro.ts`); sem ela, a entrada de sempre. */
  arrival?: MenuArrival | undefined;
}

export function Home({ store, covered = false, arrival }: HomeProps) {
  // Só vale para o Início que a abertura cobriu: ao voltar a ele por dentro do app, a entrada é a de sempre.
  const [underIntro] = useState(covered);
  const [tutorialPending] = useState(() => loadTutorialState(store) === null);
  const { account, controller } = useAccount();
  // Abriu com a conta e virou convidado: a pessoa saiu aqui, e o foco estava no avatar, que some.
  const [cameIn] = useState(account !== null);
  // O nível é perguntado a cada volta ao Início: uma partida pode ter acabado. Até ele chegar, o avatar é o de sempre.
  const { store: levels, progress } = useProgress();
  useEffect(() => void levels?.refresh(), [levels]);
  const { store: mail, count, blocked } = useMail();
  useEffect(() => void mail?.refresh(), [mail]);
  const { requests, invites } = useFriendNews();
  const friendly = progress?.friends === true && !blocked;
  const signedIn = account !== null;
  const journey = signedIn && !blocked;
  const ready = cardReady(progress);
  return (
    <MenuScreen home arrival={underIntro ? arrival : undefined}>
      <h1 className="sr-only">Jogo do Coringa</h1>
      <ThemeToggle />
      {friendly ? <FriendsButton count={requests === null ? null : requests + invites.length} level={progress.level} frame={progress.worn.frame} /> : null}
      {journey ? <MailButton count={count} level={progress?.level} frame={progress?.worn.frame} /> : null}
      {account !== null && controller !== null ? <UserMenu account={account} controller={controller} level={progress?.level} frame={progress?.worn.frame} /> : null}
      <Emblem />
      {blocked ? <BlockedNotice /> : null}
      <nav aria-label={MENU_NAV_LABEL} className="menu-lista" data-itens={journey ? 4 : 3}>
        <MenuItem to="/jogar" kind="online" name={PLAY_ONLINE_LABEL} line={PLAY_ONLINE_LINE} index={0} />
        <MenuItem to="/treinar" kind="practice" name={PRACTICE_LABEL} line={PRACTICE_LINE} seal={tutorialPending} index={1} />
        {journey ? <MenuItem to="/jornada" kind="journey" name={JOURNEY_LABEL} line={ready ? CARD_READY_LINE : journeyLine(progress)} dot={ready} index={2} /> : null}
        <MenuItem to="/opcoes" kind="options" name={OPTIONS_LABEL} line={OPTIONS_LINE} index={journey ? 3 : 2} />
      </nav>
      <div className="conta-bloco">
        {account === null ? <SignInButton focusOnMount={cameIn} /> : null}
        <div className="conta-pe">
          <button type="button" className="menu-item menu-sair" onClick={() => leaveGame({ closeTab: true })}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <path d="M12 3v8M6.6 6.6a8 8 0 1 0 10.8 0" />
            </svg>
            <span className="menu-item-nome">{LEAVE_GAME_LABEL}</span>
          </button>
          <a href="/privacidade" onClick={followLink('/privacidade')} className="conta-privacidade">
            {PRIVACY_LABEL}
          </a>
        </div>
      </div>
      {covered ? null : <LeaveNotice />}
    </MenuScreen>
  );
}
