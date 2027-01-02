// As figuras cheias dos botões de jogada (aprovadas pelo autor em 2026-12-31): a letra em relevo, a espada, o escudo, o espelho, as cartas
// partidas pelo raio, o selo e a cripta. A família: contorno de tinta, luz de cima à esquerda, lado escuro à direita e nenhum enfeite solto.
// Aqui mora só o desenho, na caixa de 24 (a fachada, na de 132 × 58). Quem dá o `<svg>`, o nome e o tamanho é o `icons.tsx`, o
// `MausoleumIcon` e o `MausoleumArt`.
import { useId, type ReactNode } from 'react';

const INK = 'var(--color-tinta)';
const PAPER = 'var(--color-papel)';
const GOLD = 'var(--color-ouro)';
const GOLD_DARK = '#c98a18';
const GOLD_DEEP = '#a86b10';
const GOLD_LIGHT = '#fff1b8';

/** As letras da fonte das cartas (Alfa Slab One) em traço, com 100 de altura e o centro na origem: o contorno e o relevo saem iguais em todo navegador. */
const GLYPHS = {
  J: 'M-40.2 41.7V19.4H-14.9V20.7Q-14.9 27.5 -8.3 27.5Q-4.9 27.5 -3.2 25.7Q-1.5 23.9 -1.5 19.9V-29.3H-12.9V-50H40.2V-29.3H33.8V13.1Q33.8 31.7 23 40.8Q12.1 50 -7.2 50Q-16.9 50 -25.6 47.8Q-34.3 45.6 -40.2 41.7Z',
  Q: 'M-37.1 27.5Q-44.8 16.3 -44.8 -3.7Q-44.8 -27 -33.3 -38.5Q-21.7 -50 -0.9 -50Q19.8 -50 31.4 -39.8Q43 -29.7 43 -9.4Q43 -0.7 40.2 7Q37.4 14.6 30.5 21L31 22.2H44.8V50Q20.5 50 5.8 48.5Q-8.9 47 -19.4 42.1Q-30 37.2 -37.1 27.5ZM6.9 13.7V-21Q6.9 -29.5 -0.9 -29.5Q-8.7 -29.5 -8.7 -21V13.7Q-8.7 22.2 -0.9 22.2Q6.9 22.2 6.9 13.7Z',
  K: 'M44.9 28.9H51.3V50H16.3L-3 10.2L-8.9 15V28.9H-2.8V50H-51.3V28.9H-44.9V-28.9H-51.3V-50H-2.8V-28.9H-8.9V-12L11 -28.9H2.9V-50H50.7V-28.9H44.3L22.8 -11.2Z',
  A: 'M45.1 28.9H50.3V50H-0.1V28.9H7.6L5.5 18.6H-12L-14 28.9H-6.3V50H-50.3V28.9H-45.1L-23.4 -50H23.4ZM-9.1 5H2.7L-2.6 -20.6H-3.9Z',
  S: 'M-39.7 43.3V18.7H-12.4Q-12.4 22.6 -10.7 24.3Q-8.9 26.1 -4.3 26.1Q-0.5 26.1 1.2 24.9Q2.9 23.7 2.9 21.3Q2.9 19.4 1.2 17.9Q-0.4 16.5 -4.3 15L-15 11.3Q-28.8 6.1 -34.8 -1Q-40.8 -8.1 -40.8 -20.1Q-40.8 -34.7 -31.2 -42.4Q-21.6 -50 0.9 -50Q11.7 -50 21.2 -47.8Q30.6 -45.7 36.5 -42.1V-19.9H11.7Q11.7 -26.1 4 -26.1Q0.2 -26.1 -1.3 -25.1Q-2.9 -24.2 -2.9 -21.8Q-2.9 -19.7 -1.1 -18.5Q0.7 -17.2 4.8 -15.9L15.6 -12.2Q28.8 -7.7 34.8 -0.6Q40.8 6.6 40.8 18.1Q40.8 33.9 30.2 41.9Q19.6 50 -0.9 50Q-12.8 50 -23.4 48Q-34 45.9 -39.7 43.3Z',
} as const;

type Ch = keyof typeof GLYPHS;

/** Uma letra chapada, centrada em (`x`, `y`), com `h` de altura. */
function Glyph({ ch, x, y, h, fill }: { ch: Ch; x: number; y: number; h: number; fill: string }) {
  return <path d={GLYPHS[ch]} transform={`translate(${x} ${y}) scale(${h / 100})`} fill={fill} />;
}

