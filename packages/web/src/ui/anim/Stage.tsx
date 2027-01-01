// O palco (spec §4, §10.1, §10.4): envolve a mesa, toca as batidas do último `state` e leva à mesa, por contexto, o que
// ela precisa para animar (`useAnim`): se há batida (`useBoardBusy`), quando cada carta começa a se mexer, os efeitos da
// batida de agora e a fase da contagem dos números.
//
// - A `view` mais recente é sempre a que está desenhada; as batidas são transição e sobreposição por cima dela.
// - A cena inverte o palco inteiro uma vez (`filter: invert(1)`), como o negativo da gravura, sobre uma cortina escura de
//   tela inteira. A trava de flash (`FlashLock`) vale para a tela, não para um `state`, e soma a inversão e a cortina: uma
//   inversão que passaria de 3 trocas claro ↔ escuro em 1 s, ou que começaria antes do resfriamento, não acontece, e a
//   cena segue sem ela; a cortina que não pode subir deixa só o painel, e a que não pode descer espera. Com movimento
//   reduzido, nunca há inversão.
// - Um toque na mesa (ou Esc) durante as batidas termina tudo na hora. O toque que pulou não vira clique: a barra de ação
//   desligada não pode receber, no mesmo gesto, a jogada que o jogador nem viu liberada. Só os controles marcados com
//   `data-sem-pulo` (os controles do replay e o painel da dica do tutorial, que não mandam jogada) ficam de fora: o clique neles é
//   deles. A barra de jogadas e a mão nunca o usam.
// - Cada batida ao vivo toca a pista dela (`cueOf`), uma vez, quando a batida começa. O `catchUp` (eventos perdidos numa
//   reconexão) e o `resync` (que nem tem batidas) são mudos; o pulo termina as batidas, e as pistas que faltavam não tocam.
// - O `resync` (a volta da reconexão fora do anel e, no replay, o voltar, o "Início" e a rodada) troca a mesa de uma vez: as cartas
//   chegam sem a transição de layout (`instant`), e não deslizam do quadro de antes. O `catchUp` e o passo ao vivo animam.
// - O Motion vem com `LazyMotion`: o recurso de layout (`layoutId` das cartas) só existe no `domMax`, carregado por
//   `import()` à parte, fora do JavaScript inicial (spec §12).
import type { DevastationState, PlayerEffects, PlayerId } from '@coringa/engine';
import { LazyMotion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import type { Ribbon } from '../../model/copy.ts';
import { healRibbon } from '../../model/copy.ts';
import { bannerRibbon, defeatShown, prizeHeld, slotDelivery, desolationShown, effectsOf, extraDrawsHeld, keptShown, fieldTarget, insigniaShown, lifeChange, lifeStealShown, NO_EFFECTS, resurrectionInfo, ribbonText } from '../../model/effects.ts';
import { deathShown, effectsShown, stillEffects, type EffectsShown } from '../../model/effects-shown.ts';
import { defendingShown } from '../../model/defend-mark.ts';
import { HEAL_MOTION } from '../../model/heal-motion.ts';
import { MAUSOLEUM_AT, mausoleumTally, type MausoleumPile, type MausoleumPose, type MausoleumTally } from '../../model/mausoleum-motion.ts';
import { pileFor } from '../../model/pile.ts';
import { roomNames } from '../../model/history.ts';
import type { SessionSnapshot } from '../../model/session.ts';
import type { ImpactForce } from '../../model/impact.ts';
import { bannerReadMs } from '../../model/reading.ts';
import { sceneCast, type SceneCast } from '../../model/scene-cast.ts';
import { IDLE_TOTALS, plateAt, totalsAt, type TotalsClock } from '../../model/scoreboard.ts';
import { arrivalEndMs, centerFlightMs, discardHeld, extraCardOf, reshuffleReleaseMs, revealEndMs, TABLE_MOTION } from '../../model/table-motion.ts';
import { SLOT_AT } from '../../model/slot-motion.ts';
import { localMs, segmentAtMs } from '../../model/slot-segments.ts';
import { SCENE_MOMENTS } from '../../model/scene-moments.ts';
import { cueOf } from '../../model/sound.ts';
import type { Beat } from '../../model/timeline.ts';
import { useSound } from '../sound-context.ts';
import { LookZone } from '../cards/LooksProvider.tsx';
import { AnimContext, IDLE_LIFE, NO_DEATH, type Anim, type BlowView, type LifeCount } from './context.ts';
import { useMomentDrawings, useScenes } from './scenes-loader.ts';
import { FxLayer } from './FxLayer.tsx';
import { BlowLights } from './BlowLights.tsx';
import { fitTiming, SHAKE_START_MS } from '../../model/blow-motion.ts';
import { HealLayer } from './Heal.tsx';
import { Leaving } from './Leaving.tsx';
import { ReshuffleLayer } from './Reshuffle.tsx';
import { MomentLayer } from './Moment.tsx';
import { MausoleumOrigins, type MausoleumPoses } from './MausoleumOrigins.tsx';
import { BeatOverlay } from './Scene.tsx';
import { SlotControl } from './SlotControl.tsx';
import { StrikeFlight, type StrikeNumber } from './StrikeFlight.tsx';
import { useBeatPlayer, type Run } from './useBeatPlayer.ts';

/** Quanto o clique do gesto que pulou pode demorar depois do `pointerup` (o toque no celular chega em outra tarefa). */
const CLICK_GRACE_MS = 400;

/**
 * Controle que mora dentro do palco sem ser da mesa (os do replay, na barra de baixo da mesa, e o painel da dica do tutorial): um
 * toque nele é só dele, não pula as batidas e não é engolido. Sem isso, o primeiro clique em "Pausar", em "Próximo passo" ou em
 * "Entendi" durante uma cena só a pularia. Só vale para o que não manda jogada: a barra e a mão não o usam.
 */
const OWN_CONTROL = '[data-sem-pulo]';
const isOwnControl = (target: EventTarget | null): boolean => target instanceof Element && target.closest(OWN_CONTROL) !== null;

const loadMotionFeatures = () => import('./motion-features.ts').then((module) => module.default);

/** O tremor do golpe (sub-projeto 6 §5): quanto a mesa se desloca e por quanto tempo, por peso. Deslocamento, não luz (spec §10.4). */
export const SHAKE_PX: Record<ImpactForce, number> = { leve: 3, medio: 4, forte: 6 };
export const SHAKE_MS: Record<ImpactForce, number> = { leve: 200, medio: 200, forte: 260 };
/** O caminho do tremor, em frações de `SHAKE_PX` (x, y): vai e volta, morrendo. */
const SHAKE_PATH: readonly (readonly [number, number])[] = [[0, 0], [-1, 0.5], [1, -0.5], [-0.6, 0.3], [0.4, 0], [0, 0]];

/** Os quadros do tremor de `force`, no `translate` (o `transform` dos campos é das cenas). */
function shakeKeyframes(force: ImpactForce): Keyframe[] {
  const px = SHAKE_PX[force];
  return SHAKE_PATH.map(([x, y], i) => ({ translate: `${x * px}px ${y * px}px`, offset: i / (SHAKE_PATH.length - 1) }));
}
/** Um número por batida (o objeto da batida é único por linha do tempo): as marcas do golpe recomeçam a cada golpe. */
const beatIds = new WeakMap<Beat, number>();
let nextBeatId = 0;
function beatId(beat: Beat | null): number {
  if (beat === null) return 0;
  let id = beatIds.get(beat);
  if (id === undefined) {
    nextBeatId += 1;
    id = nextBeatId;
    beatIds.set(beat, id);
  }
  return id;
}
/** O número grande do golpe das fileiras, com o contato em `contact`; `null` nas outras batidas e no golpe zerado. */
function strikeNumber(beat: Beat, contact: number, reduced: boolean): StrikeNumber | null {
  const { event } = beat;
  if (event.type !== 'DamageDealt' || beat.absorbed || event.damage <= 0) return null;
  const { contactAt, hitAt } = SCENE_MOMENTS.FINAL_BLOW;
  const final = beat.scene === 'FINAL_BLOW';
  // Com movimento reduzido nada congela: no golpe final, o número aparece no impacto, junto da vida.
  const startMs = final ? (reduced ? hitAt : contactAt) : contact;
  return { id: beatId(beat), defender: event.defender, amount: event.damage, startMs, frozenMs: final && !reduced ? hitAt - contactAt : 0, durationMs: beat.durationMs - startMs };
}

/**
 * Os versos que a compra traz, como a mesa os lê: o atraso já visto do segmento. Os de um segmento depois do Slot levam o número dele quando
 * ele abre (`segment`), e a mão os remonta: o esmaecer recomeça contado da abertura, e não do atraso estacionado.
 */
function backsOf(deal: { count: number; staggerMs: number }, startMs: number, of: number, open: number) {
  return { count: deal.count, delay: startMs / 1000, stagger: deal.staggerMs / 1000, ...(of > 0 && of <= open ? { segment: of } : {}) };
}

/** Quanto a vida leva para descer depois que o feixe do Ataque Absoluto acerta (o protótipo conta em 700 ms). */
export const HIT_COUNT_MS = 700;

export interface StageProps {
  snapshot: SessionSnapshot;
  /** O menu ou o sistema pedem menos movimento (`useReducedMotion`). */
  reducedMotion: boolean;
  /** As batidas do último `state` terminaram (no fim ou no pulo). */
  onSettled?: () => void;
  /**
   * A partida é online: a sua especial segura o tempo do momento que o oponente vê, para a sua jogada seguinte não cortar o momento dele
   * (decisoes.md 2026-11-03 (5), A9a). O treino não precisa (o Bot espera), e o replay não passa.
   */
  online?: boolean;
  skipForcedReaction?: boolean;
  /** Quanto o Slot de `owner` espera pelo GIRAR antes de girar sozinho, em ms (padrão `SLOT_WAIT_MS`). */
  slotAutoMs?: (owner: PlayerId) => number;
  /**
   * Avisa o servidor do giro do seu Slot (`Session.spin`): no clique e no giro automático, uma vez por Slot. Sem ele (o replay), não há
   * GIRAR nem o texto de espera, e a roleta gira sozinha.
   */
  onSpin?: (seq: number, slot: number) => void;
  children: ReactNode;
}

/** A marca de Defender de `player` no quadro de antes da linha do tempo. */
const wasDefending = (before: Run['before'], player: PlayerId) =>
  before !== null && (before.self.id === player ? before.self : before.opponent).defending === true;

export function Stage({ snapshot, reducedMotion, onSettled, online = false, skipForcedReaction = false, slotAutoMs, onSpin, children }: StageProps) {
  const { state, room } = snapshot;
  // A decisão do jogador espera se há jogada legal para ele neste `state` (spec §4.1: tudo cabe em ~1 s).
  const names = useMemo(() => roomNames(state?.view.me ?? 'p1', room?.seats ?? []), [state, room]);
  // A faixa da batida: a que ensina a cura passiva na primeira vez (bloco A dos pontos do playtest, ponto 9), ou a de sempre.
  const view = state?.view ?? null;
  const ribbonOf = useCallback(
    (beat: Beat): Ribbon | null =>
      beat.teach && view !== null && beat.event.type === 'Healed' ? healRibbon(beat.event, view) : bannerRibbon(beat.event, names),
    [names, view],
  );
  // A faixa fica no ar ao menos o tempo de leitura do texto dela (U1).
  const readBanner = useCallback((beat: Beat) => {
    const ribbon = ribbonOf(beat);
    return bannerReadMs(ribbon === null ? '' : ribbonText(ribbon));
  }, [ribbonOf]);
  // O rascunho do Equipar estava à vista no desenho de antes deste `state` (você confirmou nesta página): as suas cartas só assentam.
  // O valor guardado ainda é o do desenho anterior quando o `state` novo chega; a troca dele só vale do desenho seguinte em diante.
  const [confirmedBefore, setConfirmedBefore] = useState(snapshot.equipConfirmed);
  const draftShown = confirmedBefore === 'thisPage';
  if (confirmedBefore !== snapshot.equipConfirmed) setConfirmedBefore(snapshot.equipConfirmed);
  const player = useBeatPlayer(
    state,
    {
      reducedMotion,
      decisionPending: snapshot.legal.length > 0,
      skipForcedReaction,
      bannerReadMs: readBanner,
      draftShown,
      holdOwnMoments: online,
      teachHeal: state !== null && snapshot.firstHealSeq === state.seq,
      ...(slotAutoMs ? { slotAutoMs } : {}),
      // Os giros que o servidor repassou (o do oponente gira a roleta daqui; o seu volta só com o prazo).
      relayedSpins: snapshot.slotSpins,
    },
    onSettled,
  );
  const { run, beat, index, busy, inverted, curtain, veil, curtainFull, sinceBeat, bannerBeat, banner, released, skip, hitLanded, struck, healArrived, cut, blowLight, shining } = player;
  const { slot, segment, segments, skippedBefore, delivered, spin, skipSlot } = player;
  // A barreira do Slot (`model/slot-segments.ts`): todo instante de um mapa de movimento é lido do segmento dele (`localMs`), e o que vem
  // antes do pulo que parou no GIRAR conta como pulado. Sem Slot, um segmento só: `localOf(ms) === ms` e `cutAt(ms) === cut`.
  const localOf = useCallback((ms: number) => localMs(segments, segment, ms), [segments, segment]);
  const cutAt = useCallback((ms: number) => cut || ms < skippedBefore, [cut, skippedBefore]);

  const mausoleumPoses = useRef<MausoleumPoses>(new Map());
  const drawings = useMomentDrawings();
  const Mausoleum = drawings?.MausoleumActivated;
  const CollectedFlight = drawings?.CollectedSpecialFlight;
  const Threads = drawings?.TrioThreads;
  const EarnedNote = drawings?.ExtraDrawNote;
  const activation = beat?.kind === 'mausoleum' && beat.event.type === 'MausoleumActivated' && !reducedMotion && !cut ? beat.event : null;
  const [revealed, setRevealed] = useState<Beat | null>(null);
  useEffect(() => {
    if (activation?.source !== 'FUSION') return;
    const timer = window.setTimeout(() => setRevealed(beat), MAUSOLEUM_AT.reveal);
    return () => window.clearTimeout(timer);
  }, [activation, beat]);
  const mausoleum: MausoleumPose | null = activation
    ? activation.source === 'COLLECTIONS' ? 'revealing' : revealed === beat ? 'emerging' : 'charging'
    : busy && !reducedMotion && !cut && run.beats.some((next, i) => i > index && next.kind === 'mausoleum' && next.durationMs > 0) ? 'waiting' : null;
  const mausoleumBefore = mausoleum === 'waiting' || mausoleum === 'charging' ? run.before : null;
  // A pilha do centro só muda para quem ganha (a lápide evolui) ou perde o Mausoléu (volta a lápide); para os outros, a cena chega ao
  // campo do dono e a pilha fica como está (spec 2026-12-06-ressurreicao-s-mais §6).
  const mausoleumPile = useMemo<MausoleumPile>(() => {
    if (!view || !run.before || !run.beats.some((next) => next.kind === 'mausoleum')) return null;
    const was = pileFor(run.before).mausoleum;
    const is = pileFor(view).mausoleum;
    return was === is ? null : is ? 'gain' : 'lose';
  }, [run, view]);
  const tallyOf = useCallback(
    (player: PlayerId, after: number): MausoleumTally =>
      busy && !reducedMotion && !cut && run.before && index >= 0
        ? mausoleumTally(run.beats, index, run.before, player, after)
        : { count: after, vanishAtMs: null },
    [busy, reducedMotion, cut, run, index],
  );
  const fused = useMemo(() => new Set(run.beats.flatMap(({ event }) => event.type === 'MausoleumActivated' ? event.aces?.map((card) => card.id) ?? [] : [])), [run]);
  const collected = useMemo(() => new Set(run.beats.flatMap(({ fromGrave }) => fromGrave?.id ?? [])), [run]);
  // O prêmio numérico do Slot conta na entrega (o número pousa no total), na mesma renderização em que `prizeHeld` o solta: parado, o total
  // saltaria direto ao valor novo. No golpe, os totais param na conta dele (`totalsAt`). Com movimento reduzido nada conta: o novo entra de uma vez.
  // Na reconexão, os totais e a placa são os de agora.
  const slotCounting = !reducedMotion && slot !== null && slot.beat.slot?.special === false && delivered.has(slot.beat);
  const totals = useMemo<TotalsClock>(() => {
    if (slotCounting) return { phase: 'count', ms: SLOT_AT.countEnd - SLOT_AT.flyEnd, blow: null };
    const now = busy && !run.catchUp ? totalsAt(run.beats, index, run.damageIndex) : IDLE_TOTALS;
    return reducedMotion && now.phase === 'count' ? IDLE_TOTALS : now;
  }, [slotCounting, busy, run, index, reducedMotion]);
  const plate = useMemo(() => (busy && !run.catchUp && run.before && view ? plateAt(run.beats, index, run.before, view) : null), [busy, run, index, view]);
  // A cena desenhada (o módulo das cenas já chegou) mostra o número do golpe que absorveu: o placar fica embaixo dela.
  const scenes = useScenes();
  const drawnScene = beat?.scene ? scenes?.[beat.scene] !== undefined : false;
  // O golpe que a cena do Ataque Absoluto absorveu conta na cena, uma vez só: a batida absorvida não conta.
  const lifeSteps = useMemo(
    () => run.beats.map((b) => (b.absorbed ? null : lifeChange(b.hit ? b.hit.event : b.event))),
    [run],
  );
  // Com movimento reduzido a vida não conta: salta. Numa linha do tempo com golpe de cena (o Ataque Absoluto, o dano devolvido pelo Reflect, o
  // golpe final), ela salta no instante em que o golpe acende, junto do número e do retrato, e não no começo da cena (bloco B do playtest).
  const sceneHit = useMemo(() => run.beats.some((b) => b.hit !== null), [run]);
  const life = useCallback(
    (who: PlayerId): LifeCount => {
      if (!busy || (reducedMotion && !sceneHit)) return IDLE_LIFE;
      let done = 0;
      let total = 0;
      lifeSteps.forEach((change, i) => {
        if (change?.player !== who) return;
        total += change.delta;
        if (i < index) done += change.delta;
      });
      const now = lifeSteps[index];
      const hit = run.beats[index]?.hit ?? null;
      const heal = run.beats[index]?.heal ?? null;
      // Na cena com golpe, a vida espera o feixe acertar e desce em `HIT_COUNT_MS`; na cura, espera a gota chegar à barra e sobe em
      // `HEAL_MOTION.countMs` (spec da cura §4.2).
      // No golpe das fileiras, ela espera a carta que cruza a mesa bater, e desce no que resta da batida.
      const contact = hit === null ? (run.strikes.get(run.beats[index]!)?.hitMs ?? null) : null;
      const step = now?.player === who && (hit === null || hitLanded) && (contact === null || struck) && (heal === null || healArrived) ? now.delta : 0;
      const ms = reducedMotion ? 0 : heal !== null ? HEAL_MOTION.countMs : hit === null ? (run.beats[index]?.durationMs ?? 0) - (contact ?? 0) : HIT_COUNT_MS;
      return { playing: true, done, step, ms, total };
    },
    [busy, reducedMotion, sceneHit, lifeSteps, index, run, hitLanded, struck, healArrived],
  );
  const insignia = useCallback(
    (who: PlayerId, active: boolean): boolean => (busy && index >= 0 ? insigniaShown(run.beats, index, who, active) : active),
    [busy, index, run],
  );
  const lifeSteal = useCallback(
    (who: PlayerId, active: boolean): boolean => (busy && index >= 0 ? lifeStealShown(run.beats, index, who, active) : active),
    [busy, index, run],
  );
  // Os efeitos (spec 2026-12-31-efeitos-rpg), ao vivo ou no replay: também com movimento reduzido, que troca o estado na mesma batida, sem animar.
  const rules = view?.config.effects;
  const effectsPlaying = busy && index >= 0 && !cut && run.before !== null && rules !== undefined;
  const activeEffects = useCallback(
    (who: PlayerId, after: PlayerEffects | undefined): EffectsShown => {
      if (!effectsPlaying) return stillEffects(after);
      const before = run.before!.self.id === who ? run.before!.self : run.before!.opponent;
      return effectsShown(run.beats, index, who, before.effects, rules!);
    },
    [effectsPlaying, rules, index, run],
  );
  const death = useCallback((id: string) => (effectsPlaying ? deathShown(run.beats, index, id) : NO_DEATH), [effectsPlaying, index, run]);
  // O fim da Exódia no retrato do perdedor (sub-projeto 6 §7.3): a vida escorre em `drainAt` e o retrato racha em `crackAt`. Até a
  // batida dela, nada; depois dela (ou parado, ou no pulo), tudo.
  const [exodia, setExodia] = useState<{ beat: Beat; stage: 1 | 2 } | null>(null);
  useEffect(() => {
    if (beat?.scene !== 'EXODIA') return;
    const ids = [
      window.setTimeout(() => setExodia({ beat, stage: 1 }), SCENE_MOMENTS.EXODIA.drainAt),
      window.setTimeout(() => setExodia({ beat, stage: 2 }), SCENE_MOMENTS.EXODIA.crackAt),
    ];
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [beat]);
  const exodiaStage = useCallback((): number => {
    if (!busy || index < 0) return 2;
    const at = run.beats.findIndex((b) => b.event.type === 'Exodia');
    if (at < 0 || index > at) return 2;
    if (index < at) return 0;
    // No `catchUp` a Exódia é faixa, sem cena: vale na batida dela.
    if (run.beats[at]!.scene === null) return 2;
    return exodia?.beat === run.beats[at] ? exodia.stage : 0;
  }, [busy, index, run, exodia]);
  // O retrato racha em toda derrota pela vida (decisoes.md 2026-11-07 (3), B2): na Exódia, em `crackAt`; no golpe final, no impacto.
  const defeated = useCallback(
    (_who: PlayerId, lost: boolean) => {
      if (!lost) return false;
      if (!busy || index < 0) return true;
      const now = run.beats[index];
      const cracked = now?.scene === 'EXODIA' ? exodia?.beat === now && exodia.stage >= 2 : hitLanded;
      return defeatShown(run.beats, index, cracked);
    },
    [busy, index, run, exodia, hitLanded],
  );
  const drained = useCallback((_who: PlayerId, lost: boolean) => lost && exodiaStage() >= 1, [exodiaStage]);
  // A desolação da fileira que caiu aparece quando a poeira assenta (sub-projeto 6 §7.4).
  const [settled, setSettled] = useState<Beat | null>(null);
  useEffect(() => {
    if (beat?.scene !== 'DEVASTATION') return;
    const id = window.setTimeout(() => setSettled(beat), SCENE_MOMENTS.DEVASTATION.settleAt);
    return () => window.clearTimeout(id);
  }, [beat]);
  const desolated = useCallback(
    (key: string, stored: boolean): boolean => (busy && index >= 0 ? desolationShown(run.beats, index, key, stored, settled) : stored),
    [busy, index, run, settled],
  );
  // O Defender ×2: a marca segue a linha do tempo só ao vivo e com o quadro de antes (o `state` do último golpe da rodada já chega sem ela).
  const defendLive = busy && index >= 0 && !reducedMotion && !cut && !run.catchUp && run.before !== null;
  const defending = useCallback(
    (player: PlayerId, stored: boolean) =>
      defendLive ? { on: defendingShown(run.beats, index, player, wasDefending(run.before, player)), live: true } : { on: stored, live: false },
    [defendLive, index, run],
  );
  const kept = useCallback(
    (cardId: string, stored: boolean): boolean => (busy && index >= 0 ? keptShown(run.beats, index, cardId, stored) : stored),
    [busy, index, run],
  );
  // As cartas da fileira devastada vão ao cemitério na hora: quem cai é a cópia da cena (sub-projeto 6 §7.4).
  const fallen = useMemo(
    () => new Set(run.beats.flatMap((b) => (b.event.type === 'RowDevastated' ? b.event.cards.map((card) => card.id) : []))),
    [run],
  );
  // A Devastação em curso (`phase.devastation`) fica guardada: a cancelada não diz a fileira, e ela já saiu da `view` que a traz.
  const phaseNow = state?.view.phase;
  const castNow = phaseNow?.kind === 'REACTION' ? (phaseNow.devastation ?? null) : null;
  const [lastCast, setLastCast] = useState<DevastationState | null>(castNow);
  if (castNow !== null && castNow !== lastCast) setLastCast(castNow);
  // O `seq` da linha do tempo que toca, não o do último `state`: o quieto que ela absorveu não muda a transição de layout das cartas.
  const seq = run.state?.seq ?? 0;
  const jump = state?.resync === true;
  const remounted = useMemo(() => ({ serial: released.serial, ids: released.batch }), [released]);

  // O som da batida: toca quando a batida de agora muda (a identidade dela), só ao vivo. A batida que já tocou não toca de
  // novo, mesmo que o desenho se repita por outro motivo (o modo estrito monta os efeitos duas vezes).
  const sound = useSound();
  const me = state?.view.me ?? 'p1';
  const cued = useRef<Beat | null>(null);
  useEffect(() => {
    if (beat === null || beat === cued.current) return;
    if (run.catchUp) return;
    // A sua especial em curva (2026-12-12) assenta no toque da vaga, e não no fim da mola: a pista dela leva o assentar para lá.
    const played = beat.event.type === 'BuffPlayed' ? beat.event.card : beat.event.type === 'GuardPlayed' ? beat.event.cards[0] : undefined;
    const base = cueOf(beat, me);
    const cue = base === 'carta' && played !== undefined && run.arrivals.has(played.id) ? 'carta-curva' : base;
    const play = () => {
      cued.current = beat;
      if (cue !== null) sound.play(cue);
    };
    // A Armadilha recolhida soa quando alcança o alvo; a carta da Compra extra, quando chega do centro (a batida do `pouso` vem `dropMs` depois);
    // o golpe e o K que o segura, no contato da carta que cruza a mesa (a pista do golpe final já conta os instantes da cena).
    const contact = beat.scene === null ? run.strikes.get(beat)?.hitMs : undefined;
    const waitMs = contact !== undefined
      ? contact
      : beat.event.type === 'TrapUsed' && beat.graveImpactAtMs !== undefined
        ? beat.graveImpactAtMs - beat.startMs
        : extraCardOf(beat.event)
          ? centerFlightMs(beat) - TABLE_MOTION.dropMs
          : 0;
    if (waitMs > 0 && !reducedMotion) {
      const timer = window.setTimeout(play, waitMs);
      return () => window.clearTimeout(timer);
    }
    play();
  }, [beat, run.catchUp, run.arrivals, run.strikes, me, reducedMotion, sound]);

  // A cena em curso e a última que passou: a cortina segura o painel da última até descer (e o pulo o apaga já). Só a cortina da cena: o
  // véu do momento do oponente é a mesma cortina, e com ele a última cena (até a de outra partida) remontava e tocava de novo (o bug de
  // 2026-11-16).
  const sceneNow = beat !== null && beat.kind === 'scene' && beat.scene !== null ? beat : null;
  // O que a cena da roleta desenha (`SceneProps.slot`): a ordem do rolo e as faces são calculadas dentro do chunk das cenas.
  const slotEvent = slot?.beat.event.type === 'LuckSlotDrawn' ? slot.beat.event : null;
  const sceneSlot = useMemo(
    () =>
      slot === null || slotEvent === null || slot.beat.slot === undefined || state === null
        ? null
        : {
            stage: slot.stage,
            spunAt: slot.spunAt,
            special: slot.beat.slot.special,
            delivery: slotDelivery(run.beats, run.beats.indexOf(slot.beat)),
            reduced: reducedMotion,
            skippedTo: slot.skippedTo,
            // Quem avisa o servidor do giro é a mesa jogada; o replay não passa `onSpin`.
            live: onSpin !== undefined,
            event: slotEvent,
            config: state.view.config,
          },
    [slot, slotEvent, run, reducedMotion, state, onSpin],
  );
  // As cartas da cena são as de quando ela começou: a que a cortina segura não as troca pelas da mesa de um `state` novo.
  const [lastScene, setLastScene] = useState<{ beat: Beat; cast: SceneCast | null } | null>(null);
  if (sceneNow !== null && sceneNow !== lastScene?.beat) setLastScene({ beat: sceneNow, cast: view === null ? null : sceneCast(sceneNow.event, run.before, view) });
  const scene = sceneNow ?? (curtain && veil === 'scene' && busy ? (lastScene?.beat ?? null) : null);

  // A fita (sub-projeto 6 §4): a trava pode segurá-la no ar depois da batida dela, então fica a última que passou. O objeto só
  // troca quando o texto troca (o `anim` não muda a cada desenho por causa dela).
  const ribbonNow = bannerBeat === null ? null : ribbonOf(bannerBeat);
  const [lastRibbon, setLastRibbon] = useState<Ribbon | null>(ribbonNow);
  if (ribbonNow !== null && (lastRibbon === null || ribbonText(ribbonNow) !== ribbonText(lastRibbon))) setLastRibbon(ribbonNow);
  const ribbon = banner ? lastRibbon : null;

  // O voo do monte é do passo ao vivo: sem ele no `catchUp`, no `resync`, com movimento reduzido e depois do pulo.
  const flies = !reducedMotion && !cut && !run.catchUp && !jump;
  // O cemitério que vira monte (2026-12-14): a lápide segura o cemitério de antes até o último verso descolar; o pulo a solta na hora.
  const held = flies && run.reshuffle !== null && !cutAt(run.reshuffle.startMs) ? run.reshuffle : null;
  // Os versos só voam com o segmento do reembaralhar aberto, contados dali; até lá, a lápide segura o cemitério de antes.
  const reshuffleOpen = held !== null && segmentAtMs(segments, held.startMs) <= segment;
  const reshuffleStart = held === null ? 0 : localOf(held.startMs);
  const reshuffle = useMemo(
    () => (held === null || !reshuffleOpen ? null : reshuffleStart === held.startMs ? held : { ...held, startMs: reshuffleStart }),
    [held, reshuffleOpen, reshuffleStart],
  );
  const [graveFreed, setGraveFreed] = useState<typeof run | null>(null);
  useEffect(() => {
    if (reshuffle === null) return;
    const timer = window.setTimeout(() => setGraveFreed(run), reshuffleReleaseMs(reshuffle));
    return () => window.clearTimeout(timer);
  }, [run, reshuffle]);
  const holding = held !== null && busy && graveFreed !== run;
  // A carta da Compra extra que não coube: a lápide segue com a de antes até ela chegar.
  const discard = useMemo(
    () => (busy && !cut && !run.catchUp ? discardHeld(run.beats, index, run.state?.view.graveyard ?? [], reducedMotion) : null),
    [busy, cut, run, index, reducedMotion],
  );
  const graveHold = useMemo(() => (holding && held !== null ? { top: held.graveTop, count: held.graveCount } : discard), [holding, held, discard]);
  // As cartas da quina pulsam só na abertura do Slot: depois, a cortina sobe e a roleta é a cena.
  const quinaLit = slot?.stage === 'intro';
  const strike = beat === null || cut || reducedMotion ? null : (run.strikes.get(beat) ?? null);
  const bigNumber = useMemo(() => (beat === null || run.catchUp ? null : strikeNumber(beat, run.strikes.get(beat)?.hitMs ?? 0, reducedMotion)), [beat, run, reducedMotion]);
  const fx = useMemo(() => {
    const now = state ? effectsOf(beat, state.view, hitLanded, drawnScene) : NO_EFFECTS;
    // O número grande do golpe, no lugar do pequeno do retrato.
    return { ...now, ...(quinaLit ? {} : { luckQuina: null }), ...(bigNumber === null ? {} : { damage: null }) };
  }, [state, beat, hitLanded, drawnScene, quinaLit, bigNumber]);
  // O golpe comum como a mesa o mostra (impacto no combate): as peças novas só ao vivo e sem movimento reduzido; a luz, a que a trava
  // concedeu a esta batida; o tremor, no campo de quem apanhou (no dano em você, só quando a vinheta não acende).
  const decided = blowLight !== null;
  const grantedLight = blowLight?.light ?? null;
  const blow = useMemo<BlowView | null>(() => {
    if (fx.blow === null) return null;
    const layers = !reducedMotion && !run.catchUp && !cut;
    const light = layers ? grantedLight : null;
    const shake = reducedMotion ? null
      : fx.blow.kind === 'hit' ? fx.blow.defender
      : fx.blow.kind === 'hurt' && decided && light === null ? fx.blow.defender
      : null;
    const contactMs = beat === null ? 0 : (run.strikes.get(beat)?.hitMs ?? 0);
    return { ...fx.blow, id: beatId(beat), layers, light, contactMs, shake };
  }, [fx, beat, reducedMotion, run, cut, decided, grantedLight]);
  const anim = useMemo<Anim>(
    () => ({
      busy,
      reduced: reducedMotion,
      mausoleum,
      mausoleumBefore,
      mausoleumPile,
      mausoleumTally: tallyOf,
      delayOf: (id) => (busy && !reducedMotion ? localOf(run.delays.get(id) ?? 0) / 1000 : 0),
      flightOf: (id) => {
        const ms = busy && !reducedMotion && !cut ? run.flights.get(id) : undefined;
        return ms === undefined ? null : ms / 1000;
      },
      recoilAt: (id) => {
        const startMs = busy && !reducedMotion && !cut ? run.recoils.get(id) : undefined;
        return startMs === undefined || cutAt(startMs) ? null : localOf(startMs) / 1000;
      },
      landAt: (id) => {
        const landing = cut ? undefined : run.landings.get(id);
        return landing === undefined || cutAt(landing.atMs)
          ? null
          : { at: localOf(landing.atMs) / 1000, drop: landing.drop, dust: landing.dust, ...(landing.snap ? { snap: true } : {}) };
      },
      graveHold,
      arriveAt: (id) => {
        if (cut) return null;
        const startMs = run.arrivals.get(id);
        if (startMs !== undefined) return cutAt(startMs) ? null : arrivalEndMs(localOf(startMs)) / 1000;
        // A numérica revelada do oponente (2026-12-14) entra na conta quando termina de assentar.
        const revealMs = run.reveals.get(id);
        return revealMs === undefined || cutAt(revealMs) ? null : revealEndMs(localOf(revealMs)) / 1000;
      },
      enterDelay: (id) => {
        const startMs = busy ? run.deals.cards.get(id) : undefined;
        return startMs === undefined ? null : localOf(startMs) / 1000;
      },
      backs: (player) => {
        const deal = busy ? run.deals.backs.get(player) : undefined;
        return deal === undefined ? null : backsOf(deal, localOf(deal.startMs), segmentAtMs(segments, deal.startMs), segment);
      },
      dealAt: (id) => {
        const startMs = flies ? run.deals.cards.get(id) : undefined;
        return startMs === undefined || cutAt(startMs) ? null : localOf(startMs) / 1000;
      },
      backsAt: (player) => {
        const deal = flies ? run.deals.backs.get(player) : undefined;
        return deal === undefined || cutAt(deal.startMs) ? null : backsOf(deal, localOf(deal.startMs), segmentAtMs(segments, deal.startMs), segment);
      },
      prizeHeld: (id) => busy && !cut && prizeHeld(run.beats, index, id, delivered),
      extraDrawsHeld: (player) => (busy && !cut && index >= 0 ? extraDrawsHeld(run.beats, index, player) : 0),
      remounted,
      markOf: (id) => released.marks.get(id) ?? 0,
      // O `resync` troca a mesa de uma vez: uma carta que está nos dois quadros (o salto do replay, a volta da reconexão) não desliza.
      // A carta que estoura e segue na mesa (o topo do cemitério) chega lá sem voar: quem estoura é a cópia dela, no lugar antigo (fatia 5).
      // A que sai da fileira em curva (2026-12-11) também: quem faz a curva é a cópia. E a sua especial que vai à mesa em curva (2026-12-12).
      instant: (id) => jump || fused.has(id) || collected.has(id) || released.instant.has(id) || (busy && (fallen.has(id) || run.leaving.get(id)?.shatter === true || run.leaving.get(id)?.curve !== undefined || run.arrivals.has(id) || run.reveals.has(id))),
      layoutKey: `${seq}:${busy ? 'tocando' : 'parado'}`,
      fx,
      blow,
      shining: reducedMotion ? null : shining,
      ribbon,
      beatMs: beat?.durationMs ?? 0,
      totals,
      plate,
      life,
      insignia,
      lifeSteal,
      effects: activeEffects,
      death,
      defeated,
      drained,
      desolated,
      kept,
      defending,
    }),
    [
      busy,
      reducedMotion,
      mausoleum,
      mausoleumBefore,
      mausoleumPile,
      tallyOf,
      run,
      released,
      remounted,
      seq,
      jump,
      beat,
      index,
      delivered,
      localOf,
      cutAt,
      segments,
      segment,
      ribbon,
      totals,
      plate,
      life,
      insignia,
      lifeSteal,
      activeEffects,
      death,
      defeated,
      drained,
      desolated,
      kept,
      defending,
      fx,
      blow,
      shining,
      fallen,
      fused,
      collected,
      cut,
      flies,
      graveHold,
    ],
  );

  // O golpe da cena treme a mesa (o placar e os campos), como sempre; o golpe comum treme só o campo de quem apanhou (impacto no combate
  // §1, §2: o seu acerto treme o campo dele; o dano em você, o seu, só sem a vinheta). Uma vez por batida: dois golpes seguidos tremem duas
  // vezes. É uma animação nos elementos, e nada no palco: uma variável CSS no estilo do palco é herdada e recalculava o estilo da mesa
  // inteira (~530 elementos, ~100 ms com a CPU 4×; `notas/medicao-fatia-5.md`). Nada com movimento reduzido.
  const sceneShake = reducedMotion || beat === null || beat.scene === null ? null : (anim.fx.impact?.force ?? null);
  // Na reconexão, o gatilho do Reflect vira batida comum sem momento: o campo de quem apanhou treme, como o de um golpe.
  const looseImpact = reducedMotion || beat === null || beat.scene !== null || anim.blow !== null ? null : anim.fx.impact;
  const fieldShake = anim.blow?.shake ?? looseImpact?.target ?? null;
  const fieldForce = anim.blow?.force ?? looseImpact?.force ?? null;
  const palco = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (palco.current === null) return;
    if (sceneShake !== null) {
      const frames = shakeKeyframes(sceneShake);
      const shakes = [...palco.current.querySelectorAll<HTMLElement>('[data-placar], [data-campos]')].map((el) =>
        el.animate?.(frames, { duration: SHAKE_MS[sceneShake], easing: 'linear' }),
      );
      return () => shakes.forEach((shake) => shake?.cancel());
    }
    if (fieldShake === null || fieldForce === null) return;
    const field = palco.current.querySelector<HTMLElement>(`[data-campo="${fieldShake}"]`);
    // Numa batida curta (o teto de decisão), o tremor encolhe para caber nela, como as outras peças locais (impacto no combate §5).
    const { startMs, durationMs } = fitTiming({ startMs: anim.blow?.contactMs || SHAKE_START_MS, durationMs: SHAKE_MS[fieldForce] }, anim.beatMs);
    const shake = field?.animate?.(shakeKeyframes(fieldForce), { duration: durationMs, delay: startMs, easing: 'linear' });
    return () => shake?.cancel();
    // O `beatMs` é o da batida de agora: muda junto com ela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, sceneShake, fieldShake, fieldForce]);

  // O pulo leva junto o som das batidas puladas (sub-projeto 6 §10: a pista da cena acompanha a cena inteira). Na batida do Slot, o pulo é o
  // do giro (`skipSlot`: antes do giro, nada; depois, a trava e a entrega, só neste aparelho); numa batida antes dele, o pulo para no GIRAR.
  const onSlot = slot !== null;
  const skipNow = useCallback(() => {
    if (onSlot) {
      skipSlot();
      return;
    }
    sound.cut();
    skip();
  }, [sound, skip, skipSlot, onSlot]);

  // Quem avisa o servidor do giro: o seu cliente, no clique e no automático do fim da espera, uma vez por Slot. O repassado nunca volta.
  const spinSent = useRef<string | null>(null);
  const spunSeq = run.state?.seq ?? null;
  useEffect(() => {
    const owned = slot?.beat.slot;
    if (onSpin === undefined || owned === undefined || owned.owner !== me || spunSeq === null) return;
    if (slot?.source !== 'click' && slot?.source !== 'auto') return;
    const key = `${spunSeq}:${owned.index}`;
    if (spinSent.current === key) return;
    spinSent.current = key;
    onSpin(spunSeq, owned.index);
  }, [slot, onSpin, me, spunSeq]);
  const spinMine = useCallback(() => {
    const owned = slot?.beat.slot;
    if (owned !== undefined) spin(owned.index, 'click');
  }, [slot, spin]);

  // Esc pula as batidas (o Esc que um diálogo ou a gaveta do histórico já tratou não conta).
  useEffect(() => {
    if (!busy) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
      skipNow();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [busy, skipNow]);

  // O toque que pulou as batidas não vira clique na barra, na mão nem em carta nenhuma. O clique do mesmo gesto chega logo
  // depois do `pointerup`; se não chegar (rolagem, `pointercancel`, o navegador que descarta o clique num botão
  // desligado), a marca cai sozinha e o Enter do teclado que vier depois não é engolido.
  const skippedByTouch = useRef(false);
  const forgetTouch = useRef<number | null>(null);
  const clearTouch = () => {
    skippedByTouch.current = false;
    if (forgetTouch.current !== null) window.clearTimeout(forgetTouch.current);
    forgetTouch.current = null;
  };
  useEffect(
    () => () => {
      if (forgetTouch.current !== null) window.clearTimeout(forgetTouch.current);
    },
    [],
  );
  const onPointerDown = (event: PointerEvent) => {
    if (isOwnControl(event.target)) return;
    clearTouch();
    skippedByTouch.current = busy;
    if (busy) skipNow();
  };
  const onPointerUp = () => {
    if (skippedByTouch.current) forgetTouch.current = window.setTimeout(clearTouch, CLICK_GRACE_MS);
  };
  const onClick = (event: MouseEvent) => {
    if (isOwnControl(event.target)) return;
    if (skippedByTouch.current) {
      clearTouch();
      event.stopPropagation();
      event.preventDefault();
      return;
    }
    if (busy) skipNow();
  };

  return (
    <LazyMotion features={loadMotionFeatures} strict>
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
        <AnimContext value={anim}>
          <div
            ref={palco}
            data-palco
            data-ocupado={busy ? 'true' : undefined}
            data-movimento-reduzido={reducedMotion ? '' : undefined}
            data-invertido={inverted ? 'true' : undefined}
            data-tremor={sceneShake ?? undefined}
            style={inverted ? { filter: 'invert(1)' } : undefined}
            onPointerDownCapture={onPointerDown}
            onPointerUpCapture={onPointerUp}
            onPointerCancelCapture={clearTouch}
            onClickCapture={onClick}
            // Arrastar o mouse pela mesa não seleciona texto (decisoes.md 2026-11-02 (9), ponto 3); o histórico e os diálogos seguem selecionáveis.
            className="relative isolate select-none"
          >
            <FxLayer reduced={reducedMotion}>
              {children}
              <Leaving run={run} cut={cut} reduced={reducedMotion} segments={segments} open={segment} skippedBefore={skippedBefore} />
              <StrikeFlight strike={strike} number={bigNumber} me={me} reduced={reducedMotion} />
              <ReshuffleLayer reshuffle={reshuffle} />
              <BlowLights shining={reducedMotion ? null : shining} />
              <MausoleumOrigins run={run} poses={mausoleumPoses} />
              {/* A cura que vira vida (spec 2026-11-23-cura-placas-historico-design.md §4.2): a gota, as faíscas e o carimbo. */}
              <HealLayer beat={beat} fx={anim.fx.heal} cut={cut || jump}reduced={reducedMotion} me={state ? me : null} />
            </FxLayer>
            <BeatOverlay
              scene={scene}
              curtain={curtain}
              veil={veil}
              curtainFull={curtainFull}
              sinceBeat={sinceBeat}
              names={names}
              reduced={reducedMotion}
              me={me}
              hitLanded={hitLanded}
              field={scene && state ? fieldTarget(scene.event, lastCast, state.view.me, state.view.opponent.id) : null}
              cast={lastScene?.cast ?? null}
              rising={scene && state ? resurrectionInfo(scene.event, state.view) : null}
              slot={sceneSlot}
            />
            {/* O GIRAR e a espera do oponente moram fora da sobreposição `aria-hidden` (funcionam também sem o chunk das cenas). */}
            {slot !== null && slot.beat.slot !== undefined ? (
              <SlotControl
                slot={slot}
                mine={slot.beat.slot.owner === me}
                ownerName={onSpin === undefined ? null : names.of(slot.beat.slot.owner)}
                spinnable={onSpin !== undefined && slot.beat.slot.owner === me}
                reduced={reducedMotion}
                onSpin={spinMine}
                onSkip={skipSlot}
              />
            ) : null}
            {/* O momento da especial do oponente (bloco A dos pontos do playtest, ponto 1): a carta grande e a placa, por cima do véu. */}
            {state ? <MomentLayer run={run} beat={beat} cut={cut} view={state.view} names={names} reduced={reducedMotion} /> : null}
            {activation && Mausoleum ? (
              <LookZone owner={activation.player}>
                <Mausoleum key={beat?.startMs} event={activation} me={me} poses={mausoleumPoses} />
              </LookZone>
            ) : null}
            {!reducedMotion && !cut && CollectedFlight && beat?.fromGrave && beat.kind !== 'moment' && !beat.reeled &&
              (beat.event.type === 'BuffPlayed' || beat.event.type === 'GuardPlayed' || beat.graveImpactAtMs !== undefined) ? (
                <LookZone owner={me}><CollectedFlight key={beat.startMs} beat={beat} poses={mausoleumPoses} /></LookZone>
              ) : null}
            {/* A carta da Compra extra, dos dois lados: do centro à fileira ou ao cemitério. */}
            {!reducedMotion && !cut && !run.catchUp && CollectedFlight && beat && extraCardOf(beat.event) && 'player' in beat.event ? (
              <LookZone owner={beat.event.player}><CollectedFlight key={beat.startMs} beat={beat} poses={mausoleumPoses} /></LookZone>
            ) : null}
            {!reducedMotion && !cut && !run.catchUp && Threads && beat?.event.type === 'ExtraDrawEarned' ? <Threads key={beat.startMs} event={beat.event} durationMs={beat.durationMs} /> : null}
            {EarnedNote && state ? <EarnedNote run={run} beat={beat} me={me} cut={cut} /> : null}
          </div>
        </AnimContext>
      </MotionConfig>
    </LazyMotion>
  );
}
