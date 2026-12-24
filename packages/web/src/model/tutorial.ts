// As dicas do tutorial (spec 2026-12-23-cinco-melhorias §1). Puro: a frase de agora e o que acende na mesa; quem guarda as vistas e desenha é
// a tela. Nenhuma regra aqui: a jogada sugerida é sempre uma da lista legal, e os números saem do motor (`previewAttack`, `attackPower`,
// `stealPreview`).
//
// Dois tipos de frase. A que pede uma jogada (`lit` preenchido) acende a carta e o botão dela e sai sozinha quando a jogada é feita, ou quando a
// vez passa: a carta acesa é só um convite, e a frase é refeita a cada estado, nunca de um roteiro. A que só conta algo que aconteceu
// (`lit` nulo) espera o "Entendi", numa fila atrás das que pedem jogada. Cada uma aparece uma vez; só a do Equipar guia os dois do começo.
import {
  attackPower,
  defensePower,
  equipIsAutomatic,
  initiativeBlocks,
  OPENING_ROUNDS,
  previewAttack,
  stealPreview,
  type GameEvent,
  type PlayerView,
  type SpecialCard,
} from '@coringa/engine';
import type { PlayerAction } from '@coringa/protocol';
import { draftBoard, nextDestinations, remainingCards, type EquipPick } from './equip.ts';
import { tablePlays } from './plays.ts';
import { HINT_TEXT } from './tutorial-copy.ts';

export type HintId =
  | 'equip'
  | 'resurrection'
  | 'order'
  | 'playJ'
  | 'playQ'
  | 'playK'
  | 'steal'
  | 'superSteal'
  | 'devastation'
  | 'reflect'
  | 'trap'
  | 'attackHits'
  | 'attackHeld'
  | 'attackGuarded'
  | 'spent'
  | 'reflected'
  | 'quad'
  | 'wild'
  | 'initiativeCap'
  | 'heldSpecials'
  | 'end';

/** O que acende na mesa: as cartas, pelo id, e o botão da jogada. */
export interface Lit {
  cards: readonly string[];
  /** O destino do Equipar (`ATK`, `DEF`), a chave da jogada da carta (`CardPlay.key`: `PLAY_J`, `STEAL:ATK`) ou o tipo da ação (`DECLARE_ATTACK`). */
  button: string;
  /** A jogada sugerida, da lista legal. No Equipar, que se monta carta a carta, não há uma. */
  action: PlayerAction | null;
}

export interface Hint {
  id: HintId;
  text: string;
  /** `null`: a frase não pede jogada, e o painel mostra "Entendi". */
  lit: Lit | null;
}

/** O que as dicas olham: o último `state` e o rascunho do Equipar. */
export interface Situation {
  view: PlayerView;
  /** Os eventos do `state` atual, já redigidos para `view.me`. */
  events: readonly GameEvent[];
  legal: readonly PlayerAction[];
  /** As escolhas do Equipar até aqui. */
  draft: readonly EquipPick[];
  /** A numérica que o jogador tocou no Equipar; sem toque, a primeira que falta. */
  picked: string | null;
  /** A montagem do Equipar já saiu (inclusive a que ainda está em voo). */
  confirmed: boolean;
}

type Rule = { id: HintId; hint: (s: Situation) => Hint | null };

const ask = (id: HintId, text: string, button: string, cards: readonly string[] = [], action: PlayerAction | null = null): Hint => ({
  id,
  text,
  lit: { cards, button, action },
});
const tell = (id: HintId, text: string): Hint => ({ id, text, lit: null });

const inMyTurn = ({ view }: Situation): boolean => view.phase.kind === 'ATTACK_MAIN' && view.phase.player === view.me;

type ActionOf<T extends PlayerAction['type']> = Extract<PlayerAction, { type: T }>;
const legalOf = <T extends PlayerAction['type']>({ legal }: Situation, type: T): ActionOf<T>[] =>
  legal.filter((action): action is ActionOf<T> => action.type === type);

