// Os instantes do Juízo Final (spec 2026-12-09 §5.1, §6.3): a cinemática toca dentro dos 5,8 s da cena, e o que vem depois do
// vídeo (a vida escorrendo, o retrato rachando) acontece na mesa, depois de a tela cheia sair.
import { describe, expect, it } from 'vitest';
import { SCENE_MS } from '@coringa/protocol';
import {
  CUTS,
  cutFor,
  FINAL_JUDGMENT,
  FINAL_JUDGMENT_FPS,
  FINAL_JUDGMENT_FRAMES,
  FINAL_JUDGMENT_MAX_POSTER_BYTES,
  FINAL_JUDGMENT_MAX_VIDEO_BYTES,
  FINAL_JUDGMENT_POSTER_FRAME,
  FINAL_JUDGMENT_PREFETCH_GUARD,
  FINAL_JUDGMENT_VIDEO_MS,
  videoTimeAt,
} from '../../src/model/final-judgment.ts';
import { SCENE_INVERT_HOLD_MS } from '../../src/model/timeline.ts';

const J = FINAL_JUDGMENT;

describe('os instantes do Juízo Final', () => {
  it('vão em ordem e cabem na cena', () => {
    const inOrder = [J.videoAt, ...J.kingsAt, J.portalAt, J.emergeAt, J.roarAt];
    for (let i = 1; i < inOrder.length; i++) expect(inOrder[i]).toBeGreaterThan(inOrder[i - 1]!);
    expect(J.titleAt).toBeGreaterThanOrEqual(J.roarAt);
    const after = [J.titleAt, J.breathAt, J.hitAt, J.videoEnd, J.drainAt, J.crackAt, SCENE_MS.Exodia];
    for (let i = 1; i < after.length; i++) expect(after[i]).toBeGreaterThan(after[i - 1]!);
  });

  it('a inversão cabe inteira no vídeo', () => {
    expect(J.hitAt + SCENE_INVERT_HOLD_MS).toBeLessThanOrEqual(J.videoEnd);
  });

  it('a vida escorre por 500 ms', () => {
    expect(J.crackAt - J.drainAt).toBe(500);
  });

  it('o vídeo tem a duração dos quadros', () => {
    expect(FINAL_JUDGMENT_FPS).toBe(24);
    expect(FINAL_JUDGMENT_FRAMES).toBe(110);
    expect(FINAL_JUDGMENT_VIDEO_MS).toBe(4_583);
    expect(J.videoEnd - J.videoAt).toBe(FINAL_JUDGMENT_VIDEO_MS);
  });

  it('o quadro parado vem antes do sopro', () => {
    expect((FINAL_JUDGMENT_POSTER_FRAME * 1000) / FINAL_JUDGMENT_FPS + J.videoAt).toBeLessThan(J.breathAt);
    expect(FINAL_JUDGMENT_POSTER_FRAME).toBeGreaterThanOrEqual(0);
    expect(FINAL_JUDGMENT_POSTER_FRAME).toBeLessThan(FINAL_JUDGMENT_FRAMES);
  });

  it('a pré-carga começa com 2 K numa Guarda (decisão do autor)', () => {
    expect(FINAL_JUDGMENT_PREFETCH_GUARD).toBe(2);
  });

  it('os tetos de peso são os da spec, em unidades decimais (1,2 MB por vídeo, 120 KB por quadro parado)', () => {
    expect(FINAL_JUDGMENT_MAX_VIDEO_BYTES).toBe(1_200_000);
    expect(FINAL_JUDGMENT_MAX_POSTER_BYTES).toBe(120_000);
  });
});

describe('os cortes', () => {
  it('16:9 deitado e 9:16 em pé', () => {
    expect(CUTS['16x9']).toEqual({ w: 1280, h: 720 });
    expect(CUTS['9x16']).toEqual({ w: 720, h: 1280 });
  });

  it('cutFor: deitado ou quadrado é 16:9; em pé é 9:16', () => {
    expect(cutFor(1280, 720)).toBe('16x9');
    expect(cutFor(390, 844)).toBe('9x16');
    expect(cutFor(800, 800)).toBe('16x9');
  });
});

describe('videoTimeAt: o tempo do vídeo no relógio da cena', () => {
  it('zero antes do vídeo, segundos depois, preso no fim', () => {
    expect(videoTimeAt(0)).toBe(0);
    expect(videoTimeAt(J.videoAt)).toBe(0);
    expect(videoTimeAt(J.videoAt + 1_000)).toBe(1);
    expect(videoTimeAt(99_999)).toBe(FINAL_JUDGMENT_VIDEO_MS / 1000);
  });
});
