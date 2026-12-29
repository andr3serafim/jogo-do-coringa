// As figuras da mesa (decisoes.md 2026-11-01 (1)): o autor pediu figura no lugar do texto comum nos totais das fileiras, nas
// marcas de estado do Coringa, nos títulos das zonas e nos destinos do Equipar. Desenho original do projeto, no traço de
// xilogravura do `ResurrectIcon`: formas cheias de tinta com contorno de papel (ou papel com contorno de tinta), para a figura
// valer no campo colorido, no papel das marcas e na tinta da barra. É desenho: fica escondida do leitor de tela, e o texto ao
// lado (ou o nome do grupo) diz o que é.
import type { ReactNode } from 'react';
import { FlatMirror } from './MirrorMark.tsx';
import { STEAL_LABEL, STEAL_ROW_LABEL } from '../../model/copy.ts';

interface ArtProps {
  className?: string;
}

function Art({ name, className = 'size-4', children }: ArtProps & { name: string; children: ReactNode }) {
  return (
    <svg aria-hidden="true" data-arte={name} viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none">
      {children}
    </svg>
  );
}

/** Uma espada de pé, com a ponta no alto: lâmina de papel (ou de prata, no destino), guarda e pomo de ouro, punho vermelho. */
function Sword({ blade = 'var(--color-papel)' }: { blade?: string }) {
  return (
    <>
      <path d="M10.1 15.4V4.8L12 1.2l1.9 3.6v10.6Z" fill={blade} stroke="var(--color-tinta)" strokeWidth="1.4" />
      <path d="M12 18v3.2" stroke="var(--color-vermelho)" strokeWidth="2.8" />
      <rect x="7.2" y="15.4" width="9.6" height="2.8" fill="var(--color-ouro)" stroke="var(--color-tinta)" strokeWidth="1.3" />
      <circle cx="12" cy="22.3" r="1.5" fill="var(--color-ouro)" stroke="var(--color-tinta)" strokeWidth="1.1" />
    </>
  );
}

const SHIELD = 'M12 1.8 20.5 4.8v6.7c0 5.3-3.6 9-8.5 10.9-4.9-1.9-8.5-5.6-8.5-10.9V4.8Z';

/** Um "+" vermelho no alto, à direita: o buff. */
function Plus() {
  return <path d="M19 2.5v7M15.5 6h7" stroke="var(--color-vermelho)" strokeWidth="2.4" />;
}

/** O Ataque: duas espadas cruzadas. Com `marked` (o destino "Equipar ataque", decisoes.md 2026-11-27 (2)), as lâminas são de prata (2026-11-28). */
/** O par de espadas cruzadas, na caixa de 24 (o Atacar, a Ordem e o disco da Devastação). */
function CrossedSwords({ blade }: { blade?: string | undefined }) {
  return (
    // As lâminas se cruzam no terço de cima, longe das guardas; o par desce até o meio da caixa.
    <g transform="translate(0 2.4)">
      <g transform="rotate(-42 12 9.5)">
        <Sword blade={blade} />
      </g>
      <g transform="rotate(42 12 9.5)">
        <Sword blade={blade} />
      </g>
    </g>
  );
}

/** O escudo com a cruz de ouro, na caixa de 24 (a Defesa e o Roubo para a Defesa). */
function ShieldFace({ fill, stroke = 'var(--color-papel)' }: { fill: string; stroke?: string }) {
  return (
    <>
      <path d={SHIELD} fill={fill} stroke={stroke} strokeWidth="1.6" />
      <path d="M12 5.2v14M7 10.4h10" stroke="var(--color-ouro)" strokeWidth="2.2" />
    </>
  );
}

export function AttackIcon({ className, marked = false }: ArtProps & { marked?: boolean }) {
  return (
    <Art name="ataque" className={className}>
      <CrossedSwords blade={marked ? 'var(--color-prata)' : undefined} />
    </Art>
  );
}

/**
 * A espada única em pé, na caixa de 24 (os destinos de Ataque do Equipar e o Capturar para o Ataque, pedido do autor 2026-12-10). O `Sword`
 * já mede a caixa inteira de pé (da ponta, em 1,2, ao pomo, em 23,8); alargada um pouco em volta do eixo, para pesar o mesmo que o escudo.
 */
export function UprightSword({ blade }: { blade?: string | undefined }) {
  return (
    <g transform="translate(12 0) scale(1.15 1) translate(-12 0)">
      <Sword blade={blade} />
    </g>
  );
}

/** Os destinos de Ataque do Equipar: a espada em pé, de prata com `marked` (o destino "Equipar ataque"). */
export function UprightSwordIcon({ className, marked = false }: ArtProps & { marked?: boolean }) {
  return (
    <Art name="espada" className={className}>
      <UprightSword blade={marked ? 'var(--color-prata)' : undefined} />
    </Art>
  );
}

/**
 * O Ataque no total da fileira (pedido do autor, 2026-12-08): uma espada só, inclinada, em vez do par cruzado, para ler de longe ao lado do
 * número. Os botões (Atacar, os destinos do Equipar) seguem com o par (`AttackIcon`).
 */
