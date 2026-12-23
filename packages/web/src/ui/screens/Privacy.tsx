// `/privacidade`: a política de privacidade das contas (desenho das contas, 2026-12-23), pública, como o Google pede. Mudou o que a conta
// guarda: mude aqui no mesmo PR.
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackHome, MenuPanel, MenuTitle } from '../menu/parts.tsx';

export default function Privacy() {
  return (
    <MenuScreen>
      <BackHome />
      <MenuTitle focusOnMount line="Você pode jogar tudo sem conta. Isto vale para quem entra com o Google.">
        Privacidade
      </MenuTitle>
      <MenuPanel title="O que guardamos" order={1}>
        <p>Seu nome, e-mail e foto da conta Google, e o apelido com que você joga. O jogo mostra só o apelido e, para você, a sua foto.</p>
      </MenuPanel>
      <MenuPanel title="Para quê" order={2}>
        <p>Para reconhecer você ao entrar e lembrar o seu apelido em qualquer aparelho. Não vendemos seus dados nem os usamos em anúncios.</p>
      </MenuPanel>
      <MenuPanel title="Quem vê" order={3}>
        <p>Você e quem administra o jogo. O oponente vê só o seu apelido e, na busca, o seu país e estado.</p>
      </MenuPanel>
      <MenuPanel title="Onde fica" order={4}>
        <p>No Supabase, o serviço que guarda as contas, em servidores em São Paulo. A entrada é feita pelo Google.</p>
      </MenuPanel>
      <MenuPanel title="Como apagar" order={5}>
        <p>No Início, toque na sua foto e em “Excluir conta”. Tudo é apagado na hora, e não dá para desfazer.</p>
      </MenuPanel>
    </MenuScreen>
  );
}
