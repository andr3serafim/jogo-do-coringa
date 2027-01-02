// A tela cheia (spec 2027-01-01-tela-cheia): a pergunta no toque que começa cada partida, o ícone do trilho e a opção dos menus. O jsdom não tem
// tela cheia: a daqui é falsa, e os outros testes correm como num iPhone, sem nada disto.
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/app/App.tsx';
import { navigate } from '../../src/app/router.ts';
import type { ClockFace } from '../../src/model/clock.ts';
import { safeStore, saveSeat } from '../../src/model/storage.ts';
import { useBeforeMatch } from '../../src/ui/fullscreen/fullscreen-context.ts';
import { FullscreenGate } from '../../src/ui/fullscreen/FullscreenGate.tsx';
import { InviteWatch } from '../../src/ui/InviteWatch.tsx';
import { CenterBand, type CenterBandProps } from '../../src/ui/table/CenterBand.tsx';
import { inviteOf, newsOf } from '../friends-fixtures.ts';
import { scenarioAt, stateMessage } from '../fixtures.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount, flush } from './account-harness.tsx';
import { CODE, fakeApi, fakeQueue, info, memoryStore, roomMessage, seat, seriousViolations } from './support.tsx';

vi.mock('../../src/app/supabase.ts', () => ({ loadAuth: () => Promise.reject(new Error('sem conta')) }));

const KEY = 'coringa:tela-cheia';
const asked = () => screen.queryByRole('dialog', { name: 'Jogar em tela cheia?' });
const table = () => screen.queryByRole('main', { name: 'Mesa' });
const stored = () => window.localStorage.getItem(KEY);

/** O pedido e a saída, com o estado e o aviso do navegador. */
const request = vi.fn<(options?: FullscreenOptions) => Promise<void>>();
const turn = (on: boolean) =>
  act(() => {
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: on ? document.documentElement : null });
    document.dispatchEvent(new Event('fullscreenchange'));
  });

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
  request.mockReset().mockImplementation(async () => void Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: document.documentElement }));
  Object.defineProperty(document.documentElement, 'requestFullscreen', { configurable: true, value: request });
  Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: vi.fn(async () => turn(false)) });
});

