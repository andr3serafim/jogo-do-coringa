// As dicas que passam enquanto a pessoa espera um oponente (spec 2026-12-22-busca-casual §2.2; textos aprovados pelo autor no protótipo). As
// sete combinações saem da consulta de ataques especiais, sem cópia; os números das outras são conferidos por teste, jogando no motor.
import type { FaceKind, Rank } from '@coringa/engine';
import { SPECIALS_GUIDE_SECTIONS, type SpecialCombo } from './specials-guide-copy.ts';

/** O que se desenha: uma numérica, uma especial, o Coringa Selvagem, ou o escudo e a espada da mesa. */
export type TipFigure = Rank | FaceKind | 'WILD' | 'SHIELD' | 'SWORD';

export interface SearchTip {
  id: string;
  name: string;
  /** Quando a combinação vale, em negrito antes do texto. */
  when?: string;
  text: string;
  cards: readonly TipFigure[];
}

/** Quanto tempo cada dica fica, sem ninguém mexer. */
export const TIP_MS = 8_000;

/** A Defesa Absoluta perde a última frase da consulta (a da Fortaleza, que tem dica própria), para caber no painel. */
function comboText({ id, effect }: SpecialCombo): string {
  const end = 'só o Ataque Absoluto fura.';
  return id === 'ABSOLUTE_DEFENSE' ? effect.slice(0, effect.indexOf(end) + end.length) : effect;
}

const COMBOS: readonly SearchTip[] = SPECIALS_GUIDE_SECTIONS.flatMap((section) => section.items).map((combo) => ({
  id: combo.id,
  name: combo.name,
  when: combo.when,
  text: comboText(combo),
  cards: combo.cards,
}));

export const SEARCH_TIPS: readonly SearchTip[] = [
  ...COMBOS,
  {
    id: 'QUAD',
    name: 'Quadra',
    cards: [7, 7, 7, 7],
    text: 'Quatro cartas do mesmo valor na mesma fileira somam esse valor mais uma vez e dão uma Ressurreição: uma numérica volta do cemitério.',
  },
  {
    id: 'LUCK_SLOT',
    name: 'Slot da Sorte',
    cards: [7, 7, 7, 7, 7],
    text: 'Cinco cartas iguais na mesma fileira sorteiam uma carta do cemitério. Se for numérica, ela soma na fileira enquanto a quina durar.',
  },
  {
    id: 'TEMPORARY_MAUSOLEUM',
    name: 'Mausoléu temporário',
    cards: [10, 7, 8],
    text: 'A terceira numérica que você recolhe do cemitério ergue um Mausoléu. Enquanto ele durar, cada quadra traz também uma especial.',
  },
  { id: 'J', name: 'J, bônus de ataque', cards: ['J', 'J'], text: 'Cada J soma 1 ao multiplicador do seu ataque: com 2 J, ele vale × 3. Cabem 4.' },
  { id: 'Q', name: 'Q, bônus de defesa', cards: ['Q', 'Q'], text: 'Cada Q soma 1 ao multiplicador da sua defesa: com 2 Q, ela vale × 3. Cabem 4.' },
  { id: 'K', name: 'K, a Guarda', cards: ['K'], text: 'Um K na Guarda segura sozinho o dano inteiro de um ataque, e quebra.' },
  { id: 'HEAL', name: 'Cura', cards: ['K', 'K'], text: 'Com 2 K ou mais na Guarda, cada numérica que sai da sua Defesa para o cemitério cura você.' },
  {
    id: 'STEAL',
    name: 'Roubo',
    cards: ['A', 10],
    text: 'No seu turno, o Ás rouba uma numérica. O oponente perde o valor dela, com o bônus da fileira, e você cura o mesmo tanto.',
  },
  {
    id: 'TRAP',
    name: 'Armadilha',
    cards: ['A', 'J'],
    text: 'Guarde um Ás para a vez do oponente: quando ele atacar, destrua um J, uma Q ou um K dele antes da conta.',
  },
  { id: 'WILD', name: 'Coringa Selvagem', cards: ['WILD'], text: 'Vale como J, Q ou A, à sua escolha. Nunca como K.' },
  { id: 'SACRIFICE', name: 'Sacrifício', cards: ['J', 'J'], text: 'Descarte um J para destruir um J do oponente, ou uma Q para destruir uma Q dele.' },
  {
    id: 'FORTRESS',
    name: 'Fortaleza',
    cards: ['Q', 'Q', 'Q', 'Q'],
    text: 'Com as 4 Q nos Bônus, a carta da frente da sua Defesa não sai depois dos ataques. Só com a fileira cheia ela volta a sair.',
  },
  {
    id: 'DEFEND',
    name: 'Defender',
    cards: ['SHIELD'],
    text: 'Quem tem a iniciativa pode defender em vez de atacar: a Defesa base dobra até o fim da rodada, mas você não reage.',
  },
  { id: 'INITIATIVE', name: 'Iniciativa', cards: ['SWORD'], text: 'Ela fica com quem causou mais dano na rodada. O dano do Roubo não conta.' },
  { id: 'QUEUE', name: 'A fila', cards: [10, 7], text: 'A primeira carta da fileira é a primeira a sair. Pense na ordem antes de confirmar o Equipar.' },
  {
    id: 'FULL_HAND',
    name: 'Mão cheia',
    cards: ['J', 'Q', 'K', 'A'],
    text: 'Você guarda no máximo 4 especiais. E cada uma na mão é uma carta a menos no próximo Equipar.',
  },
  { id: 'EMPTY_DEFENSE', name: 'Defesa vazia', cards: [10], text: 'Atacou uma Defesa vazia? A carta da frente do seu Ataque fica na fileira.' },
  {
    id: 'EXTRA_DRAW',
    name: 'Compra extra',
    cards: [7, 7, 7],
    text: 'Sem a iniciativa, forme uma trinca no turno ou no Equipar, da rodada 4 em diante, e ganhe uma carta do monte.',
  },
];

/** As dicas em outra ordem (Fisher–Yates), sem mexer na lista. `random` devolve em [0, 1). */
export function shuffleTips(tips: readonly SearchTip[], random: () => number): SearchTip[] {
  const out = [...tips];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
