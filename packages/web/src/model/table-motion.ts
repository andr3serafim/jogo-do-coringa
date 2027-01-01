// O movimento das jogadas comuns (sub-projeto 6 §8, fatia 5): quem recua antes de voar, quando cada carta pousa, quem sai para o cemitério
// (e se estoura em cacos) e quais vizinhas esperam a batida da saída para deslizar. Puro: sem React nem DOM, como `effects.ts`. Nada daqui
// muda a linha do tempo: os efeitos correm por cima das batidas, presos ao início de cada uma.
import type { Card, GameEvent, PlayerId, PlayerView, PublicPlayer, SpecialCard } from '@coringa/engine';
import { isReturnedExtra, PACE_MS, REVEAL_STAGGER_MS, ROW_EXIT_MS } from '@coringa/protocol';
import { GRAVE_ACE_RETURN_MS } from './mausoleum-motion.ts';
import type { Beat } from './timeline.ts';

/** Os tempos e os tamanhos do movimento (ms e px). `landAfterMs` é o `visualDuration` da `LAYOUT_SPRING`. */
export const TABLE_MOTION = {
  recoilMs: 90,
  recoilPx: 6,
  landAfterMs: 420,
  squash: 1.06,
  squashMs: 160,
  dropPx: 14,
  dropMs: 220,
  dust: 5,
  dustBudget: 10,
  dustMs: 520,
  crackShakeMs: 120,
  shards: 10,
  shardBudget: 40,
  shardMs: 650,
  exitMs: 360,
  fanStaggerMs: 40,
  dealFlightMs: 320,
} as const;

/**
 * A carta que sai da fileira ao cemitério (pedido do autor, 2026-12-11, "Saída 1 + 3"): os tempos aprovados no quadro "Saída final", contados
 * do início da corrida de saídas. A carta descola em `liftAtMs`, voa em curva por `flightMs` tombando `tiltDeg` para o cemitério,
 * assenta em `settleMs`; as saídas seguidas partem `staggerMs` uma depois da outra e dividem uma batida de `beatMs` (`timeline.ts`). No pouso,
 * `bats` morcegos sobem em leque por `batMs`, batendo as asas a cada `flapMs`. Sem véu nem desfoque (pedido do autor, 2026-12-12). Nada disso muda `TABLE_MOTION.exitMs`, que as outras saídas e o momento usam.
 */
export const ROW_EXIT = {
  beatMs: ROW_EXIT_MS,
  staggerMs: 96,
  liftAtMs: 127,
  flightMs: 720,
  settleMs: 176,
  tiltDeg: 11,
  bats: 5,
  batMs: 656,
  flapMs: 88,
} as const;

/**
 * As cartas que voam num tempo próprio (ms), no lugar da mola do layout: a carta roubada do Roubo S+, do golpe à chegada aos Bônus de quem
 * roubou (a viagem da Lâmina, spec 2026-12-03-roubo-s-mais §8.1). Só com momento: na reconexão ela desliza com a mola de sempre.
 */
export function flightsOf(beats: readonly Beat[]): ReadonlyMap<string, number> {
  const flights = new Map<string, number>();
  for (const { event, moment } of beats) {
    if (event.type === 'BuffStolen' && moment?.arriveAtMs !== undefined) flights.set(event.card.id, moment.arriveAtMs - moment.impactAtMs);
  }
  return flights;
}

/** As batidas de cena desenham as próprias cópias: nada daqui vale nelas. */
const plainBeats = (beats: readonly Beat[]): Beat[] => beats.filter((beat) => beat.scene === null);

/**
 * Quando a batida mexe na mesa: o início dela, ou, no momento da especial do oponente (bloco A dos pontos do playtest, ponto 1), o impacto,
 * quando a carta grande chega ao destino ou ao alvo.
 */
export const touchMs = (beat: Beat): number => beat.moment?.impactAtMs ?? beat.graveImpactAtMs ?? beat.startMs;

export function collectedAceTarget(event: GameEvent): string | undefined {
  return event.type === 'TrapUsed' ? event.target.id : event.type === 'CardStolen' ? event.card.id : undefined;
}

