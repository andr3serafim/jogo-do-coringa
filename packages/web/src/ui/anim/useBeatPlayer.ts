// Toca as batidas do último `state` (spec §4.1): uma "máquina" por `state` (a linha do tempo, a batida de agora e se já
// acabou), a inversão da tela inteira e a cortina escura das cenas, que são do palco, não da linha do tempo de um `state`.
//
// A máquina nasce durante a renderização, no mesmo desenho em que a `view` nova chega, porque as cartas precisam do
// atraso da transição (e os controles, de saber que há batida) nesse desenho e não no seguinte. Os timers saem do efeito.
//
// A inversão (`filter: invert(1)`) e a cortina (o escurecimento de tela inteira da cena) seguem outra regra: depois de
// ligadas, só o seu próprio timer as desliga. Um `state` novo que chega no meio delas (o bot responde em ~600 ms) troca
// a linha do tempo, mas não as corta nem as esquece. As duas, e a faixa, passam pela MESMA `FlashLock` (spec §10.4: o
// limite de 3 trocas claro ↔ escuro em 1 s vale para a tela e soma tudo o que muda a luminância dela):
// - a inversão pede licença na hora de ligar. Recusada pela conta das 3 trocas (a faixa e a cortina de antes a encheram), ela
//   espera o primeiro instante em que cabe inteira, se ainda acabar dentro da cena; recusada pelo resfriamento entre
//   inversões, a cena segue sem inversão;
// - a cortina sobe se a regra deixa (sem ela, a cena mostra só o painel) e desce quando nenhuma cena a segura, mas nunca
//   antes de 1 s no ar e nunca antes de a regra deixar: se a descida quebraria o limite, ela espera;
// - a cortina cheia do Juízo Final (a tela toda de tinta durante o vídeo) só sobe no começo da batida, já cheia ou a partir da
//   cortina no ar; recusada, a cena fica no painel. No fim do vídeo ela passa à de sempre (uma troca), e a descida leva as duas juntas;
// - a faixa quer estar no ar quando a batida de agora tem faixa (`bannerBeatAt`) e não há cena nem cortina, e ao vivo fica no ar
//   depois disso até o texto completar o tempo de leitura (`bannerReadMs`, U1 do sub-projeto 5), mesmo com as batidas já
//   acabadas: só o visual fica, os controles voltam no fim da linha do tempo, e o pulo, uma cena ou a cortina a tiram; ela sobe e
//   desce quando a regra deixa e, recusada, fica como está até deixar (um `catchUp` logo depois de uma cena ao vivo subia a
//   faixa no instante em que a cortina descia). Só o visual espera: as batidas e os controles seguem a linha do tempo.
//
// Um `state` novo no meio das batidas troca a linha do tempo, salvo o quieto: ao vivo, na mesma época e só com eventos de batida
// quieta (`quietOnly`: a confirmação do Equipar de alguém). Esse não anima nada, e a linha em curso segue tocando até o fim, com a
// `view` nova já desenhada (decisoes.md 2026-11-03 (1), ponto 17): o servidor aplica o Equipar vazio de quem recebeu zero numéricas
// logo depois do passo que deu as cartas, e ele cortava o golpe que fecha a rodada, com a cena do Ataque Absoluto junto. Vale também
// para o oponente que confirma no meio do golpe. Outra época (a mesa de decisões mudou), o `catchUp` e o `resync` trocam como sempre.
//
// Terminar na hora (pulo, ou um `state` novo no meio das batidas) também precisa terminar as transições de layout que o
// Motion deixou no ar, com o atraso que ainda faltava: a carta ficaria no lugar velho enquanto a mesa já mostra a `view`
// nova. O Motion não encerra uma transição em andamento quando a medida muda (o alvo é o mesmo), então as cartas que a
// linha do tempo velha mexia são remontadas (`marks`, que entram na `key` da carta) com transição de duração zero
// (`instant`): o elemento novo retoma de onde o velho estava e chega na hora.
//
// O pulo cancela os timers da linha do tempo (nenhuma inversão, cortina ou batida chega depois dele), e a inversão confere
// o movimento reduzido na hora de ligar: ligá-lo com a linha do tempo no ar também vale.
//
// O momento da especial do oponente (bloco A dos pontos do playtest, ponto 1) sobe a cortina leve (o véu, `veil`), pela mesma trava; com
// movimento reduzido, não. A máquina guarda a conta dos momentos do turno (`momentsMs`) para a seguinte, que encolhe o segundo; o
// `resync` zera.
//
// O Slot da Sorte é uma barreira (`model/slot-segments.ts`): a linha do tempo é tocada em segmentos, cortados depois de cada batida de
// Slot, e o segmento seguinte só é agendado quando o Slot termina (no fim do giro, ou no salto do pular). Todo tempo de dentro de um
// segmento conta da abertura dele (`anchorOf`, e `localMs` nos leitores do palco). Na batida do Slot, a abertura leva ao GIRAR (`wait`);
// o giro (`spin`: o clique do dono, o automático depois de `slotAutoMs`, ou o repassado pelo servidor) agenda a entrega, a descida da
// cortina e a abertura do segmento seguinte. O pular no giro (`skipSlot`) só reagenda esses três; o pulo geral numa batida antes do Slot
// para na espera do GIRAR, em vez de encerrar a linha do tempo. Sem Slot no passo, há um segmento só, que começa em 0: o player é o de antes.
import type { PlayerId } from '@coringa/engine';
import { momentsMs, SLOT_WAIT_MS, type StateMessage } from '@coringa/protocol';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { blowOf } from '../../model/blow.ts';
import { BLOW_MS, lightFits, lightOf, type BlowLight, type Shining } from '../../model/blow-motion.ts';
import { bannerBeatAt, damageBeatIndex, dealsOf, delaysOf, plannedBannerSwitches, type Deals } from '../../model/effects.ts';
import { SCENE_MOMENTS } from '../../model/scene-moments.ts';
import { FIELD_SCENES, RIBBON_SCENES } from '../../model/timeline.ts';
import { FLASH_WINDOW_MS, FlashLock } from '../../model/flash.ts';
import { SLOT_INTRO_AT, slotSkipTo } from '../../model/slot-motion.ts';
import { idsOfSegment, segmentAtMs, segmentsOf, skipTimes, slotPhaseMs, type Segment, type SlotPhase } from '../../model/slot-segments.ts';
import { arrivalsOf, flightsOf, landingsOf, leavingOf, recoilsOf, reshuffleOf, revealsOf, shiftDelaysOf, TABLE_MOTION, type Landing, type Leaving, type Reshuffle } from '../../model/table-motion.ts';
import { strikesOf, type Strike } from '../../model/strike.ts';
import { buildTimeline, quietOnly, timelineMs, type Beat, type TimelineOptions } from '../../model/timeline.ts';

/** A cortina fica no ar pelo menos 1 s: a subida e a descida não cabem numa janela de 1 s com a inversão no meio. */
export const CURTAIN_MIN_HOLD_MS = FLASH_WINDOW_MS;
/** A cortina recusada só tenta de novo se ainda faltar isto de cena: nas curtas, ela subiria para logo descer. */
const CURTAIN_RETRY_LEFT_MS = 2 * FLASH_WINDOW_MS;

