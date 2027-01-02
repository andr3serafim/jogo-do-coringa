// O aviso de um convite para uma partida, no pé das telas de menu (progressão, §7): a pergunta de tempos em tempos, o que aparece e onde.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@coringa/protocol';
import { navigate, showFarewell } from '../../src/app/router.ts';
import { forgetAccept, pendingAccept } from '../../src/model/invite-intent.ts';
import type { News } from '../../src/model/invites.ts';
import { saveSeat } from '../../src/model/storage.ts';
import { InviteWatch } from '../../src/ui/InviteWatch.tsx';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import { Home } from '../../src/ui/screens/Home.tsx';
import { fromDuda, inviteOf, newsOf, sentInvite, uuid } from '../friends-fixtures.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from './account-harness.tsx';
import { fakeApi, info, seat, seriousViolations } from './support.tsx';

const at = (path: string) => void window.history.replaceState(null, '', path);
beforeEach(() => at('/'));
afterEach(() => void vi.useRealTimers());

const settle = async () => {
  await act(async () => {
    await vi.dynamicImportSettled();
    await flush();
  });
};

interface Options extends AccountOptions {
  news?: Partial<News>;
  /** Quem está em cada sala. */
  rooms?: Record<string, string[]>;
  covered?: boolean;
  seated?: string;
}

async function setup({ news = { invites: [inviteOf()] }, rooms = {}, covered = false, seated, ...options }: Options = {}) {
  let now = newsOf(news);
  const fake = fakeAccount({
    progress: progressOfLevel9({ friends: true }),
    friends: { friend_news: () => now, dismiss_invite: () => ({ result: 'OK', news: now }) },
    ...options,
  });
  const api = fakeApi();
  const people: Record<string, string[]> = { K7M2QX: ['Caio'], H7K2QP: ['Duda'], B8N3RY: ['Bia', 'Caio'], ...rooms };
  api.info.mockImplementation((code) =>
    people[code] === undefined ? Promise.reject(new HttpError(404)) : Promise.resolve(info({ code, nicknames: people[code], full: people[code].length > 1 })),
  );
  if (seated !== undefined) saveSeat(fake.store, seated, seat());
  const tree = (cover: boolean) => (
    <MenuThemeProvider store={fake.store}>
      <Home store={fake.store} />
      <InviteWatch api={api} store={fake.store} covered={cover} />
    </MenuThemeProvider>
  );
  const view = render(tree(covered), { wrapper: fake.wrapper });
  await settle();
  const calls = (name: string) => fake.auth.friends.mock.calls.filter(([call]) => call === name).map(([, args]) => args);
  return { ...fake, ...view, api, calls, uncover: () => view.rerender(tree(false)), turn: (next: Partial<News>) => void (now = newsOf(next)) };
}

const notice = () => screen.queryByRole('region', { name: 'Convite para jogar' });
const press = async (name: string) => {
  await userEvent.setup().click(within(notice()!).getByRole('button', { name }));
  await settle();
};

