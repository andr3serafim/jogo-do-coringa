import { buffBlock } from './buff-block.ts';
import { EFFECT_PAIR, HOSTILE_EFFECTS, hasBadEffect, isFrozen, isSilenced } from './effects.ts';
import { guardLimit, openingLimit, openingRoom, openingSpecialsOn } from './opening.ts';
import { discardsOwed } from './config.ts';
import { canDiscardExtra, canExtraDraw } from './extra-draw.ts';
import { canCollectSpecial, specialResurrectionChoices } from './mausoleum.ts';
import { graveyardIsBlocked, resurrectionRows } from './quads.ts';
import type { Action, Destination, EffectName, EquipSpecial, PlayerView, ReactionTrigger, RowName, SpecialCard, SpecialKind } from './types.ts';

const firstOf = (cards: SpecialCard[], kind: SpecialKind): SpecialCard | undefined => cards.find((c) => c.kind === kind);
const defined = (c: SpecialCard | undefined): c is SpecialCard => c !== undefined;

/** Representantes canônicos para um papel: a primeira carta real do tipo e o primeiro Selvagem. */
export function sources(hand: SpecialCard[], kind: 'J' | 'Q' | 'A'): SpecialCard[] {
  return [firstOf(hand, kind), firstOf(hand, 'WILD')].filter(defined);
}

function acePool(hand: SpecialCard[]): SpecialCard[] {
  return [...hand.filter((card) => card.kind === 'A'), ...hand.filter((card) => card.kind === 'WILD')];
}

/** O par canônico de Ases do Roubo S+: o de menos Selvagens (A + A; sem 2 A, A + Selvagem; sem A, Selvagem + Selvagem). */
export function superStealPair(hand: SpecialCard[]): [string, string] | null {
  const [a, b] = acePool(hand);
  return a && b ? [a.id, b.id] : null;
}

/** Os Roubos S+ contra as cartas de uma zona dele, com o par canônico (sem olhar vaga nem escudo). */
export function superStealsOn(view: PlayerView, role: 'J' | 'Q'): Action[] {
  const aceIds = superStealPair(view.self.hand);
  if (view.config.superSteal !== true || !aceIds) return [];
  const zone = role === 'J' ? view.opponent.attackBuffs : view.opponent.defenseBuffs;
  return zone.map((t) => ({ type: 'SUPER_STEAL', aceIds, targetId: t.id }));
}

function reflectCombos({ hand, effects }: PlayerView['self']): Array<{ k: string; j: string; q: string }> {
  const k = firstOf(hand, 'K');
  if (!k || isSilenced({ effects })) return [];
  const wilds = hand.filter((c) => c.kind === 'WILD').slice(0, 2);
  const js = [firstOf(hand, 'J'), ...wilds].filter(defined);
  const qs = [firstOf(hand, 'Q'), ...wilds].filter(defined);
  const combos: Array<{ k: string; j: string; q: string }> = [];
  for (const j of js) {
    for (const q of qs) {
      if (j.id !== q.id) combos.push({ k: k.id, j: j.id, q: q.id });
    }
  }
  return combos;
}

/** K + A + (J ou Q), com Selvagens no papel de A e de J/Q: uma combinação por par de cartas distintas, como no Reflect. */
function devastationCombos(hand: SpecialCard[], x: 'J' | 'Q'): Array<{ k: string; a: string; x: string }> {
  const k = firstOf(hand, 'K');
  if (!k) return [];
  const wilds = hand.filter((c) => c.kind === 'WILD').slice(0, 2);
  const as = [firstOf(hand, 'A'), ...wilds].filter(defined);
  const xs = [firstOf(hand, x), ...wilds].filter(defined);
  const combos: Array<{ k: string; a: string; x: string }> = [];
  for (const a of as) {
    for (const other of xs) {
      if (a.id !== other.id) combos.push({ k: k.id, a: a.id, x: other.id });
    }
  }
  return combos;
}

