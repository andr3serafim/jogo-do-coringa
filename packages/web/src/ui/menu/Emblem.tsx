// O emblema do Início (decisoes.md 2026-11-18 (4)): o Coringa do jogo (`Coringa.tsx`, os mesmos traçados) maior que o disco de papel —
// os guizos, as pontas do chapéu e a gola passam da borda. Onde sai do disco, um contorno de papel com um fio de tinta por fora, para ler
// sobre os dois fundos. Decorativo: o nome da tela é o `<h1>`.
//
// A profundidade (decisoes.md 2026-12-01 (17)), coerente com o relevo dos botões: o disco é uma moeda, com a espessura de tinta por baixo
// (o mesmo disco, deslocado para baixo) e a face de papel que clareia em cima e sombreia no pé; o chapéu e a gola levam a luz em cima e o pé
// escuro, por cima da cor; os guizos e o rosto, um brilho pequeno. A luz vem sempre do alto, como nos carimbos. Só desenho do projeto: os
// ids dos degradês são fixos porque o emblema só aparece uma vez (no Início).
//
// O ouro (autor, 2026-12-28: "só ouro (aprovado) mas com melhorias"): os traços do Coringa Bufão Real, redesenhados neste contorno, sem a arte da
// carta. Os guizos de ouro com a fenda, o cordão nas beiras do chapéu e da gola, a tiara com rubis e pérola e as bochechas de rubi; na moeda, o aro
// com serrilha; nas cartas, o filete; no letreiro, a espessura. O chapéu segue preto, em cetim com losangos quase apagados. De tempos em tempos os
// guizos balançam e um brilho passa na tiara, e sob o mouse o leque abre (`menu.css`); com movimento reduzido, nada disso.
//
// A logo do Início: atrás da moeda, quatro cartas do baralho em leque (o ás de espadas, a dama de copas, o valete de paus e o rei de
// ouros, da esquerda para a direita; as de dentro por cima das de fora), e embaixo o letreiro "Jogo do Coringa" em tipo de madeira, com a
// espessura em ouro. A moeda e o Coringa são os de sempre, nas mesmas coordenadas: o desenho só cresceu para os lados e para baixo.
import type { Suit as SuitName } from '@coringa/engine';
import type { CSSProperties } from 'react';
import { CORINGA_BELLS, CORINGA_COLLAR, CORINGA_FACE_LINES, CORINGA_HAT, CORINGA_STRIPES } from '../cards/Coringa.tsx';
import { isRedSuit, suitPath } from '../cards/Suit.tsx';
import { useMenuTilt } from './useMenuTilt.ts';

const TINTA = 'var(--color-tinta)';
const PAPEL = 'var(--color-papel)';
const VERMELHO = 'var(--color-vermelho)';
const OURO = 'url(#emblema-ouro)';

/** O meio da moeda na horizontal: o eixo do desenho e do letreiro. */
const AXIS_X = 150;
const CARD_W = 112;
const CARD_H = 158;

interface FanCardSpec {
  rank: 'A' | 'Q' | 'J' | 'K';
  suit: SuitName;
  /** O centro da carta. */
  cx: number;
  cy: number;
  /** Graus a partir da vertical: negativo à esquerda. */
  angle: number;
  /** As de fora mostram também o naipe grande, na parte da carta que fica à vista. */
  pip: boolean;
}

/**
 * Na ordem de pintura: as de fora primeiro, para as de dentro ficarem por cima. As de dentro sobem mais, para o índice aparecer entre o
 * guizo do lado e a borda da moeda; as de fora descem e abrem, com o naipe grande à vista. A inclinação das de fora fica perto de 30°: mais
 * que isso, o losango do ouros vira um quadrado.
 */
export const FAN: readonly FanCardSpec[] = [
  { rank: 'A', suit: 'espadas', cx: 36, cy: 168, angle: -30, pip: true },
  { rank: 'K', suit: 'ouros', cx: 264, cy: 168, angle: 30, pip: true },
  { rank: 'Q', suit: 'copas', cx: 86, cy: 128, angle: -18, pip: false },
  { rank: 'J', suit: 'paus', cx: 214, cy: 128, angle: 18, pip: false },
];

/** Quanto cada carta anda para o lado quando o leque abre (px do desenho): as de fora, mais. */
const FAN_OPEN = { outer: 9, inner: 4 };

