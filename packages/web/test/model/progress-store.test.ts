// @vitest-environment jsdom
// O progresso de quem está na conta: a última resposta do banco, sem misturar duas contas e sem esperar para sempre.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { CLAIM_LIMIT_MS, GAME_WAITS_MS, progressOf } from '../../src/app/progress.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import { progressOfLevel9, xpGame } from '../progress-fixtures.ts';
import { fakeAccount, flush, sessionOf } from '../ui/account-harness.tsx';

const tick = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await flush();
};
const always = () => true;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('ProgressStore', () => {
  it('é um por controlador, e começa esperando', () => {
    const { controller } = fakeAccount();
    const store = progressOf(controller);
    expect(progressOf(controller)).toBe(store);
    expect(store.getSnapshot()).toEqual({ status: 'loading', progress: null });
    expect(store.getSnapshot()).toBe(store.getSnapshot());
  });

  it('a resposta boa chega às telas', async () => {
    const { controller } = fakeAccount({ progress: progressOfLevel9() });
    const store = progressOf(controller);
    const heard = vi.fn();
    store.subscribe(heard);
    expect(await store.refresh()).toEqual(progressOfLevel9());
    expect(store.getSnapshot()).toEqual({ status: 'ready', progress: progressOfLevel9() });
    expect(heard).toHaveBeenCalled();
    expect(store.getSnapshot()).toBe(store.getSnapshot());
  });

  it('a falha não rejeita, e guarda o que já se sabia', async () => {
    const { controller, auth } = fakeAccount({ progress: progressOfLevel9() });
    const store = progressOf(controller);
    auth.progress.mockRejectedValueOnce(new Error('sem rede'));
    expect(await store.refresh()).toBeNull();
    expect(store.getSnapshot()).toEqual({ status: 'failed', progress: null });
    await store.refresh();
    auth.progress.mockResolvedValueOnce('estragada');
    expect(await store.refresh()).toBeNull();
    expect(store.getSnapshot()).toEqual({ status: 'failed', progress: progressOfLevel9() });
  });

  it('o pedido pendurado conta como falha', async () => {
    const { controller, auth } = fakeAccount();
    const store = progressOf(controller);
    auth.progress.mockReturnValueOnce(new Promise(() => undefined));
    void store.refresh();
    await tick(REQUEST_LIMIT_MS);
    expect(store.getSnapshot().status).toBe('failed');
  });

  it('o convidado não pergunta nada', async () => {
    const { controller, load } = fakeAccount({ signedIn: false });
    expect(await progressOf(controller).refresh()).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('a resposta que chega depois de trocar de conta é jogada fora, e o progresso de antes some', async () => {
    const { controller, auth, store: keys } = fakeAccount({ progress: progressOfLevel9() });
    const store = progressOf(controller);
    await store.refresh();
    let answer: (value: unknown) => void = () => undefined;
    auth.progress.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const late = store.refresh();
    await flush();
    keys.set(ACCOUNT_KEY, sessionOf('u2'));
    answer(progressOfLevel9({ level: 40 }));
    expect(await late).toBeNull();
    expect(store.getSnapshot()).toEqual({ status: 'loading', progress: null });
  });

  it('de duas respostas fora de ordem, vale a do pedido mais novo', async () => {
    const { controller, auth } = fakeAccount();
    const store = progressOf(controller);
    let first: (value: unknown) => void = () => undefined;
    auth.progress.mockReturnValueOnce(new Promise((resolve) => (first = resolve))).mockResolvedValueOnce(progressOfLevel9({ xp: 3020 }));
    const old = store.refresh();
    await store.refresh();
    first(progressOfLevel9());
    await old;
    expect(store.getSnapshot().progress?.xp).toBe(3020);
  });

  describe('a espera por uma partida', () => {
    it('acha a linha pela sala e pelo número, na segunda pergunta', async () => {
      const mine = xpGame({ gameNo: 2 });
      const { controller, auth } = fakeAccount();
      const store = progressOf(controller);
      auth.progress
        .mockResolvedValueOnce(progressOfLevel9({ games: [xpGame({ gameNo: 1 }), xpGame({ code: 'OUTRA2', gameNo: 2 })] }))
        .mockResolvedValueOnce(progressOfLevel9({ games: [mine, xpGame()] }));
      const found = store.waitForGame('abc234', 2, always);
      await tick(GAME_WAITS_MS[0]!);
      await tick(GAME_WAITS_MS[1]!);
      expect(await found).toEqual(mine);
      expect(auth.progress).toHaveBeenCalledTimes(2);
    });

    it('desiste no fim das esperas, mesmo com as falhas no meio', async () => {
      const { controller, auth } = fakeAccount({ progress: progressOfLevel9({ games: [] }) });
      auth.progress.mockRejectedValueOnce(new Error('sem rede'));
      const found = progressOf(controller).waitForGame('ABC234', 1, always);
      for (const ms of GAME_WAITS_MS) await tick(ms);
      expect(await found).toBeNull();
      expect(auth.progress).toHaveBeenCalledTimes(GAME_WAITS_MS.length);
    });

    it('para de perguntar quando ninguém mais espera', async () => {
      const { controller, auth } = fakeAccount();
      let live = true;
      const found = progressOf(controller).waitForGame('ABC234', 1, () => live);
      await tick(GAME_WAITS_MS[0]!);
      live = false;
      await tick(60_000);
      expect(await found).toBeNull();
      expect(auth.progress).toHaveBeenCalledTimes(1);
    });
  });

  it('calar o aviso tira as saídas na hora e devolve a hora ao banco como ela veio', async () => {
    const at = '2026-12-26T01:02:03.123456+00:00';
    const older = xpGame({ reason: 'LEFT', xp: -50, appliedAt: '2026-12-25T01:02:03.5+00:00' });
    const newer = xpGame({ gameNo: 2, reason: 'LEFT', xp: -100, appliedAt: at });
    const { controller, auth } = fakeAccount({ progress: progressOfLevel9({ losses: [older, newer] }) });
    const store = progressOf(controller);
    await store.refresh();
    store.dismissLosses(at);
    expect(store.getSnapshot().progress?.losses).toEqual([]);
    await flush();
    expect(auth.dismissLosses).toHaveBeenCalledExactlyOnceWith(at);
  });

  it('calar só a primeira deixa a outra, e a resposta que saiu antes não a traz de volta', async () => {
    const older = xpGame({ reason: 'LEFT', xp: -50, appliedAt: '2026-12-25T01:02:03.5+00:00' });
    const newer = xpGame({ gameNo: 2, reason: 'LEFT', xp: -100 });
    const { controller, auth } = fakeAccount({ progress: progressOfLevel9({ losses: [older, newer] }) });
    const store = progressOf(controller);
    await store.refresh();
    auth.dismissLosses.mockRejectedValueOnce(new Error('sem rede'));
    store.dismissLosses(older.appliedAt);
    expect(store.getSnapshot().progress?.losses).toEqual([newer]);
    await store.refresh();
    expect(store.getSnapshot().progress?.losses).toEqual([newer]);
  });

  describe('o apelido da conta', () => {
    it('é o do banco, e depois o da última reserva; a cópia guardada na conta não conta', async () => {
      const { controller } = fakeAccount({ data: { apelido: 'Cópia' }, progress: progressOfLevel9() });
      const store = progressOf(controller);
      expect(store.confirmedNickname()).toBeNull();
      await store.refresh();
      expect(store.confirmedNickname()).toBe('Bia');
      expect(store.claimedNickname()).toBeNull();

      const heard = vi.fn();
      store.subscribe(heard);
      const before = store.getSnapshot();
      expect(await store.claimNickname('Bia Souza', (nickname) => Promise.resolve({ nickname }))).toEqual({ kind: 'play', nickname: 'Bia Souza' });
      expect(store.confirmedNickname()).toBe('Bia Souza');
      expect(store.claimedNickname()).toBe('Bia Souza');
      expect(heard).toHaveBeenCalled();
      expect(store.getSnapshot()).not.toBe(before);
    });

    it('a reserva espera pouco; se a resposta boa chegar depois, ela vale', async () => {
      const { auth, controller } = fakeAccount({ progress: progressOfLevel9() });
      const store = progressOf(controller);
      await store.refresh();
      let answer: (value: { nickname: string }) => void = () => undefined;
      const claim = store.claimNickname('Bia Souza', () => new Promise((resolve) => (answer = resolve)));
      await tick(CLAIM_LIMIT_MS);
      expect(await claim).toEqual({ kind: 'kept', nickname: 'Bia' });
      answer({ nickname: 'Bia Souza' });
      await flush();
      expect(store.confirmedNickname()).toBe('Bia Souza');
      expect(auth.updateData).toHaveBeenCalledWith({ apelido: 'Bia Souza' });
    });

    describe('sem mexer no campo, antes de saber qual é o da conta', () => {
      const ask = () => vi.fn((nickname: string) => Promise.resolve({ nickname }));

      it('o banco tem um: joga com ele, e a cópia velha não é reservada', async () => {
        const { controller } = fakeAccount({ progress: progressOfLevel9() });
        const claim = ask();
        expect(await progressOf(controller).claimNickname('Antiga', claim, false)).toEqual({ kind: 'play', nickname: 'Bia' });
        expect(claim).not.toHaveBeenCalled();
      });

      it('o banco diz que não tem nenhum: reserva a cópia', async () => {
        const { controller } = fakeAccount({ progress: progressOfLevel9({ nickname: null }) });
        const claim = ask();
        expect(await progressOf(controller).claimNickname('Antiga', claim, false)).toEqual({ kind: 'play', nickname: 'Antiga' });
        expect(claim).toHaveBeenCalledExactlyOnceWith('Antiga');
      });

      it('o banco não responde: joga com a cópia, sem reservar, e a espera é uma só', async () => {
        const { controller, auth } = fakeAccount();
        auth.progress.mockReturnValue(new Promise(() => undefined));
        const claim = ask();
        const playing = progressOf(controller).claimNickname('Antiga', claim, false);
        await tick(CLAIM_LIMIT_MS);
        expect(await playing).toEqual({ kind: 'play', nickname: 'Antiga' });
        expect(claim).not.toHaveBeenCalled();
      });

      it('perguntar e reservar cabem juntos no mesmo limite', async () => {
        const { controller, auth } = fakeAccount();
        auth.progress.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 1_500, progressOfLevel9({ nickname: null }))));
        const playing = progressOf(controller).claimNickname('Antiga', () => new Promise(() => undefined), false);
        await tick(1_500);
        await tick(CLAIM_LIMIT_MS - 1_500);
        expect(await playing).toEqual({ kind: 'play', nickname: 'Antiga' });
      });
    });

    it('trocar de conta esquece a reserva, também a que ainda vinha', async () => {
      const { controller, store: keys } = fakeAccount();
      const store = progressOf(controller);
      await store.claimNickname('Bia', (nickname) => Promise.resolve({ nickname }));
      let answer: (value: { nickname: string }) => void = () => undefined;
      void store.claimNickname('Bia Souza', () => new Promise((resolve) => (answer = resolve)));
      // Outra aba entrou com outra conta.
      const detach = controller.attach(window);
      keys.set(ACCOUNT_KEY, sessionOf('u2'));
      window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
      detach();
      expect(store.confirmedNickname()).toBeNull();
      answer({ nickname: 'Bia Souza' });
      await flush();
      expect(store.confirmedNickname()).toBeNull();
    });
  });
});