const FACES = {
  papel: { side: '#7d1710', stops: [[0, '#fff'], [0.5, '#f1f0ea'], [0.52, '#e4dfd1'], [1, '#cfc7b4']] },
  ouro: { side: '#7a4a0a', stops: [[0, '#fff0b0'], [0.45, '#f5c238'], [0.5, '#e3a51f'], [1, '#c07f12']] },
} as const;

/** Os passos da espessura, juntos o bastante para a quina não virar escada. */
const DEPTH_STEPS = [1, 0.875, 0.75, 0.625, 0.5, 0.375, 0.25, 0.125];

/** A letra em relevo: o contorno (`edge`), a espessura para baixo e à direita (`depth`) e a face com a luz de cima. */
export function ReliefLetter({
  ch,
  x,
  y,
  h,
  face = 'papel',
  edge = 1.5,
  depth = 1.5,
}: {
  ch: Ch;
  x: number;
  y: number;
  h: number;
  face?: keyof typeof FACES;
  edge?: number;
  depth?: number;
}) {
  const id = useId();
  const { side, stops } = FACES[face];
  const scale = h / 100;
  const at = (offset: number) => `translate(${x + offset} ${y + offset}) scale(${scale})`;
  const d = GLYPHS[ch];
  return (
    <>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        {stops.map(([offset, color]) => (
          <stop key={offset} offset={offset} stopColor={color} />
        ))}
      </linearGradient>
      {[depth, depth / 2, 0].map((offset) => (
        <path key={offset} d={d} transform={at(offset)} fill={INK} stroke={INK} strokeWidth={(edge * 2) / scale} strokeLinejoin="round" />
      ))}
      {DEPTH_STEPS.map((step) => (
        <path key={step} d={d} transform={at(depth * step)} fill={side} />
      ))}
      <path d={d} transform={at(0)} fill={`url(#${id})`} />
    </>
  );
}

const PLUS = 'M-1.45-4.1h2.9v2.65H4.1v2.9H1.45V4.1h-2.9V1.45H-4.1v-2.9h2.65Z';

/** O "+" de esmalte vermelho com aro de papel, no canto do J, da Q e do K. */
export function EnamelPlus({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g data-mais="" transform={`translate(${x} ${y}) scale(${scale})`} strokeLinejoin="round">
      <path d={PLUS} transform="translate(.5 .7)" fill={INK} stroke={INK} strokeWidth="2.2" />
      <path d={PLUS} fill={INK} stroke={INK} strokeWidth="2.6" />
      <path d={PLUS} fill={PAPER} stroke={PAPER} strokeWidth="1.1" />
      <path d={PLUS} fill="#c92c20" />
      <path d="M-4.1 0h8.2v1.45H1.45V4.1h-2.9V1.45H-4.1Z" fill="#96190f" />
      <path d="M-.95-3.5H.5M-3.5-.9h2" stroke="#ff9a86" strokeWidth=".7" strokeLinecap="round" />
    </g>
  );
}

/** A espada de prata em pé, com a guarda de ouro e o rubi no pomo. */
export function SilverSword() {
  return (
    <g data-traco="espada" transform="translate(-2.64 0) scale(1.22 1)">
      <path d="M9.7 14.6V5L12 .9 14.3 5v9.6Z" fill={INK} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M12 .9 9.7 5v9.8H12Z" fill="#f4f7f9" />
      <path d="M12 .9 14.3 5v9.8H12Z" fill="#9aa6b3" />
      <path d="M12 4.6V14" stroke="#6d7986" strokeWidth=".7" />
      <path d="M10.5 5.6v7" stroke="#fff" strokeWidth=".5" strokeLinecap="round" />
      <path d="M12 17.5v4" stroke={INK} strokeWidth="4.6" />
      <path d="M12 17v4.6" stroke="#a3231a" strokeWidth="2.5" />
      <path d="M10.8 18.7l2.4-.7M10.8 20.3l2.4-.7" stroke="#5e100b" strokeWidth=".7" />
      <path d="M5.9 13.9c1.3.7 2.5.8 3.6.8h5c1.1 0 2.3-.1 3.6-.8l.7 2.6c-1.3.9-2.6 1.2-4.3 1.2h-5c-1.7 0-3-.3-4.3-1.2Z" fill={GOLD} stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M6.5 14.9c1.1.5 2.1.6 3.2.6h4.6c1.1 0 2.1-.1 3.2-.6" stroke={GOLD_LIGHT} strokeWidth=".7" strokeLinecap="round" />
      <path d="M6.3 16.5c1 .5 2.1.6 3.4.6h4.6c1.3 0 2.4-.1 3.4-.6" stroke="#b57a14" strokeWidth=".7" strokeLinecap="round" />
      <circle cx="12" cy="22" r="1.7" fill={GOLD} stroke={INK} strokeWidth="1" />
      <circle cx="12" cy="22" r=".75" fill="#d8382a" />
      <circle cx="11.7" cy="21.7" r=".25" fill="#ffd0c4" />
    </g>
  );
}

