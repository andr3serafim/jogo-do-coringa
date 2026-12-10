// A cena do Juízo Final (spec 2026-12-09 §6): a cinemática em tela cheia, sobre a cortina cheia (a raiz não pinta fundo), no relógio da
// cena; o vídeo alcança o relógio quando começa atrasado; sem vídeo (sem o blob, sem H.264, `play()` recusado, erro), o quadro parado;
// com movimento reduzido, só ele. No jsdom não há vídeo de verdade: `play`, `pause` e `currentTime` são falsos, e os timers também.
import type { GameEvent } from '@coringa/engine';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { roomNames } from '../../src/model/history.ts';
import { SCENE_MOMENTS, TITLE_MS } from '../../src/model/scene-moments.ts';
import { buildTimeline } from '../../src/model/timeline.ts';
import type { SceneBox } from '../../src/ui/anim/scene-box.ts';
import { FinalJudgment } from '../../src/ui/scenes/FinalJudgment.tsx';
import { canPlayH264, finalJudgmentMedia } from '../../src/ui/scenes/final-judgment-media.ts';

vi.mock('../../src/ui/scenes/final-judgment-media.ts', () => ({ finalJudgmentMedia: vi.fn(), canPlayH264: vi.fn() }));

const M = SCENE_MOMENTS.EXODIA;
const EXODIA: GameEvent = { type: 'Exodia', player: 'p2' };

const BOX: SceneBox = {
  band: { x: 0, y: 90, w: 1000, h: 500 },
  hudBottom: 90,
  portrait: { voce: { x: 40, y: 48 }, oponente: { x: 960, y: 48 } },
  reflectZone: () => null,
  graveyard: () => null,
  row: () => null,
};

let play: ReturnType<typeof vi.fn<() => Promise<void>>>;
let pause: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] });
  vi.stubGlobal('innerWidth', 1280);
  vi.stubGlobal('innerHeight', 720);
  vi.mocked(finalJudgmentMedia).mockImplementation((cut) => ({ cut, video: `blob:juizo/${cut}`, poster: `/juizo-final-${cut}.webp` }));
  vi.mocked(canPlayH264).mockReturnValue(true);
  play = vi.fn<() => Promise<void>>(() => Promise.resolve());
  pause = vi.fn<() => void>();
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function play$(this: HTMLMediaElement) {
    return play.call(this);
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function pause$(this: HTMLMediaElement) {
    pause.call(this);
  });
});

