// Jogadas da mesa a partir de `legalActions` (spec §1.5, passo 2, e §3.4). Puro: sem React nem DOM.
//
// `legalActions` devolve representantes canônicos (a primeira carta de cada tipo), mas o motor aceita
// qualquer carta da mão do mesmo tipo. Por isso a mesa compara pelo papel (`roleKey`): tipo de jogada,
// tipo de carta e alvo, nunca o id de uma carta da mão. Nenhuma regra do jogo mora aqui: só se
// reaproveita o que a lista legal já diz, trocando a carta canônica pela que o jogador tocou.
import {
  canReactivate,
  attackPower,
  blockedActions,
  defensePower,
  legalActions,
  resurrectionRows,
  type BlockedAction,
  type BlockReason,
  type Card,
  type NumCard,
  type PlayerView,
  type Rank,
  type RowName,
  type SpecialCard,
  type SpecialResurrectionChoice,
} from '@coringa/engine';
import type { PlayerAction } from '@coringa/protocol';
import { castLabel } from './effect-copy.ts';
import { asRoleText, guardText, PLAY_TEXT, STEAL_TEXT, targetText, type BuffZone, type RowZone, type TargetZone } from './copy.ts';

export interface Target {
  id: string;
  zone: TargetZone;
  label: string;
}

export interface CardPlay {
  /** Estável dentro da carta: `PLAY_J`, `TRAP`, `SACRIFICE:Q`, `PLAY_K:2`. */
  key: string;
  label: string;
  /** `null`: a jogada não pede alvo. */
  targets: Target[] | null;
  make(targetId?: string): PlayerAction;
  /** `PLAY_J` e `PLAY_Q` com os Bônus cheios (regras 27): a carta entra no lugar da última e reativa o Absoluto. */
  reactivates?: true;
}

/** Uma jogada que só uma regra barra (`blockedActions`), com o código do motor: aparece apagada e explica, nunca é mandada. */
export type BlockedPlay = CardPlay & { reason: BlockReason };

/** Uma fileira em que a ressuscitada pode entrar: no fim (`leaving: null`) ou no lugar da última. */
export interface ResurrectRowOption {
  row: RowName;
  leaving: NumCard | null;
  total: { before: number; after: number };
}

export type NumericCollection = { cardId: string; row: RowName };
type FuseAces = Extract<PlayerAction, { type: 'FUSE_ACES' }>;
export type SpecialCollections = ReadonlyMap<string, readonly SpecialResurrectionChoice[]>;

export const numericCollectionKey = (numeric?: NumericCollection): string => numeric ? `${numeric.row}:${numeric.cardId}` : '';

export const specialCollectionKey = (special?: SpecialResurrectionChoice): string => {
  if (!special) return '';
  const { cardId, wildAs, aceAction, buffAction } = special;
  return JSON.stringify([
    cardId, wildAs, aceAction?.type, aceAction?.targetId, aceAction?.type === 'STEAL' ? aceAction.row : undefined,
    ...(buffAction ? [buffAction.type, buffAction.type === 'SACRIFICE' ? buffAction.targetId : undefined] : []),
  ]);
};

export function groupSpecialCollections(choices: Iterable<SpecialResurrectionChoice>): SpecialCollections {
  const byCard = new Map<string, SpecialResurrectionChoice[]>();
  for (const choice of choices) {
    const group = byCard.get(choice.cardId);
    if (group) group.push(choice);
    else byCard.set(choice.cardId, [choice]);
  }
  return byCard;
}