/** A carta da mão com esse id, se for de verdade (as frases do J, da Q, do K e do A não falam do Selvagem). */
const realInHand = ({ view }: Situation, id: string): SpecialCard | null =>
  view.self.hand.find((card) => card.id === id && card.kind !== 'WILD') ?? null;

/** O nome das cartas de uma jogada combinada, na frase: "K, J e Selvagem". */
const names = (cards: readonly SpecialCard[]): string[] => cards.map((card) => (card.kind === 'WILD' ? 'Selvagem' : card.kind));
const handNames = ({ view }: Situation, ids: readonly string[]): string[] =>
  names(ids.flatMap((id) => view.self.hand.filter((card) => card.id === id)));

/** O Equipar do começo, carta a carta: a fileira com menos cartas é a da vez, e no empate é o Ataque. */
function equip(s: Situation): Hint | null {
  const { view, draft, picked } = s;
  if (view.phase.kind !== 'EQUIP' || view.round > OPENING_ROUNDS || s.confirmed || legalOf(s, 'EQUIP').length === 0) return null;
  if (view.self.pending.length === 0 && equipIsAutomatic(view.config, view.round, view.self)) return null;
  const left = remainingCards(view, draft);
  const card = left.find((candidate) => candidate.id === picked) ?? left[0];
  if (card === undefined) return ask('equip', HINT_TEXT.equipConfirm, 'EQUIP');
  const board = draftBoard(view, draft);
  const row = board.attackRow.length <= board.defenseRow.length ? 'ATK' : 'DEF';
  if (!nextDestinations(view, [...s.legal], draft).includes(row)) return null;
  return ask('equip', (row === 'ATK' ? HINT_TEXT.equipAttack : HINT_TEXT.equipDefense)(card.value), row, [card.id]);
}

function resurrection(s: Situation): Hint | null {
  const { phase } = s.view;
  if (phase.kind !== 'RESURRECTION' || phase.source === 'FUSION') return null;
  const action = legalOf(s, 'RESURRECT')[0] ?? legalOf(s, 'RESURRECT_PLUS')[0];
  return action ? ask('resurrection', HINT_TEXT.resurrection, 'RESURRECT', [], action) : null;
}

function order(s: Situation): Hint | null {
  const first = legalOf(s, 'CHOOSE_ORDER').find((action) => action.first);
  return first ? ask('order', HINT_TEXT.order, 'CHOOSE_ORDER', [], first) : null;
}

/** O J e a Q de verdade, só quando o total da fileira sobe (com a fileira vazia, não há o que dobrar). */
function buff(s: Situation, id: 'playJ' | 'playQ'): Hint | null {
  if (!inMyTurn(s)) return null;
  const type = id === 'playJ' ? 'PLAY_J' : 'PLAY_Q';
  const { self } = s.view;
  for (const action of legalOf(s, type)) {
    const card = realInHand(s, action.cardId);
    if (card === null) continue;
    const [before, after] =
      type === 'PLAY_J'
        ? [attackPower(self), attackPower({ ...self, attackBuffs: [...self.attackBuffs, card] })]
        : [defensePower(self), defensePower({ ...self, defenseBuffs: [...self.defenseBuffs, card] })];
    if (after > before) return ask(id, HINT_TEXT[id](before, after), type, [card.id], action);
  }
  return null;
}

function playK(s: Situation): Hint | null {
  const action = inMyTurn(s) ? legalOf(s, 'PLAY_K').find(({ cardIds }) => cardIds.length === 1) : undefined;
  return action ? ask('playK', HINT_TEXT.playK, 'PLAY_K:1', action.cardIds, action) : null;
}