/** Uma carta do leque: papel com o filete de ouro por dentro, o índice (valor e naipe) no canto de fora e, nas de fora, o naipe grande. */
export function FanCard({ rank, suit, cx, cy, angle, pip }: FanCardSpec) {
  const ink = isRedSuit(suit) ? 'url(#emblema-vermelho)' : TINTA;
  const x = -CARD_W / 2;
  const y = -CARD_H / 2;
  // O que fica à vista é o lado de fora: o canto de cima à esquerda nas cartas da esquerda, o de cima à direita nas da direita.
  const outward = angle < 0 ? -1 : 1;
  const indexX = outward * (CARD_W / 2 - 20);
  return (
    <g data-carta-emblema={`${rank}-${suit}`} data-angulo={angle} transform={`translate(${cx} ${cy})`}>
      <g className="emblema-carta" style={{ '--abre': `${outward * (pip ? FAN_OPEN.outer : FAN_OPEN.inner)}px` } as CSSProperties}>
        {/* A sombra cai reto para baixo, com a luz do alto. */}
        <rect x={x} y={y} width={CARD_W} height={CARD_H} rx="10" fill={TINTA} fillOpacity="0.38" transform={`translate(0 6) rotate(${angle})`} />
        <g transform={`rotate(${angle})`}>
          <rect x={x} y={y} width={CARD_W} height={CARD_H} rx="10" fill="url(#emblema-carta)" stroke={TINTA} strokeWidth="3.5" />
          <rect x={x + 6} y={y + 6} width={CARD_W - 12} height={CARD_H - 12} rx="6" fill="none" stroke="#b9851d" strokeOpacity="0.9" strokeWidth="1.8" />
          <path d={`M${x + 10} ${y + 2.6}H${-x - 10}`} stroke="white" strokeWidth="1.6" strokeLinecap="round" />
          <text x={indexX} y={y + 37} className="menu-emblema-valor" fill={ink}>
            {rank}
          </text>
          <path d={suitPath(suit)} fill={ink} transform={`translate(${indexX - 9} ${y + 43}) scale(0.75)`} />
          {pip ? <path d={suitPath(suit)} fill={ink} transform={`translate(${outward * 22 - 24} -27) scale(2)`} /> : null}
        </g>
      </g>
    </g>
  );
}

/** Uma linha do letreiro: a espessura (o mesmo texto, mais baixo, em ouro) e a face de papel, ambas com o contorno de tinta. */
export function TitleLine({ y, size, text }: { y: number; size: number; text: string }) {
  return (
    <g fontSize={size}>
      <text x={AXIS_X} y={y + size * 0.11} fill="url(#emblema-espessura)" stroke={TINTA} strokeWidth={size * 0.16}>
        {text}
      </text>
      <text data-linha="" x={AXIS_X} y={y} fill="url(#emblema-letreiro)" stroke={TINTA} strokeWidth={size * 0.16}>
        {text}
      </text>
    </g>
  );
}

/** O rosto, no desenho de 64 do Coringa: a tiara segue a testa dele. */
const FACE = { x: 32, y: 40 };
const around = (deg: number, r: number) => `${(FACE.x + Math.cos((deg * Math.PI) / 180) * r).toFixed(2)} ${(FACE.y + Math.sin((deg * Math.PI) / 180) * r).toFixed(2)}`;

/** As pontas da tiara: o ângulo, a altura e a meia largura. A do meio é a mais alta. */
const PEAKS = [
  [-90, 5.4, 11],
  [-57, 3.2, 9],
  [-123, 3.2, 9],
] as const;

/** A tiara: um aro que acompanha a testa, de uma têmpora à outra, com três pontas. */
const TIARA = (() => {
  const points: string[] = [];
  for (let deg = -158; deg <= -22; deg += 1) {
    points.push(around(deg, 13.3 + Math.max(0, ...PEAKS.map(([at, tall, wide]) => tall * (1 - Math.abs(deg - at) / wide)))));
  }
  return `M${points.join('L')}L${around(-22, 10.4)}A10.4 10.4 0 0 0 ${around(-158, 10.4)}Z`;
})();