export interface TablePlays {
  /** Id da carta da mão → jogadas com ela. Cartas sem jogada não aparecem. */
  byCard: Map<string, CardPlay[]>;
  /** As barradas por regra, no mesmo agrupamento de `byCard`; uma carta pode estar nas duas. */
  blockedByCard: Map<string, BlockedPlay[]>;
  reflect: PlayerAction | null;
  cancelReflect: PlayerAction | null;
  /** A Devastação (F3), uma por fileira do oponente: a de menos Selvagens. */
  devastate: PlayerAction[];
  /** A Devastação barrada (pelo escudo dele ou pelo seu Silêncio), uma por fileira. */
  devastateBlocked: PlayerAction[];
  /** O Reflect e o Reflect contra Reflect que o Silêncio cala. */
  reflectBlocked: PlayerAction | null;
  cancelBlocked: PlayerAction | null;
  /**
   * Um item por valor no cemitério; `rows` só com as fileiras que aceitam (ponto 16: com as duas cheias, a ressuscitada entra no lugar
   * da última, `leaving`), e o total da fileira na mesa antes e depois (`attackPower`/`defensePower` do motor).
   */
  resurrect: { cardId: string; value: Rank; rows: ResurrectRowOption[] }[];
  /** Especial por carta para cada seleção numérica legal (chave vazia quando a numérica é dispensável). */
  resurrectionPlus: ReadonlyMap<string, SpecialCollections>;
  /** A especial que o Slot da Sorte sorteou: as escolhas do dono (`USE_LUCK_SPECIAL`), por carta; vazio fora da fase `LUCK_SLOT`. */
  luckSpecial: SpecialCollections;
  /** Há Compra extra a usar (regras 20). */
  extraDraw: boolean;
  /** A numérica da Compra extra: as fileiras que aceitam, com a que sai e o total, como na Ressurreição; vazio fora dela. */
  extraRows: ResurrectRowOption[];
  /** A numérica da Compra extra também pode ser descartada (regras 29: com as duas fileiras cheias). */
  extraDiscard: boolean;
  /** As fileiras que não aceitam porque a última é da quadra (`resurrectionRows`): a carta que não sai. */
  resurrectBlocked: { row: RowName; last: NumCard }[];
  finish: { type: 'DECLARE_ATTACK' } | { type: 'END_TURN' } | null;
  pass: boolean;
}

/** As jogadas legais de quem vê `view`, sem `TIMEOUT` nem `FORFEIT` (que o motor nunca lista). */
export function legalFor(view: PlayerView): PlayerAction[] {
  return legalActions(view).filter((a): a is PlayerAction => a.type !== 'TIMEOUT' && a.type !== 'FORFEIT');
}

/** Cartas da mão e do próprio campo, por id. */
function ownCards(view: PlayerView): Map<string, SpecialCard> {
  const { hand, attackBuffs, defenseBuffs, guard } = view.self;
  return new Map([...hand, ...attackBuffs, ...defenseBuffs, ...guard].map((c) => [c.id, c]));
}

/** Ids de carta (mão, cemitério ou campo) de uma ação; o alvo e a fileira ficam de fora. */
function cardIdsOf(action: PlayerAction): string[] {
  switch (action.type) {
    case 'PLAY_J':
    case 'PLAY_Q':
    case 'TRAP':
    case 'SACRIFICE':
    case 'STEAL':
    case 'RESURRECT':
      return [action.cardId];
    case 'PLAY_K':
    case 'DISCARD':
    case 'CAST_EFFECT':
      return action.cardIds;
    case 'SUPER_STEAL':
    case 'FUSE_ACES':
      return action.aceIds;
    case 'REFLECT':
    case 'CANCEL_REFLECT':
      return [action.kId, action.jId, action.qId];
    case 'DEVASTATE':
      return [action.kId, action.aId, action.xId];
    default:
      return [];
  }
}

/**
 * A jogada sem os ids das cartas da mão: cada id da mão vira o `kind` da carta (`J`, `Q`, `K`, `A`,
 * `WILD`) e cada id do cemitério vira `NUM:<valor>`. Os ids de alvo (cartas do oponente) e de campo
 * ficam como estão. Os campos entram numa ordem fixa por tipo, então o formato do objeto não importa.
 */