/**
 * A carta da Compra extra que voa do centro da mesa neste evento: a numérica, até a fileira dela (ou o cemitério, sem fileira), e a especial
 * que não coube, até o cemitério. A que equipa ou é usada voa na batida da jogada dela (`Beat.fromDeck`).
 */
export function extraCardOf(event: GameEvent): Card | null {
  if (event.type === 'ExtraPlaced') return event.card;
  return event.type === 'LuckSpecialUsed' && isReturnedExtra(event) ? event.card : null;
}

/**
 * Quanto dura o voo da carta recolhida: a batida inteira; na Compra extra, no máximo `PACE_MS.ExtraPlaced` (online, a sua especial segura a
 * batida pelo momento que o oponente vê, e o voo não se arrasta com ela).
 */
export function centerFlightMs(beat: Beat): number {
  return beat.fromDeck || extraCardOf(beat.event) ? Math.min(beat.durationMs, PACE_MS.ExtraPlaced!) : beat.durationMs;
}

/**
 * O cemitério como a mesa o mostra enquanto a carta da Compra extra que não coube ainda não chegou nele: a `view` já a tem no topo, e a lápide
 * segue com a de antes e a conta dela até o fim do voo (com movimento reduzido, até a batida em que ela iria). `null` quando não há o que segurar.
 */
export function discardHeld(beats: readonly Beat[], index: number, graveyard: readonly Card[], reduced: boolean): { top: Card | null; count: number } | null {
  const last = graveyard.at(-1);
  const at = beats.findIndex(({ event }) => extraCardOf(event)?.id === last?.id && !(event.type === 'ExtraPlaced' && event.row));
  if (last === undefined || at < 0 || index < 0 || index > at || (reduced && index === at)) return null;
  return { top: graveyard.at(-2) ?? null, count: graveyard.length - 1 };
}

/** As cartas que saem da mão de quem jogou, neste evento. */
function handCards(event: GameEvent): { player: PlayerId; cards: SpecialCard[] } | null {
  switch (event.type) {
    case 'BuffPlayed':
      return { player: event.player, cards: [event.card] };
    case 'GuardPlayed':
      return { player: event.player, cards: event.cards };
    case 'TrapUsed':
    case 'Sacrificed':
      return { player: event.player, cards: [event.card] };
    case 'CardStolen':
      return { player: event.player, cards: [event.ace] };
    case 'BuffStolen':
      return { player: event.player, cards: event.aces };
    case 'DevastationCast':
      return { player: event.player, cards: [event.k, event.a, event.x] };
    case 'EffectCast':
      return { player: event.player, cards: event.cards };
    default:
      return null;
  }
}

/**
 * As suas cartas que saem da sua mão: id → início da batida. Só as suas: a mão do oponente são versos, sem de onde recuar. No momento (o seu
 * Roubo S+), não: as cópias da camada saem do lugar delas.
 */
export function recoilsOf(beats: readonly Beat[], me: PlayerId): ReadonlyMap<string, number> {
  const recoils = new Map<string, number>();
  for (const beat of plainBeats(beats)) {
    if (beat.kind === 'moment' || beat.fromGrave) continue;
    const from = handCards(beat.event);
    if (from?.player === me) for (const card of from.cards) recoils.set(card.id, beat.startMs);
  }
  return recoils;
}

/**
 * A sua especial que vai da mão à mesa em curva (pedido do autor, 2026-12-12): J, Q, K e o Selvagem como J ou Q, no voo da carta que vai ao
 * cemitério, até a vaga dela. id → o início da batida. Fora a do momento (a do oponente) e a que voltou do cemitério. Só ao vivo e com
 * movimento: quem decide é a máquina das batidas. Essas cartas não recuam nem pousam pelo `Card`: quem voa e assenta é a cópia do `Leaving`.
 */
export function arrivalsOf(beats: readonly Beat[], me: PlayerId): ReadonlyMap<string, number> {
  const arrivals = new Map<string, number>();
  for (const beat of plainBeats(beats)) {
    const { event } = beat;
    if (beat.kind === 'moment' || beat.fromGrave || (event.type !== 'BuffPlayed' && event.type !== 'GuardPlayed') || event.player !== me) continue;
    for (const card of event.type === 'BuffPlayed' ? [event.card] : event.cards) arrivals.set(card.id, beat.startMs);
  }
  return arrivals;
}