export function RowAttackIcon({ className }: ArtProps) {
  return (
    <Art name="ataque" className={className}>
      <g transform="rotate(35 12 12)">
        <Sword />
      </g>
    </Art>
  );
}

/** A Defesa: o escudo de tinta com a cruz de ouro. Com `marked` (o destino "Equipar defesa", decisoes.md 2026-11-27 (2)), o escudo é azul. */
export function DefenseIcon({ className, marked = false }: ArtProps & { marked?: boolean }) {
  return (
    <Art name="defesa" className={className}>
      <ShieldFace fill={marked ? 'var(--color-azul)' : 'var(--color-tinta)'} />
    </Art>
  );
}

/** A Defesa Absoluta: o escudo de ouro com a coroa. */
export function AbsoluteDefenseIcon({ className }: ArtProps) {
  return (
    <Art name="defesa-absoluta" className={className}>
      <path d={SHIELD} fill="var(--color-ouro)" stroke="var(--color-tinta)" strokeWidth="1.6" />
      <path d="M7.4 14.2V8.6l2.5 2.2L12 7.2l2.1 3.6 2.5-2.2v5.6Z" fill="var(--color-tinta)" />
    </Art>
  );
}

/** A Fortaleza: um muro de pedra com ameias. */
export function FortressIcon({ className }: ArtProps) {
  return (
    <Art name="fortaleza" className={className}>
      <path d="M3 6h4v3h3V6h4v3h3V6h4v13H3Z" fill="var(--color-papel)" stroke="var(--color-tinta)" strokeWidth="1.5" />
      <path d="M3 13h18M7 13v6m5-10v4m5 0v6" fill="none" stroke="var(--color-tinta)" strokeWidth="1.5" />
    </Art>
  );
}

/** O Ataque Absoluto armado: a espada de pé com os raios vermelhos dos dois lados. */
export function AbsoluteAttackIcon({ className }: ArtProps) {
  return (
    <Art name="ataque-absoluto" className={className}>
      <path d="M2.6 5.4l3.2 2M21.4 5.4l-3.2 2M2 11.6h3.6M22 11.6h-3.6" stroke="var(--color-vermelho)" strokeWidth="2" />
      <Sword />
    </Art>
  );
}

/** Descartar: a lápide do cemitério, com a seta que desce até ela. */
export function GraveIcon({ className }: ArtProps) {
  return (
    <Art name="descartar" className={className}>
      <path d="M5.5 21.5V12a6.5 6.5 0 0 1 13 0v9.5Z" fill="var(--color-papel)" stroke="var(--color-tinta)" strokeWidth="1.5" />
      <path d="M2.5 21.5h19" stroke="var(--color-papel)" strokeWidth="2.2" />
      <path d="M12 9.5v7.5m-3-3 3 3 3-3" stroke="var(--color-tinta)" strokeWidth="2" />
    </Art>
  );
}

/**
 * O Roubo de vida (regras 27): o coração de papel da cura com a gota de sangue no lugar da cruz. Mora no disco vermelho: a mesma família da
 * Cura passiva, na cor do golpe.
 */
export function LifeStealIcon({ className }: ArtProps) {
  return (
    <Art name="roubo-de-vida" className={className}>
      <path
        d="M12 21.2C6.4 17.2 2.6 13.6 2.6 9.1 2.6 6 5 3.6 7.9 3.6c1.8 0 3.3.9 4.1 2.3.8-1.4 2.3-2.3 4.1-2.3 2.9 0 5.3 2.4 5.3 5.5 0 4.5-3.8 8.1-9.4 12.1Z"
        fill="var(--color-papel)"
        stroke="var(--color-tinta)"
        strokeWidth="1.5"
      />
      <path d="M12 6.9c2 2.7 3.5 4.5 3.5 6.5a3.5 3.5 0 0 1-7 0c0-2 1.5-3.8 3.5-6.5Z" fill="var(--color-vermelho)" />
    </Art>
  );
}

/**
 * A Cura passiva: o coração de papel com contorno de tinta e a cruz verde. Ele mora no disco verde do medalhão (decisoes.md 2026-11-23 (8)):
 * verde sobre verde ele sumia (o protótipo).
 */
export function HealIcon({ className }: ArtProps) {
  return (
    <Art name="cura" className={className}>
      <path
        d="M12 21.2C6.4 17.2 2.6 13.6 2.6 9.1 2.6 6 5 3.6 7.9 3.6c1.8 0 3.3.9 4.1 2.3.8-1.4 2.3-2.3 4.1-2.3 2.9 0 5.3 2.4 5.3 5.5 0 4.5-3.8 8.1-9.4 12.1Z"
        fill="var(--color-papel)"
        stroke="var(--color-tinta)"
        strokeWidth="1.5"
      />
      <path d="M12 8.6v7.2M8.4 12.2h7.2" stroke="var(--color-cura)" strokeWidth="2.4" />
    </Art>
  );
}

