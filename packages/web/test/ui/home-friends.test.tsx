// O medalhão dos amigos no Início (progressão, §7): ao lado do correio, com quantos pedidos e convites esperam. Só com os amigos ligados no banco.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { navigate } from '../../src/app/router.ts';
import type { Progress } from '../../src/model/progress.ts';
import type { KeyValueStore } from '../../src/model/storage.ts';
import { InviteWatch } from '../../src/ui/InviteWatch.tsx';
import { Home } from '../../src/ui/screens/Home.tsx';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from './account-harness.tsx';
import { fakeApi, seriousViolations } from './support.tsx';

beforeEach(() => void window.history.replaceState(null, '', '/'));

const on = (extra: Partial<Progress> = {}): Progress => progressOfLevel9({ friends: true, ...extra });

/** O Início com o vigia ligado, como no `App`: é ele que pergunta. */
const api = fakeApi();
const Here = ({ store }: { store: KeyValueStore }) => (
  <>
    <Home store={store} />
    <InviteWatch api={api} store={store} covered={false} />
  </>
);
const settle = () =>
  act(async () => {
    await vi.dynamicImportSettled();
    await flush();
  });

async function setup(options: AccountOptions = {}) {
  const fake = fakeAccount({ progress: on(), ...options });
  const view = render(<Here store={fake.store} />, { wrapper: fake.wrapper });
  await settle();
  return { ...fake, ...view };
}

const friends = () => screen.queryByRole('link', { name: /^Amigos/ });
const news = (requests: number) => ({ friends: { friend_news: { requests } } });

describe('o medalhão dos amigos', () => {
  it.each([
    [1, 'Amigos, 1 novidade'],
    [2, 'Amigos, 2 novidades'],
  ])('com %i por responder, mostra o número e o diz no nome', async (requests, name) => {
    const { container } = await setup(news(requests));
    expect(friends()).toHaveAccessibleName(name);
    expect(friends()).toHaveAttribute('href', '/amigos');
    expect(friends()).toHaveTextContent(String(requests));
    expect(await seriousViolations(container)).toEqual([]);
  });

  it.each<[string, AccountOptions]>([
    ['sem novidade', news(0)],
    ['sem resposta', { friends: { friend_news: 'nada' } }],
  ])('%s, fica o medalhão sem número', async (_name, options) => {
    await setup(options);
    expect(friends()).toHaveAccessibleName('Amigos');
    expect(friends()).toHaveTextContent('');
  });

  it('acima de 99, o número cabe', async () => {
    await setup(news(100));
    expect(friends()!.querySelector('.conta-correio-numero')).toHaveAttribute('data-tres', '');
  });

  it('é do metal da moldura do retrato', async () => {
    const art = () => [friends()!.querySelector('img')!.getAttribute('src'), friends()!.querySelector<HTMLElement>('.conta-correio-numero')!.style.backgroundImage];
    const first = await setup(news(2));
    expect(art()).toEqual([expect.stringContaining('amigos-escudeiro'), expect.stringContaining('conta-escudeiro')]);
    first.unmount();
    await setup({ ...news(2), progress: on({ worn: { frame: 'moldura-casa', title: null } }) });
    expect(art()).toEqual([expect.stringContaining('amigos-moldura-casa'), expect.stringContaining('conta-moldura-casa')]);
  });

  it.each<[string, AccountOptions]>([
    ['o convidado', { signedIn: false }],
    ['a conta bloqueada', { blocked: true }],
    ['quem está com os amigos desligados no banco', { progress: progressOfLevel9() }],
    ['quem ainda não sabe se estão ligados', { progress: null }],
  ])('%s não o vê, e nada se pergunta', async (_name, options) => {
    const { auth } = await setup({ ...news(2), ...options });
    expect(friends()).toBeNull();
    expect(auth.friends).not.toHaveBeenCalled();
  });

  it('o clique abre a tela sem recarregar', async () => {
    await setup();
    await userEvent.setup().click(friends()!);
    expect(window.location.pathname).toBe('/amigos');
  });

  it('cada volta ao Início pergunta de novo', async () => {
    vi.useFakeTimers();
    const { auth } = await setup(news(1));
    expect(auth.friends).toHaveBeenCalledTimes(1);
    act(() => navigate('/opcoes'));
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    auth.friends.mockResolvedValue({ requests: 3 });
    act(() => navigate('/'));
    await settle();
    vi.useRealTimers();
    expect(auth.friends).toHaveBeenCalledTimes(2);
    expect(friends()).toHaveAccessibleName('Amigos, 3 novidades');
  });

  it('o Tab segue a ordem da tela: os amigos, o correio e a foto', async () => {
    const { container } = await setup();
    const corner = [friends(), screen.getByRole('link', { name: 'Correio' }), screen.getByRole('button', { name: /^Sua conta/ })];
    expect([...container.querySelectorAll('a, button')].filter((each) => corner.includes(each as HTMLElement))).toEqual(corner);
  });
});
