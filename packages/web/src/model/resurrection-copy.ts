// Os textos da Ressurreição no instante da quadra (ponto 16 do playtest): o painel da janela depois da revelação do Equipar e o passo
// da fileira no cemitério, com a troca da última carta e a carta da quadra que não sai. Moram aqui, e não no `copy.ts`, para a sessão
// do bloco A (que mexe no `copy.ts`) e esta não se cruzarem; os rótulos que já existiam ("Ressuscitar", o título do cemitério) ficam lá.
import { buffBlock, type Card, type PlayerView, type RowName, type SpecialResurrectionChoice } from '@coringa/engine';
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

/** Consequência de uma coleta permitida que devolve a carta à pilha. */
export function specialReturnText(view: PlayerView, card: Card, choice: SpecialResurrectionChoice): string | undefined {
  const role = choice.wildAs ?? card.kind;
  const reason = role === 'A' && !choice.aceAction ? 'O Ás está sem alvo para Armadilha ou Roubo.'
    : (role === 'J' || role === 'Q') && buffBlock(view, role) === 'BUFF_LIMIT' ? `Os Bônus de ${ROW_NAME[role === 'J' ? 'ATK' : 'DEF']} estão cheios.`
    : undefined;
  if (!reason) return undefined;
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

/** A linha do que cada jogada imediata do Ás recolhido faz, ao lado do botão. */
export const ACE_ACTION_LINE = {
  TRAP: 'Quebra uma J, Q ou K dele. Vai ao cemitério junto com o Ás.',
  'STEAL:ATK': 'Leva uma numérica das fileiras dele para o fim do seu Ataque.',
  'STEAL:DEF': 'Leva uma numérica das fileiras dele para o fim da sua Defesa.',
} as const;
