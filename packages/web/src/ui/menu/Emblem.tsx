// O emblema do Início (decisoes.md 2026-11-18 (4)): o Coringa do jogo (`Coringa.tsx`, os mesmos traçados) maior que o disco de papel —
// os guizos, as pontas do chapéu e a gola passam da borda. Onde sai do disco, um contorno de papel com um fio de tinta por fora, para ler
// sobre os dois fundos. Decorativo: o nome da tela é o `<h1>`.
//
// A profundidade (decisoes.md 2026-12-01 (17)), coerente com o relevo dos botões: o disco é uma moeda, com a espessura de tinta por baixo
// (o mesmo disco, deslocado para baixo) e a face de papel que clareia em cima e sombreia no pé; o chapéu e a gola levam a luz em cima e o pé
// escuro, por cima da cor; os guizos e o rosto, um brilho pequeno. A luz vem sempre do alto, como nos carimbos. Só desenho do projeto: os
// ids dos degradês são fixos porque o emblema só aparece uma vez (no Início).
//
// A logo do Início: atrás da moeda, quatro cartas do baralho em leque (o ás de espadas, a dama de copas, o valete de paus e o rei de
// ouros, da esquerda para a direita; as de dentro por cima das de fora), e embaixo o letreiro "Jogo do Coringa" em tipo de madeira, com a
// espessura em vermelho. A moeda e o Coringa são os de sempre, nas mesmas coordenadas: o desenho só cresceu para os lados e para baixo.
import type { Suit as SuitName } from '@coringa/engine';
import { CORINGA_BELLS, CORINGA_COLLAR, CORINGA_FACE_LINES, CORINGA_HAT, CORINGA_STRIPES } from '../cards/Coringa.tsx';
import { isRedSuit, suitPath } from '../cards/Suit.tsx';
import { useMenuTilt } from './useMenuTilt.ts';

const TINTA = 'var(--color-tinta)';
const PAPEL = 'var(--color-papel)';
const VERMELHO = 'var(--color-vermelho)';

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
const FAN: readonly FanCardSpec[] = [
  { rank: 'A', suit: 'espadas', cx: 36, cy: 168, angle: -30, pip: true },
  { rank: 'K', suit: 'ouros', cx: 264, cy: 168, angle: 30, pip: true },
  { rank: 'Q', suit: 'copas', cx: 86, cy: 128, angle: -18, pip: false },
  { rank: 'J', suit: 'paus', cx: 214, cy: 128, angle: 18, pip: false },
];

/** Uma carta do leque: papel com o filete por dentro, o índice (valor e naipe) no canto de fora e, nas de fora, o naipe grande. */
function FanCard({ rank, suit, cx, cy, angle, pip }: FanCardSpec) {
  const ink = isRedSuit(suit) ? VERMELHO : TINTA;
  const x = -CARD_W / 2;
  const y = -CARD_H / 2;
  // O que fica à vista é o lado de fora: o canto de cima à esquerda nas cartas da esquerda, o de cima à direita nas da direita.
  const outward = angle < 0 ? -1 : 1;
  const indexX = outward * (CARD_W / 2 - 20);
  return (
    <g data-carta-emblema={`${rank}-${suit}`} data-angulo={angle} transform={`translate(${cx} ${cy})`}>
      {/* A sombra cai reto para baixo, com a luz do alto. */}
      <rect x={x} y={y} width={CARD_W} height={CARD_H} rx="10" fill={TINTA} fillOpacity="0.35" transform={`translate(0 5) rotate(${angle})`} />
      <g transform={`rotate(${angle})`}>
        <rect x={x} y={y} width={CARD_W} height={CARD_H} rx="10" fill="url(#emblema-carta)" stroke={TINTA} strokeWidth="3.5" />
        <rect x={x + 6} y={y + 6} width={CARD_W - 12} height={CARD_H - 12} rx="6" fill="none" stroke={TINTA} strokeOpacity="0.25" strokeWidth="1.2" />
        <text x={indexX} y={y + 37} className="menu-emblema-valor" fill={ink}>
          {rank}
        </text>
        <path d={suitPath(suit)} fill={ink} transform={`translate(${indexX - 9} ${y + 43}) scale(0.75)`} />
        {pip ? <path d={suitPath(suit)} fill={ink} transform={`translate(${outward * 22 - 24} -27) scale(2)`} /> : null}
      </g>
    </g>
  );
}

