import type {
  Card,
  GameEvent,
  GameState,
  PlayerState,
  PublicPlayer,
  ResurrectionAceAction,
  SpecialCard,
  SpecialResurrectionChoice,
} from './types.ts';

const COLLECTIONS_TO_ACTIVATE = 3;

type MausoleumContext = Pick<GameState, 'config' | 'mausoleum'>;
type Collector = Pick<PlayerState, 'id' | 'numericResurrectionProgress'>;

function hasMausoleum(source: MausoleumContext): boolean {
  return source.mausoleum?.permanentOwner != null || source.mausoleum?.temporary != null;
}

export function canCollectSpecial(source: MausoleumContext, player: Collector, collectsNumeric: boolean): boolean {
  if (source.config.resurrectSameTurn !== true) return false;
  if (source.mausoleum?.permanentOwner === player.id || source.mausoleum?.temporary?.owner === player.id) return true;
  return collectsNumeric && !hasMausoleum(source) && (player.numericResurrectionProgress ?? 0) + 1 >= COLLECTIONS_TO_ACTIVATE;
}

export function recordNumericCollection(s: GameState, p: PlayerState, ev: GameEvent[]): void {
  if (s.config.resurrectSameTurn !== true || hasMausoleum(s)) return;
  if (canCollectSpecial(s, p, true)) {
    activateMausoleum(s, p, ev);
  } else {
    p.numericResurrectionProgress = (p.numericResurrectionProgress ?? 0) + 1;
  }
}

export function activateMausoleum(s: GameState, p: PlayerState, ev: GameEvent[], aces?: SpecialCard[]): void {
  const previousPermanentOwner = s.mausoleum?.permanentOwner ?? null;
  const mausoleum = aces
    ? { permanentOwner: p.id, temporary: s.mausoleum?.temporary ?? null }
    : {
        permanentOwner: previousPermanentOwner,
        temporary: {
          owner: p.id,
          expiresAfterAttackRound: s.roundKind === 'ATTACK' ? s.round : Math.max(3, s.round + 1),
        },
      };
  s.mausoleum = mausoleum;
  p.numericResurrectionProgress = 0;
  ev.push({
    type: 'MausoleumActivated',
    player: p.id,
    source: aces ? 'FUSION' : 'COLLECTIONS',
    mausoleum,
    previousPermanentOwner,
    ...(aces ? { aces } : {}),
  });
}

export function expireMausoleum(s: GameState, ev: GameEvent[]): void {
  const temporary = s.mausoleum?.temporary;
  if (!temporary || s.round < temporary.expiresAfterAttackRound) return;
  const mausoleum = { permanentOwner: s.mausoleum?.permanentOwner ?? null, temporary: null };
  s.mausoleum = mausoleum;
  ev.push({ type: 'MausoleumExpired', player: temporary.owner, mausoleum });
}

type AceVictim = Pick<PublicPlayer, 'absoluteDefense' | 'attackBuffs' | 'defenseBuffs' | 'guard' | 'attackRow' | 'defenseRow'>;

/** As opções do Ás coletado seguem os alvos do Roubo comum e da Armadilha. */
export function resurrectionAceActions(victim: AceVictim): ResurrectionAceAction[] {
  if (victim.absoluteDefense) return [];
  const actions: ResurrectionAceAction[] = [];
  for (const card of [...victim.attackBuffs, ...victim.defenseBuffs, ...victim.guard]) {
    actions.push({ type: 'TRAP', targetId: card.id });
  }
  for (const card of [...victim.attackRow, ...victim.defenseRow]) {
    for (const row of ['ATK', 'DEF'] as const) actions.push({ type: 'STEAL', targetId: card.id, row });
  }
  return actions;
}

export function specialResurrectionChoices(cards: Card[], victim: AceVictim): SpecialResurrectionChoice[] {
  const choices: SpecialResurrectionChoice[] = [];
  const aceActions = resurrectionAceActions(victim);
  for (const card of cards) {
    if (card.kind === 'NUM') continue;
    const cardId = card.id;
    if (card.kind === 'WILD') choices.push({ cardId, wildAs: 'J' }, { cardId, wildAs: 'Q' });
    if (card.kind === 'A' || card.kind === 'WILD') {
      const ace = card.kind === 'WILD' ? { cardId, wildAs: 'A' as const } : { cardId };
      if (aceActions.length === 0) choices.push(ace);
      else for (const aceAction of aceActions) choices.push({ ...ace, aceAction });
    } else {
      choices.push({ cardId });
    }
  }
  return choices;
}
