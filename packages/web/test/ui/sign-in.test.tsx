// A volta do Google em `/entrar` e a política de privacidade (desenho das contas, 2026-12-23).
import { render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/app/App.tsx';
import { keepFriendLink } from '../../src/app/friend-link.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import { AccountContext } from '../../src/ui/account-context.ts';
import Privacy from '../../src/ui/screens/Privacy.tsx';
import SignIn from '../../src/ui/screens/SignIn.tsx';
import { fakeAccount } from './account-harness.tsx';
import { fakeApi, memoryStore, seriousViolations } from './support.tsx';

const SESSION = JSON.stringify({ user: { id: 'u1', user_metadata: {} } });
const FAILED = 'Não deu para entrar agora. Você pode jogar como convidado.';

function setup(url: string, options: { signedIn?: boolean; exchange?: () => Promise<void> } = {}) {
  window.history.replaceState(null, '', url);
  const store = memoryStore();
  const exchange = vi.fn<(code: string) => Promise<void>>(() => {
    // O código já saiu do endereço quando a troca começa.
    expect(window.location.search).toBe('');
    return options.exchange?.() ?? Promise.resolve(store.set(ACCOUNT_KEY, SESSION));
  });
  const { auth, controller } = fakeAccount({ signedIn: options.signedIn ?? false, store });
  auth.exchange.mockImplementation(exchange);
  const depth = window.history.length;
  const view = render(
    <StrictMode>
      <AccountContext value={controller}>
        <SignIn />
      </AccountContext>
    </StrictMode>,
  );
  return { controller, exchange, depth, ...view };
}

describe('/entrar', () => {
  it('troca o código uma vez, mesmo no modo estrito, e vai ao Início sem deixar rastro no Voltar', async () => {
    const { controller, exchange, depth } = setup('/entrar?code=abc');
    expect(screen.getByRole('status')).toHaveTextContent('Entrando…');
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    expect(exchange).toHaveBeenCalledExactlyOnceWith('abc');
    expect(controller.getSnapshot()?.id).toBe('u1');
    expect(window.history.length).toBe(depth);
  });

  it.each(['/entrar', '/entrar?error=access_denied', '/entrar#error=access_denied'])('%s: vai ao Início sem mensagem', async (url) => {
    const { exchange } = setup(url);
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    expect(exchange).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a troca que falha avisa, com a saída para o Início, e não tenta de novo sozinha', async () => {
    const { exchange, container } = setup('/entrar?code=usado', { exchange: () => Promise.reject(new Error('usado')) });
    expect(await screen.findByRole('alert')).toHaveTextContent(FAILED);
    expect(screen.getByRole('link', { name: 'Início' })).toHaveAttribute('href', '/');
    expect(exchange).toHaveBeenCalledOnce();
    expect(window.location.href).not.toContain('usado');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('o erro do serviço avisa na hora', () => {
    setup('/entrar?error=server_error');
    expect(screen.getByRole('alert')).toHaveTextContent(FAILED);
  });

  it('com a conta já aberta, um código velho só leva ao Início', async () => {
    setup('/entrar?code=velho', { signedIn: true, exchange: () => Promise.reject(new Error('usado')) });
    await waitFor(() => expect(window.location.pathname).toBe('/'));
  });
});

describe('quem veio do link de um amigo', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('volta a ele depois do Google, uma vez, e na seguinte vai ao Início', async () => {
    keepFriendLink('7HTR4WPN');
    const first = setup('/entrar?code=abc');
    await waitFor(() => expect(window.location.pathname).toBe('/amigo/7HTR4WPN'));
    expect(window.history.length).toBe(first.depth);
    first.unmount();
    setup('/entrar?code=def');
    await waitFor(() => expect(window.location.pathname).toBe('/'));
  });

  it('quem desiste no Google também volta ao link', async () => {
    keepFriendLink('7HTR4WPN');
    setup('/entrar?error=access_denied');
    await waitFor(() => expect(window.location.pathname).toBe('/amigo/7HTR4WPN'));
  });

  it('a entrada que falha não gasta o link', async () => {
    keepFriendLink('7HTR4WPN');
    const failed = setup('/entrar?error=server_error');
    expect(screen.getByRole('alert')).toHaveTextContent(FAILED);
    failed.unmount();
    setup('/entrar?code=abc');
    await waitFor(() => expect(window.location.pathname).toBe('/amigo/7HTR4WPN'));
  });

  it('o que se guardou e não é um código não leva a lugar nenhum', async () => {
    keepFriendLink('../privacidade');
    setup('/entrar?code=abc');
    await waitFor(() => expect(window.location.pathname).toBe('/'));
  });
});

describe('as rotas no app', () => {
  beforeEach(() => window.localStorage.clear());

  it('voltar do Google não toca a abertura do jogo', async () => {
    window.history.replaceState(null, '', '/entrar');
    const { container } = render(<App api={fakeApi()} intro />);
    expect(await screen.findByRole('button', { name: 'Entrar com Google' })).toBeVisible();
    expect(container.querySelector('[data-abertura-capa]')).toBeNull();
  });

  it('/privacidade abre sem conta', async () => {
    window.history.replaceState(null, '', '/privacidade');
    render(<App api={fakeApi()} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Privacidade' })).toBeVisible();
  });
});

describe('/privacidade', () => {
  it('diz com quem falar, com o e-mail pronto para abrir', () => {
    render(<Privacy />);
    const email = within(screen.getByRole('region', { name: 'Contato' })).getByRole('link');
    expect(email).toHaveAttribute('href', `mailto:${email.textContent}`);
  });

  it('diz o que é guardado, para quê, quem vê, onde fica e como apagar', async () => {
    const { container } = render(<Privacy />);
    const text = container.textContent;
    for (const part of ['nome, e-mail e foto', 'apelido', 'deck', 'Coringa', 'tema', 'som', 'música', 'movimento reduzido', 'passe automático', 'nível do treino', 'tutorial', '10 últimas partidas', 'Partidas anteriores', 'quem administra o jogo', 'país e estado', 'Supabase', 'São Paulo', 'Excluir conta', 'sem conta']) {
      expect(text).toContain(part);
    }
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('diz o que o jogo mostra: o apelido e, só para o dono, a foto e o e-mail', () => {
    render(<Privacy />);
    expect(screen.getByRole('region', { name: 'O que guardamos' })).toHaveTextContent('O jogo mostra só o apelido e, para você, a sua foto e o seu e-mail.');
  });

  it('fala do registro das partidas: o que ele tem, para quê, quem vê, onde espera e como some', () => {
    render(<Privacy />);
    const says = (name: string, ...parts: string[]) => {
      for (const part of parts) expect(screen.getByRole('region', { name })).toHaveTextContent(part);
    };
    says('O que guardamos', 'as suas escolhas no jogo: apelido, deck, Coringa, moldura, título, tema, som,', 'De cada partida online que você joga com a conta', 'contra quem foi', 'como acabou', 'quando foi', 'quanto durou', 'quadras, roubos e Armadilhas');
    says('O que guardamos', 'Dele saem o seu XP e o seu nível, que guardamos junto, com quanto cada partida valeu.');
    says('O que guardamos', 'De cada vitória no treino que vale XP, guardamos o dia, a hora e quanto ela valeu.');
    says('O que guardamos', 'Também os seus guizos, prêmios, conquistas e compras: quanto entrou ou saiu, por quê e quando, e cada Carta do dia que você virou.');
    says('Para quê', 'O registro das partidas serve para o seu XP, o seu nível, os seus guizos e as suas conquistas.');
    says('Quem vê', 'O oponente vê o seu apelido, o seu nível, a moldura e o título que você usa e, na busca, o seu país e estado.');
    says('Quem vê', 'O registro das partidas, por enquanto, só quem administra o jogo vê; aos amigos vai só o total de vitórias; você vê, na Jornada, quanto XP cada uma das 10 últimas valeu.');
    says('Quem vê', 'Quem recebe o link da sua sala vê o seu apelido, também na prévia que o aplicativo de mensagens monta.');
    says('Quem vê', 'Os seus guizos, prêmios e compras, só você e quem administra o jogo veem. As conquistas, também os seus amigos.');
    says('Onde fica', 'Cloudflare', 'por até 7 dias');
    says('Como apagar', 'ele só sai com a conta', 'sem dizer que era você');
  });

  it('fala dos amigos: o que se guarda, para quê, o que cada um vê e como some', () => {
    render(<Privacy />);
    const says = (name: string, ...parts: string[]) => {
      for (const part of parts) expect(screen.getByRole('region', { name })).toHaveTextContent(part);
    };
    says('O que guardamos', 'Os seus amigos, os pedidos de amizade que você fez e recebeu, quem você bloqueou, os convites para jogar e o seu código de amigo. O pedido sem resposta some em 30 dias.');
    says('O que guardamos', 'Também quem pode te achar: pelo apelido, e depois de uma partida da Busca. As duas chaves começam desligadas.');
    says('Para quê', 'Serve também para saber com quem você jogou, quando alguém pede amizade no fim da partida, e para contar as suas vitórias.');
    says('Quem vê', 'Quem você aceita como amigo vê, no seu perfil, o apelido, o nível, a patente, os decks, os Coringas, as molduras e os títulos que você tem e os que usa, as conquistas e quantas vitórias online você soma. Não vê a sua foto, o seu e-mail, as suas derrotas nem os seus guizos.');
    says('Quem vê', 'Quem tem o seu código, ou acha o seu apelido, se você deixar, vê só o apelido, o nível e a patente. Quem você bloqueia não te acha, e não fica sabendo.');
    says('Como apagar', 'Você também sai da lista dos seus amigos, e os pedidos e convites somem dos dois lados.');
  });

  it('fala das cartas, do bloqueio e da conta dos acessos, que também é de quem não tem conta', () => {
    render(<Privacy />);
    const kept = screen.getByRole('region', { name: 'O que guardamos' });
    expect(kept).toHaveTextContent('As cartas que o jogo manda ao seu correio, com os presentes, e quando você as leu. Se a sua conta for bloqueada, guardamos também quando e por quê.');
    expect(kept).toHaveTextContent('Contamos quantas vezes o jogo é aberto por dia, por quem tem conta e por quem não tem. É só o número: não guardamos quem abriu. Para não contar duas vezes, a hora da última abertura fica só no seu navegador.');
    expect(screen.getByRole('region', { name: 'Quem vê' })).toHaveTextContent('As suas cartas, só você e quem administra o jogo veem.');
    expect(screen.getByText('Você pode jogar tudo sem conta. Quase tudo aqui vale só para quem entra com o Google.')).toBeVisible();
  });

  it('fala da cópia de segurança: onde fica e quando some dela o que foi apagado', () => {
    render(<Privacy />);
    const where = screen.getByRole('region', { name: 'Onde fica' });
    for (const part of ['Uma vez por semana', 'cópia de segurança', 'trancada com senha', 'GitHub', 'fora do Brasil', '8 semanas']) {
      expect(where).toHaveTextContent(part);
    }
    expect(screen.getByRole('region', { name: 'Como apagar' })).toHaveTextContent('Das cópias de segurança, some em até 8 semanas.');
  });
});