/** A Guarda: a torre de tinta com ameias, a porta de ouro. */
export function GuardIcon({ className }: ArtProps) {
  return (
    <Art name="guarda" className={className}>
      <path
        d="M5 22.2V9h-.9V2.8h3.4v2.6h2.3V2.8h4.4v2.6h2.3V2.8h3.4V9H19v13.2Z"
        fill="var(--color-tinta)"
        stroke="var(--color-papel)"
        strokeWidth="1.4"
      />
      <path d="M9.6 22.2v-4.4a2.4 2.4 0 0 1 4.8 0v4.4Z" fill="var(--color-ouro)" />
      <path d="M12 10.4v3.2" stroke="var(--color-ouro)" strokeWidth="1.8" />
    </Art>
  );
}

/** Os buffs de Ataque (os J): a espada com o "+". */
export function AttackBuffIcon({ className }: ArtProps) {
  return (
    <Art name="buff-ataque" className={className}>
      <g transform="translate(-3.4 0)">
        <Sword />
      </g>
      <Plus />
    </Art>
  );
}

/** Os buffs de Defesa (as Q): o escudo com o "+". */
export function DefenseBuffIcon({ className }: ArtProps) {
  return (
    <Art name="buff-defesa" className={className}>
      <g transform="translate(-3 2.6) scale(0.85)">
        <path d={SHIELD} fill="var(--color-tinta)" stroke="var(--color-papel)" strokeWidth="1.8" />
        <path d="M12 5.2v14M7 10.4h10" stroke="var(--color-ouro)" strokeWidth="2.4" />
      </g>
      <Plus />
    </Art>
  );
}

/**
 * O espelho triangular da cena do Reflect (decisoes.md 2026-12-01 (8)): o mesmo desenho do espelho pequeno da zona (`FlatMirror`), do quadro
 * de -100 a 100 encolhido à caixa de 24.
 */
function Mirror() {
  return (
    <g transform="translate(12 14.5) scale(.125)">
      <FlatMirror />
    </g>
  );
}

/** O Reflect: o espelho triangular de moldura de ouro (a cena do Reflect, decisoes.md 2026-12-01 (8)). */
export function ReflectIcon({ className }: ArtProps) {
  return (
    <Art name="reflect" className={className}>
      <Mirror />
    </Art>
  );
}

/** O Anular o Reflect: o espelho triangular com o risco vermelho por cima (decisoes.md 2026-11-26 (8), item 4; 2026-12-01 (8)). */
export function CancelReflectIcon({ className }: ArtProps) {
  return (
    <Art name="anular-reflect" className={className}>
      <Mirror />
      <path d="M3.4 20.6 20.6 2.6" stroke="var(--color-papel)" strokeWidth="5" />
      <path d="M3.4 20.6 20.6 2.6" stroke="var(--color-vermelho)" strokeWidth="2.8" />
    </Art>
  );
}

/** A Devastação (decisoes.md 2026-11-26 (8), item 4): três cartas de papel em leque e o raio de ouro que as racha. */
export function DevastateIcon({ className }: ArtProps) {
  return (
    <Art name="devastar" className={className}>
      {[2.4, 8.8, 15.2].map((x, i) => (
        <rect
          key={x}
          x={x}
          y={5 + (i % 2) * 1.8}
          width="6.2"
          height="9.2"
          rx="0.7"
          fill="var(--color-papel)"
          stroke="var(--color-tinta)"
          strokeWidth="1.3"
          transform={`rotate(${(i - 1) * 8} ${x + 3.1} 10)`}
        />
      ))}
      <path d="M13.2 1.2 9 10.8h4.2l-3 12 8.4-14.4h-4.8l3-7.2Z" fill="var(--color-ouro)" stroke="var(--color-tinta)" strokeWidth="1.3" strokeLinejoin="round" />
    </Art>
  );
}

/** O cadeado da carta da mão que não joga agora (bloco A dos pontos do playtest, ponto 2): corpo de tinta, arco de papel, buraco de ouro. */
export function LockIcon({ className }: ArtProps) {
  return (
    <Art name="cadeado" className={className}>
      <path d="M7.4 10.6V7.8a4.6 4.6 0 0 1 9.2 0v2.8" stroke="var(--color-papel)" strokeWidth="4.2" />
      <path d="M7.4 10.6V7.8a4.6 4.6 0 0 1 9.2 0v2.8" stroke="var(--color-tinta)" strokeWidth="2" />
      <rect x="4.4" y="10.4" width="15.2" height="11.4" rx="1.6" fill="var(--color-tinta)" stroke="var(--color-papel)" strokeWidth="1.4" />
      <path d="M12 14.2v3.6" stroke="var(--color-ouro)" strokeWidth="2.4" strokeLinecap="round" />
    </Art>
  );
}

/** A troca (os destinos do Equipar, decisoes.md 2026-11-23 (1)): duas setas em roda, de tinta com contorno de papel, num disco de ouro. */
export function SwapIcon({ className }: ArtProps) {
  return (
    <Art name="troca" className={className}>
      <circle cx="12" cy="12" r="10.6" fill="var(--color-ouro)" stroke="var(--color-tinta)" strokeWidth="1.6" />
      <path d="M6.6 10.4a5.6 5.6 0 0 1 9.8-2.6M17.4 13.6a5.6 5.6 0 0 1-9.8 2.6" stroke="var(--color-tinta)" strokeWidth="2" />
      <path d="M17.6 4.6v4.2h-4.2ZM6.4 19.4v-4.2h4.2Z" fill="var(--color-tinta)" />
    </Art>
  );
}

