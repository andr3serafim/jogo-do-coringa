import { attackPower, defensePower, fortressKeepsFront, fullDefense, type PlayerView, type PublicPlayer, type RulesConfig } from '@coringa/engine';
import { cardsText, cardText, type Names } from './text.ts';

const TRIGGER_TEXT = {
  ATTACK: 'o oponente declarou ataque',
  K_PLAYED: 'o oponente jogou K',
  DEVASTATION: 'o oponente lançou uma Devastação',
  REFLECT_PLAYED: 'o oponente respondeu ao seu golpe com Reflect',
} as const;

/** O que o jogador precisa decidir agora. */
export function phaseText(view: PlayerView): string {
  const phase = view.phase;
  switch (phase.kind) {
    case 'EQUIP':
      return 'Sua vez: Equipar (as numéricas vão para o campo na ordem de compra)';
    case 'RESURRECTION':
      return view.config.resurrectSameTurn
        ? 'Sua vez: Janela da Ressurreição (ressuscitar agora ou dispensar a oportunidade)'
        : 'Sua vez: Janela da Ressurreição (ressuscitar agora, antes do ataque, ou guardar)';
    case 'EXTRA_DRAW':
      return 'Sua vez: Compra extra da trinca (comprar 1 carta do monte agora ou dispensar)';
    case 'ORDER_CHOICE':
      return 'Sua vez: Escolha da iniciativa';
    case 'ATTACK_MAIN':
      return 'Sua vez: fase principal do turno de ataque';
    case 'LUCK_SLOT':
      if (phase.card.kind === 'NUM') return 'Sua vez: escolher a fileira da carta da Compra extra (com as duas cheias, também dá para descartar)';
      return phase.source === 'EXTRA_DRAW' ? 'Sua vez: usar a especial da Compra extra' : 'Sua vez: usar a especial sorteada pelo Slot da Sorte';
    case 'REACTION':
      return `Janela de reação: ${TRIGGER_TEXT[phase.trigger]}`;
    case 'GAME_OVER':
      return 'Fim de jogo';
  }
}

/** O escudo da Defesa Absoluta, ou os 4 Q depois dele, que seguram a frente da Defesa enquanto a fileira não estiver cheia (regra 7, com o ajuste de 2026-12-04). */
function defenseStatus(p: PublicPlayer, config: RulesConfig): string {
  if (p.absoluteDefense) return 'Defesa Absoluta (escudo)';
  if (!fullDefense(p, config)) return '';
  return fortressKeepsFront(p, config)
    ? `Fortaleza (${config.buffLimit} Q): a Defesa não perde a frente`
    : `Fortaleza (${config.buffLimit} Q): fileira cheia, a frente sai depois do ataque`;
}

/** O prêmio numérico do Slot preso à fileira, ao lado dela: " + Slot 7". */
function prizeText(p: PublicPlayer, row: 'ATK' | 'DEF'): string {
  const prizes = (p.luckPrizes ?? []).filter((prize) => prize.row === row);
  return prizes.length === 0 ? '' : `  + Slot ${prizes.map((prize) => cardText(prize.card)).join(' ')}`;
}

function playerBlock(label: string, p: PublicPlayer, hand: string, config: RulesConfig): string[] {
  const status = [p.reflect ? 'Reflect na mesa' : '', defenseStatus(p, config), p.resurrectionCount > 0 ? `Ressurreições: ${p.resurrectionCount}` : '']
    .filter(Boolean)
    .join(' · ');
  return [
    `${label.padEnd(5)} Vida ${p.hp}   Guarda: ${p.guard.length === 0 ? '—' : `${p.guard.length} K`}   Mão: ${hand}${status ? `   [${status}]` : ''}`,
    `      Bônus de Ataque: ${cardsText(p.attackBuffs)}   Bônus de Defesa: ${cardsText(p.defenseBuffs)}`,
    `      Ataque: ${cardsText(p.attackRow).padEnd(28)} ATK ${attackPower(p)}${prizeText(p, 'ATK')}`,
    `      Defesa: ${cardsText(p.defenseRow).padEnd(28)} DEF ${defensePower(p)}${prizeText(p, 'DEF')}`,
  ];
}

/** A mesa vista por quem joga no terminal: tudo o que a visão pública mostra + a própria mão. */
export function renderBoard(view: PlayerView, names: Names): string {
  const recent = view.graveyard.slice(-5).map(cardText).join(' ');
  const mausoleums = [
    view.mausoleum?.permanentOwner ? `Mausoléu permanente de ${names.of(view.mausoleum.permanentOwner)}` : '',
    ...[view.self, view.opponent].map((p) => p.temporaryMausoleumThroughRound === undefined ? '' : `Mausoléu temporário de ${names.of(p.id)}`),
  ].filter(Boolean).join(' + ');
  const locks = [view.self, view.opponent]
    .filter((p) => p.collectionBlockedThroughRound !== undefined && view.round <= p.collectionBlockedThroughRound)
    .map((p) => `coleta de ${names.of(p.id)} bloqueada até o fim da rodada ${p.collectionBlockedThroughRound}`);
  const lock = locks.length > 0 ? ` · ${locks.join(' · ')}` : '';
  const header = [
    `Rodada ${view.round} (${view.roundKind === 'EQUIP' ? 'Equipar' : 'Ataque'})`,
    `Monte ${view.deckCount}`,
    `${mausoleums || 'Cemitério'} ${view.graveyard.length}${recent ? ` (últimas: ${recent})` : ''}${lock}`,
    `Iniciativa: ${names.of(view.initiative)}`,
  ].join(' · ');
  return [
    header,
    ...playerBlock(names.of(view.opponent.id).toUpperCase(), view.opponent, `${view.opponent.handCount} cartas`, view.config),
    ...playerBlock('VOCÊ', view.self, cardsText(view.self.hand), view.config),
    phaseText(view),
  ].join('\n');
}
