// A barreira do Slot da Sorte no player (spec `2026-12-16-slot-da-sorte-design.md`, "Web"). A linha do tempo de um passo é montada com a
// duração máxima de cada Slot (a folga do protocolo: o `pace-guard` e o relógio seguem valendo), mas o player a toca em segmentos, cortados
// depois de cada batida de Slot. O segmento seguinte só abre quando o Slot termina (no fim do giro, ou no salto do pular), e todo tempo de
// dentro dele conta dessa abertura: depois de um Slot, o mesmo passo pode dar cartas (a rodada 1 que fecha na janela da Ressurreição emite
// `CardsDealt` e `DeckReshuffled`), e com tempos absolutos a compra entraria atrasada depois de um clique.
//
// Cada leitor de um tempo da linha do tempo (os timers das batidas, os mapas de movimento das cartas, as cópias do `Leaving`) passa por
// `localMs`: o tempo visto do segmento dele. Sem Slot no passo há um segmento só, que começa em 0, e `localMs` não muda nada. Puro: sem
// React nem DOM.
import type { Deals } from './effects.ts';
import { SLOT_REDUCED, slotTimes } from './slot-motion.ts';
import type { Landing, Leaving, Reshuffle } from './table-motion.ts';
import type { Beat } from './timeline.ts';

/**
 * Um trecho da linha do tempo que o player agenda de uma vez: as batidas `[from, to]`, `originMs` (o `startMs` da primeira, desde o começo
 * da linha do tempo) e `slot`, o índice da batida de Slot que o fecha, ou `null` no último.
 */
export interface Segment {
  from: number;
  to: number;
  originMs: number;
  slot: number | null;
}

/**
 * Os segmentos das batidas: um corte depois de cada Slot. Um Slot que é a última batida fecha o último segmento (sem um segmento vazio
 * depois dele): o fim do giro encerra a linha do tempo. Sem batidas, nenhum segmento.
 */
export function segmentsOf(beats: readonly Beat[]): Segment[] {
  const segments: Segment[] = [];
  let from = 0;
  beats.forEach((beat, i) => {
    const last = i === beats.length - 1;
    if (beat.slot === undefined && !last) return;
    segments.push({ from, to: i, originMs: segments.length === 0 ? 0 : beats[from]!.startMs, slot: beat.slot === undefined ? null : i });
    from = i + 1;
  });
  return segments;
}

/** O segmento cujo `[originMs, originMs do seguinte)` contém `ms`; antes do primeiro, o primeiro. */
export function segmentAtMs(segments: readonly Segment[], ms: number): number {
  for (let s = segments.length - 1; s > 0; s--) if (ms >= segments[s]!.originMs) return s;
  return 0;
}

/**
 * O tempo `ms` de um mapa (desde o começo da linha do tempo) visto do segmento dele, com o segmento `open` aberto. O segmento já aberto
 * (`≤ open`) conta da abertura dele: `ms − originMs`. O que ainda não abriu fica estacionado no absoluto, que nunca dispara antes da hora: é
 * `≥ originMs`, e o segmento abre no máximo em `originMs` (o giro só encurta a espera).
 */
export function localMs(segments: readonly Segment[], open: number, ms: number): number {
  const s = segmentAtMs(segments, ms);
  return s <= open ? ms - (segments[s]?.originMs ?? 0) : ms;
}

/** Os mapas de tempos das cartas (o `Run` do player os tem): os tempos em ms desde o começo da linha do tempo. */
export interface TimedMaps {
  delays: ReadonlyMap<string, number>;
  recoils: ReadonlyMap<string, number>;
  landings: ReadonlyMap<string, Landing>;
  leaving: ReadonlyMap<string, Leaving>;
  arrivals: ReadonlyMap<string, number>;
  reveals: ReadonlyMap<string, number>;
  deals: Deals;
  reshuffle: Reshuffle | null;
}

/** As cartas com algum tempo no segmento `s`: na abertura dele, elas remontam e recomeçam a transição contada dali. */
export function idsOfSegment(maps: TimedMaps, segments: readonly Segment[], s: number): ReadonlySet<string> {
  const ids = new Set<string>();
  const add = (id: string, ms: number) => {
    if (segmentAtMs(segments, ms) === s) ids.add(id);
  };
  for (const [id, ms] of maps.delays) add(id, ms);
  for (const [id, ms] of maps.recoils) add(id, ms);
  for (const [id, landing] of maps.landings) add(id, landing.atMs);
  for (const [id, leaving] of maps.leaving) add(id, leaving.startMs);
  for (const [id, ms] of maps.arrivals) add(id, ms);
  for (const [id, ms] of maps.reveals) add(id, ms);
  for (const [id, ms] of maps.deals.cards) add(id, ms);
  return ids;
}

/**
 * Os instantes internos de uma batida de Slot. `waitAt` (o GIRAR aparece) e `autoAt` (o giro automático, `autoMs` depois) contam do começo
 * da batida; `deliverAt` (o número pousa no total), `curtainDownAt` (a cortina desce, para a entrega ficar à vista) e `spinEnd` (o Slot
 * termina e o segmento seguinte abre) contam do giro. Com movimento reduzido, sem giro: a carta esmaece e a entrega é direta.
 */
export interface SlotPhase {
  waitAt: number;
  autoAt: number;
  spinEnd: number;
  deliverAt: number;
  curtainDownAt: number;
}

export function slotPhaseMs(beat: Beat, autoMs: number, reduced: boolean): SlotPhase {
  const waitAt = beat.slot?.introMs ?? 0;
  const autoAt = waitAt + autoMs;
  if (reduced) return { waitAt, autoAt, spinEnd: SLOT_REDUCED.end, deliverAt: SLOT_REDUCED.fadeMs, curtainDownAt: SLOT_REDUCED.fadeMs };
  const times = slotTimes(beat.slot?.special ?? false);
  return { waitAt, autoAt, spinEnd: times.end, deliverAt: times.flyEnd, curtainDownAt: times.revealEnd };
}

/**
 * O pular no giro (`slotSkipTo` dá o alvo, em ms desde o giro): quanto falta, a partir de agora, para cada timer do giro. A entrega e a
 * cortina que o alvo já passou disparam na hora.
 */
export function skipTimes(phase: SlotPhase, target: number): { deliverIn: number; curtainIn: number; spinEndIn: number } {
  return {
    deliverIn: Math.max(0, phase.deliverAt - target),
    curtainIn: Math.max(0, phase.curtainDownAt - target),
    spinEndIn: phase.spinEnd - target,
  };
}
