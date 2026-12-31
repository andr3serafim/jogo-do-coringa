// O texto curto do botão barrado por regra (spec `2026-12-02-botao-barrado-balao-design.md` §4): o balão, a dica e o fim do nome
// acessível. Os códigos são os do motor (`blockedActions`); nenhuma regra mora aqui.
import type { BlockReason, NoPlayReason, SpecialCard } from '@coringa/engine';
import { noPlayReasonText } from './copy.ts';

/** O balão da segunda do mesmo tipo no Equipar do começo (o texto do autor, 2026-12-22, com o limite de 2026-12-24); também o papel já ocupado, no Selvagem. */
export const OPENING_LIMIT_TEXT = 'Só é possível equipar uma de cada tipo (J, Q e K) em cada rodada inicial.';

/** O balão do K com a Guarda cheia (regras 19: a Guarda nunca passa do limite de K). */
export const GUARD_FULL_TEXT = 'A Guarda já está no limite de K.';

/** `role` é o papel posto nos Bônus (J ou Q) ou na Guarda (K); o escudo não depende dele. */
export function blockedText(reason: BlockReason, role: 'J' | 'Q' | 'K' | null, opponent: string, buffLimit: number): string {
  switch (reason) {
    case 'BUFF_LIMIT':
      if (role === 'K') return GUARD_FULL_TEXT;
      return role === 'J' ? `Ataque Absoluto: os ${buffLimit} J já estão nos Bônus.` : `Os ${buffLimit} ${role} já estão nos Bônus.`;
    case 'INITIATIVE_LIMIT':
      return `Com a iniciativa: só 1 ${role} por turno.`;
    case 'TARGET_PROTECTED':
      return `${opponent} está com o escudo.`;
    case 'SILENCED':
      return 'Em silêncio: sem combos.';
    // Os do momento (a jogada é da sua fase principal): a janela de reação, sua ou dele, e o turno dele.
    case 'WRONG_PHASE':
      return 'Só no seu turno, fora da reação.';
    case 'NOT_YOUR_TURN':
      return 'Só no seu turno.';
  }
}

/**
 * O Roubo S+ barrado (spec 2026-12-03-roubo-s-mais §7.1): a zona sua cheia do papel dos alvos (`role`; com J e Q, `null`: as duas), ou
 * o escudo, com o texto de hoje.
 */
export function superStealBlockedText(reason: BlockReason, role: 'J' | 'Q' | 'K' | null, opponent: string, buffLimit: number): string {
  if (reason !== 'BUFF_LIMIT') return blockedText(reason, role, opponent, buffLimit);
  if (role === 'J') return `Seus Bônus de ataque já têm ${buffLimit} J.`;
  if (role === 'Q') return `Seus Bônus de defesa já têm ${buffLimit} Q.`;
  return `Seus Bônus já têm ${buffLimit} J e ${buffLimit} Q.`;
}

/** A Ressurreição sem fileira: as duas cheias, com a última de cada uma na quadra. */
export const RESURRECT_BOTH_PROTECTED_TEXT = 'As quadras protegem as duas fileiras.';

/** O balão curto da carta da mão sem jogada (spec §4.1); o texto longo segue só para o leitor de tela (`noPlaysText`). */
export function cardBalloonText(card: SpecialCard, reason: NoPlayReason | null, opponent: string, buffLimit: number): string {
  switch (reason) {
    case 'EQUIP_ROUND':
      return 'Especiais só nas rodadas de Ataque.';
    // Regras 25: uma de cada tipo em cada uma das duas primeiras rodadas. O Selvagem (regras 26) só chega aqui com as vagas do J e da Q ocupadas.
    case 'OPENING_LIMIT':
      return card.kind === 'WILD' ? 'O Selvagem entra como J ou Q, e os dois já foram equipados nesta rodada.' : OPENING_LIMIT_TEXT;
    case 'OPENING_DONE':
      return 'Você já fechou o Equipar desta rodada.';
    case 'OPENING_KIND':
      // O Selvagem só cai aqui nas partidas de antes das regras 26.
      return card.kind === 'A' ? 'Nas rodadas iniciais, o Ás não se equipa.' : 'Nas rodadas iniciais, só J, Q e K se equipam.';
    case 'FUSION_COLLECTION':
      return 'Escolha a especial do Mausoléu primeiro.';
    case 'LUCK_SLOT_CHOICE':
      return 'Decida a carta que saiu primeiro.';
    case 'ORDER_CHOICE':
      return 'Espere a escolha da ordem.';
    case 'OPPONENT_TURN':
      return 'Espere a sua vez.';
    case 'REACTION_TRAP_ONLY':
      return 'Na reação, só o A responde.';
    case 'REACTION_REFLECT':
    case 'REACTION_DEVASTATION':
      return 'Só o Reflect responde.';
    case 'NO_TARGET':
      return `${opponent} não tem alvo.`;
    case 'NO_GUARD_TARGET':
      return `A Guarda de ${opponent} está vazia.`;
    case 'TARGET_PROTECTED':
      return blockedText(reason, null, opponent, buffLimit);
    case 'NO_ROLE':
      return 'O Selvagem não tem uso agora.';
    // O motor dá estes ao J e à Q; ao K, só a Guarda cheia.
    case 'BUFF_LIMIT':
    case 'INITIATIVE_LIMIT':
      return blockedText(reason, card.kind === 'Q' ? 'Q' : card.kind === 'K' ? 'K' : 'J', opponent, buffLimit);
    case 'GAME_OVER':
    case null:
      return noPlayReasonText(card, reason, opponent, buffLimit);
  }
}

/** Os outros apagados (spec §4): o Equipar sem nada posto e as pontas do replay. */
export const NOTHING_TO_UNDO_TEXT = 'Nada para desfazer ainda.';
export const NOTHING_TO_RESET_TEXT = 'Nada para recomeçar ainda.';
export const REPLAY_AT_START_TEXT = 'Você está no início.';
export const REPLAY_AT_END_TEXT = 'O replay chegou ao fim.';
