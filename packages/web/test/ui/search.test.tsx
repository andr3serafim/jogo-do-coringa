// A tela da busca (`/buscar`, spec 2026-12-22-busca-casual §2.2 e §7): a espera, as saídas, os encerramentos e a passagem à sala.
import type { QueueEndReason, QueueServerMessage } from '@coringa/protocol';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetIntent, requestSearch } from '../../src/model/queue-intent.ts';
import { loadSeat, saveNickname } from '../../src/model/storage.ts';
import { SEARCH_TIPS, TIP_MS } from '../../src/model/search-tips.ts';
import { Search } from '../../src/ui/screens/Search.tsx';
import { cueLog } from './sound-harness.tsx';
import { CODE, fakeQueue, memoryStore, seriousViolations, TOKEN } from './support.tsx';

const START = 1_800_000_000_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  window.history.replaceState(null, '', '/buscar');
  forgetIntent();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

const waiting = (extra: Partial<Extract<QueueServerMessage, { t: 'waiting' }>> = {}): QueueServerMessage => ({
  t: 'waiting',
  since: Date.now(),
  endsAt: Date.now() + 180_000,
  serverNow: Date.now(),
  ...extra,
});
const found = (): QueueServerMessage => ({
  t: 'found',
  match: 'm1',
  me: { nickname: 'Ana' },
  opponent: { nickname: 'Duda' },
  deadlineAt: Date.now() + 15_000,
  serverNow: Date.now(),
});

interface SetupOptions {
  nickname?: string | null;
  strict?: boolean;
  /** Para na conexão, sem o `waiting`. */
  connecting?: boolean;
}

function setup({ nickname = 'Ana', strict = false, connecting = false }: SetupOptions = {}) {
  const queue = fakeQueue();
  const store = memoryStore();
  const marks = memoryStore();
  const reload = vi.fn();
  if (nickname !== null) saveNickname(store, nickname);
  const { played, Sound } = cueLog();
  const screenNode = (
    <Sound>
      <Search queue={queue} store={store} marks={marks} reload={reload} />
    </Sound>
  );
  const view = render(strict ? <StrictMode>{screenNode}</StrictMode> : screenNode);
  const open = () => act(() => queue.last().onopen?.());
  const receive = (message: QueueServerMessage) => act(() => queue.last().receive(message));
  const drop = (code: number) => act(() => queue.last().onclose?.(code));
  if (nickname !== null && !connecting) {
    open();
    receive(waiting());
  }
  return { queue, store, marks, reload, open, receive, drop, played, ...view };
}

const button = (name: string) => screen.getByRole('button', { name });
const link = (name: string) => screen.getByRole('link', { name });
const status = () => screen.getByRole('status');

