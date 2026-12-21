// A moldura do Slot da Sorte (spec `2026-12-16-slot-da-sorte-design.md`, "Web › Visual"): um relicário em arco, de pedra escura com a
// cantaria aparente, emoldurado em ouro envelhecido, com runas gravadas na volta do arco, quatro velas na soleira e doze brasas pela
// moldura. A luz forte vem de baixo (as velas), e o resto fica no escuro: a figura é o arco e a janela do rolo, uma família de cor só (o
// ouro sobre a pedra). Desenho original, em SVG e CSS, sem imagem.
//
// As velas (`[data-slot-vela]`) e as brasas (`[data-slot-luz]`) são elementos pequenos que só mudam de opacidade, e só acendem: a cena diz
// quantas já acenderam (`lit`, na ordem de `lightOnAt`, primeiro as velas), uma por vez no passo global de `SLOT_LIGHTS.stepMs`; ficam acesas
// até a moldura inteira fechar (a opacidade da moldura, nunca a de cada uma). A cadência chega ao CSS por `--slot-passo`. Com movimento
// reduzido, nada acende: as velas ficam desenhadas acesas e paradas, e as brasas apagadas.
import { useId, type CSSProperties, type ReactNode, type Ref } from 'react';
import { SLOT_LIGHTS } from '../../model/slot-motion.ts';

/** O quadro do desenho, em unidades: a moldura escala para a altura medida. */
export const FRAME_W = 260;
export const FRAME_H = 360;
/** O centro do arco e os raios da volta de pedra (de fora) e do ouro (de dentro). */
const ARCH = { cx: 130, cy: 128, outer: 120, gold: 104 };
const BASE = 352;
const SILL = 322;
/** A janela do rolo, em unidades do quadro. */
export const WINDOW = { x: 78, y: 98, w: 104, h: 208 } as const;
/** A largura da carta no rolo, em unidades (as frações de cima e de baixo ficam em volta dela). */
export const REEL_CARD_W = 88;

const f = (n: number) => n.toFixed(1);
const archPoint = (r: number, deg: number) => [ARCH.cx + r * Math.cos((deg * Math.PI) / 180), ARCH.cy - r * Math.sin((deg * Math.PI) / 180)] as const;
/** O arco fechado de raio `r`, de `bottom` a `bottom`. */
const archPath = (r: number, bottom: number) =>
  `M${f(ARCH.cx - r)} ${bottom} V${ARCH.cy} A${r} ${r} 0 0 1 ${f(ARCH.cx + r)} ${ARCH.cy} V${bottom} Z`;

/** As brasas: subindo pelo batente da esquerda, por cima do arco e descendo pelo da direita. */
const LIGHT_POINTS: ReadonlyArray<readonly [number, number]> = [
  [ARCH.cx - ARCH.gold, 292],
  [ARCH.cx - ARCH.gold, 236],
  [ARCH.cx - ARCH.gold, 180],
  ...[156, 128, 103, 77, 52, 24].map((deg) => archPoint(ARCH.gold, deg)),
  [ARCH.cx + ARCH.gold, 180],
  [ARCH.cx + ARCH.gold, 236],
  [ARCH.cx + ARCH.gold, 292],
];

/** As velas na soleira: duas de cada lado da janela, a de fora mais alta. */
const CANDLES: ReadonlyArray<{ x: number; h: number }> = [
  { x: 40, h: 30 },
  { x: 60, h: 20 },
  { x: 200, h: 20 },
  { x: 220, h: 30 },
];

/**
 * As runas: riscos retos, como entalhe em pedra, num alfabeto inventado aqui (nada de escrita existente). Cada uma é um caminho numa caixa
 * de 8 × 10, com a haste no meio.
 */
const GLYPHS = [
  'M4 0V10M4 2L7 5M4 5L1 8',
  'M2 0V10M2 3L6 0M2 6L6 3',
  'M4 0V10M1 3L7 3M1 7L4 10',
  'M1 0L4 4L7 0M4 4V10',
  'M4 0V10M1 2L4 5L7 2',
  'M1 0V10M1 5L7 0M1 5L7 10',
  'M4 0L1 5L4 10L7 5Z',
  'M2 0V10M6 0V10M2 5L6 5',
];