/** O Confirmar do Equipar (decisoes.md 2026-11-25 (2)): o visto de tinta, grosso, com contorno de papel. */
export function ConfirmIcon({ className }: ArtProps) {
  return (
    <Art name="confirmar" className={className}>
      <path d="M3.6 12.6 9.4 18.4 20.6 5.8" stroke="var(--color-papel)" strokeWidth="6.4" strokeLinejoin="round" />
      <path d="M3.6 12.6 9.4 18.4 20.6 5.8" stroke="var(--color-tinta)" strokeWidth="3.6" strokeLinejoin="round" />
    </Art>
  );
}

/** O Encerrar turno (decisoes.md 2026-11-28 (5)): a ampulheta de tinta com contorno de papel e a areia de ouro, o tempo que acaba. */
export function EndTurnIcon({ className }: ArtProps) {
  return (
    <Art name="encerrar-turno" className={className}>
      <path
        d="M6.4 3v3.6c0 3 3.7 4.2 5.6 5.4-1.9 1.2-5.6 2.4-5.6 5.4V21h11.2v-3.6c0-3-3.7-4.2-5.6-5.4 1.9-1.2 5.6-2.4 5.6-5.4V3Z"
        fill="var(--color-tinta)"
        stroke="var(--color-papel)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M4.2 2.8h15.6M4.2 21.2h15.6" stroke="var(--color-tinta)" strokeWidth="2.6" />
      <path d="M8.6 19.6c1-2 2.2-2.8 3.4-3.4 1.2.6 2.4 1.4 3.4 3.4Z" fill="var(--color-ouro)" />
    </Art>
  );
}

/** O Cancelar (decisoes.md 2026-11-28 (5)): o X de tinta, grosso, com contorno de papel, como o visto do Confirmar. */
export function CancelIcon({ className }: ArtProps) {
  return (
    <Art name="cancelar" className={className}>
      <path d="M5 5l14 14M19 5 5 19" stroke="var(--color-papel)" strokeWidth="6.4" strokeLinecap="square" />
      <path d="M5 5l14 14M19 5 5 19" stroke="var(--color-tinta)" strokeWidth="3.6" strokeLinecap="square" />
    </Art>
  );
}

/** O Passar (decisoes.md 2026-11-25 (5)): as duas setas de tinta para a frente e a barra de ouro, pular a vez. */
export function PassSkipIcon({ className }: ArtProps) {
  return (
    <Art name="passar" className={className}>
      <path d="M3 5l8 7-8 7ZM12 5l8 7-8 7Z" fill="var(--color-tinta)" stroke="var(--color-papel)" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M21 4.6v14.8" stroke="var(--color-ouro)" strokeWidth="2.4" />
    </Art>
  );
}

/** A mão vazia (decisoes.md 2026-11-25 (4) e (6)): três cartas lisas em leque, apagadas, na cor do texto do lugar. */
export function EmptyHandIcon({ className }: ArtProps) {
  return (
    <Art name="mao-vazia" className={className}>
      <g stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7.8 6.5 3.9 7.7a1.1 1.1 0 0 0-.7 1.4l2.9 9a1.1 1.1 0 0 0 1.4.7l1-.3" />
        <path d="m16.2 6.5 3.9 1.2a1.1 1.1 0 0 1 .7 1.4l-2.9 9a1.1 1.1 0 0 1-1.4.7l-1-.3" />
        <rect x="7.8" y="4.8" width="8.4" height="14.4" rx="1.3" fill="currentColor" fillOpacity="0.08" />
      </g>
    </Art>
  );
}

/** Nenhuma numérica para montar: a carta tracejada com o risco vermelho. */
export function NoCardsIcon({ className }: ArtProps) {
  return (
    <Art name="sem-numericas" className={className}>
      <rect x="6" y="3" width="12" height="18" rx="1.4" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.2 1.6" />
      <path d="M4 20 20 4" stroke="var(--color-vermelho)" strokeWidth="2.4" />
    </Art>
  );
}

/** A espera pelo outro (ele ainda monta): a ampulheta de tinta com a areia de ouro, contorno de papel. */
export function WaitingIcon({ className }: ArtProps) {
  return (
    <Art name="espera" className={className}>
      <path d="M6 2.6h12M6 21.4h12" stroke="var(--color-papel)" strokeWidth="4" />
      <path d="M6 2.6h12M6 21.4h12" stroke="var(--color-tinta)" strokeWidth="2.2" />
      <path
        d="M7.4 3.6c0 5 4.6 5.6 4.6 8.4S7.4 15.4 7.4 20.4h9.2c0-5-4.6-5.6-4.6-8.4s4.6-3.4 4.6-8.4Z"
        fill="var(--color-papel)"
        stroke="var(--color-tinta)"
        strokeWidth="1.6"
      />
      <path d="M9.6 19.4c.6-2.6 2.4-3.4 2.4-3.4s1.8.8 2.4 3.4ZM10.4 7.4h3.2c-.4 1.4-1.6 2-1.6 2s-1.2-.6-1.6-2Z" fill="var(--color-ouro)" />
    </Art>
  );
}