afterEach(() => {
  for (const name of ['fullscreenEnabled', 'fullscreenElement', 'exitFullscreen']) Reflect.deleteProperty(document, name);
  Reflect.deleteProperty(document.documentElement, 'requestFullscreen');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const settle = () =>
  act(async () => {
    await vi.dynamicImportSettled();
    await flush();
  });
const press = async (name: string | RegExp, role: 'button' | 'link' = 'button') => {
  await userEvent.setup().click(await screen.findByRole(role, { name }));
  await settle();
};

/** O jogo inteiro, aberto num endereço. */
async function open(path: string, { api = fakeApi(), queue = fakeQueue() } = {}) {
  window.history.replaceState(null, '', path);
  const view = render(<App api={api} queue={queue} />);
  await settle();
  return { ...view, api, queue };
}

const SEATS = [
  { playerId: 'p1', nickname: 'Duda', connected: true, ready: false, wantsRematch: false },
  { playerId: 'p2', nickname: 'Bia', connected: true, ready: true, wantsRematch: false },
] as const;
const lobby = (extra: Parameters<typeof roomMessage>[0] = {}) => roomMessage({ seats: [...SEATS], ...extra });

/** Quem convidou, na sala, com o amigo já pronto: falta o toque que larga a partida. */
async function host() {
  saveSeat(safeStore(window.localStorage).store, CODE, seat());
  const opened = await open(`/s/${CODE}`);
  const connection = opened.api.connections.at(-1)!;
  act(() => connection.emitRoom(lobby()));
  const ready = () => connection.calls.filter((call) => call.startsWith('ready'));
  return { ...opened, connection, ready };
}

describe('a pergunta vem antes da partida: nada começa com ela aberta', () => {
  it('treino: a mesa, e com ela o sorteio da iniciativa, só nasce depois da resposta', async () => {
    await open('/treino');
    await press(/^Médio/);
    expect(asked()).toBeInTheDocument();
    expect(table()).toBeNull();
    expect(document.querySelector('[data-sorteio]')).toBeNull();
    await press('Agora não');
    expect(asked()).toBeNull();
    expect(table()).toBeInTheDocument();
    expect(document.querySelector('[data-sorteio]')).not.toBeNull();
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    ['/treinar', /^Aprender jogando/],
    ['/jogar', /^Primeira vez/],
  ])('tutorial, por %s', async (path, name) => {
    await open(path);
    await press(name, 'link');
    expect(asked()).toBeInTheDocument();
    expect(window.location.pathname).toBe(path);
    await press('Sim');
    expect(window.location.pathname).toBe('/tutorial');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('busca: a entrada na fila espera a resposta', async () => {
    window.localStorage.setItem('coringa:apelido', 'Duda');
    const { queue } = await open('/jogar');
    await press('Buscar');
    expect(asked()).toBeInTheDocument();
    expect(window.location.pathname).toBe('/jogar');
    expect(queue.sockets).toHaveLength(0);
    await press('Sim');
    expect(window.location.pathname).toBe('/buscar');
    expect(queue.sockets).toHaveLength(1);
  });

  it('busca sem apelido: o campo diz o que falta, sem pergunta', async () => {
    await open('/jogar');
    await press('Buscar');
    expect(asked()).toBeNull();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('buscar de novo: só volta à fila com a resposta', async () => {
    window.localStorage.setItem('coringa:apelido', 'Duda');
    const { queue } = await open('/buscar');
    act(() => queue.last().onopen?.());
    act(() => queue.last().receive({ t: 'ended', reason: 'TIMEOUT' }));
    await press('Buscar de novo');
    expect(asked()).toBeInTheDocument();
    expect(queue.sockets).toHaveLength(1);
    await press('Agora não');
    expect(queue.sockets).toHaveLength(2);
  });

  it('sala, quem convidou: o pronto espera a resposta, então a partida não larga com a pergunta aberta', async () => {
    const { ready } = await host();
    await press('Estou pronto');
    expect(asked()).toBeInTheDocument();
    expect(ready()).toEqual([]);
    await press('Sim');
    expect(ready()).toEqual(['ready:true']);
  });

  it('sala: se o amigo saiu com a pergunta aberta, o pronto não vai', async () => {
    const { ready, connection } = await host();
    await press('Estou pronto');
    act(() => connection.emitRoom(lobby({ seats: [SEATS[0]] })));
    await press('Sim');
    expect(ready()).toEqual([]);
  });

  it('sala: uma pergunta por partida, e desmarcar o pronto não pergunta', async () => {
    const { ready, connection } = await host();
    await press('Estou pronto');
    await press('Agora não');
    act(() => connection.emitRoom(lobby({ seats: [{ ...SEATS[0], ready: true }, { ...SEATS[1], ready: false }] })));
    await press('Estou pronto');
    expect(asked()).toBeNull();
    act(() => connection.emitRoom(lobby()));
    await press('Estou pronto');
    expect(asked()).toBeNull();
    expect(ready()).toEqual(['ready:true', 'ready:false', 'ready:true']);
  });

  it('link de um amigo: aceitar, que já marca o pronto, espera a resposta, e a sala não pergunta de novo', async () => {
    window.localStorage.setItem('coringa:apelido', 'Bia');
    const { api } = await open(`/s/${CODE}`);
    await press('Aceitar o desafio');
    expect(asked()).toBeInTheDocument();
    expect(api.join).not.toHaveBeenCalled();
    expect(api.connect).not.toHaveBeenCalled();
    await press('Agora não');
    expect(api.join).toHaveBeenCalledTimes(1);
    const connection = api.connections.at(-1)!;
    act(() => connection.emitRoom(lobby()));
    expect(connection.calls).toContain('ready:true');
    connection.playerId = 'p2';
    act(() => connection.emitRoom(lobby({ seats: [SEATS[0], { ...SEATS[1], ready: false }] })));
    await press('Estou pronto');
    expect(asked()).toBeNull();
  });

  it('sala vazia: quem entra não é perguntado ainda', async () => {
    const api = fakeApi();
    api.info.mockResolvedValue(info({ nicknames: [] }));
    window.localStorage.setItem('coringa:apelido', 'Bia');
    await open(`/s/${CODE}`, { api });
    await press('Entrar');
    expect(asked()).toBeNull();
    expect(api.join).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['/opcoes', true],
    // Quem está na fila já respondeu, e o relógio dela corre.
    ['/buscar', false],
  ])('desafio de um amigo, em %s: pergunta antes da ida à sala? %s', async (path, asks) => {
    const news = newsOf({ invites: [inviteOf()] });
    const fake = fakeAccount({ progress: progressOfLevel9({ friends: true }), friends: { friend_news: () => news } });
    const api = fakeApi();
    api.info.mockImplementation((code) => Promise.resolve(info({ code, nicknames: ['Caio'] })));
    window.history.replaceState(null, '', path);
    render(
      <FullscreenGate store={fake.store}>
        <InviteWatch api={api} store={fake.store} covered={false} />
      </FullscreenGate>,
      { wrapper: fake.wrapper },
    );
    await settle();
    await press('Aceitar');
    if (asks) {
      expect(asked()).toBeInTheDocument();
      expect(window.location.pathname).toBe(path);
      await press('Sim');
    }
    expect(asked()).toBeNull();
    expect(window.location.pathname).toBe(`/s/${inviteOf().room}`);
  });

  it('fim de uma partida da busca: "Buscar outro oponente" pergunta; a revanche, não', async () => {
    window.localStorage.setItem('coringa:apelido', 'Duda');
    const { connection } = await host();
    const result = { kind: 'WIN', winner: 'p1', reason: 'HP' } as const;
    act(() => {
      connection.emitRoom(lobby({ status: 'FINISHED', origin: 'QUEUE', outcome: { gameNo: 1, result, cause: 'NORMAL' } }));
      connection.emitState(stateMessage(scenarioAt({ me: 'p1', phase: { kind: 'GAME_OVER', result } }).view, { seq: 2 }));
    });
    await press('Revanche');
    expect(asked()).toBeNull();
    expect(connection.calls).toContain('rematch:true');
    await press('Buscar outro oponente');
    // A revanche pedida sai antes: aceita com a pergunta aberta, ela largaria a partida por baixo.
    expect(connection.calls.at(-1)).toBe('rematch:false');
    expect(asked()).toBeInTheDocument();
    expect(window.location.pathname).toBe(`/s/${CODE}`);
    await press('Sim');
    expect(window.location.pathname).toBe('/buscar');
  });
});

describe('as respostas', () => {
  it('Sim pede a tela cheia antes de começar o que esperava', async () => {
    const order: string[] = [];
    request.mockImplementation(async () => void order.push('tela cheia'));
    function Start() {
      const before = useBeforeMatch();
      return <button onClick={() => before(() => void order.push('partida'))}>Começar</button>;
    }
    render(
      <FullscreenGate store={memoryStore()}>
        <Start />
      </FullscreenGate>,
    );
    await press('Começar');
    expect(order).toEqual([]);
    await press('Sim');
    expect(order).toEqual(['tela cheia', 'partida']);
  });

  it('Sim vale para esta partida: a próxima pergunta de novo', async () => {
    await open('/treino');
    await press(/^Médio/);
    await press('Sim');
    expect(request).toHaveBeenCalledExactlyOnceWith({ navigationUI: 'hide' });
    expect(table()).toBeInTheDocument();
    expect(stored()).toBeNull();
    turn(false);
    act(() => navigate('/'));
    act(() => navigate('/treino'));
    await settle();
    await press(/^Médio/);
    expect(asked()).toBeInTheDocument();
  });

  it('com a caixa marcada, Sempre: liga no toque das próximas, sem perguntar', async () => {
    await open('/treino');
    await press(/^Médio/);
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Lembrar minha escolha' }));
    await press('Sempre');
    expect(stored()).toBe('always');
    turn(false);
    act(() => navigate('/'));
    act(() => navigate('/treino'));
    await settle();
    await press(/^Fácil/);
    expect(asked()).toBeNull();
    expect(request).toHaveBeenCalledTimes(2);
    expect(table()).toBeInTheDocument();
  });

  it('Sempre: o pedido sai no próprio toque da busca, antes de qualquer espera (o navegador o recusaria depois)', async () => {
    window.localStorage.setItem(KEY, 'always');
    window.localStorage.setItem('coringa:apelido', 'Duda');
    await open('/jogar');
    const button = screen.getByRole('button', { name: 'Buscar' });
    act(() => button.click());
    expect(request).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(window.location.pathname).toBe('/buscar'));
  });

  it('com a caixa marcada, Nunca: começa, e não pergunta mais', async () => {
    await open('/treino');
    await press(/^Médio/);
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Lembrar minha escolha' }));
    await press('Nunca');
    expect(stored()).toBe('never');
    expect(request).not.toHaveBeenCalled();
    expect(table()).toBeInTheDocument();
    act(() => navigate('/'));
    act(() => navigate('/treino'));
    await settle();
    await press(/^Médio/);
    expect(asked()).toBeNull();
  });

  it('Esc é o Agora não, mesmo com a caixa marcada: nada fica guardado', async () => {
    await open('/treino');
    await press(/^Médio/);
    const user = userEvent.setup();
    await user.click(screen.getByRole('checkbox', { name: 'Lembrar minha escolha' }));
    await user.keyboard('{Escape}');
    await settle();
    expect(table()).toBeInTheDocument();
    expect(stored()).toBeNull();
    expect(request).not.toHaveBeenCalled();
  });

  it('o navegador recusa: a partida começa do mesmo jeito', async () => {
    request.mockRejectedValue(new TypeError('recusada'));
    await open('/treino');
    await press(/^Médio/);
    await press('Sim');
    expect(table()).toBeInTheDocument();
  });

  it('o Voltar com a pergunta aberta desiste da partida', async () => {
    await open('/treino');
    await press(/^Médio/);
    act(() => navigate('/opcoes'));
    await settle();
    expect(asked()).toBeNull();
    act(() => navigate('/treino'));
    await settle();
    expect(asked()).toBeNull();
    expect(table()).toBeNull();
  });

  it.each([
    ['já em tela cheia', () => turn(true)],
    ['em tela cheia pelo F11', () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('display-mode: fullscreen'), addEventListener: () => undefined, removeEventListener: () => undefined }))],
    ['sem tela cheia no navegador (iPhone)', () => Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: undefined })],
  ])('%s: não pergunta', async (_, prepare) => {
    prepare();
    await open('/treino');
    await press(/^Médio/);
    expect(asked()).toBeNull();
    expect(request).not.toHaveBeenCalled();
    expect(table()).toBeInTheDocument();
  });

  it('o foco abre no Sim, a caixa diz o que faz, e o axe não acha nada sério', async () => {
    await open('/treino');
    await press(/^Médio/);
    const dialog = asked()!;
    expect(within(dialog).getByRole('button', { name: 'Sim' })).toHaveFocus();
    expect(dialog).toHaveAccessibleDescription(/^Para uma melhor experiência/);
    expect(within(dialog).getByRole('checkbox')).toHaveAccessibleDescription(/Você muda em Opções ou no menu da partida/);
    expect(await seriousViolations(dialog)).toEqual([]);
  });
});

