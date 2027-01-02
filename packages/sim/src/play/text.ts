import type { Action, Card, Destination, EffectName, GameEvent, GameResult, PlayerId, PlayerView, RowName, SpecialResurrectionChoice } from '@coringa/engine';
import { attackPower, canReactivate, defensePower, resurrectionRows } from '@coringa/engine';

const SUIT: Record<string, string> = { copas: '♥', ouros: '♦', espadas: '♠', paus: '♣' };

/** "7♥", "J♠", "Selvagem". */
export function cardText(card: Card): string {
  if (card.kind === 'WILD') return 'Selvagem';
  const symbol = SUIT[card.suit];
  return card.kind === 'NUM' ? `${card.value}${symbol}` : `${card.kind}${symbol}`;
}

export const cardsText = (cards: Card[]): string => (cards.length === 0 ? '—' : cards.map(cardText).join(' '));

export const ROW_NAME: Record<RowName, string> = { ATK: 'Ataque', DEF: 'Defesa' };
/** A fileira com o artigo: "saiu do Ataque", "saiu da Defesa". */
const FROM_ROW: Record<RowName, string> = { ATK: 'do Ataque', DEF: 'da Defesa' };
/** "uma quadra no Ataque", "uma quadra na Defesa". */
const IN_ROW: Record<RowName, string> = { ATK: 'no Ataque', DEF: 'na Defesa' };
export const EFFECT_NAME: Record<EffectName, string> = { POISON: 'Veneno', DEATH: 'Morte', SILENCE: 'Silêncio', FREEZE: 'Congelamento', PURIFY: 'Purificação' };
const KEPT_WHY = { EMPTY_DEFENSE: 'Defesa vazia', NO_ATTACK: 'Sem ataque', FROZEN: 'Fileira congelada' } as const;

/** Nomes exibidos: "Você" / "Bot (greedy)", e a forma com "de" ("de você" / "do Bot (greedy)"). */
export interface Names {
  me: PlayerId;
  of(id: PlayerId): string;
  de(id: PlayerId): string;
}

export function namesFor(me: PlayerId, botLabel = 'Bot'): Names {
  return { me, of: (id) => (id === me ? 'Você' : botLabel), de: (id) => (id === me ? 'de você' : `do ${botLabel}`) };
}

/** Procura uma carta pelo id em tudo que a visão mostra. */
export function findCard(view: PlayerView, id: string): Card | undefined {
  const zones: Card[][] = [
    view.self.hand,
    view.self.pending,
    view.graveyard,
    ...[view.self, view.opponent].flatMap((p) => [p.attackRow, p.defenseRow, p.attackBuffs, p.defenseBuffs, p.guard]),
  ];
  return zones.flat().find((c) => c.id === id);
}

const idText = (view: PlayerView, id: string): string => {
  const card = findCard(view, id);
  return card ? cardText(card) : id;
};

export const DESTINATION_TEXT: Record<Destination, string> = {
  ATK: 'Fileira de Ataque',
  DEF: 'Fileira de Defesa',
  REPLACE_LAST_ATK: 'Trocar a última carta do Ataque',
  REPLACE_LAST_DEF: 'Trocar a última carta da Defesa',
  DISCARD: 'Descartar no cemitério',
};

/** As numéricas do Equipar na ordem dos destinos: a de `order` (E2 do sub-projeto 5) ou, sem ela, a de compra. */
function equipCards(action: Extract<Action, { type: 'EQUIP' }>, view: PlayerView): Array<Card | undefined> {
  return action.order ? action.order.map((id) => view.self.pending.find((c) => c.id === id)) : view.self.pending;
}

/** O J ou a Q a mais, com os Bônus cheios (regras 27). */
const reactivateText = (role: 'J' | 'Q'): string =>
  role === 'J' ? 'no lugar do último J: o Ataque Absoluto arma de novo' : 'no lugar da última Q: o escudo da Defesa Absoluta liga de novo';

