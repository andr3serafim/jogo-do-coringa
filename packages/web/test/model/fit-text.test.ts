import { describe, expect, it } from 'vitest';
import { fitFontPx, halveWord, splitNickname } from '../../src/model/fit-text.ts';

describe('o apelido no carimbo', () => {
  it('curto, uma linha; comprido com espaço, duas, no espaço que mais as equilibra', () => {
    expect(splitNickname('Duda')).toEqual(['Duda']);
    expect(splitNickname('Ana e Bia')).toEqual(['Ana e Bia']);
    expect(splitNickname('Dona Mariquinha 1974')).toEqual(['Dona Mariquinha', '1974']);
    expect(splitNickname('Severino do Agreste')).toEqual(['Severino', 'do Agreste']);
    expect(splitNickname('W'.repeat(20))).toEqual(['W'.repeat(20)]);
  });

  it('a palavra que não cabe nem na letra mínima quebra ao meio, sem partir um emoji', () => {
    expect(halveWord('W'.repeat(20))).toEqual(['W'.repeat(10), 'W'.repeat(10)]);
    expect(halveWord('😀😀😀')).toEqual(['😀😀', '😀']);
  });

  it('a letra encolhe na proporção, entre o mínimo e o máximo', () => {
    expect(fitFontPx(400, 200, 68, 16)).toBe(34);
    expect(fitFontPx(100, 200, 68, 16)).toBe(68);
    expect(fitFontPx(4000, 200, 68, 16)).toBe(16);
    // Sem medida (a tela ainda não tem tamanho): o máximo.
    expect(fitFontPx(0, 0, 68, 16)).toBe(68);
  });
});