export function roleKey(action: PlayerAction, view: PlayerView): string {
  const inHand = new Map<string, string>(view.self.hand.map((c) => [c.id, c.kind]));
  for (const c of view.graveyard) if (c.kind === 'NUM') inHand.set(c.id, `NUM:${c.value}`);
  const role = (id: string): string => inHand.get(id) ?? id;
  // O alvo do Roubo: na mesma fileira, numéricas de mesmo valor dão o mesmo roubo (o motor aceita qualquer uma).
  const stolen = (id: string): string => {
    for (const [row, cards] of [['ATK', view.opponent.attackRow], ['DEF', view.opponent.defenseRow]] as const) {
      const card = cards.find((c) => c.id === id);
      if (card) return `${row}:${card.value}`;
    }
    return id;
  };
  switch (action.type) {
    case 'PLAY_J':
    case 'PLAY_Q':
      return `${action.type}|${role(action.cardId)}`;
    case 'PLAY_K':
      return `PLAY_K|${action.cardIds.map(role).join(',')}`;
    case 'DISCARD':
      return `DISCARD|${action.cardIds.map(role).sort().join(',')}`;
    case 'TRAP':
    case 'SACRIFICE':
      return `${action.type}|${role(action.cardId)}|${action.targetId}`;
    case 'REFLECT':
    case 'CANCEL_REFLECT':
      return `${action.type}|${role(action.kId)}|${role(action.jId)}|${role(action.qId)}`;
    case 'RESURRECT':
      return `RESURRECT|${role(action.cardId)}|${action.row}`;
    case 'RESURRECT_PLUS':
      return `RESURRECT_PLUS|${numericCollectionKey(action.numeric)}|${specialCollectionKey(action.special)}`;
    case 'USE_LUCK_SPECIAL':
      return `USE_LUCK_SPECIAL|${specialCollectionKey(action.special)}`;
    case 'PLACE_EXTRA':
      return `PLACE_EXTRA|${action.row}`;
    case 'DISCARD_EXTRA':
      return 'DISCARD_EXTRA';
    case 'FUSE_ACES':
      return `FUSE_ACES|${action.aceIds.map(role).sort().join(',')}`;
    case 'STEAL':
      return `STEAL|${role(action.cardId)}|${stolen(action.targetId)}|${action.row}`;
    case 'SUPER_STEAL':
      return `SUPER_STEAL|${action.aceIds.map(role).sort().join(',')}|${action.targetId}`;
    case 'DEVASTATE':
      return `DEVASTATE|${role(action.kId)}|${role(action.aId)}|${role(action.xId)}|${action.row}`;
    case 'CAST_EFFECT':
      return `CAST_EFFECT|${action.effect}|${action.cardIds.map(role).join(',')}|${action.row ?? ''}`;
    case 'EQUIP':
      return `EQUIP|${action.destinations.join(',')}`;
    case 'CHOOSE_ORDER':
      return `CHOOSE_ORDER|${action.first}`;
    case 'DEFEND':
    case 'DECLARE_ATTACK':
    case 'END_TURN':
    case 'EXTRA_DRAW':
    case 'PASS':
      return action.type;
  }
}

/** `action` é uma das jogadas legais pelo papel, e não repete uma carta (o motor recusa `DUPLICATE_CARDS`). */
export function isLegal(action: PlayerAction, legal: PlayerAction[], view: PlayerView): boolean {
  const ids = cardIdsOf(action);
  if (new Set(ids).size !== ids.length) return false;
  const key = roleKey(action, view);
  return legal.some((l) => l.type === action.type && roleKey(l, view) === key);
}

interface Group {
  key: string;
  label: string;
  build(targetId?: string): PlayerAction;
  targets: Target[] | null;
}

interface OpponentCard {
  id: string;
  card: SpecialCard | NumCard;
  zone: TargetZone;
}

/** Cartas do oponente que podem ser alvo, por id: as especiais (Armadilha, Sacrifício) e as numéricas (o Roubo). */
export function opponentTargets(view: PlayerView): Map<string, OpponentCard> {
  const out = new Map<string, OpponentCard>();
  const zones: BuffZone[] = ['attackBuffs', 'defenseBuffs', 'guard'];
  for (const zone of zones) for (const card of view.opponent[zone]) out.set(card.id, { id: card.id, card, zone });
  const rows: Array<[RowZone, NumCard[]]> = [
    ['attackRow', view.opponent.attackRow],
    ['defenseRow', view.opponent.defenseRow],
  ];
  for (const [zone, cards] of rows) for (const card of cards) out.set(card.id, { id: card.id, card, zone });
  return out;
}

const FUSION_COMPOSITION = ['3 Ases', '2 Ases e 1 Selvagem', '1 Ás e 2 Selvagens', '3 Selvagens'];