export interface Run {
  state: StateMessage | null;
  before: StateMessage['view'] | null;
  beats: Beat[];
  /** Os eventos vieram de uma reconexão (`catchUp`): a faixa fica no ar da primeira à última faixa, sem subir e descer a cada batida. */
  catchUp: boolean;
  totalMs: number;
  /**
   * Atraso (ms) de cada `layoutId` que as batidas mexem: o início da batida, mais o recuo da carta que sai da sua mão; e as vizinhas de uma
   * carta que sai esperam a batida da saída (`shiftDelaysOf`), para não deslizarem por baixo da cópia dela (fatia 5).
   */
  delays: ReadonlyMap<string, number>;
  /**
   * As cartas que as batidas movem de verdade (as de `delaysOf`): o pulo as remonta, para chegarem na hora. As vizinhas que só esperam
   * a batida da saída ficam montadas (o foco do teclado não se perde) e deslizam no tempo delas.
   */
  moved: ReadonlySet<string>;
  /** Índice da batida do dano (`damageBeatIndex`), que os totais das fileiras esperam, ou -1. */
  damageIndex: number;
  /** As cartas que entram na batida do `CardsDealt`. */
  deals: Deals;
  /** O movimento das jogadas comuns (sub-projeto 6 §8), só ao vivo: o recuo, o pouso e as cartas que saem para o cemitério. */
  recoils: ReadonlyMap<string, number>;
  landings: ReadonlyMap<string, Landing>;
  leaving: ReadonlyMap<string, Leaving>;
  /**
   * A sua especial que vai da mão à mesa em curva (`arrivalsOf`, 2026-12-12), só ao vivo e com movimento: id → o início da batida. Ela não
   * está em `recoils` nem em `landings`: quem voa e assenta é a cópia do `Leaving`.
   */
  arrivals: ReadonlyMap<string, number>;
  /**
   * As numéricas que o oponente revela no Equipar dele (`revealsOf`, 2026-12-14), só ao vivo e com movimento: id → quando descolam. Como as
   * de `arrivals`, não estão em `landings`: quem voa da área da mão dele e assenta é a cópia do `Leaving`.
   */
  reveals: ReadonlyMap<string, number>;
  /** O cemitério que vira monte (`reshuffleOf`, 2026-12-14), só ao vivo e com movimento: a batida, os versos e o cemitério de antes. */
  reshuffle: Reshuffle | null;
  /** As cartas que voam num tempo próprio (ms), no lugar da mola: a roubada do Roubo S+ (`flightsOf`), só ao vivo. */
  flights: ReadonlyMap<string, number>;
  /** A carta que cruza a mesa em cada golpe das fileiras (`strikesOf`), só ao vivo e com movimento: o contato rege as peças da batida. */
  strikes: ReadonlyMap<Beat, Strike>;
  /** Os segmentos da barreira do Slot (`segmentsOf`): sem Slot, um só, que começa em 0. */
  segments: Segment[];
}

const NOTHING = new Map<string, never>();

/** O mapa sem as chaves de `drop`. */
function without<T>(map: ReadonlyMap<string, T>, drop: ReadonlyMap<string, unknown>): ReadonlyMap<string, T> {
  if (drop.size === 0) return map;
  return new Map([...map].filter(([id]) => !drop.has(id)));
}

/** Os atrasos das transições de layout: as vizinhas que esperam, depois as cartas que as batidas mexem (com o recuo antes do voo). */
function layoutDelays(beats: Beat[], recoils: ReadonlyMap<string, number>, shifts: ReadonlyMap<string, number>): Map<string, number> {
  const delays = new Map(shifts);
  for (const [id, ms] of delaysOf(beats)) delays.set(id, ms + (recoils.has(id) ? TABLE_MOTION.recoilMs : 0));
  return delays;
}

interface Machine {
  run: Run;
  /**
   * A conta dos momentos do turno depois desta linha do tempo (`momentsMs`): os do oponente que você viu e, online, as suas especiais
   * que ele viu (A9a). A máquina seguinte começa dela; o `resync` zera.
   */
  moments: number;
  ownMoments: number;
  /** Batida de agora (índice em `run.beats`), ou -1 sem batida com duração. */
  index: number;
  /** O segmento aberto (`run.segments`): o player só agenda as batidas dele. */
  segment: number;
  done: boolean;
  /** O último `state` quieto que chegou com as batidas no ar (`absorbs`): a linha do tempo de `run` seguiu tocando. */
  absorbed: StateMessage | null;
}

/**
 * Os `layoutId` cujas transições foram encerradas na hora. `marks` só cresce (cada encerramento muda a `key` do elemento,
 * que remonta); `instant` são os que chegam sem animar, até o próximo `state`.
 */
export interface Released {
  marks: ReadonlyMap<string, number>;
  instant: ReadonlySet<string>;
  /** Quantos encerramentos houve (a mesa devolve o foco uma vez por encerramento). */
  serial: number;
  /** As cartas remontadas por ESTE encerramento (o último). */
  batch: ReadonlySet<string>;
}

const NO_RELEASE: Released = { marks: new Map(), instant: new Set(), serial: 0, batch: new Set() };

/** Encerra as transições da linha do tempo `ended` (se havia batida em curso); `next` é a que a substitui, se houver. */
function release(prev: Released, ended: Run | null, next: Run | null): Released {
  if (ended === null) return prev.instant.size === 0 ? prev : { ...prev, instant: new Set() };
  const marks = new Map(prev.marks);
  const instant = new Set<string>();
  for (const id of ended.moved) {
    marks.set(id, (marks.get(id) ?? 0) + 1);
    // O que a linha nova também mexe se anima de verdade, a partir de onde a velha o deixou.
    if (!next?.moved.has(id)) instant.add(id);
  }
  return { marks, instant, serial: prev.serial + 1, batch: new Set(ended.moved) };
}

/**
 * O pulo antes do Slot encerra só as transições do segmento `s` (as cartas que ele mexe), como `release`: as que um segmento seguinte também
 * mexe remontam, mas se animam de verdade quando ele abrir.
 */
function releaseSegment(prev: Released, run: Run, s: number): Released {
  const ended = [...idsOfSegment(run, run.segments, s)].filter((id) => run.moved.has(id));
  const later = new Set<string>();
  for (let next = s + 1; next < run.segments.length; next++) for (const id of idsOfSegment(run, run.segments, next)) later.add(id);
  const marks = new Map(prev.marks);
  const instant = new Set<string>();
  for (const id of ended) {
    marks.set(id, (marks.get(id) ?? 0) + 1);
    if (!later.has(id)) instant.add(id);
  }
  return { marks, instant, serial: prev.serial + 1, batch: new Set(ended) };
}

/** Um segmento abre: as cartas dele remontam (uma marca nova, sem `instant`), e o Motion recomeça a transição com o atraso contado dali. */
function openSegment(prev: Released, ids: ReadonlySet<string>): Released {
  if (ids.size === 0) return prev;
  const marks = new Map(prev.marks);
  for (const id of ids) marks.set(id, (marks.get(id) ?? 0) + 1);
  return { ...prev, marks };
}

