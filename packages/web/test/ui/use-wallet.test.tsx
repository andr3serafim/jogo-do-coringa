// A carteira da tela: a resposta velha não desfaz a carta virada, e o dia que vira pergunta uma vez só.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { progressOf } from '../../src/app/progress.ts';
import { useWallet } from '../../src/ui/coins/useWallet.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { dailyCard, prize, walletOf } from '../wallet-fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from './account-harness.tsx';

const NOW = Date.parse('2026-12-27T18:00:00Z');
const MIDNIGHT = '2026-12-28T03:00:00+00:00';
const today = (turned: number, open: boolean, next = MIDNIGHT) => walletOf({ card: dailyCard(turned, open, { next }) });

beforeEach(() => void vi.useFakeTimers({ now: NOW }));
afterEach(() => void vi.useRealTimers());

const settle = (ms = 0) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
    await flush();
  });

async function setup(options: AccountOptions = {}, on = true) {
  const fake = fakeAccount({ wallet: today(9, true), progress: progressOfLevel9({ coins: 467, card: { open: true, turned: 9 } }), ...options });
  const hook = renderHook(({ on }) => useWallet(on), { wrapper: fake.wrapper, initialProps: { on } });
  await settle();
  return { ...fake, ...hook };
}

describe('useWallet', () => {
  it('pergunta quando os guizos estão ligados, e só então', async () => {
    const { result, auth, rerender } = await setup({}, false);
    expect(auth.wallet).not.toHaveBeenCalled();
    expect(result.current.status).toBe('loading');
    rerender({ on: true });
    await settle();
    expect(result.current).toMatchObject({ status: 'ready', wallet: { coins: 467 } });
  });

  it('sem resposta é falha; se já havia carteira, ela fica', async () => {
    const { result, auth } = await setup({ wallet: null });
    expect(result.current).toMatchObject({ status: 'failed', wallet: null });
    auth.wallet.mockResolvedValueOnce(today(9, true));
    await act(() => result.current.ask());
    expect(result.current.status).toBe('ready');
    auth.wallet.mockResolvedValueOnce(null);
    await act(() => result.current.ask());
    expect(result.current).toMatchObject({ status: 'ready', wallet: { coins: 467 } });
  });

  it('virar acerta o Início na hora, e a tela só quando ela pede', async () => {
    const after = { ...today(10, false), coins: 472 };
    const { result, controller } = await setup({ turn: { card: { number: 10, ...prize(5) }, wallet: after } });
    await progressOf(controller).refresh();
    let turn: Awaited<ReturnType<typeof result.current.turn>> = null;
    await act(async () => void (turn = await result.current.turn(10)));
    expect(turn).toEqual({ card: { number: 10, ...prize(5) }, wallet: after, achievements: [] });
    expect(progressOf(controller).getSnapshot().progress).toMatchObject({ coins: 472, card: { open: false, turned: 10 } });
    expect(result.current.wallet?.coins).toBe(467);
    act(() => result.current.keep(after));
    expect(result.current.wallet).toEqual(after);
  });

  it('a pergunta que saiu antes da virada não a desfaz', async () => {
    const after = today(10, false);
    const { result, auth } = await setup({ turn: { card: { number: 10, ...prize(5) }, wallet: after } });
    let answer: (value: unknown) => void = () => undefined;
    auth.wallet.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    let asked: Promise<void> = Promise.resolve();
    act(() => void (asked = result.current.ask()));
    await settle();
    await act(async () => void (await result.current.turn(10)));
    act(() => result.current.keep(after));
    await act(async () => {
      answer(today(9, true));
      await asked;
    });
    expect(result.current.wallet).toEqual(after);
  });

  it('quando o dia vira, pergunta de novo, uma vez por dia', async () => {
    const { result, auth } = await setup({ wallet: today(10, false) });
    expect(auth.wallet).toHaveBeenCalledTimes(1);
    auth.wallet.mockResolvedValue(today(10, true, '2026-12-29T03:00:00+00:00'));
    await settle(Date.parse(MIDNIGHT) - NOW + 2_000);
    expect(auth.wallet).toHaveBeenCalledTimes(2);
    expect(result.current.wallet?.card?.open).toBe(true);
  });

  it('com o relógio do aparelho adiantado, não pergunta sem parar', async () => {
    const { auth } = await setup({ wallet: today(10, false, '2026-12-20T03:00:00+00:00') });
    await settle(60_000);
    expect(auth.wallet).toHaveBeenCalledTimes(2);
  });

  it('um dia longe demais para o temporizador não pergunta na hora', async () => {
    const { auth } = await setup({ wallet: today(10, false, '2099-01-01T03:00:00+00:00') });
    await settle(60_000);
    expect(auth.wallet).toHaveBeenCalledTimes(1);
  });
});
