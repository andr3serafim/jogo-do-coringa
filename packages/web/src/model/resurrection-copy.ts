// Os textos da Ressurreição no instante da quadra (ponto 16 do playtest): o painel da janela depois da revelação do Equipar e o passo
// da fileira no cemitério, com a troca da última carta e a carta da quadra que não sai. Moram aqui, e não no `copy.ts`, para a sessão
// do bloco A (que mexe no `copy.ts`) e esta não se cruzarem; os rótulos que já existiam ("Ressuscitar", o título do cemitério) ficam lá.
import { buffBlock, lifeStealActive, type Card, type PlayerView, type RowName, type SpecialResurrectionChoice } from '@coringa/engine';
import { cardText, ROW_NAME } from '@coringa/sim/text';

/** O título do painel da janela. */
export const RESURRECTION_WINDOW_TITLE = 'Ressurreição agora';
/** O texto do painel, para quem decide. */
export const RESURRECTION_WINDOW_TEXT =
  'Você formou quadra na revelação: pode ressuscitar agora, antes do ataque, ou guardar a Ressurreição para depois.';
/** O texto do painel, para quem espera o outro decidir. */
export const resurrectionWaitingText = (name: string): string => `${name} formou quadra e decide se ressuscita agora`;
/** O botão que passa a janela: a Ressurreição fica guardada. */
export const KEEP_RESURRECTION_LABEL = 'Guardar';
export const DISCARD_RESURRECTION_LABEL = 'Dispensar';
export const SAME_TURN_WINDOW_TEXT = 'Você formou quadra na revelação. Recolha agora, antes do ataque, ou dispense esta oportunidade.';
export const FUSION_COLLECTION_LABEL = 'Recolher especial';
export const FUSION_WINDOW_TEXT = 'Você ergueu o Mausoléu. Recolha uma especial do Mausoléu ou dispense esta oportunidade.';
export const fusionWaitingText = (name: string): string => `${name} ergueu o Mausoléu e decide se recolhe uma especial.`;

/** O Slot da Sorte sorteou uma especial que pede escolha (o diálogo do dono). */
export const LUCK_DIALOG_TITLE = 'Slot da Sorte';
export const LUCK_SPECIAL_LABEL = 'Especial do Slot';
export const LUCK_PICK_TEXT = 'O Slot sorteou esta especial do cemitério. Escolha como usá-la.';
/** O painel do dono, no lugar da barra, e a espera de quem vê o Slot do outro. */
export const LUCK_PANEL_TITLE = 'Slot da Sorte';
export const LUCK_PANEL_TEXT = 'Uma especial saiu no sorteio. Escolha como usá-la.';
export const LUCK_CHOOSE_LABEL = 'Escolher a especial';
export const luckWaitingText = (name: string): string => `${name} tirou uma especial no Slot da Sorte e decide como usá-la.`;

/** A Compra extra (regras 20; nome do autor, 2026-12-22): o botão do turno, o painel, o diálogo e a espera de quem vê a do outro. */
export const EXTRA_DRAW_LABEL = 'Compra extra';
export const EXTRA_DRAW_DETAIL = 'Sua trinca vale 1 carta do monte, usada agora, antes do ataque';
/** A janela dela logo depois da revelação do Equipar (regras 24): o painel do dono e a espera de quem vê a do outro. */
export const EXTRA_WINDOW_TEXT = 'Sua trinca vale 1 carta do monte. Compre agora, ou a oportunidade se perde.';
export const extraWindowWaitingText = (name: string): string => `${name} formou trinca e decide se usa a Compra extra`;
export const EXTRA_CHOOSE_LABEL = 'Usar a carta';
export const extraPanelText = (card: Card, discardable = false): string =>
  `Você comprou ${cardText(card)}. ${card.kind !== 'NUM' ? 'Escolha como usá-la' : discardable ? 'Escolha a fileira dela ou descarte' : 'Escolha a fileira dela'}.`;
/** O descarte da numérica comprada (regras 29), com as duas fileiras cheias: o botão e a linha de baixo dele. */
export const EXTRA_DISCARD_LABEL = 'Descartar';
export const extraDiscardDetail = (card: Card): string => `${cardText(card)} vai ao cemitério, e nada muda na mesa`;
export const extraWaitingText = (name: string, card: Card): string =>
  `${name} comprou ${cardText(card)} na Compra extra e decide ${card.kind === 'NUM' ? 'a fileira dela' : 'como usá-la'}.`;

