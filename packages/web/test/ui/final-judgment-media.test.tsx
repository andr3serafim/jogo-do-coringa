// O vídeo do Juízo Final baixado antes da cena (spec 2026-12-09 §6.2): inteiro, como `Blob`, uma vez por corte; a cena toca a URL do
// blob do corte da janela, ou a do outro, ou cai no quadro parado. Com movimento reduzido (ou sem H.264) só o quadro parado é pedido.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { finalJudgmentMedia, forgetFinalJudgmentMedia, prefetchFinalJudgment } from '../../src/ui/scenes/final-judgment-media.ts';

interface FakeResponse {
  ok: boolean;
  status: number;
  blob: () => Promise<Blob>;
}
const fetchMock = vi.fn<(url: string) => Promise<FakeResponse>>(async () => ({ ok: true, status: 200, blob: async () => new Blob(['mp4']) }));
/** Quantos blobs viraram URL desde o começo do teste. */
let blobs = 0;
const createObjectURL = vi.fn<(blob: Blob) => string>(() => `blob:juizo/${++blobs}`);
const revokeObjectURL = vi.fn<(url: string) => void>();
/** Os quadros parados pedidos por `new Image()`. */
const images: string[] = [];

beforeEach(() => {
  forgetFinalJudgmentMedia();
  fetchMock.mockClear();
  createObjectURL.mockClear();
  blobs = 0;
  revokeObjectURL.mockClear();
  images.length = 0;
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal(
    'Image',
    class {
      set src(url: string) {
        images.push(url);
      }
    },
  );
  Object.assign(URL, { createObjectURL, revokeObjectURL });
  vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('probably');
});

afterEach(() => {
  forgetFinalJudgmentMedia();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const urlOf = (call: number) => String(fetchMock.mock.calls[call]![0]);

it('baixa uma vez por corte', async () => {
  await Promise.all([prefetchFinalJudgment('16x9', false), prefetchFinalJudgment('16x9', false)]);
  await prefetchFinalJudgment('16x9', false);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(urlOf(0)).toMatch(/juizo-final-16x9\.mp4/);
  await prefetchFinalJudgment('9x16', false);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(urlOf(1)).toMatch(/juizo-final-9x16\.mp4/);
  // Esquecer revoga os dois blobs.
  forgetFinalJudgmentMedia();
  expect(revokeObjectURL.mock.calls.map(([url]) => url).sort()).toEqual(['blob:juizo/1', 'blob:juizo/2']);
  expect(finalJudgmentMedia('16x9').video).toBeNull();
});

it('prefere o corte pedido, senão o outro, senão nada', async () => {
  expect(finalJudgmentMedia('16x9')).toEqual({ cut: '16x9', video: null, poster: expect.stringMatching(/juizo-final-16x9\.webp/) });
  await prefetchFinalJudgment('9x16', false);
  expect(finalJudgmentMedia('16x9')).toEqual({ cut: '9x16', video: 'blob:juizo/1', poster: expect.stringMatching(/juizo-final-9x16\.webp/) });
  await prefetchFinalJudgment('16x9', false);
  expect(finalJudgmentMedia('16x9')).toEqual({ cut: '16x9', video: 'blob:juizo/2', poster: expect.stringMatching(/juizo-final-16x9\.webp/) });
  expect(finalJudgmentMedia('9x16')).toEqual({ cut: '9x16', video: 'blob:juizo/1', poster: expect.stringMatching(/juizo-final-9x16\.webp/) });
});

it('falha deixa tentar de novo', async () => {
  fetchMock.mockRejectedValueOnce(new Error('a rede caiu'));
  await prefetchFinalJudgment('16x9', false);
  expect(finalJudgmentMedia('16x9').video).toBeNull();
  // Uma resposta de erro também não vira vídeo.
  fetchMock.mockResolvedValueOnce({ ok: false, status: 404, blob: async () => new Blob([]) });
  await prefetchFinalJudgment('16x9', false);
  expect(finalJudgmentMedia('16x9').video).toBeNull();
  await prefetchFinalJudgment('16x9', false);
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(finalJudgmentMedia('16x9').video).toBe('blob:juizo/1');
});

it('com movimento reduzido não baixa o vídeo', async () => {
  await prefetchFinalJudgment('16x9', true);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(finalJudgmentMedia('16x9').video).toBeNull();
  expect(images).toEqual([expect.stringMatching(/juizo-final-16x9\.webp/)]);
});

it('sem H.264 não baixa o vídeo: a cena vai direto ao quadro parado', async () => {
  vi.mocked(HTMLMediaElement.prototype.canPlayType).mockReturnValue('');
  await prefetchFinalJudgment('9x16', false);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(images).toEqual([expect.stringMatching(/juizo-final-9x16\.webp/)]);
});