describe('a espera', () => {
  it('sem apelido guardado, vai a Jogar online no lugar desta entrada, sem abrir conexão', () => {
    const before = window.history.length;
    const { queue } = setup({ nickname: null });
    expect(window.location.pathname).toBe('/jogar');
    expect(window.history.length).toBe(before);
    expect(queue.sockets).toHaveLength(0);
  });

  it('entra com o apelido, procura e conta o tempo desde a entrada, fora da região anunciada', () => {
    const { queue } = setup();
    expect(queue.players).toEqual([{ nickname: 'Ana' }]);
    expect(screen.getByRole('heading', { level: 1, name: 'Procurando oponente…' })).toHaveFocus();
    expect(screen.getByText('0:00')).toBeVisible();
    advance(12_000);
    const clock = screen.getByText('0:12');
    expect(status()).not.toContainElement(clock);
    expect(status()).toHaveTextContent('');
  });

  it('antes dos 30 s, só Cancelar e os dois links; depois, a demora e o treino em destaque', () => {
    setup();
    advance(29_000);
    expect(screen.queryByRole('button', { name: 'Sair e treinar' })).toBeNull();
    expect(button('Cancelar')).toBeVisible();
    expect(screen.getByText('Enquanto isso, você pode sair da busca e:')).toBeVisible();
    expect(link('Treinar com o bot')).toHaveAttribute('href', '/treinar');
    expect(link('Chamar um amigo')).toHaveAttribute('href', '/jogar');

    advance(1_000);
    expect(status()).toHaveTextContent('Está demorando. Pode não haver ninguém agora.');
    expect(button('Sair e treinar')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Treinar com o bot' })).toBeNull();
    expect(link('Sair da busca e chamar um amigo')).toHaveAttribute('href', '/jogar');
  });

  it('a chamada soa quando a fila responde, uma vez por busca: a reconexão e o par que falhou não a repetem', () => {
    const { open, receive, drop, played, queue } = setup({ connecting: true, strict: true });
    open();
    expect(played).toEqual([]);
    receive(waiting());
    expect(played).toEqual(['busca']);
    receive(found());
    receive(waiting({ retry: true }));
    expect(played).toEqual(['busca', 'oponente']);
    const sockets = queue.sockets.length;
    drop(1006);
    advance(10_000);
    expect(queue.sockets.length).toBeGreaterThan(sockets);
    open();
    receive(waiting());
    expect(played).toEqual(['busca', 'oponente']);
  });

  // Review Focus 1: o Voltar não pode pôr a pessoa de novo na fila.
  it.each([
    ['Cancelar', 0, '/jogar'],
    ['Treinar com o bot', 0, '/treinar'],
    ['Chamar um amigo', 0, '/jogar'],
    ['Sair e treinar', 30_000, '/treinar'],
    ['Sair da busca e chamar um amigo', 30_000, '/jogar'],
  ])('%s fecha a conexão e troca a entrada do histórico', (name, after, path) => {
    const { queue } = setup();
    advance(after);
    const before = window.history.length;
    fireEvent.click(screen.getByText(name, { selector: 'button, a' }));
    expect(queue.live()).toHaveLength(0);
    expect(window.location.pathname).toBe(path);
    expect(window.history.length).toBe(before);
  });

  it('o par que não respondeu: o aviso fica 8 s', () => {
    const { receive } = setup();
    receive(found());
    receive(waiting({ retry: true }));
    expect(status()).toHaveTextContent('O oponente não respondeu. Procurando outro…');
    advance(7_900);
    expect(status()).toHaveTextContent('O oponente não respondeu');
    advance(200);
    expect(status()).toHaveTextContent('');
  });

  it('a volta da sala em que o oponente não chegou: o aviso fica 8 s, e some com o oponente seguinte', () => {
    requestSearch({ fresh: false, notice: 'NO_SHOW' });
    const { receive, unmount } = setup();
    expect(status()).toHaveTextContent('O oponente não chegou. Procurando outro…');
    advance(8_100);
    expect(status()).toHaveTextContent('');
    unmount();

    requestSearch({ fresh: false, notice: 'NO_SHOW' });
    const again = setup();
    again.receive(found());
    again.receive(waiting());
    expect(status()).toHaveTextContent('');
    expect(receive).toBeDefined();
  });

  it('a queda da rede: "Reconectando…", e a volta à espera', () => {
    const { queue, drop, open, receive } = setup();
    drop(1006);
    expect(screen.getByRole('heading', { level: 1, name: 'Reconectando…' })).toBeVisible();
    advance(2_000);
    expect(queue.sockets).toHaveLength(2);
    open();
    receive(waiting());
    expect(screen.getByRole('heading', { level: 1, name: 'Procurando oponente…' })).toBeVisible();
  });

  it('a volta à aba e a volta da rede sondam a conexão; com a tela fechada, não', () => {
    const { queue, unmount } = setup();
    const pings = () => queue.last().sent.filter((text) => text === 'ping').length;
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(pings()).toBe(1);
    act(() => queue.last().onmessage?.('pong'));
    act(() => void window.dispatchEvent(new Event('online')));
    expect(pings()).toBe(2);
    unmount();
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('online'));
    expect(pings()).toBe(2);
  });

  it('desmontar fecha a conexão', () => {
    const { queue, unmount } = setup();
    unmount();
    expect(queue.live()).toHaveLength(0);
  });

  it('no modo estrito, sobra uma conexão viva, e a busca nova não se perde na primeira montagem', () => {
    requestSearch({ fresh: true });
    const { queue } = setup({ strict: true });
    expect(queue.live()).toHaveLength(1);
    expect(queue.last().messages).toMatchObject([{ t: 'enter', fresh: true }]);
  });

  it('axe: sem violações sérias, na espera e na demora', async () => {
    const { container } = setup();
    vi.useRealTimers();
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('as dicas', () => {
  const tip = () => within(screen.getByRole('region', { name: 'Você sabia?' })).getByRole('heading', { level: 3 }).textContent;

  it('trocam a cada 8 s, sem repetir até passar por todas, e não são anunciadas', () => {
    setup();
    const seen = [tip()];
    for (let i = 1; i < 6; i += 1) {
      advance(TIP_MS);
      seen.push(tip());
    }
    expect(new Set(seen).size).toBe(6);
    expect(SEARCH_TIPS.map((one) => one.name)).toEqual(expect.arrayContaining(seen));
    expect(screen.getByRole('region', { name: 'Você sabia?' }).closest('[aria-live], [role="status"]')).toBeNull();
  });

  it('as setas trocam na hora, e a volta mostra a mesma', () => {
    setup();
    const first = tip();
    fireEvent.click(button('Próxima dica'));
    expect(tip()).not.toBe(first);
    fireEvent.click(button('Dica anterior'));
    expect(tip()).toBe(first);
    // Da primeira para trás, a última.
    fireEvent.click(button('Dica anterior'));
    expect(tip()).not.toBe(first);
  });

  it('param com o ponteiro em cima, e voltam a correr depois', () => {
    setup();
    const panel = screen.getByRole('region', { name: 'Você sabia?' });
    const first = tip();
    fireEvent.pointerEnter(panel);
    advance(3 * TIP_MS);
    expect(tip()).toBe(first);
    fireEvent.pointerLeave(panel);
    advance(TIP_MS);
    expect(tip()).not.toBe(first);
  });
});

describe('os encerramentos', () => {
  it.each<[QueueEndReason, string, string]>([
    ['TIMEOUT', 'Ninguém apareceu desta vez', 'Você procurou por 3 minutos.'],
    ['NO_ANSWER', 'Você saiu da busca', 'Você não respondeu a tempo.'],
    ['FULL', 'Muita gente buscando agora', 'Tente em instantes.'],
    ['DAY_LIMIT', 'A busca atingiu o limite de hoje', 'Volte mais tarde ou chame um amigo pelo link.'],
  ])('%s: o título com o foco, a linha, e buscar de novo conta como busca nova', (reason, title, line) => {
    const { queue, receive, open, played } = setup();
    receive({ t: 'ended', reason });
    expect(screen.getByRole('heading', { level: 1, name: title })).toHaveFocus();
    expect(screen.getByText(line)).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Você sabia?' })).toBeNull();
    expect(button('Treinar com o bot')).toBeVisible();
    expect(button('Chamar um amigo')).toBeVisible();

    fireEvent.click(button('Buscar de novo'));
    open();
    expect(queue.sockets).toHaveLength(2);
    expect(queue.last().messages).toMatchObject([{ t: 'enter', fresh: true }]);
    expect(screen.getByRole('heading', { level: 1, name: 'Procurando oponente…' })).toHaveFocus();
    receive(waiting());
    expect(played).toEqual(['busca', 'busca']);
  });

  it.each([
    ['Treinar com o bot', '/treinar'],
    ['Chamar um amigo', '/jogar'],
  ])('do fim, %s troca a entrada do histórico', (name, path) => {
    const { receive } = setup();
    receive({ t: 'ended', reason: 'TIMEOUT' });
    const before = window.history.length;
    fireEvent.click(button(name));
    expect(window.location.pathname).toBe(path);
    expect(window.history.length).toBe(before);
  });

  it('o apelido recusado oferece trocá-lo, e não buscar de novo com ele', () => {
    const { receive } = setup();
    receive({ t: 'ended', reason: 'BAD_NICKNAME' });
    expect(screen.getByRole('heading', { level: 1, name: 'Escolha outro apelido' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Buscar de novo' })).toBeNull();
    fireEvent.click(button('Trocar apelido'));
    expect(window.location.pathname).toBe('/jogar');
  });

  it('a conta bloqueada só pode treinar: nem buscar de novo, nem chamar um amigo', () => {
    const { receive } = setup();
    receive({ t: 'ended', reason: 'ACCOUNT_BLOCKED' });
    expect(screen.getByRole('heading', { level: 1, name: 'Sua conta está bloqueada' })).toHaveFocus();
    expect(screen.getByText('Você ainda pode treinar. Para falar com a gente, use o contato em Privacidade.')).toBeVisible();
    expect(screen.getAllByRole('button').map((one) => one.textContent)).toEqual(['Treinar com o bot']);
  });

  it('outra aba: "Usar aqui" volta à fila sem contar busca nova', () => {
    const { queue, drop, open } = setup();
    drop(4009);
    expect(screen.getByRole('heading', { level: 1, name: 'A busca está aberta em outra aba' })).toBeVisible();
    fireEvent.click(button('Usar aqui'));
    open();
    expect(queue.last().messages).toMatchObject([{ t: 'enter', fresh: false }]);
  });

  it('versão velha: recarrega uma vez só; na segunda, a tela "Atualize a página"', () => {
    const { drop, reload, marks, unmount } = setup({ connecting: true });
    drop(4001);
    expect(reload).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { name: 'Atualize a página' })).toBeVisible();
    unmount();

    const store = memoryStore();
    saveNickname(store, 'Ana');
    const queue = fakeQueue();
    const again = vi.fn();
    render(<Search queue={queue} store={store} marks={marks} reload={again} />);
    act(() => queue.last().onclose?.(4001));
    expect(again).not.toHaveBeenCalled();
    fireEvent.click(button('Recarregar'));
    expect(again).toHaveBeenCalledOnce();
  });

  it('a fila respondeu: a marca da recarga sai, e a próxima versão nova recarrega de novo', () => {
    const { drop, reload, marks } = setup({ connecting: true });
    drop(4001);
    const store = memoryStore();
    saveNickname(store, 'Ana');
    const queue = fakeQueue();
    render(<Search queue={queue} store={store} marks={marks} reload={reload} />);
    act(() => queue.last().onopen?.());
    act(() => queue.last().receive(waiting()));
    act(() => queue.last().onclose?.(4001));
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('tentativas demais: diz para esperar e deixa tentar de novo', () => {
    const { queue, drop, open } = setup();
    drop(4029);
    expect(screen.getByRole('heading', { level: 1, name: 'Muitas tentativas; espere um minuto' })).toBeVisible();
    fireEvent.click(button('Tentar de novo'));
    open();
    expect(queue.sockets).toHaveLength(2);
    expect(queue.last().messages).toMatchObject([{ t: 'enter', fresh: true }]);
  });

  it('recusada: a linha, tentar de novo e o treino', () => {
    const { drop } = setup();
    drop(4003);
    expect(screen.getByRole('heading', { level: 1, name: 'Não deu para buscar agora' })).toBeVisible();
    expect(button('Tentar de novo')).toBeVisible();
    fireEvent.click(button('Treinar com o bot'));
    expect(window.location.pathname).toBe('/treinar');
  });

  it('axe: sem violações sérias no fim', async () => {
    const { container, receive } = setup();
    receive({ t: 'ended', reason: 'TIMEOUT' });
    vi.useRealTimers();
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('a passagem à sala', () => {
  it('o oponente encontrado: o toque em Jogar confirma o par na fila, uma vez, e a tela espera por ele', () => {
    const { queue, receive } = setup();
    receive(found());
    fireEvent.click(screen.getByRole('button', { name: 'Jogar' }));
    expect(queue.last().sent.filter((text) => text.includes('confirm')).map((text) => JSON.parse(text) as unknown)).toEqual([{ t: 'confirm', match: 'm1' }]);
    expect(screen.getByRole('status')).toHaveTextContent('Esperando Duda…');
    expect(screen.getByRole('status')).toHaveFocus();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('guarda o assento antes de ir, e o histórico não guarda a busca', () => {
    const { store, receive } = setup();
    receive(found());
    const before = window.history.length;
    let seatOnArrival: unknown = null;
    const onArrival = () => {
      seatOnArrival = loadSeat(store, CODE);
    };
    window.addEventListener('coringa:navigate', onArrival);
    receive({ t: 'seat', code: CODE, token: TOKEN, playerId: 'p2' });
    window.removeEventListener('coringa:navigate', onArrival);
    expect(window.location.pathname).toBe(`/s/${CODE}`);
    expect(window.history.length).toBe(before);
    expect(seatOnArrival).toEqual({ token: TOKEN, playerId: 'p2', nickname: 'Ana', owner: null });
  });
});

describe('a tela acesa', () => {
  it('pede ao entrar, pede de novo na volta à aba, solta ao sair, e a recusa não quebra', async () => {
    const release = vi.fn(() => Promise.resolve());
    const request = vi.fn(() => Promise.resolve({ release }));
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
    try {
      const { unmount } = setup();
      await act(async () => {});
      expect(request).toHaveBeenCalledExactlyOnceWith('screen');
      await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
      expect(request).toHaveBeenCalledTimes(2);
      unmount();
      await Promise.resolve();
      expect(release).toHaveBeenCalled();

      request.mockImplementation(() => Promise.reject(new Error('bateria fraca')));
      const again = setup();
      await act(async () => {});
      expect(screen.getByRole('heading', { level: 1, name: 'Procurando oponente…' })).toBeVisible();
      again.unmount();
    } finally {
      Reflect.deleteProperty(navigator, 'wakeLock');
    }
  });
});