function makeMachine(state: StateMessage | null, options: TimelineOptions | null, draftShown = false, before: Run['before'] = null): Machine {
  const beats = state !== null && options !== null ? buildTimeline(state.events, options) : [];
  const viewer = options?.viewer ?? null;
  const counted = state !== null && options !== null && options.mode !== 'resync' && viewer !== null;
  const other: PlayerId = viewer === 'p1' ? 'p2' : 'p1';
  const moments = counted ? momentsMs(state.events, viewer, options.momentsBefore).count : 0;
  const ownMoments = counted ? momentsMs(state.events, other, options.ownMomentsBefore).count : 0;
  // O recuo, o pouso e as cópias das cartas que saem são do passo ao vivo: o `catchUp` e o `resync` trocam a mesa como sempre.
  const live = state !== null && options?.mode === 'live';
  const me: PlayerId = state?.view.me ?? 'p1';
  const arrivals = live && !options.reducedMotion ? arrivalsOf(beats, me) : NOTHING;
  const reveals = live && !options.reducedMotion ? revealsOf(beats, me) : NOTHING;
  const recoils = live ? without(recoilsOf(beats, me), arrivals) : NOTHING;
  const strikes = live && !options.reducedMotion ? strikesOf(beats, before) : new Map<Beat, Strike>();
  const run: Run = {
    state,
    before,
    beats,
    catchUp: options?.mode === 'catchUp',
    totalMs: timelineMs(beats),
    delays: layoutDelays(beats, recoils, live ? shiftDelaysOf(beats, state.view, arrivals) : NOTHING),
    moved: new Set(delaysOf(beats).keys()),
    damageIndex: damageBeatIndex(beats),
    deals: dealsOf(beats),
    recoils,
    landings: live ? without(without(landingsOf(beats, me, draftShown, options.reducedMotion), arrivals), reveals) : NOTHING,
    leaving: live ? leavingOf(beats, strikes) : NOTHING,
    arrivals,
    reveals,
    reshuffle: live && !options.reducedMotion ? reshuffleOf(beats, before?.graveyard.at(-1) ?? null) : null,
    flights: live ? flightsOf(beats) : NOTHING,
    strikes,
    segments: segmentsOf(beats),
  };
  return { run, index: beats.findIndex((beat) => beat.durationMs > 0), segment: 0, done: run.totalMs === 0, absorbed: null, moments, ownMoments };
}

/** A primeira batida com duração do segmento (onde ele começa a tocar); sem nenhuma, a primeira dele. */
function firstBeat(run: Run, segment: Segment): number {
  for (let i = segment.from; i <= segment.to; i++) if (run.beats[i]!.durationMs > 0) return i;
  return segment.from;
}

/** De onde veio o giro: o clique do dono, o automático do fim da espera, ou o repassado pelo servidor (o do oponente). */
export type SpinSource = 'click' | 'auto' | 'relay';

/** O Slot do segmento aberto, no player: a fase dele e o giro. */
interface SlotRun {
  run: Run;
  /** O segmento que ele fecha. */
  segment: number;
  beat: Beat;
  stage: 'intro' | 'wait' | 'spin';
  /** O relógio em que o giro começou, deslocado pelo pular: `clock() − spunAt` é sempre o tempo do giro que a cena mostra. */
  spunAt: number | null;
  source: SpinSource | null;
  /** Um giro que chegou antes da espera (o repassado, na abertura): gira assim que o GIRAR apareceria. */
  pending: SpinSource | null;
  /** O alvo do último pular (`slotSkipTo`), ou `null`. */
  skippedTo: number | null;
  /** Na espera, o relógio em que o giro automático dispara (o timer armado em `enterWait`); `null` fora dela. */
  autoAt: number | null;
  phase: SlotPhase;
  reduced: boolean;
}

/** O `state` ao vivo que chega com as batidas no ar, na mesma época e só com eventos quietos, não troca a linha do tempo. */
function absorbs(machine: Machine, state: StateMessage | null): boolean {
  const playing = machine.run.state;
  if (machine.done || playing === null || state === null || state.resync || state.catchUp) return false;
  return state.epoch === playing.epoch && quietOnly(state.events);
}

/** O `state` de abertura que toca: ao vivo (nem `resync` nem `catchUp`) e só com o corte da iniciativa da rodada 1 (regra 9). */
function opensWithCut(state: StateMessage | null): state is StateMessage {
  if (state === null || state.resync || state.catchUp || state.events.length === 0) return false;
  return state.events.every((event) => event.type === 'InitiativeCapPenalty');
}

/** O relógio da trava de flash: monotônico, em ms. */
const clock = (): number => performance.now();

export interface BeatPlayer {
  run: Run;
  /** Batida de agora, ou `null` fora das batidas. */
  beat: Beat | null;
  /** Índice dela em `run.beats` (-1 fora das batidas). */
  index: number;
  /** O golpe que a cena do Ataque Absoluto absorveu já acendeu (o feixe acertou; sub-projeto 6 §7.1). */
  hitLanded: boolean;
  /** A carta que cruza a mesa já bateu no campo (`Run.strikes`): a vida conta a partir daí. */
  struck: boolean;
  /**
   * A gota da batida de cura já chegou à barra (`Beat.heal.arriveAtMs`; spec da cura §4.2): a vida conta a partir dela. Marca própria, e
   * não o `hitLanded`, que o retrato que racha e a cena também leem.
   */
  healArrived: boolean;
  busy: boolean;
  inverted: boolean;
  /** A cortina escura da cena está no ar (ela segura um pouco além da batida, e a regra de flash pode segurá-la mais). */
  curtain: boolean;
  /** Quem subiu a cortina que está no ar: uma cena, ou o momento da especial do oponente (o véu leve, de 35%). */
  veil: 'scene' | 'moment';
  /** A cortina cheia do Juízo Final está no ar (a tela toda de tinta durante o vídeo; spec 2026-12-09 §6.2). */
  curtainFull: boolean;
  /**
   * Quanto tempo (ms) passou desde o começo de `beat` no relógio das batidas, o da inversão; 0 para uma batida de outra linha do tempo. Uma
   * cena que monta atrasada (CPU lenta) acerta o relógio dela por aqui.
   */
  sinceBeat(beat: Beat): number;
  /** A batida cuja faixa vale agora (`bannerBeatAt`), ou `null`: o texto da faixa sai dela. */
  bannerBeat: Beat | null;
  /** A camada da faixa está no ar (a regra de flash pode segurá-la, no ar ou fora dele, além da batida). */
  banner: boolean;
  /** As transições de layout que acabaram na hora (pulo, ou `state` novo no meio das batidas). */
  released: Released;
  /**
   * A linha do tempo de agora foi pulada. O pouso, a poeira e as cópias das cartas que saem podem passar do fim natural das batidas (a mola
   * assenta depois delas), mas o pulo os encerra.
   */
  cut: boolean;
  /** Termina as batidas na hora (toque na mesa, Esc): a `view` já é a de depois. */
  skip(): void;
  /**
   * A decisão da luz do golpe da batida de agora (impacto no combate §7): `light` é a luz concedida, ou `null` (recusada, que não cabe, ou
   * fora do ao vivo). `null` sem golpe, ou enquanto a batida ainda não decidiu (o desenho logo antes do efeito).
   */
  blowLight: { light: BlowLight | null } | null;
  /** A luz do golpe que está acesa agora: segue até o fim dela, mesmo depois do pulo ou de um passo novo. */
  shining: Shining | null;
  /**
   * A batida de Slot de agora: a fase (`intro` até o GIRAR, `wait` com ele à vista, `spin` depois do giro), o relógio do giro (`spunAt`,
   * deslocado pelo pular: `performance.now() − spunAt` é o tempo do giro), de onde ele veio e o alvo do último pular. `null` fora dela.
   */
  slot: {
    beat: Beat;
    stage: 'intro' | 'wait' | 'spin';
    spunAt: number | null;
    source: SpinSource | null;
    skippedTo: number | null;
    /** Na espera, o prazo do giro automático: o relógio em que ele dispara (`at`) e a espera inteira (`totalMs`). `null` fora dela. */
    auto: { at: number; totalMs: number } | null;
  } | null;
  /** O segmento aberto e os segmentos da linha do tempo (a barreira do Slot): os leitores de tempo do palco contam dele (`localMs`). */
  segment: number;
  segments: readonly Segment[];
  /**
   * O pulo antes do Slot encerrou as batidas até este instante (ms desde o começo da linha do tempo): o que acontece antes dele é como
   * pulado (o pouso, as cópias, o voo). 0 sem isso.
   */
  skippedBefore: number;
  /** Gira o Slot `slot` (o índice do `LuckSlotDrawn` no passo): `true` só no giro que começou agora. Na abertura, guarda o giro. */
  spin(slot: number, source: SpinSource): boolean;
  /** O pular no giro: o 1º vai à trava, o 2º à entrega, o 3º não faz nada; antes do giro, nada. Só neste aparelho. */
  skipSlot(): void;
  /** As batidas de Slot que já entregaram (o número pousou no total). */
  delivered: ReadonlySet<Beat>;
}