function fusionPlays(card: SpecialCard, hand: ReadonlyMap<string, SpecialCard>, actions: FuseAces[]): CardPlay[] {
  const options = actions.flatMap((base) => {
    const kinds = base.aceIds.map((id) => hand.get(id)?.kind);
    const index = kinds.indexOf(card.kind);
    if (index < 0) return [];
    const aceIds: FuseAces['aceIds'] = [...base.aceIds];
    // A carta tocada ocupa uma vaga do seu tipo nesta composição canônica.
    if (!aceIds.includes(card.id)) aceIds[index] = card.id;
    return [{ aceIds, wilds: kinds.filter((kind) => kind === 'WILD').length }];
  }).sort((a, b) => a.wilds - b.wilds);
  const label = card.kind === 'WILD' ? asRoleText('A', PLAY_TEXT.FUSE_ACES) : PLAY_TEXT.FUSE_ACES;
  return options.map(({ aceIds, wilds }) => ({
    key: `FUSE_ACES:${wilds}`,
    label: options.length === 1 ? label : `${label} (${FUSION_COMPOSITION[wilds]})`,
    targets: null,
    make: () => ({ type: 'FUSE_ACES', aceIds }),
  }));
}

/** As jogadas da carta `card`: cada jogada legal feita com uma carta do mesmo tipo, trocando pela tocada. */
function playsOf(card: SpecialCard, view: PlayerView, legal: PlayerAction[], targets: Map<string, OpponentCard>): CardPlay[] {
  const kindInHand = new Map(view.self.hand.map((c) => [c.id, c.kind]));
  const sameKind = (id: string): boolean => kindInHand.get(id) === card.kind;
  const kings = view.self.hand.filter((c) => c.kind === 'K');
  const groups = new Map<string, Group>();

  const add = (
    key: string,
    role: 'J' | 'Q' | 'A' | null,
    text: string,
    build: (targetId?: string) => PlayerAction,
    target?: OpponentCard,
  ): void => {
    let group = groups.get(key);
    if (!group) {
      const label = card.kind === 'WILD' && role !== null ? asRoleText(role, text) : text;
      group = { key, label, build, targets: target ? [] : null };
      groups.set(key, group);
    }
    if (target && !group.targets!.some((t) => t.id === target.id)) {
      group.targets!.push({ id: target.id, zone: target.zone, label: targetText(target.card, target.zone) });
    }
  };

  for (const entry of legal) {
    switch (entry.type) {
      case 'PLAY_J':
      case 'PLAY_Q': {
        if (!sameKind(entry.cardId)) break;
        const type = entry.type;
        const role = type === 'PLAY_J' ? 'J' : 'Q';
        add(type, role, canReactivate(view.config, view.self, role) ? PLAY_TEXT[`REACTIVATE_${role}`] : PLAY_TEXT[type], () => ({ type, cardId: card.id }));
        break;
      }
      case 'PLAY_K': {
        if (card.kind !== 'K') break;
        const count = entry.cardIds.length;
        const others = kings.filter((k) => k.id !== card.id).map((k) => k.id);
        add(`PLAY_K:${count}`, null, guardText(count, kings.length), () => ({
          type: 'PLAY_K',
          cardIds: [card.id, ...others.slice(0, count - 1)],
        }));
        break;
      }
      case 'TRAP': {
        const target = targets.get(entry.targetId);
        if (!sameKind(entry.cardId) || !target) break;
        add('TRAP', 'A', PLAY_TEXT.TRAP, (targetId) => ({ type: 'TRAP', cardId: card.id, targetId: targetId! }), target);
        break;
      }
      case 'SACRIFICE': {
        const target = targets.get(entry.targetId);
        if (!sameKind(entry.cardId) || !target) break;
        // O papel do Selvagem no Sacrifício é o do alvo: J abate J, Q abate Q.
        const role = target.zone === 'attackBuffs' ? 'J' : 'Q';
        add(
          `SACRIFICE:${role}`,
          role,
          PLAY_TEXT.SACRIFICE,
          (targetId) => ({ type: 'SACRIFICE', cardId: card.id, targetId: targetId! }),
          target,
        );
        break;
      }
      case 'STEAL': {
        const target = targets.get(entry.targetId);
        if (!sameKind(entry.cardId) || !target || target.card.kind !== 'NUM') break;
        // O motor lista uma numérica por fileira e valor; a mesa oferece todas as de mesmo valor (o roubo é o mesmo).
        const value = target.card.value;
        const row = entry.row;
        const build = (targetId?: string): PlayerAction => ({ type: 'STEAL', cardId: card.id, targetId: targetId!, row });
        for (const other of targets.values()) {
          if (other.zone === target.zone && other.card.kind === 'NUM' && other.card.value === value) {
            add(`STEAL:${row}`, 'A', STEAL_TEXT[row], build, other);
          }
        }
        break;
      }
      case 'SUPER_STEAL': {
        // Um botão só (spec 2026-12-03-roubo-s-mais §5): a carta tocada é um dos Ases do par canônico (o de menos Selvagens), e o outro
        // sai da mão sozinho. Com A, A e Selvagem, o par é A + A e o Selvagem não oferece o Roubo S+.
        const target = targets.get(entry.targetId);
        if (!target) break;
        const pair = entry.aceIds.map((id) => kindInHand.get(id));
        const mine = pair.indexOf(card.kind);
        if (mine < 0) break;
        const partner = view.self.hand.find((c) => c.kind === pair[1 - mine] && c.id !== card.id);
        if (!partner) break;
        const build = (targetId?: string): PlayerAction => ({ type: 'SUPER_STEAL', aceIds: [card.id, partner.id], targetId: targetId! });
        add('SUPER_STEAL', 'A', PLAY_TEXT.SUPER_STEAL, build, target);
        break;
      }
      case 'CAST_EFFECT': {
        // Um botão por efeito (no Congelamento, um por fileira): a tocada é uma do par, e a outra sai da mão sozinha.
        const { effect, row } = entry;
        const pair = entry.cardIds.map((id) => kindInHand.get(id));
        const mine = pair.indexOf(card.kind);
        const partner = mine < 0 ? undefined : view.self.hand.find((c) => c.kind === pair[1 - mine] && c.id !== card.id);
        if (!partner) break;
        const cardIds: [string, string] = mine === 0 ? [card.id, partner.id] : [partner.id, card.id];
        add(row === undefined ? effect : `${effect}:${row}`, null, castLabel(effect, row), () => ({ type: 'CAST_EFFECT', effect, cardIds, ...(row === undefined ? {} : { row }) }));
        break;
      }
      default:
        break;
    }
  }

  return [...groups.values()].map(
    ({ key, label, build, targets: list }): CardPlay => ({
      key,
      label,
      targets: list,
      ...((key === 'PLAY_J' && canReactivate(view.config, view.self, 'J')) || (key === 'PLAY_Q' && canReactivate(view.config, view.self, 'Q')) ? { reactivates: true as const } : {}),
      make(targetId) {
        if (list && !list.some((t) => t.id === targetId)) throw new Error(`alvo inválido para "${label}"`);
        return build(targetId);
      },
    }),
  );
}

