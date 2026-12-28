// O catálogo das aparências (spec dos decks e raças, §2.3 e §4.4): o que é pequeno e síncrono, os rótulos, o nome de cada criatura e de cada
// artefato e a cor de metal do valor e do naipe. As URLs das imagens ficam nos módulos de cada pacote, pedidos por `import()` (`load.ts`).
// A arte pintada, quando vier, troca os `.webp` com os mesmos nomes e, se preciso, as cores daqui.
import type { DeckId, RaceId } from '@coringa/protocol';
import type { ArtKey, PackId } from '../model/looks.ts';

export interface CardMeta {
  name: string;
  /** A cor de metal do valor, do naipe, do anel e da aura (`#rrggbb`). */
  metal: string;
}

/** O nome na tela. O Bestial já se chamou Bestiário, e o id ficou: salas, replays e escolhas guardadas o usam. */
export const DECK_LABEL: Record<DeckId, string> = {
  cordel: 'Cordel',
  bestiario: 'Bestial',
  celestial: 'Celestial',
  humano: 'Humano',
  egito: 'Egípcio',
};

/**
 * O verso de cada deck (spec §4.3), nas cartas da mão do oponente: duas cores e uma borda, em classes, sem imagem. O do Cordel é o de hoje
 * (as listras de tinta e papel); os outros têm fio de ouro: o Bestial, violeta escuro; o Celestial, azul; o Humano, vinho; o Egípcio,
 * verde de faiança. As cores moram em variáveis do `styles.css` (`--verso-*`), que o verso da carta do momento também usa.
 */
export const BACK_CLASS: Record<DeckId, string> = {
  cordel: 'border-tinta bg-[repeating-linear-gradient(45deg,var(--color-tinta)_0_2px,var(--color-papel)_2px_4px)]',
  bestiario: 'border-[color:var(--verso-fio)] bg-[repeating-linear-gradient(45deg,var(--verso-bestiario-1)_0_2px,var(--verso-bestiario-2)_2px_4px)]',
  celestial: 'border-[color:var(--verso-fio)] bg-[repeating-linear-gradient(45deg,var(--verso-celestial-1)_0_2px,var(--verso-celestial-2)_2px_4px)]',
  humano: 'border-[color:var(--verso-fio)] bg-[repeating-linear-gradient(45deg,var(--verso-humano-1)_0_2px,var(--verso-humano-2)_2px_4px)]',
  egito: 'border-[color:var(--verso-fio)] bg-[repeating-linear-gradient(45deg,var(--verso-egito-1)_0_2px,var(--verso-egito-2)_2px_4px)]',
};
export const RACE_LABEL: Record<RaceId, string> = { bufao: 'Bufão', egipcio: 'Egípcio', real: 'Corte Real', bestial: 'Bestial', celeste: 'Celestial' };

/**
 * O par de cada deck: o Coringa da mesma raça, como na progressão (spec 2026-12-23-progressao-design.md §2.1, "cada um com o Coringa dele").
 * No seletor, a ordem dos Coringas sai daqui, a dos decks: o par fica junto. É só desenho: misturar deck e Coringa segue valendo.
 */
export const DECK_RACE: Record<DeckId, RaceId> = { cordel: 'bufao', bestiario: 'bestial', celestial: 'celeste', humano: 'real', egito: 'egipcio' };

const EGYPT_GOLD = '#ffd98a';
const ROYAL_GOLD = '#f6d47e';
const MOONLIT_BONE = '#f2dcb0';
const STARLIT_SILVER = '#dfe8ff';