/** A jogada recusada: o disco vermelho com o X de papel. */
export function RejectedIcon({ className }: ArtProps) {
  return (
    <Art name="recusada" className={className}>
      <circle cx="12" cy="12" r="10" fill="var(--color-vermelho)" stroke="var(--color-tinta)" strokeWidth="1.6" />
      <path d="M8 8l8 8M16 8l-8 8" stroke="var(--color-papel)" strokeWidth="2.6" />
    </Art>
  );
}

/** O descarte no cemitério: a lápide de tinta (a mesma da Ressurreição), com a cruz de ouro. */
export function DiscardIcon({ className }: ArtProps) {
  return (
    <Art name="descarte" className={className}>
      <path d="M4.4 22.6V9.8c0-4 3-6.6 6.6-6.6h2c3.6 0 6.6 2.6 6.6 6.6v12.8Z" fill="var(--color-tinta)" stroke="var(--color-papel)" strokeWidth="1.6" />
      <path d="M12 7.6v10M8.4 11.2h7.2" stroke="var(--color-ouro)" strokeWidth="2" />
    </Art>
  );
}

/**
 * A letra da carta (decisoes.md 2026-11-30 (11)): J, Q, K ou A na fonte das cartas (`--font-madeira`), com o contorno em volta (`paint-order`).
 * É desenho, não texto: a figura toda é `aria-hidden`. `y` é a linha de base; o tamanho é o da caixa de 24.
 */
function Letter({
  ch,
  x = 12,
  y,
  size,
  fill,
  stroke = 'none',
  weight = 0.16,
  font = 'var(--font-madeira)',
}: {
  ch: string;
  x?: number;
  y: number;
  size: number;
  fill: string;
  stroke?: string;
  /** A espessura do contorno, em fração do tamanho (0: sem contorno). */
  weight?: number;
  font?: string;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      fontSize={size}
      fill={fill}
      stroke={weight > 0 ? stroke : 'none'}
      strokeWidth={size * weight}
      strokeLinejoin="round"
      paintOrder="stroke"
      style={{ fontFamily: font }}
    >
      {ch}
    </text>
  );
}

/**
 * A jogada de um J, de uma Q ou de K (a lista "Jogadas", decisoes.md 2026-11-30 (11) e (12), 2026-12-01 (8)): a letra de papel, pequena, na
 * fonte das cartas, com o "+" vermelho no canto (nos bônus J e Q e na Guarda K; o "^^" verde dos bônus saiu em 2026-12-02). Só nos botões novos: as zonas
 * da mesa seguem com a espada, o escudo e a torre.
 */
/** A cor da bolinha do "Pôr N K" pela quantidade (decisoes.md 2026-11-30 (14)): 1 papel, 2 verde, 3 vermelho, 4 ouro; e a do número nela. */
const KING_COUNT_COLOR: Record<number, [string, string]> = {
  1: ['var(--color-papel)', 'var(--color-tinta)'],
  2: ['var(--color-cura)', 'var(--color-papel)'],
  3: ['var(--color-vermelho)', 'var(--color-papel)'],
  4: ['var(--color-ouro)', 'var(--color-tinta)'],
};

/**
 * O "+" dos botões J, Q e K (pedido do autor 2026-12-11): uma cruz cheia de vermelho com o contorno de papel em volta, para saltar da tinta
 * do botão. Maior que o "+" fino das zonas (`Plus`).
 */
/** O papel do contorno do "+", um tom abaixo do papel (o papel puro brilhava demais na tinta), e o vinho do relevo das letras J, Q e K. */
const PLUS_EDGE = 'color-mix(in oklab, var(--color-papel) 72%, var(--color-tinta))';
const LETTER_SHADOW = 'color-mix(in oklab, var(--color-vermelho) 45%, black)';

function OutlinedPlus() {
  return (
    <path
      data-mais=""
      d="M18 2.2h2.6v2.7h2.7v2.6h-2.7v2.7H18V7.5h-2.7V4.9H18Z"
      fill="var(--color-vermelho)"
      stroke={PLUS_EDGE}
      strokeWidth="0.55"
      strokeLinejoin="round"
    />
  );
}

/**
 * J, Q e K levam o mesmo "+" vermelho (decisoes.md 2026-12-02 (2)), contornado de papel (2026-12-11): a letra anda sempre para a esquerda e a
 * bolinha do número do K fica colada à perna dela. A letra tem o relevo de uma cópia escura atrás, deslocada para baixo e à direita.
 */
