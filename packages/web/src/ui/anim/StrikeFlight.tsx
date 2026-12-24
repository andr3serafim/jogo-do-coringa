// A carta que cruza a mesa no golpe e o número grande do dano (spec 2026-12-23-cinco-melhorias §2). A carta é uma cópia da primeira da fileira de
// Ataque, na camada dos efeitos: sai do lugar dela, bate no campo de quem apanha (ou no K que segura o golpe) e volta. A de onde ela saiu fica
// escondida enquanto a cópia voa: a que vai ao cemitério já é uma cópia parada no lugar (`Leaving.tsx`); a que fica (a Defesa vazia) é a de
// verdade. No fim, no pulo e no `state` seguinte a cópia sai e a escondida reaparece. O número nasce no contato, ao lado da carta.
//
// Os dois moram por cima da mesa, e não dentro do campo: no celular os campos rolam por dentro, e o campo atingido pode estar cortado ou fora
// da janela. O golpe mira a parte à vista dele; sem parte que preste, o retrato de quem apanha, que está sempre à vista.
//
// Só `transform` e opacidade, pelo navegador (Web Animations); os instantes são do modelo. Com movimento reduzido nada voa (o `Stage` não passa
// o `strike`), e o número só aparece e some.
import type { PlayerId } from '@coringa/engine';
import { useEffect, useRef } from 'react';
import { strikeFrames, type Strike } from '../../model/strike.ts';
import { asCopy, realCard } from './Leaving.tsx';
import { useFxLayer } from './FxLayer.tsx';

/** O número do golpe. No golpe final, ele nasce no contato e fica parado, grande, enquanto a cena congela (`frozenMs`). */
export interface StrikeNumber {
  /** O `id` do golpe: o número recomeça a cada um. */
  id: number;
  defender: PlayerId;
  amount: number;
  startMs: number;
  frozenMs: number;
  durationMs: number;
}

/** O tamanho da carta no contato: até esta escala, e até esta parte da altura à vista do campo. */
const MAX_SCALE = 2.1;
const CARD_PART = 0.62;
/** Menos altura à vista do que isto (px), e o golpe vai ao retrato. */
const MIN_SIGHT = 96;
/** Abaixo desta largura (px), o campo é o do celular: a carta bate mais à esquerda e o número é menor, para os dois caberem antes dos totais. */
const NARROW = 700;
/** A folga entre a carta e o número, e entre o número e os totais (px). */
const GAP = 8;
/** Quanto o número ocupa do lugar que tem no campo: o que caberia ali era grande demais na tela (pedido do autor, 2026-12-23). */
const NUMBER_PART = 0.7;
/** O número no retrato (px): perto do tamanho do pequeno, que mora ali nos outros danos. */
const PORTRAIT_NUMBER = 30;

/** Onde o golpe bate, em px da janela. */
interface Aim {
  x: number;
  y: number;
  /** A altura livre ali. */
  height: number;
  /** O número: o tamanho da letra, o meio dele na vertical, os limites dos lados e em qual deles encosta. */
  number: { size: number; y: number; left: number; right: number; end: boolean };
}

function aimAt(stage: HTMLElement, defender: PlayerId, me: PlayerId): Aim | null {
  const field = stage.querySelector(`[data-campo="${defender}"]`);
  if (field === null) return null;
  const box = field.getBoundingClientRect();
  const port = field.closest('[data-campos]')?.getBoundingClientRect() ?? box;
  const top = Math.max(box.top, port.top);
  const height = Math.min(box.bottom, port.bottom) - top;
  const portrait = height < Math.min(MIN_SIGHT, box.height) ? stage.querySelector(`[data-retrato="${defender === me ? 'voce' : 'oponente'}"]`)?.getBoundingClientRect() : undefined;
  if (portrait) {
    const end = defender !== me;
    const edge = stage.getBoundingClientRect();
    return {
      x: portrait.left + portrait.width / 2,
      y: portrait.top + portrait.height / 2,
      height: portrait.height,
      number: { size: PORTRAIT_NUMBER, y: portrait.bottom + PORTRAIT_NUMBER * 0.7, left: end ? edge.left + GAP : portrait.left, right: end ? portrait.right : edge.right - GAP, end },
    };
  }
  const narrow = box.width < NARROW;
  const x = box.left + box.width * (narrow ? 0.3 : 0.36);
  const y = top + height * 0.56;
  const totals = [...field.querySelectorAll('[data-selo-total]')].map((seal) => seal.getBoundingClientRect().left);
  return { x, y, height, number: { size: Math.min(box.height * (narrow ? 0.27 : 0.42), height * 0.5), y, left: x, right: Math.min(box.right, ...totals) - 2 * GAP, end: false } };
}

const scaleAt = (aim: Aim, cardHeight: number): number => Math.max(1, Math.min(MAX_SCALE, (aim.height * CARD_PART) / Math.max(1, cardHeight)));

/** A carta que está na mesa agora: a cópia parada da que vai sair, ou a de verdade. */
const onTable = (layer: HTMLElement, stage: HTMLElement, id: string): HTMLElement | null =>
  layer.querySelector<HTMLElement>(`[data-saindo-id="${CSS.escape(id)}"]`) ?? realCard(stage, id);

export interface StrikeFlightProps {
  strike: Strike | null;
  number: StrikeNumber | null;
  me: PlayerId;
  reduced: boolean;
}

