// O voo da numérica do Equipar (pedido do autor, 2026-12-15: a carta sumia do painel e surgia na fileira). O toque num destino marca de
// onde a carta sai (o retângulo dela no painel, `markTakeoff`); quando a carta nasce na fileira como rascunho, uma cópia dela voa dali até a
// vaga (`flyFromTakeoff`), pela Web Animations. Desde 2026-12-16 (pedido do autor: "modo voo, como acontece com o oponente") é a curva da
// revelação do oponente (`REVEAL`, `exitCurveFrames`): descola, tomba, arqueia crescendo do tamanho do painel ao da vaga, assenta achatando
// e, no pouso, a carta de verdade aparece e solta a poeira da mesa (`onLanded`). A cópia mora fora dos campos, fixa na tela: a carta animada
// dentro do contêiner que rola mexia na rolagem dele. A carta de verdade fica invisível só durante o voo, e a cópia não leva o id da carta
// (nem o nome: `aria-hidden`). A soltura do arrasto não marca: o fantasma já levou a carta até a fileira. Com movimento reduzido, nada voa.
import { exitCurveFrames } from '../../model/exit-curve.ts';
import { REVEAL } from '../../model/table-motion.ts';

/** A marca vale só para a carta que nasce logo depois do toque: a que foi ao cemitério não deixa marca velha para depois. */
const FRESH_MS = 1000;

/** Do toque ao fim do assentar. */
export const EQUIP_FLIGHT_TOTAL_MS = REVEAL.liftAtMs + REVEAL.flightMs + REVEAL.settleMs;

const takeoffs = new Map<string, { rect: DOMRect; at: number }>();

export function markTakeoff(cardId: string | undefined): void {
  if (cardId === undefined) return;
  const el = document.querySelector(`[data-step="cartas"] [data-card-id="${CSS.escape(cardId)}"]`);
  if (el) takeoffs.set(cardId, { rect: el.getBoundingClientRect(), at: performance.now() });
}

export function flyFromTakeoff(cardId: string, el: HTMLElement, reduced: boolean, onLanded?: () => void): void {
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
  // Do tamanho da vaga, centrada onde a carta estava no painel: a escala de partida a deixa do tamanho de lá (como a revelação do oponente).
  const left = takeoff.rect.left + takeoff.rect.width / 2 - to.width / 2;
  const top = takeoff.rect.top + takeoff.rect.height / 2 - to.height / 2;
  const startScale = takeoff.rect.width / to.width;
  Object.assign(copy.style, {
    position: 'fixed',
    left: `${left}px`,
    top: `${top}px`,
    width: `${to.width}px`,
    height: `${to.height}px`,
    margin: '0',
    zIndex: '60',
    pointerEvents: 'none',
    transform: `scale(${startScale.toFixed(3)})`,
    translate: 'none',
    scale: 'none',
  });
  document.body.append(copy);
  el.style.visibility = 'hidden';
  const dx = to.left - left;
  const dy = to.top - top;
  const { liftAtMs, flightMs, settleMs } = REVEAL;
  const at = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  const flight = copy.animate(exitCurveFrames(dx, dy, 1, startScale), { duration: flightMs, delay: liftAtMs, easing: 'linear', fill: 'forwards' });
  const settle = copy.animate([{ transform: `${at} scale(1.06, 0.9)` }, { transform: `${at} scale(1)` }], {
    duration: settleMs,
    delay: liftAtMs + flightMs,
    easing: 'ease-out',
    fill: 'forwards',
  });
  let done = false;
  const land = () => {
    if (done) return;
    done = true;
    flight.cancel();
    settle.cancel();
    copy.remove();
    el.style.visibility = '';
    if (el.isConnected) onLanded?.();
  };
  settle.onfinish = land;
  settle.oncancel = land;
  // Se a animação não terminar (aba em segundo plano), a carta aparece no fim do tempo do voo mesmo assim.
  window.setTimeout(land, EQUIP_FLIGHT_TOTAL_MS + 100);
}

/** Para os testes: começa sem marca. */
export function resetTakeoffs(): void {
  takeoffs.clear();
}