/** O escudo azul de aro de ouro, com a cruz em relevo. */
export function BlueShield() {
  return (
    <g data-traco="escudo">
      <path d="M12 1.3 21 4.5v6.9c0 5.6-3.8 9.5-9 11.5-5.2-2-9-5.9-9-11.5V4.5Z" fill={GOLD} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M12 1.9 20.4 4.9v6.5c0 5.2-3.5 8.9-8.4 10.8Z" fill={GOLD_DARK} />
      <path d="M3.9 11.2V5.1L12 2.3" stroke={GOLD_LIGHT} strokeWidth=".7" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M12 3.9 18.6 6.2v5.2c0 4.1-2.6 7-6.6 8.8-4-1.8-6.6-4.7-6.6-8.8V6.2Z" fill="#3e74cc" stroke={INK} strokeWidth=".9" strokeLinejoin="round" />
      <path d="M12 4.3 18.2 6.5v4.9c0 3.9-2.5 6.7-6.2 8.4Z" fill="#234a91" />
      <path d="M6.3 11V6.9L11 5.2" stroke="#9cc0f5" strokeWidth=".7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 5.7v12.7M7.2 10.4h9.6" stroke={INK} strokeWidth="3.3" strokeLinecap="round" />
      <path d="M12 5.7v12.7M7.2 10.4h9.6" stroke={GOLD} strokeWidth="1.9" strokeLinecap="round" />
      <path d="M11.55 5.8v12M7.3 9.95h9.2" stroke={GOLD_LIGHT} strokeWidth=".55" strokeLinecap="round" />
    </g>
  );
}

/** A lápide do cemitério: a pedra com espessura e a cruz de ouro em relevo, na terra. */
export function Tombstone() {
  return (
    <g data-traco="lapide">
      <path d="M4.6 20.6V9.4C4.6 5 7.6 2.2 11.6 2.2S18.6 5 18.6 9.4v11.2Z" transform="translate(1.2 0)" fill={INK} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M4.6 20.6V9.4C4.6 5 7.6 2.2 11.6 2.2S18.6 5 18.6 9.4v11.2Z" fill={INK} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M4.6 20.6V9.4C4.6 5 7.6 2.2 11.6 2.2S18.6 5 18.6 9.4v11.2Z" transform="translate(1.2 0)" fill="#3b342e" />
      <path d="M4.6 20.6V9.4C4.6 5 7.6 2.2 11.6 2.2S18.6 5 18.6 9.4v11.2Z" fill="#a79d90" />
      <path d="M11.6 2.2c4 0 7 2.8 7 7.2v11.2h-7Z" fill="#82786c" />
      <path d="M6.6 20V9.6c0-3.2 2.1-5.3 5-5.3s5 2.1 5 5.3V20" stroke="#5d544c" strokeWidth=".8" />
      <path d="M5.2 15.5V9.4c0-4 2.6-6.5 6.1-6.6" stroke="#e8e0d2" strokeWidth=".8" strokeLinecap="round" />
      <path d="M11.6 7.2v9.4M8.3 10.3h6.6" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M11.6 7.2v9.4M8.3 10.3h6.6" stroke={GOLD} strokeWidth="2" strokeLinecap="round" />
      <path d="M11.15 7.3v8.8M8.4 9.85h6.2" stroke={GOLD_LIGHT} strokeWidth=".55" strokeLinecap="round" />
      <path d="M1.2 22.6c.3-2 2.2-2.9 4.2-2.6 1.2-1.1 3.2-1.2 4.5-.3 1.6-1 3.6-.9 4.9.2 1.5-.8 3.3-.6 4.4.4 1.9-.2 3.3.7 3.6 2.3Z" fill="#6b3f1f" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M2.6 21.7c.6-.9 1.7-1.1 3-.9M10.2 20.6c1.2-.6 2.6-.5 3.7.3" stroke="#a8713f" strokeWidth=".6" strokeLinecap="round" />
    </g>
  );
}

