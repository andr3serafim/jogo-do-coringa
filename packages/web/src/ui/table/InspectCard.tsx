// A carta grande da inspeção (spec 2026-12-10, parte 4): segurar uma carta aberta a mostra grande, num diálogo modal por cima de tudo (o
// cemitério incluído), até o toque fora, o Esc ou o Fechar. A carta é redesenhada como a do momento da especial (`Moment.tsx`): `size="hand"`,
// sem layout animado e `ghost` (sem `data-card-id`, escondida do leitor de tela, que lê o título), ampliada por `scale`, na aparência do dono.
// O ponteiro sobre ela a gira em 3D (a conta da mão: até 13°) e corre um reflexo de luz translúcido pela face; com movimento reduzido, a carta
// só aparece, parada. O reflexo é um gradiente claro e fraco movido por `translate`: não troca a luminância da tela (fotossensibilidade).
import { useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { Inspectable } from '../../model/inspect.ts';
import { useAnim } from '../anim/context.ts';
import { Card, cardName } from '../cards/Card.tsx';
import { LookZone } from '../cards/LooksProvider.tsx';
import { CancelIcon } from './icons.tsx';
import { HAND_ROLE } from './labels.ts';
import { Modal } from './Modal.tsx';

/** A inclinação máxima (graus), a da mão do jogo. */
const TILT_DEG = 13;
/** Quanto da tela a carta grande ocupa, no máximo: da largura e da altura. */
const FIT = { width: 0.78, height: 0.62 } as const;

/** Onde o ponteiro está no elemento, de -0,5 a 0,5 em cada eixo (o centro sem medida, no jsdom). */
function spot(event: PointerEvent<HTMLElement>): { x: number; y: number } {
  const box = event.currentTarget.getBoundingClientRect();
  const clamp = (value: number) => Math.max(-0.5, Math.min(0.5, value));
  return {
    x: box.width > 0 ? clamp((event.clientX - box.left) / box.width - 0.5) : 0,
    y: box.height > 0 ? clamp((event.clientY - box.top) / box.height - 0.5) : 0,
  };
}

export function InspectCard({ target, onClose }: { target: Inspectable | null; onClose: () => void }) {
  const titleId = useId();
  return (
    // `data-sem-pulo`: o X e o fundo são da inspeção e não mandam jogada; o toque neles não pode ser engolido pelo palco que pula as
    // batidas (inspecionar uma carta do bot no meio da jogada dele é natural).
    <div data-sem-pulo="" className="contents">
      <Modal
        open={target !== null}
        onClose={onClose}
        labelledBy={titleId}
        framed={false}
        closeOnBackdrop
        className="overflow-visible bg-transparent p-6"
      >
        {target ? <Big target={target} titleId={titleId} onClose={onClose} /> : null}
      </Modal>
    </div>
  );
}

function Big({ target, titleId, onClose }: { target: Inspectable; titleId: string; onClose: () => void }) {
  const { reduced } = useAnim();
  const { card, as, owner, inHand } = target;
  const turn = useRef<HTMLDivElement>(null);
  const glare = useRef<HTMLSpanElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  // O fator que leva a carta da mão ao tamanho da tela (o tamanho dela vem do CSS: `--hand-w`/`--hand-h`); sem medida (jsdom), 1.
  // A medida não pode ser só a do primeiro efeito: ele roda antes de o `Modal` chamar `showModal()` (efeito do pai, depois), com o
  // `<dialog>` ainda fechado e a carta sem caixa. Por isso o `ResizeObserver`, que avisa quando ela ganha tamanho (e quando a tela
  // gira). Lê `offsetWidth`/`offsetHeight`, a caixa de layout, que o `scale` já aplicado não muda (o `getBoundingClientRect` mudaria).
  useLayoutEffect(() => {
    const el = face.current;
    if (!el) return;
    const measure = () => {
      const { offsetWidth: width, offsetHeight: height } = el;
      if (width === 0 || height === 0) return;
      setScale(Math.min((window.innerWidth * FIT.width) / width, (window.innerHeight * FIT.height) / height));
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, []);

  const lean = (x: number, y: number) => {
    if (turn.current) turn.current.style.transform = `perspective(600px) rotateX(${(-y * 2 * TILT_DEG).toFixed(1)}deg) rotateY(${(x * 2 * TILT_DEG).toFixed(1)}deg)`;
    if (glare.current) glare.current.style.translate = `${(-x * 60).toFixed(1)}% ${(-y * 60).toFixed(1)}%`;
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (reduced) return;
    const { x, y } = spot(event);
    lean(x, y);
  };
  const onPointerLeave = () => {
    if (reduced) return;
    if (turn.current) turn.current.style.transform = '';
    if (glare.current) glare.current.style.translate = '';
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <h2 id={titleId} className="sr-only">
        {cardName(card, as)}
      </h2>
      <div
        className={reduced ? '' : 'inspecao-entra'}
        style={{ width: `calc(var(--hand-w) * ${scale})`, height: `calc(var(--hand-h) * ${scale})` }}
      >
        <div
          ref={turn}
          data-inspecao-giro=""
          className="grid size-full touch-none place-items-center"
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        >
          <div ref={face} className="relative" style={{ scale: String(scale) }}>
            <LookZone owner={owner}>
              <Card card={card} size="hand" as={as} roleText={inHand && card.kind !== 'NUM' ? HAND_ROLE[card.kind] : undefined} animated={false} ghost />
            </LookZone>
            {reduced ? null : (
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                <span ref={glare} data-inspecao-reflexo="" className="inspecao-reflexo absolute -inset-1/2" />
              </span>
            )}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="grid size-11 place-items-center border-2 border-papel bg-tinta text-papel"
        aria-label="Fechar"
        title="Fechar"
      >
        <CancelIcon className="size-5" />
      </button>
    </div>
  );
}