/** O Roubo que mais tira vida; no empate, para uma fileira com vaga (na cheia, a última carta sairia) e, com as duas livres, para o Ataque. */
function steal(s: Situation): Hint | null {
  if (!inMyTurn(s)) return null;
  const { self, config } = s.view;
  const fit = { ATK: self.attackRow.length < config.rowLimit ? 2 : 0, DEF: self.defenseRow.length < config.rowLimit ? 1 : 0 };
  let best: { action: ActionOf<'STEAL'>; value: number; damage: number; heal: number } | null = null;
  for (const action of legalOf(s, 'STEAL')) {
    const outcome = realInHand(s, action.cardId) ? stealPreview(s.view, action.targetId) : null;
    if (outcome === null || outcome.damage === 0) continue;
    const better = best === null || outcome.damage > best.damage || (outcome.damage === best.damage && fit[action.row] > fit[best.action.row]);
    if (!better) continue;
    const card = [...s.view.opponent.attackRow, ...s.view.opponent.defenseRow].find(({ id }) => id === action.targetId)!;
    best = { action, value: card.value, damage: outcome.damage, heal: outcome.heal };
  }
  if (best === null) return null;
  const { action, value, damage, heal } = best;
  return ask('steal', HINT_TEXT.steal(value, damage, heal), `STEAL:${action.row}`, [action.cardId, action.targetId], action);
}

function superSteal(s: Situation): Hint | null {
  const action = inMyTurn(s) ? legalOf(s, 'SUPER_STEAL')[0] : undefined;
  return action ? ask('superSteal', HINT_TEXT.superSteal, 'SUPER_STEAL', [...action.aceIds, action.targetId], action) : null;
}

function devastation(s: Situation): Hint | null {
  const action = inMyTurn(s) ? tablePlays(s.view, [...s.legal]).devastate[0] : undefined;
  if (action?.type !== 'DEVASTATE') return null;
  const cards = handNames(s, [action.kId, action.aId, action.xId]);
  const row = action.row === 'ATK' ? 'o Ataque' : 'a Defesa';
  return ask('devastation', HINT_TEXT.devastation(cards, row), `DEVASTATE:${action.row}`, [], action);
}

const BACK = { ATTACK: 'o golpe', DEVASTATION: 'a Devastação' } as const;

/** Contra a Defesa Absoluta dele, nada volta: a frase não promete. */
function reflect(s: Situation): Hint | null {
  const { phase, opponent } = s.view;
  if (phase.kind !== 'REACTION' || opponent.absoluteDefense || legalOf(s, 'REFLECT').length === 0) return null;
  const action = tablePlays(s.view, [...s.legal]).reflect;
  if (action?.type !== 'REFLECT') return null;
  const back = BACK[phase.trigger === 'DEVASTATION' ? 'DEVASTATION' : 'ATTACK'];
  return ask('reflect', HINT_TEXT.reflect(handNames(s, [action.kId, action.jId, action.qId]), back), 'REFLECT', [], action);
}

/** A Armadilha na janela de reação: contra o ataque, o J dele vem antes da Q e do K; contra o K que ele pôs, é o K. */
function trap(s: Situation): Hint | null {
  const { phase, opponent } = s.view;
  if (phase.kind !== 'REACTION' || (phase.trigger !== 'ATTACK' && phase.trigger !== 'K_PLAYED')) return null;
  const traps = legalOf(s, 'TRAP').filter((action) => realInHand(s, action.cardId) !== null);
  const king = ['o K', opponent.guard] as const;
  const zones = phase.trigger === 'K_PLAYED' ? [king] : [['o J', opponent.attackBuffs] as const, ['a Q', opponent.defenseBuffs] as const, king];
  for (const [target, cards] of zones) {
    const action = traps.find(({ targetId }) => cards.some((card) => card.id === targetId));
    if (action === undefined) continue;
    const text = phase.trigger === 'K_PLAYED' ? HINT_TEXT.trapGuard : HINT_TEXT.trapAttack(target);
    return ask('trap', text, 'TRAP', [action.cardId, action.targetId], action);
  }
  return null;
}

