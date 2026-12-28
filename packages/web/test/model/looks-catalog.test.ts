import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { DECK_IDS, isCordelDeck, normalizeLook, RACE_IDS } from '@coringa/protocol';
import type { ArtKey, PackId } from '../../src/model/looks.ts';
import { readFileSync } from 'node:fs';
import { ART_META, BACK_CLASS, DECK_LABEL, DECK_RACE, RACE_LABEL } from '../../src/looks/catalog.ts';
import { portrait as bestialPortrait, urls as bestial } from '../../src/looks/bestial/index.ts';
import { urls as bestiario } from '../../src/looks/bestiario/index.ts';
import { portrait as celestePortrait, urls as celeste } from '../../src/looks/celeste/index.ts';
import { urls as celestial } from '../../src/looks/celestial/index.ts';
import { portrait, urls as egipcio } from '../../src/looks/egipcio/index.ts';
import { urls as egito } from '../../src/looks/egito/index.ts';
import { urls as humano } from '../../src/looks/humano/index.ts';
import { portrait as realPortrait, urls as real } from '../../src/looks/real/index.ts';
import { loadPack, readyPack, readyPortrait, resetPacks } from '../../src/looks/load.ts';

const NUMBERS: ArtKey[] = ['02', '03', '04', '05', '06', '07', '08', '09', '10'];
const SPECIALS: ArtKey[] = ['K', 'J', 'Q', 'A', 'WILD'];
const URLS: Record<PackId, Partial<Record<ArtKey, string>>> = { bestiario, celestial, humano, egito, egipcio, real, bestial, celeste };
const KEYS: Record<PackId, ArtKey[]> = {
  bestiario: NUMBERS,
  celestial: NUMBERS,
  humano: NUMBERS,
  egito: NUMBERS,
  egipcio: SPECIALS,
  real: SPECIALS,
  bestial: SPECIALS,
  celeste: SPECIALS,
};

/** Todo `.webp` de `src/looks/`, pelo mesmo caminho do Vite que os pacotes usam. */
const ALL_FILES = Object.values(
  import.meta.glob<string>('../../src/looks/*/*.webp', { eager: true, query: '?url', import: 'default' }),
);