const REPLACE_OR_DISCARD: readonly Destination[] = ['REPLACE_LAST_ATK', 'REPLACE_LAST_DEF', 'DISCARD'];

/** A troca tiraria carta de uma fileira congelada. */
const leavesFrozenRow = (self: PlayerView['self'], to: Destination): boolean =>
  (to === 'REPLACE_LAST_ATK' && isFrozen(self, 'ATK')) || (to === 'REPLACE_LAST_DEF' && isFrozen(self, 'DEF'));

/** O que a regra (spec §1.4) deixa para uma carta com `atk` e `def` cartas nas fileiras: fileira com vaga; as duas cheias, trocar ou descartar. */
function allowedDestinations(limit: number, atk: number, def: number, self: PlayerView['self']): readonly Destination[] {
  if (atk >= limit && def >= limit) return REPLACE_OR_DISCARD.filter((to) => !leavesFrozenRow(self, to));
  return [...(atk < limit ? ['ATK' as const] : []), ...(def < limit ? ['DEF' as const] : [])];
}

/**
 * Os destinos que a regra deixa para a próxima carta pendente, depois das escolhas `chosen` (o Equipar carta a carta da
 * interface e do terminal). Sem carta restante, ou com um prefixo que a regra recusa, não há destino. Vale qualquer montagem
 * válida, e não só as da lista de `legalActions`, que traz uma por resultado.
 */
export function nextEquipDestinations(view: PlayerView, chosen: readonly Destination[]): Destination[] {
  const limit = view.config.rowLimit;
  if (chosen.length >= view.self.pending.length) return [];
  let atk = view.self.attackRow.length;
  let def = view.self.defenseRow.length;
  for (const destination of chosen) {
    if (!allowedDestinations(limit, atk, def, view.self).includes(destination)) return [];
    if (destination === 'ATK') atk += 1;
    if (destination === 'DEF') def += 1;
  }
  return [...allowedDestinations(limit, atk, def, view.self)];
}

/**
 * As montagens do Equipar, uma por resultado. Com as duas fileiras cheias, as `k` cartas que sobram têm 3 destinos cada, mas
 * só importa qual delas fica por último em cada fileira (trocar duas vezes a última do Ataque deixa as mesmas fileiras e o
 * mesmo cemitério, em outra ordem, que descartar a primeira e trocar com a segunda): no máximo uma troca por fileira e as outras descartadas, k² + k + 1 montagens no lugar de
 * 3^k. O motor aceita qualquer montagem válida (`nextEquipDestinations`).
 */
function equipOptions(view: PlayerView): Destination[][] {
  const limit = view.config.rowLimit;
  const pending = view.self.pending.length;
  const results: Destination[][] = [];
  const walk = (i: number, atk: number, def: number, acc: Destination[]): void => {
    if (i === pending) {
      results.push(acc);
      return;
    }
    if (atk >= limit && def >= limit) {
      const rest = pending - i;
      // `rest` é "nenhuma": a fileira fica como está.
      for (let toAtk = 0; toAtk <= rest; toAtk++) {
        for (let toDef = 0; toDef <= rest; toDef++) {
          if (toAtk === toDef && toAtk < rest) continue;
          if ((toAtk < rest && isFrozen(view.self, 'ATK')) || (toDef < rest && isFrozen(view.self, 'DEF'))) continue;
          const tail = Array.from({ length: rest }, (): Destination => 'DISCARD');
          if (toAtk < rest) tail[toAtk] = 'REPLACE_LAST_ATK';
          if (toDef < rest) tail[toDef] = 'REPLACE_LAST_DEF';
          results.push([...acc, ...tail]);
        }
      }
      return;
    }
    if (atk < limit) walk(i + 1, atk + 1, def, [...acc, 'ATK']);
    if (def < limit) walk(i + 1, atk, def + 1, [...acc, 'DEF']);
  };
  walk(0, view.self.attackRow.length, view.self.defenseRow.length, []);
  return results;
}