/**
 * A numérica do oponente que a revelação do Equipar põe na mesa (spec do ritmo de leitura, 2026-12-14): sai da área da mão dele, do tamanho
 * de um verso, e faz a curva da saída ao cemitério até a vaga, um pouco mais rápida. Descola em `liftAtMs`, voa por `flightMs`, assenta em
 * `settleMs`; as cartas partem `staggerMs` uma depois da outra, e o protocolo dá à batida `REVEAL_FLIGHT_MS` mais um passo por carta.
 */
export const REVEAL = { staggerMs: REVEAL_STAGGER_MS, liftAtMs: 80, flightMs: 520, settleMs: 140 } as const;

/** Quando a carta revelada termina de assentar (ms desde o começo da linha do tempo), a partir de quando ela descola. */
export const revealEndMs = (startMs: number): number => startMs + REVEAL.liftAtMs + REVEAL.flightMs + REVEAL.settleMs;

/**
 * As numéricas que o oponente pôs na mesa no Equipar dele: id → quando cada uma descola (o início da batida, mais um passo por carta). Só
 * na batida que ganhou o tempo de leitura (`held`: ao vivo e com quem vê); o movimento reduzido decide a máquina, como em `arrivalsOf`.
 * A carta trocada (a velha, que vai ao cemitério) não entra: ela sai como hoje.
 */
export function revealsOf(beats: readonly Beat[], me: PlayerId): ReadonlyMap<string, number> {
  const reveals = new Map<string, number>();
  for (const beat of plainBeats(beats)) {
    const { event } = beat;
    if (event.type !== 'CardsPlaced' || event.player === me || !beat.held) continue;
    event.placements.forEach(({ card }, i) => reveals.set(card.id, beat.startMs + i * REVEAL.staggerMs));
  }
  return reveals;
}

/** Quando a especial em curva toca a vaga e quando termina de assentar (ms desde o começo da linha do tempo). */
export const arrivalTouchMs = (startMs: number): number => startMs + ROW_EXIT.liftAtMs + ROW_EXIT.flightMs;
export const arrivalEndMs = (startMs: number): number => arrivalTouchMs(startMs) + ROW_EXIT.settleMs;

export interface Landing {
  /** Quando a carta assenta (achata e solta a poeira), em ms desde o começo da linha do tempo. */
  atMs: number;
  /** A carta não tinha de onde voar: espera a batida e cai de `dropPx` acima. */
  drop: boolean;
  /** Quantos puffs de poeira ela solta: `dustPerCard` das cartas que pousam na mesma batida. */
  dust: number;
  /**
   * A carta não tinha de onde voar, e a cópia do momento chega nela (a especial do oponente): fica escondida até `atMs` e aparece de uma
   * vez, com o achatamento e a poeira, sem a queda.
   */
  snap?: true;
}

/**
 * No máximo `dust` puffs por carta e `dustBudget` por batida (§11): as cartas do Equipar pousam juntas, e a medição da fatia 5 achou a
 * compra abaixo de 50 quadros por segundo com os 30 puffs dela.
 */
export const dustPerCard = (count: number): number => Math.min(TABLE_MOTION.dust, Math.floor(TABLE_MOTION.dustBudget / Math.max(1, count)));

/**
 * Quando cada carta que chega pousa. A sua, da mão, depois do recuo e da mola; a do oponente cai no destino na batida dela; as do Equipar
 * pousam todas em `dropMs`, e as suas só não caem se o rascunho estava à vista (`draftShown`: você confirmou nesta página). A numérica
 * roubada voa de uma fileira para a outra, sem recuo. Com movimento reduzido (`reduced`) a carta da Compra extra não voa: a de verdade aparece
 * no começo da batida, sem deixar a vaga vazia.
 */
