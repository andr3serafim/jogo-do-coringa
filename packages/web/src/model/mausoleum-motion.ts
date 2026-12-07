import { COLLECTIONS_TO_ACTIVATE, type PlayerId, type PlayerView } from '@coringa/engine';
import type { Beat } from './timeline.ts';

/** Os marcos da Cripta Celestial seguem o protótipo aprovado. */
export const MAUSOLEUM_AT = {
  rise: 700,
  orbit: 1_750,
  converge: 2_100,
  fused: 2_045,
  flash: 2_145,
  beam: 2_290,
  impact: 2_440,
  reveal: 3_220,
} as const;

export type MausoleumPose = 'waiting' | 'charging' | 'emerging' | 'revealing';

/** O que a cena faz com a pilha de quem vê: `gain`, a lápide evolui; `lose`, o Mausoléu volta a lápide; `null`, nada (a cena é no campo do dono). */
export type MausoleumPile = 'gain' | 'lose' | null;

export const GRAVE_ACE_RETURN_MS = 120;

/**
 * O que a contagem rumo ao Mausoléu de `player` mostra na batida `index` (pedido do autor, 2026-12-07). A `view` já traz a contagem de
 * depois (`after`); durante a linha do tempo, a de antes (`before`) fica até a batida que a muda. Na terceira coleta, as miniaturas
 * chegam a `COLLECTIONS_TO_ACTIVATE` na batida da `Resurrected` e, na batida da ativação, brilham e somem quando a pilha vira Mausoléu
 * (`vanishAtMs`: na hora, pela contagem; na revelação da pedra, pela fusão). Depois dela, a de depois (zerada pelo motor).
 */
export interface MausoleumTally {
  count: number;
  /** O instante, dentro da batida de agora, em que as miniaturas brilham e somem; `null`, sem sumiço. */
  vanishAtMs: number | null;
}

export function mausoleumTally(beats: readonly Beat[], index: number, before: PlayerView, player: PlayerId, after: number): MausoleumTally {
  const owner = before.self.id === player ? before.self : before.opponent;
  const from = owner.numericResurrectionProgress ?? 0;
  const collectedAt = (until: number) =>
    beats.findLastIndex((beat, i) => i <= until && beat.event.type === 'Resurrected' && beat.event.player === player);
  const activatedAt = beats.findIndex((beat) => beat.event.type === 'MausoleumActivated' && beat.event.player === player);
  if (activatedAt < 0) {
    const changed = collectedAt(beats.length - 1);
    return { count: changed < 0 || index >= changed ? after : from, vanishAtMs: null };
  }
  if (index > activatedAt) return { count: after, vanishAtMs: null };
  const activation = beats[activatedAt]!.event;
  const byCount = activation.type === 'MausoleumActivated' && activation.source === 'COLLECTIONS';
  const collected = collectedAt(activatedAt);
  const count = byCount && (index === activatedAt || (collected >= 0 && index >= collected)) ? COLLECTIONS_TO_ACTIVATE : from;
  if (index < activatedAt) return { count, vanishAtMs: null };
  return { count, vanishAtMs: count > 0 ? (byCount ? 0 : MAUSOLEUM_AT.reveal) : null };
}