/**
 * As escolhas de especiais do Equipar do começo (regras 19), uma por quantidade de J, Q e K e de Selvagens em cada papel (regras 26), das
 * primeiras da mão de cada tipo: de nenhuma até o que cabe (`openingRoom`: uma de cada, nas regras 25) e, nas regras 21, no máximo uma ao todo
 * (`openingLimit`). Fora do começo, só a escolha vazia.
 */
export function openingChoices(view: PlayerView): EquipSpecial[][] {
  if (!openingSpecialsOn(view.config, view.round)) return [[]];
  const self = view.self;
  const room = openingRoom(view.config, self, view.initiative === view.me);
  const ofKind = (kind: SpecialKind) => self.hand.filter((c) => c.kind === kind).map((c) => c.id);
  const wilds = view.config.openingWild === true ? ofKind('WILD') : [];
  const upTo = (max: number) => Array.from({ length: max + 1 }, (_, n) => n);
  const kings = ofKind('K');
  const kingChoices = upTo(Math.min(room.K, kings.length)).map((n) => kings.slice(0, n));
  /** As escolhas de um papel com os `free` Selvagens que sobram: as cartas dele e, na vaga que restar, os Selvagens. */
  const ofRole = (role: 'J' | 'Q', free: string[]) => {
    const cards = ofKind(role);
    return upTo(Math.min(room[role], cards.length)).flatMap((n) =>
      upTo(Math.min(room[role] - n, free.length)).map((w) => ({
        specials: [...cards.slice(0, n), ...free.slice(0, w).map((cardId): EquipSpecial => ({ cardId, wildAs: role }))],
        free: free.slice(w),
      })),
    );
  };
  return ofRole('J', wilds)
    .flatMap((js) => ofRole('Q', js.free).flatMap((qs) => kingChoices.map((ks) => [...js.specials, ...qs.specials, ...ks])))
    .filter((specials) => specials.length <= openingLimit(view.config));
}

/**
 * As Ressurreições, uma por valor do cemitério e por fileira que aceita (`resurrectionRows`: no fim, ou no lugar da última com as duas
 * cheias). Cartas do mesmo valor dão o mesmo efeito: a lista traz a primeira, e o motor aceita qualquer uma.
 */
function resurrectOptions(view: PlayerView): Action[] {
  const { self, config, graveyard } = view;
  if (graveyardIsBlocked(view, self)) return [];
  if (self.resurrections.length === 0) return [];
  const rows = resurrectionRows(config, self);
  const open = (['ATK', 'DEF'] as const).filter((row) => rows[row].kind !== 'BLOCKED');
  const numerics: Array<{ cardId: string; row: RowName }> = [];
  const seen = new Set<number>();
  for (const card of graveyard) {
    if (card.kind !== 'NUM' || seen.has(card.value)) continue;
    seen.add(card.value);
    for (const row of open) numerics.push({ cardId: card.id, row });
  }
  const actions: Action[] = numerics.map((numeric) => ({ type: 'RESURRECT', ...numeric }));
  if (!canCollectSpecial(view, self, numerics.length > 0)) return actions;
  const specialOnly = canCollectSpecial(view, self, false);
  for (const special of specialResurrectionChoices(graveyard, view.opponent, view)) {
    if (specialOnly) actions.push({ type: 'RESURRECT_PLUS', special });
    for (const numeric of numerics) actions.push({ type: 'RESURRECT_PLUS', numeric, special });
  }
  return actions;
}

function fusionOptions(view: PlayerView): Action[] {
  if (view.config.resurrectSameTurn !== true) return [];
  const aces = view.self.hand.filter((card) => card.kind === 'A');
  const wilds = view.self.hand.filter((card) => card.kind === 'WILD');
  const actions: Action[] = [];
  // Uma fusão por composição: a especial é escolhida depois, na janela aberta pela fusão.
  for (let wildCount = 0; wildCount <= 3; wildCount += 1) {
    const [a, b, c] = [...aces.slice(0, 3 - wildCount), ...wilds.slice(0, wildCount)];
    if (!a || !b || !c) continue;
    const aceIds: [string, string, string] = [a.id, b.id, c.id];
    actions.push({ type: 'FUSE_ACES', aceIds });
  }
  return actions;
}

