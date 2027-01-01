// As figuras dos cinco efeitos (aprovadas pelo autor em 2026-12-31): o coração com o veneno dentro, a caveira de osso, a fala riscada, o cristal de
// neve com a espada ou o escudo na frente e o coração purificado. A mesma família das jogadas (`play-figures.tsx`): contorno de tinta, luz de cima à
// esquerda. As mesmas valem no botão, na marca do campo e, a caveira, no selo da carta que a Morte baixou.
import type { ReactNode } from 'react';
import { BlueShield, SilverSword } from './play-figures.tsx';

const INK = 'var(--color-tinta)';
const PAPER = 'var(--color-papel)';

interface EffectIconProps {
  className?: string;
}

function Figure({ name, className = 'size-4', children }: EffectIconProps & { name: string; children: ReactNode }) {
  return (
    <svg aria-hidden="true" data-arte={name} viewBox="0 0 24 24" className={`shrink-0 overflow-visible ${className}`} fill="none">
      {children}
    </svg>
  );
}

const HEART = 'M12 21.2C6.4 17.2 2.6 13.6 2.6 9.1 2.6 6 5 3.6 7.9 3.6c1.8 0 3.3.9 4.1 2.3.8-1.4 2.3-2.3 4.1-2.3 2.9 0 5.3 2.4 5.3 5.5 0 4.5-3.8 8.1-9.4 12.1Z';

/** Veneno: o roxo enche o coração, com a onda, as bolhas e o brilho do vidro. */
export function PoisonIcon({ className }: EffectIconProps) {
  return (
    <Figure name="veneno" className={className}>
      <path d={HEART} fill={PAPER} />
      <path d="M2.7 10.4c1.7-1.5 3.5-1.5 5.2-.3 1.5 1 2.9 1 4.3.1 1.7-1.1 3.3-1.4 5-.4 1.5.9 2.7.8 4.1.2-.5 4.1-4.2 7.5-9.3 11.2C6.7 17.4 3.1 14.3 2.7 10.4Z" fill="#7b3fa8" />
      <path d="M2.7 10.4c1.7-1.5 3.5-1.5 5.2-.3 1.5 1 2.9 1 4.3.1 1.7-1.1 3.3-1.4 5-.4 1.5.9 2.7.8 4.1.2l-.2 1.3c-1.5.6-2.9.6-4.3-.2-1.6-.9-3-.6-4.5.4-1.6 1-3.3 1-4.9-.1-1.5-1-3-.9-4.5.3Z" fill="#c08be8" />
      <path d="M12 21.2c5.1-3.7 8.7-7 9.3-10.9-1.6 4-5.2 6.9-10.6 9.9Z" fill="#4f2374" />
      <circle cx="8.3" cy="14.2" r="1.55" fill="#c08be8" />
      <circle cx="7.85" cy="13.75" r=".55" fill={PAPER} />
      <circle cx="13.7" cy="16.1" r="1" fill="#c08be8" />
      <circle cx="15.9" cy="13.3" r=".75" fill="#c08be8" />
      <path d="M4.5 8.2c.1-1.6 1.2-2.8 2.8-3" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
      <path d={HEART} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
    </Figure>
  );
}

const SKULL =
  'M12 1.9C6.3 1.9 2.7 5.5 2.7 10.3c0 2.2.8 3.9 2.1 5.1.7.6 1 1.2 1 2v1.5c0 .8.6 1.3 1.3 1.4l.7.1v1.1c0 .6.5 1 1.1 1h6.2c.6 0 1.1-.4 1.1-1v-1.1l.7-.1c.7-.1 1.3-.6 1.3-1.4v-1.5c0-.8.3-1.4 1-2 1.3-1.2 2.1-2.9 2.1-5.1 0-4.8-3.6-8.4-9.3-8.4Z';

/** Morte: o crânio cor de osso, com a rachadura na testa. */
export function DeathIcon({ className }: EffectIconProps) {
  return (
    <Figure name="morte" className={className}>
      <path d={SKULL} fill="#f3e8cd" />
      <path
        d="M14.6 2.3c3.3 1.3 5 4.2 5 7.7 0 2.6-1.1 4.2-2.3 5.2-.6.6-.9 1.2-.9 2v2.3c0 1.2-.9 1.7-2 1.7l-.2 1.3h1c.6 0 1.1-.4 1.1-1v-1.1l.7-.1c.7-.1 1.3-.6 1.3-1.4v-1.5c0-.8.3-1.4 1-2 1.3-1.2 2.1-2.9 2.1-5.1 0-4.2-2.7-7.3-6.8-8Z"
        fill="#c9b68f"
      />
      <path d="M5 8.7c.4-2.4 2-4.1 4.5-4.7" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M4.9 10.3c1.3-1 3.7-.9 5.5.5.5 1.9-.3 4-2.3 4.3-2.2.3-3.7-1.9-3.2-4.8ZM19.1 10.3c-1.3-1-3.7-.9-5.5.5-.5 1.9.3 4 2.3 4.3 2.2.3 3.7-1.9 3.2-4.8Z" fill={INK} />
      <path d="M12 13.8l1.5 2.9-1.5-.6-1.5.6Z" fill={INK} />
      <path d="M9.5 18.9v3M12 18.9v3.4M14.5 18.9v3M8.3 18.5q3.7 1 7.4 0" stroke={INK} strokeWidth=".95" strokeLinecap="round" />
      <path d="M12.9 2.2l-.9 2.3 1.5 1.3-.8 2.2" stroke={INK} strokeWidth=".9" strokeLinejoin="round" strokeLinecap="round" />
      <path d={SKULL} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
    </Figure>
  );
}

