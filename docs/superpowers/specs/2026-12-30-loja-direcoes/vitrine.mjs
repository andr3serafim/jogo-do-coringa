// O que a loja vende na abertura e os itens que já existem: só para o protótipo. No jogo, preço e posse vêm do banco; nome, frase e desenho, da web.
export const MOLDURAS = [
  { id: 'moldura-rosas', nome: 'Moldura das Rosas', curto: 'Rosas', frase: 'Cheira bem. Espeta também.', preco: 200 },
  { id: 'moldura-borboleta', nome: 'Moldura da Borboleta', curto: 'Borboleta', frase: 'Pousou em você e ficou.', preco: 300 },
  { id: 'moldura-eclipse', nome: 'Moldura do Eclipse', curto: 'Eclipse', frase: 'O sol e a lua brigam por você.', preco: 400 },
];
/** Desenhadas e fora da primeira vitrine: aparecem só em "Desenhos". */
export const RESERVAS = [
  { id: 'moldura-serpente', nome: 'Moldura da Serpente', curto: 'Serpente', frase: 'Só dá o bote na hora certa.' },
  { id: 'moldura-ametista', nome: 'Moldura da Ametista', curto: 'Ametista', frase: 'Cresceu no escuro, brilha na mesa.' },
];
export const TITULOS = [
  { id: 'titulo-cara-de-pau', nome: 'Cara de Pau', frase: 'Blefa e nem pisca.', preco: 100 },
  { id: 'titulo-carta-na-manga', nome: 'Carta na Manga', frase: 'Sempre tem mais uma.', preco: 150 },
  { id: 'titulo-lenda-de-cordel', nome: 'Lenda de Cordel', frase: 'Já virou folheto na feira.', preco: 200 },
];
/** Os que não se vendem: o da Carta do dia e os das conquistas. */
export const GANHOS = { 'moldura-almanaque': { nome: 'Moldura do Almanaque', curto: 'Almanaque', de: 'Da Carta do dia' }, 'titulo-cem-risos': { nome: 'Cem Risos' }, 'titulo-dono-da-roda': { nome: 'Dono da Roda' }, 'titulo-arauto-do-juizo': { nome: 'Arauto do Juízo' }, 'titulo-quem-ri-por-ultimo': { nome: 'Quem Ri por Último' } };
export const COLECIONADOR = { nome: 'Colecionador', frase: 'A prateleira já está pequena.', metas: [{ goal: 3, medal: 'bronze', coins: 15 }, { goal: 8, medal: 'prata', coins: 40 }, { goal: 15, medal: 'ouro', coins: 75 }], faz: (n) => `Ter ${n} itens para sempre` };