/** Os efeitos que a mão lança: uma ação por composição do par (com e sem Selvagem) e, no Congelamento, por fileira. */
function effectOptions({ self, opponent, config }: PlayerView): Action[] {
  if (config.effects === undefined) return [];
  const actions: Action[] = [];
  const wilds = self.hand.filter((c) => c.kind === 'WILD').slice(0, 2);
  const makers = (role: SpecialKind): SpecialCard[] => [firstOf(self.hand, role), ...(role === 'K' ? [] : wilds)].filter(defined);
  for (const effect of Object.keys(EFFECT_PAIR) as EffectName[]) {
    if (effect === 'PURIFY' ? !hasBadEffect(self) : isSilenced(self)) continue;
    if (HOSTILE_EFFECTS.has(effect) && opponent.absoluteDefense) continue;
    const [first, second] = EFFECT_PAIR[effect];
    for (const a of makers(first)) {
      for (const b of makers(second)) {
        if (a.id === b.id) continue;
        const cast = { type: 'CAST_EFFECT' as const, effect, cardIds: [a.id, b.id] as [string, string] };
        if (effect === 'FREEZE') actions.push({ ...cast, row: 'ATK' }, { ...cast, row: 'DEF' });
        else actions.push(cast);
      }
    }
  }
  return actions;
}

function mainOptions(view: PlayerView): Action[] {
  const { self, opponent } = view;
  const actions: Action[] = [];
  if (buffBlock(view, 'J') === null) {
    for (const c of sources(self.hand, 'J')) actions.push({ type: 'PLAY_J', cardId: c.id });
  }
  if (buffBlock(view, 'Q') === null) {
    for (const c of sources(self.hand, 'Q')) actions.push({ type: 'PLAY_Q', cardId: c.id });
  }
  // A Guarda cabe até `exodiaGuard` K: o que passa fica na mão.
  const kings = self.hand.filter((c) => c.kind === 'K').slice(0, Math.max(0, guardLimit(view.config) - self.guard.length));
  for (let n = 1; n <= kings.length; n += 1) {
    actions.push({ type: 'PLAY_K', cardIds: kings.slice(0, n).map((c) => c.id) });
  }
  if (!opponent.absoluteDefense) {
    const targets = [...opponent.attackBuffs, ...opponent.defenseBuffs, ...opponent.guard];
    for (const c of sources(self.hand, 'A')) {
      for (const t of targets) actions.push({ type: 'TRAP', cardId: c.id, targetId: t.id });
    }
    for (const c of sources(self.hand, 'J')) {
      for (const t of opponent.attackBuffs) actions.push({ type: 'SACRIFICE', cardId: c.id, targetId: t.id });
    }
    for (const c of sources(self.hand, 'Q')) {
      for (const t of opponent.defenseBuffs) actions.push({ type: 'SACRIFICE', cardId: c.id, targetId: t.id });
    }
  }
  actions.push(...resurrectOptions(view));
  const silenced = isSilenced(self);
  if (!silenced) actions.push(...fusionOptions(view));
  // Devastação (F3), depois da Ressurreição: contra Defesa Absoluta não vale, e só contra fileira com carta.
  if (!opponent.absoluteDefense && !silenced) {
    for (const [row, x] of [['ATK', 'J'], ['DEF', 'Q']] as const) {
      if ((row === 'ATK' ? opponent.attackRow : opponent.defenseRow).length === 0 || isFrozen(opponent, row)) continue;
      for (const c of devastationCombos(self.hand, x)) actions.push({ type: 'DEVASTATE', kId: c.k, aId: c.a, xId: c.x, row });
    }
  }
  // Roubo (E3), por último: uma fonte (o A; o Selvagem só sem A), um alvo por (fileira, valor) e os dois destinos. Na mesma
  // fileira, cartas de mesmo valor dão o mesmo efeito (o naipe não conta): a lista traz a primeira, e o motor aceita qualquer uma.
  const thief = firstOf(self.hand, 'A') ?? firstOf(self.hand, 'WILD');
  if (thief && !opponent.absoluteDefense) {
    // A sua fileira congelada e cheia não recebe: a roubada iria para a outra, e o destino sai uma vez só. Com as duas assim, ficam os dois.
    const stuck = (row: RowName): boolean => isFrozen(self, row) && (row === 'ATK' ? self.attackRow : self.defenseRow).length >= view.config.rowLimit;
    const open = (['ATK', 'DEF'] as const).filter((row) => !stuck(row));
    const into = open.length > 0 ? open : (['ATK', 'DEF'] as const);
    for (const [from, cards] of [['ATK', opponent.attackRow], ['DEF', opponent.defenseRow]] as const) {
      if (isFrozen(opponent, from)) continue;
      const seen = new Set<number>();
      for (const card of cards) {
        if (seen.has(card.value)) continue;
        seen.add(card.value);
        for (const row of into) actions.push({ type: 'STEAL', cardId: thief.id, targetId: card.id, row });
      }
    }
  }
  // Roubo S+ (spec 2026-12-03-roubo-s-mais §4): uma ação por J ou Q dele cuja zona sua do mesmo papel tem vaga. O escudo dele barra.
  if (!opponent.absoluteDefense && !silenced) {
    for (const role of ['J', 'Q'] as const) {
      const mine = role === 'J' ? self.attackBuffs : self.defenseBuffs;
      if (mine.length < view.config.buffLimit) actions.push(...superStealsOn(view, role));
    }
  }
  actions.push(...effectOptions(view));
  if (canExtraDraw(view)) actions.push({ type: 'EXTRA_DRAW' });
  actions.push(self.attackRow.length > 0 ? { type: 'DECLARE_ATTACK' } : { type: 'END_TURN' });
  return actions;
}

