// O envelope e o aviso da conta bloqueada no Início (painel, §4.2 e §7).
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { Home } from '../../src/ui/screens/Home.tsx';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from './account-harness.tsx';
import { seriousViolations } from './support.tsx';

beforeEach(() => void window.history.replaceState(null, '', '/'));

async function setup(options: AccountOptions = {}) {
  const fake = fakeAccount(options);
  const view = render(<Home store={fake.store} />, { wrapper: fake.wrapper });
  await act(flush);
  return { ...fake, ...view };
}

const mail = () => screen.queryByRole('link', { name: /^Correio/ });
const entries = () =>
  within(screen.getByRole('navigation', { name: 'Menu' }))
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'));

describe('o envelope', () => {
  it('o convidado não tem', async () => {
    const { load } = await setup({ signedIn: false });
    expect(mail()).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('com duas cartas por abrir, mostra o número e o diz no nome', async () => {
    const { container } = await setup({ mail: 2, progress: progressOfLevel9() });
    expect(mail()).toHaveAccessibleName('Correio, 2 por abrir');
    expect(mail()).toHaveAttribute('href', '/correio');
    expect(mail()).toHaveTextContent('2');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it.each<[string, AccountOptions]>([
    ['sem nenhuma', { mail: 0 }],
    ['sem resposta', { mail: null }],
  ])('%s, fica o envelope sem número', async (_name, options) => {
    await setup(options);
    expect(mail()).toHaveAccessibleName('Correio');
    expect(mail()).toHaveTextContent('');
  });

  it('é do metal da moldura do retrato, e da primeira patente enquanto o nível não chega', async () => {
    const art = () => [mail()!.querySelector('img')!.getAttribute('src'), mail()!.querySelector<HTMLElement>('.conta-correio-numero')!.style.backgroundImage];
    const first = await setup({ mail: 2, progress: progressOfLevel9() });
    expect(art()).toEqual([expect.stringContaining('correio-escudeiro'), expect.stringContaining('conta-escudeiro')]);
    first.unmount();
    const worn = await setup({ mail: 2, progress: progressOfLevel9({ worn: { frame: 'moldura-casa', title: null } }) });
    expect(art()).toEqual([expect.stringContaining('correio-moldura-casa'), expect.stringContaining('conta-moldura-casa')]);
    worn.unmount();
    await setup({ mail: 2, progress: null });
    expect(art()).toEqual([expect.stringContaining('correio-aprendiz'), expect.stringContaining('conta-aprendiz')]);
  });

  it('o clique abre o correio sem recarregar', async () => {
    await setup({ mail: 1 });
    await userEvent.setup().click(mail()!);
    expect(window.location.pathname).toBe('/correio');
  });

  it('cada volta ao Início pergunta de novo', async () => {
    const { auth, unmount, wrapper, store } = await setup({ mail: 1 });
    unmount();
    auth.mail.mockResolvedValue(3);
    render(<Home store={store} />, { wrapper });
    await act(flush);
    expect(mail()).toHaveAccessibleName('Correio, 3 por abrir');
  });
});

describe('a conta bloqueada', () => {
  it('o aviso ocupa o lugar da Jornada, e o envelope some', async () => {
    const { container } = await setup({ blocked: true });
    const notice = screen.getByRole('status');
    expect(notice).toHaveTextContent('Sua conta está bloqueada. Você ainda pode treinar. Para falar com a gente, use o contato em Privacidade.');
    expect(within(notice).getByRole('link', { name: 'Privacidade' })).toHaveAttribute('href', '/privacidade');
    expect(mail()).toBeNull();
    expect(entries()).toEqual(['/jogar', '/treinar', '/opcoes']);
    expect(screen.getByRole('navigation', { name: 'Menu' })).toHaveAttribute('data-itens', '3');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('o menu do avatar segue inteiro', async () => {
    await setup({ blocked: true });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sua conta' }));
    expect(screen.getByRole('link', { name: 'Partidas anteriores' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair da conta' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Excluir conta' })).toBeEnabled();
  });

  it('quem não está bloqueado não vê aviso nenhum', async () => {
    await setup({ mail: 0 });
    expect(screen.queryByRole('status')).toBeNull();
    expect(entries()).toEqual(['/jogar', '/treinar', '/jornada', '/opcoes']);
  });
});