export function CardLetterIcon({
  className,
  letter,
  count = null,
}: ArtProps & { letter: 'J' | 'Q' | 'K'; count?: number | null }) {
  const [disc, digit] = count === null ? ['', ''] : (KING_COUNT_COLOR[Math.min(count, 4)] ?? KING_COUNT_COLOR[1]!);
  return (
    <Art name={`letra-${letter}`} className={className}>
      {/* Com o "+" no canto, a letra anda para a esquerda. */}
      <Letter ch={letter} x={10.6} y={18.2} size={14} fill={LETTER_SHADOW} weight={0} />
      <Letter ch={letter} x={9.6} y={17.2} size={14} fill="var(--color-papel)" weight={0} />
      <OutlinedPlus />
      {count !== null ? (
        // Colada à perna do K (decisoes.md 2026-11-30 (14)).
        <g data-conta-k="">
          <circle cx="17.2" cy="16.2" r="2.9" fill={disc} />
          <text x="17.2" y="17.8"textAnchor="middle" fontSize="4.6" fontWeight="700" fill={digit} style={{ fontFamily: 'var(--font-texto)' }}>
            {count}
          </text>
        </g>
      ) : null}
    </Art>
  );
}

/**
 * O Roubo S+ (spec 2026-12-03-roubo-s-mais §8, a Lâmina, `icones.png` (a)): duas cartas A de papel lado a lado, a da frente sobre a de trás,
 * e o selo S+ (disco de tinta, aro e letras de ouro) no canto de cima.
 */
export function SuperStealIcon({ className }: ArtProps) {
  return (
    <Art name="roubo-s-mais" className={className}>
      <g transform="rotate(-10 7.8 13)">
        <rect x="2.1" y="5" width="11.5" height="16" rx="1.2" fill="var(--color-papel)" stroke="var(--color-tinta)" strokeWidth="1.2" />
        <Letter ch="A" x={7.85} y={15.9} size={10} fill="var(--color-tinta)" weight={0} />
      </g>
      <rect x="9.6" y="6.9" width="11.5" height="16" rx="1.2" fill="var(--color-papel)" stroke="var(--color-tinta)" strokeWidth="1.2" />
      <Letter ch="A" x={15.35} y={17.8} size={10} fill="var(--color-tinta)" weight={0} />
      <g data-selo-s-mais="">
        <circle cx="19" cy="5.1" r="4.5" fill="var(--color-tinta)" stroke="var(--color-ouro)" strokeWidth="1.1" />
        <Letter ch="S+" x={19} y={6.9} size={5} fill="var(--color-ouro)" weight={0} />
      </g>
    </Art>
  );
}

/**
 * Os dentes da armadilha: estreitos e altos (afiados), em pé sobre a base curva. Em coordenadas relativas (o mesmo dente repetido, de 3 em 3,
 * acompanhando a curva da base), que comprime melhor: o JavaScript inicial está no limite do orçamento.
 */
const TRAP_TEETH = 'M3.35 20.41l1.15-7.2 1.15 7.2zm3 .44l1.15-7.2 1.15 7.2zm3 .22l1.15-7.2 1.15 7.2zm3 0l1.15-7.2 1.15 7.2zm3-.22l1.15-7.2 1.15 7.2zm3-.44l1.15-7.2 1.15 7.2z';

/**
 * A Armadilha (decisoes.md 2026-11-30 (13), a direção "Coroa de dentes"): o A grande em ouro (o Ás) e, embaixo, a fileira de dentes de prata
 * sobre a base curva e fina da mandíbula.
 */
export function TrapIcon({ className }: ArtProps) {
  return (
    <Art name="armadilha" className={className}>
      <Letter ch="A" y={12.4} size={14} fill="var(--color-ouro)" weight={0} />
      <path d={TRAP_TEETH} fill="var(--color-prata)" stroke="var(--color-tinta)" strokeWidth="0.4" strokeLinejoin="round" />
      <path d="M3 20.2Q12 22.2 21 20.2" stroke="var(--color-prata)" strokeWidth="1.6" strokeLinecap="round" />
    </Art>
  );
}

/** O pentagrama: a estrela de cinco pontas de um traço só, dentro do círculo. */
const PENTAGRAM = 'M12 2.6L17.53 19.6L3.06 9.1L20.94 9.1L6.47 19.6Z';

/**
 * O Sacrifício (decisoes.md 2026-11-30 (11)): o pentagrama vermelho, com a letra da carta que ele abate na frente, em ouro: o J (abater um J)
 * ou a Q (abater uma Q), em papel. Vale também para o Selvagem ("como J", "como Q"). Sem contorno de papel (decisoes.md 2026-11-30 (14)).
 */
export function SacrificeIcon({ className, target }: ArtProps & { target: 'J' | 'Q' }) {
  return (
    <Art name={target === 'J' ? 'sacrificio-j' : 'sacrificio-q'} className={className}>
      <circle cx="12" cy="12" r="10.2" stroke="var(--color-vermelho)" strokeWidth="1.4" />
      <path d={PENTAGRAM} stroke="var(--color-vermelho)" strokeWidth="1.4" strokeLinejoin="round" />
      <Letter ch={target} y={16.4} size={12} fill="var(--color-papel)" stroke="var(--color-tinta)" weight={0.2} />
    </Art>
  );
}

