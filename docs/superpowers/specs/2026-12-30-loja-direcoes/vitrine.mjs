// O que a loja vende na abertura e os itens que já existem: só para o protótipo. No jogo, preço e posse vêm do banco; nome, frase e desenho, da web.
export const MOLDURAS = [
  { id: 'moldura-bandeirinhas', nome: 'Moldura das Bandeirinhas', curto: 'Bandeirinhas', frase: 'São João o ano inteiro.', preco: 200 },
  { id: 'moldura-picadeiro', nome: 'Moldura do Picadeiro', curto: 'Picadeiro', frase: 'Respeitável público, é você no meio.', preco: 300 },
  { id: 'moldura-pavao', nome: 'Moldura do Pavão', curto: 'Pavão', frase: 'Modéstia não vem no pacote.', preco: 400 },
];
export const TITULOS = [
  { id: 'titulo-cara-de-pau', nome: 'Cara de Pau', frase: 'Blefa e nem pisca.', preco: 100 },
  { id: 'titulo-carta-na-manga', nome: 'Carta na Manga', frase: 'Sempre tem mais uma.', preco: 150 },
  { id: 'titulo-estrela-do-picadeiro', nome: 'Estrela do Picadeiro', frase: 'A lona enche só para ver.', preco: 200 },
];
/** Os que não se vendem: o da Carta do dia e os das conquistas. */
export const GANHOS = { 'moldura-almanaque': { nome: 'Moldura do Almanaque', curto: 'Almanaque', de: 'Da Carta do dia' }, 'titulo-cem-risos': { nome: 'Cem Risos' }, 'titulo-dono-da-roda': { nome: 'Dono da Roda' }, 'titulo-arauto-do-juizo': { nome: 'Arauto do Juízo' }, 'titulo-quem-ri-por-ultimo': { nome: 'Quem Ri por Último' } };
export const COLECIONADOR = { nome: 'Colecionador', frase: 'A prateleira já está pequena.', metas: [{ goal: 3, medal: 'bronze', coins: 15 }, { goal: 8, medal: 'prata', coins: 40 }, { goal: 15, medal: 'ouro', coins: 75 }], faz: (n) => `Ter ${n} itens para sempre` };
