// `/privacidade`: a política de privacidade das contas (desenho das contas, 2026-12-23), pública, como o Google pede. Mudou o que a conta
// guarda: mude aqui no mesmo PR.
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackHome, MenuPanel, MenuTitle } from '../menu/parts.tsx';

/** O contato público, escolhido pelo autor (2026-12-23). */
const CONTACT_EMAIL = 'contato.andremoreira@gmail.com';

export default function Privacy() {
  return (
    <MenuScreen>
      <BackHome />
      <MenuTitle focusOnMount line="Você pode jogar tudo sem conta. Quase tudo aqui vale só para quem entra com o Google.">
        Privacidade
      </MenuTitle>
      <MenuPanel title="O que guardamos" order={1}>
        <p>Seu nome, e-mail e foto da conta Google, e as suas escolhas no jogo: apelido, deck, Coringa, moldura, título, tema, som, música, movimento reduzido, passe automático, nível do treino e se já fez o tutorial. O jogo mostra só o apelido e, para você, a sua foto e o seu <span className="whitespace-nowrap">e-mail</span>.</p>
        <p>Também as suas 10 últimas partidas, com as jogadas e os apelidos dos dois jogadores.</p>
        <p>De cada partida online que você joga com a conta, guardamos também um registro: contra quem foi, o resultado, como acabou, quando foi, quanto durou, a aparência que você usou e o que você fez nela, como quadras, roubos e Armadilhas. Dele saem o seu XP e o seu nível, que guardamos junto, com quanto cada partida valeu.</p>
        <p>De cada vitória no treino que vale XP, guardamos o dia, a hora e quanto ela valeu.</p>
        <p>Também os seus guizos, prêmios, conquistas e compras: quanto entrou ou saiu, por quê e quando, e cada Carta do dia que você virou.</p>
        <p>Os seus amigos, os pedidos de amizade que você fez e recebeu, quem você bloqueou, os convites para jogar e o seu código de amigo. O pedido sem resposta some em 30&nbsp;dias.</p>
        <p>Também quem pode te achar: pelo apelido, e depois de uma partida da Busca. As duas chaves começam desligadas.</p>
        <p>As cartas que o jogo manda ao seu correio, com os presentes, e quando você as leu. Se a sua conta for bloqueada, guardamos também quando e por quê.</p>
        <p>O apelido da conta é só seu. Se você trocar, guardamos também o antigo, e por 30&nbsp;dias ninguém mais pode usá-lo.</p>
        <p>O que você escreve no chat, com ou sem conta, só passa pelo servidor até o outro jogador: não guardamos.</p>
        <p>Contamos quantas vezes o jogo é aberto por dia, por quem tem conta e por quem não tem. É só o número: não guardamos quem abriu. Para não contar duas vezes, a hora da última abertura fica só no seu navegador.</p>
      </MenuPanel>
      <MenuPanel title="Para quê" order={2}>
        <p>Para reconhecer você ao entrar, lembrar as suas escolhas e deixar você rever as suas partidas, em qualquer aparelho. O registro das partidas serve para o seu XP, o seu nível, os seus guizos e as suas conquistas. Serve também para saber com quem você jogou, quando alguém pede amizade no fim da partida, e para contar as suas vitórias. Não vendemos seus dados nem os usamos em anúncios.</p>
      </MenuPanel>
      <MenuPanel title="Quem vê" order={3}>
        <p>Você e quem administra o jogo. O oponente vê o seu apelido, o seu nível, a moldura e o título que você usa e, na busca, o seu país e estado. O registro das partidas, por enquanto, só quem administra o jogo vê; aos amigos vai só o total de vitórias; você vê, na Jornada, quanto XP cada uma das 10 últimas valeu.</p>
        <p>Quem você aceita como amigo vê, no seu perfil, o apelido, o nível, a patente, os decks, os Coringas, as molduras e os títulos que você tem e os que usa, as conquistas e quantas vitórias online você soma. Não vê a sua foto, o seu <span className="whitespace-nowrap">e-mail</span>, as suas derrotas nem os seus guizos.</p>
        <p>Quem tem o seu código, ou acha o seu apelido, se você deixar, vê só o apelido, o nível e a patente. Quem você bloqueia não te acha, e não fica sabendo.</p>
        <p>Quem recebe o link da sua sala vê o seu apelido, também na prévia que o aplicativo de mensagens monta.</p>
        <p>Os seus guizos, prêmios e compras, só você e quem administra o jogo veem. As conquistas, também os seus amigos.</p>
        <p>As suas cartas, só você e quem administra o jogo veem.</p>
      </MenuPanel>
      <MenuPanel title="Onde fica" order={4}>
        <p>No Supabase, o serviço que guarda as contas, em servidores em São Paulo. A entrada é feita pelo Google.</p>
        <p>Se o serviço das contas estiver fora do ar, o registro da partida espera no servidor do jogo, na Cloudflare, por até 7&nbsp;dias.</p>
        <p>Uma vez por semana, guardamos uma cópia de segurança, trancada com senha, no GitHub, que pode mantê-la fora do Brasil. Cada cópia é apagada depois de 8&nbsp;semanas.</p>
      </MenuPanel>
      <MenuPanel title="Como apagar" order={5}>
        <p>As partidas, em “Partidas anteriores”, uma a uma ou todas. Tudo de uma vez: no Início, toque na sua foto e em “Excluir conta”. É apagado na hora, e não dá para desfazer. Das cópias de segurança, some em até 8&nbsp;semanas. Você também sai da lista dos seus amigos, e os pedidos e convites somem dos dois lados.</p>
        <p>Apagar as “Partidas anteriores” não apaga o registro delas: ele só sai com a conta. No registro de quem jogou com você, a partida continua, sem dizer que era você.</p>
      </MenuPanel>
      <MenuPanel title="Contato" order={6}>
        <p>Dúvidas sobre os seus dados? Escreva para:</p>
        <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex min-h-11 items-center font-bold wrap-anywhere underline">
          {CONTACT_EMAIL}
        </a>
      </MenuPanel>
    </MenuScreen>
  );
}