interface BlowDecision {
  run: Run;
  index: number;
  light: BlowLight | null;
}

/**
 * A batida sobe a cortina: toda cena, menos as de campo (a Devastação acontece na mesa, à vista), e o momento da especial do oponente,
 * com o véu leve. O véu também é troca de luminância (spec da web §10.4): passa pela mesma trava, e com movimento reduzido não sobe. O seu
 * Roubo S+ (`moment.own`) não tem véu: a mesa fica à vista e a faixa diz o roubo (spec 2026-12-03-roubo-s-mais §7.2). Nem a especial que a
 * roleta do Slot já levou até a zona (`reeled`): o momento dela não desenha nada.
 */
const curtained = (beat: Beat, reduced: boolean): boolean =>
  (beat.kind === 'scene' && beat.scene !== null && !FIELD_SCENES.has(beat.scene)) || (beat.kind === 'moment' && !reduced && beat.moment?.own !== true && !beat.reeled);

/**
 * Uma batida com cortina (`curtained`) começa antes de a luz `light` da batida `index` acabar mais a janela da regra de flash? Então a luz não
 * toca: a cortina e a inversão da cena têm prioridade (impacto no combate §7).
 */
function curtainSoon(beats: readonly Beat[], index: number, light: BlowLight, contact: number, reduced: boolean): boolean {
  const beat = beats[index]!;
  const until = beat.startMs + contact + BLOW_MS[light].startMs + BLOW_MS[light].durationMs + FLASH_WINDOW_MS;
  return beats.some((other, i) => i > index && other.durationMs > 0 && other.startMs < until && curtained(other, reduced));
}

export interface BeatPlayerOptions {
  reducedMotion: boolean;
  /** Há uma decisão do jogador esperando (spec §4.1): tudo cabe em 1 s. */
  decisionPending: boolean;
  skipForcedReaction?: boolean;
  /** O tempo de leitura da faixa de uma batida, em ms (U1): ela fica no ar ao menos isso, contado de quando a batida começa. */
  bannerReadMs?: (beat: Beat) => number;
  /** O rascunho do Equipar estava à vista antes deste `state` (você confirmou nesta página): as suas cartas só assentam, sem cair. */
  draftShown?: boolean;
  /** Online (A9a): a sua especial segura o tempo do momento que o oponente vê (`TimelineOptions.holdOwnMoments`). */
  holdOwnMoments?: boolean;
  /** Este `state` trouxe a primeira cura passiva da partida (`TimelineOptions.teachHeal`). */
  teachHeal?: boolean;
  /** Quanto o Slot de `owner` espera pelo GIRAR antes de girar sozinho, em ms (padrão `SLOT_WAIT_MS`). */
  slotAutoMs?: (owner: PlayerId) => number;
  /** Os giros que o servidor repassou, do passo `seq`: o do passo da linha do tempo gira; o de outro passo é ignorado. */
  relayedSpins?: { seq: number; slots: readonly number[] } | null;
}

const NO_READING = (): number => 0;
const SLOT_WAIT = (): number => SLOT_WAIT_MS;
const NO_BEATS: ReadonlySet<Beat> = new Set();