describe('o ícone do trilho', () => {
  const icon = () => screen.queryByRole('button', { name: /ela cheia$/ });
  const band = (extra: Partial<CenterBandProps> = {}) =>
    render(<CenterBand view={scenarioAt({ round: 7 }).view} names={{ self: 'André', opponent: 'Duda' }} face={null} live={{ id: 0, text: '' }} {...extra} />);

  it('liga e desliga, e o nome acompanha; não pula as animações da mesa', async () => {
    band();
    expect(icon()).toHaveAccessibleName('Tela cheia');
    expect(icon()).toHaveAttribute('data-sem-pulo');
    await userEvent.click(icon()!);
    expect(request).toHaveBeenCalledTimes(1);
    turn(true);
    expect(icon()).toHaveAccessibleName('Sair da tela cheia');
    await userEvent.click(icon()!);
    expect(document.exitFullscreen).toHaveBeenCalledTimes(1);
    expect(icon()).toHaveAccessibleName('Tela cheia');
  });

  it('com o recado do relógio na mesma ponta, cede o lugar no celular e o empurra no resto', () => {
    const face = { kind: 'TURN', seconds: 0, urgent: false, expired: true, mine: true, pausedTurnSeconds: null } as unknown as ClockFace;
    band({ face, guide: <button type="button">consulta</button> });
    expect(icon()!.parentElement!.className).toContain('max-tablet:hidden');
    expect(screen.getByText('Tempo esgotado').parentElement!.className).toContain('tablet:pr-14');
  });

  it('não existe no replay, nem onde não há tela cheia', () => {
    const { unmount } = band({ replay: true });
    expect(icon()).toBeNull();
    unmount();
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: false });
    band();
    expect(icon()).toBeNull();
  });
});