/**
 * O Roubo (decisoes.md 2026-11-30 (12), 2026-12-01 (8); o rótulo, pedido do autor 2026-12-10; a carta de captura, 2026-12-11): uma carta
 * dentro do carimbo de tinta. Em cima, "CAPTURAR PARA"; no meio, a figura da fileira para onde a carta vai, a mesma dos destinos do Equipar
 * (a espada em pé de prata, o seu Ataque; o escudo azul de borda de ouro, a sua Defesa), sobre o brilho na cor da fileira; embaixo, o nome
 * da fileira em tipo de madeira, sem faixa no pé (2026-12-16). O filete de ouro por dentro fecha a carta. Os rótulos são texto à
 * vista por pedido dele, só neste botão; moram no HTML, fora do desenho (na caixa de 24 eles não cabiam legíveis). Quem desenha (`PlayArt`)
 * é `aria-hidden`: o nome acessível vem do botão. O relevo, a sombra de madeira e o afundar no toque seguem os do carimbo.
 */
export function StealIcon({ row }: { row: 'ATK' | 'DEF' }) {
  return (
    <span data-captura={row} className="captura">
      <span data-rotulo-captura="" className="captura-rotulo">
        {STEAL_LABEL}
      </span>
      <Art name={row === 'ATK' ? 'roubo-ataque' : 'roubo-defesa'} className="captura-figura">
        {row === 'ATK' ? <UprightSword blade="var(--color-prata)" /> : <ShieldFace fill="var(--color-azul)" stroke="var(--color-ouro)" />}
      </Art>
      <span data-rotulo-captura="" className="captura-fileira">
        {STEAL_ROW_LABEL[row]}
      </span>
    </span>
  );
}

/**
 * O traço das figuras das vagas, na cor de fora (`currentColor`). Ele fica fino e igual em qualquer tamanho de vaga pelo
 * `non-scaling-stroke`, que não se herda: vai em cada traço, pelo CSS do `VacancyArt`.
 */
const VACANCY_LINE = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** O "+" dos bônus, no canto de cima, à direita, da vaga. */
const VACANCY_PLUS = <path d="M53.5 21h3v4.5H61v3h-4.5V33h-3v-4.5H49v-3h4.5Z" />;

/** A espada de pé, em linha: lâmina com o fio do meio, guarda, punho e pomo. `x` desloca para abrir lugar ao "+". */
function VacancySword({ x = 0 }: { x?: number }) {
  return (
    <g transform={x === 0 ? undefined : `translate(${x} 3)`}>
      <path d="M36 25l4.8 6.6V59H49v6H38.4v8h-4.8v-8H23v-6h8.2V31.6Z" />
      <path d="M36 31v24" />
      <circle cx="36" cy="77" r="3.8" />
    </g>
  );
}

/** O escudo com a cruz, em linha. */
function VacancyShield({ x = 0 }: { x?: number }) {
  return (
    <g transform={x === 0 ? undefined : `translate(${x} 3)`}>
      <path d="M36 28l18 6.5V49c0 13-7.5 21-18 25-10.5-4-18-12-18-25V34.5Z" />
      <path d="M34.3 36.5h3.4v8.1H47V48h-9.3v17.5h-3.4V48H25v-3.4h9.3Z" />
    </g>
  );
}

const VACANCY_ART: Record<'ATK' | 'DEF' | 'J' | 'Q' | 'K', ReactNode> = {
  ATK: <VacancySword />,
  DEF: <VacancyShield />,
  J: (
    <>
      <VacancySword x={-6} />
      {VACANCY_PLUS}
    </>
  ),
  Q: (
    <>
      <VacancyShield x={-5} />
      {VACANCY_PLUS}
    </>
  ),
  K: (
    <>
      <path d="M24 76V42h-2V29h5.5v4.5h5V29h5v4.5h5V29H48v13h-2v34Z" />
      <path d="M24 42h22" />
      <path d="M31.5 76v-7a4.5 4.5 0 0 1 9 0v7" />
      <path d="M35 48h2v6.5h-2Z" />
    </>
  ),
};

/**
 * A figura da vaga vazia (pedido do autor, 2026-12-10): o que vai ali, só em linha, sem preenchimento, com metade da altura da vaga. A
 * espada na fileira de Ataque, o escudo na de Defesa, a espada e o escudo com o "+" nos bônus (J e Q) e a torre na Guarda (K), as mesmas
 * figuras dos títulos das zonas. A caixa é a da vaga (72 × 100); a cor vem de fora (a tinta a 40%, que vale no rosa e no verde).
 */
export function VacancyArt({ kind, className }: ArtProps & { kind: keyof typeof VACANCY_ART }) {
  return (
    <svg aria-hidden="true" data-arte={`vaga-${kind}`} viewBox="0 0 72 100" className={`[&_*]:[vector-effect:non-scaling-stroke] ${className ?? ''}`}>
      <g {...VACANCY_LINE}>{VACANCY_ART[kind]}</g>
    </svg>
  );
}

/** A figura enche a vaga (a caixa já tem a proporção dela), em tinta a 40%: discreta no rosa e ainda visível no verde escuro. */
export const VACANCY_ART_CLASS = 'block size-full text-tinta/40';

const ZONE_LETTER = { attackBuffs: 'J', defenseBuffs: 'Q', guard: 'K' } as const;

