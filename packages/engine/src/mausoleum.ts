import { isFrozen } from './effects.ts';
import { canReactivate } from './buff-block.ts';
import type {
  Card,
  GameEvent,
  GameState,
  PlayerId,
  PlayerState,
  PublicPlayer,
  ResurrectionAceAction,
  ResurrectionBuffAction,
  RulesConfig,
  SpecialCard,
  SpecialResurrectionChoice,
} from './types.ts';

/** As coletas numéricas pela Ressurreição que ativam o Mausoléu temporário (regra 11.5.1); a mesa mostra a contagem no placar. */
export const COLLECTIONS_TO_ACTIVATE = 3;

type MausoleumContext = Pick<GameState, 'config' | 'mausoleum'>;
type Owner = Pick<PlayerState, 'id' | 'temporaryMausoleumThroughRound'>;
type Collector = Owner & Pick<PlayerState, 'numericResurrectionProgress'>;

/** O Mausoléu é de cada jogador: o permanente de quem fundiu por último ou o temporário das três coletas. */
export function ownsMausoleum(source: Pick<GameState, 'mausoleum'>, player: Owner): boolean {
  return source.mausoleum?.permanentOwner === player.id || player.temporaryMausoleumThroughRound !== undefined;
}

export function ownsPermanentMausoleum(source: Pick<GameState, 'mausoleum'>, playerId: PlayerId): boolean {
  return source.mausoleum?.permanentOwner === playerId;
}

/**
 * O dono coleta a especial em cada quadra. Quem não é dono só a coleta na terceira numérica, que ativa o temporário. O Mausoléu do
 * adversário não interfere.
 */
export function canCollectSpecial(source: MausoleumContext, player: Collector, collectsNumeric: boolean): boolean {
  if (source.config.resurrectSameTurn !== true) return false;
  if (ownsMausoleum(source, player)) return true;
  return collectsNumeric && (player.numericResurrectionProgress ?? 0) + 1 >= COLLECTIONS_TO_ACTIVATE;
}

/** A contagem fica parada só para o dono de um Mausoléu. */
export function recordNumericCollection(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  if (s.config.resurrectSameTurn !== true || ownsMausoleum(s, p)) return;
  if (canCollectSpecial(s, p, true)) {
    activateMausoleum(s, p, ev);
  } else {
    p.numericResurrectionProgress = (p.numericResurrectionProgress ?? 0) + 1;
  }
}

export function activateMausoleum(s: GameState, p: PlayerState, ev: GameEvent[], aces?: SpecialCard[]): void {
  const previousPermanentOwner = s.mausoleum?.permanentOwner ?? null;
  p.numericResurrectionProgress = 0;
  if (aces) {
    s.mausoleum = { permanentOwner: p.id };
    ev.push({ type: 'MausoleumActivated', player: p.id, source: 'FUSION', previousPermanentOwner, aces });
    return;
  }
  // No Equipar, o temporário vale até o fim da rodada de Ataque seguinte (a primeira de Ataque é a 3).
  const through = s.roundKind === 'ATTACK' ? s.round : Math.max(3, s.round + 1);
  p.temporaryMausoleumThroughRound = through;
  ev.push({ type: 'MausoleumActivated', player: p.id, source: 'COLLECTIONS', previousPermanentOwner, temporaryThroughRound: through });
}

/** Fim da rodada de Ataque: cada temporário vencido sai, sem mexer no permanente nem no do outro jogador. */
export function expireMausoleum(s: GameState, ev: GameEvent[]): void {
  for (const p of s.players) {
    if (p.temporaryMausoleumThroughRound === undefined || s.round < p.temporaryMausoleumThroughRound) continue;
    delete p.temporaryMausoleumThroughRound;
    ev.push({ type: 'MausoleumExpired', player: p.id });
  }
}

type AceVictim = Pick<PublicPlayer, 'absoluteDefense' | 'attackBuffs' | 'defenseBuffs' | 'guard' | 'attackRow' | 'defenseRow' | 'effects'>;

