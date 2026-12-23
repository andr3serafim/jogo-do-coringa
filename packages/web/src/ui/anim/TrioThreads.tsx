// Os fios de luz da trinca que vale uma Compra extra (regras 20; pedido do autor, 2026-12-22): um fio sobe de cada uma das três cartas, os três se
// unem no alto e o fio único voa até o monte, que acende uma vez. Vêm depois do brilho das cartas (`.brilho-trinca`), e a mesa mede tudo na hora
// em que eles saem, com as cartas já no lugar. Instantes em `model/extra-motion.ts`. Dos dois lados e no replay; nada com movimento reduzido.
import type { GameEvent } from '@coringa/engine';
import { useEffect, useRef, useState } from 'react';
import { extraAt } from '../../model/extra-motion.ts';

export interface TrioThreadsProps {
  event: Extract<GameEvent, { type: 'ExtraDrawEarned' }>;
  /** A duração da batida: encolhe com muitas trincas no mesmo passo (`extraAt`). */
  durationMs: number;
}

interface Point {
  x: number;
  y: number;
}

interface Route {
  /** De cada carta ao encontro. */
  strands: string[];
  /** Do encontro ao monte. */
  joined: string;
  deck: Point;
}

/** O fio: um rastro longo e fraco, o corpo e a ponta clara, todos com a mesma ponta. `length` é a fração do caminho que cada um ocupa. */
const THREAD = [
  { length: 0.5, width: 8, color: 'rgb(245 194 56 / 0.22)' },
  { length: 0.38, width: 3, color: 'rgb(250 210 110 / 0.7)' },
  { length: 0.14, width: 2.2, color: 'rgb(255 248 220 / 1)' },
] as const;
const TAIL = THREAD[0].length;
/** O encontro fica acima da carta mais alta, a esta fração da altura dela, e nunca fora da mesa. */
const LIFT = 1.25;
const EDGE_PX = 14;

const at = ({ x, y }: Point): string => `${x.toFixed(1)} ${y.toFixed(1)}`;

function routeOf(layer: Element, event: TrioThreadsProps['event']): Route | null {
  const stage = layer.closest('[data-palco]');
  const pile = stage?.querySelector('[data-monte] .monte-pilha')?.getBoundingClientRect();
  const boxes = event.cards.flatMap((card) => stage?.querySelector(`[data-card-id="${CSS.escape(card.id)}"]`)?.getBoundingClientRect() ?? []);
  if (!pile || boxes.length === 0) return null;
  const area = layer.getBoundingClientRect();
  const starts = boxes.map((box): Point => ({ x: box.left + box.width / 2 - area.left, y: box.top + box.height * 0.2 - area.top }));
  const lift = Math.max(...boxes.map((box) => box.height)) * LIFT;
  const meet: Point = {
    x: starts.reduce((sum, p) => sum + p.x, 0) / starts.length,
    y: Math.max(EDGE_PX, Math.min(...starts.map((p) => p.y)) - lift),
  };
  const deck: Point = { x: pile.left + pile.width / 2 - area.left, y: pile.top + pile.height / 2 - area.top };
  return {
    strands: starts.map((p) => `M ${at(p)} C ${at({ x: p.x + (p.x - meet.x) * 0.25, y: p.y - lift * 0.7 })}, ${at({ x: meet.x + (p.x - meet.x) * 0.2, y: meet.y + lift * 0.35 })}, ${at(meet)}`),
    joined: `M ${at(meet)} C ${at({ x: meet.x + (deck.x - meet.x) * 0.15, y: Math.max(EDGE_PX, meet.y - lift * 0.45) })}, ${at({ x: deck.x + (meet.x - deck.x) * 0.25, y: (deck.y + meet.y) / 2 })}, ${at(deck)}`,
    deck,
  };
}

export function TrioThreads({ event, durationMs }: TrioThreadsProps) {
  const root = useRef<SVGSVGElement>(null);
  const [route, setRoute] = useState<Route | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setRoute(root.current && routeOf(root.current, event)), extraAt(durationMs).rise);
    return () => window.clearTimeout(timer);
  }, [event, durationMs]);
  useEffect(() => {
    const svg = root.current;
    if (svg === null || route === null) return;
    // A ponta percorre o caminho no tempo do trecho; o rastro ainda escoa depois dela.
    const flow = (selector: string, delay: number, travelMs: number) =>
      [...svg.querySelectorAll<SVGPathElement>(selector)].map((path) => {
        const length = Number(path.dataset.fio);
        return path.animate?.([{ strokeDashoffset: length }, { strokeDashoffset: length - 1 - TAIL }], {
          duration: travelMs * (1 + TAIL),
          delay,
          fill: 'both',
        });
      });
    const times = extraAt(durationMs);
    const meet = times.meet - times.rise;
    const arrive = times.deck - times.rise;
    const moves = [
      ...flow('[data-fio-carta] path', 0, meet),
      ...flow('[data-fio-unido] path', meet, arrive - meet),
      svg.querySelector('[data-fio-monte]')?.animate?.(
        [
          { transform: 'scale(0.3)', opacity: 0 },
          { transform: 'scale(1)', opacity: 1, offset: 0.35 },
          { transform: 'scale(1.35)', opacity: 0 },
        ],
        { duration: times.end - times.deck, delay: arrive, easing: 'ease-out', fill: 'both' },
      ),
    ];
    return () => moves.forEach((move) => move?.cancel());
  }, [route, durationMs]);
  const thread = (d: string) =>
    THREAD.map(({ length, width, color }) => (
      <path key={length} d={d} pathLength={1} data-fio={length} stroke={color} strokeWidth={width} strokeDasharray={`${length} 3`} strokeDashoffset={length} />
    ));
  return (
    <svg ref={root} aria-hidden="true" data-fios-trinca className="pointer-events-none absolute inset-0 z-[52] size-full overflow-hidden" fill="none">
      {route === null ? null : (
        <>
          {route.strands.map((d, i) => (
            <g key={i} data-fio-carta>{thread(d)}</g>
          ))}
          <g data-fio-unido>{thread(route.joined)}</g>
          <defs>
            <radialGradient id="fio-monte-luz">
              <stop offset="0" stopColor="#fff6d2" stopOpacity="0.85" />
              <stop offset="0.45" stopColor="#f5c238" stopOpacity="0.4" />
              <stop offset="1" stopColor="#f5c238" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle data-fio-monte cx={route.deck.x} cy={route.deck.y} r="30" fill="url(#fio-monte-luz)" opacity="0" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
        </>
      )}
    </svg>
  );
}