describe('a opção nos menus', () => {
  const when = () => within(screen.getByRole('group', { name: 'Tela cheia ao começar uma partida' }));
  const now = () => screen.getByRole('switch', { name: 'Tela cheia agora' });

  it('Opções: a escolha fica guardada e vale já; sair da tela cheia não a muda', async () => {
    await open('/opcoes');
    expect(when().getByRole('radio', { name: 'Perguntar' })).toBeChecked();
    await userEvent.click(when().getByRole('radio', { name: 'Sempre' }));
    expect(stored()).toBe('always');
    await userEvent.click(now());
    turn(true);
    expect(now()).toBeChecked();
    await userEvent.click(now());
    expect(now()).not.toBeChecked();
    expect(stored()).toBe('always');
    act(() => navigate('/treino'));
    await settle();
    await press(/^Médio/);
    expect(asked()).toBeNull();
  });

  it('o menu da partida tem a mesma dupla, com a resposta do pop-up; o ícone fica de ouro com Sempre e a tela cheia desligada', async () => {
    await open('/treino');
    await press(/^Médio/);
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Lembrar minha escolha' }));
    await press('Sempre');
    turn(false);
    expect(screen.getByRole('button', { name: 'Tela cheia' }).className).toContain('carimbo-ouro');
    await userEvent.click(screen.getAllByRole('button', { name: 'Menu da partida' })[0]!);
    expect(when().getByRole('radio', { name: 'Sempre' })).toBeChecked();
    await userEvent.click(when().getByRole('radio', { name: 'Nunca' }));
    expect(stored()).toBe('never');
  });

  it('sem tela cheia no navegador, os menus não falam dela', async () => {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: undefined });
    await open('/opcoes');
    expect(screen.queryByText(/ela cheia/)).toBeNull();
  });
});
