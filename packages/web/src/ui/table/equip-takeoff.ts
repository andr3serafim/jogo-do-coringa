// O voo da numérica do Equipar (pedido do autor, 2026-12-15: a carta sumia do painel e surgia na fileira). O toque num destino marca de
// onde a carta sai (o retângulo dela no painel, `markTakeoff`); quando a carta nasce na fileira como rascunho, uma cópia dela voa dali até a
// vaga (`flyFromTakeoff`), pela Web Animations, só com `translate` e `scale`. A cópia mora fora dos campos, fixa na tela: a carta animada
// dentro do contêiner que rola mexia na rolagem dele. A carta de verdade fica invisível só durante o voo, e a cópia não leva o id da carta
// (nem o nome: `aria-hidden`). A soltura do arrasto não marca: o fantasma já levou a carta até a fileira. Com movimento reduzido, nada voa.
import { TABLE_MOTION } from '../../model/table-motion.ts';

/** A marca vale só para a carta que nasce logo depois do toque: a que foi ao cemitério não deixa marca velha para depois. */
const FRESH_MS = 1000;

const takeoffs = new Map<string, { rect: DOMRect; at: number }>();

export function markTakeoff(cardId: string | undefined): void {
  if (cardId === undefined) return;
  const el = document.querySelector(`[data-step="cartas"] [data-card-id="${CSS.escape(cardId)}"]`);
  if (el) takeoffs.set(cardId, { rect: el.getBoundingClientRect(), at: performance.now() });
}

export function flyFromTakeoff(cardId: string, el: HTMLElement, reduced: boolean): void {
  const takeoff = takeoffs.get(cardId);
  if (!takeoff) return;
  takeoffs.delete(cardId);
  if (reduced || performance.now() - takeoff.at > FRESH_MS) return;
  const to = el.getBoundingClientRect();
  if (to.width === 0) return;
  const copy = el.cloneNode(true) as HTMLElement;
  if (typeof copy.animate !== 'function') return;
  for (const marked of [copy, ...copy.querySelectorAll('[data-card-id], [id]')]) {
    marked.removeAttribute('data-card-id');
    marked.removeAttribute('id');
  }
  copy.setAttribute('aria-hidden', 'true');
  copy.setAttribute('data-voo-equipar', '');
  Object.assign(copy.style, {
    position: 'fixed',
    left: `${to.left}px`,
    top: `${to.top}px`,
    width: `${to.width}px`,
    height: `${to.height}px`,
    margin: '0',
    zIndex: '60',
    pointerEvents: 'none',
    transform: 'none',
  });
  document.body.append(copy);
  el.style.visibility = 'hidden';
  const dx = takeoff.rect.left + takeoff.rect.width / 2 - (to.left + to.width / 2);
  const dy = takeoff.rect.top + takeoff.rect.height / 2 - (to.top + to.height / 2);
  const flight = copy.animate(
    [
      { translate: `${dx}px ${dy}px`, scale: String(takeoff.rect.width / to.width) },
      { translate: '0 0', scale: '1' },
    ],
    { duration: TABLE_MOTION.equipFlightMs, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
  );
  let done = false;
  const land = () => {
    if (done) return;
    done = true;
    copy.remove();
    el.style.visibility = '';
  };
  flight.onfinish = land;
  flight.oncancel = land;
  // Se a animação não terminar (aba em segundo plano), a carta aparece no fim do tempo do voo mesmo assim.
  window.setTimeout(land, TABLE_MOTION.equipFlightMs + 100);
}

/** Para os testes: começa sem marca. */
export function resetTakeoffs(): void {
  takeoffs.clear();
}
