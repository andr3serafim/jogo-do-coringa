// @vitest-environment jsdom
// O progresso de quem está na conta: a última resposta do banco, sem misturar duas contas e sem esperar para sempre.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { CLAIM_LIMIT_MS, GAME_WAITS_MS, progressOf, TRAINING_WAITS_MS } from '../../src/app/progress.ts';
import type { AccountController } from '../../src/app/account.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { XpGame } from '../../src/model/progress.ts';
import type { KeyValueStore } from '../../src/model/storage.ts';
import { mailOf } from '../../src/app/mail.ts';
import { progressOfLevel9, xpGame } from '../progress-fixtures.ts';
import { fakeAccount, flush, sessionOf, type FakeAuth } from '../ui/account-harness.tsx';
import { dailyCard, SHOP, walletOf } from '../wallet-fixtures.ts';

const tick = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await flush();
};
const always = () => true;

const hang = (auth: FakeAuth) => {
  let answer: (value: unknown) => void = () => undefined;
  auth.progress.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
  return (value: unknown) => answer(value);
};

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

  describe('a carteira acerta o saldo e o ponto do Início', () => {
    const before = progressOfLevel9({ coins: 467, card: { open: true, turned: 9 } });
    const after = walletOf({ coins: 470, card: dailyCard(10, false) });

    it('na hora, sem outra pergunta', async () => {
      const { controller, auth } = fakeAccount({ progress: before });
      const store = progressOf(controller);
      await store.refresh();
      store.noteWallet(after);
      expect(store.getSnapshot().progress).toEqual({ ...before, coins: 470, card: { open: false, turned: 10 } });
      expect(auth.progress).toHaveBeenCalledTimes(1);
    });

    it('a pergunta que saiu antes dela traz o nível, e não o ponto de volta', async () => {
      const { controller, auth } = fakeAccount();
      const store = progressOf(controller);
      const answer = hang(auth);
      const asked = store.refresh();
      await flush();
      store.noteWallet(after);
      expect(store.getSnapshot()).toEqual({ status: 'loading', progress: null });
      answer({ ...before, xp: 3_020 });
      await asked;
      expect(store.getSnapshot()).toEqual({ status: 'ready', progress: { ...before, xp: 3_020, coins: 470, card: { open: false, turned: 10 } } });
    });

    it('diz também se a loja está aberta', async () => {
      const { controller } = fakeAccount({ progress: before });
      const store = progressOf(controller);
      await store.refresh();
      store.noteWallet({ ...after, shop: SHOP });
      expect(store.getSnapshot().progress?.shop).toBe(true);
      store.noteWallet(after);
      expect(store.getSnapshot().progress?.shop).toBe(false);
    });

    it('a que saiu depois vale inteira', async () => {
      const { controller, auth } = fakeAccount({ progress: before });
      const store = progressOf(controller);
      store.noteWallet(after);
      const next = progressOfLevel9({ coins: 483, card: { open: true, turned: 10 } });
      auth.progress.mockResolvedValueOnce(next);
      await store.refresh();
      expect(store.getSnapshot().progress).toEqual(next);
    });

    it('trocar de conta a esquece', async () => {
      const { controller, auth, store: keys } = fakeAccount();
      const store = progressOf(controller);
      store.noteWallet(after);
      keys.set(ACCOUNT_KEY, sessionOf('u2'));
      auth.progress.mockResolvedValue(before);
      await store.refresh();
      await store.refresh();
      expect(store.getSnapshot().progress).toEqual(before);
    });
  });

  describe('a moldura e o título que a coleção acabou de trocar', () => {
    const worn = { frame: 'moldura-casa', title: null };

    it('valem já, sem outra pergunta', async () => {
      const { controller, auth } = fakeAccount({ progress: progressOfLevel9() });
      const store = progressOf(controller);
      await store.refresh();
      store.noteWorn(worn);
      expect(store.getSnapshot().progress).toEqual(progressOfLevel9({ worn }));
      expect(auth.progress).toHaveBeenCalledTimes(1);
    });

    it('a pergunta que saiu antes não os desfaz; a que saiu depois vale inteira', async () => {
      const { controller, auth } = fakeAccount();
      const store = progressOf(controller);
      const answer = hang(auth);
      const asked = store.refresh();
      await flush();
      store.noteWorn(worn);
      answer(progressOfLevel9({ xp: 3_020 }));
      await asked;
      expect(store.getSnapshot().progress).toEqual(progressOfLevel9({ xp: 3_020, worn }));
      const other = progressOfLevel9({ worn: { frame: null, title: 'titulo-cem-risos' } });
      auth.progress.mockResolvedValueOnce(other);
      await store.refresh();
      expect(store.getSnapshot().progress).toEqual(other);
    });

    it('trocar de conta os esquece', async () => {
      const { controller, auth, store: keys } = fakeAccount();
      const store = progressOf(controller);
      store.noteWorn(worn);
      keys.set(ACCOUNT_KEY, sessionOf('u2'));
      auth.progress.mockResolvedValue(progressOfLevel9());
      await store.refresh();
      await store.refresh();
      expect(store.getSnapshot().progress).toEqual(progressOfLevel9());
    });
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

  describe('a vitória no treino', () => {
    const training = (extra: Partial<XpGame> = {}) => xpGame({ code: null, reason: 'TRAINING', pool: 'TRAINING', xp: 40, fullXp: 40, ...extra });
    const total = TRAINING_WAITS_MS.reduce((sum, ms) => sum + ms, 0);
    /** Outra aba entrou com outra conta. */
    const enter = (keys: KeyValueStore, controller: AccountController, id: string) => {
      const detach = controller.attach(window);
      keys.set(ACCOUNT_KEY, sessionOf(id));
      window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
      detach();
    };

    it('o banco paga: devolve a linha nova e o nível de agora', async () => {
      const progress = progressOfLevel9({ games: [xpGame(), training({ appliedAt: '2026-12-26T00:41:00+00:00' })] });
      const { controller, auth } = fakeAccount({ progress, training: { xp: 40 } });
      const answer = progressOf(controller).recordTraining('mb2x-9f', 'dificil');
      await tick(0);
      expect(await answer).toEqual({ kind: 'line', line: progress.games[1], progress });
      expect(auth.recordTraining).toHaveBeenCalledExactlyOnceWith('mb2x-9f', 'dificil');
      expect(auth.recordTraining.mock.invocationCallOrder[0]).toBeLessThan(auth.progress.mock.invocationCallOrder[0]!);
    });

    it('o banco paga, mas o nível não vem, ou a linha é de outro treino: vai aparecer na Jornada', async () => {
      const { controller, auth } = fakeAccount({ training: { xp: 40 }, progress: progressOfLevel9({ games: [training({ xp: 10, fullXp: 10 }), training()] }) });
      const store = progressOf(controller);
      auth.progress.mockRejectedValueOnce(new Error('sem rede'));
      const [first, second] = [store.recordTraining('a1', 'dificil'), tick(0).then(() => store.recordTraining('a2', 'dificil'))];
      await tick(0);
      expect([await first, await second]).toEqual([{ kind: 'late' }, { kind: 'late' }]);
    });

    it('zero com o XP ligado é o limite do dia, também com o nível que já se sabia', async () => {
      const { controller, auth } = fakeAccount({ progress: progressOfLevel9() });
      const store = progressOf(controller);
      const first = store.recordTraining('a1', 'facil');
      await tick(0);
      expect(await first).toEqual({ kind: 'capped', progress: progressOfLevel9() });
      auth.progress.mockRejectedValueOnce(new Error('sem rede'));
      const second = store.recordTraining('a2', 'facil');
      await tick(0);
      expect(await second).toEqual({ kind: 'capped', progress: progressOfLevel9() });
    });

    it('zero com o XP desligado, ou sem saber se ele está ligado: nada a dizer', async () => {
      for (const progress of [progressOfLevel9({ on: false }), null]) {
        const { controller } = fakeAccount({ progress });
        const answer = progressOf(controller).recordTraining('a1', 'facil');
        await tick(0);
        expect(await answer).toEqual({ kind: 'off' });
      }
    });

    it('a rede falha duas vezes: o mesmo pedido vai três, e a resposta ilegível conta como falha', async () => {
      const { controller, auth } = fakeAccount({ progress: progressOfLevel9({ games: [training()] }), training: { xp: 40 } });
      auth.recordTraining.mockRejectedValueOnce(new Error('sem rede')).mockResolvedValueOnce(null);
      const answer = progressOf(controller).recordTraining('a1', 'dificil');
      for (const ms of TRAINING_WAITS_MS) await tick(ms);
      expect((await answer).kind).toBe('line');
      expect(auth.recordTraining.mock.calls).toEqual(Array(3).fill(['a1', 'dificil']));
    });

    it('três falhas: não entrou, e não se pergunta o nível', async () => {
      const { controller, auth } = fakeAccount({ progress: progressOfLevel9() });
      auth.recordTraining.mockRejectedValue(new Error('sem rede'));
      const answer = progressOf(controller).recordTraining('a1', 'dificil');
      for (const ms of TRAINING_WAITS_MS) await tick(ms);
      expect(await answer).toEqual({ kind: 'failed' });
      expect(auth.recordTraining).toHaveBeenCalledTimes(3);
      expect(auth.progress).not.toHaveBeenCalled();
    });

    it('conta bloqueada: um pedido só, nada a dizer, e o Início já sabe', async () => {
      const { controller, auth } = fakeAccount({ blocked: true });
      const answer = progressOf(controller).recordTraining('a1', 'dificil');
      await tick(0);
      expect(await answer).toEqual({ kind: 'off' });
      await tick(REQUEST_LIMIT_MS);
      expect(auth.recordTraining).toHaveBeenCalledOnce();
      expect(auth.progress).not.toHaveBeenCalled();
      expect(mailOf(controller).getSnapshot().blocked).toBe(true);
    });

    it('o pedido pendurado conta como falha', async () => {
      const { controller, auth } = fakeAccount({ progress: progressOfLevel9({ games: [training()] }), training: { xp: 40 } });
      auth.recordTraining.mockReturnValueOnce(new Promise(() => undefined));
      const answer = progressOf(controller).recordTraining('a1', 'dificil');
      await tick(REQUEST_LIMIT_MS);
      await tick(TRAINING_WAITS_MS[1]!);
      expect((await answer).kind).toBe('line');
    });

    it('a mesma partida duas vezes é um pedido só', async () => {
      const { controller, auth } = fakeAccount({ progress: progressOfLevel9({ games: [training()] }), training: { xp: 40 } });
      const store = progressOf(controller);
      const [one, two] = [store.recordTraining('a1', 'dificil'), store.recordTraining('a1', 'dificil')];
      await tick(0);
      expect(await one).toEqual(await two);
      await store.recordTraining('a1', 'dificil');
      expect(auth.recordTraining).toHaveBeenCalledTimes(1);
    });

    it('trocou de conta entre as tentativas: a outra não recebe, e a volta à primeira não repete', async () => {
      const { controller, auth, store: keys } = fakeAccount({ progress: progressOfLevel9(), training: { xp: 40 } });
      const store = progressOf(controller);
      auth.recordTraining.mockRejectedValueOnce(new Error('sem rede'));
      const answer = store.recordTraining('a1', 'dificil');
      await tick(0);
      enter(keys, controller, 'u2');
      await tick(total);
      expect(await answer).toEqual({ kind: 'failed' });
      enter(keys, controller, 'u1');
      expect(await store.recordTraining('a1', 'dificil')).toEqual({ kind: 'failed' });
      expect(auth.recordTraining).toHaveBeenCalledTimes(1);
    });

    it('trocou de conta enquanto o serviço de contas ainda chegava: a outra não recebe', async () => {
      const { controller, auth, load, store: keys } = fakeAccount({ training: { xp: 40 } });
      let arrive: () => void = () => undefined;
      load.mockReturnValueOnce(new Promise((resolve) => (arrive = () => resolve(auth))));
      const answer = progressOf(controller).recordTraining('a1', 'dificil');
      await tick(0);
      enter(keys, controller, 'u2');
      arrive();
      await tick(total);
      expect(await answer).toEqual({ kind: 'failed' });
      expect(auth.recordTraining).not.toHaveBeenCalled();
    });

    it('trocou de conta depois de o XP entrar: quem volta não lê que ele se perdeu', async () => {
      const { controller, auth, store: keys } = fakeAccount({ training: { xp: 40 } });
      let level: (value: unknown) => void = () => undefined;
      auth.progress.mockReturnValueOnce(new Promise((resolve) => (level = resolve)));
      const answer = progressOf(controller).recordTraining('a1', 'dificil');
      await tick(0);
      enter(keys, controller, 'u2');
      level(progressOfLevel9());
      await tick(0);
      expect(await answer).toEqual({ kind: 'late' });
    });

    it('o convidado não pede nada', async () => {
      const { controller, load } = fakeAccount({ signedIn: false });
      expect(await progressOf(controller).recordTraining('a1', 'dificil')).toEqual({ kind: 'failed' });
      expect(load).not.toHaveBeenCalled();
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
