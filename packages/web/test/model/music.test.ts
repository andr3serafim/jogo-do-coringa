import { describe, expect, it } from 'vitest';
import { DEFAULT_MUSIC_VOLUME, MUSIC_MAX_GAIN, musicGain, nextMood, shownLife } from '../../src/model/music.ts';

const IDLE = { playing: false, done: 0, step: 0, total: 0 };

describe('o clima da música segue a vida mais baixa (specs 2026-12-10 §2 e 2026-12-29 §6)', () => {
  it('com a vida dos dois acima da metade, a calma', () => {
    expect(nextMood('calma', [500, 420], 500)).toBe('calma');
    expect(nextMood('calma', [500, 251], 500)).toBe('calma');
  });

  it('o primeiro que chega a 50% (250 de 500), seja quem for, anima a música', () => {
    expect(nextMood('calma', [500, 250], 500)).toBe('animada');
    expect(nextMood('calma', [250, 500], 500)).toBe('animada');
  });

  it('a animada só volta à calma com todos em 60% ou mais (histerese)', () => {
    expect(nextMood('animada', [260, 500], 500)).toBe('animada');
    expect(nextMood('animada', [299, 500], 500)).toBe('animada');
    expect(nextMood('animada', [300, 500], 500)).toBe('calma');
  });

  it('abaixo de 10% (49 de 500) de qualquer um, a tensa, venha de onde vier', () => {
    expect(nextMood('animada', [500, 49], 500)).toBe('tensa');
    expect(nextMood('calma', [12, 500], 500)).toBe('tensa');
  });

  it('exatamente 10% (50) ainda não é tensa', () => {
    expect(nextMood('animada', [50, 500], 500)).toBe('animada');
  });

  it('a tensa só cede com todos em 15% ou mais: à animada, ou direto à calma se a vida passou dos 60%', () => {
    expect(nextMood('tensa', [60, 500], 500)).toBe('tensa');
    expect(nextMood('tensa', [74, 500], 500)).toBe('tensa');
    expect(nextMood('tensa', [75, 500], 500)).toBe('animada');
    expect(nextMood('tensa', [280, 500], 500)).toBe('animada');
    expect(nextMood('tensa', [300, 500], 500)).toBe('calma');
  });

  it('vida zero ou negativa conta como baixa', () => {
    expect(nextMood('calma', [0, 500], 500)).toBe('tensa');
    expect(nextMood('calma', [-30, 500], 500)).toBe('tensa');
  });
});

describe('a vida mostrada é a da batida em curso', () => {
  it('parado, a da view', () => {
    expect(shownLife(320, IDLE)).toBe(320);
  });

  it('tocando, a de antes da linha do tempo mais o que já passou e o passo de agora', () => {
    // A view diz 40 depois de dois golpes (−100 e −60); o primeiro já passou e o segundo é a batida de agora.
    expect(shownLife(40, { playing: true, done: -100, step: -60, total: -160 })).toBe(40);
    // Ainda no primeiro golpe: 200 − 100 = 100.
    expect(shownLife(40, { playing: true, done: 0, step: -100, total: -160 })).toBe(100);
  });

  it('nunca abaixo de zero', () => {
    expect(shownLife(-20, IDLE)).toBe(0);
  });
});

describe('o volume da música', () => {
  it('o padrão é bem baixo, só de fundo: o ganho fica abaixo de 0,15', () => {
    expect(DEFAULT_MUSIC_VOLUME).toBe(0.5);
    expect(musicGain(DEFAULT_MUSIC_VOLUME)).toBeCloseTo(0.075);
    expect(musicGain(DEFAULT_MUSIC_VOLUME)).toBeLessThan(0.15);
  });

  it('zero é mudo; o máximo é o ganho da primeira versão; a curva é quadrática', () => {
    expect(musicGain(0)).toBe(0);
    expect(musicGain(1)).toBe(MUSIC_MAX_GAIN);
    expect(musicGain(0.5)).toBeCloseTo(MUSIC_MAX_GAIN / 4);
  });

  it('fora de 0 a 1, preso nas pontas; um valor que não é número vira o padrão', () => {
    expect(musicGain(-1)).toBe(0);
    expect(musicGain(3)).toBe(MUSIC_MAX_GAIN);
    expect(musicGain(Number.NaN)).toBeCloseTo(musicGain(DEFAULT_MUSIC_VOLUME));
  });
});
