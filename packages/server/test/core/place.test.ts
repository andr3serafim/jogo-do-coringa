import { describe, expect, it } from 'vitest';
import { decodePlace, encodePlace, placeFrom } from '../../src/core/place.ts';

describe('localidade aproximada', () => {
  it.each([
    [{ country: 'BR', region: 'São Paulo', regionCode: 'SP' }, { country: 'BR', region: 'São Paulo', regionCode: 'SP' }],
    [{ country: 'PT' }, { country: 'PT' }],
    [{ country: 'BR', region: '', regionCode: 'SP' }, { country: 'BR', regionCode: 'SP' }],
    [{ country: 'BR', region: 7, regionCode: null, city: 'Salvador' }, { country: 'BR' }],
    [{ country: 'T1' }, undefined],
    [{ country: 'XX' }, undefined],
    [{ region: 'Bahia' }, undefined],
    [undefined, undefined],
  ])('placeFrom(%j)', (cf, expected) => expect(placeFrom(cf)).toEqual(expected));

  it('vai e volta com acento', () => {
    const place = { country: 'BR', region: 'São Paulo', regionCode: 'SP' };
    expect(encodePlace(place)).toMatch(/^[\x20-\x7e]+$/);
    expect(decodePlace(encodePlace(place))).toEqual(place);
  });

  it.each([null, '', '%7Bquebrado', '%', 'null', '7'])('cabeçalho ausente ou quebrado não derruba nada: %j', (header) =>
    expect(decodePlace(header)).toBeUndefined());

  it('nome de região longo é cortado em 64 caracteres', () =>
    expect(placeFrom({ country: 'BR', region: 'x'.repeat(200) })!.region).toHaveLength(64));
});