/** Uma linha do letreiro: a espessura (o mesmo texto, mais baixo, em vermelho) e a face de papel, ambas com o contorno de tinta. */
function TitleLine({ y, size, text }: { y: number; size: number; text: string }) {
  return (
    <g fontSize={size}>
      <text x={AXIS_X} y={y + size * 0.11} fill={VERMELHO} stroke={TINTA} strokeWidth={size * 0.16}>
        {text}
      </text>
      <text data-linha="" x={AXIS_X} y={y} fill="url(#emblema-letreiro)" stroke={TINTA} strokeWidth={size * 0.16}>
        {text}
      </text>
    </g>
  );
}

/** O desenho. */
function EmblemArt() {
  return (
    <svg className="menu-emblema" viewBox="-56 30 412 346" aria-hidden="true" focusable="false">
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
        {/* O relevo por cima das cores (o chapéu, a gola, o rosto): claro no alto, transparente no meio, escuro no pé. */}
        <linearGradient id="emblema-luz" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="0.34" />
          <stop offset="0.45" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity="0.3" />
        </linearGradient>
        <radialGradient id="emblema-brilho" cx="0.35" cy="0.3" r="0.7">
          <stop offset="0" stopColor="white" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity="0.18" />
        </radialGradient>
      </defs>
      {/* O leque de cartas, atrás de tudo. */}
      {FAN.map((card) => (
        <FanCard key={card.rank} {...card} />
      ))}
      {/* A espessura da moeda e a face. */}
      <circle cx="150" cy="158" r="92" fill="color-mix(in oklab, var(--color-tinta) 85%, var(--color-papel))" stroke={TINTA} strokeWidth="3.5" />
      <circle cx="150" cy="150" r="92" fill="url(#emblema-face)" stroke={TINTA} strokeWidth="3.5" />
      <circle cx="150" cy="150" r="88" fill="none" stroke="white" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="160 400" strokeDashoffset="-330" />
      <circle cx="150" cy="150" r="83" fill="none" stroke={TINTA} strokeOpacity="0.38" strokeWidth="1.5" strokeDasharray="3 5" />
      <g transform="translate(150 158) scale(3.4) translate(-32 -34)" strokeLinejoin="round" strokeLinecap="round">
        <path d={CORINGA_HAT} fill="none" stroke={TINTA} strokeWidth="3" />
        <path d={CORINGA_HAT} fill={TINTA} stroke={PAPEL} strokeWidth="1.8" paintOrder="stroke" />
        <path d={CORINGA_HAT} fill="url(#emblema-luz)" />
        <path d={CORINGA_STRIPES} fill="none" stroke={PAPEL} strokeWidth="1.1" />
        {CORINGA_BELLS.map(([cx, cy]) => (
          <g key={cx}>
            <circle cx={cx} cy={cy} r="3.4" fill={PAPEL} stroke={TINTA} strokeWidth="1.5" />
            <circle cx={cx} cy={cy} r="2.6" fill="url(#emblema-brilho)" />
          </g>
        ))}
        <circle cx="32" cy="40" r="12" fill={PAPEL} stroke={TINTA} strokeWidth="1.8" />
        <circle cx="32" cy="40" r="11" fill="url(#emblema-brilho)" opacity="0.7" />
        <path d={CORINGA_FACE_LINES} fill="none" stroke={TINTA} strokeWidth="1.7" />
        <circle cx="24.5" cy="41" r="1.8" fill={VERMELHO} />
        <circle cx="39.5" cy="41" r="1.8" fill={VERMELHO} />
        <path d={CORINGA_COLLAR} fill="none" stroke={TINTA} strokeWidth="3" />
        <path d={CORINGA_COLLAR} fill={VERMELHO} stroke={PAPEL} strokeWidth="1.8" paintOrder="stroke" />
        <path d={CORINGA_COLLAR} fill="url(#emblema-luz)" />
        <path d={CORINGA_COLLAR} fill="none" stroke={TINTA} strokeWidth="0.9" />
      </g>
      {/* O letreiro, embaixo da gola. */}
      <g data-letreiro="" className="menu-emblema-letreiro">
        <TitleLine y={300} size={36} text="JOGO DO" />
        <TitleLine y={360} size={66} text="CORINGA" />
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
