// A entrega do Slot da Sorte (spec `2026-12-16-slot-da-sorte-design.md`, "Numérica" e "Especial"): a numérica vira energia, e o "+X" voa ao
// selo do prêmio, no centro do campo do dono (o retido já ocupa o lugar dele, `RowBonus`); a especial voa à zona de uso (os Bônus, a Guarda) ou de volta ao cemitério. O alvo é medido na mesa na
// hora da entrega (a cortina já desceu). A escolha do Ás e do Selvagem não voa: a carta fica no centro, e a fase de decisão abre depois.
// Só `translate`, `scale` e `opacity`, pelo navegador (Web Animations), a partir de quanto da entrega já passou (`elapsedMs`: o pular
// pode chegar no meio dela).
import type { Card as EngineCard, PlayerId, RowName } from '@coringa/engine';
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { rowKey, type SlotDelivery as SlotDeliveryKind } from '../../model/effects.ts';
import { SLOT_SCENE } from '../../model/slot-motion.ts';
import type { ScenePoint, SceneRect } from '../anim/scene-box.ts';
import { Card } from '../cards/Card.tsx';

/**
 * Onde a carta (ou o número) pousa: os seletores do alvo na mesa, do mais exato ao de reserva; nenhum na escolha (sem voo). O número
 * pousa no selo do prêmio (`cardId`); sem ele à vista, nos selos de bônus da fileira e, por fim, no total dela.
 */
export function slotTargetSelectors(delivery: SlotDeliveryKind, player: PlayerId, row: RowName, cardId: string): string[] {
  switch (delivery) {
    case 'ROW':
      return [
        `[data-campo="${player}"] [data-premio-id="${CSS.escape(cardId)}"]`,
        `[data-selos="${rowKey(player, row)}"]`,
        `[data-fileira="${rowKey(player, row)}"] [data-selo-total]`,
      ];
    case 'ATK_BUFFS':
      return [`[data-campo="${player}"] [data-poder="J"]`];
    case 'DEF_BUFFS':
      return [`[data-campo="${player}"] [data-poder="Q"]`];
    case 'GUARD':
      return [`[data-campo="${player}"] [data-poder="K"]`];
    case 'GRAVEYARD':
      return ['[data-cemiterio]'];
    case 'CHOICE':
      return [];
  }
}

/** Mede o alvo dentro do palco; `null` na escolha ou sem ele na mesa. */
export function measureSlotTarget(palco: HTMLElement | null, delivery: SlotDeliveryKind, player: PlayerId, row: RowName, cardId: string): SceneRect | null {
  const selectors = slotTargetSelectors(delivery, player, row, cardId);
  const el = selectors.map((selector) => palco?.querySelector(selector) ?? null).find((found) => found !== null) ?? null;
  if (!palco || !el) return null;
  const origin = palco.getBoundingClientRect();
  const rect = el.getBoundingClientRect();
  return { x: rect.left - origin.left, y: rect.top - origin.top, w: rect.width, h: rect.height };
}

export interface SlotDeliveryProps {
  delivery: SlotDeliveryKind;
  /** O alvo medido na mesa; sem ele, a peça só some no lugar. */
  target: SceneRect | null;
  /** De onde sai (o centro da carta revelada) e o tamanho dela. */
  from: ScenePoint;
  cardW: number;
  card: EngineCard;
  /** Quanto dura o voo, e quanto dele já passou. */
  durationMs: number;
  elapsedMs: number;
}

const px = (n: number) => `${Math.round(n * 10) / 10}px`;

export function SlotDelivery({ delivery, target, from, cardW, card, durationMs, elapsedMs }: SlotDeliveryProps) {
  const piece = useRef<HTMLDivElement>(null);
  const trail = useRef<Array<HTMLSpanElement | null>>([]);
  const to = target ? { x: target.x + target.w / 2, y: target.y + target.h / 2 } : from;
  const numeric = delivery === 'ROW' && card.kind === 'NUM';
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // O voo em arco: sobe um pouco no meio do caminho.
  const lift = -Math.min(80, Math.abs(dx) * 0.25 + 30);
  // A carta encolhe ao tamanho do alvo; o número, ao do selo.
  const endScale = numeric ? 0.7 : target ? Math.max(0.3, Math.min(0.8, target.h / (cardW / 0.72))) : 0.6;

  useLayoutEffect(() => {
    const frames: Keyframe[] = [
      { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
      { transform: `translate(${px(dx / 2)}, ${px(dy / 2 + lift)}) scale(${numeric ? 1.25 : 1.05})`, opacity: 1, offset: 0.45 },
      { transform: `translate(${px(dx)}, ${px(dy)}) scale(${endScale})`, opacity: target ? 1 : 0, offset: 0.9 },
      // O número some no selo (que aparece na mesa); a carta fica no lugar até a cena acabar, e a batida dela assenta sem voo.
      { transform: `translate(${px(dx)}, ${px(dy)}) scale(${endScale})`, opacity: numeric || !target ? 0 : 1 },
    ];
    const start = (el: Element | null | undefined, delay: number) => {
      const motion = el?.animate?.(frames, { duration: durationMs, delay, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both' });
      if (motion) motion.currentTime = elapsedMs;
      return motion;
    };
    const motions = [start(piece.current, 0), ...trail.current.map((el, i) => start(el, (i + 1) * SLOT_SCENE.trailStaggerMs))];
    return () => motions.forEach((motion) => motion?.cancel());
    // A entrega anima uma vez, do lugar e do alvo da montagem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (delivery === 'CHOICE') return null;
  const style = {
    left: px(from.x),
    top: px(from.y),
    '--origem-x': px(from.x),
    '--origem-y': px(from.y),
    '--alvo-x': px(to.x),
    '--alvo-y': px(to.y),
  } as CSSProperties;
  return (
    <div data-slot-voo="" data-slot-alvo={delivery} className="pointer-events-none absolute" style={style}>
      {numeric ? (
        <>
          {/* A cauda da energia: cópias do brilho, cada vez mais fracas, um pouco atrás. */}
          {[0.45, 0.25, 0.12].map((opacity, i) => (
            <span key={opacity} className="slot-energia-cauda absolute" style={{ opacity }}>
              <span
                ref={(el) => {
                  trail.current[i] = el;
                }}
                className="slot-energia block"
              />
            </span>
          ))}
          <div ref={piece} className="absolute">
            <span className="slot-energia absolute" />
            <span className="slot-numero absolute font-texto font-extrabold leading-none tabular-nums">+{card.value}</span>
          </div>
        </>
      ) : (
        <div ref={piece} className="absolute" style={{ width: px(cardW), height: px(cardW / 0.72), translate: '-50% -50%' }}>
          <Card card={card} size="field" animated={false} ghost />
        </div>
      )}
    </div>
  );
}