/** Por pacote e chave: o nome da criatura ou do artefato e a cor de metal. */
export const ART_META: Record<PackId, Partial<Record<ArtKey, CardMeta>>> = {
  bestiario: {
    '02': { name: 'Morcego', metal: '#d9cdb8' },
    '03': { name: 'Aranha', metal: '#cfdad6' },
    '04': { name: 'Lobo', metal: '#d6e2f2' },
    '05': { name: 'Urso', metal: '#ead9a8' },
    '06': { name: 'Grifo', metal: '#ffe9b8' },
    '07': { name: 'Fênix', metal: '#ffe2b0' },
    '08': { name: 'Hidra', metal: '#f0e0a0' },
    '09': { name: 'Kraken', metal: '#f0d995' },
    '10': { name: 'Lusacan', metal: '#e8e2ff' },
  },
  celestial: {
    '02': { name: 'Borboleta', metal: '#d6e6ff' },
    '03': { name: 'Beija-flor', metal: '#d9f2e6' },
    '04': { name: 'Cervo Branco', metal: '#f0e6b8' },
    '05': { name: 'Unicórnio', metal: '#f2e0ff' },
    '06': { name: 'Pégaso', metal: '#f2f6ff' },
    '07': { name: 'Leão Alado', metal: '#ffe9a8' },
    '08': { name: 'Águia Gigante', metal: '#ffe9b8' },
    '09': { name: 'Baleia Celeste', metal: '#dfe9ff' },
    '10': { name: 'Arcanjo', metal: '#ffe27a' },
  },
  egipcio: {
    K: { name: 'Máscara do Faraó', metal: EGYPT_GOLD },
    J: { name: 'Khopesh de Rá', metal: EGYPT_GOLD },
    Q: { name: 'Escudo de Hórus', metal: EGYPT_GOLD },
    A: { name: 'Adaga de Set', metal: EGYPT_GOLD },
    WILD: { name: 'Ídolo de Anúbis', metal: EGYPT_GOLD },
  },
  humano: {
    '02': { name: 'Guerreiro', metal: '#ead8c2' },
    '03': { name: 'Arqueiro', metal: '#dcdcc4' },
    '04': { name: 'Assassino', metal: '#d4dde8' },
    '05': { name: 'Cavaleiro Negro', metal: '#e2dad2' },
    '06': { name: 'Rei Bárbaro', metal: '#ffdfb0' },
    '07': { name: 'Alta Sacerdotisa', metal: '#fff0c8' },
    '08': { name: 'Arquimago', metal: '#f4e6c0' },
    '09': { name: 'Paladino', metal: '#ffe6a0' },
    '10': { name: 'O Imortal', metal: '#ffd98c' },
  },
  egito: {
    '02': { name: 'Escaravelho Amaldiçoado', metal: '#d6ecc4' },
    '03': { name: 'Escorpião Negro', metal: '#f6dcb8' },
    '04': { name: 'Múmia', metal: '#efe4cc' },
    '05': { name: 'Serpente Apófis', metal: '#ffd6bc' },
    '06': { name: 'Ísis', metal: '#d2f6ea' },
    '07': { name: 'Escorpião Rei', metal: '#ffe2a6' },
    '08': { name: 'Anúbis', metal: '#e8edf2' },
    '09': { name: 'Hórus', metal: '#ffe9b0' },
    '10': { name: 'Rá', metal: '#ffe07a' },
  },
  real: {
    K: { name: 'Coroa do Rei', metal: ROYAL_GOLD },
    J: { name: 'Espada do Paladino', metal: ROYAL_GOLD },
    Q: { name: 'Escudo do Paladino', metal: ROYAL_GOLD },
    A: { name: 'Lâminas do Assassino', metal: ROYAL_GOLD },
    WILD: { name: 'Bufão Real', metal: ROYAL_GOLD },
  },
  bestial: {
    K: { name: 'Coroa do Alfa', metal: MOONLIT_BONE },
    J: { name: 'Presa do Ancestral', metal: MOONLIT_BONE },
    Q: { name: 'Escudo de Carapaça', metal: MOONLIT_BONE },
    A: { name: 'Armadilha do Caçador', metal: MOONLIT_BONE },
    WILD: { name: 'Bode Bufão', metal: MOONLIT_BONE },
  },
  celeste: {
    K: { name: 'Coroa da Aurora', metal: STARLIT_SILVER },
    J: { name: 'Lança do Amanhecer', metal: STARLIT_SILVER },
    Q: { name: 'Égide da Lua', metal: STARLIT_SILVER },
    A: { name: 'Adaga do Eclipse', metal: STARLIT_SILVER },
    WILD: { name: 'Lua Bufona', metal: STARLIT_SILVER },
  },
};