const BUBBLE = 'M3.7 1.7h16.6c1.5 0 2.6 1.1 2.6 2.6v10.4c0 1.5-1.1 2.6-2.6 2.6h-5.7L8.5 22.9l.4-5.6H3.7c-1.5 0-2.6-1.1-2.6-2.6V4.3c0-1.5 1.1-2.6 2.6-2.6Z';
const CROSS = 'M7.9 5l8.2 7.9M16.1 5l-8.2 7.9';

/** Silêncio: o balão de fala com o X vermelho. */
export function SilenceIcon({ className }: EffectIconProps) {
  return (
    <Figure name="silencio" className={className}>
      <path d={BUBBLE} fill={PAPER} />
      <path d="M1.1 13.2v1.5c0 1.5 1.1 2.6 2.6 2.6h5.2l-.4 5.6 6.1-5.6h5.7c1.5 0 2.6-1.1 2.6-2.6V4.3c0-.9-.4-1.6-1-2.1v10.4c0 1.5-1.1 2.5-2.6 2.5H3.5c-1.1 0-2-.7-2.4-1.9Z" fill="#c9c3b4" />
      <g transform="translate(1.2 .895) scale(.9)" strokeLinecap="round">
        <path d={CROSS} stroke={INK} strokeWidth="4.7" />
        <path d={CROSS} stroke="#b8261c" strokeWidth="2.9" />
        <path d="M7.7 4.6l3 2.9M15.7 4.6l-2.3 2.2" stroke="#ec6a58" strokeWidth=".9" />
      </g>
      <path d={BUBBLE} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
    </Figure>
  );
}

/** O cristal de neve de seis braços: fino atrás da figura do botão, mais grosso na marca, que é pequena. */
const CRYSTAL = {
  fino: {
    d: 'M12 12V.2M12 12L22.22 6.1M12 12L22.22 17.9M12 12V23.8M12 12L1.78 17.9M12 12L1.78 6.1M8.97 1.65L12 4.1L15.03 1.65M19.45 4.2L18.84 8.05L22.48 9.45M22.48 14.55L18.84 15.95L19.45 19.8M15.03 22.35L12 19.9L8.97 22.35M4.55 19.8L5.16 15.95L1.52 14.55M1.52 9.45L5.16 8.05L4.55 4.2',
    lines: [[INK, 3.9], ['#9fd8f4', 2], ['#fff', 0.65]],
  },
  grosso: {
    d: 'M12 12V0M12 12L22.39 6M12 12L22.39 18M12 12V24M12 12L1.61 18M12 12L1.61 6M9.12 1.07L12 3.4L14.88 1.07M20.03 4.05L19.45 7.7L22.9 9.03M22.9 14.97L19.45 16.3L20.03 19.95M14.88 22.93L12 20.6L9.12 22.93M3.97 19.95L4.55 16.3L1.1 14.97M1.1 9.03L4.55 7.7L3.97 4.05',
    lines: [[INK, 4], ['#c4eafb', 2.2], ['#fff', 0.9]],
  },
} as const;

/** Congelamento: o cristal com a fileira que ele prende, a espada (Ataque) ou o escudo (Defesa). `mark`: a versão da marca do campo. */
export function FreezeIcon({ row, mark = false, className }: EffectIconProps & { row: 'ATK' | 'DEF'; mark?: boolean }) {
  const { d, lines } = CRYSTAL[mark ? 'grosso' : 'fino'];
  const scale = row === 'ATK' ? (mark ? 0.94 : 0.92) : mark ? 0.7 : 0.69;
  const inset = 12 * (1 - scale);
  return (
    <Figure name={row === 'ATK' ? 'gelo-ataque' : 'gelo-defesa'} className={className}>
      {lines.map(([stroke, width]) => (
        <path key={stroke} d={d} stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <g transform={`${row === 'ATK' ? 'rotate(38 12 12) ' : ''}translate(${inset} ${inset}) scale(${scale})`}>{row === 'ATK' ? <SilverSword /> : <BlueShield />}</g>
    </Figure>
  );
}

/** Purificação: a estrela lapidada acende o coração limpo. */
export function PurifyIcon({ className }: EffectIconProps) {
  return (
    <Figure name="purificacao" className={className}>
      <path d={HEART} fill={PAPER} />
      <path d="M12 21.2c5.6-4 9.4-7.6 9.4-12.1 0-1.3-.4-2.5-1.2-3.4.3 4.9-3.3 9-9.7 13.3Z" fill="#bfeedd" />
      <path d="M4.5 8.5c.1-1.7 1.3-3 3-3.1" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
      <path d={HEART} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M12 5.3l1.7 4.6 4.6 1.7-4.6 1.7L12 17.9l-1.7-4.6-4.6-1.7 4.6-1.7Z" fill="var(--color-ouro)" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M12 5.3l1.7 4.6L12 11.6ZM18.3 11.6l-4.6 1.7L12 11.6ZM12 17.9l-1.7-4.6L12 11.6ZM5.7 11.6l4.6-1.7L12 11.6Z" fill="#fff1b8" />
      <path
        d="M20.3.6l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9ZM3.3 16.4l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6Z"
        fill={PAPER}
        stroke={INK}
        strokeWidth=".7"
        strokeLinejoin="round"
        paintOrder="stroke"
      />
    </Figure>
  );
}