const TEETH = [3.9, 7.1, 10.35, 13.65, 16.9, 20.1];
const TOOTH_TIP = [6, 7.6, 8.4, 8.4, 7.6, 6];
const TOOTH_HALF = 1.62;

/** A mandíbula da Armadilha: os dentes de aço de alturas diferentes, sobre a barra curva com os rebites. */
export function TrapJaw() {
  return (
    <>
      {[2.2, 21.8].map((x) => (
        <circle key={x} cx={x} cy="18.9" r="1.5" fill="#8593a1" stroke={INK} />
      ))}
      {TEETH.map((x, i) => {
        // O pé do dente acompanha a curva da barra.
        const foot = Number((22 - 1.5 * ((x - 12) / 9.5) ** 2).toFixed(2));
        const tip = Number((foot - TOOTH_TIP[i]!).toFixed(2));
        return (
          <g key={x}>
            <path d={`M${x - TOOTH_HALF} ${foot}L${x} ${tip}L${x + TOOTH_HALF} ${foot}Z`} fill={INK} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
            <path d={`M${x - TOOTH_HALF} ${foot}L${x} ${tip}V${foot}Z`} fill="#f4f7f9" />
            <path d={`M${x + TOOTH_HALF} ${foot}L${x} ${tip}V${foot}Z`} fill="#8593a1" />
          </g>
        );
      })}
      <path d="M1.7 18.7Q12 22.7 22.3 18.7l.3 2.5Q12 25.5 1.4 21.2Z" fill="#aab5c0" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M1.5 20.3Q12 24.3 22.5 20.3l.1.9Q12 25.5 1.4 21.2Z" fill="#6d7986" />
      <path d="M2.6 19.6Q12 23 21.4 19.6" stroke="#fff" strokeWidth=".5" strokeLinecap="round" />
      {([[4.6, 20.9], [12, 22.4], [19.4, 20.9]] as const).map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r=".7" fill="#e9edf1" stroke={INK} strokeWidth=".5" />
      ))}
    </>
  );
}

const STAR = 'M12 2.3L17.7 19.85L2.77 9H21.23L6.3 19.85Z';

/** O selo do Sacrifício: o pentagrama vermelho num aro só, sobre o fundo escuro. */
export function SacrificeSeal() {
  return (
    <>
      <circle cx="12" cy="12" r="10.5" fill="#2a0705" stroke={INK} strokeWidth="2.6" />
      <circle cx="12" cy="12" r="10.5" stroke="#c92c20" strokeWidth="1.25" />
      <path d={STAR} stroke={INK} strokeWidth="2.9" strokeLinejoin="round" />
      <path d={STAR} stroke="#e6402f" strokeWidth="1.5" strokeLinejoin="round" />
      <path d={STAR} transform="translate(-.2 -.25)" stroke="#ff8a70" strokeWidth=".4" strokeLinejoin="round" />
    </>
  );
}

/** O espelho do Reflect: a moldura de ouro de três faces e o vidro com dois reflexos. */
export function GoldMirror() {
  return (
    <g data-traco="espelho">
      <path d="M12 1.9 1.5 20.9H22.5Z" fill={INK} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M12 1.9 1.5 20.9H22.5Z" fill={GOLD} stroke={GOLD} strokeWidth=".9" strokeLinejoin="round" />
      <path d="M12 1.5 22.9 21.2 19.1 18.7 12 6.2Z" fill={GOLD_DARK} />
      <path d="M1.1 21.2H22.9L19.1 18.7H4.9Z" fill={GOLD_DEEP} />
      <path d="M12 1.9 1.7 20.6" stroke={GOLD_LIGHT} strokeWidth=".75" strokeLinecap="round" />
      <path d="M12 6.2 4.9 18.7H19.1Z" fill="#6f9dba" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M12 6.2 4.9 18.7H12Z" fill="#a9cde2" />
      <path d="M6.9 18.7L13 7.96L14.9 11.31L10.7 18.7Z" fill="#fff" />
      <path d="M12.2 18.7L15.65 12.63L16.4 13.95L13.7 18.7Z" fill="#fff" opacity=".85" />
    </g>
  );
}