export function landingsOf(beats: readonly Beat[], me: PlayerId, draftShown: boolean, reduced = false): ReadonlyMap<string, Landing> {
  const boughtAt = (beat: Beat) => beat.startMs + (reduced ? 0 : centerFlightMs(beat));
  const { recoilMs, landAfterMs, dropMs, exitMs } = TABLE_MOTION;
  const landings = new Map<string, Landing>();
  for (const beat of plainBeats(beats)) {
    const { event, startMs } = beat;
    const here: [string, Omit<Landing, 'dust'>][] = [];
    switch (event.type) {
      case 'MausoleumActivated':
        if (beat.kind === 'mausoleum' && beat.durationMs > 0) {
          for (const ace of event.aces ?? []) here.push([ace.id, { atMs: startMs + beat.durationMs, drop: false, snap: true }]);
        }
        break;
      case 'BuffPlayed':
      case 'GuardPlayed': {
        const cards = event.type === 'BuffPlayed' ? [event.card] : event.cards;
        const mine = event.player === me;
        for (const card of cards) {
          // A especial que a roleta do Slot levou até a zona (`reeled`) assenta no começo da batida, quando a cena acaba e a carta voada sai
          // com ela, dos dois lados: no fim, a zona ficaria vazia a batida inteira.
          if (beat.reeled && beat.fromGrave?.id === card.id) here.push([card.id, { atMs: startMs, drop: false, snap: true }]);
          else if (beat.moment) here.push([card.id, { atMs: beat.moment.impactAtMs, drop: false, snap: true }]);
          else if (beat.fromGrave?.id === card.id) here.push([card.id, { atMs: beat.fromDeck ? boughtAt(beat) : startMs + beat.durationMs, drop: false, snap: true }]);
          else here.push([card.id, mine ? { atMs: startMs + recoilMs + landAfterMs, drop: false } : { atMs: startMs + dropMs, drop: true }]);
        }
        break;
      }
      case 'CardsPlaced':
        for (const { card } of event.placements) here.push([card.id, { atMs: startMs + dropMs, drop: event.player !== me || !draftShown }]);
        break;
      case 'ExtraPlaced':
        // A numérica da Compra extra voa do centro (`CollectedSpecialFlight`) até a fileira: a de verdade aparece quando ela chega. A que vai ao
        // cemitério não tem pouso: a lápide segue com a de antes até o fim do voo (`discardHeld`), e só então a carta dela monta.
        if (event.row) here.push([event.card.id, { atMs: boughtAt(beat), drop: false, snap: true }]);
        break;
      case 'EffectCast':
        if (beat.moment) for (const card of event.cards) here.push([card.id, { atMs: beat.moment.impactAtMs + exitMs, drop: false, snap: true }]);
        break;
      case 'CardStolen':
        here.push([event.card.id, { atMs: touchMs(beat) + landAfterMs, drop: false }]);
        // No momento, o Ás vem da mão do oponente e fica no topo do cemitério (sem numérica deslocada): aparece quando a cópia chega lá.
        if (beat.moment) here.push([event.ace.id, { atMs: beat.moment.impactAtMs + exitMs, drop: false, snap: true }]);
        else if (beat.graveImpactAtMs !== undefined) {
          here.push([event.ace.id, { atMs: Math.min(startMs + beat.durationMs, beat.graveImpactAtMs + GRAVE_ACE_RETURN_MS), drop: false, snap: true }]);
        }
        break;
      case 'BuffStolen':
        // A Lâmina (Roubo S+): a carta roubada atravessa a mesa depois do golpe e assenta no fim da viagem (`arriveAtMs`, o voo próprio de
        // `flightsOf`). Os 2 Ases ficam escondidos (os seus, na mão, enquanto as cópias sobem) e aparecem no topo do cemitério quando o Ás
        // fundido chega lá.
        here.push([event.card.id, { atMs: beat.moment?.arriveAtMs ?? touchMs(beat) + landAfterMs, drop: false }]);
        if (beat.moment) for (const ace of event.aces) here.push([ace.id, { atMs: beat.moment.impactAtMs + exitMs, drop: false, snap: true }]);
        break;
      default:
        break;
    }
    const dust = dustPerCard(here.length);
    for (const [id, landing] of here) landings.set(id, { ...landing, dust });
  }
  return landings;
}

export interface LeavingCurve {
  /** A duração real da corrida de saídas sobre `ROW_EXIT.beatMs`: 1 sem teto, menos com teto. Os tempos do voo são multiplicados por ela. */
  pace: number;
}

export interface Leaving {
  /** O início da batida em que a carta sai. */
  startMs: number;
  /** A carta quebra (K da Guarda, o alvo da Armadilha e do Sacrifício): estoura em cacos em vez de voar ao cemitério. */
  shatter: boolean;
  /** A carta sai da fileira ao cemitério (2026-12-11): voa em curva, e não na linha reta de `exitMs`. */
  curve?: LeavingCurve;
}