/** O guizo de ouro: a faixa, a fenda e o brilho. `side` é o lado para onde ele balança primeiro. */
function Bell({ x, y, side }: { x: number; y: number; side: 1 | -1 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="emblema-guizo" style={{ '--lado': side } as CSSProperties}>
        <circle r="3.9" fill="url(#emblema-guizo)" stroke={TINTA} strokeWidth="1.3" />
        <path d="M-3.5 .1C-1.6 1.3 1.6 1.3 3.5 .1" fill="none" stroke={TINTA} strokeWidth="0.8" />
        <path d="M0 1.7V2.7" stroke={TINTA} strokeWidth="1.2" />
        <ellipse cx="-1.2" cy="-1.7" rx="1.3" ry="0.8" fill="#fffbe6" transform="rotate(-30 -1.2 -1.7)" />
      </g>
    </g>
  );
}

/** Um rubi, com o ponto de luz. `at` é "x y". */
function Ruby({ at, r }: { at: string; r: number }) {
  return (
    <g transform={`translate(${at})`}>
      <circle r={r} fill="url(#emblema-rubi)" stroke={TINTA} strokeWidth="0.6" />
      <circle cx={-r * 0.3} cy={-r * 0.35} r={r * 0.28} fill="white" fillOpacity="0.9" />
    </g>
  );
}

/** O cordão de ouro na beira de uma forma, por dentro dela, com um fio de tinta. `clip` é a própria forma. */
function Cord({ d, clip, ink = false }: { d: string; clip: string; ink?: boolean }) {
  return (
    <g clipPath={`url(#${clip})`} fill="none">
      {ink ? <path d={d} stroke={TINTA} strokeWidth="3" /> : null}
      <path d={d} stroke={OURO} strokeWidth="1.9" />
    </g>
  );
}

/** A caixa do desenho: a abertura do jogo põe cada peça nela (`intro/Intro.tsx`). */
export const EMBLEM_BOX = '-56 30 412 346';

/** Os degradês, a trama do cetim e os recortes. Um só por página: a abertura usa os do Início, que está montado por baixo dela. */
function EmblemDefs() {
  return (
    <defs>
      {/* O papel das cartas: a luz no alto, o papel no meio e o pé que escurece. */}
      <linearGradient id="emblema-carta" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="white" />
        <stop offset="0.5" stopColor={PAPEL} />
        <stop offset="1" stopColor="color-mix(in oklab, var(--color-papel) 82%, var(--color-tinta))" />
      </linearGradient>
      {/* A face das letras do letreiro, com a mesma luz de cima. */}
      <linearGradient id="emblema-letreiro" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.2" stopColor="white" />
        <stop offset="1" stopColor={PAPEL} />
      </linearGradient>
      {/* A face da moeda: a luz no alto à esquerda, o papel no meio e a borda que escurece. */}
      <radialGradient id="emblema-face" cx="0.4" cy="0.3" r="0.8">
        <stop offset="0" stopColor="white" />
        <stop offset="0.45" stopColor={PAPEL} />
        <stop offset="1" stopColor="color-mix(in oklab, var(--color-papel) 78%, var(--color-tinta))" />
      </radialGradient>
      {/* O relevo por cima do vermelho da gola: claro no alto, transparente no meio, escuro no pé. */}
      <linearGradient id="emblema-luz" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ff9a80" stopOpacity="0.34" />
        <stop offset="0.45" stopColor="#ff9a80" stopOpacity="0" />
        <stop offset="1" stopColor="#1a0208" stopOpacity="0.5" />
      </linearGradient>
      <linearGradient id="emblema-ouro" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffe9a0" />
        <stop offset="0.42" stopColor="#f5c238" />
        <stop offset="1" stopColor="#b07a16" />
      </linearGradient>
      <linearGradient id="emblema-aro" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff0b8" />
        <stop offset="0.3" stopColor="#f5c238" />
        <stop offset="0.62" stopColor="#c08a1c" />
        <stop offset="0.82" stopColor="#f2c648" />
        <stop offset="1" stopColor="#94640f" />
      </linearGradient>
      <linearGradient id="emblema-espessura" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.5" stopColor="#f7cf57" />
        <stop offset="1" stopColor="#b07a16" />
      </linearGradient>
      <linearGradient id="emblema-vermelho" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#d33226" />
        <stop offset="1" stopColor="#a11d14" />
      </linearGradient>
      <radialGradient id="emblema-guizo" cx="0.36" cy="0.28" r="0.8">
        <stop offset="0" stopColor="#fff3bf" />
        <stop offset="0.42" stopColor="#f5c238" />
        <stop offset="1" stopColor="#a86f10" />
      </radialGradient>
      <radialGradient id="emblema-rubi" cx="0.38" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#ff6a5a" />
        <stop offset="0.45" stopColor="#d1261b" />
        <stop offset="1" stopColor="#7c0f0a" />
      </radialGradient>
      <radialGradient id="emblema-rosto" cx="0.38" cy="0.28" r="0.85">
        <stop offset="0" stopColor="white" />
        <stop offset="0.55" stopColor="#f6f2ea" />
        <stop offset="1" stopColor="#c9bfb4" />
      </radialGradient>
      <radialGradient id="emblema-rubor">
        <stop offset="0" stopColor="#e5483c" stopOpacity="0.5" />
        <stop offset="1" stopColor="#e5483c" stopOpacity="0" />
      </radialGradient>
      {/* O cetim do chapéu e os losangos tecidos nele. */}
      <linearGradient id="emblema-cetim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4a4038" />
        <stop offset="0.55" stopColor="#221b17" />
        <stop offset="1" stopColor="#0d0907" />
      </linearGradient>
      <pattern id="emblema-losangos" width="5" height="7" patternUnits="userSpaceOnUse">
        <path d="M2.5 0L5 3.5L2.5 7L0 3.5Z" fill="none" stroke="#f5c238" strokeOpacity="0.2" strokeWidth="0.3" />
      </pattern>
      <clipPath id="emblema-no-chapeu">
        <path d={CORINGA_HAT} />
      </clipPath>
      <clipPath id="emblema-na-gola">
        <path d={CORINGA_COLLAR} />
      </clipPath>
    </defs>
  );
}

