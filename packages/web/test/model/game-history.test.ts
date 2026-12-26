// @vitest-environment jsdom
// O histórico na conta: grava sem travar a mesa, tenta três vezes, anexa o replay que chega depois e nunca mistura duas contas.
import { makeConfig, type Replay } from '@coringa/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { historyOf } from '../../src/app/history.ts';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { PastGame } from '../../src/model/past-games.ts';
import { fakeAccount, flush, sessionOf } from '../ui/account-harness.tsx';

const replay: Replay = { name: 'r', config: makeConfig(), seed: 's', players: ['p1', 'p2'], steps: [{ player: 'p1', action: { type: 'PASS' } }] };

const game = (id: string, extra: Partial<PastGame> = {}): PastGame => ({
  id,
  date: 1_000,
  mode: { kind: 'online', code: 'ABC234' },
  seat: 'p1',
  names: { me: 'Ana', opponent: 'Duda' },
  outcome: { gameNo: 1, result: { kind: 'WIN', winner: 'p1', reason: 'HP' }, cause: 'NORMAL' },
  rounds: 7,
  score: { p1: 1, p2: 0 },
  rulesVersion: 1,
  ...extra,
});

const never = () => new Promise<never>(() => undefined);
const tick = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await flush();
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('GameHistory', () => {
  it('é um por controlador', () => {
    const { controller, history } = fakeAccount();
    expect(historyOf(controller)).toBe(history);
  });

  it('gravar responde na hora e a partida chega ao banco com o dono; convidado não grava', async () => {
    const { history, auth, saved } = fakeAccount();
    expect(history.record(game('a'))).toEqual(game('a'));
    expect(history.peek('a')).toEqual(game('a'));
    await flush();
    expect(auth.saveGame).toHaveBeenCalledExactlyOnceWith('u1', game('a'));
    expect(saved()).toEqual([game('a')]);

    const guest = fakeAccount({ signedIn: false });
    expect(guest.history.record(game('a'))).toBeNull();
    await flush();
    expect(guest.load).not.toHaveBeenCalled();
  });

  it('a forma que a leitura recusaria não é gravada', async () => {
    const { history, auth } = fakeAccount();
    expect(history.record(game('a', { rounds: Number.NaN }))).toBeNull();
    await flush();
    expect(auth.saveGame).not.toHaveBeenCalled();
  });

  it('o replay que chega depois completa a mesma linha; o repetido e o de forma errada não mudam nada', async () => {
    const { history, auth, saved } = fakeAccount();
    history.record(game('a'));
    await flush();
    expect(history.attach('a', { ...replay, steps: 'x' } as unknown as Replay)).toEqual(game('a'));
    expect(history.attach('a', replay)).toEqual(game('a', { replay }));
    await flush();
    expect(saved()).toEqual([game('a', { replay })]);
    const before = auth.saveGame.mock.calls.length;
    history.attach('a', { ...replay, name: 'outro' });
    history.record(game('a'));
    await flush();
    expect(auth.saveGame).toHaveBeenCalledTimes(before);
    expect(history.attach('sumiu', replay)).toBeNull();
  });

  it('a falha tenta de novo em 2 s e em 5 s; depois avisa, e a partida segue na memória', async () => {
    const { history, auth } = fakeAccount();
    auth.saveGame.mockRejectedValue(new Error('fora do ar'));
    const heard = vi.fn();
    history.subscribe(heard);
    history.record(game('a'));
    await tick(0);
    expect(auth.saveGame).toHaveBeenCalledTimes(1);
    await tick(2_000);
    expect(auth.saveGame).toHaveBeenCalledTimes(2);
    expect(history.failed('a')).toBe(false);
    await tick(5_000);
    expect(auth.saveGame).toHaveBeenCalledTimes(3);
    expect(history.failed('a')).toBe(true);
    expect(heard).toHaveBeenCalledOnce();
    await tick(60_000);
    expect(auth.saveGame).toHaveBeenCalledTimes(3);
    expect(history.peek('a')).not.toBeNull();
  });

  it('a lista vem depois da partida que acabou, com o `id` da linha e sem a linha estragada', async () => {
    const { history, rows } = fakeAccount({ games: [game('velha')] });
    rows.push({ id: 'ruim', data: { rounds: 'x' } }, { id: 'nula', data: null }, { id: 'da-linha', data: game('de-dentro') });
    history.record(game('nova'));
    expect((await history.list()).map((item) => item.id)).toEqual(['nova', 'velha', 'da-linha']);
  });

  it('a espera entre as tentativas não segura a lista, e o pedido sem resposta desiste', async () => {
    const { history, auth } = fakeAccount({ games: [game('velha')] });
    auth.saveGame.mockRejectedValue(new Error('fora do ar'));
    history.record(game('a'));
    await tick(0);
    expect(await history.list()).toHaveLength(1);

    auth.listGames.mockImplementationOnce(never);
    const hung = expect(history.list()).rejects.toThrow('sem resposta');
    const next = history.list();
    await tick(REQUEST_LIMIT_MS);
    await hung;
    expect(await next).toHaveLength(1);
  });

  it('achar usa a memória e só então o banco', async () => {
    const { history, auth } = fakeAccount({ games: [game('velha')] });
    history.record(game('a'));
    expect(await history.find('a')).toEqual(game('a'));
    expect(auth.listGames).not.toHaveBeenCalled();
    expect(await history.find('velha')).toEqual(game('velha'));
    expect(await history.find('zzz')).toBeNull();
  });

  it('apagar tira do banco e da memória, e a gravação que esperava desiste dela; a falha rejeita', async () => {
    const { history, auth, saved } = fakeAccount({ games: [game('velha')] });
    auth.saveGame.mockRejectedValueOnce(new Error('fora do ar'));
    history.record(game('a'));
    await tick(0);
    await history.remove('a');
    await tick(10_000);
    expect(auth.saveGame).toHaveBeenCalledOnce();
    expect(history.peek('a')).toBeNull();

    await history.list();
    auth.deleteGame.mockRejectedValueOnce(new Error('fora do ar'));
    await expect(history.remove('velha')).rejects.toThrow('fora do ar');
    expect(history.peek('velha')).not.toBeNull();
    await history.clear();
    expect(saved()).toEqual([]);
    expect(history.peek('velha')).toBeNull();
  });

  it('trocar de conta antes de gravar: a partida de um não vai para o outro, e a memória esvazia', async () => {
    const { history, auth, store, controller } = fakeAccount();
    const detach = controller.attach(window);
    auth.saveGame.mockRejectedValueOnce(new Error('fora do ar'));
    history.record(game('a'));
    await tick(0);
    store.set(ACCOUNT_KEY, sessionOf('u2'));
    window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
    expect(history.peek('a')).toBeNull();
    expect(history.attach('a', replay)).toBeNull();
    await tick(10_000);
    expect(auth.saveGame).toHaveBeenCalledOnce();
    expect(history.failed('a')).toBe(false);
    detach();
  });
});