/** As opções do Ás coletado seguem os alvos do Roubo comum e da Armadilha. */
export function resurrectionAceActions(victim: AceVictim): ResurrectionAceAction[] {
  if (victim.absoluteDefense) return [];
  const actions: ResurrectionAceAction[] = [];
  for (const card of [...victim.attackBuffs, ...victim.defenseBuffs, ...victim.guard]) {
    actions.push({ type: 'TRAP', targetId: card.id });
  }
  for (const card of [...(isFrozen(victim, 'ATK') ? [] : victim.attackRow), ...(isFrozen(victim, 'DEF') ? [] : victim.defenseRow)]) {
    for (const row of ['ATK', 'DEF'] as const) actions.push({ type: 'STEAL', targetId: card.id, row });
  }
  return actions;
}

type BuffOwner = Pick<PublicPlayer, 'attackBuffs' | 'defenseBuffs' | 'absoluteDefense' | 'absoluteSpent'>;
type BuffRules = Pick<RulesConfig, 'buffLimit' | 'lifeSteal'>;

/**
 * Regras 27: o que fazer com o J ou a Q que chega do cemitério, do Slot ou da Compra extra com os seus Bônus daquele papel cheios. `undefined` é
 * reativar (entra no lugar do último); cada Sacrifício mira um igual do oponente. Vazio: não há o que fazer, e a carta volta ao cemitério. Com
 * vaga nos Bônus, também vazio: ela entra direto, como sempre.
 */
export function fullBuffChoices(config: BuffRules, self: BuffOwner, victim: AceVictim, role: 'J' | 'Q'): (ResurrectionBuffAction | undefined)[] {
  const zone = role === 'J' ? 'attackBuffs' : 'defenseBuffs';
  if (config.lifeSteal === undefined || self[zone].length < config.buffLimit) return [];
  const targets = victim.absoluteDefense ? [] : victim[zone];
  return [...(canReactivate(config, self, role) ? [undefined] : []), ...targets.map((card): ResurrectionBuffAction => ({ type: 'SACRIFICE', targetId: card.id }))];
}

/**
 * As escolhas de uma especial que não vem da mão. `drawn`: a carta já saiu do Slot ou do monte, e com os Bônus cheios também pode ser descartada
 * (na coleta, basta não a recolher).
 */
export function specialResurrectionChoices(
  cards: readonly Card[],
  victim: AceVictim,
  owner?: { config: BuffRules; self: BuffOwner; drawn?: boolean },
): SpecialResurrectionChoice[] {
  const choices: SpecialResurrectionChoice[] = [];
  const pushBuff = (base: SpecialResurrectionChoice, role: 'J' | 'Q'): void => {
    const options = owner ? fullBuffChoices(owner.config, owner.self, victim, role) : [];
    if (options.length === 0) choices.push(base);
    else for (const buffAction of options) choices.push(buffAction ? { ...base, buffAction } : base);
    if (options.length > 0 && owner?.drawn) choices.push({ ...base, buffAction: { type: 'DISCARD' } });
  };
  const aceActions = resurrectionAceActions(victim);
  for (const card of cards) {
    if (card.kind === 'NUM') continue;
    const cardId = card.id;
    if (card.kind === 'WILD') {
      pushBuff({ cardId, wildAs: 'J' }, 'J');
      pushBuff({ cardId, wildAs: 'Q' }, 'Q');
    }
    if (card.kind === 'A' || card.kind === 'WILD') {
      const ace = card.kind === 'WILD' ? { cardId, wildAs: 'A' as const } : { cardId };
      if (aceActions.length === 0) choices.push(ace);
      else for (const aceAction of aceActions) choices.push({ ...ace, aceAction });
    } else if (card.kind === 'J' || card.kind === 'Q') {
      pushBuff({ cardId }, card.kind);
    } else {
      choices.push({ cardId });
    }
  }
  return choices;
}
