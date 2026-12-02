// A inclinação das coisas do menu que respondem ao ponteiro (as mini cartas do Início e o emblema do Coringa): sob o mouse, inclina em 3D
// com a conta da mão do jogo (`Hand.tsx`: até 13°); no toque, sobe 8 px e inclina para o lado do dedo. A inclinação é escrita direto no
// estilo do invólucro (`ref`), sem redesenhar a cada movimento. Com movimento reduzido, nada disso.
import { useRef, type PointerEvent } from 'react';
import { useMenuMotion } from './menu-theme.tsx';

/** A inclinação máxima sob o mouse e, no toque, para o lado do dedo (graus); quanto a coisa tocada sobe (px). Os da mão do jogo. */
const TILT_MOUSE_DEG = 13;
const TILT_TOUCH_DEG = 6;
const TOUCH_LIFT_PX = 8;

/** Onde o ponteiro está no elemento, de -0,5 a 0,5 em cada eixo (o centro sem medida, no jsdom). */
function pointerSpot(event: PointerEvent<HTMLElement>): { x: number; y: number } {
  const box = event.currentTarget.getBoundingClientRect();
  const clamp = (value: number) => Math.max(-0.5, Math.min(0.5, value));
  return {
    x: box.width > 0 ? clamp((event.clientX - box.left) / box.width - 0.5) : 0,
    y: box.height > 0 ? clamp((event.clientY - box.top) / box.height - 0.5) : 0,
  };
}

export interface MenuTiltOptions {
  /** A sombra de tinta que acompanha a inclinação. O emblema já tem a dele no desenho e fica sem. */
  shadow: boolean;
}

/** O `ref` do invólucro que inclina e os eventos de ponteiro do elemento que o escuta (o invólucro ou o link que o contém). */
export function useMenuTilt<T extends HTMLElement>({ shadow }: MenuTiltOptions) {
  const tilt = useRef<HTMLSpanElement>(null);
  const { reduced } = useMenuMotion();
  const lean = (transform: string, filter: string) => {
    if (!tilt.current) return;
    tilt.current.style.transform = transform;
    tilt.current.style.filter = shadow ? filter : '';
  };
  const onPointerMove = (event: PointerEvent<T>) => {
    if (reduced || event.pointerType !== 'mouse') return;
    const { x, y } = pointerSpot(event);
    lean(
      `perspective(600px) rotateX(${(-y * 2 * TILT_MOUSE_DEG).toFixed(1)}deg) rotateY(${(x * 2 * TILT_MOUSE_DEG).toFixed(1)}deg)`,
      `drop-shadow(${(-x * 8).toFixed(1)}px ${(4 - y * 6).toFixed(1)}px 0 color-mix(in oklab, var(--color-tinta) 35%, transparent))`,
    );
  };
  const onPointerDown = (event: PointerEvent<T>) => {
    if (reduced || event.pointerType !== 'touch') return;
    const { x } = pointerSpot(event);
    lean(
      `translateY(-${TOUCH_LIFT_PX}px) perspective(600px) rotateY(${(x * 2 * TILT_TOUCH_DEG).toFixed(1)}deg)`,
      'drop-shadow(0 6px 0 color-mix(in oklab, var(--color-tinta) 30%, transparent))',
    );
  };
  const onPointerEnd = (event: PointerEvent<T>) => {
    if (event.pointerType === 'touch' || event.type === 'pointerleave') lean('', '');
  };
  return {
    tilt,
    handlers: {
      onPointerMove,
      onPointerLeave: onPointerEnd,
      onPointerDown,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
    },
  };
}