function reactionOptions(view: PlayerView, trigger: ReactionTrigger): Action[] {
  const { self, opponent } = view;
  const actions: Action[] = [{ type: 'PASS' }];
  if (trigger === 'REFLECT_PLAYED') {
    for (const c of reflectCombos(self)) actions.push({ type: 'CANCEL_REFLECT', kId: c.k, jId: c.j, qId: c.q });
    return actions;
  }
  if (trigger === 'DEVASTATION') {
    // Contra a Devastação, só o Reflect responde (F3).
    for (const c of reflectCombos(self)) actions.push({ type: 'REFLECT', kId: c.k, jId: c.j, qId: c.q });
    return actions;
  }
  if (!opponent.absoluteDefense) {
    // Contra a jogada de K, só a Guarda nos replays de antes das regras 17 (`kingReactionAnyTarget`).
    const guardOnly = trigger === 'K_PLAYED' && view.config.kingReactionAnyTarget !== true;
    const targets = guardOnly ? opponent.guard : [...opponent.attackBuffs, ...opponent.defenseBuffs, ...opponent.guard];
    for (const c of sources(self.hand, 'A')) {
      for (const t of targets) actions.push({ type: 'TRAP', cardId: c.id, targetId: t.id });
    }
  }
  // O Reflect responde ao ataque (F2), também contra um atacante sob Defesa Absoluta, que o anula mas não o impede.
  if (trigger === 'ATTACK') {
    for (const c of reflectCombos(self)) actions.push({ type: 'REFLECT', kId: c.k, jId: c.j, qId: c.q });
  }
  return actions;
}

/**
 * Os descartes do limite de especiais (`CHOOSE`, E3): uma combinação por multiconjunto de tipos de carta, com as cartas compradas
 * por último de cada tipo (as do mesmo tipo dão o mesmo resultado).
 */
