// @vitest-environment jsdom
// O pedido de trocar a moldura ou o título: não rejeita, não espera para sempre, e só lê uma resposta inteira.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { askWear } from '../../src/app/wear.ts';
import { fakeAccount } from '../ui/account-harness.tsx';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('askWear', () => {
  it('pede o lugar e o item, e traz o que a pessoa passou a usar', async () => {
    const { controller, auth } = fakeAccount();
    expect(await askWear(controller, 'frame', 'moldura-casa')).toEqual({ frame: 'moldura-casa', title: null });
    expect(await askWear(controller, 'title', null)).toEqual({ frame: 'moldura-casa', title: null });
    expect(auth.wear.mock.calls).toEqual([['frame', 'moldura-casa'], ['title', null]]);
  });

  it.each([null, 'moldura-casa', []])('a resposta %j não se lê: null', async (wear) => {
    const { controller, auth } = fakeAccount();
    auth.wear.mockResolvedValueOnce(wear);
    expect(await askWear(controller, 'frame', 'moldura-casa')).toBeNull();
  });

  it('sem rede ou sem resposta nenhuma, é null', async () => {
    const { controller, auth } = fakeAccount();
    auth.wear.mockRejectedValueOnce(new Error('sem rede'));
    expect(await askWear(controller, 'frame', null)).toBeNull();
    auth.wear.mockReturnValueOnce(new Promise(() => undefined));
    const hung = askWear(controller, 'frame', null);
    await vi.advanceTimersByTimeAsync(REQUEST_LIMIT_MS);
    expect(await hung).toBeNull();
  });

  it('o convidado não pede nada', async () => {
    const { controller, load } = fakeAccount({ signedIn: false });
    expect(await askWear(controller, 'frame', null)).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });
});