/** Texto de uma ação legal, em pt-BR, como aparece no menu numerado. */
export function specialChoiceText(choice: SpecialResurrectionChoice, view: PlayerView): string {
  const card = idText(view, choice.cardId);
  const role = choice.wildAs ? ` como ${choice.wildAs}` : '';
  const action = choice.aceAction;
  if (action?.type === 'TRAP') return `${card}${role}, Armadilha em ${idText(view, action.targetId)}`;
  if (action?.type === 'STEAL') {
    const from = view.opponent.attackRow.some((target) => target.id === action.targetId) ? 'Ataque' : 'Defesa';
    return `${card}${role}, Roubo de ${idText(view, action.targetId)} da fileira de ${from} para ${ROW_NAME[action.row]}`;
  }
  if (choice.buffAction?.type === 'SACRIFICE') return `${card}${role}, Sacrifício de ${idText(view, choice.buffAction.targetId)}`;
  if (choice.buffAction?.type === 'DISCARD') return `${card}${role}, Descarte`;
  const kind = choice.wildAs ?? [...view.graveyard, ...(view.phase.kind === 'LUCK_SLOT' ? [view.phase.card] : [])].find((c) => c.id === choice.cardId)?.kind;
  if ((kind === 'J' || kind === 'Q') && canReactivate(view.config, view.self, kind)) return `${card}${role}, ${reactivateText(kind)}`;
  return `${card}${role}, equipamento ou devolução imediata`;
}

export function actionText(action: Action, view: PlayerView): string {
  const t = (id: string) => idText(view, id);
  switch (action.type) {
    case 'EQUIP':
      return `Equipar: ${equipCards(action, view)
        .map((c, i) => `${c ? cardText(c) : '?'} → ${DESTINATION_TEXT[action.destinations[i]]}`)
        .join(', ')}`;
    case 'DISCARD':
      return `Descartar ${action.cardIds.map(t).join(' + ')} (limite de especiais na mão)`;
    case 'CHOOSE_ORDER':
      return action.first ? 'Atacar primeiro' : 'Atacar em segundo';
    case 'DEFEND':
      return 'Defender';
    case 'PLAY_J':
      return `Jogar ${t(action.cardId)} como J ${canReactivate(view.config, view.self, 'J') ? reactivateText('J') : 'nos Bônus de Ataque'}`;
    case 'PLAY_Q':
      return `Jogar ${t(action.cardId)} como Q ${canReactivate(view.config, view.self, 'Q') ? reactivateText('Q') : 'nos Bônus de Defesa'}`;
    case 'PLAY_K':
      return `Pôr ${action.cardIds.length} K na Guarda (${action.cardIds.map(t).join(' ')})`;
    case 'TRAP':
      return `Armadilha com ${t(action.cardId)}: destruir ${t(action.targetId)} do oponente`;
    case 'SACRIFICE':
      return `Sacrificar ${t(action.cardId)} para destruir ${t(action.targetId)} do oponente`;
    case 'REFLECT':
      return `Responder com Reflect (${t(action.kId)} + ${t(action.jId)} + ${t(action.qId)})`;
    case 'CANCEL_REFLECT':
      return `Reflect contra Reflect: anular com ${t(action.kId)} + ${t(action.jId)} + ${t(action.qId)} da mão`;
    case 'RESURRECT': {
      // Com as duas fileiras cheias (ponto 16), ela entra no lugar da última.
      const entry = resurrectionRows(view.config, view.self)[action.row];
      if (entry.kind === 'REPLACE') {
        return `Ressuscitar ${t(action.cardId)} no lugar de ${cardText(entry.leaving)}, a última da fileira de ${ROW_NAME[action.row]} (que vai ao cemitério)`;
      }
      return `Ressuscitar ${t(action.cardId)} no fim da fileira de ${ROW_NAME[action.row]}`;
    }
    case 'STEAL':
      return `Roubar ${t(action.targetId)} do oponente com ${t(action.cardId)}, para o fim da fileira de ${ROW_NAME[action.row]}`;
    case 'RESURRECT_PLUS':
      return `Ressurreição S+: ${action.numeric ? `${t(action.numeric.cardId)} na fileira de ${ROW_NAME[action.numeric.row]} e ` : ''}${specialChoiceText(action.special, view)}`;
    case 'USE_LUCK_SPECIAL':
      return `${view.phase.kind === 'LUCK_SLOT' && view.phase.source === 'EXTRA_DRAW' ? 'Especial da Compra extra' : 'Especial do Slot'}: ${specialChoiceText(action.special, view)}`;
    case 'EXTRA_DRAW':
      return 'Compra extra: comprar 1 carta do monte e usar agora';
    case 'PLACE_EXTRA': {
      const card = view.phase.kind === 'LUCK_SLOT' ? cardText(view.phase.card) : 'a carta';
      const entry = resurrectionRows(view.config, view.self)[action.row];
      return entry.kind === 'REPLACE'
        ? `Pôr ${card} no lugar de ${cardText(entry.leaving)}, a última da fileira de ${ROW_NAME[action.row]} (que vai ao cemitério)`
        : `Pôr ${card} no fim da fileira de ${ROW_NAME[action.row]}`;
    }
    case 'DISCARD_EXTRA':
      return `Descartar ${view.phase.kind === 'LUCK_SLOT' ? cardText(view.phase.card) : 'a carta'} da Compra extra (vai ao cemitério, e nada muda na mesa)`;
    case 'FUSE_ACES':
      return `Mausoléu: fundir ${action.aceIds.map(t).join(' + ')} e escolher depois uma especial`;
    case 'SUPER_STEAL':
      return `Roubo S+ (${action.aceIds.map(t).join(' + ')}): roubar ${t(action.targetId)} dos Bônus de ${
        view.opponent.attackBuffs.some((c) => c.id === action.targetId) ? 'Ataque' : 'Defesa'
      } do oponente`;
    case 'DEVASTATE':
      return `Devastação (${t(action.kId)} + ${t(action.aId)} + ${t(action.xId)}): esvaziar a fileira de ${ROW_NAME[action.row]} do oponente`;
    case 'CAST_EFFECT':
      return `${EFFECT_NAME[action.effect]} (${action.cardIds.map(t).join(' + ')})${action.row ? ` na sua fileira de ${ROW_NAME[action.row]}` : ''}`;
    case 'DECLARE_ATTACK':
      return `Declarar o ataque (ATK ${attackPower(view.self)} contra DEF ${defensePower(view.opponent)})`;
    case 'END_TURN':
      return 'Encerrar o turno (Ataque vazio, sem ataque)';
    case 'PASS':
      if (view.phase.kind === 'EXTRA_DRAW') return 'Dispensar a Compra extra';
      return view.phase.kind === 'RESURRECTION' ? (view.config.resurrectSameTurn ? 'Dispensar a Ressurreição' : 'Guardar a Ressurreição') : 'Passar';
    case 'TIMEOUT':
      return 'Tempo esgotado';
    case 'FORFEIT':
      return 'Desistir';
  }
}