function discardOptions(hand: SpecialCard[], owed: number): Action[] {
  const byKind = new Map<SpecialKind, SpecialCard[]>();
  for (const card of hand) byKind.set(card.kind, [...(byKind.get(card.kind) ?? []), card]);
  const kinds = [...byKind.keys()];
  const options: Action[] = [];
  const walk = (i: number, left: number, picked: string[]): void => {
    if (left === 0) {
      options.push({ type: 'DISCARD', cardIds: picked });
      return;
    }
    if (i === kinds.length) return;
    const cards = byKind.get(kinds[i]!)!;
    for (let n = Math.min(left, cards.length); n >= 0; n -= 1) walk(i + 1, left - n, [...picked, ...cards.slice(cards.length - n).map((c) => c.id)]);
  };
  walk(0, owed, []);
  return options;
}

/** Jogadas canônicas disponíveis para quem vê `view`. Lista vazia = não é a vez dele. */
export function legalActions(view: PlayerView): Action[] {
  const phase = view.phase;
  switch (phase.kind) {
    case 'GAME_OVER':
      return [];
    case 'EQUIP': {
      if (view.self.equipSubmitted) return [];
      const owed = discardsOwed(view.config, view.self.hand.length);
      if (owed > 0) return discardOptions(view.self.hand, owed);
      const arrangements = equipOptions(view);
      // As especiais do começo (regras 19 e 26): uma variante por quantidade em cada papel (as cartas do mesmo tipo dão o mesmo resultado).
      return openingChoices(view).flatMap((specials) =>
        arrangements.map((destinations): Action => (specials.length > 0 ? { type: 'EQUIP', destinations, specials } : { type: 'EQUIP', destinations })),
      );
    }
    case 'RESURRECTION':
      // A origem da fusão restringe a coleta à especial; a janela do Equipar conserva as opções da quadra.
      if (phase.player !== view.me) return [];
      if (phase.source === 'FUSION') {
        return [{ type: 'PASS' }, ...specialResurrectionChoices(view.graveyard, view.opponent, view).map((special): Action => ({ type: 'RESURRECT_PLUS', special }))];
      }
      return [{ type: 'PASS' }, ...resurrectOptions(view)];
    case 'EXTRA_DRAW':
      return phase.player === view.me ? [{ type: 'PASS' }, { type: 'EXTRA_DRAW' }] : [];
    case 'ORDER_CHOICE':
      if (phase.player !== view.me) return [];
      // Com Defender (regras 16), ele toma o lugar de atacar em segundo.
      return [
        { type: 'CHOOSE_ORDER', first: true },
        view.config.defendChoice === true ? { type: 'DEFEND' } : { type: 'CHOOSE_ORDER', first: false },
      ];
    case 'ATTACK_MAIN':
      return phase.player === view.me ? mainOptions(view) : [];
    case 'REACTION':
      return phase.responder === view.me ? reactionOptions(view, phase.trigger) : [];
    case 'LUCK_SLOT':
      // A especial do Slot já saiu do cemitério: só a escolha do papel e da jogada do Ás, como na coleta especial.
      if (phase.player !== view.me) return [];
      // A numérica da Compra extra: as fileiras que aceitam, como na Ressurreição, e, com as duas cheias, o descarte (regras 29).
      if (phase.card.kind === 'NUM') {
        const rows = resurrectionRows(view.config, view.self);
        const places = (['ATK', 'DEF'] as const).filter((row) => rows[row].kind !== 'BLOCKED').map((row): Action => ({ type: 'PLACE_EXTRA', row }));
        return canDiscardExtra(view.config, view.self) ? [...places, { type: 'DISCARD_EXTRA' }] : places;
      }
      return specialResurrectionChoices([phase.card], view.opponent, { ...view, drawn: true }).map((special): Action => ({ type: 'USE_LUCK_SPECIAL', special }));
  }
}
