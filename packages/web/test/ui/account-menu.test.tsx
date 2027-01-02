// A conta no Início (desenho das contas, 2026-12-23): o botão de entrar, o avatar com o menu da pessoa e o apelido que fica na conta.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { AccountContext } from '../../src/ui/account-context.ts';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import { Home } from '../../src/ui/screens/Home.tsx';
import { PlayOnline } from '../../src/ui/screens/PlayOnline.tsx';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount, flush } from './account-harness.tsx';
import { fakeApi, memoryStore, seriousViolations } from './support.tsx';

const PHOTO = 'https://lh3.googleusercontent.com/a/foto=s96-c';
const EMAIL = 'maria.souza@exemplo.test';

function setup(options: { data?: object; email?: string; online?: boolean; progress?: unknown } = {}) {
  const store = memoryStore();
  const { auth, controller } = fakeAccount({ signedIn: options.data !== undefined, data: options.data, email: options.email, progress: options.progress, store });
  const api = fakeApi();
  const view = render(
    <AccountContext value={controller}>
      <MenuThemeProvider store={store}>{options.online ? <PlayOnline api={api} store={store} /> : <Home store={store} />}</MenuThemeProvider>
    </AccountContext>,
  );
  return { store, auth, api, controller, user: userEvent.setup(), ...view };
}

