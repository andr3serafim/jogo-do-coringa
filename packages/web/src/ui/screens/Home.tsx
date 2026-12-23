// O Início no Folheto (decisoes.md 2026-11-18 (2) a (5); spec 2026-11-18-menus-folheto-design.md §2): o emblema do Coringa e o menu em
// lista de mini cartas — Jogar online, Treinar, Partidas anteriores e Opções —, cada entrada com a sua rota. O controle discreto do tema
// fica no canto esquerdo. Embaixo da lista, o convidado pode entrar com Google; quem entrou tem o avatar no canto direito (desenho das
// contas, 2026-12-23). Enquanto o tutorial não foi feito nem pulado, a carta do Treinar leva o selo (dentro, "Aprender jogando" vem em ouro).
import { useState } from 'react';
import {
  MENU_NAV_LABEL,
  OPTIONS_LABEL,
  OPTIONS_LINE,
  PAST_GAMES_LABEL,
  PAST_GAMES_LINE,
  PLAY_ONLINE_LABEL,
  PLAY_ONLINE_LINE,
  PRACTICE_LABEL,
  PRACTICE_LINE,
  PRIVACY_LABEL,
} from '../../model/copy.ts';
import { loadTutorialState, type KeyValueStore } from '../../model/storage.ts';
import { useAccount } from '../account-context.ts';
import { Emblem } from '../menu/Emblem.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { MenuItem } from '../menu/MiniCard.tsx';
import { followLink } from '../menu/parts.tsx';
import { SignInButton } from '../menu/SignInButton.tsx';
import { ThemeToggle } from '../menu/ThemeToggle.tsx';
import { UserMenu } from '../menu/UserMenu.tsx';
import '../menu/account.css';

export interface HomeProps {
  store: KeyValueStore;
}

export function Home({ store }: HomeProps) {
  const [tutorialPending] = useState(() => loadTutorialState(store) === null);
  const { account, controller } = useAccount();
  // Abriu com a conta e virou convidado: a pessoa saiu aqui, e o foco estava no avatar, que some.
  const [cameIn] = useState(account !== null);
  return (
    <MenuScreen home>
      <h1 className="sr-only">Jogo do Coringa</h1>
      <ThemeToggle />
      {account !== null && controller !== null ? <UserMenu account={account} controller={controller} /> : null}
      <Emblem />
      <nav aria-label={MENU_NAV_LABEL} className="menu-lista">
        <MenuItem to="/jogar" kind="online" name={PLAY_ONLINE_LABEL} line={PLAY_ONLINE_LINE} index={0} />
        <MenuItem to="/treinar" kind="practice" name={PRACTICE_LABEL} line={PRACTICE_LINE} seal={tutorialPending} index={1} />
        <MenuItem to="/partidas" kind="pastGames" name={PAST_GAMES_LABEL} line={PAST_GAMES_LINE} index={2} />
        <MenuItem to="/opcoes" kind="options" name={OPTIONS_LABEL} line={OPTIONS_LINE} index={3} />
      </nav>
      <div className="conta-bloco">
        {account === null ? <SignInButton focusOnMount={cameIn} /> : null}
        <a href="/privacidade" onClick={followLink('/privacidade')} className="conta-privacidade">
          {PRIVACY_LABEL}
        </a>
      </div>
    </MenuScreen>
  );
}