describe('o aviso de um convite', () => {
  it('diz quem chama, a vida e quando, e não pega o foco', async () => {
    const { container } = await setup();
    expect(within(notice()!).getByRole('status')).toHaveTextContent('Caio te desafiou!');
    expect(notice()).toHaveTextContent('300 de vida, agora há pouco');
    expect(within(notice()!).getAllByRole('button').map((each) => each.textContent)).toEqual(['Aceitar', 'Agora não']);
    expect(notice()!.querySelector('[data-moldura="moldura-casa"]')).not.toBeNull();
    expect(notice()!.contains(document.activeElement)).toBe(false);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it.each([
    [4, 'agora há pouco'],
    [6, 'há 6 min'],
    [59, 'há 59 min'],
    [60, 'há 1 h'],
    [23 * 60 + 59, 'há 23 h'],
    // O relógio do aparelho atrasado.
    [-30, 'agora há pouco'],
  ])('de %i minutos atrás: %s', async (minutes, text) => {
    await setup({ news: { invites: [inviteOf({ at: new Date(Date.now() - minutes * 60_000 - 500).toISOString() })] } });
    expect(notice()).toHaveTextContent(`300 de vida, ${text}`);
  });

  it('o mais novo à vista, e os outros contados, com o caminho para a lista', async () => {
    await setup({ news: { invites: [inviteOf(), fromDuda()] } });
    expect(notice()).toHaveTextContent('Caio te desafiou!');
    await userEvent.setup().click(within(notice()!).getByRole('link', { name: 'E mais 1 convite' }));
    expect(window.location.pathname).toBe('/amigos');
    expect(notice()).toBeNull();
  });

  it('com três, "E mais 2 convites"', async () => {
    await setup({ news: { invites: [inviteOf(), fromDuda(), fromDuda({ id: uuid(52) })] } });
    expect(within(notice()!).getByRole('link', { name: 'E mais 2 convites' })).toHaveAttribute('href', '/amigos');
  });

  it('"Agora não" o tira na hora e traz o seguinte; no último, o aviso some', async () => {
    const { calls } = await setup({ news: { invites: [inviteOf(), fromDuda()] } });
    await press('Agora não');
    expect(notice()).toHaveTextContent('Duda te desafiou! 500 de vida, há 6 min');
    expect(within(notice()!).queryByRole('link')).toBeNull();
    await press('Agora não');
    expect(notice()).toBeNull();
    expect(calls('dismiss_invite')).toEqual([{ invite: inviteOf().id }, { invite: fromDuda().id }]);
    expect(window.location.pathname).toBe('/');
  });

  it('a sala que já fechou não aparece nem conta no medalhão', async () => {
    await setup({ news: { requests: 1, invites: [inviteOf(), fromDuda()] }, rooms: { K7M2QX: [] } });
    expect(notice()).toHaveTextContent('Duda te desafiou!');
    expect(screen.getByRole('link', { name: 'Amigos, 2 novidades' })).toHaveTextContent('2');
  });

  it('chega sozinho a quem está parado na tela', async () => {
    vi.useFakeTimers();
    const { turn } = await setup({ news: {} });
    expect(notice()).toBeNull();
    turn({ invites: [inviteOf()] });
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    await settle();
    expect(notice()).toHaveTextContent('Caio te desafiou!');
  });

  it('com a tela parada, a hora anda', async () => {
    vi.useFakeTimers();
    await setup();
    await act(() => vi.advanceTimersByTimeAsync(6 * 60_000));
    expect(notice()).toHaveTextContent('300 de vida, há 6 min');
  });

  it('desfeito por quem mandou, sai na pergunta seguinte', async () => {
    vi.useFakeTimers();
    const { turn } = await setup();
    turn({});
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(notice()).toBeNull();
  });
});

describe('"Aceitar"', () => {
  beforeEach(forgetAccept);
  const forever = () => new Promise<never>(() => undefined);
  const alert = () => within(notice()!).queryByRole('alert');

  it('confere a sala de novo, e só então vai a ela, já aceito', async () => {
    const { api } = await setup();
    const before = window.history.length;
    await press('Aceitar');
    expect(api.info).toHaveBeenCalledTimes(2);
    expect(api.info).toHaveBeenLastCalledWith('K7M2QX');
    expect([window.location.pathname, window.history.length]).toEqual(['/s/K7M2QX', before + 1]);
    expect(pendingAccept('K7M2QX')).toMatchObject({ standing: 'open', invite: { id: inviteOf().id, nickname: 'Caio' } });
    expect(pendingAccept('H7K2QP')).toBeNull();
  });

  it.each<[string, () => Promise<ReturnType<typeof info>>]>([
    ['não existe mais', () => Promise.reject(new HttpError(404))],
    ['encheu', () => Promise.resolve(info({ nicknames: ['Caio', 'Zeca'], full: true }))],
    ['já começou', () => Promise.resolve(info({ nicknames: ['Caio', 'Zeca'], status: 'PLAYING' }))],
    ['tem outra pessoa', () => Promise.resolve(info({ nicknames: ['Zeca'] }))],
  ])('a sala que %s nesse meio-tempo: a tela dela é a de "já fechou"', async (_why, answer) => {
    const { api } = await setup();
    api.info.mockImplementation(answer);
    await press('Aceitar');
    expect(window.location.pathname).toBe('/s/K7M2QX');
    expect(pendingAccept('K7M2QX')).toMatchObject({ standing: 'closed' });
  });

  it('sem resposta do servidor do jogo, diz, fica onde está, e o segundo toque pergunta de novo', async () => {
    const { api, container } = await setup();
    api.info.mockRejectedValueOnce(new TypeError('fetch'));
    await press('Aceitar');
    expect(alert()).toHaveTextContent('Não deu para guardar agora. Tente de novo.');
    expect(window.location.pathname).toBe('/');
    expect(pendingAccept('K7M2QX')).toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
    await press('Aceitar');
    expect(window.location.pathname).toBe('/s/K7M2QX');
  });

  it('enquanto confere, o botão espera; quem foi a outra tela não é puxado', async () => {
    const { api } = await setup();
    let answer: (value: ReturnType<typeof info>) => void = () => undefined;
    api.info.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    await press('Aceitar');
    expect(within(notice()!).getByRole('button', { name: 'Aceitar' })).toBeDisabled();
    act(() => navigate('/opcoes'));
    answer(info({ nicknames: ['Caio'] }));
    await settle();
    expect(window.location.pathname).toBe('/opcoes');
    api.info.mockImplementation(forever);
  });

  it('vindo da Busca, troca a entrada do histórico', async () => {
    at('/buscar');
    await setup();
    const before = window.history.length;
    await press('Aceitar');
    expect([window.location.pathname, window.history.length]).toEqual(['/s/K7M2QX', before]);
  });
});

describe('o amigo que aceitou', () => {
  const accepted = sentInvite({ accepted: true });

  it('vem antes dos convites, e "Entrar na sala" leva a ela e dá o aviso por visto', async () => {
    const { calls } = await setup({ news: { invites: [fromDuda()], mine: [accepted] }, seated: 'B8N3RY' });
    expect(notice()).toHaveTextContent('Caio aceitou o desafio! 300 de vida. A sala está aberta.');
    expect(within(notice()!).getByRole('link')).toHaveAccessibleName('E mais 1 convite');
    await press('Entrar na sala');
    expect(window.location.pathname).toBe('/s/B8N3RY');
    expect(calls('dismiss_invite')).toEqual([{ invite: accepted.id }]);
  });

  it('"Agora não" dá o aviso por visto e fica onde está', async () => {
    const { calls } = await setup({ news: { mine: [accepted] }, seated: 'B8N3RY' });
    await press('Agora não');
    expect([notice(), window.location.pathname]).toEqual([null, '/']);
    expect(calls('dismiss_invite')).toEqual([{ invite: accepted.id }]);
  });

  it('num aparelho sem o assento, nada aparece', async () => {
    await setup({ news: { mine: [accepted] } });
    expect(notice()).toBeNull();
  });
});

describe('onde o aviso não aparece', () => {
  it.each(['/s/K7M2QX', '/treino', '/tutorial', '/partidas/abc123', '/entrar'])('em %s, nada se pergunta; ao sair, sim, e na hora', async (path) => {
    at(path);
    const { calls } = await setup();
    // O Início desta montagem pergunta uma vez; o aviso, nenhuma.
    const before = calls('friend_news').length;
    expect(notice()).toBeNull();
    vi.useFakeTimers();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(calls('friend_news')).toHaveLength(before);
    vi.useRealTimers();
    act(() => navigate('/'));
    await settle();
    expect(notice()).toHaveTextContent('Caio te desafiou!');
  });

  it('na despedida do "Sair do jogo", nada se pergunta; com a volta ao jogo, sim', async () => {
    vi.useFakeTimers();
    showFarewell();
    const { calls } = await setup();
    const before = calls('friend_news').length;
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(calls('friend_news')).toHaveLength(before);
    vi.useRealTimers();
    act(() => navigate('/'));
    await settle();
    expect(notice()).toHaveTextContent('Caio te desafiou!');
  });

  it('em /amigos, que tem o painel dele, só a pergunta segue', async () => {
    at('/amigos');
    vi.useFakeTimers();
    const { calls } = await setup();
    expect(notice()).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(calls('friend_news')).toHaveLength(2);
  });

  it.each(['/jogar', '/buscar', '/treinar', '/opcoes', '/jornada', '/colecao', '/loja', '/correio', '/amigos/adicionar', '/privacidade'])('em %s, aparece', async (path) => {
    at(path);
    await setup();
    expect(notice()).not.toBeNull();
  });

  it('vindo da Busca, entrar na sala troca a entrada do histórico: o Voltar não cai na fila', async () => {
    at('/buscar');
    await setup({ news: { mine: [sentInvite({ accepted: true })] }, seated: 'B8N3RY' });
    const before = window.history.length;
    await press('Entrar na sala');
    expect([window.location.pathname, window.history.length]).toEqual(['/s/B8N3RY', before]);
  });

  it('com a abertura do jogo por cima, espera ela acabar', async () => {
    const { uncover } = await setup({ covered: true });
    expect(notice()).toBeNull();
    uncover();
    await settle();
    expect(notice()).not.toBeNull();
  });

  it.each<[string, AccountOptions]>([
    ['o convidado', { signedIn: false }],
    ['a conta bloqueada', { blocked: true }],
    ['quem está com os amigos desligados no banco', { progress: progressOfLevel9() }],
  ])('%s: nada se pergunta', async (_name, options) => {
    const { auth } = await setup(options);
    expect(notice()).toBeNull();
    expect(auth.friends).not.toHaveBeenCalled();
  });

  it('numa tela que não pergunta pelo nível, o aviso pergunta ele mesmo se os amigos estão ligados', async () => {
    at('/privacidade');
    const fake = fakeAccount({ progress: progressOfLevel9({ friends: true }), friends: { friend_news: newsOf({ invites: [inviteOf()] }) } });
    const api = fakeApi();
    api.info.mockResolvedValue(info({ code: 'K7M2QX', nicknames: ['Caio'] }));
    render(<InviteWatch api={api} store={fake.store} covered={false} />, { wrapper: fake.wrapper });
    await settle();
    expect(fake.auth.progress).toHaveBeenCalledTimes(1);
    expect(notice()).not.toBeNull();
  });
});
