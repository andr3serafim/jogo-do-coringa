// A conta no Início (desenho das contas, 2026-12-23): o botão de entrar, o avatar com o menu da pessoa e o apelido que fica na conta.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { AccountController, type AuthPort } from '../../src/app/account.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import { AccountContext } from '../../src/ui/account-context.ts';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import { Home } from '../../src/ui/screens/Home.tsx';
import { PlayOnline } from '../../src/ui/screens/PlayOnline.tsx';
import { fakeApi, memoryStore, seriousViolations } from './support.tsx';

const PHOTO = 'https://lh3.googleusercontent.com/a/foto=s96-c';
const session = (user_metadata: object) => JSON.stringify({ access_token: 't', user: { id: 'u1', user_metadata } });

function setup(options: { data?: object; online?: boolean } = {}) {
  const store = memoryStore();
  if (options.data) store.set(ACCOUNT_KEY, session(options.data));
  const auth: { [K in keyof AuthPort]: Mock<AuthPort[K]> } = {
    signIn: vi.fn(() => Promise.resolve()),
    exchange: vi.fn(() => Promise.resolve()),
    signOut: vi.fn(() => Promise.resolve(store.remove(ACCOUNT_KEY))),
    deleteAccount: vi.fn(() => Promise.resolve(store.remove(ACCOUNT_KEY))),
    setNickname: vi.fn((apelido: string) => Promise.resolve(store.set(ACCOUNT_KEY, session({ ...options.data, apelido })))),
  };
  const controller = new AccountController({ store, loadAuth: () => Promise.resolve(auth), origin: 'https://jogo.test' });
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

describe('convidado', () => {
  it('o botão de entrar vem depois do menu, e não há avatar', () => {
    setup();
    const menu = screen.getByRole('navigation', { name: 'Menu' });
    expect(menu.compareDocumentPosition(enter()) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(within(menu).getAllByRole('link')).toHaveLength(4);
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
  it('o menu abre com o apelido, nunca com o nome do Google', async () => {
    const { user } = setup({ data: { full_name: 'Maria Souza', apelido: 'Duda', avatar_url: PHOTO } });
    expect(screen.queryByRole('button', { name: 'Entrar com Google' })).toBeNull();
    expect(avatar()).toHaveAttribute('aria-expanded', 'false');
    await user.click(avatar());
    expect(avatar()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Duda')).toBeVisible();
    expect(document.body).not.toHaveTextContent('Maria');
    expect(screen.getByRole('button', { name: 'Sair' })).toBeVisible();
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
    expect(screen.queryByRole('button', { name: 'Sair' })).toBeNull();
    expect(avatar()).toHaveFocus();

    await user.click(avatar());
    await user.click(screen.getByRole('main'));
    expect(screen.queryByRole('button', { name: 'Sair' })).toBeNull();

    await user.click(avatar());
    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.queryByRole('button', { name: 'Sair' })).toBeNull();
  });

  it('sair volta a convidado, com o foco no botão de entrar', async () => {
    const { user } = setup({ data: { apelido: 'Duda' } });
    await user.click(avatar());
    await user.click(screen.getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(enter()).toHaveFocus());
    expect(screen.queryByRole('button', { name: 'Sua conta' })).toBeNull();
  });

  it('enquanto sai, os botões travam', async () => {
    const { auth, user } = setup({ data: { apelido: 'Duda' } });
    auth.signOut.mockReturnValueOnce(new Promise(() => undefined));
    await user.click(avatar());
    await user.click(screen.getByRole('button', { name: 'Sair' }));
    expect(screen.getByRole('button', { name: 'Sair' })).toBeDisabled();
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

  it('axe: sem violações sérias, com o menu fechado e aberto', async () => {
    const { container, user } = setup({ data: { apelido: 'Duda', avatar_url: PHOTO } });
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(avatar());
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
    expect(auth.setNickname).not.toHaveBeenCalled();
  });

  it.each(['Buscar', 'Criar sala'])('"%s" guarda o apelido na conta', async (button) => {
    const { auth, user } = setup({ data: { full_name: 'Maria Souza' }, online: true });
    await user.type(screen.getByLabelText('Seu apelido'), ' Duda ');
    await user.click(screen.getByRole('button', { name: button }));
    await waitFor(() => expect(auth.setNickname).toHaveBeenCalledExactlyOnceWith('Duda'));
  });
});
