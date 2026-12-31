// As pessoas do protótipo, todas inventadas, e as medalhas de quem se vê por dentro.
import type { RankId } from '@web/model/ranks.ts';

export interface Pessoa {
  id: string;
  nome: string;
  nivel: number;
  moldura: string | null;
  titulo: string | null;
  look: { deck: string; race: string };
  vitorias: number;
  /** Quantas das 54 medalhas; diz quais aparecem ganhas no perfil. */
  medalhas: number;
  itens: Record<string, number>;
  /** Deixa que a achem pelo apelido. */
  aberta: boolean;
  codigo: string;
}

const p = (id: string, nome: string, nivel: number, resto: Partial<Pessoa> = {}): Pessoa => ({
  id, nome, nivel, moldura: null, titulo: null, look: { deck: 'cordel', race: 'bufao' }, vitorias: nivel * 4, medalhas: Math.min(54, nivel + 3), itens: {}, aberta: false, codigo: `${id.toUpperCase()}2345678`.slice(0, 8), ...resto,
});

export const EU = p('bia', 'Bia', 11, { moldura: 'moldura-borboleta', titulo: 'titulo-carta-na-manga', look: { deck: 'humano', race: 'real' }, vitorias: 38, medalhas: 21, itens: { 'moldura-borboleta': 1, 'titulo-carta-na-manga': 1, 'titulo-cara-de-pau': 1 }, codigo: 'K7QX2MPA' });

const LISTA: Pessoa[] = [
  p('caio', 'Caio', 24, { moldura: 'moldura-casa', titulo: 'titulo-lenda-de-cordel', look: { deck: 'egito', race: 'egipcio' }, vitorias: 128, medalhas: 31, itens: { 'moldura-casa': 1, 'moldura-eclipse': 1, 'moldura-almanaque': 1, 'titulo-lenda-de-cordel': 1, 'titulo-cem-risos': 1, 'titulo-cara-de-pau': 1 }, aberta: true }),
  p('duda', 'Duda', 7, { look: { deck: 'bestiario', race: 'bestial' }, vitorias: 12, medalhas: 9 }),
  p('teo', 'Téo', 33, { moldura: 'moldura-eclipse', titulo: 'titulo-dono-da-roda', look: { deck: 'celestial', race: 'celeste' }, vitorias: 241, medalhas: 44, itens: { 'moldura-eclipse': 1, 'titulo-dono-da-roda': 1 } }),
  p('lia', 'Lia', 16, { titulo: 'titulo-cara-de-pau', itens: { 'titulo-cara-de-pau': 1 } }),
  p('bartolomeu', 'Bartolomeu Cavalcant', 42, { moldura: 'moldura-almanaque', titulo: 'titulo-arauto-do-juizo', vitorias: 1204, medalhas: 51, itens: { 'moldura-almanaque': 1, 'titulo-arauto-do-juizo': 1 } }),
  p('ivo', 'Ivo', 2, { vitorias: 0, medalhas: 0 }),
  p('malu', 'Malu', 21, { moldura: 'moldura-borboleta', itens: { 'moldura-borboleta': 1 } }),
  p('nina', 'Nina', 12, { aberta: true, codigo: '7HTR4WPN' }),
  p('juca', 'Juca', 5, { codigo: 'M3XK9TQD' }),
  p('rafa', 'Rafa', 18),
  p('duda77', 'Duda77', 14, { aberta: true }),
  p('zeca', 'Zeca', 28, { aberta: true }),
  p('aparecida', 'Maria Aparecida Lima', 9),
];
const NOMES = ['Alice', 'Breno', 'Cida', 'Davi', 'Elis', 'Fábio', 'Gabi', 'Hugo', 'Inês', 'João', 'Kauã', 'Lena', 'Mateus', 'Noel', 'Olga', 'Paulo', 'Quim', 'Rosa', 'Sara', 'Tina', 'Ugo', 'Vera'];
/** Para a lista de cem. */
const MUITOS = Array.from({ length: 93 }, (_, i) => p(`n${i}`, `${NOMES[i % NOMES.length]} ${['', 'B.', 'da Feira', '77', 'Risonho'][Math.floor(i / NOMES.length)]}`.trim(), 1 + ((i * 7) % 52)));

export const GENTE: ReadonlyMap<string, Pessoa> = new Map([EU, ...LISTA, ...MUITOS].map((pessoa) => [pessoa.id, pessoa]));
export const de = (id: string): Pessoa => GENTE.get(id)!;
export const SETE = ['bartolomeu', 'caio', 'duda', 'ivo', 'lia', 'malu', 'teo'];
export const CEM = [...SETE, ...MUITOS.map(({ id }) => id)];
/** O metal de cada família, para a folha do medalhão. */
export const FAMILIAS: [RankId | string, string][] = [
  ['aprendiz', 'Aprendiz'], ['escudeiro', 'Escudeiro'], ['cavaleiro', 'Cavaleiro'], ['barao', 'Barão'], ['dama', 'Dama'], ['rei', 'Rei'], ['as', 'Ás'], ['coringa', 'Coringa'],
  ['moldura-borboleta', 'Borboleta'], ['moldura-eclipse', 'Eclipse'], ['moldura-casa', 'Casa'], ['moldura-almanaque', 'Almanaque'],
];

/** O código como se lê: de quatro em quatro. */
export const codigoTexto = (codigo: string): string => `${codigo.slice(0, 4)} ${codigo.slice(4)}`;
/** O que conta como igual num apelido ou num código. */
export const chave = (texto: string): string => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s-]+/g, '').toLowerCase();
