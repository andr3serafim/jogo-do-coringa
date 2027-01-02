// As pessoas do protótipo, todas inventadas, e as três listas do ranking. A conta do lugar é a da spec (§8): mais vitórias, depois menos derrotas,
// depois quem chegou antes.
import type { Look } from '@coringa/protocol';

export type Aba = 'semana' | 'geral' | 'nivel';
export interface Conta { vit: number; der: number }
export interface Pessoa {
  id: string;
  nome: string;
  nivel: number;
  look: Look;
  semana: Conta;
  geral: Conta;
}

const LOOKS = [
  { deck: 'cordel', race: 'bufao' }, { deck: 'bestiario', race: 'bestial' }, { deck: 'celestial', race: 'celeste' }, { deck: 'humano', race: 'real' }, { deck: 'egito', race: 'egipcio' },
] as Look[];
const p = (id: string, nome: string, nivel: number, look: number, semana: [number, number], geral: [number, number]): Pessoa => ({
  id, nome, nivel, look: LOOKS[look]!, semana: { vit: semana[0], der: semana[1] }, geral: { vit: geral[0], der: geral[1] },
});

export const EU = p('bia', 'Bia', 11, 3, [4, 2], [38, 27]);
const TOPO = [
  p('teo', 'Téo', 33, 2, [19, 6], [241, 130]),
  p('caio', 'Caio', 24, 4, [16, 5], [128, 77]),
  p('aparecida', 'Maria Aparecida Lima', 19, 0, [13, 9], [74, 60]),
  p('duda', 'Duda', 17, 1, [11, 4], [61, 40]),
  p('bartolomeu', 'Bartolomeu Cavalcant', 42, 0, [9, 3], [377, 204]),
  p('lia', 'Lia', 16, 2, [8, 2], [66, 51]),
  p('zeca', 'Zeca', 28, 1, [8, 5], [190, 122]),
  p('malu', 'Malu', 21, 4, [7, 3], [97, 62]),
  p('nina', 'Nina', 12, 3, [6, 6], [43, 39]),
  p('juca', 'Juca', 9, 0, [5, 1], [21, 18]),
  p('rafa', 'Rafa', 18, 2, [5, 4], [70, 58]),
];
const NOMES = ['Alice', 'Breno', 'Cida', 'Davi', 'Elis', 'Fábio', 'Gabi', 'Hugo', 'Inês', 'João', 'Kauã', 'Lena', 'Mateus', 'Noel', 'Olga', 'Paulo', 'Quim', 'Rosa', 'Sara', 'Tina', 'Ugo', 'Vera'];
/** Quem enche a lista depois dos primeiros: 59 pessoas, de 4 vitórias para baixo. */
const RESTO = Array.from({ length: 59 }, (_, i) => p(
  `n${i}`, `${NOMES[i % NOMES.length]} ${['da Feira', '77', 'Risonho'][Math.floor(i / NOMES.length)]}`, 1 + ((i * 11) % 31), i % 5,
  [Math.max(1, 4 - Math.floor(i / 12)), 3 + (i % 4)], [3 + ((i * 17) % 57), 4 + ((i * 13) % 50)],
));
export const TODOS: readonly Pessoa[] = [...TOPO, ...RESTO];
/** Os apelidos mais largos que cabem, com os números mais compridos. */
export const LARGOS: readonly Pessoa[] = [
  p('w1', 'WWWWWWWWWWWWWWWWWWWW', 104, 0, [1204, 310], [1204, 310]), p('w2', 'Bartolomeu Cavalcant', 112, 4, [1190, 288], [1190, 288]), p('w3', 'Maria Aparecida Lima', 100, 2, [1003, 401], [1003, 401]),
  ...TOPO.filter(({ id }) => id !== 'bartolomeu' && id !== 'aparecida'),
];

const achado = new Map([EU, ...TODOS, ...LARGOS.slice(0, 3)].map((pessoa) => [pessoa.id, pessoa]));
export const de = (id: string): Pessoa => achado.get(id)!;

/** Negativo: `a` fica na frente. No empate completo, a ordem em que a lista chegou. */
const antes = (aba: Aba) => (a: Pessoa, b: Pessoa): number => (aba === 'nivel' ? b.nivel - a.nivel : b[aba].vit - a[aba].vit || a[aba].der - b[aba].der);

/** A lista de uma aba, com o lugar de cada um, e o lugar de quem olha: o que tem ou, sem aparecer, o que teria. `null`: sem vitória. */
export function listaDe(aba: Aba, outros: readonly Pessoa[], eu: Pessoa | null, apareco: boolean): { linhas: Pessoa[]; meu: number | null } {
  const entra = (pessoa: Pessoa): boolean => aba === 'nivel' || pessoa[aba].vit > 0;
  const linhas = [...outros].filter(entra).sort(antes(aba));
  if (eu === null || !entra(eu)) return { linhas, meu: null };
  const acima = linhas.filter((cada) => antes(aba)(cada, eu) <= 0).length;
  return { linhas: apareco ? [...linhas.slice(0, acima), eu, ...linhas.slice(acima)] : linhas, meu: acima + 1 };
}
