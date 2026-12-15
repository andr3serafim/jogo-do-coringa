// O voo da numérica do Equipar (pedido do autor, 2026-12-15: a carta sumia do painel e surgia na fileira). O toque num destino marca de
// onde a carta sai (o retângulo dela no painel, `markTakeoff`); a cópia que nasce na fileira como rascunho parte dali até a vaga
// (`flyFromTakeoff`), pela Web Animations, só com `translate` e `scale` (o `transform` da carta é do Motion). A soltura do arrasto não marca:
// o fantasma já levou a carta até a fileira. Com movimento reduzido, nada voa.
import { TABLE_MOTION } from '../../model/table-motion.ts';

/** A marca vale só para a carta que nasce logo depois do toque: a que foi ao cemitério não deixa marca velha para depois. */
const FRESH_MS = 1000;

const takeoffs = new Map<string, { rect: DOMRect; at: number }>();

export function markTakeoff(cardId: string | undefined): void {
  if (cardId === undefined) return;
  const el = document.querySelector(`[data-step="cartas"] [data-card-id="${CSS.escape(cardId)}"]`);
  if (el) takeoffs.set(cardId, { rect: el.getBoundingClientRect(), at: performance.now() });
}

export function flyFromTakeoff(cardId: string, el: Element, reduced: boolean): void {
  const takeoff = takeoffs.get(cardId);
  if (!takeoff) return;
  takeoffs.delete(cardId);
  if (reduced || performance.now() - takeoff.at > FRESH_MS || typeof el.animate !== 'function') return;
  const to = el.getBoundingClientRect();
  if (to.width === 0) return;
  const dx = takeoff.rect.left + takeoff.rect.width / 2 - (to.left + to.width / 2);
  const dy = takeoff.rect.top + takeoff.rect.height / 2 - (to.top + to.height / 2);
  const scale = takeoff.rect.width / to.width;
  el.animate(
    [
      { translate: `${dx}px ${dy}px`, scale: String(scale) },
      { translate: '0 0', scale: '1' },
    ],
    { duration: TABLE_MOTION.equipFlightMs, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
  );
}

/** Para os testes: começa sem marca. */
export function resetTakeoffs(): void {
  takeoffs.clear();
}
