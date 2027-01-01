// Jogar online (`/jogar`, spec 2026-11-18-menus-folheto-design.md §2): os formulários de criar e entrar que eram do Início, com as mesmas
// garantias (os casos vieram do `home.test.tsx`).
import { HttpError } from '@coringa/protocol';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mailOf } from '../../src/app/mail.ts';
import { progressOf } from '../../src/app/progress.ts';
import { comebackOf, forgetChallenge, requestChallenge } from '../../src/model/challenge-intent.ts';
import { forgetIntent, takeFresh } from '../../src/model/queue-intent.ts';
import { DEFAULT_PREFS, loadNickname, loadSeat, savePrefs, saveTutorialState } from '../../src/model/storage.ts';
import { PlayOnline } from '../../src/ui/screens/PlayOnline.tsx';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount } from './account-harness.tsx';
import { CODE, created, fakeApi, memoryStore, seriousViolations, TOKEN } from './support.tsx';

beforeEach(() => {
  window.history.replaceState(null, '', '/jogar');
  forgetIntent();
  forgetChallenge();
});

function setup() {
  const api = fakeApi();
  const store = memoryStore();
  const user = userEvent.setup();
  const view = render(<PlayOnline api={api} store={store} />);
  return { api, store, user, ...view };
}

/** Preenche o campo de uma vez (`paste`), o que também serve para emoji. */
async function fill(user: ReturnType<typeof userEvent.setup>, label: string | RegExp, text: string) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  if (text !== '') {
    await user.click(field);
    await user.paste(text);
  }
}

// A busca de oponente (spec 2026-12-22-busca-casual §2.1).
describe('jogar online: buscar oponente', () => {
  it('o apelido vem antes dos painéis, um só para a busca e a criação', () => {
    setup();
    const field = screen.getByLabelText('Seu apelido');
    for (const name of ['Buscar oponente', 'Jogar com um amigo', 'Entrar numa sala']) {
      const panel = screen.getByRole('region', { name });
      expect(panel).not.toContainElement(field);
      expect(field.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    }
  });

  it('com apelido: guarda, marca a busca como nova e vai para a espera', async () => {
    const { store, user } = setup();
    await fill(user, 'Seu apelido', '  Duda ');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(window.location.pathname).toBe('/buscar');
    expect(loadNickname(store)).toBe('Duda');
    expect(takeFresh()).toBe(true);
  });

  it('o Enter no apelido busca, a ação principal', async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText('Seu apelido'), 'Duda{Enter}');
    expect(window.location.pathname).toBe('/buscar');
  });

  it('sem apelido: erro no campo, que recebe o foco, e não sai da tela', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Apelido inválido');
    expect(screen.getByLabelText('Seu apelido')).toHaveFocus();
    expect(window.location.pathname).toBe('/jogar');
    expect(takeFresh()).toBe(false);
  });

  it('avisa que o país e o estado aparecem para o oponente', () => {
    setup();
    expect(within(screen.getByRole('region', { name: 'Buscar oponente' })).getByText('Seu país e estado aparecem para o oponente.')).toBeVisible();
  });

  it('quem ainda não fez nem pulou o tutorial vê o convite; quem já fez, não', async () => {
    const { user, unmount } = setup();
    await user.click(screen.getByRole('link', { name: 'Primeira vez? Aprenda jogando' }));
    expect(window.location.pathname).toBe('/tutorial');
    unmount();

    const store = memoryStore();
    saveTutorialState(store, 'skipped');
    render(<PlayOnline api={fakeApi()} store={store} />);
    expect(screen.queryByRole('link', { name: /Primeira vez/ })).toBeNull();
  });
});

