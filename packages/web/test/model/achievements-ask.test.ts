// @vitest-environment jsdom
// O pedido das conquistas: não rejeita, não espera para sempre, e desligadas não é o mesmo que sem resposta.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askAchievements } from '../../src/app/achievements.ts';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import { parseAchievements } from '../../src/model/achievements.ts';
import { bankAnswer } from '../achievements-fixtures.ts';
import { fakeAccount, flush, sessionOf } from '../ui/account-harness.tsx';

const answer = bankAnswer({ estreia: ['2026-12-26T12:00:00+00:00'] });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('as conquistas', () => {
  it('traz a resposta do banco, já conferida', async () => {
    const { controller } = fakeAccount({ achievements: answer });
    expect(await askAchievements(controller)).toEqual({ kind: 'ready', achievements: parseAchievements(answer) });
  });

  it('nula: desligadas', async () => {
    const { controller, auth } = fakeAccount();
    expect(await askAchievements(controller)).toEqual({ kind: 'off' });
    expect(auth.achievements).toHaveBeenCalledOnce();
  });

  it('sem rede, com a resposta estragada, bloqueada ou sem resposta nenhuma, falhou', async () => {
    const { controller, auth } = fakeAccount({ achievements: 'estragada' });
    expect(await askAchievements(controller)).toEqual({ kind: 'failed' });
    auth.achievements.mockRejectedValueOnce(new Error('sem rede'));
    expect(await askAchievements(controller)).toEqual({ kind: 'failed' });
    auth.achievements.mockReturnValueOnce(new Promise(() => undefined));
    const hung = askAchievements(controller);
    await vi.advanceTimersByTimeAsync(REQUEST_LIMIT_MS);
    expect(await hung).toEqual({ kind: 'failed' });
    expect(await askAchievements(fakeAccount({ blocked: true }).controller)).toEqual({ kind: 'failed' });
  });

  it('o convidado não pergunta nada', async () => {
    const { controller, load } = fakeAccount({ signedIn: false });
    expect(await askAchievements(controller)).toEqual({ kind: 'failed' });
    expect(load).not.toHaveBeenCalled();
  });

  it.each([['com medalhas', answer], ['desligadas', null]])('se a conta mudou no caminho, a resposta %s é jogada fora', async (_, value) => {
    const { controller, auth, store } = fakeAccount();
    let reply: (value: unknown) => void = () => undefined;
    auth.achievements.mockReturnValueOnce(new Promise((resolve) => (reply = resolve)));
    const asked = askAchievements(controller);
    await flush();
    const detach = controller.attach(window);
    store.set(ACCOUNT_KEY, sessionOf('u2'));
    window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
    detach();
    reply(value);
    expect(await asked).toEqual({ kind: 'failed' });
  });
});