/** Consequência de uma coleta permitida que devolve a carta à pilha. */
export function specialReturnText(view: PlayerView, card: Card, choice: SpecialResurrectionChoice): string | undefined {
  const role = choice.wildAs ?? card.kind;
  if (choice.buffAction) return undefined;
  const reason = role === 'A' && !choice.aceAction ? 'O Ás está sem alvo para Armadilha ou Roubo.'
    : (role === 'J' || role === 'Q') && buffBlock(view, role) === 'BUFF_LIMIT' ? `Os Bônus de ${ROW_NAME[role === 'J' ? 'ATK' : 'DEF']} estão cheios.`
    : role === 'K' && buffBlock(view, 'K') === 'BUFF_LIMIT' ? 'A Guarda já está no limite de K.'
    : undefined;
  if (!reason) return undefined;
  // O Slot da Sorte e a Compra extra não são coleta: não consome oportunidade nem inicia a trava (spec do Slot, item 5).
  if (view.phase.kind === 'LUCK_SLOT') return `${reason} A especial volta ao cemitério.`;
  // A coleta da fusão não inicia a trava (spec §3); a da quadra, sim.
  const fusion = view.phase.kind === 'RESURRECTION' && view.phase.source === 'FUSION';
  return fusion
    ? `${reason} A especial volta ao cemitério e consome a oportunidade.`
    : `${reason} A especial volta ao cemitério, consome a oportunidade e inicia a trava.`;
}

/** A linha de baixo da fileira, quando a ressuscitada entra no lugar da última. */
export const resurrectReplaceDetail = (card: Card): string => `no lugar de ${cardText(card)}, que vai ao cemitério`;
/** O total da fileira, antes e depois da Ressurreição (o mesmo número que a mesa mostra). */
export const resurrectTotalText = (before: number, after: number): string => `total ${before} → ${after}`;
/** A fileira que não aceita: a última carta é da quadra. */
export const resurrectProtectedText = (row: RowName, card: Card): string =>
  `${ROW_NAME[row]}: a última, ${cardText(card)}, é da quadra e não sai`;

/** O passo do papel do Selvagem recolhido (o modal de coleta, 2026-12-15). */
export const WILD_ROLE_PROMPT = 'Como o Selvagem volta?';
export const EXTRA_WILD_PROMPT = 'Como usar o Selvagem?';

/**
 * O J ou a Q que chega do Slot, da Compra extra ou do cemitério com os Bônus cheios (regras 27): o que fazer com a carta. O nome de cada saída
 * e a linha do que ela faz, ao lado do botão.
 */
export type BuffChoiceKind = 'REACTIVATE' | 'SACRIFICE' | 'DISCARD';
export const BUFF_CHOICE_TEXT: Record<BuffChoiceKind, string> = { REACTIVATE: 'Reativar', SACRIFICE: 'Sacrificar', DISCARD: 'Descartar' };
export const buffChoicePrompt = (role: 'J' | 'Q'): string => (role === 'J' ? 'Os seus 4 J já estão na mesa. O que fazer com este?' : 'As suas 4 Q já estão na mesa. O que fazer com esta?');
export function buffChoiceLine(kind: BuffChoiceKind, role: 'J' | 'Q', view: PlayerView): string {
  if (kind === 'REACTIVATE') {
    return role === 'J'
      ? 'Entra no lugar do último J e arma o Ataque Absoluto. O Roubo de vida volta depois dele.'
      : 'Entra no lugar da última Q e liga o escudo da Defesa Absoluta.';
  }
  if (kind === 'SACRIFICE') return role === 'J' ? 'Vai ao cemitério e leva junto 1 J dele.' : 'Vai ao cemitério e leva junto 1 Q dele.';
  return role === 'J' && lifeStealActive(view.self, view.config) ? 'Vai ao cemitério, e o Roubo de vida continua.' : 'Vai ao cemitério, e nada muda na mesa.';
}

/** A linha do que cada jogada imediata do Ás recolhido faz, ao lado do botão. */
export const ACE_ACTION_LINE = {
  TRAP: 'Destrói um J, um Q ou um K dele.',
  'STEAL:ATK': 'Rouba uma numérica dele para o seu Ataque: ele perde o valor e você cura.',
  'STEAL:DEF': 'Rouba uma numérica dele para a sua Defesa: ele perde o valor e você cura.',
} as const;