describe('jogar online: criar sala', () => {
  it('cria com o apelido, guarda o token e vai para a sala', async () => {
    const { api, store, user } = setup();
    await fill(user, 'Seu apelido', 'Duda');
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));

    // Sem mexer na vida inicial, vai a do convite (300).
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Duda', 300, undefined, true);
    expect(window.location.pathname).toBe(`/s/${CODE}`);
    // Sem apelido guardado nem tutorial, é a primeira partida: a mesa vem com as dicas.
    expect(loadSeat(store, CODE)).toEqual({ token: TOKEN, playerId: 'p1', nickname: 'Duda', owner: null, guided: true });
    expect(loadNickname(store)).toBe('Duda');
  });

  it('a vida inicial: 300 vem marcada para jogar com um amigo, e a escolhida vai junto na criação', async () => {
    const { api, user } = setup();
    const group = screen.getByRole('group', { name: 'Vida inicial' });
    expect(within(group).getByRole('radio', { name: '300 · padrão' })).toBeChecked();
    expect(within(group).getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual(['300', '500', '800']);
    await user.click(within(group).getByRole('radio', { name: '800' }));
    await fill(user, 'Seu apelido', 'Duda');
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Duda', 800, undefined, true);
  });

  it('a aparência (decks e raças, fatia 3): com a preferência fora do padrão, ela vai junto na criação', async () => {
    const api = fakeApi();
    const store = memoryStore();
    savePrefs(store, { ...DEFAULT_PREFS, look: { deck: 'bestiario', race: 'egipcio' } });
    const user = userEvent.setup();
    render(<PlayOnline api={api} store={store} />);
    await fill(user, 'Seu apelido', 'Duda');
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Duda', 300, { deck: 'bestiario', race: 'egipcio' }, true);
  });

  it('com a aparência no Cordel (o padrão) guardada, a criação é a de sempre (sem aparência)', async () => {
    const api = fakeApi();
    const store = memoryStore();
    savePrefs(store, { ...DEFAULT_PREFS, look: { deck: 'cordel', race: 'bufao' } });
    const user = userEvent.setup();
    render(<PlayOnline api={api} store={store} />);
    await fill(user, 'Seu apelido', 'Duda');
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Duda', 300, undefined, true);
  });

  it('lembra o apelido da última vez', () => {
    const store = memoryStore();
    store.set('coringa:apelido', 'Bia');
    render(<PlayOnline api={fakeApi()} store={store} />);
    expect(screen.getByLabelText('Seu apelido')).toHaveValue('Bia');
  });

  // Review Focus 3: nada de chamada ao servidor com apelido que o servidor recusaria.
  it.each([
    ['só espaços', '   '],
    ['vazio', ''],
    ['21 emojis', '😀'.repeat(21)],
    ['21 letras', 'a'.repeat(21)],
  ])('apelido inválido (%s): erro no campo e nenhuma chamada', async (_name, nickname) => {
    const { api, store, user } = setup();
    await fill(user, 'Seu apelido', nickname);
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Apelido inválido');
    expect(screen.getByLabelText('Seu apelido')).toHaveAttribute('aria-invalid', 'true');
    expect(api.create).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe('/jogar');
    expect(loadSeat(store, CODE)).toBeNull();
  });

  it('aceita 20 emojis, o limite', async () => {
    const { api, user } = setup();
    await fill(user, 'Seu apelido', '😀'.repeat(20));
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(api.create).toHaveBeenCalledOnce();
  });

  it('400 do servidor vira erro no campo', async () => {
    const { api, user } = setup();
    api.create.mockRejectedValue(new HttpError(400));
    await fill(user, 'Seu apelido', 'Duda');
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Apelido inválido');
    expect(screen.getByRole('button', { name: 'Criar sala' })).toBeEnabled();
  });

  it('429 pede para esperar um minuto', async () => {
    const { api, user } = setup();
    api.create.mockRejectedValue(new HttpError(429));
    await fill(user, 'Seu apelido', 'Duda');
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas; espere um minuto');
  });

  it('falha de rede avisa e deixa tentar de novo', async () => {
    const { api, user } = setup();
    api.create.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(created());
    await fill(user, 'Seu apelido', 'Duda');
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão');

    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(api.create).toHaveBeenCalledTimes(2);
    expect(window.location.pathname).toBe(`/s/${CODE}`);
  });

  it('erro 500 do servidor tem texto próprio', async () => {
    const { api, user } = setup();
    api.create.mockRejectedValue(new HttpError(500));
    await fill(user, 'Seu apelido', 'Duda');
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para criar a sala');
  });
});

