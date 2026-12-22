import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { countryName, flagUrl, regionName } from '../../src/model/place.ts';

// A localidade na tela do oponente encontrado (spec 2026-12-22-busca-casual §2.3): país e estado, nunca mais que isso.

const STATES = 'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ');

describe('o país', () => {
  it('o nome em português; um código que não é país não tem nome', () => {
    expect(countryName('BR')).toBe('Brasil');
    expect(countryName('DE')).toBe('Alemanha');
    expect(countryName('??')).toBeNull();
    expect(countryName('QQ')).toBeNull();
    expect(countryName('')).toBeNull();
  });

  it('a bandeira é um arquivo do próprio site', () => {
    expect(flagUrl('BR')).toBe('/bandeiras/br.svg');
    expect(flagUrl('../x')).toBeNull();
    for (const code of ['BR', 'PT', 'US', 'AR', 'JP', 'AO', 'MZ']) {
      expect(existsSync(new URL(`../../public${flagUrl(code)}`, import.meta.url)), code).toBe(true);
    }
  });
});

describe('o estado', () => {
  it('os 27 do Brasil têm nome próprio, com acento, seja qual for o texto que a Cloudflare mandou', () => {
    expect(STATES).toHaveLength(27);
    expect(regionName({ country: 'BR', region: 'Sao Paulo', regionCode: 'SP' })).toBe('São Paulo');
    expect(regionName({ country: 'BR', region: 'Federal District', regionCode: 'DF' })).toBe('Distrito Federal');
    const names = STATES.map((regionCode) => regionName({ country: 'BR', region: 'x', regionCode }));
    expect(new Set(names).size).toBe(27);
    expect(names).not.toContain('x');
  });

  it('fora do Brasil, e sem a sigla, vale o nome que veio; sem nada, nada', () => {
    expect(regionName({ country: 'PT', region: 'Lisboa', regionCode: '11' })).toBe('Lisboa');
    expect(regionName({ country: 'BR', region: 'Bahia' })).toBe('Bahia');
    expect(regionName({ country: 'AR', region: 'São Paulo', regionCode: 'SP' })).toBe('São Paulo');
    expect(regionName({ country: 'BR' })).toBeNull();
    expect(regionName({ country: 'PT', regionCode: '11' })).toBeNull();
  });
});