/**
 * As corridas de saídas de fileira: as batidas de `CardsRemovedFromRow` seguidas (as quietas no meio não cortam), cada uma com o passo da
 * corrida inteira.
 */
function rowExitCurves(beats: readonly Beat[]): ReadonlyMap<Beat, LeavingCurve> {
  const curves = new Map<Beat, LeavingCurve>();
  let run: Beat[] = [];
  const flush = () => {
    const first = run[0];
    const last = run.at(-1);
    if (first !== undefined && last !== undefined) {
      const curve = { pace: (last.startMs + last.durationMs - first.startMs) / ROW_EXIT.beatMs };
      for (const beat of run) curves.set(beat, curve);
    }
    run = [];
  };
  for (const beat of beats) {
    if (beat.kind === 'quiet') continue;
    if (beat.event.type === 'CardsRemovedFromRow' && beat.scene === null) run.push(beat);
    else flush();
  }
  flush();
  return curves;
}

/**
 * As cartas que vão ao cemitério numa batida que não é cena: id → a batida e se estoura. O K que segura o golpe quebra no contato da carta que
 * cruza a mesa (`strikes`, `model/strike.ts`), e não no começo da batida.
 */
export function leavingOf(beats: readonly Beat[], strikes: ReadonlyMap<Beat, { hitMs: number }> = new Map()): ReadonlyMap<string, Leaving> {
  const leaving = new Map<string, Leaving>();
  const curves = rowExitCurves(beats);
  // A trocada do Equipar não tem batida longa: o voo encolhe para pousar até o fim da linha do tempo (com os controles de volta, nada voa).
  const last = beats.at(-1);
  const endMs = last === undefined ? 0 : last.startMs + last.durationMs;
  const swapFlightMs = ROW_EXIT.liftAtMs + ROW_EXIT.flightMs + ROW_EXIT.settleMs;
  for (const beat of plainBeats(beats)) {
    const { event } = beat;
    const startMs = touchMs(beat);
    // No momento, a carta que o oponente usou vem da mão dele (versos sem id): quem a leva ao cemitério é a camada do momento.
    const opponentHand = beat.kind === 'moment';
    const add = (cards: readonly { id: string }[], shatter: boolean, curve?: LeavingCurve, delayMs = 0) => {
      for (const card of cards) leaving.set(card.id, { startMs: startMs + delayMs, shatter, ...(curve ? { curve } : {}) });
    };
    switch (event.type) {
      case 'CardsRemovedFromRow':
        add(event.cards, false, curves.get(beat));
        break;
      case 'BuffPlayed':
        // A carta a mais tomou o lugar da última (regras 27).
        if (event.replaced) add([event.replaced], false);
        break;
      case 'BuffRemoved':
      case 'InitiativeCapPenalty':
        add(event.cards, false);
        break;
      case 'HandLimitPenalty':
        // Na RETURN (regra 15) o excesso volta ao monte, não ao cemitério: some da mão sem o voo.
        if (event.penalty !== 'RETURN') add(event.cards, false);
        break;
      case 'CardsPlaced':
        add(event.placements.flatMap((placement) => (placement.replaced ? [placement.replaced] : [])), false, {
          pace: Math.min(1, Math.max(0, endMs - startMs) / swapFlightMs),
        });
        break;
      case 'DevastationCast':
        add([event.k, event.a, event.x], false);
        break;
      case 'EffectCast':
        if (!opponentHand) add(event.cards, false);
        break;
      case 'DeathTicked':
        // A carta em 0 já vem rachada: ela se desfaz em cacos, no lugar dela.
        add(event.dead, true);
        break;
      case 'EffectEnded':
        add(event.dead ?? [], true);
        break;
      case 'CardStolen':
        if (!opponentHand && !beat.fromGrave) add([event.ace], false);
        break;
      case 'TrapUsed':
      case 'Sacrificed':
        if (!opponentHand && !beat.fromGrave) add([event.card], false);
        add([event.target], true);
        break;
      case 'GuardBroken':
        add(event.cards, true, undefined, strikes.get(beat)?.hitMs);
        break;
      case 'DefenseBuffsBroken':
        add(event.cards, true);
        break;
      default:
        break;
    }
  }
  return leaving;
}