// "Desafiar um amigo", no fim da partida (spec 2026-12-28-convite-amigo §3.6).
describe('jogar online: o desafio pedido no fim de uma partida', () => {
  function challenge({ nickname = 'Bia', comeback = null, api = fakeApi() }: { nickname?: string; comeback?: number | null; api?: ReturnType<typeof fakeApi> } = {}) {
    const store = memoryStore();
    if (nickname !== '') store.set('coringa:apelido', nickname);
    requestChallenge({ comeback });
    const user = userEvent.setup();
    const show = () => render(<PlayOnline api={api} store={store} />, { wrapper: StrictMode });
    return { api, store, user, show, ...show() };
  }

  it('com apelido, a sala nasce sozinha, uma só, com 300 de vida, e o Voltar não passa por Jogar online', async () => {
    const entries = window.history.length;
    const { api, store } = challenge({ comeback: 47 });
    expect(screen.getByRole('status')).toHaveTextContent('Criando a sala…');
    expect(screen.queryByLabelText('Seu apelido')).toBeNull();
    await waitFor(() => expect(window.location.pathname).toBe(`/s/${CODE}`));
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Bia', 300);
    expect(loadSeat(store, CODE)).toMatchObject({ token: TOKEN, nickname: 'Bia' });
    expect(window.history.length).toBe(entries);
    // O convite daquela sala conta a virada; o de outra, não.
    expect(comebackOf(CODE)).toBe(47);
    expect(comebackOf('ZZZ999')).toBeNull();
  });

  it('vale para uma visita: quem volta a Jogar online encontra a tela de sempre', async () => {
    const { api, unmount, show } = challenge();
    await waitFor(() => expect(window.location.pathname).toBe(`/s/${CODE}`));
    unmount();
    show();
    expect(screen.getByLabelText('Seu apelido')).toHaveValue('Bia');
    expect(screen.queryByRole('status')).toBeNull();
    expect(api.create).toHaveBeenCalledTimes(1);
  });

  it('sem apelido, o campo recebe o foco, o painel do amigo vem primeiro, e o Enter cria a sala', async () => {
    const { api, container, user } = challenge({ nickname: '', comeback: 12 });
    const field = screen.getByLabelText('Seu apelido');
    expect(field).toHaveFocus();
    expect(api.create).not.toHaveBeenCalled();
    const [friend, search] = ['Jogar com um amigo', 'Buscar oponente'].map((name) => screen.getByRole('region', { name }));
    expect(friend!.compareDocumentPosition(search!) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(await seriousViolations(container)).toEqual([]);
    await user.keyboard('Duda{Enter}');
    await waitFor(() => expect(window.location.pathname).toBe(`/s/${CODE}`));
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Duda', 300);
    expect(comebackOf(CODE)).toBe(12);
  });

  it('se a sala não nasce, os formulários aparecem com o motivo, e "Criar sala" tenta de novo', async () => {
    const api = fakeApi();
    api.create.mockRejectedValueOnce(new HttpError(429));
    const { user } = challenge({ api });
    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas; espere um minuto');
    expect(screen.getByLabelText('Seu apelido')).toHaveValue('Bia');
    expect(screen.getByLabelText('Seu apelido')).not.toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    await waitFor(() => expect(window.location.pathname).toBe(`/s/${CODE}`));
    expect(api.create).toHaveBeenCalledTimes(2);
  });

  it('o apelido recusado mostra o campo com o motivo, e o foco vai para ele', async () => {
    const api = fakeApi();
    api.create.mockRejectedValueOnce(new HttpError(400));
    challenge({ api });
    expect(await screen.findByRole('alert')).toHaveTextContent('Apelido inválido');
    // O foco vem num efeito, logo depois de o aviso entrar na tela: com a máquina ocupada, o teste chegava antes dele.
    await waitFor(() => expect(screen.getByLabelText('Seu apelido')).toHaveFocus());
  });

  it('quem sai antes de a sala nascer não é puxado para ela', async () => {
    const api = fakeApi();
    let born: (room: ReturnType<typeof created>) => void = () => undefined;
    api.create.mockReturnValueOnce(new Promise((resolve) => (born = resolve)));
    const { user, unmount } = challenge({ api });
    await waitFor(() => expect(api.create).toHaveBeenCalled());
    await user.click(screen.getByRole('link', { name: /Início/ }));
    unmount();
    await act(async () => born(created()));
    expect(window.location.pathname).toBe('/');
  });
});

// O apelido de quem está na conta é só dele (progressão, §7): a reserva vem antes de buscar ou criar.
describe('jogar online: o apelido da conta', () => {
  const refusal = (code: string, extra: object = {}) => new HttpError(code === 'BLOCKED' ? 400 : 409, undefined, { code, ...extra });

  async function signedIn({ nickname = 'Bia' as string | null } = {}) {
    const account = fakeAccount({ data: { apelido: 'Bia' }, progress: progressOfLevel9({ nickname }) });
    await progressOf(account.controller).refresh();
    const claim = vi.fn((wanted: string) => Promise.resolve({ nickname: wanted }));
    const api = { ...fakeApi(), claim };
    const user = userEvent.setup();
    const show = () => render(<PlayOnline api={api} store={account.store} />, { wrapper: account.wrapper });
    return { ...account, api, claim, user, show, ...show() };
  }
  const field = () => screen.getByLabelText('Seu apelido');
  const search = () => screen.getByRole('button', { name: 'Buscar' });
  const create = () => screen.getByRole('button', { name: 'Criar sala' });

  it('o que já é da conta joga sem perguntar', async () => {
    const { claim, user } = await signedIn();
    expect(field()).toHaveValue('Bia');
    await user.click(search());
    expect(window.location.pathname).toBe('/buscar');
    expect(claim).not.toHaveBeenCalled();
  });

  it('o novo é reservado antes de criar, e a cópia da conta acompanha', async () => {
    const { api, auth, claim, store, user } = await signedIn();
    await fill(user, 'Seu apelido', 'Bia Souza');
    await user.click(create());
    expect(claim).toHaveBeenCalledExactlyOnceWith('Bia Souza');
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Bia Souza', 300);
    expect(claim.mock.invocationCallOrder[0]).toBeLessThan(api.create.mock.invocationCallOrder[0]!);
    expect(auth.updateData).toHaveBeenCalledWith({ apelido: 'Bia Souza' });
    expect(loadSeat(store, CODE)).toMatchObject({ nickname: 'Bia Souza', owner: 'u1' });
  });

  it('a conta ainda sem apelido no banco reserva o que já usava', async () => {
    const { claim, user } = await signedIn({ nickname: null });
    await user.click(search());
    expect(claim).toHaveBeenCalledExactlyOnceWith('Bia');
    expect(window.location.pathname).toBe('/buscar');
  });

  it.each([
    ['TAKEN', refusal('TAKEN'), 'Esse apelido já tem dono. Escolha outro.'],
    ['TOO_SOON', refusal('TOO_SOON', { until: '2027-01-25T15:00:00+00:00' }), 'Você trocou de apelido há pouco. A próxima troca abre em 25 de janeiro.'],
    ['BLOCKED', refusal('BLOCKED'), 'Esse apelido não pode. Escolha outro.'],
  ])('recusado (%s): o motivo no campo, com o foco, e nada é criado nem buscado', async (_code, error, text) => {
    const { api, claim, user } = await signedIn();
    claim.mockRejectedValue(error);
    await fill(user, 'Seu apelido', 'Coringa');
    for (const button of [create, search]) {
      await user.click(button());
      expect(await screen.findByRole('alert')).toHaveTextContent(text);
      expect(field()).toHaveFocus();
      expect(field()).toHaveValue('Coringa');
      expect(button()).toBeEnabled();
    }
    expect(api.create).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe('/jogar');
    expect(takeFresh()).toBe(false);
  });

  it('banco fora: o campo volta ao apelido da conta e a tela avisa; o próximo toque joga com ele', async () => {
    const { container, claim, user } = await signedIn();
    claim.mockRejectedValue(new HttpError(503));
    await fill(user, 'Seu apelido', 'Bia Souza');
    await user.click(search());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não deu para guardar o apelido novo agora. Você joga como Bia, e pode tentar de novo depois.',
    );
    expect(field()).toHaveValue('Bia');
    expect(window.location.pathname).toBe('/jogar');
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(search());
    expect(window.location.pathname).toBe('/buscar');
    expect(claim).toHaveBeenCalledOnce();
  });

  describe('a conta bloqueada', () => {
    const blocked = () => new HttpError(403, undefined, { code: 'ACCOUNT_BLOCKED' });
    const notice = () => screen.findByRole('region', { name: 'Sua conta está bloqueada' });

    it.each<[string, (fake: Awaited<ReturnType<typeof signedIn>>) => Promise<void>]>([
      ['ao criar a sala', async ({ api, user }) => {
        api.create.mockRejectedValue(blocked());
        await user.click(create());
      }],
      ['ao reservar o apelido, mesmo com outro já confirmado', async ({ claim, user }) => {
        claim.mockRejectedValue(blocked());
        await fill(user, 'Seu apelido', 'Bia Souza');
        await user.click(search());
      }],
    ])('%s: o aviso no lugar dos formulários, com o treino, e o Início já sabe', async (_when, attempt) => {
      const fake = await signedIn();
      await attempt(fake);
      expect(await notice()).toHaveTextContent('Você ainda pode treinar. Para falar com a gente, use o contato em Privacidade.');
      expect(screen.getByRole('link', { name: 'Privacidade' })).toHaveAttribute('href', '/privacidade');
      expect(screen.queryByRole('button')).toBeNull();
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(window.location.pathname).toBe('/jogar');
      expect(loadSeat(fake.store, CODE)).toBeNull();
      expect(takeFresh()).toBe(false);
      expect(mailOf(fake.controller).getSnapshot().blocked).toBe(true);
      expect(await seriousViolations(fake.container)).toEqual([]);
      await fake.user.click(screen.getByRole('link', { name: 'Treinar' }));
      expect(window.location.pathname).toBe('/treinar');
    });

    it('desbloqueada com a aba aberta: o que se sabia dela não esconde os formulários, e a sala sai', async () => {
      const { api, controller, user } = await signedIn();
      act(() => mailOf(controller).noteBlock(true));
      await user.click(create());
      expect(api.create).toHaveBeenCalledOnce();
      expect(window.location.pathname).toBe(`/s/${CODE}`);
    });
  });

  it('banco fora e nenhum apelido confirmado: joga com o digitado, sem dizer que é dele', async () => {
    const { api, claim, user } = await signedIn({ nickname: null });
    claim.mockRejectedValue(new TypeError('Failed to fetch'));
    await fill(user, 'Seu apelido', 'Bia Souza');
    await user.click(create());
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Bia Souza', 300);
    expect(screen.queryByText(/só seu/)).toBeNull();
  });

  it('a reserva que dá certo depois do aviso vale: o campo mostra o novo, o aviso sai, e joga-se com ele sem pedir outra vez', async () => {
    const { claim, user } = await signedIn();
    let answer: (value: { nickname: string }) => void = () => undefined;
    claim.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await fill(user, 'Seu apelido', 'Bia Souza');
    await user.click(search());
    expect(await screen.findByRole('alert', {}, { timeout: 3_000 })).toHaveTextContent('Você joga como Bia,');
    expect(field()).toHaveValue('Bia');
    answer({ nickname: 'Bia Souza' });
    await waitFor(() => expect(field()).toHaveValue('Bia Souza'));
    expect(screen.queryByRole('alert')).toBeNull();
    await user.click(search());
    expect(window.location.pathname).toBe('/buscar');
    expect(claim).toHaveBeenCalledOnce();
  });

  it('quem sai da tela durante a espera não é puxado para a busca, e a cópia da conta acompanha a reserva', async () => {
    const { auth, claim, unmount, user } = await signedIn();
    let answer: (value: { nickname: string }) => void = () => undefined;
    claim.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await fill(user, 'Seu apelido', 'Bia Souza');
    await user.click(search());
    expect(search()).toBeDisabled();
    unmount();
    window.history.replaceState(null, '', '/');
    answer({ nickname: 'Bia Souza' });
    await waitFor(() => expect(auth.updateData).toHaveBeenCalledWith({ apelido: 'Bia Souza' }));
    expect(window.location.pathname).toBe('/');
    expect(takeFresh()).toBe(false);
  });

  it('avisa antes de trocar que a troca é rara, e na volta diz que o apelido é da pessoa', async () => {
    const { show, unmount, user } = await signedIn();
    expect(field()).toHaveAccessibleDescription('De 1 a 20 caracteres.');
    await fill(user, 'Seu apelido', 'Bia Souza');
    expect(field()).toHaveAccessibleDescription('De 1 a 20 caracteres. Troca só a cada 30 dias.');
    await user.click(search());
    unmount();
    show();
    expect(field()).toHaveValue('Bia Souza');
    expect(field()).toHaveAccessibleDescription('De 1 a 20 caracteres.');
    expect(screen.getByText('Esse apelido agora é só seu.')).toBeVisible();
  });

  it('quem abre a tela direto também fica sabendo qual é o apelido da conta', async () => {
    const account = fakeAccount({ data: { apelido: 'Antiga' }, progress: progressOfLevel9() });
    const claim = vi.fn((wanted: string) => Promise.resolve({ nickname: wanted }));
    const user = userEvent.setup();
    render(<PlayOnline api={{ ...fakeApi(), claim }} store={account.store} />, { wrapper: account.wrapper });
    expect(field()).toHaveValue('Antiga');
    await waitFor(() => expect(field()).toHaveValue('Bia'));
    await user.click(search());
    expect(claim).not.toHaveBeenCalled();
    expect(account.auth.updateData).toHaveBeenCalledWith({ apelido: 'Bia' });
  });

  it('quem toca antes de a tela saber qual é o apelido da conta joga com ele, e não troca nada', async () => {
    const account = fakeAccount({ data: { apelido: 'Antiga' } });
    let answer: (value: unknown) => void = () => undefined;
    account.auth.progress.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const claim = vi.fn((wanted: string) => Promise.resolve({ nickname: wanted }));
    const api = { ...fakeApi(), claim };
    const user = userEvent.setup();
    render(<PlayOnline api={api} store={account.store} />, { wrapper: account.wrapper });
    await user.click(create());
    expect(api.create).not.toHaveBeenCalled();
    answer(progressOfLevel9());
    await waitFor(() => expect(api.create).toHaveBeenCalledExactlyOnceWith('Bia', 300));
    expect(claim).not.toHaveBeenCalled();
  });

  it('o convidado segue com o apelido livre', async () => {
    const claim = vi.fn((wanted: string) => Promise.resolve({ nickname: wanted }));
    const user = userEvent.setup();
    render(<PlayOnline api={{ ...fakeApi(), claim }} store={memoryStore()} />);
    await fill(user, 'Seu apelido', 'Duda');
    await user.click(search());
    expect(window.location.pathname).toBe('/buscar');
    expect(claim).not.toHaveBeenCalled();
  });
});