export function useBeatPlayer(
  state: StateMessage | null,
  {
    reducedMotion,
    decisionPending,
    skipForcedReaction = false,
    bannerReadMs = NO_READING,
    draftShown = false,
    holdOwnMoments = false,
    teachHeal = false,
    slotAutoMs = SLOT_WAIT,
    relayedSpins = null,
  }: BeatPlayerOptions,
  onSettled?: () => void,
): BeatPlayer {
  // O `state` com que a mesa abre (recarregar a página, entrar na partida) já está feito: não há de onde animar. A exceção é o primeiro
  // `state` da partida com o corte da iniciativa da rodada 1 (regra 9): ele só traz o corte, e a faixa explica a carta no cemitério.
  const [machine, setMachine] = useState(() =>
    makeMachine(
      state,
      opensWithCut(state)
        ? { mode: 'live', reducedMotion, decisionPending, skipForcedReaction, viewer: state.view.me, momentsBefore: 0, holdOwnMoments, ownMomentsBefore: 0, teachHeal }
        : null,
      draftShown,
    ),
  );
  const [released, setReleased] = useState(NO_RELEASE);
  let current = machine;
  if (machine.run.state !== state && machine.absorbed !== state) {
    if (absorbs(machine, state)) {
      // A linha do tempo segue (os timers são da `run`, que não muda); só fica anotado que este `state` já chegou.
      current = { ...machine, absorbed: state };
    } else {
      const mode = state?.resync ? 'resync' : state?.catchUp ? 'catchUp' : 'live';
      const options: TimelineOptions = {
        mode,
        reducedMotion,
        decisionPending,
        skipForcedReaction,
        viewer: state?.view.me ?? null,
        momentsBefore: machine.moments,
        holdOwnMoments,
        ownMomentsBefore: machine.ownMoments,
        teachHeal,
      };
      current = makeMachine(state, options, draftShown, (machine.absorbed ?? machine.run.state)?.view ?? null);
      // Um `state` novo no meio das batidas encerra as transições que a linha velha ainda tinha no ar.
      const ended = machine.done ? null : machine.run;
      setReleased((prev) => release(prev, ended, current.run));
    }
    setMachine(current);
  }
  const { run } = current;

  // O movimento reduzido vale na hora de ligar a inversão, não só quando a linha do tempo nasceu.
  const reduced = useRef(reducedMotion);
  useEffect(() => {
    reduced.current = reducedMotion;
  }, [reducedMotion]);

  const [lock] = useState(() => new FlashLock());

  // --- Inversão da tela inteira ---
  const [inverted, setInverted] = useState(false);
  const offTimer = useRef<number | null>(null);

  /**
   * Liga a inversão por `holdMs`, se a trava deixa. Recusada só pela conta das 3 trocas por segundo (a faixa e a cortina de
   * antes a encheram), devolve em quantos ms ela passa a caber inteira: quem chama tenta de novo nessa hora, se ainda couber
   * dentro da cena. Recusada pelo resfriamento (ou já ligada, ou com movimento reduzido), devolve `null`.
   */
  const invert = useCallback(
    (holdMs: number): number | null => {
      if (reduced.current || offTimer.current !== null) return null;
      const now = clock();
      if (!lock.request(now, holdMs)) {
        const next = lock.nextRequest(now, holdMs);
        return next === null ? null : next - now;
      }
      setInverted(true);
      offTimer.current = window.setTimeout(() => {
        offTimer.current = null;
        setInverted(false);
      }, holdMs);
      return null;
    },
    [lock],
  );

  /**
   * Corta a inversão no ar (pulo): desliga agora, se a trava deixa, e o resfriamento conta daqui. Se desligar agora faria a
   * quarta troca numa janela de 1 s (a cortina de uma cena anterior já gastou trocas), a inversão fica ligada até o
   * instante em que a conta deixa: a mesa já está livre, só o visual demora.
   */
  const cutInversion = useCallback(() => {
    if (offTimer.current === null) return;
    window.clearTimeout(offTimer.current);
    const now = clock();
    const off = lock.release(now);
    if (off > now) {
      offTimer.current = window.setTimeout(() => {
        offTimer.current = null;
        setInverted(false);
      }, off - now);
      return;
    }
    offTimer.current = null;
    setInverted(false);
  }, [lock]);

  // --- Cortina da cena ---
  const [curtain, setCurtain] = useState(false);
  const [veil, setVeil] = useState<'scene' | 'moment'>('scene');
  const curtainUp = useRef(false);
  const curtainSince = useRef(0);
  const fallTimer = useRef<number | null>(null);
  // A cortina cheia do Juízo Final (spec 2026-12-09 §6.2): a tela toda de tinta durante o vídeo, por cima da cortina de sempre.
  const [curtainFull, setCurtainFull] = useState(false);
  const fullUp = useRef(false);
  const passTimer = useRef<number | null>(null);

  /**
   * Uma cena começa: a cortina sobe (se a regra deixa) ou, se já está no ar, fica (cancela a descida marcada). Com `full`, ela sobe já
   * cheia, ou a que está no ar vira cheia (uma troca a mais); a cheia recusada não espera: a cena fica no painel. A cortina de sempre
   * recusada devolve quanto falta para a regra deixar; senão, `null`.
   */
  const raiseCurtain = useCallback(
    (kind: 'scene' | 'moment', full: boolean): number | null => {
      if (fallTimer.current !== null) window.clearTimeout(fallTimer.current);
      fallTimer.current = null;
      if (curtainUp.current) {
        setVeil(kind);
        if (full && !fullUp.current && lock.toggle(clock())) {
          fullUp.current = true;
          setCurtainFull(true);
        }
        return null;
      }
      const now = clock();
      if (!lock.toggle(now)) return lock.nextAllowed(now) - now;
      curtainUp.current = true;
      curtainSince.current = now;
      setVeil(kind);
      setCurtain(true);
      if (full) {
        fullUp.current = true;
        setCurtainFull(true);
      }
      return null;
    },
    [lock],
  );

  /** O vídeo acabou: a cortina cheia passa à de sempre, quando a regra de flash deixa. */
  const passFullCurtain = useCallback(() => {
    const attempt = () => {
      passTimer.current = null;
      if (!fullUp.current) return;
      const now = clock();
      if (!lock.toggle(now)) {
        passTimer.current = window.setTimeout(attempt, Math.max(0, lock.nextAllowed(now) - now));
        return;
      }
      fullUp.current = false;
      setCurtainFull(false);
    };
    if (passTimer.current !== null) window.clearTimeout(passTimer.current);
    attempt();
  }, [lock]);

  /**
   * Nenhuma cena segura a cortina: ela desce depois de `minHoldMs` no ar, e só quando a regra de flash deixa. A cheia desce junto, na
   * mesma troca (a passagem do fim do vídeo que ainda esperava a regra é cancelada).
   */
  const lowerCurtain = useCallback(
    (minHoldMs: number) => {
      if (!curtainUp.current) return;
      if (fallTimer.current !== null) window.clearTimeout(fallTimer.current);
      if (passTimer.current !== null) window.clearTimeout(passTimer.current);
      passTimer.current = null;
      const attempt = (at: number) => {
        fallTimer.current = window.setTimeout(() => {
          fallTimer.current = null;
          const now = clock();
          if (!lock.toggle(now)) {
            attempt(lock.nextAllowed(now));
            return;
          }
          curtainUp.current = false;
          fullUp.current = false;
          setCurtain(false);
          setCurtainFull(false);
        }, Math.max(0, at - clock()));
      };
      attempt(lock.nextAllowed(Math.max(clock(), curtainSince.current + minHoldMs)));
    },
    [lock],
  );

  // --- Faixa ---
  const beat = current.done ? null : (run.beats[current.index] ?? null);
  const bannerBeat = current.done ? null : bannerBeatAt(run.beats, current.index, run.catchUp);
  // As canceladas não carimbam nome: a fita diz o motivo durante a cena (sub-projeto 6 §7.4, §7.5).
  const sceneNow = beat?.kind === 'scene' && beat.scene !== null && !RIBBON_SCENES.has(beat.scene);
  // A faixa que ainda não completou o tempo de leitura (U1), só ao vivo (o `catchUp` é um resumo, e o histórico guarda tudo). A
  // batida com faixa começa a contar; outra faixa recomeça a conta; o pulo, uma cena ou a cortina a encerram.
  const [lingering, setLingering] = useState<Beat | null>(null);
  const liveBanner = run.catchUp ? null : bannerBeat;
  const blocked = curtain || sceneNow;
  if (blocked) {
    if (lingering !== null) setLingering(null);
  } else if (liveBanner !== null && liveBanner !== lingering) {
    setLingering(liveBanner);
  }
  const readMs = useRef(bannerReadMs);
  useEffect(() => {
    readMs.current = bannerReadMs;
  }, [bannerReadMs]);
  /** Até quando (no relógio da trava) a leitura da faixa que ficou a segura no ar: a luz do golpe conta com a descida dela. */
  const lingerEnd = useRef<number | null>(null);
  useEffect(() => {
    if (lingering === null) {
      lingerEnd.current = null;
      return;
    }
    const readFor = readMs.current(lingering);
    lingerEnd.current = clock() + readFor;
    const timer = window.setTimeout(() => setLingering((now) => (now === lingering ? null : now)), readFor);
    return () => window.clearTimeout(timer);
  }, [lingering]);
  // Com a cortina no ar ou uma cena no painel, a faixa espera: as duas juntas seriam o mesmo texto duas vezes.
  const wantBanner = (bannerBeat !== null || lingering !== null) && !blocked;
  const [banner, setBanner] = useState(false);
  const bannerUp = useRef(false);
  const bannerWanted = useRef(false);
  const bannerTimer = useRef<number | null>(null);

  /** Leva a faixa ao que a batida quer, se a regra deixa; senão tenta de novo no primeiro instante em que ela deixa. */
  const settleBanner = useCallback(() => {
    const attempt = () => {
      bannerTimer.current = null;
      const want = bannerWanted.current;
      if (want === bannerUp.current) return;
      const now = clock();
      if (lock.toggle(now)) {
        bannerUp.current = want;
        setBanner(want);
        return;
      }
      bannerTimer.current = window.setTimeout(attempt, Math.max(0, lock.nextAllowed(now) - now));
    };
    if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
    attempt();
  }, [lock]);

  useEffect(() => {
    bannerWanted.current = wantBanner;
    settleBanner();
  }, [wantBanner, settleBanner]);

  // --- Batidas ---
  const timers = useRef<number[]>([]);
  /** O golpe absorvido que já acendeu: o da batida `index` da linha do tempo `run`. */
  const [landed, setLanded] = useState<{ run: Run; index: number } | null>(null);
  /** A carta que cruza a mesa e já bateu: a da batida `index` da linha do tempo `run`. */
  const [hitting, setHitting] = useState<{ run: Run; index: number } | null>(null);
  /** A gota da cura que já chegou: a da batida `index` da linha do tempo `run`. */
  const [arrived, setArrived] = useState<{ run: Run; index: number } | null>(null);
  /** A linha do tempo cujos timers ainda valem: o pulo a solta, e o que ela agendou deixa de acontecer. */
  const live = useRef<Run | null>(null);
  /**
   * Onde cada segmento da linha do tempo de agora começou, no relógio da trava, menos o `originMs` dele (`anchorOf`): o instante `ms` de uma
   * batida do segmento cai em `âncora + ms`. Sem Slot, a âncora do segmento 0 é o começo da linha do tempo.
   */
  const anchors = useRef<{ run: Run; at: Map<number, number> } | null>(null);
  const setAnchor = (of: Run, segment: number, at: number) => {
    if (anchors.current?.run !== of) anchors.current = { run: of, at: new Map() };
    anchors.current.at.set(segment, at);
  };
  /** A âncora do segmento da batida `of`, ou `null` (uma batida de outra linha do tempo, ou de um segmento que ainda não abriu). */
  const anchorOf = useCallback((of: Beat): number | null => {
    const now = anchors.current;
    if (now === null || !now.run.beats.includes(of)) return null;
    return now.at.get(segmentAtMs(now.run.segments, of.startMs)) ?? null;
  }, []);

  // --- O Slot ---
  /** O Slot do segmento aberto: a verdade fica na ref (os timers e o clique a leem na hora), e o desenho lê a cópia em `slotShown`. */
  const slotRef = useRef<SlotRun | null>(null);
  const [slotShown, setSlotShown] = useState<SlotRun | null>(null);
  const setSlot = (next: SlotRun | null) => {
    slotRef.current = next;
    setSlotShown(next);
  };
  /** Os timers do Slot (o giro automático, a entrega, a descida da cortina e a abertura do segmento seguinte): o pular só reagenda estes. */
  const slotTimers = useRef<number[]>([]);
  const clearSlotTimers = () => {
    slotTimers.current.forEach((timer) => window.clearTimeout(timer));
    slotTimers.current = [];
  };
  const [delivered, setDelivered] = useState<{ run: Run; beats: ReadonlySet<Beat> } | null>(null);
  /** O pulo antes do Slot: até onde a linha do tempo `run` ficou como pulada. */
  const [skippedBefore, setSkippedBefore] = useState<{ run: Run; ms: number } | null>(null);
  const autoMs = useRef(slotAutoMs);
  useEffect(() => {
    autoMs.current = slotAutoMs;
  }, [slotAutoMs]);

  /** Agenda `action` daqui a `ms` entre os timers do Slot, se o Slot `of` ainda for o de agora. */
  const slotAt = (of: SlotRun, ms: number, action: () => void) =>
    slotTimers.current.push(
      window.setTimeout(() => {
        if (live.current === of.run && slotRef.current?.beat === of.beat) action();
      }, ms),
    );

  /** O Slot termina: abre o segmento seguinte (as batidas dele contam daqui), ou, no último, encerra a linha do tempo. */
  const openNext = (of: SlotRun) => {
    const { run: ran, segment } = of;
    const next = ran.segments[segment + 1];
    if (next === undefined) {
      setMachine((m) => (m.run === ran && !m.done ? { ...m, done: true } : m));
      return;
    }
    const index = firstBeat(ran, next);
    setMachine((m) => (m.run === ran && !m.done && m.segment === segment ? { ...m, segment: segment + 1, index } : m));
    setReleased((prev) => openSegment(prev, idsOfSegment(ran, ran.segments, segment + 1)));
  };

  /** Agenda o fim do giro a partir de agora: a entrega, a descida da cortina e a abertura do segmento seguinte. */
  const armSpin = (of: SlotRun, { deliverIn, curtainIn, spinEndIn }: { deliverIn: number; curtainIn: number; spinEndIn: number }) => {
    slotAt(of, deliverIn, () =>
      setDelivered((prev) => ({ run: of.run, beats: new Set([...(prev?.run === of.run ? prev.beats : []), of.beat]) })),
    );
    slotAt(of, curtainIn, () => lowerCurtain(CURTAIN_MIN_HOLD_MS));
    slotAt(of, spinEndIn, () => openNext(of));
  };

  const startSpin = (of: SlotRun, source: SpinSource) => {
    clearSlotTimers();
    const spun: SlotRun = { ...of, stage: 'spin', spunAt: clock(), source, pending: null, autoAt: null };
    setSlot(spun);
    armSpin(spun, skipTimes(spun.phase, 0));
  };

  /** O GIRAR aparece: o giro guardado gira já; senão, o automático fica armado daqui a `slotAutoMs`. */
  const enterWait = (of: SlotRun) => {
    if (of.pending !== null) {
      const waiting: SlotRun = { ...of, stage: 'wait' };
      setSlot(waiting);
      startSpin(waiting, of.pending);
      return;
    }
    // O temporizador do GIRAR (`SlotControl`) lê o `autoAt`: o mesmo prazo deste timer, nunca um relógio à parte.
    const waitMs = of.phase.autoAt - of.phase.waitAt;
    const waiting: SlotRun = { ...of, stage: 'wait', autoAt: clock() + waitMs };
    setSlot(waiting);
    const index = of.beat.slot!.index;
    slotAt(waiting, waitMs, () => control.current.spin(index, 'auto'));
  };

  const spin = (index: number, source: SpinSource): boolean => {
    const now = slotRef.current;
    if (now === null || live.current !== now.run || now.beat.slot?.index !== index) return false;
    if (now.stage === 'intro') {
      if (now.pending === null) slotRef.current = { ...now, pending: source };
      return false;
    }
    if (now.stage !== 'wait') return false;
    startSpin(now, source);
    return true;
  };

  const skipSlot = () => {
    const now = slotRef.current;
    if (now === null || live.current !== now.run || now.stage !== 'spin' || now.spunAt === null || now.reduced) return;
    const target = slotSkipTo(clock() - now.spunAt, now.beat.slot?.special ?? false);
    if (target === null) return;
    clearSlotTimers();
    const skipped: SlotRun = { ...now, spunAt: clock() - target, skippedTo: target };
    setSlot(skipped);
    armSpin(skipped, skipTimes(skipped.phase, target));
  };

  // Os timers e quem chama de fora leem as funções do Slot por aqui. Elas só usam refs e setters estáveis: as da primeira renderização
  // valem sempre.
  const control = useRef({ spin, skipSlot, enterWait });
  const spinNow = useCallback((index: number, source: SpinSource) => control.current.spin(index, source), []);
  const skipSlotNow = useCallback(() => control.current.skipSlot(), []);

  // Um `state` novo (ou sair da mesa) cancela a barreira: o giro automático e o fim do giro deixam de acontecer.
  useEffect(
    () => () => {
      slotTimers.current.forEach((timer) => window.clearTimeout(timer));
      slotTimers.current = [];
      slotRef.current = null;
    },
    [run],
  );

  const segment = current.segment;
  useEffect(() => {
    if (run.totalMs === 0) return;
    const seg = run.segments[segment];
    if (seg === undefined) return;
    live.current = run;
    // O começo do segmento no relógio da trava: o fim de cada cena se mede nele, mesmo com timers atrasados. Os instantes da linha do
    // tempo contam da abertura do segmento (`local`); sem Slot, do começo dela.
    const startedAt = clock();
    const anchor = startedAt - seg.originMs;
    setAnchor(run, segment, anchor);
    const local = (ms: number) => ms - seg.originMs;
    const mine: number[] = [];
    const at = (ms: number, action: () => void) =>
      mine.push(
        window.setTimeout(() => {
          if (live.current === run) action();
        }, ms),
      );
    for (let i = seg.from; i <= seg.to; i++) {
      const beat = run.beats[i]!;
      if (beat.durationMs > 0 && local(beat.startMs) > 0) {
        at(local(beat.startMs), () => setMachine((m) => (m.run === run && !m.done ? { ...m, index: i } : m)));
      }
      if (beat.invert) {
        const { atMs, holdMs } = beat.invert;
        const sceneEnd = anchor + beat.startMs + beat.durationMs;
        // A inversão que a conta recusa espera o primeiro instante em que cabe, desde que acabe dentro da cena. A espera confere
        // de novo na hora em que dispara: um timer atrasado não leva o desligar para depois da cena.
        const tryInvert = (delayMs: number, waited: boolean) =>
          at(delayMs, () => {
            if (waited && clock() + holdMs > sceneEnd) return;
            const waitMs = invert(holdMs);
            if (waitMs !== null && waitMs > 0 && clock() + waitMs + holdMs <= sceneEnd) tryInvert(waitMs, true);
          });
        tryInvert(local(atMs), false);
      }
      // O golpe que a cena do Ataque Absoluto absorveu acende no impacto do feixe (sub-projeto 6 §7.1), no mesmo relógio da inversão.
      if (beat.hit) at(local(beat.hit.atMs), () => setLanded({ run, index: i }));
      if (beat.heal) at(local(beat.heal.arriveAtMs), () => setArrived({ run, index: i }));
      const strike = run.strikes.get(beat);
      if (strike) at(local(beat.startMs + strike.hitMs), () => setHitting({ run, index: i }));
      if (curtained(beat, reduced.current)) {
        // A cortina recusada tenta de novo quando a regra deixa, se ainda faltar bastante cena: numa cena longa, ela não fica de fora só
        // porque a anterior acabou há pouco. A espera confere o relógio de novo: um timer atrasado não a sobe no fim.
        // O Juízo Final pede a cortina cheia só na primeira tentativa: a nova tentativa sobe a de sempre, e a cena fica no painel.
        const sceneEnd = anchor + beat.startMs + beat.durationMs;
        const judgment = beat.kind === 'scene' && beat.scene === 'EXODIA';
        const tryRaise = (delayMs: number, full: boolean) =>
          at(delayMs, () => {
            const waitMs = raiseCurtain(beat.kind === 'moment' ? 'moment' : 'scene', full);
            if (waitMs !== null && clock() + waitMs + CURTAIN_RETRY_LEFT_MS <= sceneEnd) tryRaise(waitMs, false);
          });
        if (beat.slot) {
          // O Slot sobe a cortina depois de as cartas da quina pulsarem à vista, e a desce o giro (`curtainDownAt`): a entrega fica à
          // vista. A duração da batida é a máxima, não o fim dela.
          tryRaise(local(beat.startMs) + SLOT_INTRO_AT.curtainAt, false);
        } else {
          tryRaise(local(beat.startMs), judgment);
          if (judgment) at(local(beat.startMs + SCENE_MOMENTS.EXODIA.videoEnd), passFullCurtain);
          at(local(beat.startMs + beat.durationMs), () => lowerCurtain(CURTAIN_MIN_HOLD_MS));
        }
      }
    }
    if (seg.slot === null) {
      slotRef.current = null;
      at(local(run.totalMs), () => setMachine((m) => (m.run === run && !m.done ? { ...m, done: true } : m)));
    } else {
      // O segmento fecha num Slot: a abertura, o GIRAR em `waitAt` e o giro (o automático, o clique ou o repassado) abrem o seguinte.
      const slotBeat = run.beats[seg.slot]!;
      const opening: SlotRun = {
        run,
        segment,
        beat: slotBeat,
        stage: 'intro',
        spunAt: null,
        source: null,
        pending: null,
        skippedTo: null,
        autoAt: null,
        phase: slotPhaseMs(slotBeat, autoMs.current(slotBeat.slot!.owner), reduced.current),
        reduced: reduced.current,
      };
      slotRef.current = opening;
      setSlotShown(opening);
      at(local(slotBeat.startMs) + opening.phase.waitAt, () => {
        const now = slotRef.current;
        if (now?.beat === slotBeat && now.stage === 'intro') control.current.enterWait(now);
      });
    }
    timers.current = mine;
    return () => {
      mine.forEach((timer) => window.clearTimeout(timer));
      if (live.current === run) live.current = null;
    };
  }, [run, segment, invert, raiseCurtain, passFullCurtain, lowerCurtain]);

  // Os giros que o servidor repassou: só os do passo desta linha do tempo (um `spin` atrasado de outro passo não gira nada).
  const slotStage = slotShown?.run === run ? slotShown.stage : null;
  useEffect(() => {
    if (relayedSpins === null || run.state === null || relayedSpins.seq !== run.state.seq) return;
    for (const index of relayedSpins.slots) control.current.spin(index, 'relay');
  }, [relayedSpins, run, segment, slotStage]);

  // --- A luz do golpe (impacto no combate §7) ---
  // Cada golpe comum decide, uma vez, se a luz dele acende: ao vivo, sem movimento reduzido, se ela cabe inteira na batida, se nenhuma cena
  // com cortina (ou o véu) começa até 1 s depois dela e se a trava concede o par contando as trocas da faixa já previstas (a faixa e as
  // cenas têm prioridade). Recusada, não acende nem espera. O pedido sai daqui, e não do timer das batidas: a primeira batida da linha do
  // tempo não tem timer, e o golpe do bot depois da janela de reação costuma ser ela. Este efeito vem depois do da faixa e do das batidas:
  // a troca da faixa nesta batida e o começo da linha do tempo já estão na conta.
  const [decision, setDecision] = useState<BlowDecision | null>(null);
  const [shining, setShining] = useState<Shining | null>(null);
  const asked = useRef<{ run: Run; index: number } | null>(null);
  const shineTimer = useRef<number | null>(null);
  /** Quando a luz de `shineTimer` acende (ms, no relógio da trava): o contato do golpe dela. */
  const shineAt = useRef(0);
  const shineSerial = useRef(0);
  const decidedIndex = current.done ? -1 : current.index;
  useEffect(() => {
    if (decidedIndex < 0 || (asked.current?.run === run && asked.current.index === decidedIndex)) return;
    const beat = run.beats[decidedIndex];
    const me = run.state?.view.me;
    if (beat === undefined || me === undefined || beat.scene !== null) return;
    const blow = blowOf(beat.event, me);
    if (blow === null) return;
    asked.current = { run, index: decidedIndex };
    const light = run.catchUp || reduced.current ? null : lightOf(blow);
    // A luz conta do contato da carta que cruza a mesa.
    const contact = run.strikes.get(beat)?.hitMs ?? 0;
    // Uma luz ainda acesa (de um golpe de antes, num passo novo) segue até o fim dela: a nova não a corta e não toca (o dano em você cai no
    // tremor do seu campo).
    const granted =
      light !== null && shineTimer.current === null && lightFits(light, beat.durationMs, contact) && !curtainSoon(run.beats, decidedIndex, light, contact, reduced.current)
        ? light
        : null;
    // O começo do segmento da batida (a âncora), no relógio da trava: as trocas da faixa e o fim da luz se medem nele.
    const start = anchorOf(beat) ?? clock() - (beat.startMs - (run.segments[segmentAtMs(run.segments, beat.startMs)]?.originMs ?? 0));
    // O par vai à trava no instante em que a luz acende de fato (agora, mais o atraso dela), e não no planejado: num aparelho lento o timer
    // da batida dispara tarde, e a luz tarde gravada cedo deixaria a conta ver trocas que já passaram. As trocas da faixa seguem no relógio
    // da linha do tempo, como a faixa as pede.
    const onAt = granted === null ? 0 : clock() + contact + BLOW_MS[granted].startMs;
    // A troca da faixa que a trava recusou e espera a vez dela (subida ou descida) também fica reservada: a luz não toma a vaga e não
    // a atrasa mais. A partir dela, a faixa conta como já trocada.
    const pending = bannerWanted.current !== bannerUp.current;
    const ok =
      granted !== null &&
      lock.flash(onAt, BLOW_MS[granted].durationMs, [
        ...(pending ? [lock.nextAllowed(clock())] : []),
        ...plannedBannerSwitches(run.beats, decidedIndex, start, { up: bannerWanted.current, lingerEndMs: lingerEnd.current }, readMs.current),
      ]);
    setDecision({ run, index: decidedIndex, light: ok ? granted : null });
    if (!ok) return;
    // A luz concedida acende até o fim dela, mesmo com um pulo ou um passo novo no meio: o desligar gravado na trava é o do fim (como a
    // cortina, a regra decide; cortada antes, a troca cairia num instante que a conta não viu).
    shineSerial.current += 1;
    setShining({ serial: shineSerial.current, light: granted, force: blow.force, defender: blow.defender, onAt });
    const serial = shineSerial.current;
    shineAt.current = onAt;
    shineTimer.current = window.setTimeout(
      () => {
        shineTimer.current = null;
        setShining((now) => (now?.serial === serial ? null : now));
      },
      Math.max(0, onAt + BLOW_MS[granted].durationMs - clock()),
    );
  }, [run, decidedIndex, lock, anchorOf]);
  // O pulo ou um passo novo antes do contato: a luz que ainda não acendeu não acende mais, porque o golpe dela já saiu da mesa. O par segue
  // gravado na trava: contar trocas que não houve só deixa a conta mais apertada.
  useEffect(
    () => () => {
      if (shineTimer.current === null || clock() >= shineAt.current) return;
      window.clearTimeout(shineTimer.current);
      shineTimer.current = null;
      setShining(null);
    },
    [run, decidedIndex],
  );
  useEffect(
    () => () => {
      if (shineTimer.current !== null) window.clearTimeout(shineTimer.current);
    },
    [],
  );

  // Um `state` novo trocou a linha do tempo no meio de uma cena: a cortina que ficou no ar desce, a não ser que a nova
  // linha também tenha cena (a cena dela a segura, e o fim dela a baixa). A descida respeita a espera mínima e a trava.
  const hasScene = run.beats.some((b) => curtained(b, reducedMotion));
  useEffect(() => {
    if (!hasScene) lowerCurtain(CURTAIN_MIN_HOLD_MS);
  }, [run, hasScene, lowerCurtain]);

  // Ao sair da mesa, nenhum timer de inversão, de cortina ou de faixa fica para trás.
  useEffect(
    () => () => {
      if (offTimer.current !== null) window.clearTimeout(offTimer.current);
      if (fallTimer.current !== null) window.clearTimeout(fallTimer.current);
      if (passTimer.current !== null) window.clearTimeout(passTimer.current);
      if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
    },
    [],
  );

  const [cutRun, setCutRun] = useState<Run | null>(null);
  const skip = useCallback(() => {
    // Numa batida antes do Slot do segmento, o pulo encerra as batidas de antes dele e para na espera do GIRAR: a roleta não some.
    const ran = current.run;
    const slotIndex = ran.segments[current.segment]?.slot ?? null;
    const opening = slotRef.current;
    if (!current.done && slotIndex !== null && current.index < slotIndex && opening?.run === ran && opening.stage === 'intro' && live.current === ran) {
      setReleased((prev) => releaseSegment(prev, ran, current.segment));
      timers.current.forEach((timer) => window.clearTimeout(timer));
      timers.current = [];
      setMachine((m) => (m.run === ran && !m.done ? { ...m, index: slotIndex } : m));
      setSkippedBefore({ run: ran, ms: opening.beat.startMs });
      setLingering(null);
      cutInversion();
      // O relógio do segmento passa a dizer que o GIRAR aparece agora (a cena e o `sinceBeat` contam daí).
      setAnchor(ran, current.segment, clock() - (opening.beat.startMs + opening.phase.waitAt));
      // A cortina do Slot sobe já: a da cena de antes fica no ar (a subida cancela a descida marcada), e a recusada espera a regra. A nova
      // tentativa fica nos timers do segmento, não nos do Slot: o GIRAR (e o pular do giro) apagam os do Slot, e a cortina tem de subir
      // mesmo assim. Ela desiste se o Slot já passou da hora de descer a cortina (o giro pulado até a revelação).
      const raise = () => {
        const now = slotRef.current;
        if (live.current !== ran || now?.beat !== opening.beat) return;
        if (now.stage === 'spin' && now.spunAt !== null && clock() - now.spunAt >= now.phase.curtainDownAt) return;
        const waitMs = raiseCurtain('scene', false);
        if (waitMs !== null) timers.current.push(window.setTimeout(raise, waitMs));
      };
      raise();
      control.current.enterWait(opening);
      return;
    }
    clearSlotTimers();
    slotRef.current = null;
    if (!current.done) setReleased((prev) => release(prev, current.run, null));
    setCutRun(current.run);
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
    live.current = null;
    setMachine((m) => (m.done ? m : { ...m, done: true }));
    setLingering(null);
    cutInversion();
    // Sem a espera mínima da cena: o jogador pulou. A regra de flash ainda vale, e a cortina só desce quando ela deixa.
    lowerCurtain(0);
  }, [current, cutInversion, lowerCurtain, raiseCurtain]);

  // Avisa quem espera o fim das batidas (o painel de fim de partida), no fim natural ou no pulo.
  const settled = useRef(onSettled);
  useEffect(() => {
    settled.current = onSettled;
  }, [onSettled]);
  const notified = useRef<Run | null>(null);
  useEffect(() => {
    if (!current.done || run.totalMs === 0 || notified.current === run) return;
    notified.current = run;
    settled.current?.();
  }, [current.done, run]);

  const slotNow = !current.done && slotShown !== null && slotShown.run === run && slotShown.beat === beat ? slotShown : null;
  const slot = useMemo(
    () =>
      slotNow === null
        ? null
        : {
            beat: slotNow.beat,
            stage: slotNow.stage,
            spunAt: slotNow.spunAt,
            source: slotNow.source,
            skippedTo: slotNow.skippedTo,
            auto: slotNow.autoAt === null ? null : { at: slotNow.autoAt, totalMs: slotNow.phase.autoAt - slotNow.phase.waitAt },
          },
    [slotNow],
  );

  const sinceBeat = useCallback(
    (of: Beat): number => {
      const anchor = anchorOf(of);
      return anchor !== null ? clock() - (anchor + of.startMs) : 0;
    },
    [anchorOf],
  );

  return {
    run,
    beat,
    index: current.done ? -1 : current.index,
    hitLanded: !current.done && landed !== null && landed.run === run && landed.index === current.index,
    struck: !current.done && hitting !== null && hitting.run === run && hitting.index === current.index,
    healArrived: !current.done && arrived !== null && arrived.run === run && arrived.index === current.index,
    busy: !current.done,
    inverted,
    curtain,
    veil,
    curtainFull,
    sinceBeat,
    bannerBeat,
    banner,
    released,
    cut: cutRun === run,
    skip,
    blowLight: !current.done && decision !== null && decision.run === run && decision.index === current.index ? { light: decision.light } : null,
    shining,
    slot,
    segment: current.segment,
    segments: run.segments,
    skippedBefore: skippedBefore?.run === run ? skippedBefore.ms : 0,
    spin: spinNow,
    skipSlot: skipSlotNow,
    delivered: delivered?.run === run ? delivered.beats : NO_BEATS,
  };
}