/**
 * O alvo que se quebra (a Armadilha, o Sacrifício; decisoes.md 2026-11-30 (6) e (11)): a mira vermelha com só a letra da carta da zona dentro,
 * limpa: o J, a Q ou o K, em tinta. O Selvagem não se distingue: vale a zona em que ele está.
 */
export function AimIcon({ className, zone }: ArtProps & { zone: 'attackBuffs' | 'defenseBuffs' | 'guard' }) {
  return (
    <Art name={`mira-${zone}`} className={className}>
      <circle cx="12" cy="12" r="10" stroke="var(--color-papel)" strokeWidth="3.8" />
      <circle cx="12" cy="12" r="10" stroke="var(--color-vermelho)" strokeWidth="2" />
      <path d="M12 .4v4.2M12 19.4v4.2M.4 12h4.2M19.4 12h4.2" stroke="var(--color-papel)" strokeWidth="3.6" />
      <path d="M12 .4v4.2M12 19.4v4.2M.4 12h4.2M19.4 12h4.2" stroke="var(--color-vermelho)" strokeWidth="2" />
      <Letter ch={ZONE_LETTER[zone]} y={16.6} size={12.6} fill="var(--color-tinta)" stroke="var(--color-papel)" />
    </Art>
  );
}

/**
 * A quadra (pedido do autor, 2026-12-11, Q3): quatro cartas de papel em leque, abertas do pé, na caixa de 24. Mora num disco de ouro no
 * selo da quadra, ao lado do total.
 */
export function QuadIcon({ className }: ArtProps) {
  return (
    <Art name="quadra" className={className}>
      {[-27, -9, 9, 27].map((angle) => (
        <rect
          key={angle}
          x="8.4"
          y="5"
          width="7.2"
          height="10.4"
          rx="1"
          transform={`rotate(${angle} 12 19)`}
          fill="var(--color-papel)"
          stroke="var(--color-tinta)"
          strokeWidth="1.3"
        />
      ))}
    </Art>
  );
}

/** A Compra extra (regras 20): a trinca em leque, de papel, e o disco de ouro com o mais. */
export function ExtraDrawIcon({ className }: ArtProps) {
  return (
    <Art name="compra-extra" className={className}>
      {[-22, 0, 22].map((angle) => (
        <rect
          key={angle}
          x="7.4"
          y="3.4"
          width="8"
          height="11.6"
          rx="1"
          transform={`rotate(${angle} 11.4 18)`}
          fill="var(--color-papel)"
          stroke="var(--color-tinta)"
          strokeWidth="1.3"
        />
      ))}
      <circle cx="17.6" cy="17.6" r="5" fill="var(--color-ouro)" stroke="var(--color-tinta)" strokeWidth="1.3" />
      <path d="M17.6 14.9v5.4M14.9 17.6h5.4" stroke="var(--color-tinta)" strokeWidth="1.8" strokeLinecap="square" />
    </Art>
  );
}

/**
 * A consulta de ataques especiais (spec 2026-12-15-consulta-especiais): o livro aberto de papel, com a lombada de ouro e o espelho do Reflect
 * na página da direita.
 */
export function GuideIcon({ className }: ArtProps) {
  return (
    <Art name="consulta" className={className}>
      <path d="M1.8 5.2c3.4-1.5 6.8-1.3 10.2 1v14.6c-3.4-2.3-6.8-2.5-10.2-1Z" fill="var(--color-papel)" stroke="var(--color-tinta)" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M22.2 5.2c-3.4-1.5-6.8-1.3-10.2 1v14.6c3.4-2.3 6.8-2.5 10.2-1Z" fill="var(--color-papel)" stroke="var(--color-tinta)" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M12 6.2v14.6" stroke="var(--color-ouro)" strokeWidth="1.6" />
      <path d="M4.4 9.4c1.8-.5 3.6-.4 5.4.4M4.4 12.6c1.8-.5 3.6-.4 5.4.4M4.4 15.8c1.8-.5 3.6-.4 5.4.4" stroke="var(--color-tinta)" strokeWidth="1" opacity="0.5" />
      <g transform="translate(17.1 14.4) scale(.055)">
        <FlatMirror />
      </g>
    </Art>
  );
}

/**
 * O Juízo Final na consulta (spec 2026-12-15-consulta-especiais): a torre da Guarda (os 4 K que o invocam) com o contorno de ouro e a porta
 * violeta do carimbo da cena do Juízo Final.
 */
export function FinalJudgmentIcon({ className }: ArtProps) {
  return (
    <Art name="juizo-final" className={className}>
      <path d="M5 22.2V9h-.9V2.8h3.4v2.6h2.3V2.8h4.4v2.6h2.3V2.8h3.4V9H19v13.2Z" fill="var(--color-tinta)" stroke="var(--color-ouro)" strokeWidth="1.4" />
      <path d="M9.6 22.2v-4.4a2.4 2.4 0 0 1 4.8 0v4.4Z" fill="#b48cff" />
      <path d="M12 10.4v3.2" stroke="var(--color-ouro)" strokeWidth="1.8" />
    </Art>
  );
}