/** O risco de esmalte vermelho, com aro de papel, que anula o espelho. */
export function EnamelBar() {
  return (
    <g data-traco="risco">
      <path d="M2.7 23.3 23.3 2.7" stroke={INK} strokeWidth="7.3" />
      <path d="M3.3 21.8 21.8 3.3" stroke={PAPER} strokeWidth="4.9" />
      <path d="M4 21.1 21.1 4" stroke="#8e1b13" strokeWidth="3.3" />
      <path d="M3.55 20.65 20.65 3.55" stroke="#d8382a" strokeWidth="2" />
      <path d="M3.3 19.9 19.9 3.3" stroke="#ff9a86" strokeWidth=".6" />
    </g>
  );
}

/** Uma carta de papel com espessura, girada em torno do centro dela. */
function ThickCard({ x, y, w, h, tilt, children }: { x: number; y: number; w: number; h: number; tilt: number; children: ReactNode }) {
  return (
    <g data-traco="carta" transform={`rotate(${tilt} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x + 0.5} y={y + 0.7} width={w} height={h} rx="1.2" fill="#a39b88" stroke={INK} strokeWidth="2.6" />
      <rect x={x} y={y} width={w} height={h} rx="1.2" fill="#cfc7b4" stroke={INK} strokeWidth="1.3" />
      <rect x={x + 0.3} y={y + 0.3} width={w - 0.6} height={h - 1.3} rx=".9" fill={PAPER} />
      {children}
    </g>
  );
}

const BOLT = 'M13.7.9 6.6 12.7H11.3L8.2 22.9 18.3 9.6H13.1L17.2.9Z';

/** A Devastação: o raio de ouro que parte as cartas. Com a fileira, a espada ou o escudo dela no canto. */
export function BoltOverCards({ row }: { row?: 'ATK' | 'DEF' | undefined }) {
  return (
    <>
      <ThickCard x={1.5} y={5} w={7.4} h={11} tilt={-16}>
        <path d="M3.5 6.8l1.1 1.5-1.1 1.5-1.1-1.5Z" fill="#c2271d" />
        <path d="M8.9 9.2 6.9 10.7 7.3 12.5 4.9 14.3" stroke={INK} strokeWidth=".8" strokeLinejoin="round" />
      </ThickCard>
      <ThickCard x={15.1} y={3.8} w={7.4} h={11} tilt={16}>
        <path d="M20.5 5.5l1.1 1.5-1.1 1.5-1.1-1.5Z" fill={INK} />
        <path d="M15.2 8 17.2 9.2 17 11 19.1 12.6" stroke={INK} strokeWidth=".8" strokeLinejoin="round" />
      </ThickCard>
      <path d={BOLT} transform="translate(.4 .6)" fill={INK} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      <path d={BOLT} fill={INK} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      <path d={BOLT} fill={GOLD} />
      <path d="M17.2.9 13.1 9.6H18.3L8.2 22.9 14.3 11.1H10.6L15.9.9Z" fill={GOLD_DARK} />
      <path d="M13.9 1.5 7.5 12.2H11.8" stroke="#fff6cf" strokeWidth=".8" strokeLinejoin="round" strokeLinecap="round" />
      {row === 'ATK' ? (
        <g transform="translate(17.9 17.9) rotate(38) scale(.56) translate(-12 -12)">
          <SilverSword />
        </g>
      ) : null}
      {row === 'DEF' ? (
        <g transform="translate(17.8 17.7) scale(.48) translate(-12 -12)">
          <BlueShield />
        </g>
      ) : null}
    </>
  );
}

/** O Roubo S+: o Ás preto e o vermelho, e o selo de ouro com o S+. */
export function AcesWithSeal() {
  return (
    <>
      <ThickCard x={1.7} y={5.4} w={10.6} h={15.2} tilt={-11}>
        <Glyph ch="A" x={7} y={12.6} h={7.4} fill={INK} />
      </ThickCard>
      <ThickCard x={9.3} y={6.7} w={11} h={15.6} tilt={3}>
        <Glyph ch="A" x={14.8} y={15.3} h={8} fill="#c2271d" />
      </ThickCard>
      <g data-selo-s-mais="">
        <circle cx="18.6" cy="5.9" r="5.4" fill={INK} stroke={INK} strokeWidth="1.7" />
        <circle cx="18.6" cy="5.9" r="4.8" fill="#2a211b" stroke={GOLD_DARK} strokeWidth="1.5" />
        <path d="M14.2 7.8A4.8 4.8 0 0 1 20.3 1.4" stroke="#ffe48f" strokeWidth="1.5" strokeLinecap="round" />
        <Glyph ch="S" x={17} y={6} h={4.7} fill={GOLD} />
        <path d="M21 4.5v3M19.5 6h3" stroke={GOLD} strokeWidth="1.1" />
      </g>
    </>
  );
}

/** A cripta do Mausoléu: a cúpula de pedra, o frontão de ouro com o medalhão, os portões e a luz azul da cena dele por dentro. */
export function Crypt() {
  return (
    <>
      <path d="M2.2 20V12.6C2.2 7.6 6.9 3.9 12 2.7c5.1 1.2 9.8 4.9 9.8 9.9V20Z" fill={INK} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M.9 19.9H23.1V22.7H.9Z" fill={INK} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M1.2 9.9 12 1.3 22.8 9.9 12 5.6Z" fill={INK} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M2.2 20V12.6C2.2 7.6 6.9 3.9 12 2.7c5.1 1.2 9.8 4.9 9.8 9.9V20Z" fill="#7d7793" />
      <path d="M12 2.7c5.1 1.2 9.8 4.9 9.8 9.9V20H12Z" fill="#565069" />
      <path d="M4.7 20V11.5M19.3 20V11.5" stroke={INK} strokeWidth="2.7" />
      <path d="M4.7 20V11.5M19.3 20V11.5" stroke="#e0b465" strokeWidth="1.3" />
      <path d="M7.4 20V14.3a4.6 4.6 0 0 1 9.2 0V20Z" fill="#13224d" stroke={INK} strokeWidth="2.6" />
      <path d="M7.4 20V14.3a4.6 4.6 0 0 1 9.2 0V20Z" fill="#1d4fae" stroke={GOLD} strokeWidth="1.2" />
      <path d="M9.3 20V15a2.7 2.7 0 0 1 5.4 0V20Z" fill="#3f8cff" />
      <path d="M10.7 20v-4.4a1.3 1.3 0 0 1 2.6 0V20Z" fill="#d5e7ff" />
      <path d="M10 11.3V20M14 11.3V20" stroke={INK} strokeWidth="1.5" />
      <path d="M10 11.3V20M14 11.3V20" stroke="#e0b465" strokeWidth=".75" />
      <path d="M1.2 9.9 12 1.3 22.8 9.9 12 5.6Z" fill={GOLD} stroke={GOLD} strokeWidth=".7" strokeLinejoin="round" />
      <path d="M12 1.3 22.8 9.9 12 5.6Z" fill={GOLD_DARK} />
      <path d="M12 1.4 1.7 9.5" stroke={GOLD_LIGHT} strokeWidth=".7" strokeLinecap="round" />
      <circle cx="12" cy="7.3" r="2.7" fill="#2a2140" stroke={INK} strokeWidth="2" />
      <circle cx="12" cy="7.3" r="2.6" fill="#2a2140" stroke={GOLD} strokeWidth=".95" />
      <path d="M12 5.5l.55 1.25 1.25.55-1.25.55L12 9.1l-.55-1.25-1.25-.55 1.25-.55Z" fill={GOLD_LIGHT} />
      <path d="M.9 19.9H23.1V22.7H.9Z" fill={GOLD_DARK} />
      <path d="M.9 19.9H23.1V21.3H.9Z" fill={GOLD} />
      <path d="M1.2 20.2H22.6" stroke={GOLD_LIGHT} strokeWidth=".5" />
    </>
  );
}

/** A mesma cripta para menos de 24 px: sem medalhão nem grades, só o telhado, as colunas e a porta acesa. */
export function TinyCrypt() {
  return (
    <>
      <path d="M2.8 11h18.4v9H2.8Z" fill={INK} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M.9 11 12 3 23.1 11Z" fill={INK} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M1 19.8h22v2.9H1Z" fill={INK} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M2.8 11h18.4v9H2.8Z" fill="#3a3352" />
      <path d="M4.7 11.5V20M19.3 11.5V20" stroke="#d6d2e2" strokeWidth="2.7" />
      <path d="M8 20v-4.2a4 4 0 0 1 8 0V20Z" fill="#3f8cff" />
      <path d="M10.4 20v-3.8a1.6 1.6 0 0 1 3.2 0V20Z" fill="#eaf2ff" />
      <path d="M.9 11 12 3 23.1 11Z" fill={GOLD} stroke={GOLD} strokeWidth=".8" strokeLinejoin="round" />
      <path d="M12 3 23.1 11H12Z" fill={GOLD_DARK} />
      <path d="M12 3.7 2.6 10.5" stroke={GOLD_LIGHT} strokeWidth="1.1" strokeLinecap="round" />
      <path d="M1 19.8h22v2.9H1Z" fill={GOLD} />
    </>
  );
}

/** A fachada larga da cripta, na caixa de 132 × 58: a pilha do centro quando ela é o seu Mausoléu. */
export function CryptFacade() {
  return (
    <>
      <path d="M6 50V31C6 15 34 8 66 5c32 3 60 10 60 26V50Z" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M2 25 66 2.5 130 25 66 14Z" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M1.5 49.5h129V57h-129Z" fill={INK} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M6 50V31C6 15 34 8 66 5c32 3 60 10 60 26V50Z" fill="#7d7793" />
      <path d="M66 5c32 3 60 10 60 26V50H66Z" fill="#5a5470" />
      <path d="M6 33h120M6 41.5h120M12 24.5h108" stroke="#433d57" strokeWidth="1.1" />
      <path d="M6 34h60M6 42.5h60M12 25.5h54" stroke="#a7a1bb" strokeWidth=".7" />
      {[11, 27, 97, 113].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M0 26h8v24H0Z" fill={INK} stroke={INK} strokeWidth="2" />
          <path d="M1 27h6v23H1Z" fill="#b98a3e" />
          <path d="M1 27h2.6v23H1Z" fill="#f0cc80" />
          <path d="M-.5 25.5h9v3.2h-9ZM-.5 46.5h9V50h-9Z" fill={GOLD} stroke={INK} strokeWidth=".8" />
        </g>
      ))}
      <path d="M47 50V34.48a19 17.48 0 0 1 38 0V50Z" fill={INK} />
      <path d="M48.5 50V34.6a17.5 16.1 0 0 1 35 0V50Z" fill={GOLD} />
      <path d="M66 18.5a17.5 16.1 0 0 1 17.5 16.1V50H66Z" fill={GOLD_DARK} />
      <path d="M51.5 50V34.84a14.5 13.34 0 0 1 29 0V50Z" fill={INK} />
      <path d="M52.5 50V34.92a13.5 12.42 0 0 1 27 0V50Z" fill="#1d4fae" />
      <path d="M56.5 50V34.74a9.5 8.74 0 0 1 19 0V50Z" fill="#3f8cff" />
      <path d="M61.2 50V35.416a4.8 4.416 0 0 1 9.6 0V50Z" fill="#d5e7ff" />
      <path d="M57.5 26.2V50M74.5 26.2V50" stroke={INK} strokeWidth="3.2" />
      <path d="M57.5 26.2V50M74.5 26.2V50" stroke="#e0b465" strokeWidth="1.5" />
      <path d="M2 25 66 2.5 130 25 66 14Z" fill={GOLD} stroke={GOLD} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M66 2.5 130 25 66 14Z" fill={GOLD_DARK} stroke={GOLD_DARK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M66 2.8 4 24.3" stroke={GOLD_LIGHT} strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="66" cy="12" r="8.2" fill={INK} />
      <circle cx="66" cy="12" r="6.2" fill="#2a2140" stroke={GOLD} strokeWidth="1.9" />
      <path d="M66 7.6l1.3 3.1 3.1 1.3-3.1 1.3L66 16.4l-1.3-3.1-3.1-1.3 3.1-1.3Z" fill={GOLD_LIGHT} />
      <path d="M4 49.5h124v3.5H4Z" fill={GOLD} />
      <path d="M1.5 53h129v4h-129Z" fill={GOLD_DEEP} />
      <path d="M4 50.2h124" stroke={GOLD_LIGHT} strokeWidth="1" />
    </>
  );
}
