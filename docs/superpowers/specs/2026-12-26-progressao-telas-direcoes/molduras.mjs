// As oito patentes (progressão, spec §3.5) e a insígnia de cada uma: as imagens do jogo (`packages/web/src/assets/patentes/`, saídas do gerador em
// `packages/web/art/gerador/insignias.ts`), embutidas uma vez só no CSS do protótipo. A foto e a placa do nível ficam por cima.
import { readFileSync } from 'node:fs';

export const PATENTES = [
  { id: 'aprendiz', nome: 'Aprendiz', de: 1 },
  { id: 'escudeiro', nome: 'Escudeiro', de: 5 },
  { id: 'cavaleiro', nome: 'Cavaleiro', de: 10 },
  { id: 'barao', nome: 'Barão', de: 15 },
  { id: 'dama', nome: 'Dama', de: 20 },
  { id: 'rei', nome: 'Rei', de: 30 },
  { id: 'as', nome: 'Ás', de: 40 },
  { id: 'coringa', nome: 'Coringa', de: 50 },
];

export const moldura = (id) => `<i class="px-moldura" data-insignia="${id}" aria-hidden="true"></i>`;
const pasta = new URL('../../../../packages/web/src/assets/patentes/', import.meta.url);
export const estilos = () => PATENTES.map(({ id }) => `[data-insignia='${id}'] { background-image: url(data:image/webp;base64,${readFileSync(new URL(`${id}.webp`, pasta)).toString('base64')}); }`).join('\n');