/** A moeda: a espessura, o aro de ouro com a serrilha e a face. */
export function EmblemCoin() {
  return (
    <>
      <circle cx="150" cy="158" r="92" fill="#8a5c10" stroke={TINTA} strokeWidth="3.5" />
      <circle cx="150" cy="150" r="92" fill="url(#emblema-aro)" stroke={TINTA} strokeWidth="3.5" />
      <circle cx="150" cy="150" r="87.5" fill="none" stroke="#7a4f0c" strokeOpacity="0.75" strokeWidth="6" strokeDasharray="1.6 5.272" />
      <circle cx="150" cy="150" r="83" fill="url(#emblema-face)" stroke={TINTA} strokeWidth="2" />
      <circle cx="150" cy="150" r="80.5" fill="none" stroke="#c9952b" strokeWidth="1.6" />
      <circle cx="150" cy="150" r="75" fill="none" stroke={TINTA} strokeOpacity="0.38" strokeWidth="1.5" strokeDasharray="3 5" />
    </>
  );
}

/** O Coringa, por cima da moeda. */
export function EmblemJoker() {
  return (
    <g transform="translate(150 158) scale(3.4) translate(-32 -34)" strokeLinejoin="round" strokeLinecap="round">
      {/* O chapéu: o contorno de papel, o cetim, a luz de cada ponta e o cordão. */}
      <path d={CORINGA_HAT} fill="none" stroke={TINTA} strokeWidth="3" />
      <path d={CORINGA_HAT} fill="url(#emblema-cetim)" stroke={PAPEL} strokeWidth="1.8" paintOrder="stroke" />
      <path d={CORINGA_HAT} fill="url(#emblema-losangos)" />
      <path
        clipPath="url(#emblema-no-chapeu)"
        fill="white"
        fillOpacity="0.13"
        d="M6 11c6 1.5 11 5 14 10l-2 3C15 18 11 14 6 11zM31.3 5c-4 4-6.5 9-7.3 15l-1 7 3.5 1C27 19 28 12 31.3 5zM58 11.5c-5 2-9 5.5-11.5 11l1.8 2.5C50 19 53 15 58 11.5z"
      />
      <Cord d={CORINGA_HAT} clip="emblema-no-chapeu" />
      <path d={CORINGA_STRIPES} fill="none" stroke={TINTA} strokeWidth="1.9" />
      <path d={CORINGA_STRIPES} fill="none" stroke={OURO} strokeWidth="1.15" />
      {CORINGA_BELLS.map(([x, y]) => (
        <Bell key={x} x={x} y={y} side={x < FACE.x ? -1 : 1} />
      ))}
      {/* O rosto, com o rubor atrás das bochechas de rubi. */}
      <circle cx={FACE.x} cy={FACE.y} r="12" fill="url(#emblema-rosto)" stroke={TINTA} strokeWidth="1.8" />
      <circle cx="24.5" cy="41.5" r="4.2" fill="url(#emblema-rubor)" />
      <circle cx="39.5" cy="41.5" r="4.2" fill="url(#emblema-rubor)" />
      <path d={CORINGA_FACE_LINES} fill="none" stroke={TINTA} strokeWidth="1.7" />
      <Ruby at="24.1 42.1" r={1.85} />
      <Ruby at="39.9 42.1" r={1.85} />
      {/* A tiara: o aro, o fio de luz, os três rubis e a pérola. */}
      <path d={TIARA} fill={OURO} stroke={TINTA} strokeWidth="0.95" />
      <path d={`M${around(-150, 12.6)}A12.6 12.6 0 0 1 ${around(-30, 12.6)}`} fill="none" stroke="#fff6cf" strokeOpacity="0.9" strokeWidth="0.55" />
      <Ruby at="32 27.3" r={1.75} />
      <Ruby at={around(-57, 12.6)} r={1.05} />
      <Ruby at={around(-123, 12.6)} r={1.05} />
      <circle cx="32" cy="21.2" r="1.25" fill="#fffdf4" stroke={TINTA} strokeWidth="0.55" />
      <path
        className="emblema-brilho"
        fill="white"
        d="M32 21.8C32.4 25.9 33.4 26.9 37.5 27.3C33.4 27.7 32.4 28.7 32 32.8C31.6 28.7 30.6 27.7 26.5 27.3C30.6 26.9 31.6 25.9 32 21.8Z"
      />
      {/* A gola, com o cordão e um rubi em cada ponta. */}
      <path d={CORINGA_COLLAR} fill="none" stroke={TINTA} strokeWidth="3" />
      <path d={CORINGA_COLLAR} fill={VERMELHO} stroke={PAPEL} strokeWidth="1.8" paintOrder="stroke" />
      <path d={CORINGA_COLLAR} fill="url(#emblema-luz)" />
      <Cord d={CORINGA_COLLAR} clip="emblema-na-gola" ink />
      <path d={CORINGA_COLLAR} fill="none" stroke={TINTA} strokeWidth="0.9" />
      <Ruby at="22 48" r={1.35} />
      <Ruby at="32 48" r={1.35} />
      <Ruby at="42 48" r={1.35} />
    </g>
  );
}