/** Entre as combinações legais, a de menos Selvagens (entre cartas da mão ou do próprio campo). */
function fewestWilds(list: PlayerAction[], view: PlayerView): PlayerAction | null {
  const own = ownCards(view);
  const wilds = (a: PlayerAction): number => cardIdsOf(a).filter((id) => own.get(id)?.kind === 'WILD').length;
  let best: PlayerAction | null = null;
  for (const candidate of list) if (best === null || wilds(candidate) < wilds(best)) best = candidate;
  return best;
}

/** As jogadas que usam cartas da mão em combinação (a carta não aparece em `byCard`, mas joga). */
const COMBOS: ReadonlySet<PlayerAction['type']> = new Set<PlayerAction['type']>(['REFLECT', 'CANCEL_REFLECT', 'DEVASTATE', 'DISCARD']);

/**
 * As cartas da mão com jogada agora (bloco A dos pontos do playtest, ponto 2): as de `byCard` e as que entram numa combinação legal
 * (o Reflect, a Devastação, a escolha do que queimar). A combinação lista a carta canônica de cada tipo, e o motor aceita qualquer uma do
 * mesmo tipo (`roleKey`): todas as cartas da mão desse tipo jogam. Nenhuma regra aqui, só a lista legal.
 */
export function liveHandIds(view: PlayerView, legal: PlayerAction[], plays: TablePlays): ReadonlySet<string> {
  const live = new Set(plays.byCard.keys());
  const handKind = new Map(view.self.hand.map((card) => [card.id, card.kind]));
  const kinds = new Set<SpecialCard['kind']>();
  for (const action of legal) {
    if (!COMBOS.has(action.type)) continue;
    for (const id of cardIdsOf(action)) {
      const kind = handKind.get(id);
      if (kind !== undefined) kinds.add(kind);
    }
  }
  for (const card of view.self.hand) if (kinds.has(card.kind)) live.add(card.id);
  return live;
}

/** Uma Devastação por fileira do oponente: a de menos Selvagens. */
function devastations(list: PlayerAction[], view: PlayerView): PlayerAction[] {
  return (['ATK', 'DEF'] as const)
    .map((row) => fewestWilds(list.filter((a) => a.type === 'DEVASTATE' && a.row === row), view))
    .filter((a): a is PlayerAction => a !== null);
}