describe('jogar online: entrar com código ou link', () => {
  // Review Focus 2: o link inteiro, com espaços e minúsculas, vira o código normalizado.
  it('link com espaços e minúsculas navega para /s/CÓDIGO', async () => {
    const { user } = setup();
    await fill(user, 'Código ou link da sala', '  https://x.dev/s/7kq2md ');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(window.location.pathname).toBe('/s/7KQ2MD');
  });

  it('o código sozinho, em minúsculas, também serve', async () => {
    const { user } = setup();
    await fill(user, 'Código ou link da sala', ' 7kq2md');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(window.location.pathname).toBe('/s/7KQ2MD');
  });

  it.each([
    ['vazio', ''],
    ['lixo', 'oi'],
    ['código com 0', '7KQ2M0'],
    ['só o site', 'https://x.dev/'],
  ])('entrada inválida (%s): erro no campo, sem navegar', async (_name, text) => {
    const { user } = setup();
    await fill(user, 'Código ou link da sala', text);
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Digite o código');
    expect(window.location.pathname).toBe('/jogar');
  });
});


describe('jogar online: a lista de amigos', () => {
  const link = () => screen.queryByRole('link', { name: 'Escolher na sua lista de amigos' });

  async function withFriends(friends: boolean) {
    const fake = fakeAccount({ progress: progressOfLevel9({ friends }) });
    render(<PlayOnline api={fakeApi()} store={fake.store} />, { wrapper: fake.wrapper });
    await act(() => progressOf(fake.controller).refresh());
  }

  it('com os amigos ligados, o caminho para ela vem depois de "Criar sala"', async () => {
    await withFriends(true);
    expect(link()).toHaveAttribute('href', '/amigos');
    expect(link()!.previousElementSibling).toBe(screen.getByRole('button', { name: 'Criar sala' }));
  });

  it('com eles desligados, e para o convidado, não há caminho', async () => {
    await withFriends(false);
    expect(link()).toBeNull();
    cleanup();
    setup();
    expect(link()).toBeNull();
  });
});

describe('jogar online: título e acessibilidade', () => {
  it('o título com o foco, o Início, os campos com rótulo e de 16 px', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1, name: 'Jogar online' })).toHaveFocus();
    expect(screen.getByRole('link', { name: 'Início' })).toHaveAttribute('href', '/');
    for (const field of screen.getAllByRole('textbox')) expect(field).toHaveClass('text-base');
  });

  it('axe: sem violações sérias nem críticas', async () => {
    const { container } = setup();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('axe: sem violações com os erros dos campos à mostra', async () => {
    const { container, user } = setup();
    await fill(user, 'Seu apelido', '');
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(await seriousViolations(container)).toEqual([]);
  });
});