describe('o catálogo das aparências (spec dos decks §2.3 e §4.4)', () => {
  it('os rótulos dos decks e das raças', () => {
    expect(DECK_LABEL).toEqual({ cordel: 'Cordel', bestiario: 'Bestial', celestial: 'Celestial', humano: 'Humano', egito: 'Egípcio' });
    expect(RACE_LABEL).toEqual({ bufao: 'Bufão', egipcio: 'Egípcio', real: 'Corte Real', bestial: 'Bestial', celeste: 'Celestial' });
  });

  it('cada raça é o par de um deck só, e o par passa pela trava do Cordel', () => {
    expect(DECK_IDS.map((deck) => DECK_RACE[deck]).sort()).toEqual([...RACE_IDS].sort());
    for (const deck of DECK_IDS) expect(normalizeLook({ deck, race: DECK_RACE[deck] })).toEqual({ deck, race: DECK_RACE[deck] });
    expect(DECK_IDS.filter(isCordelDeck).map((deck) => DECK_RACE[deck])).toEqual(['bufao']);
  });

  it.each(Object.keys(KEYS) as PackId[])('o pacote %s tem as chaves dele no catálogo e nas URLs, e mais nenhuma', (pack) => {
    expect(Object.keys(ART_META[pack]).sort()).toEqual([...KEYS[pack]].sort());
    expect(Object.keys(URLS[pack]).sort()).toEqual([...KEYS[pack]].sort());
  });

  it('os nomes, ao pé da letra da spec', () => {
    // Pela lista das chaves: '10' é índice inteiro e viria primeiro no `Object.values`.
    expect(NUMBERS.map((key) => ART_META.bestiario[key]?.name)).toEqual([
      'Morcego',
      'Aranha',
      'Lobo',
      'Urso',
      'Grifo',
      'Fênix',
      'Hidra',
      'Kraken',
      'Lusacan',
    ]);
    expect(NUMBERS.map((key) => ART_META.celestial[key]?.name)).toEqual([
      'Borboleta',
      'Beija-flor',
      'Cervo Branco',
      'Unicórnio',
      'Pégaso',
      'Leão Alado',
      'Águia Gigante',
      'Baleia Celeste',
      'Arcanjo',
    ]);
    expect(SPECIALS.map((key) => ART_META.egipcio[key]?.name)).toEqual([
      'Máscara do Faraó',
      'Khopesh de Rá',
      'Escudo de Hórus',
      'Adaga de Set',
      'Ídolo de Anúbis',
    ]);
    expect(NUMBERS.map((key) => ART_META.humano[key]?.name)).toEqual([
      'Guerreiro',
      'Arqueiro',
      'Assassino',
      'Cavaleiro Negro',
      'Rei Bárbaro',
      'Alta Sacerdotisa',
      'Arquimago',
      'Paladino',
      'O Imortal',
    ]);
    expect(NUMBERS.map((key) => ART_META.egito[key]?.name)).toEqual([
      'Escaravelho Amaldiçoado',
      'Escorpião Negro',
      'Múmia',
      'Serpente Apófis',
      'Ísis',
      'Escorpião Rei',
      'Anúbis',
      'Hórus',
      'Rá',
    ]);
    expect(SPECIALS.map((key) => ART_META.real[key]?.name)).toEqual([
      'Coroa do Rei',
      'Espada do Paladino',
      'Escudo do Paladino',
      'Lâminas do Assassino',
      'Bufão Real',
    ]);
    expect(SPECIALS.map((key) => ART_META.bestial[key]?.name)).toEqual([
      'Coroa do Alfa',
      'Presa do Ancestral',
      'Escudo de Carapaça',
      'Armadilha do Caçador',
      'Bode Bufão',
    ]);
    expect(SPECIALS.map((key) => ART_META.celeste[key]?.name)).toEqual([
      'Coroa da Aurora',
      'Lança do Amanhecer',
      'Égide da Lua',
      'Adaga do Eclipse',
      'Lua Bufona',
    ]);
  });

  it('as cores de metal da spec §4.4', () => {
    expect(ART_META.bestiario['07']?.metal).toBe('#ffe2b0');
    expect(ART_META.bestiario['10']?.metal).toBe('#e8e2ff');
    expect(ART_META.celestial['06']?.metal).toBe('#f2f6ff');
    expect(ART_META.celestial['10']?.metal).toBe('#ffe27a');
    for (const key of SPECIALS) expect(ART_META.egipcio[key]?.metal).toBe('#ffd98a');
    for (const key of SPECIALS) expect(ART_META.real[key]?.metal).toBe('#f6d47e');
    for (const key of SPECIALS) expect(ART_META.bestial[key]?.metal).toBe('#f2dcb0');
    for (const key of SPECIALS) expect(ART_META.celeste[key]?.metal).toBe('#dfe8ff');
    for (const pack of Object.values(ART_META)) {
      for (const meta of Object.values(pack)) expect(meta.metal).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('a mesma criatura nas duas chaves: a URL de cada carta é o arquivo dela', () => {
    expect(bestiario['02']).toMatch(/02-morcego\.webp$/);
    expect(bestiario['10']).toMatch(/10-dragao\.webp$/);
    expect(celestial['03']).toMatch(/03-beija-flor\.webp$/);
    expect(egipcio.K).toMatch(/k-mascara\.webp$/);
    expect(egipcio.WILD).toMatch(/coringa-anubis\.webp$/);
    expect(portrait).toMatch(/retrato-anubis\.webp$/);
    expect(humano['04']).toMatch(/04-assassino\.webp$/);
    expect(humano['10']).toMatch(/10-imortal\.webp$/);
    expect(egito['02']).toMatch(/02-escaravelho\.webp$/);
    expect(egito['10']).toMatch(/10-ra\.webp$/);
    expect(real.K).toMatch(/k-coroa\.webp$/);
    expect(real.A).toMatch(/a-laminas\.webp$/);
    expect(real.WILD).toMatch(/coringa-bufao-real\.webp$/);
    expect(realPortrait).toMatch(/retrato-bufao-real\.webp$/);
    expect(bestial.K).toMatch(/k-coroa\.webp$/);
    expect(bestial.A).toMatch(/a-armadilha\.webp$/);
    expect(bestial.WILD).toMatch(/coringa-bode\.webp$/);
    expect(bestialPortrait).toMatch(/retrato-bode\.webp$/);
    expect(celeste.J).toMatch(/j-lanca\.webp$/);
    expect(celeste.Q).toMatch(/q-egide\.webp$/);
    expect(celeste.WILD).toMatch(/coringa-lua\.webp$/);
    expect(celestePortrait).toMatch(/retrato-lua\.webp$/);
  });

  it('toda URL termina em .webp, e nenhum .webp de src/looks/ fica sem chave', () => {
    const mapped = [...Object.values(URLS).flatMap((urls) => Object.values(urls)), portrait, realPortrait, bestialPortrait, celestePortrait];
    for (const url of mapped) expect(url).toMatch(/\.webp$/);
    expect(ALL_FILES.length).toBe(60);
    expect([...mapped].sort()).toEqual([...ALL_FILES].sort());
  });

  it('o pacote é pedido uma vez só: a promessa fica guardada', async () => {
    const first = loadPack('bestiario');
    expect(loadPack('bestiario')).toBe(first);
    await expect(first).resolves.toEqual(bestiario);
  });
});

describe('as cores do verso (fatia 2, revisão)', () => {
  it.each(['bestiario', 'celestial', 'humano', 'egito'] as const)('o verso do %s mora em variáveis do styles.css, que o da mão e o do momento usam', (deck) => {
    const css = readFileSync(new URL('../../src/styles.css', import.meta.url), 'utf8');
    expect(BACK_CLASS[deck]).not.toMatch(/#[0-9a-f]{3,6}/i);
    const names = [...BACK_CLASS[deck].matchAll(/var\((--verso-[a-z0-9-]+)\)/g)].map((match) => match[1]!);
    expect(names.length).toBeGreaterThanOrEqual(3);
    for (const name of names) expect(css).toMatch(new RegExp(`${name}:\\s*#`));
    const rule = new RegExp(`\\.momento-verso\\[data-verso-deck='${deck}'\\]\\s*\\{[^}]*\\}`).exec(css)?.[0] ?? '';
    for (const name of names) expect(rule).toContain(`var(${name})`);
  });

  it('na busca, o revezamento dos versos cobre a volta inteira, um deck de cada vez', () => {
    const css = readFileSync(new URL('../../src/ui/search/search.css', import.meta.url), 'utf8');
    const total = Number(/busca-reveza ([\d.]+)s/.exec(css)?.[1]);
    const share = Number(/@keyframes busca-reveza \{\s*0%,\s*([\d.]+)%/.exec(css)?.[1]) / 100;
    const delays = [...css.matchAll(/\.busca-verso > i:nth-child\((\d+)\) \{\s*animation-delay: (-[\d.]+)s/g)];
    expect(delays.map((found) => Number(found[1]))).toEqual(DECK_IDS.map((_, i) => i + 1));
    expect(share * DECK_IDS.length).toBeCloseTo(1);
    const starts = delays.map((found) => Number(found[2]) * -1);
    // Cada verso entra quando o anterior sai: o atraso de um é o do anterior menos a fatia, dando a volta.
    for (let i = 1; i < starts.length; i += 1) expect((starts[i - 1]! - starts[i]! + total) % total).toBeCloseTo(total * share);
  });
});

describe('o pacote pronto e a nova tentativa (fatia 2, Minor 1 e 3)', () => {
  // O cache é do módulo: cada teste começa sem nada pedido.
  beforeEach(() => resetPacks());
  afterAll(() => resetPacks());

  it('o readyPack não tem nada antes de o pacote chegar, e tem as URLs dele depois, sem esperar', async () => {
    expect(readyPack('celestial')).toBeUndefined();
    const urls = await loadPack('celestial');
    expect(urls).toEqual(celestial);
    expect(readyPack('celestial')).toBe(urls);
    expect(readyPack('bestiario')).toBeUndefined();
  });

  it('o pacote que falha sai do mapa: o pedido seguinte tenta de novo e chega', async () => {
    let calls = 0;
    resetPacks({
      celestial: () => {
        calls++;
        return calls === 1 ? Promise.reject(new Error('sem rede')) : Promise.resolve({ urls: celestial });
      },
    });
    await expect(loadPack('celestial')).rejects.toThrow('sem rede');
    expect(readyPack('celestial')).toBeUndefined();
    await expect(loadPack('celestial')).resolves.toEqual(celestial);
    expect(calls).toBe(2);
    expect(readyPack('celestial')).toEqual(celestial);
  });

  it('o retrato da raça chega com o pacote dela (fatia 2, Task 3): o do Anúbis; os decks não têm retrato', async () => {
    expect(readyPortrait('egipcio')).toBeUndefined();
    await loadPack('egipcio');
    await loadPack('bestiario');
    expect(readyPortrait('egipcio')).toBe(portrait);
    expect(readyPortrait('egipcio')).toMatch(/retrato-anubis\.webp$/);
    expect(readyPortrait('bestiario')).toBeUndefined();
  });

  it('o retrato da Corte Real é a cabeça do Bufão Real, e chega com o pacote dela', async () => {
    expect(readyPortrait('real')).toBeUndefined();
    await loadPack('real');
    await loadPack('humano');
    expect(readyPortrait('real')).toBe(realPortrait);
    expect(readyPortrait('humano')).toBeUndefined();
  });

  it.each([
    ['bestial', 'bestiario', bestialPortrait],
    ['celeste', 'celestial', celestePortrait],
  ] as const)('o retrato da raça %s chega com o pacote dela, e não com o do deck %s', async (race, deck, face) => {
    await loadPack(deck);
    expect(readyPortrait(race)).toBeUndefined();
    await loadPack(race);
    expect(readyPortrait(race)).toBe(face);
    expect(readyPortrait(deck)).toBeUndefined();
  });

  it('o pacote que chegou continua sendo a mesma promessa', async () => {
    const first = loadPack('egipcio');
    await first;
    expect(loadPack('egipcio')).toBe(first);
  });
});