/**
 * O motivo de um botão que junta barradas de motivos diferentes (o Roubo S+ com uma zona cheia e o escudo dele): o escudo, se algum alvo
 * só ele barra; senão, a zona cheia (spec 2026-12-03-roubo-s-mais §5).
 */
const REASON_ORDER: readonly BlockReason[] = ['WRONG_PHASE', 'NOT_YOUR_TURN', 'SILENCED', 'TARGET_PROTECTED', 'BUFF_LIMIT', 'INITIATIVE_LIMIT'];

/**
 * As barradas por carta: o mesmo agrupamento das jogadas, sobre as ações que o motor diz barradas, com o motivo que o motor dá. Com a
 * jogada valendo (`byCard`), as barradas da mesma chave não aparecem.
 */
function blockedPlays(
  view: PlayerView,
  blocked: BlockedAction[],
  targets: Map<string, OpponentCard>,
  byCard: Map<string, CardPlay[]>,
): Map<string, BlockedPlay[]> {
  const refused = blocked.map((b) => b.action as PlayerAction);
  const hand = new Map(view.self.hand.map((card) => [card.id, card]));
  const out = new Map<string, BlockedPlay[]>();
  for (const card of view.self.hand) {
    const live = new Set((byCard.get(card.id) ?? []).map((play) => play.key));
    const keysBy = new Map(
      REASON_ORDER.map((reason) => {
        const actions = blocked.filter((b) => b.reason === reason).map((b) => b.action as PlayerAction);
        return [reason, new Set(playsOf(card, view, actions, targets).map((play) => play.key))] as const;
      }),
    );
    const fused = refused.filter((a) => a.type === 'FUSE_ACES');
    const plays = [...playsOf(card, view, refused, targets), ...fusionPlays(card, hand, fused)]
      .filter((play) => !live.has(play.key))
      .map((play): BlockedPlay => ({ ...play, reason: REASON_ORDER.find((reason) => keysBy.get(reason)!.has(play.key)) ?? 'SILENCED' }));
    if (plays.length > 0) out.set(card.id, plays);
  }
  return out;
}

/**
 * O J ou a Q que a barrada poria nos Bônus, ou o K que poria na Guarda: J, Q e K pelo tipo; o Roubo S+ pela zona dos alvos (com J e Q,
 * nenhum).
 */
export function blockedRole(play: BlockedPlay): 'J' | 'Q' | 'K' | null {
  if (play.key === 'PLAY_J') return 'J';
  if (play.key === 'PLAY_Q') return 'Q';
  if (play.key.startsWith('PLAY_K')) return 'K';
  if (play.key !== 'SUPER_STEAL' || !play.targets) return null;
  const zones = new Set(play.targets.map((t) => t.zone));
  if (zones.size !== 1) return null;
  return zones.has('attackBuffs') ? 'J' : zones.has('defenseBuffs') ? 'Q' : null;
}