const REASON_TEXT: Record<Extract<GameResult, { kind: 'WIN' }>['reason'], string> = {
  HP: 'vida do oponente chegou a 0',
  EXODIA: 'Juízo Final',
  FORFEIT: 'W.O.',
};

export function resultText(result: GameResult, names: Names): string {
  return `Fim de jogo: ${names.of(result.winner)} venceu (${REASON_TEXT[result.reason]})`;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Uma linha de log por evento, já redigido por `viewEvents`. null = evento sem interesse no terminal. */
export function eventText(e: GameEvent, names: Names): string | null {
  const who = (id: PlayerId) => names.of(id);
  const de = (id: PlayerId) => names.de(id);
  switch (e.type) {
    case 'RoundStarted':
      return `\n══ Rodada ${e.round}: ${e.kind === 'EQUIP' ? 'Equipar' : 'Ataque'} ══`;
    case 'DeckReshuffled':
      return `O cemitério (${e.count} cartas) foi embaralhado e virou o novo monte`;
    case 'CardsDealt':
      return e.cards ? `${who(e.player)} recebeu: ${cardsText(e.cards)}` : `${who(e.player)} recebeu ${e.count} cartas`;
    case 'EquipSubmitted':
      return `${who(e.player)} confirmou o Equipar`;
    case 'CardsPlaced': {
      const parts = e.placements.map((p) => {
        const card = cardText(p.card);
        if (p.destination === 'DISCARD') return `${card} descartada`;
        const row = p.destination === 'ATK' || p.destination === 'REPLACE_LAST_ATK' ? 'Ataque' : 'Defesa';
        return p.replaced ? `${card} no lugar de ${cardText(p.replaced)} (${row})` : `${card} → ${row}`;
      });
      return `${who(e.player)} equipou: ${parts.length === 0 ? 'nada' : parts.join(', ')}`;
    }
    case 'OrderChosen':
      return e.defend === true ? `${who(e.player)} escolheu defender` : `${who(e.player)} escolheu atacar ${e.first ? 'primeiro' : 'em segundo'}`;
    case 'TurnStarted':
      return `→ Turno de ataque: ${who(e.player)}`;
    case 'BuffPlayed':
      return `${who(e.player)} jogou ${cardText(e.card)}${e.card.kind === 'WILD' ? ` como ${e.as}` : ''} ${e.replaced ? `no lugar de ${cardText(e.replaced)}${e.as === 'J' ? ': o Ataque Absoluto está armado de novo' : ''}` : `nos Bônus de ${e.as === 'J' ? 'Ataque' : 'Defesa'}`}`;
    case 'GuardPlayed':
      return `${who(e.player)} pôs ${e.cards.length} K na Guarda`;
    case 'TrapUsed': {
      const used = e.as ? `com ${cardText(e.card)} (como ${e.as})` : `(${cardText(e.card)})`;
      return `${who(e.player)} usou Armadilha ${used} e destruiu ${cardText(e.target)} ${de(e.targetOwner)}`;
    }
    case 'Sacrificed':
      return `${who(e.player)} sacrificou ${cardText(e.card)}${e.as ? ` (como ${e.as})` : ''} e destruiu ${cardText(e.target)} ${de(e.targetOwner)}`;
    case 'ReflectPlayed':
      return `${who(e.player)} respondeu com um Reflect!`;
    case 'ReflectCanceled':
      return `${who(e.player)} respondeu com outro Reflect: os dois se anulam e o golpe não acontece`;
    case 'ReflectTriggered':
      return `O Reflect ${de(e.owner)} devolveu ${e.damage} de dano`;
    case 'HandLimitPenalty':
      // A compra reduzida (regra 15) sai como FEWER: cada especial na mão é uma carta a menos.
      if (e.penalty === 'FEWER') return `${who(e.player)} comprou ${e.fewer} carta${e.fewer === 1 ? '' : 's'} a menos (especiais na mão)`;
      if (e.penalty === 'RETURN') return `Passou do limite de especiais: ${cardsText(e.cards)} ${de(e.player)} ${e.cards.length === 1 ? 'voltou' : 'voltaram'} ao monte, embaralhado`;
      return `${e.penalty === 'BURN' ? 'Passou do limite de especiais' : 'Descarte do limite de especiais'}: ${cardsText(e.cards)} ${de(e.player)} ao cemitério`;
    case 'InitiativeCapPenalty': {
      // A mesma frase na faixa e no histórico da web (spec 2026-12-01-limite-iniciativa §"Como a mesa mostra").
      const cards = e.cards.map(cardText);
      const list = cards.length <= 1 ? cards.join('') : `${cards.slice(0, -1).join(', ')} e ${cards[cards.length - 1]}`;
      const gone = `${list} ${plural(cards.length, 'foi', 'foram')} para o cemitério`;
      return e.player === names.me
        ? `Com a iniciativa, só 1 J e 1 Q por Equipar: ${gone}`
        : `${who(e.player)} tem a iniciativa: só 1 J e 1 Q por Equipar; ${gone}`;
    }
    case 'CardStolen':
      return `${who(e.player)} roubou ${cardText(e.card)} da fileira de ${ROW_NAME[e.fromRow]} ${de(e.from)} com ${cardText(e.ace)}${e.as ? ` (como ${e.as})` : ''} e a pôs na fileira de ${ROW_NAME[e.toRow]}`;
    case 'BuffStolen': {
      // A frase da faixa (spec 2026-12-03-roubo-s-mais §7.2): "Bot roubou o seu J♦" / "Você roubou o J♦ do Bot".
      const feminine = e.card.kind === 'Q';
      const card = cardText(e.card);
      return e.from === names.me
        ? `${who(e.player)} roubou ${feminine ? 'a sua' : 'o seu'} ${card} com o Roubo S+`
        : `${who(e.player)} roubou ${feminine ? 'a' : 'o'} ${card} ${de(e.from)} com o Roubo S+`;
    }
    case 'StealDamage':
      return e.blocked ? `O K ${de(e.victim)} anulou o dano do roubo (${e.value})` : `${who(e.victim)} levou ${e.damage} de dano do roubo`;
    case 'Healed':
      return `${who(e.player)} curou ${e.amount}${e.source === 'STEAL' ? ' com o roubo' : ' pela Defesa'}`;
    case 'LifeStealReady':
      return `Os 4 J ${de(e.player)} ficam: o Roubo de vida vale a partir do próximo ataque`;
    case 'LifeStolen':
      return `${who(e.player)} roubou ${e.amount} de vida (${e.percent}% de ${e.damage})`;
    case 'DevastationCast':
      return `${who(e.player)} lançou uma Devastação na fileira de ${ROW_NAME[e.row]} ${de(e.target)}!`;
    case 'RowDevastated':
      return `${e.reflected ? 'A Devastação voltou: ' : ''}${who(e.player)} perdeu a fileira de ${ROW_NAME[e.row]} (${e.cards.length} carta${e.cards.length === 1 ? '' : 's'})`;
    case 'DevastationCanceled':
      return e.reason === 'REFLECT_CLASH'
        ? `Reflect contra Reflect: a Devastação ${de(e.player)} não acontece`
        : e.reason === 'FROZEN'
          ? `O gelo na fileira ${de(e.player)} segurou a Devastação devolvida: nada cai`
          : `A Defesa Absoluta ${de(e.player)} anulou o Reflect: ninguém perde a fileira`;
    case 'ReactionWindowOpened':
    case 'ReactionWindowClosed':
      return null;
    case 'AttackDeclared':
      return `${who(e.player)} declarou o ataque`;
    case 'AbsoluteAttack':
      return `ATAQUE ABSOLUTO ${de(e.player)}!`;
    case 'DamageDealt':
      return `Ataque ${de(e.attacker)}: ${e.attack} contra ${e.defense} → ${e.damage} de dano`;
    case 'GuardBroken':
      return `${e.cards.length} ${plural(e.cards.length, 'K quebrou', 'K quebraram')} na Guarda ${de(e.player)}`;
    case 'DefenseBuffsBroken':
      return `${e.cards.length} Q ${de(e.player)} ${plural(e.cards.length, 'quebrou', 'quebraram')} no Reflect`;
    case 'BuffRemoved':
      return `${who(e.player)} perdeu ${cardsText(e.cards)} dos bônus`;
    case 'EffectCast':
      return `${who(e.player)} lançou ${EFFECT_NAME[e.effect]} com ${cardsText(e.cards)}${e.row ? ` na própria fileira de ${ROW_NAME[e.row]}` : ''}`;
    case 'PoisonTicked':
      return `O Veneno tirou ${e.damage} de vida ${de(e.player)}`;
    case 'DeathTicked': {
      const fell = e.cards.length === 0 ? `A Morte não achou cartas ${de(e.player)}` : `A Morte tirou 1 de ${e.cards.length} ${plural(e.cards.length, 'carta', 'cartas')} ${de(e.player)}`;
      return e.dead.length > 0 ? `${fell}; ${e.dead.length} ${plural(e.dead.length, 'foi', 'foram')} ao cemitério` : fell;
    }
    case 'EffectEnded': {
      const ended = e.row ? `O Congelamento na fileira de ${ROW_NAME[e.row]} ${de(e.player)}` : `${EFFECT_NAME[e.effect]} ${de(e.player)}`;
      return e.reason === 'PURIFIED' ? `${ended}: purificado` : `${ended}: acabou`;
    }
    case 'CardsRemovedFromRow':
      return e.cards.length === 0 ? null : `Saiu ${cardsText(e.cards)} ${FROM_ROW[e.row]} ${de(e.player)}`;
    case 'RowCardKept':
      // Regra 8 (decisoes.md 2026-11-30 (1) e (2), P3): a carta da frente que fica, com o motivo.
      return `${KEPT_WHY[e.reason]}: ${cardText(e.card)} ${de(e.player)} fica ${IN_ROW[e.row]}`;
    case 'QuadFormed':
      return `${who(e.player)} formou uma quadra de ${e.quad.value} ${IN_ROW[e.quad.row]}: +${e.quad.value} e 1 Ressurreição`;
    case 'QuadBroken':
      return `A quadra de ${e.quad.value} ${de(e.player)} se desfez`;
    case 'LuckPrizeLost':
      return `A quina de ${e.value} ${de(e.player)} se desfez: ${cardText(e.card)} voltou ao cemitério`;
    case 'LuckSlotDrawn':
      return `Slot da Sorte: saiu ${cardText(e.card)}${e.card.kind === 'NUM' ? ` (+${e.card.value} ${e.row === 'ATK' ? 'no Ataque' : 'na Defesa'}, enquanto a quina de ${e.value} durar)` : ''} para ${who(e.player)}`;
    case 'LuckSlotEmpty':
      return `O Slot da Sorte ${de(e.player)} não tinha carta para sortear`;
    case 'ExtraDrawEarned':
      return `A trinca de ${e.value} ${IN_ROW[e.row]} ${de(e.player)} vale uma Compra extra`;
    case 'ExtraDrawn':
      return `Compra extra: ${who(e.player)} comprou ${cardText(e.card)} pela trinca de ${e.value} ${IN_ROW[e.row]}`;
    case 'ExtraPlaced':
      return e.row ? `${who(e.player)} pôs ${cardText(e.card)} na fileira de ${ROW_NAME[e.row]}` : `${cardText(e.card)} ${de(e.player)} foi ao cemitério: ficou fora das fileiras`;
    case 'Resurrected':
      return `${who(e.player)} ressuscitou ${cardText(e.card)} na fileira de ${ROW_NAME[e.row]}`;
    case 'AbsoluteDefenseStarted':
      return `DEFESA ABSOLUTA ${de(e.player)}!`;
    case 'AbsoluteDefenseEnded':
      // Regra 7: só o escudo acaba; os 4 Q ficam e seguem segurando a frente da Defesa.
      return `O escudo da Defesa Absoluta ${de(e.player)} acabou; os 4 Q ficam na Fortaleza`;
    case 'InitiativeDecided': {
      const other = Object.keys(e.damage).find((id) => id !== e.player);
      const mine = e.damage[e.player] ?? 0;
      const theirs = other === undefined ? 0 : (e.damage[other] ?? 0);
      if (mine === theirs) return `Empate em dano (${mine} × ${theirs}): a iniciativa segue com ${e.player === names.me ? 'você' : who(e.player)}`;
      return `${who(e.player)} causou mais dano (${mine} × ${theirs}) e ${e.changed ? 'ficou com' : 'segue com'} a iniciativa`;
    }
    case 'Exodia':
      return `JUÍZO FINAL ${de(e.player)}!`;
    case 'MausoleumActivated':
      return `${who(e.player)} ativou o Mausoléu ${e.source === 'FUSION' ? 'permanente pela fusão de três Ases' : 'temporário pela terceira coleta'}`;
    case 'MausoleumExpired':
      return `O Mausoléu temporário ${de(e.player)} terminou`;
    case 'SpecialResurrected':
      return `${who(e.player)} recolheu ${cardText(e.card)} com Ressurreição S+: ${e.outcome === 'RETURNED' ? 'voltou ao cemitério' : e.outcome === 'USED' ? 'usada imediatamente' : 'equipada'}`;
    case 'LuckSpecialUsed':
      return `A especial ${e.source === 'EXTRA_DRAW' ? 'da Compra extra' : 'do Slot'} ${de(e.player)}, ${cardText(e.card)}: ${e.outcome === 'RETURNED' ? `${e.source === 'EXTRA_DRAW' ? 'foi' : 'voltou'} ao cemitério` : e.outcome === 'USED' ? 'usada na hora' : 'equipada'}`;
    case 'GameOver':
      return resultText(e.result, names);
  }
}
