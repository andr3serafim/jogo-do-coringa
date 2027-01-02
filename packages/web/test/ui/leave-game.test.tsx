// "Sair do jogo" (spec 2027-01-02-sair-do-jogo): no Início e no menu da partida, com e sem tela cheia, e a despedida de quando a aba continua aberta.
// O jsdom não tem tela cheia (a daqui é falsa), e o `window.close` dele apagaria o teste: é sempre um espião.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/app/App.tsx';
import { navigate } from '../../src/app/router.ts';
import { safeStore, saveSeat } from '../../src/model/storage.ts';
import { Farewell } from '../../src/ui/screens/Farewell.tsx';
import { LEAVE_WAIT_MS } from '../../src/ui/table/useLeaveMatch.ts';
import { realReplay, scenarioAt, stateMessage } from '../fixtures.ts';
import { flush } from './account-harness.tsx';
import { CODE, fakeApi, fakeQueue, roomMessage, seat, seriousViolations } from './support.tsx';

vi.mock('../../src/app/supabase.ts', () => ({ loadAuth: () => Promise.reject(new Error('sem conta')) }));

const exitFullscreen = vi.fn(async () => undefined);
const fullscreen = (on: boolean) => Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: on ? document.documentElement : null });
const close = vi.fn();

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.localStorage.setItem('coringa:tela-cheia', 'never');
  window.localStorage.setItem('coringa:abertura', 'pular');
  exitFullscreen.mockClear();
  close.mockClear();
  vi.spyOn(window, 'close').mockImplementation(close);
  Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exitFullscreen });
});

afterEach(() => {
  for (const name of ['fullscreenElement', 'exitFullscreen']) Reflect.deleteProperty(document, name);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  // A despedida mora na memória da página.
  navigate('/', { replace: true });
});

const settle = () =>
  act(async () => {
    await vi.dynamicImportSettled();
    await flush();
  });
async function open(path: string, { api = fakeApi(), queue = fakeQueue() } = {}) {
  window.history.replaceState(null, '', path);
  const view = render(<App api={api} queue={queue} />);
  await settle();
  return { ...view, api, queue };
}
const press = async (name: string | RegExp, scope: Pick<typeof screen, 'getByRole'> = screen) => {
  await userEvent.click(scope.getByRole('button', { name }));
  await settle();
};
const farewell = () => screen.queryByRole('heading', { level: 1, name: 'Até a próxima!' });
const table = () => screen.queryByRole('main', { name: 'Mesa' });
const menu = () => within(screen.getByRole('dialog', { name: 'Menu da partida' }));
const openMenu = () => userEvent.click(screen.getAllByRole('button', { name: 'Menu da partida' })[0]!);