/** Tudo o que a mesa pode oferecer, a partir da lista legal. */
export function tablePlays(view: PlayerView, legal: PlayerAction[]): TablePlays {
  const targets = opponentTargets(view);
  const standard: PlayerAction[] = [];
  const fuse: FuseAces[] = [];
  const plus = new Map<string, SpecialResurrectionChoice[]>();
  for (const entry of legal) {
    if (entry.type === 'FUSE_ACES') fuse.push(entry);
    else if (entry.type === 'RESURRECT_PLUS') {
      const key = numericCollectionKey(entry.numeric);
      const group = plus.get(key);
      if (group) group.push(entry.special);
      else plus.set(key, [entry.special]);
    } else standard.push(entry);
  }
  const hand = new Map(view.self.hand.map((card) => [card.id, card]));
  const byCard = new Map<string, CardPlay[]>();
  for (const card of view.self.hand) {
    const plays = playsOf(card, view, standard, targets);
    plays.push(...fusionPlays(card, hand, fuse));
    if (plays.length > 0) byCard.set(card.id, plays);
  }

  const blocked = blockedActions(view);
  const refused = blocked.map((b) => b.action as PlayerAction);

  const graveyard = new Map<string, Card>(view.graveyard.map((c) => [c.id, c]));
  const rowsNow = resurrectionRows(view.config, view.self);
  const power = (row: RowName, cards: NumCard[]): number =>
    row === 'ATK' ? attackPower({ ...view.self, attackRow: cards }) : defensePower({ ...view.self, defenseRow: cards });
  /** A numérica `card` na fileira `row`: a que sai na troca e o total da mesa antes e depois. */
  const rowOption = (card: NumCard, row: RowName): ResurrectRowOption => {
    const now = row === 'ATK' ? view.self.attackRow : view.self.defenseRow;
    const there = rowsNow[row];
    const leaving = there.kind === 'REPLACE' ? there.leaving : null;
    const after = [...(leaving ? now.slice(0, -1) : now), card];
    return { row, leaving, total: { before: power(row, now), after: power(row, after) } };
  };
  const resurrect = new Map<string, { cardId: string; value: Rank; rows: ResurrectRowOption[] }>();
  for (const entry of standard) {
    if (entry.type !== 'RESURRECT') continue;
    const card = graveyard.get(entry.cardId);
    if (card?.kind !== 'NUM') continue;
    const item = resurrect.get(entry.cardId) ?? { cardId: entry.cardId, value: card.value, rows: [] };
    item.rows.push(rowOption(card, entry.row));
    resurrect.set(entry.cardId, item);
  }
  // Só com a Ressurreição na mão, ou com a numérica da Compra extra a pôr: sem elas, nada a dizer sobre as fileiras.
  const extra = view.phase.kind === 'LUCK_SLOT' && view.phase.card.kind === 'NUM' ? view.phase.card : null;
  const resurrectBlocked =
    view.self.resurrections.length === 0 && extra === null
      ? []
      : (['ATK', 'DEF'] as const).flatMap((row) => {
          const there = rowsNow[row];
          return there.kind === 'BLOCKED' && there.reason === 'QUAD' ? [{ row, last: there.last }] : [];
        });

  const has = (type: PlayerAction['type']): boolean => standard.some((a) => a.type === type);
  return {
    byCard,
    blockedByCard: blockedPlays(view, blocked, targets, byCard),
    reflect: fewestWilds(legal.filter((a) => a.type === 'REFLECT'), view),
    cancelReflect: fewestWilds(legal.filter((a) => a.type === 'CANCEL_REFLECT'), view),
    devastate: devastations(legal, view),
    devastateBlocked: devastations(refused, view),
    reflectBlocked: fewestWilds(refused.filter((a) => a.type === 'REFLECT'), view),
    cancelBlocked: fewestWilds(refused.filter((a) => a.type === 'CANCEL_REFLECT'), view),
    resurrect: [...resurrect.values()],
    resurrectionPlus: new Map([...plus].map(([key, choices]) => [key, groupSpecialCollections(choices)])),
    luckSpecial: groupSpecialCollections(standard.flatMap((entry) => (entry.type === 'USE_LUCK_SPECIAL' ? [entry.special] : []))),
    extraDraw: has('EXTRA_DRAW'),
    extraRows: extra === null ? [] : standard.flatMap((entry) => (entry.type === 'PLACE_EXTRA' ? [rowOption(extra, entry.row)] : [])),
    extraDiscard: has('DISCARD_EXTRA'),
    resurrectBlocked,
    finish: has('DECLARE_ATTACK') ? { type: 'DECLARE_ATTACK' } : has('END_TURN') ? { type: 'END_TURN' } : null,
    pass: has('PASS'),
  };
}

/**
 * O número no canto do "Pôr N K" (decisoes.md 2026-11-30 (6)): sem texto à vista, as opções de quantos K pôr seriam torres iguais. Só com
 * mais de uma opção de K; com uma só, `null`.
 */
export function kingCountOf(play: CardPlay, plays: CardPlay[]): number | null {
  if (!play.key.startsWith('PLAY_K:')) return null;
  return plays.filter((p) => p.key.startsWith('PLAY_K:')).length > 1 ? Number(play.key.slice('PLAY_K:'.length)) : null;
}

/** Distingue as composições da fusão quando a mesma carta tem mais de uma opção. */
export function fusionWildCountOf(play: CardPlay, plays: CardPlay[]): number | null {
  const prefix = 'FUSE_ACES:';
  if (!play.key.startsWith(prefix)) return null;
  return plays.filter((option) => option.key.startsWith(prefix)).length > 1 ? Number(play.key.slice(prefix.length)) : null;
}
