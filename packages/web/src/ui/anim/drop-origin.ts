// De onde a carta solta por arrasto parte (2026-12-12): a sua especial que vai à mesa voa em curva pela cópia do `Leaving`, e a cópia
// nasceria na vaga da mão, voltando 1 s até a zona onde o dedo acabou de soltar a carta. O gesto (`useCardDrag`) anota aqui onde o
// fantasma estava na soltura, e o `Leaving` parte de lá quando o `state` daquela carta chega logo depois.

/** Quanto a anotação vale: o `state` da jogada chega logo depois da soltura (no treino, na hora; online, na volta do servidor). */
const FRESH_MS = 2_000;

let last: { id: string; rect: DOMRect; at: number } | null = null;

/** O fantasma da carta `id` foi solto numa zona válida, neste lugar da janela. */
export function noteDropOrigin(id: string, rect: DOMRect, at = performance.now()): void {
  last = { id, rect, at };
}

/** O lugar da soltura da carta `id`, se ainda vale; a anotação é gasta aqui. */
export function takeDropOrigin(id: string, now = performance.now()): DOMRect | null {
  if (last === null || last.id !== id) return null;
  const { rect, at } = last;
  last = null;
  return now - at <= FRESH_MS ? rect : null;
}