afterEach(() => {
  // Desmonta antes de devolver o `pause` de verdade, que o jsdom não implementa.
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Avança os timers falsos dentro do `act`, e deixa as promessas resolvidas andarem. */
const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

function show(reduced = false, sinceBeat?: () => number) {
  const beat = buildTimeline([EXODIA], { mode: 'live', reducedMotion: reduced, decisionPending: false }).find((b) => b.scene === 'EXODIA')!;
  return render(
    <FinalJudgment beat={beat} names={roomNames('p1', [])} reduced={reduced} me="p1" hitLanded={false} box={BOX} field={null} sinceBeat={sinceBeat} />,
  );
}

const videoOf = (container: HTMLElement) => container.querySelector<HTMLVideoElement>('[data-video-juizo]');
const posterOf = (container: HTMLElement) => container.querySelector<HTMLImageElement>('[data-quadro-juizo]');

it('toca o corte da orientação', () => {
  vi.stubGlobal('innerWidth', 390);
  vi.stubGlobal('innerHeight', 844);
  const { container } = show();
  expect(finalJudgmentMedia).toHaveBeenCalledWith('9x16');
  expect(videoOf(container)?.getAttribute('src')).toBe('blob:juizo/9x16');
});

it('o vídeo sai mudo e em linha (toca sem gesto e sem o player do sistema por cima)', () => {
  const { container } = show();
  const video = videoOf(container)!;
  expect(video.muted).toBe(true);
  expect(video.hasAttribute('playsinline')).toBe(true);
  expect(video.getAttribute('preload')).toBe('auto');
});

it('chama play no instante do vídeo', async () => {
  show();
  await advance(M.videoAt - 1);
  expect(play).not.toHaveBeenCalled();
  await advance(1);
  expect(play).toHaveBeenCalledTimes(1);
});

it('alcança o relógio da cena quando o vídeo começa atrasado', async () => {
  const { container } = show();
  const video = videoOf(container)!;
  let time = 0;
  Object.defineProperty(video, 'currentTime', { get: () => time, set: (value: number) => (time = value), configurable: true });
  await advance(M.videoAt + 300);
  fireEvent(video, new Event('playing'));
  expect(time).toBeCloseTo(0.3, 2);
  // O salto é um seek: o vídeo para (`waiting`) e volta (`playing`) com o relógio já adiante. Só o primeiro atraso se corrige, senão ele
  // persegue o relógio a cada volta.
  await advance(100);
  fireEvent(video, new Event('playing'));
  expect(time).toBeCloseTo(0.3, 2);
});

it('dentro de um quadro, não mexe no vídeo', async () => {
  const { container } = show();
  const video = videoOf(container)!;
  let time = 0.31;
  Object.defineProperty(video, 'currentTime', { get: () => time, set: (value: number) => (time = value), configurable: true });
  await advance(M.videoAt + 300);
  fireEvent(video, new Event('playing'));
  expect(time).toBe(0.31);
});

it('cai no quadro parado sem o blob', async () => {
  vi.mocked(finalJudgmentMedia).mockImplementation((cut) => ({ cut, video: null, poster: `/juizo-final-${cut}.webp` }));
  const { container } = show();
  await advance(M.videoAt);
  expect(videoOf(container)).toBeNull();
  expect(posterOf(container)?.getAttribute('src')).toBe('/juizo-final-16x9.webp');
  expect(play).not.toHaveBeenCalled();
});

it('cai no quadro parado quando o navegador não toca H.264', async () => {
  vi.mocked(canPlayH264).mockReturnValue(false);
  const { container } = show();
  await advance(M.videoAt + 100);
  expect(videoOf(container)).toBeNull();
  expect(posterOf(container)).not.toBeNull();
  expect(play).not.toHaveBeenCalled();
});

it('cai no quadro parado quando play recusa', async () => {
  play.mockImplementation(() => Promise.reject(new DOMException('sem gesto', 'NotAllowedError')));
  const { container } = show();
  expect(videoOf(container)).not.toBeNull();
  // O quadro parado já está montado, apagado, por baixo do vídeo: a troca é só de classe, e a transição esmaece.
  const poster = posterOf(container)!;
  expect(poster.className).toMatch(/opacity-0/);
  await advance(M.videoAt);
  expect(videoOf(container)).toBeNull();
  expect(posterOf(container)).toBe(poster);
  expect(poster.className).toMatch(/opacity-100/);
});

it('cai no quadro parado quando o vídeo dá erro', async () => {
  const { container } = show();
  await advance(M.videoAt + 500);
  act(() => {
    fireEvent(videoOf(container)!, new Event('error'));
  });
  expect(videoOf(container)).toBeNull();
  expect(posterOf(container)).not.toBeNull();
});

it('o quadro parado aparece no vídeo e some no fim dele, com esmaecimento', async () => {
  vi.mocked(canPlayH264).mockReturnValue(false);
  const { container } = show();
  const poster = posterOf(container)!;
  expect(poster.className).toMatch(/opacity-0/);
  expect(poster.className).toMatch(/duration-\[220ms\]/);
  await advance(M.videoAt);
  expect(poster.className).toMatch(/opacity-100/);
  await advance(M.videoEnd - M.videoAt);
  expect(poster.className).toMatch(/opacity-0/);
});

it('a raiz não pinta fundo', () => {
  const { container } = show();
  const root = container.querySelector<HTMLElement>('[data-juizo-final]')!;
  expect(root.className).not.toMatch(/\bbg-/);
});

it('carimba JUÍZO FINAL em titleAt', async () => {
  const { container } = show();
  await advance(M.titleAt - 1);
  expect(container.querySelector('[data-carimbo]')).toBeNull();
  await advance(1);
  expect(container.querySelector('[data-carimbo="EXODIA"]')?.textContent).toBe('JUÍZO FINAL');
  await advance(TITLE_MS);
  expect(container.querySelector('[data-carimbo]')).toBeNull();
});

it('o vídeo sai em videoEnd', async () => {
  const { container } = show();
  await advance(M.videoEnd - 1);
  expect(videoOf(container)).not.toBeNull();
  await advance(1);
  expect(videoOf(container)).toBeNull();
  expect(pause).toHaveBeenCalled();
});

it('com movimento reduzido, só o quadro parado', async () => {
  const { container } = show(true);
  expect(videoOf(container)).toBeNull();
  await advance(M.videoAt);
  expect(videoOf(container)).toBeNull();
  expect(posterOf(container)?.className).toMatch(/opacity-100/);
  expect(play).not.toHaveBeenCalled();
  await advance(M.titleAt - M.videoAt);
  expect(container.querySelector('[data-carimbo="EXODIA"]')).not.toBeNull();
});

it('montada atrasada (CPU lenta), segue o relógio da batida, o mesmo da inversão', async () => {
  const LATE = 300;
  const { container } = show(false, () => LATE);
  const video = videoOf(container)!;
  let time = 0;
  Object.defineProperty(video, 'currentTime', { get: () => time, set: (value: number) => (time = value), configurable: true });
  // O instante do vídeo (220 ms) já passou: toca na hora, e o primeiro `playing` salta para onde a batida está.
  await advance(0);
  expect(play).toHaveBeenCalledTimes(1);
  fireEvent(video, new Event('playing'));
  expect(time).toBeCloseTo((LATE - M.videoAt) / 1000, 2);
  await advance(M.titleAt - LATE - 1);
  expect(container.querySelector('[data-carimbo]')).toBeNull();
  await advance(1);
  expect(container.querySelector('[data-carimbo="EXODIA"]')).not.toBeNull();
  await advance(M.videoEnd - M.titleAt - 1);
  expect(videoOf(container)).not.toBeNull();
  await advance(1);
  expect(videoOf(container)).toBeNull();
});

it('montada atrasada, as tarjas saem no fim do vídeo pelo relógio da batida, não da montagem', () => {
  // Uma tarja que saísse pelo relógio da montagem ficaria na tela centenas de ms depois de o vídeo sair (CPU lenta).
  const delays: number[] = [];
  const real = HTMLElement.prototype.animate;
  HTMLElement.prototype.animate = function (this: HTMLElement, _frames: Keyframe[] | null, options?: number | KeyframeAnimationOptions) {
    if (this.dataset.tarja === 'cima' && typeof options === 'object' && (options.delay ?? 0) > 0) delays.push(options.delay!);
    return { cancel: () => undefined } as Animation;
  };
  try {
    show().unmount();
    show(false, () => 300).unmount();
  } finally {
    HTMLElement.prototype.animate = real;
  }
  expect(delays).toHaveLength(2);
  expect(delays[0]! - delays[1]!).toBe(300);
});

it('desmontar (o pulo) para o vídeo sem timers pendentes', async () => {
  const { unmount } = show();
  await advance(M.videoAt + 400);
  expect(play).toHaveBeenCalled();
  unmount();
  expect(pause).toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});