/**
 * O cemitério que vira monte (spec do ritmo de leitura, 2026-12-14): quando o monte acaba, até `backs` versos saem da lápide, um a cada
 * `staggerMs`, e fazem a curva da saída ao cemitério até o monte (descola em `liftAtMs`, voa por `flightMs`, assenta em `settleMs`). Tudo
 * cabe na batida do reembaralhar (`RESHUFFLE_MS`, do protocolo).
 */
export const RESHUFFLE = { backs: 6, staggerMs: 90, liftAtMs: 100, flightMs: 700, settleMs: 150 } as const;

/** As cartas que um evento manda ao cemitério, na ordem do evento (a última fica por cima). Só lê o evento: a regra é do motor. */
function graveCardsOf(event: GameEvent): readonly Card[] {
  switch (event.type) {
    case 'CardsRemovedFromRow':
    case 'BuffRemoved':
    case 'InitiativeCapPenalty':
    case 'GuardBroken':
    case 'DefenseBuffsBroken':
    case 'RowDevastated':
      return event.cards;
    case 'BuffPlayed':
      return event.replaced ? [event.replaced] : [];
    case 'HandLimitPenalty':
      // Na RETURN (regra 15) o excesso volta ao monte.
      return event.penalty === 'RETURN' ? [] : event.cards;
    case 'CardsPlaced':
      return event.placements.flatMap((placement) => (placement.replaced ? [placement.replaced] : []));
    case 'DevastationCast':
      return [event.k, event.a, event.x];
    case 'EffectCast':
      return event.cards;
    case 'DeathTicked':
      return event.dead;
    case 'EffectEnded':
      return event.dead ?? [];
    case 'CardStolen':
      return [event.ace];
    case 'TrapUsed':
    case 'Sacrificed':
      return [event.card, event.target];
    default:
      return [];
  }
}

export interface Reshuffle {
  /** O início da batida do `DeckReshuffled`. */
  startMs: number;
  /** Quantos versos voam: `RESHUFFLE.backs`, ou menos, se o cemitério tinha menos cartas. */
  backs: number;
  /**
   * O cemitério como estava no instante do reembaralhar, que a lápide mostra até o último verso descolar. O `DeckReshuffled` vem no mesmo
   * passo do golpe que fecha a rodada, depois das saídas de fileira: o topo é a última carta que caiu antes dele no passo, ou o de antes.
   */
  graveTop: Card | null;
  graveCount: number;
}

/**
 * A batida do reembaralhar, se ela ganhou o tempo de leitura (`held`: ao vivo e com quem vê); o movimento reduzido decide a máquina.
 * `topBefore`: o topo do cemitério antes do passo.
 */
export function reshuffleOf(beats: readonly Beat[], topBefore: Card | null = null): Reshuffle | null {
  let graveTop = topBefore;
  for (const beat of beats) {
    const { event } = beat;
    if (event.type !== 'DeckReshuffled') {
      graveTop = graveCardsOf(event).at(-1) ?? graveTop;
      continue;
    }
    if (!beat.held) return null;
    return { startMs: beat.startMs, backs: Math.min(RESHUFFLE.backs, event.count), graveTop, graveCount: event.count };
  }
  return null;
}

/** Quando o último verso descola da lápide: a partir daí ela mostra o cemitério novo. */
export const reshuffleReleaseMs = ({ startMs, backs }: Reshuffle): number => startMs + Math.max(0, backs - 1) * RESHUFFLE.staggerMs + RESHUFFLE.liftAtMs;

/** No máximo `shards` cacos por carta e `shardBudget` por batida (§11: até ~60 partículas vivas). */
export const shardsPerCard = (count: number): number => Math.min(TABLE_MOTION.shards, Math.floor(TABLE_MOTION.shardBudget / count));

type Zone = 'attackRow' | 'defenseRow' | 'attackBuffs' | 'defenseBuffs' | 'guard' | 'hand';

/** A zona de bônus (ou a Guarda) de uma especial que sai; o Selvagem pode estar em qualquer uma das duas de bônus. */
function specialZones(card: SpecialCard): Zone[] {
  if (card.kind === 'K') return ['guard'];
  if (card.kind === 'J') return ['attackBuffs'];
  if (card.kind === 'Q') return ['defenseBuffs'];
  return ['attackBuffs', 'defenseBuffs'];
}

