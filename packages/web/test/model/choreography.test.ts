// A coreografia da cinemática do Juízo Final (spec 2026-12-09 §5.1): o que o autor aprovou e o que o portão de flash e a cena do jogo
// pedem. O plano de poder é o quadro de estilo aprovado e o quadro parado; o vídeo abre e fecha no preto (a cortina cheia); o dragão
// anima em dois.
import { describe, expect, it } from 'vitest';
import { FINAL_JUDGMENT_FPS, FINAL_JUDGMENT_FRAMES, FINAL_JUDGMENT_POSTER_FRAME } from '../../src/model/final-judgment.ts';
import { PORTAL_REST, VIDEO, cameraAt, finishAt, onTwos, poseAt, portalAt } from '../../art/juizo-final/choreography.ts';

const msOf = (frame: number) => (frame * 1000) / FINAL_JUDGMENT_FPS;

describe('a coreografia do Juízo Final', () => {
  it('o dragão anima em dois: os quadros 2k e 2k + 1 têm a mesma pose', () => {
    for (let frame = 0; frame < FINAL_JUDGMENT_FRAMES; frame += 2) {
      expect(onTwos(msOf(frame + 1), FINAL_JUDGMENT_FPS)).toBe(onTwos(msOf(frame), FINAL_JUDGMENT_FPS));
      expect(poseAt(msOf(frame + 1))).toEqual(poseAt(msOf(frame)));
    }
  });

  it('o plano de poder é o quadro aprovado: fora do portal, asas abertas, olhos acesos, sem rugido', () => {
    expect(msOf(FINAL_JUDGMENT_POSTER_FRAME)).toBe(VIDEO.power);
    expect(poseAt(VIDEO.power)).toEqual({ emerge: 1, wings: 1, jaw: 0, headBack: 0, eyes: 1, runes: 0 });
    expect(portalAt(VIDEO.power).radius).toBe(PORTAL_REST);
    expect(portalAt(VIDEO.power).ring).toBe(1);
    expect(portalAt(VIDEO.power).threadsFade).toBe(1);
    expect(cameraAt(VIDEO.power, '16x9').position).toEqual([0, -0.6, 20 - (1.2 * VIDEO.power) / 4_600]);
    expect(finishAt(VIDEO.power)).toEqual({ fade: 1, speedLines: 0 });
  });

  it('o vídeo abre e fecha no preto', () => {
    expect(finishAt(msOf(0)).fade).toBe(0);
    expect(finishAt(msOf(FINAL_JUDGMENT_FRAMES - 1)).fade).toBe(0);
  });
});