const enter = () => screen.getByRole('button', { name: 'Entrar com Google' });
const avatar = () => screen.getByRole('button', { name: 'Sua conta' });

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('o nível no Início', () => {
  it('quem está na conta tem a Jornada entre o Treinar e as Opções', () => {
    setup({ data: { apelido: 'Bia' } });
    const menu = screen.getByRole('navigation', { name: 'Menu' });
    expect(menu).toHaveAttribute('data-itens', '4');
    expect(within(menu).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/jogar', '/treinar', '/jornada', '/opcoes']);
    expect(screen.getByRole('link', { name: 'Jornada Seu nível e suas patentes' })).toBeInTheDocument();
  });

  it('com a resposta do banco, o avatar veste a insígnia e diz o nível', async () => {
    const { container, user } = setup({ data: { apelido: 'Bia', avatar_url: PHOTO }, progress: progressOfLevel9() });
    expect(avatar()).toHaveAccessibleName('Sua conta');
    await act(flush);
    const button = screen.getByRole('button', { name: 'Sua conta: nível 9, Escudeiro' });
    expect(button.querySelector('.nivel-placa')).toHaveTextContent('9');
    expect(button.querySelector('.nivel-foto img')).toHaveAttribute('src', PHOTO);
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(button);
    expect(screen.getByRole('link', { name: 'Partidas anteriores' })).toBeInTheDocument();
  });

  it('com uma moldura em uso, o avatar a veste, e o nome do botão é o mesmo', async () => {
    setup({ data: { apelido: 'Bia' }, progress: progressOfLevel9({ level: 11, worn: { frame: 'moldura-casa', title: 'titulo-cem-risos' } }) });
    await act(flush);
    const button = screen.getByRole('button', { name: 'Sua conta: nível 11, Cavaleiro' });
    expect(button.querySelector('.nivel-retrato')).toHaveAttribute('data-moldura', 'moldura-casa');
    expect(button.querySelector('.nivel-placa')).toHaveTextContent('11');
  });

  it.each([
    ['sem resposta', null],
    ['com o XP desligado no banco', progressOfLevel9({ on: false })],
  ])('%s, o avatar é o de sempre', async (_, progress) => {
    const { auth } = setup({ data: { apelido: 'Bia' }, progress });
    await act(flush);
    expect(auth.progress).toHaveBeenCalledOnce();
    expect(avatar()).toHaveAccessibleName('Sua conta');
  });
});

describe('convidado', () => {
  it('o botão de entrar vem depois do menu, e não há avatar', () => {
    setup();
    const menu = screen.getByRole('navigation', { name: 'Menu' });
    expect(menu.compareDocumentPosition(enter()) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(within(menu).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/jogar', '/treinar', '/opcoes']);
    expect(screen.queryByRole('button', { name: 'Sua conta' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Política de privacidade' })).toHaveAttribute('href', '/privacidade');
  });

  it('enquanto o Google abre, o botão trava; de volta pelo botão do navegador, destrava', async () => {
    const { auth, user } = setup();
    await user.click(enter());
    expect(auth.signIn).toHaveBeenCalledExactlyOnceWith('https://jogo.test/entrar');
    expect(screen.getByRole('button', { name: 'Abrindo o Google…' })).toBeDisabled();
    const back = new Event('pageshow');
    Object.defineProperty(back, 'persisted', { value: true });
    act(() => void window.dispatchEvent(back));
    expect(enter()).toBeEnabled();
  });

  it('se não der para abrir, avisa e deixa tentar de novo', async () => {
    const { auth, user } = setup();
    auth.signIn.mockRejectedValueOnce(new Error('sem rede'));
    await user.click(enter());
    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para entrar agora. Você pode jogar como convidado.');
    await user.click(enter());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('quem entrou', () => {
  it('"Partidas anteriores" fica no menu da conta, e não no do Início', async () => {
    const { user } = setup({ data: { apelido: 'Duda' } });
    expect(within(screen.getByRole('navigation', { name: 'Menu' })).queryByRole('link', { name: /Partidas/ })).toBeNull();
    await user.click(avatar());
    await user.click(screen.getByRole('link', { name: 'Partidas anteriores' }));
    expect(window.location.pathname).toBe('/partidas');
  });

  it('o menu abre com o apelido, nunca com o nome do Google', async () => {
    const { user } = setup({ data: { full_name: 'Maria Souza', apelido: 'Duda', avatar_url: PHOTO } });
    expect(screen.queryByRole('button', { name: 'Entrar com Google' })).toBeNull();
    expect(avatar()).toHaveAttribute('aria-expanded', 'false');
    await user.click(avatar());
    expect(avatar()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Duda')).toBeVisible();
    expect(document.body).not.toHaveTextContent('Maria');
    expect(screen.getByRole('button', { name: 'Sair da conta' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Excluir conta' })).toBeVisible();
  });

  it('sem apelido ainda, o menu convida a escolher um em Jogar online', async () => {
    const { user } = setup({ data: { full_name: 'Maria Souza' } });
    await user.click(avatar());
    await user.click(screen.getByRole('link', { name: 'Escolher apelido' }));
    expect(window.location.pathname).toBe('/jogar');
  });

  it('a foto não conta de onde vem; se não abrir, fica a inicial', () => {
    setup({ data: { apelido: 'Duda', avatar_url: PHOTO } });
    const photo = avatar().querySelector('img')!;
    expect(photo).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(photo).toHaveAttribute('alt', '');
    fireEvent.error(photo);
    expect(avatar().querySelector('img')).toBeNull();
    expect(avatar()).toHaveTextContent('D');
  });

  it('fecha com Esc (o foco volta ao avatar), com um toque fora e quando o foco sai', async () => {
    const { user } = setup({ data: { apelido: 'Duda' } });
    await user.click(avatar());
    await user.tab();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Sair da conta' })).toBeNull();
    expect(avatar()).toHaveFocus();

    await user.click(avatar());
    await user.click(screen.getByRole('main'));
    expect(screen.queryByRole('button', { name: 'Sair da conta' })).toBeNull();

    await user.click(avatar());
    await user.tab();
    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.queryByRole('button', { name: 'Sair da conta' })).toBeNull();
  });

  it('sair volta a convidado, com o foco no botão de entrar', async () => {
    const { user } = setup({ data: { apelido: 'Duda' } });
    await user.click(avatar());
    await user.click(screen.getByRole('button', { name: 'Sair da conta' }));
    await waitFor(() => expect(enter()).toHaveFocus());
    expect(screen.queryByRole('button', { name: 'Sua conta' })).toBeNull();
  });

  it('enquanto sai, os botões travam', async () => {
    const { auth, user } = setup({ data: { apelido: 'Duda' } });
    auth.signOut.mockReturnValueOnce(new Promise(() => undefined));
    await user.click(avatar());
    await user.click(screen.getByRole('button', { name: 'Sair da conta' }));
    expect(screen.getByRole('button', { name: 'Sair da conta' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Excluir conta' })).toBeDisabled();
  });

  it('excluir pede confirmação; cancelar não faz nada; a falha aparece e a conta fica', async () => {
    const { auth, user } = setup({ data: { apelido: 'Duda' } });
    await user.click(avatar());
    await user.click(screen.getByRole('button', { name: 'Excluir conta' }));
    const dialog = screen.getByRole('dialog', { name: 'Excluir conta?' });
    expect(dialog).toHaveTextContent('Não dá para desfazer.');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(auth.deleteAccount).not.toHaveBeenCalled();

    auth.deleteAccount.mockRejectedValueOnce(new Error('fora do ar'));
    await user.click(screen.getByRole('button', { name: 'Excluir conta' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Excluir conta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para excluir a conta. Tente de novo.');

    await user.click(screen.getByRole('button', { name: 'Excluir conta' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Excluir conta' }));
    await waitFor(() => expect(enter()).toBeVisible());
  });

  describe('a confirmação de excluir diz qual conta é', () => {
    async function ask(options: { data: object; email?: string }) {
      const view = setup(options);
      await view.user.click(avatar());
      await view.user.click(screen.getByRole('button', { name: 'Excluir conta' }));
      return { ...view, dialog: screen.getByRole('dialog', { name: 'Excluir conta?' }) };
    }

    it('com a foto, o apelido e o e-mail, lidos antes do aviso', async () => {
      const { dialog } = await ask({ data: { full_name: 'Maria Souza', apelido: 'Duda', avatar_url: PHOTO }, email: EMAIL });
      expect(dialog.querySelector('img')).toHaveAttribute('src', PHOTO);
      expect(within(dialog).getByText('Duda')).toBeVisible();
      expect(within(dialog).getByText(EMAIL)).toBeVisible();
      expect(dialog).toHaveAccessibleDescription(`Duda ${EMAIL} Sua conta e tudo o que ela guarda somem. Não dá para desfazer.`);
      expect(dialog).not.toHaveTextContent('Maria Souza');
    });

    it('sem apelido, com o e-mail; sem e-mail, com o apelido; sem os dois, só o aviso', async () => {
      const only = await ask({ data: {}, email: EMAIL });
      expect(only.dialog).toHaveAccessibleDescription(`${EMAIL} Sua conta e tudo o que ela guarda somem. Não dá para desfazer.`);
      only.unmount();
      const nameless = await ask({ data: { apelido: 'Duda' } });
      expect(nameless.dialog).toHaveAccessibleDescription('Duda Sua conta e tudo o que ela guarda somem. Não dá para desfazer.');
      nameless.unmount();
      const { dialog } = await ask({ data: { avatar_url: PHOTO } });
      expect(dialog).toHaveAccessibleDescription('Sua conta e tudo o que ela guarda somem. Não dá para desfazer.');
      expect(dialog.querySelector('.conta-avatar')).toBeNull();
    });

    it('o e-mail só aparece ali, e não no menu', async () => {
      const { user } = setup({ data: { apelido: 'Duda' }, email: EMAIL });
      await user.click(avatar());
      expect(document.body).not.toHaveTextContent(EMAIL);
      await user.click(screen.getByRole('button', { name: 'Excluir conta' }));
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }));
      expect(document.body).not.toHaveTextContent(EMAIL);
    });
  });

  it('axe: sem violações sérias, com o menu fechado, aberto e na confirmação', async () => {
    const { container, user } = setup({ data: { apelido: 'Duda', avatar_url: PHOTO }, email: EMAIL });
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(avatar());
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Excluir conta' }));
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('o apelido fica na conta', () => {
  it('mesmo na conta, sem apelido não busca nem cria sala', async () => {
    const { api, auth, user } = setup({ data: { full_name: 'Maria Souza' }, online: true });
    expect(screen.getByLabelText('Seu apelido')).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Apelido inválido');
    expect(api.create).not.toHaveBeenCalled();
    expect(auth.updateData).not.toHaveBeenCalled();
  });

  it.each(['Buscar', 'Criar sala'])('"%s" guarda o apelido na conta', async (button) => {
    const { auth, user } = setup({ data: { full_name: 'Maria Souza' }, online: true });
    await user.type(screen.getByLabelText('Seu apelido'), ' Duda ');
    await user.click(screen.getByRole('button', { name: button }));
    await waitFor(() => expect(auth.updateData).toHaveBeenCalledExactlyOnceWith({ apelido: 'Duda' }));
  });
});