/** O Atacar, com a frase do que a prévia do motor diz que acontece. */
function attack(s: Situation, id: 'attackHits' | 'attackHeld' | 'attackGuarded'): Hint | null {
  const action = inMyTurn(s) ? legalOf(s, 'DECLARE_ATTACK')[0] : undefined;
  if (action === undefined) return null;
  const { outcome, attack: power, defense, damage } = previewAttack(s.view, 'self');
  const now =
    outcome === 'GUARD_ABSORBS' ? 'attackGuarded'
    : outcome === 'ABSOLUTE_DEFENSE' || (outcome === 'DAMAGE' && damage === 0) ? 'attackHeld'
    : outcome === 'DAMAGE' ? 'attackHits'
    : null;
  if (now !== id) return null;
  return ask(id, id === 'attackHits' ? HINT_TEXT.attackHits(power, defense, damage) : HINT_TEXT[id], 'DECLARE_ATTACK', [], action);
}

/** As que pedem jogada, em ordem: com duas valendo, a primeira sai e a outra espera. O básico antes das combinações, e o Atacar por último. */
const ASKS: readonly Rule[] = [
  { id: 'equip', hint: equip },
  { id: 'resurrection', hint: resurrection },
  { id: 'order', hint: order },
  { id: 'reflect', hint: reflect },
  { id: 'trap', hint: trap },
  { id: 'playJ', hint: (s) => buff(s, 'playJ') },
  { id: 'playQ', hint: (s) => buff(s, 'playQ') },
  { id: 'playK', hint: playK },
  { id: 'steal', hint: steal },
  { id: 'superSteal', hint: superSteal },
  { id: 'devastation', hint: devastation },
  { id: 'attackHits', hint: (s) => attack(s, 'attackHits') },
  { id: 'attackHeld', hint: (s) => attack(s, 'attackHeld') },
  { id: 'attackGuarded', hint: (s) => attack(s, 'attackGuarded') },
];

/** O golpe levou a frente das duas fileiras (contra a Defesa vazia, ou com os 4 Q, uma delas fica, e a frase não valeria). */
function spent({ events }: Situation): Hint | null {
  if (!events.some((event) => event.type === 'DamageDealt')) return null;
  const left = (row: 'ATK' | 'DEF') => events.some((event) => event.type === 'CardsRemovedFromRow' && event.row === row);
  return left('ATK') && left('DEF') ? tell('spent', HINT_TEXT.spent) : null;
}

function reflected({ view, events }: Situation): Hint | null {
  for (const event of events) {
    if (event.type !== 'ReflectPlayed' || event.player === view.me) continue;
    const { k, j, q } = event.reflect;
    const back = event.against === 'DEVASTATION' ? 'a sua Devastação' : 'o seu golpe';
    return tell('reflected', HINT_TEXT.reflected(names([k, j, q]), back));
  }
  return null;
}

/** Uma quadra que se formou agora, de qualquer lado. Sem alvo no cemitério, ela não dá a Ressurreição. */
function quad({ view, events }: Situation): Hint | null {
  for (const event of events) {
    if (event.type !== 'QuadFormed') continue;
    const count = event.player === view.me ? view.self.resurrectionCount : view.opponent.resurrectionCount;
    return tell('quad', HINT_TEXT.quad(event.quad.value, count > 0));
  }
  return null;
}

const wild = (s: Situation): Hint | null =>
  inMyTurn(s) && s.view.self.hand.some((card) => card.kind === 'WILD') ? tell('wild', HINT_TEXT.wild) : null;

/** O limite da iniciativa (regra 10): você já pôs o J (ou a Q) do turno e tem outro na mão. */
const initiativeCap = (s: Situation): Hint | null =>
  inMyTurn(s) &&
  (['J', 'Q'] as const).some((role) => initiativeBlocks(s.view, s.view.me, role) && s.view.self.hand.some((card) => card.kind === role))
    ? tell('initiativeCap', HINT_TEXT.initiativeCap)
    : null;

/** A compra veio menor pelas especiais guardadas (regra 15). */
const heldSpecials = ({ view, events }: Situation): Hint | null =>
  events.some((event) => event.type === 'HandLimitPenalty' && event.player === view.me && (event.fewer > 0 || event.cards.length > 0))
    ? tell('heldSpecials', HINT_TEXT.heldSpecials)
    : null;

