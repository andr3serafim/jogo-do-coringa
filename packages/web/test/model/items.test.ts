// O prêmio por escrito e os itens que a web conhece. Item novo no banco não aparece até a web saber o nome e o desenho dele.
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { coinsText, giftItems, itemOf, movedItems, ownedItems, prizeText } from '../../src/model/items.ts';
import { bankShop } from '../achievements-fixtures.ts';
import { FRAME, prize } from '../wallet-fixtures.ts';

describe('os prêmios por escrito', () => {
  it('os guizos, com o plural e o ponto dos milhares', () => {
    expect([0, 1, 30, 1_200].map(coinsText)).toEqual(['0 guizos', '1 guizo', '30 guizos', '1.200 guizos']);
  });

  it.each([
    [prize(5), '5 guizos'],
    [prize(50, { ovo: 1 }), '50 guizos e um ovo'],
    [prize(30, FRAME), '30 guizos e a Moldura do Almanaque'],
    [prize(0, FRAME), 'a Moldura do Almanaque'],
    [prize(30, { ...FRAME, ovo: 1 }), '30 guizos, um ovo e a Moldura do Almanaque'],
    [prize(100, { 'titulo-cem-risos': 1 }), '100 guizos e o título “Cem Risos”'],
    [prize(0, { 'moldura-casa': 1 }), 'a Moldura da Casa'],
    [prize(0, { 'titulo-cara-de-pau': 1 }), 'o título “Cara de Pau”'],
    [prize(5, { broa: 1 }), '5 guizos'],
    [prize(0, { broa: 1 }), ''],
  ])('%j é "%s"', (value, text) => {
    expect(prizeText(value)).toBe(text);
  });

  it('da mochila, só os conhecidos, sempre na mesma ordem', () => {
    const owned = ownedItems({ ...FRAME, broa: 3, ovo: 2 });
    expect(owned.map(({ item, amount }) => [item.name, amount])).toEqual([
      ['Ovo surpresa', 2],
      ['Moldura do Almanaque', 1],
    ]);
  });

  it('os quatro títulos ficam guardados, depois dos outros itens, com a mesma fita', () => {
    const titles = { 'titulo-quem-ri-por-ultimo': 1, 'titulo-arauto-do-juizo': 1, 'titulo-dono-da-roda': 1, 'titulo-cem-risos': 1 };
    const owned = ownedItems({ ...titles, ovo: 1 }).map(({ item }) => item);
    expect(owned.map(({ name }) => name)).toEqual(['Ovo surpresa', 'Título “Cem Risos”', 'Título “Dono da Roda”', 'Título “Arauto do Juízo”', 'Título “Quem Ri por Último”']);
    expect(owned.map(({ art }) => art)).toEqual(['ovo', 'titulo', 'titulo', 'titulo', 'titulo']);
    expect(movedItems(titles)).toHaveLength(4);
  });

  it('o correio não leva o que só a Carta do dia dá', () => {
    expect(giftItems(['ovo', 'moldura-almanaque', 'moldura-casa', 'broa']).map(({ id }) => id)).toEqual(['ovo', 'moldura-casa']);
  });
});

describe('as molduras e os títulos', () => {
  const FRAMES = ['moldura-borboleta', 'moldura-eclipse', 'moldura-casa', 'moldura-almanaque'];
  const TITLES = ['titulo-cara-de-pau', 'titulo-carta-na-manga', 'titulo-lenda-de-cordel', 'titulo-cem-risos', 'titulo-dono-da-roda', 'titulo-arauto-do-juizo', 'titulo-quem-ri-por-ultimo'];

  it('os seis da loja e os cinco ganhos: na ordem da tela, com o nome curto e de onde vêm', () => {
    const all = ownedItems(Object.fromEntries([...TITLES, ...FRAMES].map((id) => [id, 1]))).map(({ item }) => item);
    expect(all.map(({ id, kind, label, from }) => [id, kind, label, from])).toEqual([
      ['moldura-borboleta', 'frame', 'Borboleta', 'shop'],
      ['moldura-eclipse', 'frame', 'Eclipse', 'shop'],
      ['moldura-casa', 'frame', 'Casa', 'shop'],
      ['moldura-almanaque', 'frame', 'Almanaque', 'card'],
      ['titulo-cara-de-pau', 'title', 'Cara de Pau', 'shop'],
      ['titulo-carta-na-manga', 'title', 'Carta na Manga', 'shop'],
      ['titulo-lenda-de-cordel', 'title', 'Lenda de Cordel', 'shop'],
      ['titulo-cem-risos', 'title', 'Cem Risos', 'achievement'],
      ['titulo-dono-da-roda', 'title', 'Dono da Roda', 'achievement'],
      ['titulo-arauto-do-juizo', 'title', 'Arauto do Juízo', 'achievement'],
      ['titulo-quem-ri-por-ultimo', 'title', 'Quem Ri por Último', 'achievement'],
    ]);
    expect(all.slice(0, 4).map(({ name }) => name)).toEqual(['Moldura da Borboleta', 'Moldura do Eclipse', 'Moldura da Casa', 'Moldura do Almanaque']);
    expect(ownedItems({ ovo: 1 })[0]!.item).toMatchObject({ kind: 'egg', from: null });
  });

  it('cada um tem a sua imagem, e nenhuma passa de 45 KB', () => {
    const file = (art: string): string => join(import.meta.dirname, '../../src/assets/guizos', `${art}.webp`);
    for (const id of FRAMES) expect(itemOf(id, 'frame')!.art).toBe(id);
    for (const id of TITLES) expect(itemOf(id, 'title')!.art).toBe('titulo');
    for (const art of [...FRAMES, 'titulo']) {
      expect(existsSync(file(art)), art).toBe(true);
      expect(statSync(file(art)).size, art).toBeLessThanOrEqual(45 * 1024);
    }
  });

  it('itemOf: só o conhecido, e só do tipo pedido', () => {
    expect(itemOf('moldura-casa', 'frame')?.name).toBe('Moldura da Casa');
    expect(itemOf('titulo-cem-risos', 'title')?.label).toBe('Cem Risos');
    for (const id of ['titulo-cem-risos', 'ovo', 'moldura-nova', '', null, undefined]) expect(itemOf(id, 'frame')).toBeNull();
    for (const id of ['moldura-casa', 'titulo-novo', null]) expect(itemOf(id, 'title')).toBeNull();
  });

  it('tudo o que o catálogo do banco vende, a web conhece como da loja', () => {
    const shop = bankShop();
    expect(shop).toHaveLength(6);
    for (const { id } of shop) expect(itemOf(id, id.startsWith('moldura-') ? 'frame' : 'title')?.from, id).toBe('shop');
  });
});