/** As duas linhas do letreiro, de cima para baixo. */
export const TITLE_LINES = [
  { y: 300, size: 36, text: 'JOGO DO' },
  { y: 360, size: 66, text: 'CORINGA' },
] as const;

/** O desenho. */
function EmblemArt() {
  return (
    <svg className="menu-emblema" viewBox={EMBLEM_BOX} aria-hidden="true" focusable="false">
      <EmblemDefs />
      {/* O leque de cartas, atrás de tudo. */}
      {FAN.map((card) => (
        <FanCard key={card.rank} {...card} />
      ))}
      <EmblemCoin />
      <EmblemJoker />
      {/* O letreiro, embaixo da gola. */}
      <g data-letreiro="" className="menu-emblema-letreiro">
        {TITLE_LINES.map((line) => (
          <TitleLine key={line.text} {...line} />
        ))}
      </g>
    </svg>
  );
}

/**
 * O emblema responde ao ponteiro como as mini cartas da lista (`MenuItem`): sob o mouse o desenho sobe (CSS, `.menu-emblema-inclina:hover`)
 * e o invólucro inclina em 3D (`useMenuTilt`), sem a sombra extra, porque a do emblema já está no desenho.
 */
export function Emblem() {
  const { tilt, handlers } = useMenuTilt<HTMLSpanElement>({ shadow: false });
  return (
    <span ref={tilt} data-inclina="" className="menu-emblema-inclina" {...handlers}>
      <EmblemArt />
    </span>
  );
}