/** As runas da volta do arco, em ordem, e as do anel atrás da janela (que gira na especial). */
const ARCH_RUNES = Array.from({ length: 13 }, (_, i) => {
  const deg = 172 - i * 13.67;
  const [x, y] = archPoint((ARCH.outer + ARCH.gold) / 2, deg);
  return { x, y, rot: 90 - deg, glyph: GLYPHS[i % GLYPHS.length]! };
});
export const RING = { cx: ARCH.cx, cy: WINDOW.y + WINDOW.h / 2, r: 96 } as const;
const RING_RUNES = Array.from({ length: 16 }, (_, i) => {
  const deg = (i * 360) / 16;
  const rad = (deg * Math.PI) / 180;
  return { x: RING.cx + RING.r * Math.sin(rad), y: RING.cy - RING.r * Math.cos(rad), rot: deg, glyph: GLYPHS[(i * 3) % GLYPHS.length]! };
});

/** As juntas da cantaria: as aduelas do arco e as fiadas dos batentes. */
const VOUSSOIRS = Array.from({ length: 11 }, (_, i) => {
  const deg = 180 - (i + 0.5) * (180 / 11);
  const [x1, y1] = archPoint(ARCH.gold + 2, deg);
  const [x2, y2] = archPoint(ARCH.outer, deg);
  return `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
});
const COURSES = [158, 196, 234, 272, 308].flatMap((y) => [`M10 ${y}H${ARCH.cx - ARCH.gold - 2}`, `M${ARCH.cx + ARCH.gold + 2} ${y}H250`]);

export interface SlotFrameProps {
  /** Quantas velas e brasas já acenderam, somadas (as velas primeiro). */
  lit: number;
  reduced: boolean;
  /** A moldura está aberta: da abertura do portal até ela começar a fechar. */
  open: boolean;
  /** A moldura treme (a trava): só `translate`, escrito pela cena. */
  shaking: boolean;
  /** O título da cena, na placa do alto. */
  title: string;
  frameRef: Ref<HTMLDivElement>;
  ringRef: Ref<SVGGElement>;
  style: CSSProperties;
  /** O que fica atrás da janela, recortado pela moldura: os raios, a explosão da especial. */
  behind: ReactNode;
  /** A janela do rolo e o carimbo. */
  children: ReactNode;
}

export function SlotFrame({ lit, reduced, open, shaking, title, frameRef, ringRef, style, behind, children }: SlotFrameProps) {
  const id = useId().replace(/:/g, '');
  const stone = `${id}-pedra`;
  const gold = `${id}-ouro`;
  const well = `${id}-poco`;
  const flame = `${id}-chama`;
  const halo = `${id}-halo`;
  const ember = `${id}-brasa`;
  return (
    <div
      ref={frameRef}
      data-slot-moldura=""
      data-aberta={open ? '' : undefined}
      data-slot-tremor={shaking ? '' : undefined}
      className="slot-moldura absolute"
      style={style}
    >
      <svg viewBox={`0 0 ${FRAME_W} ${FRAME_H}`} aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
        <defs>
          <linearGradient id={stone} x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0" stopColor="#36303c" />
            <stop offset="0.55" stopColor="#221e27" />
            <stop offset="1" stopColor="#141117" />
          </linearGradient>
          <linearGradient id={gold} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f1d38e" />
            <stop offset="0.35" stopColor="#c49a52" />
            <stop offset="0.7" stopColor="#8a6633" />
            <stop offset="1" stopColor="#d9b46a" />
          </linearGradient>
          {/* O poço atrás da janela: escuro, com a luz quente das velas subindo de baixo. */}
          <radialGradient id={well} cx="0.5" cy="0.96" r="0.75">
            <stop offset="0" stopColor="#a8742f" stopOpacity="0.55" />
            <stop offset="0.35" stopColor="#4a2f1c" stopOpacity="0.45" />
            <stop offset="1" stopColor="#0d0b10" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={flame} cx="0.5" cy="0.72" r="0.6">
            <stop offset="0" stopColor="#fffbe8" />
            <stop offset="0.35" stopColor="#ffe08a" />
            <stop offset="0.8" stopColor="#f5a238" />
            <stop offset="1" stopColor="#b8521c" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={halo}>
            <stop offset="0" stopColor="#ffd77a" stopOpacity="0.55" />
            <stop offset="0.45" stopColor="#f5c238" stopOpacity="0.18" />
            <stop offset="1" stopColor="#f5c238" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={ember}>
            <stop offset="0" stopColor="#fff4cf" />
            <stop offset="0.3" stopColor="#ffd36b" />
            <stop offset="0.65" stopColor="#f5c238" stopOpacity="0.35" />
            <stop offset="1" stopColor="#f5c238" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* A pedra: o arco inteiro, a sombra dura de tinta e a cantaria. */}
        <path d={archPath(ARCH.outer, BASE)} transform="translate(5 6)" fill="#0b090c" opacity="0.7" />
        <path d={archPath(ARCH.outer, BASE)} fill={`url(#${stone})`} stroke="#0b090c" strokeWidth="2.5" />
        <path d={archPath(ARCH.gold - 2, SILL)} fill="#0e0c12" />
        <path d={archPath(ARCH.gold - 2, SILL)} fill={`url(#${well})`} />
        <g stroke="#0b090c" strokeWidth="1.2" opacity="0.75">
          {VOUSSOIRS.map((d) => (
            <path key={d} d={d} />
          ))}
          {COURSES.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        {/* O fio de luz na aresta de cima de cada pedra: a pedra tem volume, sem textura. */}
        <path d={`M${ARCH.cx - ARCH.outer + 2} ${BASE - 2}V${ARCH.cy}A${ARCH.outer - 2} ${ARCH.outer - 2} 0 0 1 ${ARCH.cx} ${ARCH.cy - ARCH.outer + 2}`} fill="none" stroke="#5a5262" strokeWidth="1.5" opacity="0.6" />
        {/* As runas da volta do arco, entalhadas: o sulco escuro e o ouro gasto por cima. */}
        {ARCH_RUNES.map(({ x, y, rot, glyph }) => (
          <g key={`${x}-${y}`} transform={`translate(${f(x)} ${f(y)}) rotate(${f(rot)}) translate(-4 -5)`} fill="none" strokeLinecap="square">
            <path d={glyph} stroke="#0b090c" strokeWidth="2.2" transform="translate(0.6 0.8)" />
            <path d={glyph} stroke="#c9a45c" strokeWidth="1.3" opacity="0.8" />
          </g>
        ))}
        {/* O ouro: a moldura de dentro, larga, com o filete claro e a sombra. */}
        <path d={archPath(ARCH.gold, SILL)} fill="none" stroke="#3a2a14" strokeWidth="9" />
        <path d={archPath(ARCH.gold, SILL)} fill="none" stroke={`url(#${gold})`} strokeWidth="6" />
        <path d={archPath(ARCH.gold - 2.2, SILL)} fill="none" stroke="#fff1c4" strokeWidth="0.8" opacity="0.55" />
        {/* A soleira: pedra com o friso de ouro em cima. */}
        <rect x="14" y={SILL} width="232" height={BASE - SILL} fill="#1a161e" stroke="#0b090c" strokeWidth="2" />
        <rect x="14" y={SILL} width="232" height="5" fill={`url(#${gold})`} />
        <path d={`M14 ${SILL + 15}H246`} stroke="#0b090c" strokeWidth="1" opacity="0.7" />
        {/* O fecho do arco: o medalhão de ouro com a estrela de quatro pontas da sorte. */}
        <circle cx={ARCH.cx} cy={ARCH.cy - ARCH.outer + 8} r="15" fill="#2a2018" stroke={`url(#${gold})`} strokeWidth="4" />
        <path
          d={`M${ARCH.cx} ${ARCH.cy - ARCH.outer - 2}L${ARCH.cx + 3} ${ARCH.cy - ARCH.outer + 5}L${ARCH.cx + 10} ${ARCH.cy - ARCH.outer + 8}L${ARCH.cx + 3} ${ARCH.cy - ARCH.outer + 11}L${ARCH.cx} ${ARCH.cy - ARCH.outer + 18}L${ARCH.cx - 3} ${ARCH.cy - ARCH.outer + 11}L${ARCH.cx - 10} ${ARCH.cy - ARCH.outer + 8}L${ARCH.cx - 3} ${ARCH.cy - ARCH.outer + 5}Z`}
          fill="#f1d38e"
        />
        {/* As velas: o corpo de cera e o pavio (sempre), a chama e o halo (quando acendem). */}
        {CANDLES.map(({ x, h }) => (
          <g key={x}>
            <rect x={x - 5} y={SILL - h} width="10" height={h} rx="1.5" fill="#e9dcbc" stroke="#0b090c" strokeWidth="1.2" />
            <rect x={x + 1} y={SILL - h + 1} width="3" height={h - 2} fill="#b9a982" opacity="0.6" />
            <path d={`M${x} ${SILL - h}v-3`} stroke="#2a2018" strokeWidth="1.2" />
          </g>
        ))}
      </svg>
      {/* O que fica atrás da janela, recortado pelo arco: nada passa da moldura. */}
      <div aria-hidden="true" className="slot-recorte absolute overflow-hidden">
        <svg viewBox={`0 0 ${FRAME_W} ${FRAME_H}`} className="absolute inset-0 size-full">
          <g ref={ringRef} className="slot-anel" style={{ transformOrigin: `${RING.cx}px ${RING.cy}px` }}>
            <circle cx={RING.cx} cy={RING.cy} r={RING.r + 7} fill="none" stroke="#c9a45c" strokeWidth="0.7" opacity="0.5" />
            <circle cx={RING.cx} cy={RING.cy} r={RING.r - 7} fill="none" stroke="#c9a45c" strokeWidth="0.7" opacity="0.5" />
            {RING_RUNES.map(({ x, y, rot, glyph }) => (
              <path
                key={`${x}-${y}`}
                d={glyph}
                transform={`translate(${f(x)} ${f(y)}) rotate(${f(rot)}) translate(-4 -5)`}
                fill="none"
                stroke="#e6c27a"
                strokeWidth="1.2"
                strokeLinecap="square"
              />
            ))}
          </g>
        </svg>
        {behind}
      </div>
      {children}
      {/* As velas e as brasas que acendem, por cima da pedra. */}
      <svg
        viewBox={`0 0 ${FRAME_W} ${FRAME_H}`}
        aria-hidden="true"
        data-slot-luzes=""
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
        style={{ '--slot-passo': `${SLOT_LIGHTS.stepMs}ms` } as CSSProperties}
      >
        {LIGHT_POINTS.map(([x, y], i) => (
          <g key={`base-${i}`}>
            <circle cx={f(x)} cy={f(y)} r="3.4" fill="#3a2a14" stroke="#0b090c" strokeWidth="1" />
            <circle cx={f(x)} cy={f(y)} r="1.6" fill="#7a5a2c" />
          </g>
        ))}
        {CANDLES.map(({ x, h }, i) => {
          const flameShape = `M${x} ${SILL - h - 15}C${x + 4} ${SILL - h - 9} ${x + 4.5} ${SILL - h - 5} ${x} ${SILL - h - 2.5}C${x - 4.5} ${SILL - h - 5} ${x - 4} ${SILL - h - 9} ${x} ${SILL - h - 15}Z`;
          const body = (
            <>
              <circle cx={x} cy={SILL - h - 8} r="17" fill={`url(#${halo})`} />
              <path d={flameShape} fill={`url(#${flame})`} />
            </>
          );
          // Com movimento reduzido, a vela fica acesa desde o começo, sem acender.
          if (reduced) return <g key={x}>{body}</g>;
          return (
            <g key={x} data-slot-vela={i} data-acesa={lit > i ? '' : undefined} className="slot-luz">
              {body}
            </g>
          );
        })}
        {reduced
          ? null
          : LIGHT_POINTS.map(([x, y], i) => (
              <g key={`luz-${i}`} data-slot-luz={i} data-acesa={lit > SLOT_LIGHTS.candles + i ? '' : undefined} className="slot-luz">
                <circle cx={f(x)} cy={f(y)} r="9" fill={`url(#${ember})`} />
                <circle cx={f(x)} cy={f(y)} r="2.2" fill="#fff4cf" />
              </g>
            ))}
      </svg>
      {/* A placa do título, no alto do arco. */}
      <p data-slot-titulo="" className="slot-titulo absolute font-madeira uppercase leading-none">
        {title}
      </p>
    </div>
  );
}
