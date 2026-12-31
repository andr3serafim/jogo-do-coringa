// O que cada botão de jogada especial diz no balão (segurar no celular, parar o mouse no PC): o nome, o que faz e as cartas que pede (pedido
// do autor, 2026-12-31). Frases curtas, de ler no meio da partida: a regra inteira fica no guia das especiais.
import type { FaceKind } from '@coringa/engine';
import { PLAY_TEXT } from './copy.ts';
import { castLabel, EFFECT_NAME } from './effect-copy.ts';

export interface SkillHelp {
  name: string;
  effect: string;
  /** As cartas pedidas, na ordem desenhada. */
  cards?: readonly FaceKind[];
  /** O que pede, em palavras, quando não são especiais da mão. */
  asks?: string;
}

const HELP = {
  PLAY_J: { name: PLAY_TEXT.PLAY_J, cards: ['J'], effect: 'Soma 1 ao multiplicador do seu Ataque. Com 4 J, arma o Ataque Absoluto.' },
  PLAY_Q: { name: PLAY_TEXT.PLAY_Q, cards: ['Q'], effect: 'Soma 1 ao multiplicador da sua Defesa. Com 4 Q, liga a Defesa Absoluta.' },
  PLAY_K: { name: 'Guarda', cards: ['K'], effect: 'Cada K segura um ataque e quebra. Com 4 K na Guarda, o Juízo Final.' },
  REACTIVATE_J: { name: PLAY_TEXT.REACTIVATE_J, cards: ['J'], effect: 'O J entra no lugar do último e arma o Ataque Absoluto de novo.' },
  REACTIVATE_Q: { name: PLAY_TEXT.REACTIVATE_Q, cards: ['Q'], effect: 'A Q entra no lugar da última e liga o escudo de novo.' },
  TRAP: { name: PLAY_TEXT.TRAP, cards: ['A'], effect: 'Destrói um J, uma Q ou um K em campo do oponente.' },
  'SACRIFICE:J': { name: PLAY_TEXT.SACRIFICE, cards: ['J'], effect: 'Descarta o seu J para destruir um J do oponente.' },
  'SACRIFICE:Q': { name: PLAY_TEXT.SACRIFICE, cards: ['Q'], effect: 'Descarta a sua Q para destruir uma Q do oponente.' },
  'STEAL:ATK': { name: 'Roubar para o Ataque', cards: ['A'], effect: 'Leva uma numérica do oponente para o seu Ataque. Ele perde o valor em vida, e você cura.' },
  'STEAL:DEF': { name: 'Roubar para a Defesa', cards: ['A'], effect: 'Leva uma numérica do oponente para a sua Defesa. Ele perde o valor em vida, e você cura.' },
  SUPER_STEAL: { name: PLAY_TEXT.SUPER_STEAL, cards: ['A', 'A'], effect: 'Leva um J ou uma Q dos Bônus do oponente para os seus.' },
  FUSE_ACES: { name: 'Mausoléu permanente', cards: ['A', 'A', 'A'], effect: 'Você recolhe 1 especial do cemitério agora, e mais 1 a cada quadra sua.' },
  'devastate-ATK': { name: 'Devastar o Ataque', cards: ['K', 'A', 'J'], effect: 'Esvazia a fileira de Ataque do oponente. Só o Reflect responde.' },
  'devastate-DEF': { name: 'Devastar a Defesa', cards: ['K', 'A', 'Q'], effect: 'Esvazia a fileira de Defesa do oponente. Só o Reflect responde.' },
  reflect: { name: 'Reflect', cards: ['K', 'J', 'Q'], effect: 'Devolve o ataque ou a Devastação a quem lançou.' },
  cancel: { name: 'Anular o Reflect', cards: ['K', 'J', 'Q'], effect: 'O seu Reflect contra o dele: os dois se anulam, e o golpe não acontece.' },
  POISON: { name: EFFECT_NAME.POISON, cards: ['A', 'J'], effect: 'O oponente perde 50 de vida em cada uma das 3 próximas rodadas de Ataque. O K não segura, e o Veneno não mata.' },
  DEATH: { name: EFFECT_NAME.DEATH, cards: ['K', 'J'], effect: 'Por 5 rodadas, cada numérica em campo do oponente perde 1. Com 0, vai ao cemitério.' },
  SILENCE: { name: EFFECT_NAME.SILENCE, cards: ['K', 'Q'], effect: 'Por 2 turnos dele, o oponente fica sem combos e sem Absolutos.' },
  'FREEZE:ATK': { name: castLabel('FREEZE', 'ATK'), cards: ['A', 'Q'], effect: 'Por 3 rodadas, nenhuma carta sai do seu Ataque, nem por Roubo ou Devastação.' },
  'FREEZE:DEF': { name: castLabel('FREEZE', 'DEF'), cards: ['A', 'Q'], effect: 'Por 3 rodadas, nenhuma carta sai da sua Defesa, nem por Roubo ou Devastação.' },
  PURIFY: { name: EFFECT_NAME.PURIFY, cards: ['A', 'K'], effect: 'Tira de você o Veneno, a Morte e o Silêncio. Funciona em silêncio.' },
  'extra-draw': { name: 'Compra extra', asks: 'Uma trinca sua', effect: 'Compra 1 carta do monte e usa na hora.' },
  resurrect: { name: 'Ressuscitar', asks: 'Uma quadra sua', effect: 'Traz uma numérica do cemitério para uma fileira sua.' },
} as const satisfies Record<string, SkillHelp>;

const lookup = (key: string): SkillHelp | undefined => (Object.hasOwn(HELP, key) ? HELP[key as keyof typeof HELP] : undefined);

/** A ajuda pela chave da jogada (`PLAY_K:2` pede dois K). Sem entrada, o botão fica sem balão. */
export function skillHelp(key: string, reactivates = false): SkillHelp | undefined {
  const [kind, extra] = key.split(':');
  if (reactivates) return kind === 'PLAY_J' ? HELP.REACTIVATE_J : HELP.REACTIVATE_Q;
  if (kind === 'PLAY_K' && Number(extra) > 1) return { ...HELP.PLAY_K, cards: Array.from({ length: Number(extra) }, () => 'K' as const) };
  return lookup(key) ?? lookup(kind!);
}

export const asksLabel = (help: SkillHelp): string => (help.cards?.length === 1 ? 'Carta' : help.cards ? 'Combinação' : 'Pede');

/** O balão em palavras, para o leitor de tela: a descrição do botão. */
export const askedText = (help: SkillHelp): string => `${help.effect} ${asksLabel(help)}: ${help.cards ? help.cards.join(' + ') : help.asks}.`;
