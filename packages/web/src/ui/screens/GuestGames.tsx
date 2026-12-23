// O que o convidado vê em `/partidas` e `/partidas/<id>` (desenho das contas, 2026-12-23, §3.4): o convite, o botão de entrar e o caminho de
// volta. Também é o que sobra quando a pessoa sai da conta em outra aba.
import { PAST_GAMES_LABEL } from '../../model/copy.ts';
import { PAST_GAMES_GUEST_TEXT } from '../../model/past-games-copy.ts';
import { BackHome } from '../menu/parts.tsx';
import { SignInButton } from '../menu/SignInButton.tsx';
import { Panel, Screen, Title } from '../parts.tsx';
import '../menu/account.css';

export function GuestGames() {
  return (
    <Screen>
      <BackHome />
      <Title focusOnMount>{PAST_GAMES_LABEL}</Title>
      <Panel>
        <p>{PAST_GAMES_GUEST_TEXT}</p>
      </Panel>
      <SignInButton />
    </Screen>
  );
}