export function StrikeFlight({ strike, number, me, reduced }: StrikeFlightProps) {
  const fx = useFxLayer();
  useEffect(() => {
    const layer = fx.layer();
    const stage = layer?.parentElement;
    if (strike === null || layer === null || !stage) return;
    const card = onTable(layer, stage, strike.card.id);
    const aim = aimAt(stage, strike.defender, me);
    if (card === null || aim === null) return;
    const from = card.getBoundingClientRect();
    const scale = scaleAt(aim, from.height);
    const king = strike.guard === null ? null : kingInSight(layer, stage, strike.guard);
    // No K, a borda da carta chega até ele, do lado com espaço (no celular a Guarda fica no canto esquerdo).
    const reach = from.width * scale * 0.3;
    const to = king ? { x: king.left - 3 * reach > stage.getBoundingClientRect().left ? king.left - reach : king.right + reach, y: king.top + king.height / 2 } : aim;
    const copy = asCopy(card.cloneNode(true) as HTMLElement, strike.card.id, from, layer.getBoundingClientRect(), 'golpeando');
    // A seta de "sai primeiro" é da fila, não da carta.
    copy.querySelectorAll('[data-frente]').forEach((arrow) => arrow.remove());
    layer.appendChild(copy);
    card.setAttribute('data-golpeando-escondida', '');
    const flight = copy.animate?.(strikeFrames(strike, to.x - (from.left + from.width / 2), to.y - (from.top + from.height / 2), scale), {
      duration: strike.endMs,
      fill: 'both',
    });
    const land = () => {
      flight?.cancel();
      copy.remove();
      card.removeAttribute('data-golpeando-escondida');
    };
    const timer = window.setTimeout(land, strike.endMs);
    return () => {
      window.clearTimeout(timer);
      land();
    };
  }, [strike, fx, me]);
  if (number === null) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[41] overflow-hidden">
      <BigNumber key={number.id} number={number} card={strike?.card.id ?? null} me={me} reduced={reduced} />
    </div>
  );
}

/** O K na Guarda, se está inteiro à vista; escondido pela rolagem dos campos, a carta bate no campo. */
function kingInSight(layer: HTMLElement, stage: HTMLElement, id: string): DOMRect | null {
  const king = onTable(layer, stage, id)?.getBoundingClientRect() ?? null;
  const port = stage.querySelector('[data-campos]')?.getBoundingClientRect();
  return king && port && (king.top < port.top || king.bottom > port.bottom) ? null : king;
}

/** Entra carimbado no contato, assenta, e some subindo no fim da batida. Um número largo encolhe para caber entre a carta e os totais. */
function BigNumber({ number, card, me, reduced }: { number: StrikeNumber; card: string | null; me: PlayerId; reduced: boolean }) {
  const fx = useFxLayer();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    const layer = fx.layer();
    const stage = layer?.parentElement;
    const aim = stage ? aimAt(stage, number.defender, me) : null;
    if (el === null || layer === null || !stage || aim === null) return;
    const from = card === null ? undefined : onTable(layer, stage, card)?.getBoundingClientRect();
    const spot = aim.number;
    const onField = spot.left === aim.x;
    // No campo, ao lado da carta parada; no retrato, embaixo dele.
    const left = onField && from ? aim.x + (from.width * scaleAt(aim, from.height)) / 2 + 2 * GAP : spot.left;
    el.style.fontSize = `${spot.size}px`;
    const size = spot.size * Math.min(1, (spot.right - left) / Math.max(1, el.offsetWidth)) * (onField ? NUMBER_PART : 1);
    el.style.fontSize = `${size}px`;
    const origin = layer.getBoundingClientRect();
    el.style.left = `${(spot.end ? spot.right - el.offsetWidth : left) - origin.left}px`;
    el.style.top = `${spot.y - el.offsetHeight / 2 - origin.top}px`;
    // No canto do retrato, o carimbo cresce para dentro da tela.
    if (!onField) el.style.transformOrigin = spot.end ? '100% 0' : '0 0';
    const { startMs, frozenMs, durationMs } = number;
    const animation = el.animate?.(numberFrames(frozenMs, durationMs, reduced), { duration: durationMs, delay: startMs, easing: 'linear', fill: 'both' });
    return () => animation?.cancel();
    // Uma vez por golpe (a `key`): o lugar é o do começo da batida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span ref={ref} data-dano data-dano-golpe={number.defender} className="numero-golpe">
      −{number.amount}
    </span>
  );
}

function numberFrames(frozenMs: number, durationMs: number, reduced: boolean): Keyframe[] {
  if (reduced) return [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }];
  const at = (ms: number): number => Math.min(1, ms / durationMs);
  const tilt = 'rotate(-4deg)';
  const stamp = `scale(${frozenMs > 0 ? 1.25 : 1.9}) rotate(-9deg)`;
  return [
    // Apagado até o contato: o primeiro quadro vale durante a espera.
    { opacity: 0, transform: stamp, offset: 0 },
    { opacity: 1, transform: stamp, offset: 0.01 },
    ...(frozenMs > 0 ? [{ opacity: 1, transform: stamp, offset: at(frozenMs) }] : []),
    { opacity: 1, transform: `scale(0.94) ${tilt}`, offset: at(frozenMs + 60) },
    { opacity: 1, transform: `scale(1) ${tilt}`, offset: at(frozenMs + 110) },
    { opacity: 1, transform: `scale(1) ${tilt}`, offset: 0.78 },
    { opacity: 0, transform: `translateY(-18px) ${tilt}`, offset: 1 },
  ];
}