/** As que só contam o que aconteceu: entram na fila quando acontecem. */
const TELLS: readonly Rule[] = [
  { id: 'spent', hint: spent },
  { id: 'reflected', hint: reflected },
  { id: 'quad', hint: quad },
  { id: 'heldSpecials', hint: heldSpecials },
  { id: 'initiativeCap', hint: initiativeCap },
  { id: 'wild', hint: wild },
];

/** O que o tutorial guarda entre um `state` e o seguinte. */
export interface HintFlow {
  /** A que pede jogada, no último `state` (`end` com a partida encerrada). */
  asking: HintId | null;
  /** As que só contam algo e ninguém marcou com "Entendi", com o texto de quando aconteceram. */
  waiting: readonly Hint[];
  /** As que já passaram: cada uma aparece uma vez. */
  seen: ReadonlySet<HintId>;
}

export const NO_HINT: HintFlow = { asking: null, waiting: [], seen: new Set() };

const withSeen = (seen: ReadonlySet<HintId>, id: HintId): ReadonlySet<HintId> => new Set([...seen, id]);

/** A primeira que pede jogada agora e ainda não passou. */
function asked(s: Situation, seen: ReadonlySet<HintId>): Hint | null {
  for (const { id, hint } of ASKS) {
    const now = seen.has(id) ? null : hint(s);
    if (now !== null) return now;
  }
  return null;
}

const holds = (id: HintId, s: Situation): boolean =>
  id === 'end' ? s.view.phase.kind === 'GAME_OVER' : ASKS.some((rule) => rule.id === id && rule.hint(s) !== null);

/** A sua jogada que abre a resposta dele no meio da sua vez: a dica dela passou, e as outras esperam a vez voltar. */
const OPENS = { K_PLAYED: 'playK', DEVASTATION: 'devastation' } as const;

/** A dica que pedia uma jogada passou: a jogada foi feita, ou a vez acabou. */
function passed(asking: HintId, s: Situation): boolean {
  const { phase, me } = s.view;
  if (phase.kind === 'REACTION' && phase.responder !== me && (phase.trigger === 'K_PLAYED' || phase.trigger === 'DEVASTATION')) {
    return asking === OPENS[phase.trigger];
  }
  return !holds(asking, s);
}

/**
 * Chegou um `state`: a dica cuja jogada foi feita (ou cuja vez passou) sai e não volta, a do Equipar segue pelos dois do começo, e as que só
 * contam algo entram na fila. No fim da partida vale a do fim; depois dela (a revanche), o tutorial acabou.
 */
export function advanceHint(flow: HintFlow, s: Situation): HintFlow {
  const { asking } = flow;
  const seen = asking !== null && asking !== 'equip' && passed(asking, s) ? withSeen(flow.seen, asking) : flow.seen;
  if (tutorialOver({ ...flow, seen })) return { asking: null, waiting: [], seen };
  if (s.view.phase.kind === 'GAME_OVER') return { asking: 'end', waiting: [], seen };
  const queued = new Set(flow.waiting.map(({ id }) => id));
  const waiting = [...flow.waiting, ...TELLS.flatMap(({ id, hint }) => (seen.has(id) || queued.has(id) ? [] : (hint(s) ?? [])))];
  return { asking: asked(s, seen)?.id ?? null, waiting, seen };
}

/** "Entendi": a da frente da fila não volta. */
export function acknowledgeHint(flow: HintFlow): HintFlow {
  const [first, ...rest] = flow.waiting;
  return first ? { ...flow, waiting: rest, seen: withSeen(flow.seen, first.id) } : flow;
}

/** A dica no painel agora: a que pede jogada, com o rascunho do Equipar de agora, ou a primeira da fila. A do fim mora no painel de fim. */
export function currentHint(flow: HintFlow, s: Situation): Hint | null {
  if (flow.asking === 'end' || tutorialOver(flow)) return null;
  return asked(s, flow.seen) ?? flow.waiting[0] ?? null;
}

/** A dica do fim já apareceu: nada depois dela. */
export const tutorialOver = (flow: HintFlow): boolean => flow.seen.has('end');