/** De onde as cartas deste evento saem: o dono e as zonas. */
function vacated(event: GameEvent): { player: PlayerId; zones: Zone[] }[] {
  const places: { player: PlayerId; zones: Zone[] }[] = [];
  const hand = handCards(event);
  if (hand) places.push({ player: hand.player, zones: ['hand'] });
  switch (event.type) {
    case 'CardsRemovedFromRow':
      places.push({ player: event.player, zones: [event.row === 'ATK' ? 'attackRow' : 'defenseRow'] });
      break;
    case 'BuffPlayed':
      if (event.replaced) places.push({ player: event.player, zones: [event.as === 'J' ? 'attackBuffs' : 'defenseBuffs'] });
      break;
    case 'BuffRemoved':
      places.push({ player: event.player, zones: [...new Set(event.cards.flatMap(specialZones))] });
      break;
    case 'GuardBroken':
      places.push({ player: event.player, zones: ['guard'] });
      break;
    case 'DefenseBuffsBroken':
      places.push({ player: event.player, zones: ['defenseBuffs'] });
      break;
    case 'TrapUsed':
    case 'Sacrificed':
      places.push({ player: event.targetOwner, zones: specialZones(event.target) });
      break;
    case 'CardStolen':
      places.push({ player: event.from, zones: [event.fromRow === 'ATK' ? 'attackRow' : 'defenseRow'] });
      break;
    case 'BuffStolen':
      places.push({ player: event.from, zones: [event.as === 'J' ? 'attackBuffs' : 'defenseBuffs'] });
      break;
    case 'CardsPlaced':
      for (const placement of event.placements) {
        if (placement.destination === 'REPLACE_LAST_ATK') places.push({ player: event.player, zones: ['attackRow'] });
        if (placement.destination === 'REPLACE_LAST_DEF') places.push({ player: event.player, zones: ['defenseRow'] });
      }
      break;
    case 'HandLimitPenalty':
    case 'InitiativeCapPenalty':
      places.push({ player: event.player, zones: ['hand'] });
      break;
    case 'MausoleumActivated':
      if (event.aces) places.push({ player: event.player, zones: ['hand'] });
      break;
    default:
      break;
  }
  return places;
}

function zoneCards(view: PlayerView, player: PlayerId, zone: Zone): readonly { id: string }[] {
  if (zone === 'hand') return player === view.me ? view.self.hand : [];
  const side: PublicPlayer = player === view.me ? view.self : view.opponent;
  return side[zone];
}

/**
 * As cartas que ficam no lugar de onde outra sai (a mesma fileira, a Guarda, a zona de bônus ou a sua mão) esperam o início da batida da
 * saída para deslizar até a vaga: a cópia da que sai fica no lugar até lá (E2). Com mais de uma saída no mesmo lugar, vale a última: a
 * carta desliza uma vez só, até o lugar final. `view` é a de depois da linha do tempo.
 */
export function shiftDelaysOf(beats: readonly Beat[], view: PlayerView, arrivals: ReadonlyMap<string, number> = new Map()): ReadonlyMap<string, number> {
  const shifts = new Map<string, number>();
  const curves = rowExitCurves(beats);
  for (const beat of plainBeats(beats)) {
    // A carta que sai da fileira em curva (2026-12-11) deixa o buraco quando descola: as vizinhas esperam o começo do voo. A sua especial em
    // curva (`arrivals`, 2026-12-12) também, na mão.
    const hand = handCards(beat.event);
    const pace = curves.get(beat)?.pace ?? (hand?.cards.some((card) => arrivals.has(card.id)) ? 1 : undefined);
    const atMs = touchMs(beat) + (pace !== undefined ? Math.round((ROW_EXIT.liftAtMs + 0.35 * ROW_EXIT.flightMs) * pace) : 0);
    for (const { player, zones } of vacated(beat.event)) {
      for (const zone of zones) if (zone !== 'hand' || !beat.fromGrave) {
        for (const card of zoneCards(view, player, zone)) shifts.set(card.id, atMs);
      }
    }
  }
  return shifts;
}