describe('no Início', () => {
  it('tenta fechar a aba e, com ela aberta, mostra a despedida; "Voltar ao jogo" traz o Início', async () => {
    const { container } = await open('/');
    await press('Sair do jogo');
    expect(close).toHaveBeenCalledTimes(1);
    expect(farewell()).toHaveFocus();
    expect(screen.getByText('Você saiu do jogo. Já pode fechar esta aba ou o navegador.')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Menu' })).toBeNull();
    // O endereço é o do Início: a aba recarregada, ou reaberta amanhã, abre o jogo.
    expect(window.location.pathname).toBe('/');
    expect(await seriousViolations(container)).toEqual([]);
    await press('Voltar ao jogo');
    expect(farewell()).toBeNull();
    expect(screen.getByRole('navigation', { name: 'Menu' })).toBeInTheDocument();
  });

  it('em tela cheia, sai dela; fora dela (ou no iPhone, que não a tem), não a pede', async () => {
    fullscreen(true);
    const first = await open('/');
    await press('Sair do jogo');
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
    first.unmount();

    Reflect.deleteProperty(document, 'fullscreenElement');
    Reflect.deleteProperty(document, 'exitFullscreen');
    navigate('/opcoes');
    await open('/opcoes');
    await userEvent.click(screen.getByRole('link', { name: 'Início' }));
    await press('Sair do jogo');
    expect(farewell()).toBeInTheDocument();
  });

  it('o Voltar do navegador sai da despedida', async () => {
    await open('/');
    await press('Sair do jogo');
    act(() => void window.dispatchEvent(new PopStateEvent('popstate')));
    expect(farewell()).toBeNull();
  });
});

describe('a despedida', () => {
  const displayMode = (matches: boolean) =>
    vi.stubGlobal('matchMedia', (media: string) => ({ media, matches: matches && media === '(display-mode: fullscreen)', addEventListener: () => undefined, removeEventListener: () => undefined }));

  it('na tela cheia do F11, que a página não desliga, diz como sair; na da própria página, que está saindo, não', () => {
    displayMode(true);
    const view = render(<Farewell />);
    expect(screen.getByText('Para sair da tela cheia, aperte F11.')).toBeInTheDocument();
    view.unmount();
    fullscreen(true);
    render(<Farewell />);
    expect(screen.queryByText(/F11/)).toBeNull();
  });

  it('fora da tela cheia, não fala dela', () => {
    displayMode(false);
    render(<Farewell />);
    expect(screen.queryByText(/F11/)).toBeNull();
  });
});

describe('no treino', () => {
  it('sai na hora, como o "Sair do treino", sem confirmação e sem tentar fechar a aba', async () => {
    fullscreen(true);
    await open('/treino?nivel=medio&semente=e2e2631-1');
    await screen.findByRole('main', { name: 'Mesa' }, { timeout: 5_000 });
    await openMenu();
    expect(menu().getByRole('button', { name: 'Sair do treino' })).toBeInTheDocument();
    await press('Sair do jogo', menu());
    expect(farewell()).toBeInTheDocument();
    expect(table()).toBeNull();
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
  });
});

describe('numa partida online', () => {
  const SEATS = [
    { playerId: 'p1', nickname: 'Duda', connected: true, ready: true, wantsRematch: false },
    { playerId: 'p2', nickname: 'Bia', connected: true, ready: true, wantsRematch: false },
  ] as const;
  const result = { kind: 'WIN', winner: 'p2', reason: 'FORFEIT' } as const;

  async function playing() {
    saveSeat(safeStore(window.localStorage).store, CODE, seat());
    const opened = await open(`/s/${CODE}`);
    const connection = opened.api.connections.at(-1)!;
    act(() => {
      connection.emit({ type: 'open' });
      connection.emitRoom(roomMessage({ status: 'PLAYING', seats: [...SEATS] }));
      connection.emitState(stateMessage(scenarioAt({ me: 'p1' }).view));
    });
    await settle();
    const finish = () =>
      act(() => {
        connection.emitRoom(roomMessage({ status: 'FINISHED', seats: [...SEATS], outcome: { gameNo: 1, result, cause: 'CONCEDE' } }));
        connection.emitState(stateMessage(scenarioAt({ me: 'p1', phase: { kind: 'GAME_OVER', result } }).view, { seq: 2 }));
      });
    const replay = () => act(() => connection.emit({ type: 'replay', replay: { t: 'replay', gameNo: 1, replay: realReplay('sair') } }));
    return { ...opened, connection, finish, replay };
  }
  const confirmation = () => within(screen.getByRole('dialog', { name: 'Sair do jogo?' }));
  const conceded = (connection: { sent: readonly { type: string }[] }) => connection.sent.filter(({ type }) => type === 'concede').length;

  it('confirma com o preço do Desistir; Cancelar não sai nem desiste', async () => {
    const { connection } = await playing();
    await openMenu();
    await press('Sair do jogo', menu());
    expect(screen.getByRole('dialog', { name: 'Sair do jogo?' })).toHaveAccessibleDescription('Sair agora encerra a partida. Você perde esta partida por W.O.');
    expect(confirmation().getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    await press('Cancelar', confirmation());
    expect(menu().getByRole('button', { name: 'Sair do jogo' })).toHaveFocus();
    expect(conceded(connection)).toBe(0);
    expect(table()).toBeInTheDocument();
  });

  it('desiste uma vez, e só sai com a partida acabada e o replay na mão', async () => {
    fullscreen(true);
    const { connection, finish, replay } = await playing();
    await openMenu();
    await press('Sair do jogo', menu());
    await press('Sair do jogo', confirmation());
    expect(conceded(connection)).toBe(1);
    expect(farewell()).toBeNull();
    finish();
    expect(farewell()).toBeNull();
    replay();
    expect(farewell()).toBeInTheDocument();
    expect(table()).toBeNull();
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(conceded(connection)).toBe(1);
  });

  it('se o fim não chega, sai assim mesmo', async () => {
    const { connection } = await playing();
    await openMenu();
    await press('Sair do jogo', menu());
    vi.useFakeTimers();
    act(() => confirmation().getByRole('button', { name: 'Sair do jogo' }).click());
    expect(conceded(connection)).toBe(1);
    act(() => void vi.advanceTimersByTime(LEAVE_WAIT_MS - 1));
    expect(farewell()).toBeNull();
    act(() => void vi.advanceTimersByTime(1));
    expect(farewell()).toBeInTheDocument();
  });

  it('sem conexão, o Desistir apaga, e o "Sair do jogo" segue aceso e sai na hora', async () => {
    const { connection } = await playing();
    act(() => connection.emitClosed(1006));
    await openMenu();
    expect(menu().getByRole('button', { name: 'Desistir' })).toBeDisabled();
    await press('Sair do jogo', menu());
    await press('Sair do jogo', confirmation());
    expect(conceded(connection)).toBe(0);
    expect(farewell()).toBeInTheDocument();
  });

  it('com a partida acabada, sai sem confirmação', async () => {
    const { connection, finish } = await playing();
    finish();
    await press('Ver a mesa');
    await openMenu();
    await press('Sair do jogo', menu());
    expect(farewell()).toBeInTheDocument();
    expect(conceded(connection)).toBe(0);
  });
});
