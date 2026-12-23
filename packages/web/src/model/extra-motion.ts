// Os instantes da trinca que vale uma Compra extra (regras 20; pedido do autor, 2026-12-22), em ms desde o começo da batida do
// `ExtraDrawEarned`: as três cartas brilham, um fio de luz sobe de cada uma, os três se unem e o fio único voa até o monte. A batida acaba em
// `end` (o ritmo do protocolo, que o relógio e o bot esperam), e só então o botão da Compra extra aparece.
import { PACE_MS } from '@coringa/protocol';

export const EXTRA_AT = {
  /** As cartas voltam ao normal. */
  glow: 500,
  /** Os fios saem, com o brilho no fim e a carta roubada já assentada na fileira (`TABLE_MOTION.landAfterMs`). */
  rise: 450,
  /** As três pontas se encontram. */
  meet: 950,
  /** O fio único chega ao monte, que acende uma vez. */
  deck: 1_500,
  end: PACE_MS.ExtraDrawEarned!,
} as const;

/**
 * Os instantes numa batida de `durationMs`: com três trincas do Equipar no começo do mesmo turno (regras 22), o ritmo do passo encolhe para caber no
 * teto do protocolo, e os fios e o aviso encolhem junto, para cada trinca chegar ao monte dentro da batida dela.
 */
export function extraAt(durationMs: number): Record<keyof typeof EXTRA_AT, number> {
  const scale = Math.min(1, durationMs / EXTRA_AT.end);
  return { glow: EXTRA_AT.glow * scale, rise: EXTRA_AT.rise * scale, meet: EXTRA_AT.meet * scale, deck: EXTRA_AT.deck * scale, end: EXTRA_AT.end * scale };
}

/** Quanto fica no ar o "Compra extra +1", desde que o fio chega ao monte (`EXTRA_AT.deck`): dá para ler com folga. */
export const EXTRA_NOTE_MS = 1_800;
